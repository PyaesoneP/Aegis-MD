"""Deterministic urgency floors: complaint keywords and vital signs.

Two properties matter more than coverage here:

* A rule may only ever *raise* urgency. Nothing in this module can hold a
  patient at a low category when another signal is worse.
* Terms match whole words. Plain substring matching read "routine" as "uti".

Vital-sign thresholds follow the adult clinical descriptors in the ACEM
Australasian Triage Scale guidelines where those give a number. They are a
research safety net, not a validated clinical instrument.
"""

import re
from functools import lru_cache

from app.models import ATSCategory, TriageInput

ADULT_AGE = 16

# "denies any chest pain", "no fever or chest pain". Deliberately narrow: only a
# modifier or another listed term may sit between the cue and the term, so
# "no improvement in chest pain" still counts as chest pain.
_NEGATION_CUE = r"(?:no|denies|denied|denying|without|nil|negative for)"
_NEGATION_MODIFIER = r"(?:(?:any|active|current|new|obvious|associated|history of)\s+)*"
_SUFFIX = r"(?:s|es|d|ed)?"
_TEXT_BP = re.compile(r"\bbp\s*:?\s*(\d{2,3})\s*/\s*\d{2,3}\b")


@lru_cache(maxsize=None)
def _term_pattern(terms: tuple[str, ...]) -> re.Pattern[str]:
    # Longest first, so "active seizure" wins over "seizure".
    ordered = sorted(terms, key=len, reverse=True)
    body = "|".join(re.escape(term).replace(r"\ ", r"\s+") for term in ordered)
    return re.compile(rf"\b(?:{body}){_SUFFIX}\b")


@lru_cache(maxsize=None)
def _negated_list_pattern(terms: tuple[str, ...]) -> re.Pattern[str]:
    ordered = sorted(terms, key=len, reverse=True)
    body = "|".join(re.escape(term).replace(r"\ ", r"\s+") for term in ordered)
    term = rf"(?:{body}){_SUFFIX}"
    joined = rf"{term}(?:\s*(?:/|\bor\b|\band\b)\s*{_NEGATION_MODIFIER}{term})*"
    return re.compile(rf"\b{_NEGATION_CUE}\s+{_NEGATION_MODIFIER}{joined}\b")


def strip_negated(text: str, vocabulary: tuple[str, ...]) -> str:
    """Remove explicitly negated findings so they cannot match later."""
    return _negated_list_pattern(vocabulary).sub(" ; ", text)


def matches(text: str, terms: tuple[str, ...]) -> bool:
    return _term_pattern(terms).search(text) is not None


def vitals_floor(triage_input: TriageInput) -> tuple[ATSCategory, str] | None:
    """Minimum urgency implied by recorded observations, with the reason.

    Heart rate, respiratory rate and blood pressure limits apply to adults
    only, because normal ranges differ in children. Oxygen saturation and
    level of consciousness apply at any age.
    """
    v = triage_input.vitals
    adult = triage_input.age >= ADULT_AGE
    systolic = v.bp_systolic
    if systolic is None and (found := _TEXT_BP.search(triage_input.chief_complaint.lower())):
        systolic = int(found.group(1))

    checks: list[tuple[bool, ATSCategory, str]] = [
        (triage_input.consciousness == "Unresponsive", "ATS-1", "unresponsive on AVPU"),
        (v.hr is not None and v.hr < 30, "ATS-1", f"heart rate {v.hr}"),
        (v.rr is not None and v.rr < 10 and adult, "ATS-1", f"respiratory rate {v.rr}"),
        (systolic is not None and systolic < 80 and adult, "ATS-1", f"systolic BP {systolic}"),
        (triage_input.consciousness in ("Pain", "Verbal"), "ATS-2", "reduced consciousness on AVPU"),
        (v.spo2 is not None and v.spo2 < 90, "ATS-2", f"SpO2 {v.spo2}%"),
        (systolic is not None and systolic < 90 and adult, "ATS-2", f"systolic BP {systolic}"),
        (v.hr is not None and (v.hr < 50 or v.hr > 150) and adult, "ATS-2", f"heart rate {v.hr}"),
        (v.rr is not None and v.rr >= 30 and adult, "ATS-2", f"respiratory rate {v.rr}"),
        (v.spo2 is not None and v.spo2 < 95, "ATS-3", f"SpO2 {v.spo2}%"),
        (v.hr is not None and v.hr > 120 and adult, "ATS-3", f"heart rate {v.hr}"),
        (v.temp is not None and (v.temp >= 39.0 or v.temp < 35.0), "ATS-3", f"temperature {v.temp}"),
    ]
    # Ordered most urgent first, so the first hit is the floor.
    return next(((ats, reason) for hit, ats, reason in checks if hit), None)


HEAD_INJURY_TERMS = ("head injury", "head trauma", "hit head", "struck head", "head strike")
ABDOMINAL_PAIN_TERMS = (
    "abdominal pain", "abdo pain", "abdominal cramp", "pelvic pain", "vaginal bleeding",
)


def context_floor(triage_input: TriageInput, asserted: str) -> tuple[ATSCategory, str] | None:
    """Minimum urgency when a risk factor changes what a complaint means.

    ``asserted`` is the complaint with negated findings already removed.
    """
    if triage_input.pregnancy == "Yes" and matches(asserted, ABDOMINAL_PAIN_TERMS):
        return "ATS-2", "abdominal pain or bleeding in pregnancy"
    if triage_input.comorbidities.anticoagulants and matches(asserted, HEAD_INJURY_TERMS):
        return "ATS-3", "head injury while taking anticoagulants"
    return None
