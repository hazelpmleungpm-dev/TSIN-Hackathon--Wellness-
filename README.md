# ห่วงใย Huang Yai: care from afar

**Your parents' health, watched over every day, even when you live 500 km away.**

Codex Hackathon (Health and Wellness track), 28 November 2026. All people and data in this demo are fictional.

> Screening support, not medical advice. Emergency in Thailand: **1669**.

## Problem
Thailand is ageing fast, and many rural parents with high blood pressure or diabetes live far from their working-age children in Bangkok or abroad. Pills get missed, readings go unchecked, and warning signs are noticed late.

## Users
| Who | Role |
|---|---|
| **Family caregiver** (adult son or daughter, 30-50, in the city) | Pays, sets up, gets alerts and a weekly digest |
| **Parent** (50+, rural) | Answers a daily LINE check-in by voice or buttons; sends a photo of the BP monitor |
| **Local carer** (village health volunteer อสม. or community nurse) | Paid home visit when the family taps "send local carer" |

## Solution
The parent needs no new app: a LINE chat with voice notes, photos and four big buttons. The AI reads the photo, understands the Thai voice note and explains things in plain Thai. **Fixed rules, not the AI, decide the alert level**, and the family sees one calm dashboard with three actions: call mum, send local carer, teleconsult.

## Prototype (what works)
- **Split-screen demo** (`/`): parent's LINE-style chat (left), "behind the scenes" feed showing which step was AI and which was a rule (middle), caregiver dashboard (right).
- **Onboarding**: add parent → photo of check-up report → AI summary in Thai with editable values → baseline traffic light from rules → parent gives own PDPA consent.
- **Parent chat**: quick-reply check-in, Thai voice note → transcript → symptoms and pills, BP photo → numbers read back ("165/100 ใช่ไหมคะ?") → saved only when confirmed, pill reminder with a packet photo, red help button.
- **Dashboard**: big traffic light (colour + icon + word), plain sentence, 7-day BP chart with target band, pill dots, alert card (what happened / why: the rule / what to do), AI advice plan, full-screen emergency with 1669 first.
- **Safety nets**: every AI call has a cached answer for the demo files, so it works offline or without a key; "Offline demo answers" switch in the header; keyword safety net so red-flag words always trigger the emergency rule even if the AI misses them.

### Demo script (60 s)
1. Ton uploads mum's check-up (right phone) → yellow baseline.
2. Mum sends the voice note (🎤 → sample clip: "เวียนหัว…") and the BP photo (📷 → 165/100) and taps ใช่.
3. Ton's dashboard turns **red**: "over 160/100 twice in 7 days". He opens the advice and taps **send local carer**; mum's chat says the carer is coming.
4. Mum types "แม่เจ็บหน้าอก" (chest pain) → full red emergency screen, call 1669 first.
Use **Reset demo** between rehearsals.

## Alert rules (`lib/rules.ts`, demo thresholds, to be set by a clinician)
| Level | Trigger |
|---|---|
| Green | Latest BP under 140/90, pills taken, no symptoms |
| Yellow | Latest BP 140/90 or higher, or pills missed 2 days in a row, or fasting sugar 126+ |
| Red | BP 160/100+ twice in 7 days, or one reading 180/110+, or sugar under 70 or 250+ |
| Emergency | Red-flag symptom in the last 24 h: chest pain, slurred speech, one-sided weakness, fall, fainting, help button |

## Use of Codex
See [`CODEX_LOG.md`](CODEX_LOG.md).

## Impact
- Targets Thailand's biggest preventable burden: uncontrolled high blood pressure and diabetes in older adults.
- Catches worsening trends days earlier and turns them into a concrete action (a local visit, a teleconsult) instead of a late hospital admission.
- Gives village health volunteers paid, clearly briefed work.

## Scalability and business model
- **Family subscription** (~199-399 THB/month, to validate), **care-visit commission**, **partner bookings** (home lab tests, teleconsults, check-ups with hospital partners), **B2B2C** (employers, insurers).
- LINE has 50M+ Thai users, so there is no app to install; the same rules engine and API routes serve a real LINE Messaging API bot next.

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
data/seed.json              Mae Somsri: 7 days of readings and check-ins
public/demo/                fake report, 3 BP photos, Thai voice clip (macOS "Kanya" voice)
scripts/make-demo-assets.mjs  regenerates the demo images
```
