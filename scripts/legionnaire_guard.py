"""Legacy Computing Site Legionnaire — Layer 1 Static Security & Integrity Gatekeeper.

Zero third-party dependencies beyond Python stdlib (plus Node.js if available for JS syntax).
Checks:
1. JS syntax (`node --check`) across frontend JS and Cloudflare Worker scripts.
2. Python syntax (`py_compile`) across `scripts/*.py`.
3. Hardcoded secret/credential pattern scan across site source, SQL, Apps Script, and CI files.
4. Frontend XSS & unsafe sink scan (`eval(`, `new Function(`, `document.write(`, `javascript:` URIs).
5. Local asset integrity across `index.html`, `privacy.html`, `prism/index.html`, `prism/billing.html`, `prism/terms.html`.
6. Storefront, Brand & Security invariants (`CNAME`, Legacy Shield emblem, core pages, `rel="noopener"`).
"""

from __future__ import annotations

import pathlib
import py_compile
import re
import shutil
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent

_SECRET_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("Live Stripe secret key", re.compile(r"sk_" + r"live_[0-9A-Za-z]{16,}")),
    ("Live Stripe webhook secret", re.compile(r"whsec_" + r"[0-9A-Za-z]{20,}")),
    ("Google/Gemini API key", re.compile(r"AIza" + r"[0-9A-Za-z\-_]{30,}")),
    ("Brevo API key", re.compile(r"xkeysib-" + r"[0-9a-fA-F]{20,}")),
    ("GitHub PAT", re.compile(r"ghp_" + r"[0-9A-Za-z]{30,}")),
    ("Centurion bearer token", re.compile(r"cent_" + r"[0-9a-fA-F]{24,}")),
    ("AWS Access Key ID", re.compile(r"AKIA" + r"[0-9A-Z]{16}")),
    ("Private Key PEM header", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
]

_HTML_PAGES = (
    "index.html",
    "privacy.html",
    "prism/index.html",
    "prism/billing.html",
    "prism/terms.html",
    "sera/index.html",
)

_FRONTEND_JS = (
    "js/app.js",
    "js/site-data.js",
    "assets/inquiry-handoff.js",
    "sera/data/site-data.js",
    "sera/script.js",
)

_ALL_JS = _FRONTEND_JS + (
    "cloudflare/crm-proxy/worker.js",
    "cloudflare/src/worker.js",
)


def check_js_syntax() -> tuple[list[str], str]:
    node_bin = shutil.which("node")
    if not node_bin:
        return [], "skipped (node not in PATH)"
    errs: list[str] = []
    for rel in _ALL_JS:
        p = ROOT / rel
        if not p.exists():
            errs.append(f"Missing JS file: {rel}")
            continue
        res = subprocess.run([node_bin, "--check", str(p)], capture_output=True, text=True)
        if res.returncode != 0:
            errs.append(f"{rel}: {(res.stderr or res.stdout).strip()}")
    return errs, "passed"


def check_py_compile() -> list[str]:
    errs: list[str] = []
    scripts_dir = ROOT / "scripts"
    if not scripts_dir.exists():
        return ["Missing scripts/ directory"]
    for p in sorted(scripts_dir.rglob("*.py")):
        if "__pycache__" in p.parts:
            continue
        try:
            py_compile.compile(str(p), doraise=True)
        except py_compile.PyCompileError as exc:
            errs.append(f"{p.relative_to(ROOT)}: {exc}")
    return errs


def check_secrets() -> list[str]:
    errs: list[str] = []
    exts = {".html", ".js", ".css", ".py", ".yml", ".yaml", ".json", ".gs", ".sql"}
    for p in sorted(ROOT.rglob("*")):
        if not p.is_file() or "__pycache__" in p.parts or ".git" in p.parts or "node_modules" in p.parts:
            continue
        if p.suffix.lower() not in exts:
            continue
        text = p.read_text(encoding="utf-8", errors="replace")
        for idx, line in enumerate(text.splitlines(), start=1):
            if "legionnaire-ok" in line:
                continue
            low = line.lower()
            if "example" in low or "dummy" in low or "placeholder" in low:
                continue
            for label, rx in _SECRET_PATTERNS:
                if rx.search(line):
                    errs.append(f"{p.relative_to(ROOT)}:{idx} possible {label}")
    return errs


