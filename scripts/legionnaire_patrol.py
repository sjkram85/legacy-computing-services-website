"""Legacy Computing Site Legionnaire — Layer 2 Live Perimeter, Subpages, APIs & TLS Patrol.

Verifies live site availability on apex & www, subpages (/privacy.html, /prism/,
/prism/billing.html, /prism/terms.html), core assets, Timeless Inquiry & Prism Billing
APIs + CORS headers, and TLS certificate validity — reporting back to Timeless Centurion.
"""

from __future__ import annotations

import datetime
import json
import pathlib
import socket
import ssl
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts import centurion_client  # noqa: E402

SITE_URL = "https://legacycomputingservices.com"
WWW_URL = "https://www.legacycomputingservices.com"
CENTURION_API = "https://timeless.legacycomputingservices.com"
PRISM_API = "https://prism.legacycomputingservices.com"
MIN_CERT_DAYS = 14


def _fetch(
    url: str,
    *,
    method: str = "GET",
    headers: dict[str, str] | None = None,
    body: bytes | None = None,
    timeout: int = 15,
) -> tuple[int, dict[str, str], str]:
    req_headers = {"User-Agent": "LegacyComputingLegionnairePatrol/1.0"}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=body, method=method, headers=req_headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            text = resp.read().decode("utf-8", errors="replace")
            return int(resp.status), hdrs, text
    except urllib.error.HTTPError as err:
        hdrs = {k.lower(): v for k, v in err.headers.items()}
        text = err.read().decode("utf-8", errors="replace") if err.fp else ""
        return int(err.code), hdrs, text


