# Tests

478 backend tests pass with 96% line coverage, and 43 frontend tests pass (counted 23 December 2026).

**What that does and does not show.** Coverage says which lines ran, not which dangerous inputs were tried. These tests check parsing, rules, limits and API contracts, with the language model replaced by a stand-in. They do not measure clinical safety. See [evaluation.md](evaluation.md) for runs against the real model.

## Backend

| Module | Tests | What it covers |
| --- | --- | --- |
| `test_security.py` | 92 | Text clean-up, injection patterns, size limits, image checks, rate limiter, circuit breaker, client address |
| `test_llm.py` | 62 | Prompt building, parsing the model's answers, the retrieval pipeline |
| `test_triage.py` | 59 | Choosing a category, merging text and image results, fallbacks |
| `test_api.py` | 48 | Endpoints, contracts, blocked prompts, headers, logging |
| `test_config.py` | 40 | Defaults and environment overrides |
| `test_assessment.py` | 32 | Scoring guideline quality before a document is used |
| `test_observability.py` | 20 | Metrics and log rotation |
| `test_chunk_metadata.py`, `test_migrate_metadata.py` | 32 | Guideline metadata and its migration |
| `test_retriever.py` | 5 | Guideline search |
| `eval/test_rule_safety.py` | 45 | Safety of the rule layer |
| `eval/test_triage_accuracy.py` | 34 | Written cases, with the model agreeing or trying to downgrade |
| `eval/test_safety_evaluation.py` | 9 | Behaviour when parts fail, non-medical input |
| `eval/test_retrieval_quality.py` | 1 | Skipped unless a guideline index is present |

```bash
pytest tests/ --cov=app --cov-report=term-missing
pytest tests/test_security.py       # one module
```

## Frontend

43 tests in six files cover the form, the result panel, the category badge, the header, the page as a whole and the API client.

```bash
cd frontend && npx vitest --run
```

## Evaluation Framework (`scripts/` + `tests/eval/`)

The evaluation framework has two distinct layers — only one measures model accuracy:

| Layer | What it tests | LLM | What it measures |
|||||
| **Unit eval** (`tests/eval/`) | 89 tests | **Mocked** | Plumbing correctness: safety escalation logic, degradation paths, injection blocking — validates the code around the model, not the model |
| **Live eval** (`scripts/run_triage_batch.py`) | 17 hand-written cases against running container | **Real** (MedGemma 4B Q4) | End-to-end ATS agreement between the live model and expected labels |

The unit eval runs in CI on every push. The live eval requires a running Ollama instance and is run manually.

- **`tests/eval/test_triage_accuracy.py`** — 34 tests: runs each case through `classify_text` with **mocked** LLM responses, verifying ATS agreement and that the safety escalation layer prevents under-triage
- **`tests/eval/test_safety_evaluation.py`** — 9 tests: Tier 3 degradation, non-medical input, hallucination resistance, injection blocking at security layer
- **`scripts/run_triage_batch.py`** — CLI runner for live evaluation against a running container (real model):
  ```bash
  # Single run
  python scripts/run_triage_batch.py --url http://localhost:8000

  # With JSON export and per-ATS breakdown
  python scripts/run_triage_batch.py --url http://localhost:8000 --output-json results.json

  # Consistency measurement across 3 repeat runs
  python scripts/run_triage_batch.py --url http://localhost:8000 --repeat 3 --output-json results.json
  ```
  Supports `--output-json`, `--repeat N`, per-category pass-rate bars, and aggregate statistics (mean ± stdev).

## CI/CD

GitHub Actions enforces quality gates on every push and pull request.

### Backend CI (`backend-ci.yml`)

Triggered on pushes to `main` and `dev/**` branches, and all PRs touching backend code.

| Job | What it does | Gates |
|-----|-------------|-------|
| **lint** | `ruff check app/ tests/` — fast Python linting (unused imports, style, logic errors) | Must pass |
| **test** | `pytest tests/ -v --cov=app --cov-fail-under=70` — full test suite with coverage enforcement | Must pass; depends on lint |
| *(docker-build)* | *Skipped in CI — requires pre-downloaded Ollama model files (~3.4 GB) that are gitignored. See [Docker Deployment](deployment.md) for local build instructions.* | — |

Test results are uploaded as JUnit XML artifacts on every run.

### Frontend CI (`frontend-pages.yml`)

Triggered on pushes to `main` and `dev/**` branches, and all PRs touching frontend code.

| Job | What it does | Gates |
|-----|-------------|-------|
| **lint** | `npm run lint` (eslint) | Must pass |
| **test** | `npx vitest --run` — component and utility tests | Must pass; depends on lint |
| **build** | `npm run build` — production Vite build | Must pass; depends on test |
| **deploy** | Deploy to GitHub Pages | Only on `main`; depends on build |

The `deploy` job runs exclusively on the `main` branch — PR and dev branch builds verify correctness without publishing.

### Path Filters

Both workflows use precise path filters to avoid unnecessary runs:

- Backend CI triggers on: `app/**`, `tests/**`, `scripts/**`, `requirements.txt`, `pytest.ini`, `main.py`, `Dockerfile`
- Frontend CI triggers on: `frontend/**`

### Required Checks

For PRs targeting `main`, the following must pass before merging:
- Backend: `lint` + `test` 
- Frontend: `lint` + `test` + `build`
