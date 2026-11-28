# ห่วงใย Huang Yai: care from afar

**Your parents' health, watched over every day, even when you live 500 km away.**

Codex Hackathon (Health and Wellness track), 28 November 2026. All people and data in this demo are fictional.

> Screening support, not medical advice. Emergency in Thailand: **1669**.

## Problem
Thailand is ageing fast, and many rural parents with high blood pressure or diabetes live far from their working-age children in Bangkok or abroad. Pills get missed, readings go unchecked, and warning signs are noticed late.

## Users
| Who | Role |
|---|---|
| **Payer**: adult son or daughter (30-50) working in the city | Pays, sets up, gets LINE alerts and approves care with one tap (PromptPay) |
| **Patient**: parent (60+) in a rural province | Needs zero digital literacy: LINE voice notes, big buttons, a smart pillbox, a Bluetooth cuff, an SOS pendant |
| **Local care team**: village health volunteer (อสม.), community nurse, physio | Paid home visits and triage when the system or the family calls them |

## Solution
The parent never learns a new app. AI turns paper check-ups, Thai voice notes and photos into structured data; **fixed rules, not the AI, decide alerts**. The payer sees one calm LINE dashboard where every tap changes something real at the parent's home: a nurse visit, low-salt lunches, home physio, an ambulance escort. Instead of untraceable cash that parents hoard, the child buys specific health outcomes ("earmarked remittance").

## Prototype: two interactive demo scenarios
Open `/`: the parent's LINE chat (left), the local care team, revenue and a behind-the-scenes feed (middle), the payer's dashboard (right). A 4-step guide at the top says what to click next. **Actions flow both ways**: payer taps show up in the parent's chat; the parent's devices show up on the payer's phone. English by default, Thai toggle. Press **Reset demo** between rehearsals.

### Scenario 1: hypertension (Mae Somsri, 62, Khon Kaen ↔ daughter Ploy, 34, Bangkok)
1. **Check-up scan + care plan**: Ploy snaps Mum's paper discharge sheet (145/92) → AI summary, editable values, yellow baseline from rules, AI-drafted 90-day plan → Mum consents → Ploy starts the plan (฿897) → Nurse Prapai's Isan voice note appears in Mum's chat.
2. **Adherence + nutrition**: Ploy buys low-salt lunch boxes (฿1,290) → delivery card in Mum's chat. Mum opens her smart pillbox (device button) → Ploy gets "Mum took her morning meds at 08:05".
3. **Trend monitoring**: Mum uses the Bluetooth cuff (151/95) → Ploy gets a yellow drift alert (BP up 3 readings in a row) and taps "Send nurse" (฿400) → Mum's chat says the nurse is coming → the nurse appears in the middle panel to log the visit.
4. **SOS pendant**: Mum presses the pendant → Nurse Prapai is on the line in Mum's chat; Ploy gets a full red alert with live GPS, the nurse's triage audio and **Call 1669** first → Ploy authorises the ambulance + escort (฿1,500) → Mum's chat shows it is on the way.

### Scenario 2: knee arthritis (Por Chai, 68, Mae Rim, Chiang Mai ↔ son Krit, 41, Rayong)
1. **Functional assessment**: Nurse Jan records a Timed Up and Go (19 s) and pain 7/10 (middle panel) → Krit gets a Mobility ScoreCard (high fall risk); the recovery bundle unlocks.
2. **Home physio**: Krit books 8 home visits (฿4,800) → visit card + voice-guided stretches in Dad's chat → Dad presses ▶ Start → Krit sees "stretches done" → Physio Nok uploads a clip (knee bend 95° → 110°).
3. **Joint nutrition**: Krit turns on the auto-refill joint pack (฿790/month) → Dad taps "Got it" → refill reminder for Krit.
4. **Equipment + safety**: Nurse Jan's home photo check flags slippery tiles → Krit buys a fitted quad cane and grab bars → Physio Nok fits them → photo confirmation, Timed Up and Go now 12.5 s, status back to green.

Also try: quick-reply and typed check-ins ("แม่เจ็บหน้าอก" = chest pain → emergency), the Thai voice-note sample, BP photos read back for confirmation, and "Send love" / "Ask for BP check" from the payer.

