# Codex log

Use of Codex is 20% of the score. Log **every** Codex task as you go: time, who, the prompt, what came back, what you kept. Screenshot good moments for the deck.

| Time | Who | Task given to Codex | Result | Kept? |
|------|-----|---------------------|--------|-------|
| 12:34-13:00 | Hazel | _Starter scaffold made with Claude Code, not Codex:_ Next.js app, split-screen demo, rules + 40 tests, 4 API routes with demo cache, seed data, demo images | Working end-to-end demo with cached AI answers | Yes |
| 13:00-13:30 | Hazel | _Made with Claude Code, not Codex:_ English-first UI, two-way interactive demo, scenario 1 (hypertension) and 2 (knee arthritis), care-team panel, revenue counter, drift/pain/fall-risk rules (+7 tests) | Both scenarios run end to end | Yes |
| | | | | |

## Ideas for Codex tasks (from the plan)

1. Wire a real OpenAI key and tune the prompts in `app/api/*/route.ts` against the demo images; log before/after outputs.
2. "Add Vitest tests for `lib/symptoms.ts` covering Isan dialect phrases for dizziness, chest pain and falls."
3. "Add a weekly digest card to the caregiver dashboard summarising the last 7 days (readings, pills, symptoms) in plain Thai."
4. "Add a medicine-bag photo step to onboarding that turns the label into a reminder schedule."
5. "Make the split-screen page responsive below 1200 px (stack the phones)."
6. Debugging, refactors, README screenshots, architecture diagram.
