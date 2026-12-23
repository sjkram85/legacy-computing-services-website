/**
 * SERA — Staged Public Website Interactive Controller
 * Builds all dynamic UI strictly via createElement/textContent (zero innerHTML).
 */
(function () {
  "use strict";

  const DATA = window.SERA_SITE_DATA;
  if (!DATA) return;

  const {
    SITE_CONFIG,
    DEMO_ACCOUNTS,
    AUTOFILL_DEMO,
    LEGACY_DEMO,
    PRIVACY_PROMISES,
    PLATFORMS,
    PRICING_PLANS,
    ROADMAP_PHASES,
    FAQS,
  } = DATA;

  /* ------------------------------------------------------------------------
     DOM Helper
     ------------------------------------------------------------------------ */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /* ------------------------------------------------------------------------
     Apply Editable Site Config Flags
     ------------------------------------------------------------------------ */
  function initConfig() {
    const stagingTag = document.getElementById("header-staging-tag");
    const mobileTag = document.getElementById("mobile-staging-tag");
    const heroNote = document.getElementById("hero-staging-note");
    const footerBadge = document.getElementById("footer-staging-badge");
    const footerCopy = document.getElementById("footer-copyright");
    const footerCompany = document.getElementById("footer-company-link");
    const footerCompanyInline = document.getElementById("footer-company-inline");
    const footerLocation = document.getElementById("footer-location");
    const footerVersion = document.getElementById("footer-version");
    const footerEtymology = document.getElementById("footer-etymology");
    const formNote = document.getElementById("staging-form-status-note");

    if (stagingTag) {
      stagingTag.textContent = SITE_CONFIG.stagingMode
        ? `v${SITE_CONFIG.buildVersion} · In Development`
        : `v${SITE_CONFIG.buildVersion}`;
    }
    if (mobileTag) {
      mobileTag.textContent = SITE_CONFIG.stagingMode
        ? SITE_CONFIG.stagingLabel
        : `${SITE_CONFIG.brandName} v${SITE_CONFIG.buildVersion}`;
    }
    if (heroNote && !SITE_CONFIG.stagingMode) {
      heroNote.hidden = true;
    }
    if (footerBadge) {
      footerBadge.hidden = !SITE_CONFIG.stagingMode;
      footerBadge.textContent = "In Active Development · Preview";
    }
    if (footerCopy) {
      footerCopy.textContent = `© ${SITE_CONFIG.copyrightYear} ${SITE_CONFIG.companyName}. All rights reserved.`;
    }
    if (footerCompany) {
      footerCompany.textContent = SITE_CONFIG.companyName;
      footerCompany.href = SITE_CONFIG.companyUrl;
    }
    if (footerCompanyInline) {
      footerCompanyInline.textContent = SITE_CONFIG.companyName;
    }
    if (footerLocation) {
      footerLocation.textContent = SITE_CONFIG.companyLocation;
    }
    if (footerVersion) {
      footerVersion.textContent = SITE_CONFIG.stagingMode
        ? `Preview Build v${SITE_CONFIG.buildVersion}`
        : `Release v${SITE_CONFIG.buildVersion}`;
    }
    if (footerEtymology) {
      footerEtymology.textContent = SITE_CONFIG.etymology;
    }
    if (formNote) {
      const hasLcsHandoff =
        window.LCSPortal && typeof window.LCSPortal.inquiryEndpoint === "function";
      if (SITE_CONFIG.waitlistEndpoint || hasLcsHandoff) {
        formNote.textContent =
          "Requests are delivered directly to the Legacy Computing Services inquiry desk.";
      }
    }
  }

  /* ------------------------------------------------------------------------
     Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  function initMobileMenu() {
    const btn = document.getElementById("mobile-menu-btn");
    const drawer = document.getElementById("mobile-drawer");
    if (!btn || !drawer) return;

    function setOpen(open) {
      drawer.classList.toggle("is-open", open);
      drawer.setAttribute("aria-hidden", String(!open));
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    }

    btn.addEventListener("click", () => {
      const currentlyOpen = drawer.classList.contains("is-open");
      setOpen(!currentlyOpen);
    });

    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && drawer.classList.contains("is-open")) {
        setOpen(false);
        btn.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Simulated 30-Second Clipboard Auto-Clear Toast
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  let toastRemaining = 0;

  function triggerClipboardToast(label, sampleText) {
    const toast = document.getElementById("stage-clipboard-toast");
    const labelNode = document.getElementById("stage-toast-label");
    const secsNode = document.getElementById("stage-toast-seconds");
    if (!toast || !labelNode || !secsNode) return;

    if (sampleText && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(sampleText).catch(() => {
        /* Preview still displays toast cleanly if clipboard API is restricted */
      });
    }

    if (toastTimer) clearInterval(toastTimer);
    toastRemaining = 30;
    labelNode.textContent = `${label} copied`;
    secsNode.textContent = `${toastRemaining}s`;
    toast.hidden = false;

    toastTimer = setInterval(() => {
      toastRemaining -= 1;
      if (toastRemaining <= 0) {
        clearClipboardToast();
        return;
      }
      secsNode.textContent = `${toastRemaining}s`;
    }, 1000);
  }

  function clearClipboardToast() {
    const toast = document.getElementById("stage-clipboard-toast");
    if (toastTimer) {
      clearInterval(toastTimer);
      toastTimer = null;
    }
    toastRemaining = 0;
    if (toast) toast.hidden = true;
  }

  /* ------------------------------------------------------------------------
     Deterministic Simulated 6-Digit Login Code (TOTP Demo)
     ------------------------------------------------------------------------ */
  function computeMockTotp(seed) {
    const step = Math.floor(Date.now() / 30000);
    const mixed = Math.abs((seed * 2654435761 + step * 40503) % 1000000);
    const padded = String(mixed).padStart(6, "0");
    return `${padded.slice(0, 3)} ${padded.slice(3)}`;
  }

  function totpSecondsLeft() {
    return 30 - (Math.floor(Date.now() / 1000) % 30);
  }

  /* ------------------------------------------------------------------------
     Product Stage Tabs (Accessible Keyboard & Click)
     ------------------------------------------------------------------------ */
  function initProductStageTabs() {
    const tabs = Array.from(document.querySelectorAll(".stage-tab"));
    const panels = Array.from(document.querySelectorAll(".stage-panel"));

    function activateTab(targetTab, focusTab) {
      tabs.forEach((tab) => {
        const selected = tab === targetTab;
        tab.setAttribute("aria-selected", String(selected));
        tab.setAttribute("tabindex", selected ? "0" : "-1");
      });
      panels.forEach((panel) => {
        const match = panel.id === targetTab.getAttribute("aria-controls");
        panel.hidden = !match;
      });
      if (focusTab) targetTab.focus();
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => activateTab(tab, false));
      tab.addEventListener("keydown", (event) => {
        let nextIndex = -1;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;

        if (nextIndex !== -1) {
          event.preventDefault();
          activateTab(tabs[nextIndex], true);
        }
      });
    });

    const clearBtn = document.getElementById("stage-toast-clear-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", clearClipboardToast);
    }
  }

  /* ------------------------------------------------------------------------
     Spaces Preview (Filters + Collapsible Group + Live 6-Digit Code)
     ------------------------------------------------------------------------ */
  function initSpacesDemo() {
    const list = document.getElementById("spaces-demo-list");
    const filterButtons = Array.from(document.querySelectorAll("[data-space]"));
    if (!list) return;

    let activeSpace = "all";
    let googleExpanded = false;
    const openTotpIds = new Set(["chase-banking"]);

    function makeSpaceBadge(spaceName, isFamily) {
      const cls = isFamily ? "space-badge space-badge-family" : "space-badge";
      return el("span", cls, spaceName);
    }

    function renderTotpDrawer(account) {
      const drawer = el("div", "totp-drawer");
      const left = el("div");
      left.appendChild(el("div", "totp-meta", "6-Digit Login Code · Live sample"));
      const code = el("div", "totp-code", computeMockTotp(account.totpBaseSeed));
      code.dataset.totpSeed = String(account.totpBaseSeed);
      left.appendChild(code);

      const right = el("div");
      right.style.textAlign = "right";
      const secs = totpSecondsLeft();
      const remText = el("div", "totp-meta", `${secs}s left`);
      remText.dataset.totpRem = "true";
      const barWrap = el("div", "totp-bar-wrap");
      const barFill = el("div", "totp-bar-fill");
      barFill.style.width = `${(secs / 30) * 100}%`;
      barFill.dataset.totpBar = "true";
      barWrap.appendChild(barFill);

      const copyCodeBtn = el("button", "mini-btn", "Copy Code");
      copyCodeBtn.type = "button";
      copyCodeBtn.style.marginTop = "6px";
      copyCodeBtn.addEventListener("click", () => {
        const current = computeMockTotp(account.totpBaseSeed);
        triggerClipboardToast(`${account.service} 6-digit code`, current.replace(/\s+/g, ""));
      });

      right.appendChild(remText);
      right.appendChild(barWrap);
      right.appendChild(copyCodeBtn);

      drawer.appendChild(left);
      drawer.appendChild(right);
      return drawer;
    }

    function renderSingleRow(account) {
      const row = el("div", "vault-row");
      const main = el("div", "vault-row-main");
      const info = el("div", "vault-row-info");
      const titleLine = el("div", "vault-row-title-line");
      titleLine.appendChild(el("span", "vault-row-title", account.service));
      titleLine.appendChild(makeSpaceBadge(account.spaceName, account.space === "family"));
      info.appendChild(titleLine);
      info.appendChild(el("div", "vault-row-sub", account.username));

      const actions = el("div", "vault-row-actions");
      if (account.hasTotp) {
        const codeBtn = el(
          "button",
          "mini-btn",
          openTotpIds.has(account.id) ? "Hide Code" : "Code"
        );
        codeBtn.type = "button";
        codeBtn.addEventListener("click", () => {
          if (openTotpIds.has(account.id)) openTotpIds.delete(account.id);
          else openTotpIds.add(account.id);
          render();
        });
        actions.appendChild(codeBtn);
      }

      const copyBtn = el("button", "mini-btn mini-btn-primary", "Copy Password");
      copyBtn.type = "button";
      copyBtn.id = `demo-copy-${account.id}`;
      copyBtn.addEventListener("click", () => {
        triggerClipboardToast(
          `${account.service} sample password`,
          "SERA-DEMO-SAMPLE-NOT-A-REAL-PASSWORD"
        );
      });
      actions.appendChild(copyBtn);

      main.appendChild(info);
      main.appendChild(actions);
      row.appendChild(main);

      if (account.hasTotp && openTotpIds.has(account.id)) {
        row.appendChild(renderTotpDrawer(account));
      }
      return row;
    }

    function renderGroupRow(serviceName, accounts) {
      const row = el("div", "vault-row");
      const toggle = el("button", "group-toggle");
      toggle.type = "button";
      toggle.id = `group-toggle-${serviceName.toLowerCase()}`;
      toggle.setAttribute("aria-expanded", String(googleExpanded));

      const left = el("div", "vault-row-info");
      const titleLine = el("div", "vault-row-title-line");
      titleLine.appendChild(el("span", "vault-row-title", serviceName));
      titleLine.appendChild(
        el("span", "group-count", `${accounts.length} accounts`)
      );
      left.appendChild(titleLine);
      left.appendChild(
        el(
          "div",
          "vault-row-sub",
          accounts.map((a) => a.label).join(" · ")
        )
      );

      const chevron = el("span", "mini-btn", googleExpanded ? "Collapse" : "Expand");
      toggle.appendChild(left);
      toggle.appendChild(chevron);
      toggle.addEventListener("click", () => {
        googleExpanded = !googleExpanded;
        render();
      });

      row.appendChild(toggle);

      if (googleExpanded) {
        const children = el("div", "group-children");
        accounts.forEach((acc) => {
          const child = el("div", "group-child");
          const childInfo = el("div", "vault-row-info");
          const childTitle = el("div", "vault-row-title-line");
          childTitle.appendChild(el("span", "vault-row-title", acc.label));
          childTitle.appendChild(makeSpaceBadge(acc.spaceName, acc.space === "family"));
          childInfo.appendChild(childTitle);
          childInfo.appendChild(el("div", "vault-row-sub", acc.username));

          const copyBtn = el("button", "mini-btn mini-btn-primary", "Copy Password");
          copyBtn.type = "button";
          copyBtn.id = `demo-copy-${acc.id}`;
          copyBtn.addEventListener("click", () => {
            triggerClipboardToast(
              `${serviceName} (${acc.label})`,
              "SERA-DEMO-SAMPLE-NOT-A-REAL-PASSWORD"
            );
          });

          child.appendChild(childInfo);
          child.appendChild(copyBtn);
          children.appendChild(child);
        });
        row.appendChild(children);
      }

      return row;
    }

    function render() {
      list.textContent = "";
      const visible = DEMO_ACCOUNTS.filter((acc) =>
        activeSpace === "all" ? true : acc.space === activeSpace
      );

      // Group repeated services A-Z
      const grouped = new Map();
      visible.forEach((acc) => {
        if (!grouped.has(acc.service)) grouped.set(acc.service, []);
        grouped.get(acc.service).push(acc);
      });

      Array.from(grouped.keys())
        .sort((a, b) => a.localeCompare(b))
        .forEach((service) => {
          const group = grouped.get(service);
          if (group.length > 1) {
            list.appendChild(renderGroupRow(service, group));
          } else {
            list.appendChild(renderSingleRow(group[0]));
          }
        });
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSpace = btn.dataset.space || "all";
        filterButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
        render();
      });
    });

    render();

    // Update ticking TOTP display every second
    setInterval(() => {
      const secs = totpSecondsLeft();
      list.querySelectorAll("[data-totp-seed]").forEach((node) => {
        const seed = Number(node.dataset.totpSeed || 0);
        node.textContent = computeMockTotp(seed);
      });
      list.querySelectorAll("[data-totp-rem]").forEach((node) => {
        node.textContent = `${secs}s left`;
      });
      list.querySelectorAll("[data-totp-bar]").forEach((node) => {
        node.style.width = `${(secs / 30) * 100}%`;
      });
    }, 1000);
  }

  /* ------------------------------------------------------------------------
     Browser Extension (MV3) 2-Step Autofill Preview
     ------------------------------------------------------------------------ */
  function initAutofillDemo() {
    const content = document.getElementById("autofill-stage-content");
    const step1Btn = document.getElementById("autofill-step-1");
    const step2Btn = document.getElementById("autofill-step-2");
    if (!content || !step1Btn || !step2Btn) return;

    let step = 1;
    let filledEmail = false;
    let filledPassword = false;

    function render() {
      content.textContent = "";
      step1Btn.classList.toggle("is-active", step === 1);
      step1Btn.setAttribute("aria-pressed", String(step === 1));
      step2Btn.classList.toggle("is-active", step === 2);
      step2Btn.setAttribute("aria-pressed", String(step === 2));

      if (step === 1) {
        const field = el("div", "mock-field");
        field.appendChild(el("span", "mock-field-label", "Email or phone"));
        const box = el("div", "mock-input-box");
        box.appendChild(
          el("span", "", filledEmail ? AUTOFILL_DEMO.email : "Enter email...")
        );
        box.appendChild(el("span", "shadow-badge", "SERA"));
        field.appendChild(box);
        content.appendChild(field);

        const dd = el("div", "shadow-dropdown");
        const head = el("div", "shadow-dropdown-head");
        head.appendChild(el("span", "", "Select account (click only)"));
        head.appendChild(el("span", "shadow-badge", AUTOFILL_DEMO.step1Hint));
        dd.appendChild(head);

        const primary = el("button", "shadow-option");
        primary.type = "button";
        primary.id = "autofill-pick-jordan";
        const pLeft = el("div");
        pLeft.appendChild(el("div", "vault-row-title", "Jordan"));
        pLeft.appendChild(el("div", "vault-row-sub", AUTOFILL_DEMO.email));
        primary.appendChild(pLeft);
        primary.appendChild(el("span", "space-badge space-badge-family", AUTOFILL_DEMO.spaceName));
        primary.addEventListener("click", () => {
          filledEmail = true;
          triggerClipboardToast("Email filled", AUTOFILL_DEMO.email);
          render();
        });
        dd.appendChild(primary);

        AUTOFILL_DEMO.otherAccounts.forEach((other) => {
          const opt = el("button", "shadow-option");
          opt.type = "button";
          const oLeft = el("div");
          oLeft.appendChild(el("div", "vault-row-title", other.title.replace("Google (", "").replace(")", "")));
          oLeft.appendChild(el("div", "vault-row-sub", other.email));
          opt.appendChild(oLeft);
          opt.appendChild(
            el(
              "span",
              other.spaceName === "Family Space"
                ? "space-badge space-badge-family"
                : "space-badge",
              other.spaceName
            )
          );
          opt.addEventListener("click", () => {
            triggerClipboardToast(`${other.title} preview selected`, other.email);
          });
          dd.appendChild(opt);
        });

        content.appendChild(dd);
        content.appendChild(
          el(
            "p",
            "ipc-note",
            "Step 1 fills your email address only. Your password stays locked until the next screen appears."
          )
        );
      } else {
        const field = el("div", "mock-field");
        field.appendChild(
          el("span", "mock-field-label", `Welcome back · ${AUTOFILL_DEMO.email}`)
        );
        const box = el("div", "mock-input-box");
        box.appendChild(
          el("span", "", filledPassword ? "••••••••••••••••" : "Enter password...")
        );
        box.appendChild(el("span", "shadow-badge", "SERA"));
        field.appendChild(box);
        content.appendChild(field);

        const dd = el("div", "shadow-dropdown");
        const head = el("div", "shadow-dropdown-head");
        head.appendChild(el("span", "", "Continue signing in"));
        head.appendChild(el("span", "shadow-badge", AUTOFILL_DEMO.step2Hint));
        dd.appendChild(head);

        const match = el("button", "shadow-option is-highlighted");
        match.type = "button";
        match.id = "autofill-fill-password";
        const mLeft = el("div");
        mLeft.appendChild(el("div", "vault-row-title", AUTOFILL_DEMO.accountTitle));
        mLeft.appendChild(el("div", "vault-row-sub", "Matches typed email"));
        match.appendChild(mLeft);
        match.appendChild(el("span", "mini-btn mini-btn-primary", filledPassword ? "Filled" : "Fill Password"));
        match.addEventListener("click", () => {
          filledPassword = true;
          triggerClipboardToast("Password filled", "");
          render();
        });
        dd.appendChild(match);
        content.appendChild(dd);

        content.appendChild(
          el(
            "p",
            "ipc-note",
            "Verified HTTPS website match. SERA blocks autofill on unencrypted HTTP pages and hidden cross-site frames."
          )
        );
      }
    }

    step1Btn.addEventListener("click", () => {
      step = 1;
      render();
    });
    step2Btn.addEventListener("click", () => {
      step = 2;
      render();
    });

    render();
  }

  /* ------------------------------------------------------------------------
     Sera Legacy Preview (Interactive Checklist)
     ------------------------------------------------------------------------ */
  function initLegacyDemo() {
    const container = document.getElementById("legacy-stage-content");
    if (!container) return;

    const checkedIds = new Set();

    function render() {
      container.textContent = "";

      const letter = el("div", "legacy-letter");
      letter.appendChild(el("p", "legacy-letter-title", LEGACY_DEMO.letterTitle));
      letter.appendChild(el("p", "legacy-letter-body", LEGACY_DEMO.letterBody));
      container.appendChild(letter);

      container.appendChild(el("div", "legacy-subhead", "Urgent · Bills & Banking"));
      LEGACY_DEMO.urgent.forEach((item) => {
        const row = el("div", "legacy-item");
        const left = el("div");
        left.appendChild(el("div", "legacy-item-title", item.title));
        left.appendChild(el("div", "legacy-item-detail", item.detail));
        row.appendChild(left);
        row.appendChild(el("span", "space-badge space-badge-family", item.directive));
        container.appendChild(row);
      });

      container.appendChild(el("div", "legacy-subhead", "Accounts to Close / Cancel"));
      LEGACY_DEMO.closeList.forEach((item) => {
        const isChecked = checkedIds.has(item.id);
        const row = el("div", isChecked ? "legacy-item is-checked" : "legacy-item");
        const btn = el("button", "legacy-check-btn");
        btn.type = "button";
        btn.id = `legacy-toggle-${item.id}`;
        btn.setAttribute("aria-pressed", String(isChecked));

        const box = el("span", "legacy-checkbox", isChecked ? "✓" : "");
        const info = el("span");
        info.appendChild(el("div", "legacy-item-title", item.title));
        info.appendChild(el("div", "legacy-item-detail", item.detail));

        btn.appendChild(box);
        btn.appendChild(info);
        btn.addEventListener("click", () => {
          if (checkedIds.has(item.id)) checkedIds.delete(item.id);
          else checkedIds.add(item.id);
          render();
        });

        row.appendChild(btn);
        container.appendChild(row);
      });

      container.appendChild(el("div", "legacy-private-banner", LEGACY_DEMO.privateNote));
    }

    render();
  }

  /* ------------------------------------------------------------------------
     Sera Drops Interactive Preview
     ------------------------------------------------------------------------ */
  function initDropsDemo() {
    const titleInput = document.getElementById("drop-title-input");
    const ttlSelect = document.getElementById("drop-ttl-select");
    const genBtn = document.getElementById("drop-generate-btn");
    const copyBtn = document.getElementById("drop-copy-btn");
    const urlPreview = document.getElementById("drop-url-preview");
    const statusNote = document.getElementById("drop-status-note");
    if (!urlPreview || !genBtn || !copyBtn) return;

    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    function randomToken(len) {
      let out = "";
      if (window.crypto && window.crypto.getRandomValues) {
        const buf = new Uint8Array(len);
        window.crypto.getRandomValues(buf);
        for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length];
      } else {
        for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
      }
      return out;
    }

    let currentDropId = "drp_9f2a4c";
    let currentKey = "xT7mQ2vR8nL4pK9wZ3bY6cJ1hF5dG0sA";

    function fullUrl() {
      return `https://sera.example/drop?id=${currentDropId}#k=${currentKey}`;
    }

    function render() {
      urlPreview.textContent = "";
      urlPreview.appendChild(
        document.createTextNode(`https://sera.example/drop?id=${currentDropId}`)
      );
      urlPreview.appendChild(el("span", "drop-url-fragment", `#k=${currentKey}`));

      const title = (titleInput && titleInput.value.trim()) || "Shared secret";
      const ttl = (ttlSelect && ttlSelect.value) || "24 hours";
      if (statusNote) {
        statusNote.textContent = `Sample link for "${title}" · expires in ${ttl} or after 1 view. Once opened, the unlock code is scrubbed from browser history immediately.`;
      }
    }

    genBtn.addEventListener("click", () => {
      currentDropId = `drp_${randomToken(6).toLowerCase()}`;
      currentKey = randomToken(32);
      render();
    });

    copyBtn.addEventListener("click", () => {
      triggerClipboardToast("Sample Drop link", fullUrl());
    });

    if (titleInput) titleInput.addEventListener("input", render);
    if (ttlSelect) ttlSelect.addEventListener("change", render);

    render();
  }

  /* ------------------------------------------------------------------------
     Pricing Section (renders from PRICING_PLANS using safe DOM APIs)
     ------------------------------------------------------------------------ */
  function initPricing() {
    const grid = document.getElementById("pricing-grid");
    if (!grid || !Array.isArray(PRICING_PLANS)) return;

    grid.textContent = "";
    PRICING_PLANS.forEach((plan) => {
      const card = el(
        "article",
        `pricing-card surface${plan.highlighted ? " is-highlighted" : ""}`
      );

      const head = el("div", "pricing-card-head");
      const titleRow = el("div", "pricing-title-row");
      titleRow.appendChild(el("h3", "pricing-name", plan.name));
      if (plan.badge) {
        titleRow.appendChild(el("span", "pricing-badge", plan.badge));
      }
      head.appendChild(titleRow);
      head.appendChild(el("p", "pricing-tagline", plan.tagline));
      card.appendChild(head);

      const priceRow = el("div", "pricing-price-row");
      priceRow.appendChild(el("span", "pricing-amount", plan.price));
      priceRow.appendChild(el("span", "pricing-period", plan.period));
      card.appendChild(priceRow);
      card.appendChild(
        el("p", "pricing-sub", "Billed yearly · 14-day free trial")
      );

      if (plan.mspNote) {
        card.appendChild(el("div", "pricing-msp-pill", plan.mspNote));
      }

      const legacyBox = el(
        "div",
        `pricing-legacy-pill${plan.legacyIncluded ? " is-included" : ""}`
      );
      legacyBox.appendChild(
        el("p", "pricing-legacy-title", `Sera Legacy Mode: ${plan.legacyLabel}`)
      );
      legacyBox.appendChild(
        el("p", "pricing-legacy-detail", plan.legacyDetail)
      );
      card.appendChild(legacyBox);

      const ul = el("ul", "pricing-features");
      (plan.features || []).forEach((feat) => {
        const li = el("li");
        li.appendChild(el("span", "pricing-check", "✓"));
        li.appendChild(el("span", "", feat));
        ul.appendChild(li);
      });
      card.appendChild(ul);

      const cta = el(
        "a",
        plan.highlighted
          ? "btn btn-primary pricing-cta"
          : "btn btn-secondary pricing-cta",
        plan.ctaLabel
      );
      cta.href = plan.ctaHref || "#downloads";
      card.appendChild(cta);

      grid.appendChild(card);
    });
  }

  /* ------------------------------------------------------------------------
     Privacy Overview List (Plain-English Promises)
     ------------------------------------------------------------------------ */
  function initPrivacyPromises() {
    const list = document.getElementById("privacy-promises-list");
    if (!list || !Array.isArray(PRIVACY_PROMISES)) return;

    list.textContent = "";
    PRIVACY_PROMISES.forEach((item) => {
      const article = el("article", "privacy-promise-item");
      article.appendChild(el("h3", "privacy-promise-title", item.title));
      article.appendChild(el("p", "privacy-promise-body", item.body));
      list.appendChild(article);
    });
  }

  /* ------------------------------------------------------------------------
     Render Platforms, Roadmap, and FAQ from site-data.js
     ------------------------------------------------------------------------ */
  function initPlatforms() {
    const list = document.getElementById("platform-list");
    if (!list) return;

    list.textContent = "";
    PLATFORMS.forEach((p) => {
      const row = el("article", "platform-row");
      const col1 = el("div");
      col1.appendChild(el("h3", "platform-name", p.name));
      col1.appendChild(el("p", "platform-target", p.target));

      const col2 = el("div");
      col2.appendChild(el("p", "platform-summary", p.summary));
      col2.appendChild(el("span", "platform-highlight", p.highlight));

      const tagClass =
        p.statusKind === "built"
          ? "status-tag status-tag-built"
          : p.statusKind === "ready"
          ? "status-tag status-tag-ready"
          : "status-tag status-tag-planned";
      const badge = el("span", tagClass, p.status);

      row.appendChild(col1);
      row.appendChild(col2);
      row.appendChild(badge);
      list.appendChild(row);
    });
  }

  function initRoadmap() {
    const grid = document.getElementById("roadmap-grid");
    if (!grid) return;

    grid.textContent = "";
    ROADMAP_PHASES.forEach((phase) => {
      const stateClass =
        phase.state === "complete"
          ? "roadmap-col surface is-complete"
          : phase.state === "current"
          ? "roadmap-col surface is-current"
          : "roadmap-col surface";
      const col = el("article", stateClass);
      col.appendChild(el("p", "roadmap-phase", phase.phase));
      col.appendChild(el("h3", "roadmap-label", phase.label));

      const ul = el("ul", "roadmap-items");
      const symbol =
        phase.state === "complete" ? "✓" : phase.state === "current" ? "→" : "·";
      phase.items.forEach((text) => {
        const li = el("li");
        li.appendChild(el("span", "roadmap-bullet", symbol));
        li.appendChild(el("span", "", text));
        ul.appendChild(li);
      });
      col.appendChild(ul);
      grid.appendChild(col);
    });
  }

  function initFaq() {
    const list = document.getElementById("faq-list");
    if (!list) return;

    list.textContent = "";
    FAQS.forEach((item, index) => {
      const wrap = el("div", "faq-item");
      const trigger = el("button", "faq-trigger");
      trigger.type = "button";
      trigger.id = `${item.id}-btn`;
      const answerId = `${item.id}-panel`;
      trigger.setAttribute("aria-controls", answerId);
      const startOpen = index === 0;
      trigger.setAttribute("aria-expanded", String(startOpen));
      trigger.appendChild(el("span", "", item.question));
      const icon = el("span", "faq-icon", "+");
      icon.setAttribute("aria-hidden", "true");
      trigger.appendChild(icon);

      const answer = el("div", "faq-answer", item.answer);
      answer.id = answerId;
      answer.setAttribute("role", "region");
      answer.setAttribute("aria-labelledby", trigger.id);
      answer.hidden = !startOpen;

      trigger.addEventListener("click", () => {
        const expanded = trigger.getAttribute("aria-expanded") === "true";
        trigger.setAttribute("aria-expanded", String(!expanded));
        answer.hidden = expanded;
      });

      wrap.appendChild(trigger);
      wrap.appendChild(answer);
      list.appendChild(wrap);
    });
  }

  /* ------------------------------------------------------------------------
     Early Access Interest Form (Legacy Control Center Inquiry Endpoint)
     ------------------------------------------------------------------------ */
  function submitInquiryHandoff(payload, noteNode) {
    try {
      const overrideUrl =
        SITE_CONFIG.waitlistEndpoint && String(SITE_CONFIG.waitlistEndpoint).trim();
      let endpointUrl = overrideUrl || "";

      if (!endpointUrl && window.LCSPortal && typeof window.LCSPortal.inquiryEndpoint === "function") {
        const resolved = window.LCSPortal.inquiryEndpoint(window.LCS_PORTAL || {});
        if (resolved && resolved.url) {
          endpointUrl = resolved.url;
        } else if (resolved && resolved.problem && noteNode) {
          noteNode.textContent = resolved.problem;
          return;
        }
      }

      if (!endpointUrl) {
        if (noteNode) {
          noteNode.textContent =
            "Your email app is ready to send a copy directly to Scott.";
        }
        return;
      }

      if (!/script\.google\.com/i.test(endpointUrl)) {
        if (noteNode) {
          noteNode.textContent = "Saving your request to the Legacy Control Center desk…";
        }
        fetch(endpointUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
          .then((res) =>
            res.json().then((data) => {
              if (res.ok && data && data.ok && noteNode) {
                const ref = String(data.id || "").slice(0, 8).toUpperCase();
                noteNode.textContent = ref
                  ? `Saved to the Legacy Control Center desk (Ref: ${ref}).`
                  : "Saved to the Legacy Control Center desk.";
              } else if (noteNode) {
                noteNode.textContent =
                  "You can also send the pre-filled email below to reach Scott directly.";
              }
            })
          )
          .catch(() => {
            if (noteNode) {
              noteNode.textContent =
                "You can also send the pre-filled email below to reach Scott directly.";
            }
          });
        return;
      }

      if (noteNode) {
        noteNode.textContent =
          "A copy of this request was handed to the company inquiry sheet. You can also send the email copy below for your records.";
      }
      let frame = document.getElementById("lcs-inquiry-frame");
      if (!frame) {
        frame = document.createElement("iframe");
        frame.id = "lcs-inquiry-frame";
        frame.name = "lcs-inquiry-frame";
        frame.hidden = true;
        frame.title = "Inquiry handoff";
        frame.setAttribute("aria-hidden", "true");
        frame.setAttribute("sandbox", "");
        frame.style.display = "none";
        document.body.appendChild(frame);
      }
      const hop = document.createElement("form");
      hop.method = "POST";
      hop.action = endpointUrl;
      hop.target = "lcs-inquiry-frame";
      hop.acceptCharset = "UTF-8";
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "payload";
      input.value = JSON.stringify(payload);
      hop.appendChild(input);
      document.body.appendChild(hop);
      hop.submit();
      hop.remove();
    } catch (_err) {
      if (noteNode) {
        noteNode.textContent =
          "You can also send the pre-filled email below to reach Scott directly.";
      }
    }
  }

  function initInterestForm() {
    const form = document.getElementById("staging-interest-form");
    const nameInput = document.getElementById("interest-name");
    const emailInput = document.getElementById("interest-email");
    const useSelect = document.getElementById("interest-use");
    const errNode = document.getElementById("interest-error");
    const confirmBox = document.getElementById("interest-confirmation");
    const confirmText = document.getElementById("interest-confirmation-text");
    const handoffNote = document.getElementById("interest-handoff-note");
    const mailtoBtn = document.getElementById("interest-mailto-btn");
    const resetBtn = document.getElementById("interest-reset-btn");
    if (!form || !nameInput || !emailInput || !useSelect || !confirmBox || !confirmText) {
      return;
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (errNode) errNode.hidden = true;

      const name = nameInput.value.trim();
      const email = emailInput.value.trim();
      const interest = useSelect.value;

      if (!name) {
        if (errNode) {
          errNode.textContent = "Please enter your name.";
          errNode.hidden = false;
        }
        nameInput.focus();
        return;
      }

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (errNode) {
          errNode.textContent = "Please enter a valid email address.";
          errNode.hidden = false;
        }
        emailInput.focus();
        return;
      }

      const payload = {
        name: name,
        email: email,
        service: "SERA — " + interest,
        budget: "Early Access",
        details: "Early access / update interest for SERA (" + interest + ")",
        source: "legacycomputingservices.com/sera",
      };

      const contactEmail = SITE_CONFIG.contactEmail || "scott@legacycomputingservices.com";
      if (mailtoBtn) {
        const subject = encodeURIComponent(`SERA Early Access Inquiry (${interest})`);
        const body = encodeURIComponent(
          `Name: ${name}\nEmail: ${email}\nPrimary Interest: ${interest}\n\nPlease notify me when SERA early access opens.`
        );
        mailtoBtn.href = `mailto:${contactEmail}?subject=${subject}&body=${body}`;
      }

      confirmText.textContent = `Thanks, ${name}. We noted your interest in SERA (${interest}) for ${email}.`;
      form.hidden = true;
      confirmBox.hidden = false;
      submitInquiryHandoff(payload, handoffNote);
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        form.reset();
        confirmBox.hidden = true;
        form.hidden = false;
        if (errNode) errNode.hidden = true;
        if (handoffNote) handoffNote.textContent = "";
        nameInput.focus();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Subtle Below-the-Fold Scroll Reveals (Hero stays visible immediately)
     ------------------------------------------------------------------------ */
  function initScrollReveals() {
    const items = Array.from(document.querySelectorAll(".reveal"));
    if (!items.length) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      items.forEach((node) => node.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );

    items.forEach((node) => observer.observe(node));
  }

  /* ------------------------------------------------------------------------
     Live R2 Desktop Downloads (pulls manifest.json from downloads CDN)
     ------------------------------------------------------------------------ */
  function isAllowedDownloadUrl(raw) {
    try {
      const parsed = new URL(String(raw || ""));
      return (
        parsed.protocol === "https:" &&
        parsed.hostname === "downloads.legacycomputingservices.com" &&
        parsed.pathname.startsWith("/sera/") &&
        !parsed.port &&
        !parsed.username &&
        !parsed.password
      );
    } catch {
      return false;
    }
  }

  function detectVisitorPlatform() {
    const ua = (navigator.userAgent || "").toLowerCase();
    if (ua.includes("macintosh") || ua.includes("mac os x")) return "macArm64";
    if (ua.includes("windows")) {
      if (ua.includes("arm64") || ua.includes("wow64") === false && ua.includes("aarch64")) {
        return "winArm64";
      }
      return "winSetup";
    }
    return "";
  }

  function renderDownloadCards(release) {
    const grid = document.getElementById("download-grid");
    const verBadge = document.getElementById("download-version-badge");
    const updatedLabel = document.getElementById("download-updated-label");
    const headerTag = document.getElementById("header-staging-tag");
    const mobileTag = document.getElementById("mobile-staging-tag");
    const footerVer = document.getElementById("footer-version");
    if (!grid) return;

    const version = String((release && release.version) || SITE_CONFIG.buildVersion || "1.0.10");
    const dl = (release && release.downloads) || {};
    const pVers = (release && release.platformVersions) || {};
    const hashes = (release && release.sha256) || {};
    const detected = detectVisitorPlatform();

    if (verBadge) verBadge.textContent = `Latest Release: v${version}`;
    if (headerTag && !SITE_CONFIG.stagingMode) headerTag.textContent = `v${version}`;
    if (mobileTag && !SITE_CONFIG.stagingMode) mobileTag.textContent = `SERA v${version}`;
    if (footerVer && !SITE_CONFIG.stagingMode) footerVer.textContent = `Release v${version}`;
    if (updatedLabel && release && release.updatedAt) {
      const dt = new Date(release.updatedAt);
      if (!Number.isNaN(dt.getTime())) {
        updatedLabel.textContent = `Updated ${dt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}`;
      }
    }

    const cards = [
      {
        key: "macArm64",
        title: "macOS (Apple Silicon)",
        subtitle: "macOS 14+ · M1 / M2 / M3 / M4 (.dmg)",
        buttonLabel: "Download .dmg",
        url: isAllowedDownloadUrl(dl.macArm64) ? dl.macArm64 : "",
        ver: pVers.macArm64 || version,
        sha: hashes.macArm64 || "",
      },
      {
        key: "winSetup",
        title: "Windows 10 / 11 (x64)",
        subtitle: "Simple single installer (.exe)",
        buttonLabel: "Download .exe",
        url: isAllowedDownloadUrl(dl.winSetup) ? dl.winSetup : "",
        ver: pVers.winSetup || version,
        sha: hashes.winSetup || "",
      },
      {
        key: "winArm64",
        title: "Windows on ARM",
        subtitle: "Surface / Snapdragon PCs (.exe)",
        buttonLabel: "Download ARM64 .exe",
        url: isAllowedDownloadUrl(dl.winArm64) ? dl.winArm64 : "",
        ver: pVers.winArm64 || version,
        sha: hashes.winArm64 || "",
      },
    ];

    grid.textContent = "";
    cards.forEach((c) => {
      const card = el("article", `download-card surface${detected === c.key && c.url ? " is-recommended" : ""}`);
      const head = el("div", "download-card-head");
      const titleWrap = el("div");
      titleWrap.appendChild(el("h3", "download-card-title", c.title));
      titleWrap.appendChild(el("p", "download-card-sub", c.subtitle));
      head.appendChild(titleWrap);

      if (c.url) {
        const badgeText = detected === c.key ? `v${c.ver} · Your OS` : `v${c.ver}`;
        head.appendChild(el("span", "download-status-pill is-live", badgeText));
      } else {
        head.appendChild(el("span", "download-status-pill is-pending", "Coming Soon"));
      }
      card.appendChild(head);

      const foot = el("div", "download-card-foot");
      if (c.url) {
        const a = el("a", "btn btn-primary download-btn", c.buttonLabel);
        a.href = c.url;
        a.setAttribute("rel", "noopener noreferrer");
        foot.appendChild(a);
      } else {
        const btn = el("button", "btn btn-secondary download-btn", "ARM64 Build Coming Soon");
        btn.type = "button";
        btn.disabled = true;
        foot.appendChild(btn);
      }

      if (c.sha) {
        const shaEl = el("p", "download-sha mono", `SHA-256: ${String(c.sha)}`);
        shaEl.style.wordBreak = "break-all";
        foot.appendChild(shaEl);
      } else if (!c.url) {
        foot.appendChild(el("p", "download-sha mono", "Publishes automatically once uploaded"));
      }

      card.appendChild(foot);
      grid.appendChild(card);
    });
  }

  function initLiveDownloads() {
    const fallback = {
      version: SITE_CONFIG.buildVersion || "1.0.10",
      downloads: SITE_CONFIG.downloads || {},
      platformVersions: {},
      sha256: {},
    };
    renderDownloadCards(fallback);

    const manifestUrl = SITE_CONFIG.releaseManifestUrl;
    if (!manifestUrl || !isAllowedDownloadUrl(manifestUrl)) return;

    fetch(manifestUrl, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === "object" && data.downloads) {
          renderDownloadCards(data);
        }
      })
      .catch(() => {
        /* Fallback links already rendered */
      });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  initConfig();
  initMobileMenu();
  initProductStageTabs();
  initSpacesDemo();
  initAutofillDemo();
  initLegacyDemo();
  initDropsDemo();
  initPricing();
  initPrivacyPromises();
  initPlatforms();
  initLiveDownloads();
  initRoadmap();
  initFaq();
  initInterestForm();
  initScrollReveals();
})();
