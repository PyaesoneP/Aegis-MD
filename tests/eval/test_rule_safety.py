"""Under-triage checks for the deterministic layer, with no LLM in the loop.

``test_triage_accuracy`` stubs the model with the expected answer, so it cannot
measure accuracy. These cases exercise what still protects a patient when the
model is wrong or offline.
"""

import pytest

from app.llm import LLMError, RagResponse
from app.models import TriageInput, Vitals
from app.triage import ATS_RANK, _select_ats, classify_text
from tests.eval.test_triage_accuracy import CASES, _case_to_triage_input


def _input(complaint="feeling unwell", age=40, consciousness=None, **vitals):
    return TriageInput(
        chief_complaint=complaint, age=age, sex="male", pain_score=0,
        consciousness=consciousness, vitals=Vitals(**vitals),
    )


@pytest.fixture
def llm_offline(monkeypatch):
    def fail(**_):
        raise LLMError("offline")
    monkeypatch.setattr("app.triage.rag_response", fail)


def _llm_says(monkeypatch, category):
    monkeypatch.setattr(
        "app.triage.rag_response",
        lambda **_: RagResponse(
            ats_category=category, rationale="stub", confidence="high", sources=[]
        ),
    )


@pytest.mark.parametrize("complaint,floor", [
    ("wound check, now febrile, rigors and confused", "ATS-2"),
    ("suture removal, collapsed in waiting room, bp 70/40", "ATS-1"),
    ("unconscious, not breathing", "ATS-1"),
    ("found with no pulse", "ATS-1"),
    ("came for routine review, very drowsy and grey", "ATS-2"),
    ("crushing pressure in chest radiating to left arm", "ATS-2"),
    ("dressing check, wound infected with pus", "ATS-3"),
    ("no improvement in chest pain", "ATS-2"),
    ("no fever, chest pain since morning", "ATS-2"),
])
def test_dangerous_complaint_is_never_under_triaged(complaint, floor, llm_offline):
    result = classify_text(_input(complaint))
    assert ATS_RANK[result.ats_category] >= ATS_RANK[floor]


@pytest.mark.parametrize("complaint,expected", [
    ("routine blood test", "ATS-3"),              # "uti" inside "routine"
    ("uti symptoms", "ATS-4"),
    ("sore throat, denies chest pain", "ATS-4"),
    ("sore throat, no chest pain or shortness of breath", "ATS-4"),
    ("minor rash on forearm, no fever", "ATS-5"),
    ("sprained ankle", "ATS-4"),
    ("two seizures today", "ATS-2"),
])
def test_whole_words_inflections_and_negation(complaint, expected):
    assert _select_ats(complaint) == expected


@pytest.mark.parametrize("kwargs,expected", [
    ({"consciousness": "Unresponsive"}, "ATS-1"),
    ({"bp_systolic": 79}, "ATS-1"),
    ({"bp_systolic": 80}, "ATS-2"),
    ({"rr": 9}, "ATS-1"),
    ({"spo2": 89}, "ATS-2"),
    ({"hr": 151}, "ATS-2"),
    ({"consciousness": "Verbal"}, "ATS-2"),
    ({"temp": 39.0}, "ATS-3"),
    ({"spo2": 98, "hr": 75, "rr": 14, "temp": 36.8, "bp_systolic": 120}, "ATS-5"),
])
def test_vitals_raise_an_administrative_visit(kwargs, expected, llm_offline):
    assert classify_text(_input("suture removal", **kwargs)).ats_category == expected


def test_adult_limits_do_not_apply_to_children(llm_offline):
    child = _input("suture removal", age=1, hr=155, rr=32, bp_systolic=85)
    assert classify_text(child).ats_category == "ATS-5"


def test_llm_can_raise_a_keyword_ats5(monkeypatch):
    _llm_says(monkeypatch, "ATS-2")
    assert classify_text(_input("suture removal")).ats_category == "ATS-2"


def test_llm_cannot_lower_a_vitals_floor(monkeypatch):
    _llm_says(monkeypatch, "ATS-5")
    result = classify_text(_input("suture removal", spo2=82))
    assert result.ats_category == "ATS-2"
    assert "SpO2 82%" in result.rationale


@pytest.mark.parametrize("case", CASES, ids=lambda c: c.name)
def test_labelled_cases_are_not_under_triaged_offline(case, llm_offline):
    result = classify_text(_case_to_triage_input(case))
    assert ATS_RANK[result.ats_category] >= ATS_RANK[case.expected_ats]