**Safety nets**: every AI call has a cached answer for the demo files, so it works offline or without a key ("Offline demo answers" switch). A keyword safety net means red-flag words always trigger the emergency rule even if the AI misses them.

## Alert rules (`lib/rules.ts`, demo thresholds, to be set by a clinician)
| Level | Trigger |
|---|---|
| Green | Latest BP under 140/90, pills taken, no symptoms |
| Yellow | Latest BP 140/90 or higher; BP drifting up 3 readings in a row (≥130); pills missed 2 days in a row; fasting sugar 126+; knee pain 7/10+; Timed Up and Go 13.5 s+ |
| Red | BP 160/100+ twice in 7 days, or one reading 180/110+, or sugar under 70 or 250+ |
| Emergency | Red-flag symptom in the last 24 h: chest pain, slurred speech, one-sided weakness, fall, fainting, SOS button |

## Use of Codex
See [`CODEX_LOG.md`](CODEX_LOG.md).

## Impact
- Targets Thailand's biggest preventable burden: uncontrolled high blood pressure and diabetes in older adults.
- Catches worsening trends days earlier and turns them into a concrete action (a local visit, a teleconsult) instead of a late hospital admission.
- Gives village health volunteers paid, clearly briefed work.

## Scalability and business model
The payer pays, not the parent or the government. Revenue stack (example prices, to validate; the demo shows the platform's cut live):

| Stream | Demo examples | Platform take |
|---|---|---|
| Subscription | Huang Yai Care ฿299/month; 90-day care cycle ฿897 | 100% |
| Consumables | Low-salt lunch boxes ฿1,290; heart vitamin pack ฿690/mo; joint pack ฿790/mo (auto-refill) | 30-40% margin |
| Services | Nurse visit ฿400; teleconsult ฿350; home physio 8 visits ฿4,800 | 15-22% commission |
| Hardware | Quad cane ฿890; grab bars + mats installed ฿1,650 | 30-35% margin + install fee |
| Emergency SLA | Ambulance + hospital escort ฿1,500 | 40% |

**Flywheel**: low-friction entry (paper check-up or nurse visit, zero digital literacy) → earmarked remittance (buy outcomes, not cash) → predictable revenue stack. Distribution: hospital discharge (e.g. BDMS), employers (a staff benefit for people whose parents live upcountry) and insurers. LINE has 50M+ Thai users, so there is no app to install.

**To check before a pilot**: Thai FDA rules on advertising health products and supplements (no health claims; pharmacist review), medical-device classification, PDPA data processing agreements.

## Safety and privacy
- Not a diagnosis: rules decide alerts; the AI only reads, summarises and drafts advice. Emergencies never go to the AI.
- PDPA: the parent consents themself; minimal data (no national ID); deletion on request. A real deployment keeps data in Thailand or with an approved processor.
- Every AI output is logged for audit; numbers are read back to the parent to confirm.

## Run it locally
```bash
npm install
cp .env.example .env.local   # optional: add OPENAI_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # rules tests (Vitest)
```

## Tech
Next.js 16 (App Router) + TypeScript + Tailwind 4, Recharts, Vitest. OpenAI API (vision for photos and reports, `gpt-4o-mini-transcribe` for Thai voice, structured JSON outputs) via plain `fetch`. State lives in the browser (localStorage, synced across tabs) so the demo runs on Vercel with no database.

```
app/page.tsx                split demo
app/parent, /dashboard, /onboarding   full-screen versions
app/api/read-bp             photo -> {sys, dia, pulse}
app/api/read-report         check-up image -> lab values + Thai summary
app/api/checkin             voice/text -> transcript -> {mood, symptoms, tookMeds}
app/api/advice              alert + history -> Thai advice plan
lib/rules.ts (+ tests)      alert levels: fixed code, never the LLM
lib/symptoms.ts             red-flag keyword safety net
lib/demo-cache.ts           cached AI answers for the demo files
lib/store.ts                browser store + rule re-evaluation + feed
lib/scenarios.ts            both stories: people, seed data, prices, steps, devices, team actions
lib/flows.ts                cross-screen effects (payer → parent, devices → payer, care team → both)
public/demo/                fake discharge sheet, 3 BP photos, Thai voice clips (macOS "Kanya" voice)
scripts/make-demo-assets.mjs  regenerates the demo images
```
