// Shared wordmark and feedback pet for sharifhsn.dev and its subdomains.
// Pages load it through site-pet.js, which passes its data- attributes on:
//
//   <span data-site-mark></span>
//   <script src="https://sharifhsn.dev/static/site-pet/site-pet.js"
//           data-site="wedeo" data-name="Wedeo" data-pet="owl" defer></script>
//
// The wordmark reads "Wedeo.sharifhsn.dev": the name links to the site's
// home, "sharifhsn.dev" links to the main site, and the dot opens the pet.
// The pet offers feedback: the reader clicks any element on the page or drags
// a rectangle over any part of it, writes a note, and the feedback Worker
// files the note as a GitHub issue.
(() => {
  const me = document.currentScript;
  if (!me || window.__sitePet) return;
  window.__sitePet = true;

  const base = new URL(".", me.src);
  const cfg = {
    site: me.dataset.site || location.hostname.split(".")[0],
    name: me.dataset.name || document.title,
    pet: me.dataset.pet || "cat",
    home: me.dataset.home || "/",
    endpoint: me.dataset.endpoint || "https://feedback.sharifhsn.dev/issues",
    main: me.dataset.main === "true",
  };
  const petSrc = new URL(`../img/pets/${cfg.pet}.svg`, base).href;

  // Same cache key as this script (see site-pet.js).
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("site-pet.css" + new URL(me.src).search, base).href;
  document.head.append(css);

  const h = (tag, props = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
    }
    el.append(...kids.filter((k) => k != null));
    return el;
  };

  // Wordmark ---------------------------------------------------------------
  const dot = h("button", { class: "sp-dot", type: "button", "aria-label": `Open the ${cfg.name} helper`, "aria-expanded": "false", onclick: () => toggle() }, ".");
  const mark = cfg.main
    ? h("span", { class: "sp-mark" },
        h("a", { class: "sp-name", href: "/" }, "sharifhsn"), dot,
        h("a", { class: "sp-host", href: "/" }, "dev"))
    : h("span", { class: "sp-mark" },
        h("a", { class: "sp-name", href: cfg.home }, cfg.name), dot,
        h("a", { class: "sp-host", href: "https://sharifhsn.dev/" }, "sharifhsn.dev"));
  // A site that already draws the wordmark marks its dot with
  // data-site-pet-dot; the pet takes over that dot instead.
  const ownDot = document.querySelector("[data-site-pet-dot]");
  const slot = document.querySelector("[data-site-mark]");
  if (ownDot) {
    ownDot.setAttribute("role", "button");
    ownDot.setAttribute("aria-label", `Open the ${cfg.name} helper`);
    ownDot.setAttribute("aria-expanded", "false");
    ownDot.addEventListener("click", (e) => { e.preventDefault(); toggle(); });
    ownDot.addEventListener("keydown", (e) => { if (e.key === " ") { e.preventDefault(); toggle(); } });
  } else if (slot) slot.replaceChildren(mark);
  else document.body.prepend(h("div", { class: "sp-mark-fixed" }, mark));
  const anchor = ownDot ? ownDot.closest(".brand") || ownDot : mark;
  const trigger = ownDot || dot;

  // Pet panel --------------------------------------------------------------
  const say = h("p", { class: "sp-say", "aria-live": "polite" });
  const actions = h("div", { class: "sp-actions" });
  const panel = h("div", { class: "sp-panel", role: "dialog", "aria-label": `${cfg.name} helper`, hidden: true },
    h("img", { class: "sp-pet", src: petSrc, alt: "", width: 60, height: 60 }),
    h("div", { class: "sp-bubble" }, say, actions),
    h("button", { class: "sp-close", type: "button", "aria-label": "Close", onclick: () => toggle(false) }, "×"));
  document.body.append(panel);

  function setPanel(text, ...buttons) {
    say.textContent = text;
    actions.replaceChildren(...buttons);
  }
  const btn = (label, onclick, primary) => h("button", { type: "button", class: primary ? "sp-btn sp-primary" : "sp-btn", onclick }, label);

  function greet() {
    setPanel(`Hi. ${cfg.main ? "This site" : cfg.name} is still a work in progress. If something looks wrong or could be better, point at it and tell me.`,
      btn("Give feedback", startPicking, true));
  }

  function toggle(open = panel.hidden) {
    if (!open) stopPicking();
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    if (open) {
      const r = anchor.getBoundingClientRect();
      Object.assign(panel.style, { top: `${Math.max(8, r.bottom + 10)}px`, left: `${Math.max(8, Math.min(r.left, innerWidth - 340))}px` });
      greet();
      actions.querySelector("button")?.focus();
    }
  }

  // Picker: click an element, or drag a rectangle over any part of the page --
  const outline = h("div", { class: "sp-outline", hidden: true });
  const box = h("div", { class: "sp-region", hidden: true });
  const banner = h("div", { class: "sp-banner", hidden: true },
    h("span", {}, "Click a part of the page, or drag to mark an area."),
    btn("Whole page", () => compose(null)), btn("Cancel", () => { stopPicking(); greet(); }));
  document.body.append(outline, box, banner);
  let picking = false;
  let hovered = null;
  let down = null;      // pointer-down point while picking
  let dragged = false;  // the current press became a drag
  let region = null;    // marked area in page coordinates

  const ours = (el) => el && (panel.contains(el) || banner.contains(el) || composer.contains(el) || anchor.contains(el));

  function rectFrom(a, b) {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
  }
  function placeBox() {
    if (!region) return;
    Object.assign(box.style, { top: `${region.y - scrollY}px`, left: `${region.x - scrollX}px`, width: `${region.w}px`, height: `${region.h}px` });
  }

  function onDown(e) {
    if (e.button !== 0 || ours(e.target)) return;
    e.preventDefault();
    down = { x: e.clientX, y: e.clientY };
    dragged = false;
  }
  function onMove(e) {
    if (down) {
      if (!dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) return;
      dragged = true;
      outline.hidden = true;
      const r = rectFrom(down, { x: e.clientX, y: e.clientY });
      region = { x: r.x + scrollX, y: r.y + scrollY, w: r.w, h: r.h };
      box.hidden = false;
      placeBox();
      return;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || ours(el) || el === outline || el === box) return;
    hovered = el;
    const r = el.getBoundingClientRect();
    outline.hidden = false;
    Object.assign(outline.style, { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
  }
  function onUp(e) {
    if (!down) return;
    const wasDrag = dragged;
    down = null;
    if (wasDrag) composeRegion();
  }
  // Links and buttons under the picker must not react, including the click
  // the browser sends right after a drag ends.
  function onClick(e) {
    if (ours(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    if (picking && !dragged) compose(hovered || e.target);
    dragged = false;
  }
  function onKey(e) { if (e.key === "Escape") { stopPicking(); closeComposer(); greet(); } }

  function startPicking() {
    picking = true;
    region = null;
    box.hidden = true;
    panel.hidden = true;
    banner.hidden = false;
    document.documentElement.classList.add("sp-picking");
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointermove", onMove, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
  }
  function stopPicking() {
    if (!picking) return;
    picking = false;
    down = null;
    banner.hidden = true;
    outline.hidden = true;
    document.documentElement.classList.remove("sp-picking");
    document.removeEventListener("pointerdown", onDown, true);
    document.removeEventListener("pointermove", onMove, true);
    document.removeEventListener("pointerup", onUp, true);
    // The click that follows this pointerup still has to be swallowed.
    setTimeout(() => document.removeEventListener("click", onClick, true), 0);
  }

  // What lies under the marked area: the elements, and the visible text.
  function underRegion() {
    const r = { left: region.x - scrollX, top: region.y - scrollY };
    r.right = r.left + region.w;
    r.bottom = r.top + region.h;
    const seen = new Set();
    const elements = [];
    for (let i = 1; i <= 3; i++) {
      for (let j = 1; j <= 3; j++) {
        const el = document.elementFromPoint(r.left + (region.w * i) / 4, r.top + (region.h * j) / 4);
        if (!el || ours(el) || el === box || el === outline || seen.has(el)) continue;
        seen.add(el);
        elements.push(describe(el).selector || el.localName);
      }
    }
    let text = "";
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walk.nextNode(); n && text.length < 400; n = walk.nextNode()) {
      if (!n.data.trim() || ours(n.parentElement)) continue;
      range.selectNodeContents(n);
      const b = range.getBoundingClientRect();
      if (b.right < r.left || b.left > r.right || b.bottom < r.top || b.top > r.bottom || !b.width) continue;
      text += " " + n.data;
    }
    return { elements: [...new Set(elements)], text: text.replace(/\s+/g, " ").trim().slice(0, 400) };
  }

  // Composer ---------------------------------------------------------------
  const quote = h("blockquote", { class: "sp-quote" });
  const note = h("textarea", { class: "sp-note", rows: 4, maxlength: 2000, placeholder: "What should change?", "aria-label": "Your feedback", oninput: () => draft(note.value) });
  const trap = h("input", { class: "sp-trap", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
  const status = h("p", { class: "sp-status", "aria-live": "polite" });
  // Cmd+Enter on Apple devices, Ctrl+Enter elsewhere, sends at once.
  const apple = /mac|iphone|ipad|ipod/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent);
  const send = h("button", { type: "button", class: "sp-btn sp-primary", onclick: submit },
    "Send", h("kbd", { class: "sp-kbd", "aria-hidden": "true" }, apple ? "⌘↵" : "Ctrl↵"));
  send.setAttribute("aria-keyshortcuts", apple ? "Meta+Enter" : "Control+Enter");
  note.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (apple ? e.metaKey : e.ctrlKey) && !e.isComposing) { e.preventDefault(); if (!send.disabled) submit(); }
  });

  // Dictation through the browser's own speech recognition (Chrome, Edge,
  // Safari). The button is left out where the browser has none.
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = Recognition ? h("button", { type: "button", class: "sp-btn sp-mic", "aria-label": "Dictate", "aria-pressed": "false", onclick: () => (rec ? stopDictation() : startDictation()) },
) : null;
  if (mic) mic.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z"/></svg>';
  let rec = null;      // the running recognizer
  let spoken = "";     // note text before the current recognizer started
  function startDictation() {
    const r = new Recognition();
    r.continuous = true;
    r.interimResults = true;
    r.lang = document.documentElement.lang || navigator.language || "en-US";
    spoken = note.value.replace(/\s+$/, "");
    r.onresult = (e) => {
      let text = "";
      for (const res of e.results) text += res[0].transcript;
      text = text.trim();
      note.value = spoken && text ? `${spoken} ${text}` : spoken || text;
      draft(note.value);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      status.textContent = e.error === "not-allowed" || e.error === "service-not-allowed" ? "Microphone blocked." : "Dictation stopped.";
      stopDictation();
    };
    // Browsers end a session after a pause; keep going until the second tap.
    r.onend = () => { if (rec === r) { spoken = note.value.replace(/\s+$/, ""); try { r.start(); } catch { stopDictation(); } } };
    try { r.start(); } catch { status.textContent = "Dictation stopped."; return; }
    rec = r;
    status.textContent = "";
    mic.setAttribute("aria-pressed", "true");
    mic.setAttribute("aria-label", "Stop dictation");
  }
  function stopDictation() {
    const r = rec;
    rec = null;
    if (r) try { r.stop(); } catch {}
    if (mic) { mic.setAttribute("aria-pressed", "false"); mic.setAttribute("aria-label", "Dictate"); }
  }

  const composer = h("form", { class: "sp-composer", hidden: true, onsubmit: (e) => { e.preventDefault(); submit(); } },
    quote, note, trap, status, h("div", { class: "sp-actions" }, mic, btn("Cancel", () => { closeComposer(); greet(); toggle(true); }), send));
  document.body.append(composer);
  let target = null;

  // The note is kept in this browser until it is sent, so a failed send or a
  // reload doesn't lose it.
  const draftKey = `sp-draft:${location.pathname}`;
  function draft(value) {
    try {
      if (value === undefined) return localStorage.getItem(draftKey) || "";
      if (value) localStorage.setItem(draftKey, value);
      else localStorage.removeItem(draftKey);
    } catch {}
    return "";
  }
  addEventListener("scroll", placeBox, { passive: true });

  function describe(el) {
    if (!el) return { selector: "(whole page)", text: "" };
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.body && parts.length < 5; n = n.parentElement) {
      let part = n.localName;
      if (n.id) { parts.unshift(`${part}#${n.id}`); break; }
      const cls = [...n.classList].filter((c) => !c.startsWith("sp-")).slice(0, 2);
      if (cls.length) part += "." + cls.join(".");
      const sibs = n.parentElement ? [...n.parentElement.children].filter((s) => s.localName === n.localName) : [];
      if (sibs.length > 1) part += `:nth-of-type(${sibs.indexOf(n) + 1})`;
      parts.unshift(part);
    }
    const text = (el.innerText || el.getAttribute("aria-label") || el.getAttribute("alt") || "").replace(/\s+/g, " ").trim().slice(0, 280);
    return { selector: parts.join(" > "), text };
  }

  function compose(el) {
    stopPicking();
    region = null;
    box.hidden = true;
    target = describe(el);
    quote.textContent = target.text || (el ? `<${el.localName}>` : "The whole page");
    openComposer(el ? el.getBoundingClientRect() : null);
  }
  function composeRegion() {
    stopPicking();
    const under = underRegion();
    target = { selector: "(area)", text: under.text, elements: under.elements };
    quote.textContent = under.text || `The marked area, ${Math.round(region.w)} × ${Math.round(region.h)}`;
    openComposer(box.getBoundingClientRect());
  }
  function openComposer(r) {
    status.textContent = "";
    note.value = draft();
    send.disabled = false;
    composer.hidden = false;
    const top = r ? Math.min(r.bottom + 8, innerHeight - composer.offsetHeight - 12) : innerHeight / 2 - composer.offsetHeight / 2;
    const left = r ? Math.min(Math.max(12, r.left), innerWidth - composer.offsetWidth - 12) : innerWidth / 2 - composer.offsetWidth / 2;
    Object.assign(composer.style, { top: `${Math.max(12, top)}px`, left: `${Math.max(12, left)}px` });
    note.focus();
  }
  function closeComposer() { stopDictation(); composer.hidden = true; box.hidden = true; region = null; }

  async function submit() {
    const comment = note.value.trim();
    if (!comment) { status.textContent = "Write a note first."; note.focus(); return; }
    stopDictation();
    send.disabled = true;
    status.textContent = "Sending…";
    try {
      const res = await fetch(cfg.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          site: cfg.site, url: location.href, selector: target.selector, quote: target.text, comment,
          viewport: `${innerWidth}×${innerHeight}`, website: trap.value,
          ...(region && {
            region: { x: Math.round(region.x), y: Math.round(region.y), w: Math.round(region.w), h: Math.round(region.h) },
            scroll: { x: Math.round(scrollX), y: Math.round(scrollY) },
            dpr: devicePixelRatio, elements: target.elements,
          }),
        }),
      });
      if (res.status === 429) {
        send.disabled = false;
        status.textContent = "That's a lot of notes in one minute. Wait a moment, then send it again.";
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      draft("");
      closeComposer();
      setPanel("Thanks. Sharif will see it.", btn("Send more", startPicking, true));
      panel.hidden = false;
    } catch {
      send.disabled = false;
      status.textContent = "That didn't send. Your note is kept in this browser, so you can send it again later.";
    }
  }
})();
