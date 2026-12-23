# API Reference

## `POST /api/v1/triage`
Submit an ED triage assessment.

**Request:** `multipart/form-data`
| Field | Type | Required | Description |
|---|---|---|---|
| `chief_complaint` | string | **Yes** | Terse clinical chief complaint (max 150 chars) |
| `age` | int | **Yes** | Patient age (0–130) |
| `sex` | string | **Yes** | `male` or `female` |
| `pain_score` | int | **Yes** | Pain score 0–10 |
| `vitals` | JSON string | No | `{"hr": int, "rr": int, "spo2": int, "temp": float, "bp_systolic": int, "bp_diastolic": int}` |
| `onset` | string | No | `<1 hour`, `1-6 hours`, `6-24 hours`, `>24 hours` |
| `arrival_mode` | string | No | `Ambulatory`, `Wheelchair`, `Stretcher`, `Ambulance` |
| `consciousness` | string | No | `Alert`, `Verbal`, `Pain`, `Unresponsive` (AVPU scale) |
| `mechanism` | string | No | `Fall`, `MVA`, `Assault`, `Penetrating`, `Other` (trauma) |
| `comorbidities` | JSON string | No | `{"cardiac_disease": bool, ...}` — 6 flags |
| `pregnancy` | string | No | `Yes`, `No`, `Unknown` (female patients) |
| `allergies` | string | No | Known allergies, brief (max 200 chars) |
| `image` | file | No | JPEG/PNG image, max 5 MB |

**Success Response (200):**
```json
{
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "triage_result": {
    "ats_category": "ATS-2",
    "ats_card": {
      "category": "ATS-2",
      "label": "Emergency",
      "time_target_min": 10,
      "color": "#ea580c"
    },
    "rationale": "The patient presents with chest pain suggestive of acute coronary syndrome given the central location, radiation to jaw, diaphoresis, and associated tachycardia (HR 110 bpm). Age over 65 was noted as a factor for lower threshold review.",
    "confidence": "high",
    "sources": ["emergency_triage_education_kit_-_second_edition.pdf p.220"],
    "disclaimer": "This is a research prototype, not a substitute for professional medical advice."
  },
  "vision_result": null,
  "latency_ms": 24714,
  "security_passed": true
}
```

**Blocked Response (400 — prompt injection / invalid input):**
```json
{
  "error": "Security policy violation: potentially malicious input detected.",
  "request_id": "...",
  "security_passed": false
}
```

**Rate-Limited Response (429):**
```json
{
  "error": "Rate limit exceeded. Please wait before submitting another request.",
  "request_id": "...",
  "security_passed": false
}
```

**Body Too Large (413):**
```json
{
  "error": "Request body exceeds 10 MB limit",
  "request_id": "...",
  "security_passed": false
}
```

**Service Unavailable — Circuit Open (503):**
```json
{
  "detail": "Service temporarily unavailable — downstream dependencies are failing."
}
```

## `GET /health`
Health check with per-component status (api, security, text_model, retrieval, vision_model, observability).  Each component reports `ok`, `degraded`, or `placeholder`.

## `GET /metrics`
Prometheus metrics endpoint.

## `GET /dashboard`
Lightweight HTML monitoring dashboard.
