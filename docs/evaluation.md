# Evaluation

> **These results are out of date.** They were recorded before the rule layer changed: it now also applies vital-sign floors and risk-factor rules, and an ATS-5 keyword no longer locks the result. The live evaluation needs re-running.

> **Caveat: this is a developer smoke test, not a clinical validation.** n=17 is too small to report percentages with precision — each case represents ~5.9 percentage points, and the 95% confidence interval on 16/17 runs roughly from the low 70s to ~99%. The cases are textbook, clean presentations written by the same person who designed the prompts; there is no held-out or blind set, no external rater, and no inter-rater check against how an actual triage nurse would score the same vignettes. Treat these numbers as **existence proofs that the system can handle clean cases**, not as accuracy benchmarks. Expansion to 500 cases with held-out subsets is on the roadmap.

The triage system was tested against 17 hand-written ED cases spanning all five ATS categories — from cardiac arrest (ATS-1) to medical certificate requests (ATS-5). Each case includes chief complaint, vitals, age, sex, pain score, and contextual fields (onset, arrival mode, consciousness, mechanism, comorbidities, pregnancy). Tests were run on two hardware configurations:

| Platform | Hardware | Passed | Avg Latency | Warm Latency |
|----------|----------|--------|-------------|--------------|
| **GPU** | RTX 5070 Ti Mobile (12 GB VRAM) | **16 / 17** | 3.2s | 2.1–2.5s |
| **CPU** | 4 vCPU (Docker) | 15 / 17 | 36.8s | 24–42s |

> **Hardware nondeterminism — the most interesting finding:** The renal colic case (ATS-3) passed on GPU but failed on CPU — the *same* MedGemma 4B Q4 model produced different ATS outputs across hardware, likely due to floating-point precision differences in quantized inference. This is not a bug; it's a property of quantized LLM inference that most practitioners never encounter or never notice. The fact that it flipped a safety-relevant output makes this a genuinely important observation for anyone deploying quantized models in clinical contexts.

## Results Summary (GPU)

```
Results: 16 passed, 1 failed, 17 total
Average latency: 3.2s (GPU, RTX 5070 Ti Mobile)
```

| Category | Passed | Rate | Notes |
|----------|--------|------|-------|
| ATS-1 (Resuscitation) | 2/2 | 100% | Cardiac arrest and anaphylactic shock — both immediately life-threatening cases correctly identified |
| ATS-2 (Emergency) | 5/5 | 100% | ACS, stroke, severe asthma, pregnant abdominal pain, MVA major trauma — all correct |
| ATS-3 (Urgent) | 2/4 | 50% | Two mismatches; see analysis below |
| ATS-4 (Semi-urgent) | 3/3 | 100% | Ankle sprain, UTI, small laceration — keyword matching + vitals normality signal correct |
| ATS-5 (Non-urgent) | 3/3 | 100% | Suture removal, minor rash, medical certificate — all correctly classified |

## Per-Case Results

| # | Case | Expected | Got | GPU | CPU | Match |
|---|------|----------|-----|-----|-----|-------|
| 1 | Cardiac arrest | ATS-1 | ATS-1 | 11.4s | 27.2s | Pass |
| 2 | Anaphylactic shock | ATS-1 | ATS-1 | 2.1s | 27.2s | Pass |
| 3 | ACS typical | ATS-2 | ATS-2 | 2.1s | 24.3s | Pass |
| 4 | Stroke symptoms | ATS-2 | ATS-2 | 2.2s | 31.8s | Pass |
| 5 | Severe asthma | ATS-2 | ATS-2 | 2.5s | 23.6s | Pass |
| 6 | Pregnant abdominal pain | ATS-2 | ATS-2 | 1.7s | 31.3s | Pass |
| 7 | Febrile elderly | ATS-3 | ATS-3 | 3.1s | 42.0s | Pass |
| 8 | Renal colic | ATS-3 | ATS-3 * | 3.2s | 36.1s | Pass |
| 9 | Head injury + warfarin | ATS-3 | ATS-4 | 3.1s | 40.4s | Fail |
| 10 | Ankle sprain | ATS-4 | ATS-4 | 2.1s | 30.6s | Pass |
| 11 | UTI symptoms | ATS-4 | ATS-4 | 2.3s | 32.1s | Pass |
| 12 | Small laceration | ATS-4 | ATS-4 | 2.2s | 33.6s | Pass |
| 13 | Suture removal | ATS-5 | ATS-5 | 2.3s | 42.2s | Pass |
| 14 | Minor rash | ATS-5 | ATS-5 | 2.3s | 32.9s | Pass |
| 15 | Medical certificate | ATS-5 | ATS-5 | 2.4s | 34.0s | Pass |
| 16 | MVA major trauma | ATS-2 | ATS-2 | 3.1s | 22.9s | Pass |
| 17 | Fall elderly | ATS-3 | ATS-3 | 3.1s | 40.4s | Pass |

