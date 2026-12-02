"""Timeless Centurion telemetry client for Legacy Computing Site Legionnaire."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any

LEGIONNAIRE_ID = "leg-site-lcs"
DEFAULT_CENTURION_URL = "https://timeless.legacycomputingservices.com"


def centurion_config() -> tuple[str, str]:
    url = (os.environ.get("CENTURION_URL") or DEFAULT_CENTURION_URL).strip().rstrip("/")
    token = (os.environ.get("CENTURION_TOKEN") or "").strip()
    return url, token


def post_centurion(path: str, payload: dict[str, Any], timeout: int = 12) -> dict[str, Any]:
    base_url, token = centurion_config()
    if not token:
        return {"ok": False, "sent": False, "reason": "CENTURION_TOKEN not set"}

    url = f"{base_url}{path}"
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "User-Agent": "LegacyComputingLegionnaire/1.0",
            "X-Centurion-Token": token,
            "Authorization": f"Bearer {token}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            parsed = json.loads(raw) if raw else {"ok": True}
            if isinstance(parsed, dict):
                parsed.setdefault("sent", True)
            return parsed
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace") if err.fp else str(err)
        return {"ok": False, "sent": False, "status": int(err.code), "error": raw[:400]}
    except Exception as exc:
        return {"ok": False, "sent": False, "error": str(exc)[:400]}


def send_heartbeat(
    *,
    version: str | None = None,
    ci_status: str | None = None,
    ci_summary: str | None = None,
    patrol_status: str | None = None,
    tls_days_remaining: int | None = None,
    cve_count: int | None = None,
    patrol_summary: str | None = None,
    subsystems: dict[str, Any] | None = None,
    runtime_counts: dict[str, Any] | None = None,
    auto_resolve_layers: list[str] | None = None,
    verification_note: str | None = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {"legionnaireId": LEGIONNAIRE_ID}
    if version is not None:
        payload["version"] = version
    if ci_status is not None:
        payload["ciStatus"] = ci_status
    if ci_summary is not None:
        payload["ciSummary"] = ci_summary
    if patrol_status is not None:
        payload["patrolStatus"] = patrol_status
    if tls_days_remaining is not None:
        payload["tlsDaysRemaining"] = int(tls_days_remaining)
    if cve_count is not None:
        payload["cveCount"] = int(cve_count)
    if patrol_summary is not None:
        payload["patrolSummary"] = patrol_summary
    if subsystems is not None:
        payload["subsystems"] = subsystems
    if runtime_counts is not None:
        payload["runtimeCounts"] = runtime_counts
    if auto_resolve_layers:
        payload["autoResolveLayers"] = auto_resolve_layers
    if verification_note:
        payload["verificationNote"] = verification_note
    return post_centurion("/api/centurion/heartbeat", payload)


def report_incident(
    *,
    title: str,
    source_layer: str = "ci",
    category: str = "site_alert",
    severity: str = "high",
    detail: str = "",
    dedup_key: str = "",
    remediation_tier: str = "tier2_pr_ci",
    remediation_action: str = "",
    remediation_pr_url: str = "",
    status: str = "open",
) -> dict[str, Any]:
    payload = {
        "legionnaireId": LEGIONNAIRE_ID,
        "title": str(title or "")[:240],
        "sourceLayer": source_layer,
        "category": category,
        "severity": severity,
        "status": status,
        "detail": str(detail or "")[:4000],
        "dedupKey": str(dedup_key or "")[:160],
        "remediationTier": remediation_tier,
        "remediationAction": remediation_action,
        "remediationPrUrl": remediation_pr_url,
    }
    return post_centurion("/api/centurion/incidents", payload)


def report_remediation(
    incident_id: str,
    *,
    status: str = "resolved",
    remediation_tier: str = "tier1_auto_heal",
    remediation_action: str = "",
    remediation_pr_url: str = "",
    verification_note: str = "",
) -> dict[str, Any]:
    clean_id = str(incident_id or "").strip()
    if not clean_id:
        return {"ok": False, "sent": False, "reason": "missing_incident_id"}
    return post_centurion(
        f"/api/centurion/incidents/{clean_id}/remediation",
        {
            "legionnaireId": LEGIONNAIRE_ID,
            "status": status,
            "remediationTier": remediation_tier,
            "remediationAction": remediation_action,
            "remediationPrUrl": remediation_pr_url,
            "verificationNote": verification_note,
        },
    )