def check_tls_days_remaining(hostname: str = "legacycomputingservices.com", port: int = 443) -> int:
    ctx = ssl.create_default_context()
    with socket.create_connection((hostname, port), timeout=10) as sock:
        with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
            cert = ssock.getpeercert()
    not_after = cert.get("notAfter")
    if not not_after:
        raise RuntimeError("Missing certificate notAfter field")
    exp = datetime.datetime.strptime(not_after, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=datetime.timezone.utc)
    return int((exp - datetime.datetime.now(datetime.timezone.utc)).total_seconds() // 86400)


def main() -> int:
    failures: list[str] = []
    subsystems: dict[str, str] = {}

    # 1. Apex & www root
    try:
        st_root, _, body_root = _fetch(f"{SITE_URL}/")
        root_ok = (
            st_root == 200
            and "Legacy Computing Services" in body_root
            and "legacy-umbrella-shield.png" in body_root
            and "assets/inquiry-handoff.js" in body_root
        )
    except Exception as exc:
        st_root, root_ok = 0, False
        failures.append(f"{SITE_URL}/ error: {exc}")
    print(f"[{'PASS' if root_ok else 'FAIL'}] {SITE_URL}/ -> HTTP {st_root}")
    if not root_ok and st_root:
        failures.append(f"{SITE_URL}/ failed content/status check (HTTP {st_root})")

    try:
        st_www, _, _ = _fetch(f"{WWW_URL}/")
        www_ok = st_www == 200
    except Exception as exc:
        st_www, www_ok = 0, False
        failures.append(f"{WWW_URL}/ error: {exc}")
    print(f"[{'PASS' if www_ok else 'FAIL'}] {WWW_URL}/ -> HTTP {st_www}")
    if not www_ok and st_www:
        failures.append(f"{WWW_URL}/ returned HTTP {st_www}")
    subsystems["main_site"] = "ok" if (root_ok and www_ok) else "fail"

    # 2. Subpages
    subpage_checks = (
        ("/privacy.html", "Legacy Computing Services"),
        ("/prism/", "Prism Bowling"),
        ("/prism/billing.html", "billing/config"),
        ("/prism/terms.html", "Prism"),
    )
    subpages_ok = True
    for path, token in subpage_checks:
        try:
            st_p, _, body_p = _fetch(f"{SITE_URL}{path}")
            ok_p = st_p == 200 and token in body_p
        except Exception as exc:
            st_p, ok_p = 0, False
            failures.append(f"{path} error: {exc}")
        if not ok_p:
            subpages_ok = False
            if st_p:
                failures.append(f"{path} failed check (HTTP {st_p})")
        print(f"[{'PASS' if ok_p else 'FAIL'}] Subpage {path} -> HTTP {st_p}")
    subsystems["subpages"] = "ok" if subpages_ok else "fail"

    # 3. Core assets
    asset_paths = (
        "/js/app.js",
        "/js/site-data.js",
        "/assets/legacy-umbrella-shield.png",
        "/prism/assets/Prism_Bowling_Board_Pitch_Sheet.pdf",
    )
    assets_ok = True
    for ap in asset_paths:
        try:
            st_a, _, _ = _fetch(f"{SITE_URL}{ap}")
            ok_a = st_a == 200
        except Exception as exc:
            st_a, ok_a = 0, False
            failures.append(f"{ap} error: {exc}")
        if not ok_a:
            assets_ok = False
            if st_a:
                failures.append(f"{ap} returned HTTP {st_a}")
        print(f"[{'PASS' if ok_a else 'FAIL'}] Asset {ap} -> HTTP {st_a}")
    subsystems["assets"] = "ok" if assets_ok else "fail"

    # 4. Timeless Inquiry API & CORS (empty POST -> HTTP 400 validation denial)
    try:
        st_inq, hdr_inq, _ = _fetch(
            f"{CENTURION_API}/api/public/inquiry",
            method="POST",
            headers={"Content-Type": "application/json", "Origin": SITE_URL},
            body=b"{}",
        )
        acao_inq = hdr_inq.get("access-control-allow-origin", "")
        inq_ok = st_inq == 400 and acao_inq == SITE_URL
    except Exception as exc:
        st_inq, acao_inq, inq_ok = 0, "", False
        failures.append(f"Timeless inquiry API error: {exc}")
    subsystems["inquiry_api"] = "ok" if inq_ok else "fail"
    print(f"[{'PASS' if inq_ok else 'FAIL'}] Timeless Inquiry API + CORS -> HTTP {st_inq}, ACAO={acao_inq}")
    if not inq_ok and st_inq:
        failures.append(f"Timeless inquiry API/CORS failed (HTTP {st_inq}, ACAO={acao_inq})")

    # 5. Prism Billing Config API & CORS
    try:
        st_bill, hdr_bill, body_bill = _fetch(
            f"{PRISM_API}/api/public/billing/config",
            headers={"Origin": SITE_URL},
        )
        acao_bill = hdr_bill.get("access-control-allow-origin", "")
        bill_json = json.loads(body_bill) if body_bill else {}
        bill_ok = st_bill == 200 and acao_bill == SITE_URL and isinstance(bill_json, dict)
    except Exception as exc:
        st_bill, acao_bill, bill_ok = 0, "", False
        failures.append(f"Prism billing config API error: {exc}")
    subsystems["prism_billing_api"] = "ok" if bill_ok else "fail"
    print(f"[{'PASS' if bill_ok else 'FAIL'}] Prism Billing Config API + CORS -> HTTP {st_bill}, ACAO={acao_bill}")
    if not bill_ok and st_bill:
        failures.append(f"Prism billing config API/CORS failed (HTTP {st_bill}, ACAO={acao_bill})")

    # 6. TLS certificate expiry
    days_left: int | None = None
    try:
        days_left = check_tls_days_remaining("legacycomputingservices.com")
        tls_ok = days_left >= MIN_CERT_DAYS
        print(f"[{'PASS' if tls_ok else 'FAIL'}] TLS certificate days remaining: {days_left}d")
        if not tls_ok:
            failures.append(f"TLS cert expires in {days_left}d (< {MIN_CERT_DAYS}d)")
    except Exception as exc:
        tls_ok = False
        print(f"[FAIL] TLS cert check: {exc}")
        failures.append(f"TLS check error: {exc}")
    subsystems["tls"] = "ok" if tls_ok else "fail"

    if failures:
        centurion_client.report_incident(
            title=f"Legacy Computing Patrol Alert ({len(failures)} check(s))",
            source_layer="night_watch",
            category="patrol_failure",
            severity="high",
            detail="\n".join(failures),
            dedup_key="lcs-night-watch-patrol",
            remediation_tier="tier2_pr_ci",
        )
        centurion_client.send_heartbeat(
            patrol_status="fail",
            tls_days_remaining=days_left,
            cve_count=0,
            patrol_summary="; ".join(failures[:3]),
            subsystems=subsystems,
        )
        print("\nLegacy Computing Legionnaire Patrol Failures:")
        for item in failures:
            print(f"  - {item}")
        return 1

    centurion_client.send_heartbeat(
        patrol_status="pass",
        tls_days_remaining=days_left,
        cve_count=0,
        patrol_summary=f"Main site, Prism subpages, APIs/CORS & TLS OK ({days_left}d remaining)",
        subsystems=subsystems,
        auto_resolve_layers=["night_watch"],
        verification_note=f"Night Watch patrol passed all checks ({days_left}d TLS)",
    )
    print("\nLEGACY COMPUTING SITE LEGIONNAIRE PATROL: ALL CLEAR")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