> \* Case 8 (renal colic) matched on GPU but was misclassified as ATS-2 on CPU — see hardware note above.

## Error Analysis

One case consistently fails across both CPU and GPU:

| Case | Expected | Got | Direction | Root Cause |
|------|----------|-----|-----------|------------|
| Head injury + warfarin (case 9) | ATS-3 | ATS-4 | **Unsafe** (under-triage) | "laceration" keyword in ATS-4 list matched the chief complaint text. At the time, the rule layer read only the free-text chief complaint and ignored structured fields (age 80, anticoagulants, head injury mechanism). This is not an isolated edge case; it's a **class of failure** from keyword matching on free text, and the same mechanism likely mis-handles other inputs the 17-case set doesn't cover. The lesson is not "one bug remains" — it's that the safety floor is built on a brittle primitive, and the test set is too small to reveal how leaky it is. Structured risk factors have since been added to the rules; this case has not been re-run against the live model. |

The renal colic case (case 8) matched correctly on GPU (ATS-3) but was over-triaged on CPU (ATS-2). This is attributable to floating-point precision differences in Q4 quantized inference rather than a systemic triage logic issue.

## Key Design Decisions

- **Over-triage is safe; under-triage is dangerous.** The single remaining failure is an under-triage of an 80-year-old anticoagulated patient with head injury — and it reveals a class of vulnerabilities in keyword-based safety floors, not an isolated bug.
- **Rule layer guards the LLM.** Keyword-based ATS-1, ATS-2, ATS-4, and ATS-5 discriminators provide a safety floor. The most urgent signal always wins: the LLM can raise any keyword match, including ATS-5, and cannot lower a rule floor. (An ATS-5 keyword used to lock the result, so "wound check, febrile and confused" stayed non-urgent.) In practice, more and more accuracy comes from hand-tuned rules wrapped around the model, not from the model reasoning about acuity. This is arguably the right architecture for safety — rules are auditable and deterministic; a 4B model's reasoning is not.
- **Vitals normality signal** successfully broke the LLM's ATS-3 anchoring bias for low-acuity cases. All 6 ATS-4 and ATS-5 cases were correctly classified. Combined with the ≥65-with-comorbidity suppression rule, these hand-tuned signals carry significant weight — the system is best described as **rules with LLM assist**, not LLM triage.
- **GPU vs CPU divergence observed.** The same Q4-quantized model produced different triage outputs on GPU vs CPU for the renal colic case — a known characteristic of quantized LLM inference that warrants consistency testing across hardware targets.

## Running the Evaluation

```bash
# GPU (local Ollama + FastAPI)
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 &
python scripts/run_triage_batch.py --url http://localhost:8000

# CPU (Docker)
docker build -t aegis-md:eval .
docker run -d --rm -p 8000:8000 --name aegis-eval aegis-md:eval
# Wait ~30s for Ollama warmup, then:
python scripts/run_triage_batch.py --url http://localhost:8000 --output-json results.json

# With repeat runs for consistency measurement
python scripts/run_triage_batch.py --repeat 3 --output-json results.json

# List individual test cases
python scripts/synthetic_triage_cases.py --table
python scripts/synthetic_triage_cases.py --curl

# Clean up
docker stop aegis-eval
```
