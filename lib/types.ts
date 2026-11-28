// Shared data model. Agree on this first so people can work in parallel.

export type Level = "green" | "yellow" | "red" | "emergency";

export type SymptomCode =
  | "dizziness"
  | "headache"
  | "poor_sleep"
  | "pain"
  | "blurred_vision"
  | "shortness_of_breath"
  | "chest_pain"
  | "slurred_speech"
  | "one_sided_weakness"
  | "fall"
  | "fainting"
  | "help_button";

export type Mood = "good" | "ok" | "bad";

export interface Medicine {
  name: string;
  photo?: string;
  times: string[]; // "08:00"
}

export interface LabValues {
  sys?: number;
  dia?: number;
  fastingGlucose?: number; // mg/dL
  hba1c?: number; // %
  ldl?: number; // mg/dL
  bmi?: number;
  weightKg?: number;
}

export interface Baseline {
  level: Level;
  values: LabValues;
  summaryTh: string;
  summaryEn: string;
  reasons: RuleHit[];
  source: AiSource;
}

export interface Parent {
  id: string;
  name: string; // "สมศรี"
  nameEn: string;
  age: number;
  province: string;
  provinceEn: string;
  conditions: string[]; // "hypertension" | "diabetes"
  meds: Medicine[];
  baseline?: Baseline;
  invited: boolean;
}

export interface Reading {
  id: string;
  timestamp: string; // ISO
  sys: number;
  dia: number;
  pulse?: number;
  glucose?: number;
  source: "photo" | "manual";
  confirmed: boolean;
}

export interface CheckIn {
  id: string;
  timestamp: string;
  transcript: string;
  mood?: Mood;
  symptoms: SymptomCode[];
  tookMeds?: boolean;
}

export interface RuleHit {
  ruleId: string;
  level: Level;
  th: string;
  en: string;
}

export interface Status {
  level: Level;
  hits: RuleHit[]; // every rule that fired, worst first
}

export type AiSource = "openai" | "demo-cache" | "rules-fallback";

export interface FeedEvent {
  id: string;
  timestamp: string;
  kind: "ai" | "rule" | "action" | "parent";
  th: string;
  en: string;
}

export interface QuickReply {
  label: string;
  value: string; // what gets sent when tapped
}

export type ChatMessage =
  | { id: string; from: "bot" | "parent"; kind: "text"; text: string; quick?: QuickReply[]; timestamp: string }
  | { id: string; from: "bot"; kind: "pill-reminder"; done?: boolean; timestamp: string }
  | { id: string; from: "parent"; kind: "image"; src: string; timestamp: string }
  | { id: string; from: "parent"; kind: "voice"; src: string; seconds?: number; timestamp: string }
  | {
      id: string;
      from: "bot";
      kind: "confirm-bp";
      readingDraft: Omit<Reading, "id" | "confirmed">;
      answered?: "yes" | "no";
      timestamp: string;
    }
  | { id: string; from: "bot"; kind: "emergency"; timestamp: string };

export interface CarerRequest {
  id: string;
  timestamp: string;
  kind: "carer" | "teleconsult" | "call";
}

export interface AppState {
  version: number;
  parent: Parent;
  readings: Reading[];
  checkins: CheckIn[];
  chat: ChatMessage[];
  feed: FeedEvent[];
  requests: CarerRequest[];
  emergencyDismissedAt?: string;
  lang: "th" | "en";
  forceDemo: boolean; // use cached AI answers even if an API key is set
}

// ---- API contracts ----

export interface ReadBpResult {
  sys: number;
  dia: number;
  pulse: number | null;
  source: AiSource;
}

export interface ReadReportResult {
  values: LabValues;
  summaryTh: string;
  summaryEn: string;
  source: AiSource;
}

export interface CheckinResult {
  transcript: string;
  mood: Mood | null;
  symptoms: SymptomCode[];
  tookMeds: boolean | null;
  source: AiSource;
}

export interface AdvicePlan {
  headlineTh: string;
  headlineEn: string;
  steps: { th: string; en: string }[];
  source: AiSource;
}
