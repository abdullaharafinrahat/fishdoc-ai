# FishDoc AI — Progress Log

## Stage 1: Workspace Inspection & Backend Core
- Verified Python 3.13.18, Node v20.20.2, npm 10.8.2, git, psql.
- Verified `gemini-3.5-flash-lite` GA specs and `MatsyaDx-BD` v2 (CC BY 4.0, DOI `10.17632/sxkynv9t7n.2`, 2,137 images / 86 fish) via web search.
- Built FastAPI backend with:
  - Fixed code-based urgency rules (`app/urgency.py`)
  - Code-enforced non-diagnosis & no-dosage safety guardrails (`app/safety.py`)
  - Cited knowledge base marked `not_yet_expert_reviewed` (`app/knowledge.py`)
  - Image quality checks (resolution, brightness, blur variance) (`app/image_quality.py`)
  - SQLite repository (`app/db.py`) with per-owner access control and delete-all-data support
  - Swappable `GeminiProvider` + `LocalInvestigationProvider` (`app/llm_provider.py`)
  - Single assistant orchestrating the 5 tools (`app/assistant.py`)
- Ran `pytest`: **6/6 tests passed**.

## Stage 2: Frontend & Media
- Generated app logo (`frontend/public/images/fishdoc-logo.png`) and empty-state pond illustration (`frontend/public/images/empty-state-pond.png`).
- Built Next.js 14 + TypeScript + Tailwind CSS responsive UI:
  - Left sidebar (drawer on mobile), New Case, Case History, Disease Library, Language toggle (Bangla default / English), Theme toggle, Settings.
  - Center chat column with SSE streaming, quick replies, citations, read-aloud, voice input, and client-side photo compression.
  - Right collapsible case panel + printable report view (`window.print()`).

## Next Steps (Post-Approval / With Keys)
- Set `GEMINI_API_KEY` to benchmark live `gemini-3.5-flash-lite` minimal vs. higher thinking levels on informal Bangla farmer queries.
- Run fish-level cross-validation training on MatsyaDx-BD v2 and compare MobileNetV3 / EfficientNet-B0 against Gemini Vision before enabling any custom classifier.
- Have a qualified Bangladeshi fisheries expert review every Disease Library entry and remove `not_yet_expert_reviewed` badges once approved.
