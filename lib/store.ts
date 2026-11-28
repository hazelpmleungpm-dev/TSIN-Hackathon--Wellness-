"use client";
// Demo store: lives in the browser (localStorage) so the split-screen demo works
// on Vercel and offline. Tabs stay in sync, so /parent and /dashboard can be
// opened on two screens. A real product would use a database.
import { useSyncExternalStore } from "react";
import type { AppState, ChatMessage, CheckIn, FeedEvent, Level, Order, Parent, PayerNotice, Reading, ScenarioId, Status } from "./types";
import { evaluate } from "./rules";
import { seedScenario, shopItem } from "./scenarios";

const KEY = "huangyai:v4";
const VERSION = 4;

export const uid = () => Math.random().toString(36).slice(2, 10);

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
  const fresh = seedScenario("bp", { lang: "en", forceDemo: false });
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
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export const actions = {
  reset(scenario?: ScenarioId) {
    const s = ensure();
    setState(() => seedScenario(scenario ?? s.scenario, { lang: s.lang, forceDemo: s.forceDemo }));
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
    setState((s) => ({ ...s, feed: [...s.feed, { id: uid(), timestamp: stamp(), kind, th, en }].slice(-60) }));
  },
  notice(n: Omit<PayerNotice, "id" | "timestamp">) {
    setState((s) => ({ ...s, notices: [...s.notices, { ...n, id: uid(), timestamp: stamp() }].slice(-20) }));
  },
  flag(name: string) {
    setState((s) => ({ ...s, flags: { ...s.flags, [name]: stamp() } }));
  },
  addReading(r: Omit<Reading, "id">) {
    setState((s) => ({ ...s, readings: [...s.readings, { ...r, id: uid() }] }));
  },
  addCheckin(c: Omit<CheckIn, "id" | "timestamp">) {
    setState((s) => ({ ...s, checkins: [...s.checkins, { ...c, id: uid(), timestamp: stamp() }] }));
  },
  addAssessment(a: { tugSeconds: number; pain: number; flexionDeg: number }) {
    setState((s) => ({ ...s, assessments: [...s.assessments, { ...a, id: uid(), timestamp: stamp() }] }));
  },
  /** Record a purchase and log the revenue. Returns false if already bought. */
  order(sku: string): Order | null {
    const s = ensure();
    if (s.orders.some((o) => o.sku === sku)) return null;
    const i = shopItem(s.scenario, sku);
    const o: Order = { id: uid(), timestamp: stamp(), sku, title: i.title, titleTh: i.titleTh, price: i.price, takeRate: i.takeRate, kind: i.kind };
    setState((st) => ({ ...st, orders: [...st.orders, o] }));
    actions.feed(
      "money",
      `ชำระผ่าน PromptPay: ${i.titleTh} ฿${i.price.toLocaleString()} → รายได้แพลตฟอร์ม ฿${Math.round(i.price * i.takeRate).toLocaleString()}`,
      `PromptPay: ${i.title} ฿${i.price.toLocaleString()} → platform revenue ฿${Math.round(i.price * i.takeRate).toLocaleString()} (${Math.round(i.takeRate * 100)}%)`
    );
    return o;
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

/** fetch wrapper that tells the server to use cached answers when demo mode is on. */
export function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (getState().forceDemo) headers.set("x-demo-mode", "1");
  return fetch(path, { ...init, headers });
}

// ---- record data + re-run the fixed rules, logging what changed ----

const LEVEL_WORD: Record<Level, { th: string; en: string }> = {
  green: { th: "เขียว (ปกติ)", en: "GREEN" },
  yellow: { th: "เหลือง (เฝ้าระวัง)", en: "YELLOW" },
  red: { th: "แดง (ต้องดูแลวันนี้)", en: "RED" },
  emergency: { th: "ฉุกเฉิน", en: "EMERGENCY" },
};

export function currentStatus(s: AppState = getState()): Status {
  return evaluate(s.readings, s.checkins, new Date(), s.assessments);
}

/** Wrap any data change: re-runs the rules and logs new rule hits / level changes. */
export function withRules(change: () => void): Status {
  const before = currentStatus();
  change();
  const after = currentStatus();
  const newHits = after.hits.filter((h) => !before.hits.some((b) => b.ruleId === h.ruleId));
  for (const h of newHits) actions.feed("rule", `กฎ ${h.ruleId}: ${h.th}`, `Rule ${h.ruleId}: ${h.en}`);
  if (after.level !== before.level) {
    actions.feed("rule", `สถานะ ${LEVEL_WORD[before.level].th} → ${LEVEL_WORD[after.level].th}`, `Status ${LEVEL_WORD[before.level].en} → ${LEVEL_WORD[after.level].en}`);
  }
  return after;
}

export const recordReading = (r: Omit<Reading, "id">) => withRules(() => actions.addReading(r));
export const recordCheckin = (c: Omit<CheckIn, "id" | "timestamp">) => withRules(() => actions.addCheckin(c));
