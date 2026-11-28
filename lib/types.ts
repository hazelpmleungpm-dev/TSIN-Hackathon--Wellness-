// Shared data model. Agree on this first so people can work in parallel.

export type ScenarioId = "bp" | "knee";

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

export interface CarePlan {
  targetSys: number;
  targetDia: number;
  steps: { th: string; en: string }[];
  approvedAt?: string;
  source: AiSource;
}

export interface Parent {
  id: string;
  title: string; // "Mum" | "Dad"
  titleTh: string; // "แม่" | "พ่อ"
  name: string; // English
  nameTh: string;
  age: number;
  province: string;
  provinceTh: string;
  conditions: string[];
  meds: Medicine[];
  baseline?: Baseline;
  carePlan?: CarePlan;
}

export interface Payer {
  name: string;
  nameTh: string;
  age: number;
  relation: string; // "daughter" | "son"
  city: string;
  cityTh: string;
  job: string;
}

export interface Reading {
  id: string;
  timestamp: string; // ISO
  sys: number;
  dia: number;
  pulse?: number;
  glucose?: number;
  source: "photo" | "manual" | "cuff";
  confirmed: boolean;
}

export interface CheckIn {
  id: string;
  timestamp: string;
  transcript: string;
  transcriptEn?: string;
  mood?: Mood;
  symptoms: SymptomCode[];
  tookMeds?: boolean;
  pain?: number; // 0-10
  exercise?: boolean;
}

export interface MobilityAssessment {
  id: string;
  timestamp: string;
  tugSeconds: number; // Timed Up and Go
  pain: number; // 0-10
  flexionDeg: number;
}

export interface Order {
  id: string;
  timestamp: string;
  sku: string;
  title: string;
  titleTh: string;
  price: number; // THB
  takeRate: number; // share kept by the platform (0-1)
  kind: "subscription" | "consumable" | "service" | "hardware" | "emergency";
}

export interface PayerNotice {
  id: string;
  timestamp: string;
  icon: string;
  th: string;
  en: string;
  tone: "good" | "warn" | "bad" | "info";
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
  kind: "ai" | "rule" | "action" | "parent" | "money" | "team";
  th: string;
  en: string;
}

export interface QuickReply {
  label: string; // Thai
  labelEn: string;
  value: string; // what gets sent when tapped
}

export interface CardAction {
  id: string; // handled in lib/flows.ts
  label: string;
  labelEn: string;
}

export type ChatMessage =
  | { id: string; from: "bot" | "parent"; kind: "text"; text: string; textEn?: string; quick?: QuickReply[]; timestamp: string }
  | { id: string; from: "bot" | "parent"; kind: "voice"; src: string; sender?: string; caption?: string; captionEn?: string; timestamp: string }
  | { id: string; from: "parent"; kind: "image"; src: string; timestamp: string }
  | {
      id: string;
      from: "bot";
      kind: "card";
      icon: string;
      title: string;
      titleEn: string;
      body: string;
      bodyEn: string;
      tone?: "info" | "good" | "sos";
      action?: CardAction;
      done?: boolean;
      timestamp: string;
    }
  | {
      id: string;
      from: "bot";
      kind: "confirm-bp";
      readingDraft: Omit<Reading, "id" | "confirmed">;
      answered?: "yes" | "no";
      timestamp: string;
    }
  | { id: string; from: "bot"; kind: "emergency"; timestamp: string };

export interface AppState {
  version: number;
  scenario: ScenarioId;
  parent: Parent;
  payer: Payer;
  readings: Reading[];
  checkins: CheckIn[];
  assessments: MobilityAssessment[];
  orders: Order[];
  notices: PayerNotice[];
  chat: ChatMessage[];
  feed: FeedEvent[];
  flags: Record<string, string>; // step progress, e.g. { physioBooked: "<iso time>" }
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
  plan: { th: string; en: string }[];
  source: AiSource;
}

export interface CheckinResult {
  transcript: string;
  transcriptEn?: string;
  mood: Mood | null;
  symptoms: SymptomCode[];
  tookMeds: boolean | null;
  pain?: number | null;
  source: AiSource;
}

export interface AdvicePlan {
  headlineTh: string;
  headlineEn: string;
  steps: { th: string; en: string }[];
  source: AiSource;
}