def check_xss_and_sinks() -> list[str]:
    errs: list[str] = []
    for rel in _FRONTEND_JS:
        p = ROOT / rel
        if not p.exists():
            errs.append(f"Missing required frontend JS: {rel}")
            continue
        src = p.read_text(encoding="utf-8", errors="replace")
        for idx, line in enumerate(src.splitlines(), start=1):
            if "legionnaire-ok" in line:
                continue
            if re.search(r"(?<![.\w])eval\s*\(", line):
                errs.append(f"{rel}:{idx} unsafe eval()")
            if re.search(r"\bnew\s+Function\s*\(", line):
                errs.append(f"{rel}:{idx} unsafe new Function()")
            if re.search(r"(?<![.\w])document\.write\s*\(", line):
                errs.append(f"{rel}:{idx} unsafe document.write()")
            if re.search(r"""["']javascript:""", line, re.IGNORECASE):
                errs.append(f"{rel}:{idx} javascript: URI literal")
    return errs


def check_local_assets() -> list[str]:
    errs: list[str] = []
    asset_rx = re.compile(r"""["']((?:\.\./)?assets/[a-zA-Z0-9_./-]+?)(?:\?[^"']*)?["']""")
    checked: set[tuple[str, str]] = set()
    for rel in _HTML_PAGES:
        p = ROOT / rel
        if not p.exists():
            continue
        txt = p.read_text(encoding="utf-8", errors="replace")
        for m in asset_rx.finditer(txt):
            ref = m.group(1)
            key = (rel, ref)
            if key in checked:
                continue
            checked.add(key)
            target = (p.parent / ref).resolve()
            if not target.is_file():
                errs.append(f"Missing local asset referenced in {rel}: {ref}")
    return errs


def check_brand_and_security_invariants() -> list[str]:
    errs: list[str] = []
    cname_p = ROOT / "CNAME"
    if not cname_p.exists() or cname_p.read_text(encoding="utf-8").strip() != "legacycomputingservices.com":
        errs.append("CNAME missing or does not equal 'legacycomputingservices.com'")

    for rel in _HTML_PAGES:
        p = ROOT / rel
        if not p.exists() or p.stat().st_size == 0:
            errs.append(f"Missing or empty core HTML page: {rel}")
            continue
        txt = p.read_text(encoding="utf-8", errors="replace")
        if rel in ("index.html", "prism/index.html") and "legacy-umbrella-shield.png" not in txt:
            errs.append(f"{rel} missing Legacy Shield reference (legacy-umbrella-shield.png)")
        for m in re.finditer(r"""<a\b[^>]*target\s*=\s*["']_blank["'][^>]*>""", txt, re.IGNORECASE | re.DOTALL):
            tag = m.group(0)
            if not re.search(r"""rel\s*=\s*["'][^"']*noopener""", tag, re.IGNORECASE):
                errs.append(f'{rel} target="_blank" link missing rel="noopener": {tag[:90]}')

    return errs


def main() -> int:
    failures: list[str] = []

    js_errs, js_note = check_js_syntax()
    print(f"[{'PASS' if not js_errs else 'FAIL'}] JS syntax check ({js_note})")
    failures.extend(js_errs)

    py_errs = check_py_compile()
    print(f"[{'PASS' if not py_errs else 'FAIL'}] Python compile check")
    failures.extend(py_errs)

    sec_errs = check_secrets()
    print(f"[{'PASS' if not sec_errs else 'FAIL'}] Credential / secret scan")
    failures.extend(sec_errs)

    xss_errs = check_xss_and_sinks()
    print(f"[{'PASS' if not xss_errs else 'FAIL'}] Frontend XSS & unsafe sink scan")
    failures.extend(xss_errs)

    asset_errs = check_local_assets()
    print(f"[{'PASS' if not asset_errs else 'FAIL'}] Local asset integrity check")
    failures.extend(asset_errs)

    inv_errs = check_brand_and_security_invariants()
    print(f"[{'PASS' if not inv_errs else 'FAIL'}] CNAME, Legacy Shield, subpages & noopener invariants")
    failures.extend(inv_errs)

    if failures:
        print("\nLegacy Computing Site Legionnaire Gatekeeper Findings:")
        for item in failures:
            print(f"  - {item}")
        return 1

    print("\nLEGACY COMPUTING SITE LEGIONNAIRE GATEKEEPER: ALL CLEAR")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
