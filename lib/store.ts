"use client";
// Demo store: lives in the browser (localStorage) so the split-screen demo works
// on Vercel and offline. Tabs stay in sync, so /parent and /dashboard can be
// opened on two screens. A real product would use a database.
import { useSyncExternalStore } from "react";
import seed from "@/data/seed.json";
import type { AppState, ChatMessage, CheckIn, FeedEvent, Level, Parent, Reading, Status } from "./types";
import { evaluate } from "./rules";

const KEY = "huangyai:v1";
const VERSION = 3;
const DAY = 86400000;

export const uid = () => Math.random().toString(36).slice(2, 10);

function at(dayOffset: number, time: string): string {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(Date.now() - dayOffset * DAY);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function seedState(): AppState {
  const readings: Reading[] = seed.readings.map((r) => ({
    id: uid(),
    timestamp: at(r.dayOffset, r.time),
    sys: r.sys,
    dia: r.dia,
    pulse: r.pulse,
    source: "photo",
    confirmed: true,
  }));
  const checkins: CheckIn[] = seed.checkins.map((c) => ({
    id: uid(),
    timestamp: at(c.dayOffset, c.time),
    transcript: c.transcript,
    mood: c.mood as CheckIn["mood"],
    symptoms: c.symptoms as CheckIn["symptoms"],
    tookMeds: c.tookMeds,
  }));
  const now = new Date().toISOString();
  return {
    version: VERSION,
    parent: { ...(seed.parent as Omit<Parent, "baseline">) },
    readings,
    checkins,
    chat: [
      {
        id: uid(),
        from: "bot",
        kind: "text",
        text: "สวัสดีค่ะคุณแม่สมศรี 🌼 เช้านี้รู้สึกอย่างไรบ้างคะ? กดปุ่มหรือส่งข้อความเสียงมาได้เลยค่ะ",
        timestamp: now,
      },
    ],
    feed: [],
    requests: [],
    lang: "th",
    forceDemo: false,
  };
}

let state: AppState | null = null;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.version === VERSION) return parsed;
    }
  } catch {}
  const fresh = seedState();
  localStorage.setItem(KEY, JSON.stringify(fresh));
  return fresh;
}

function ensure(): AppState {
  if (state) return state;
  state = load();
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(KEY);
    channel.onmessage = () => {
      state = load();
      listeners.forEach((l) => l());
    };
  }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((l) => l());
    }
  });
  return state;
}

export function getState(): AppState {
  return ensure();
}

export function setState(update: (s: AppState) => AppState) {
  state = update(ensure());
  localStorage.setItem(KEY, JSON.stringify(state));
  channel?.postMessage("changed");
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Returns null during server render; components show a placeholder until the browser loads the store. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, getState, () => null);
}

// ---- actions ----

const stamp = () => new Date().toISOString();

export const actions = {
  reset() {
    const keep = state ? { lang: state.lang, forceDemo: state.forceDemo } : {};
    setState(() => ({ ...seedState(), ...keep }));
  },
  chat(msg: DistributiveOmit<ChatMessage, "id" | "timestamp">) {
    const full = { ...msg, id: uid(), timestamp: stamp() } as ChatMessage;
    setState((s) => ({ ...s, chat: [...s.chat, full] }));
    return full.id;
  },
  updateChat(id: string, patch: Partial<ChatMessage>) {
    setState((s) => ({ ...s, chat: s.chat.map((m) => (m.id === id ? ({ ...m, ...patch } as ChatMessage) : m)) }));
  },
  feed(kind: FeedEvent["kind"], th: string, en: string) {
    setState((s) => ({ ...s, feed: [...s.feed, { id: uid(), timestamp: stamp(), kind, th, en }].slice(-40) }));
  },
  addReading(r: Omit<Reading, "id">) {
    setState((s) => ({ ...s, readings: [...s.readings, { ...r, id: uid() }] }));
  },
  addCheckin(c: Omit<CheckIn, "id" | "timestamp">) {
    setState((s) => ({ ...s, checkins: [...s.checkins, { ...c, id: uid(), timestamp: stamp() }] }));
  },
  request(kind: "carer" | "teleconsult" | "call") {
    setState((s) => ({ ...s, requests: [...s.requests, { id: uid(), timestamp: stamp(), kind }] }));
  },
  setParent(p: Partial<Parent>) {
    setState((s) => ({ ...s, parent: { ...s.parent, ...p } }));
  },
  dismissEmergency() {
    setState((s) => ({ ...s, emergencyDismissedAt: stamp() }));
  },
  setLang(lang: "th" | "en") {
    setState((s) => ({ ...s, lang }));
  },
  setForceDemo(forceDemo: boolean) {
    setState((s) => ({ ...s, forceDemo }));
  },
};

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

// ---- record data + re-run the fixed rules, logging what changed ----

const LEVEL_WORD: Record<Level, { th: string; en: string }> = {
  green: { th: "เขียว (ปกติ)", en: "GREEN" },
  yellow: { th: "เหลือง (เฝ้าระวัง)", en: "YELLOW" },
  red: { th: "แดง (ต้องดูแลวันนี้)", en: "RED" },
  emergency: { th: "ฉุกเฉิน", en: "EMERGENCY" },
};

export function currentStatus(s: AppState = getState()) {
  return evaluate(s.readings, s.checkins, new Date());
}

function afterChange(before: Status) {
  const after = currentStatus();
  const newHits = after.hits.filter((h) => !before.hits.some((b) => b.ruleId === h.ruleId));
  for (const h of newHits) actions.feed("rule", `กฎ ${h.ruleId}: ${h.th}`, `Rule ${h.ruleId}: ${h.en}`);
  if (after.level !== before.level) {
    actions.feed(
      "rule",
      `สถานะเปลี่ยน ${LEVEL_WORD[before.level].th} → ${LEVEL_WORD[after.level].th}`,
      `Status ${LEVEL_WORD[before.level].en} → ${LEVEL_WORD[after.level].en}`
    );
  }
  return after;
}

export function recordReading(r: Omit<Reading, "id">) {
  const before = currentStatus();
  actions.addReading(r);
  return afterChange(before);
}

export function recordCheckin(c: Omit<CheckIn, "id" | "timestamp">) {
  const before = currentStatus();
  actions.addCheckin(c);
  return afterChange(before);
}

/** fetch wrapper that tells the server to use cached answers when demo mode is on. */
export function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (getState().forceDemo) headers.set("x-demo-mode", "1");
  return fetch(path, { ...init, headers });
}
