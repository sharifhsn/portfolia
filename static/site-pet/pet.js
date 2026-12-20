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
// a rectangle over any part of it (on a touch screen: taps to place a cursor,
// and a second cursor for an area), writes a note, and the feedback Worker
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
  // Pages with their own endpoint (private pages) have no draft server and
  // use the built-in list of page details below.
  cfg.draft = me.dataset.draft || (me.dataset.endpoint ? null : new URL("/reports/draft", cfg.endpoint).href);
  const petSrc = new URL(`../img/pets/${cfg.pet}.svg`, base).href;

  const asset = name => new URL(name + new URL(me.src).search, base).href;
  function stylesheet(name) {
    const href = asset(name);
    if ([...document.querySelectorAll('link[rel="stylesheet"]')].some(link => link.href === href)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.append(link);
  }
  // Also support older cached loaders and pages loading this file directly.
  stylesheet("site-pet.css");

  // Only static documents on public sites. Let the browser detect navigation
  // intent and manage the speculative cache. Never intercept a click.
  const routes = {
    "sharifhsn.dev": ["/blog/", "/resume/", "/desk/", "/experiments/"],
    "wedeo.sharifhsn.dev": ["/player/"],
    "lev.sharifhsn.dev": ["/cpu/"],
    "vm.sharifhsn.dev": ["/instructions"],
    "riir.sharifhsn.dev": ["/projects/*/", "/scoreboard/", "/statistics/", "/contribute/"],
    "areweguiyet.sharifhsn.dev": ["/wiki/*/", "/software/", "/foundations/", "/timeline/"],
  }[location.hostname];
  const canWarm = routes && !me.dataset.endpoint && !navigator.connection?.saveData &&
      !/^(slow-)?2g$/.test(navigator.connection?.effectiveType) &&
      !document.querySelector('script[type="speculationrules"]');
  const selector = 'a[href^="/"]:not([download],[target],[href*="?"],[href*="#"],[rel~="nofollow"])';
  if (canWarm && location.hostname === "sharifhsn.dev") {
    // The portfolio disallows inline rules. Warm at most two explicit destinations.
    const warmed = new Set();
    let timer;
    document.addEventListener("pointerover", event => {
      clearTimeout(timer);
      const a = event.target.closest?.(selector);
      if (!a || event.pointerType !== "mouse" || a.origin !== location.origin ||
          !routes.includes(a.pathname) || a.pathname === location.pathname ||
          warmed.has(a.href) || warmed.size >= 2) return;
      const href = a.href;
      timer = setTimeout(() => {
        if (!a.matches(":hover") || document.hidden) return;
        warmed.add(href);
        const hint = document.createElement("link");
        hint.rel = "prefetch";
        hint.href = href;
        document.head.append(hint);
      }, 100);
    });
  } else if (canWarm && HTMLScriptElement.supports?.("speculationrules")) {
    const rules = document.createElement("script");
    rules.type = "speculationrules";
    rules.textContent = JSON.stringify({ prefetch: [{
      where: { and: [
        { href_matches: routes.map(path => location.origin + path) },
        { selector_matches: selector },
      ] },
      eagerness: "moderate",
    }] });
    document.head.append(rules);
  }

  // Other sites share the appearance control without a second header.
  const appearanceSite = cfg.site === "main" && cfg.name === "Juice" ? "juice" : cfg.site;
  if (!cfg.main && ["juice","riir","cargo","lev","vm","wedeo","triage","areweguiyet","imre","bomain","softmap","passkey"].includes(appearanceSite)) {
    const theme = document.createElement("script");
    theme.src = asset("appearance.js");
    theme.dataset.site = appearanceSite;
    stylesheet("appearance.css");
    document.head.append(theme);
  }

  // Restore saved notes on arrival. Otherwise keep the editor off the startup path.
  const storageKey = me.dataset.endpoint ? null : "feedback:notes:" + cfg.site;
  let inspectorReady;
  function loadInspector() {
    return inspectorReady ??= new Promise(resolve => {
      const script = document.createElement("script");
      script.src = asset("inspector.js");
      script.onload = () => resolve(window.createFeedbackInspector);
      script.onerror = () => resolve(null);
      document.head.append(script);
    }).then(create => {
      setupQueue();
      return create;
    });
  }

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
  let queue;

  // Pet panel --------------------------------------------------------------
  const say = h("p", { class: "sp-say", "aria-live": "polite" });
  const actions = h("div", { class: "sp-actions" });
  const panel = h("div", { class: "sp-panel", role: "dialog", "aria-label": `${cfg.name} helper`, hidden: true },
    h("img", { class: "sp-pet", loading: "lazy", src: petSrc, alt: "", width: 60, height: 60 }),
    h("div", { class: "sp-bubble" }, say, actions),
    h("button", { class: "sp-close", type: "button", "aria-label": "Close", onclick: () => toggle(false) }, "×"));
  document.body.append(panel);

  function setPanel(text, ...buttons) {
    say.textContent = text;
    say.hidden = !text;
    actions.replaceChildren(...buttons);
  }
  const btn = (label, onclick, primary) => h("button", { type: "button", class: primary ? "sp-btn sp-primary" : "sp-btn", onclick }, label);

  function greet() {
    setPanel("", btn("Give feedback", startPicking, true));
  }

  function toggle(open = panel.hidden) {
    if (queue?.busy) return;
    if (queue?.count) {
      queue.show(!queue.expanded);
      return;
    }
    if (inspector?.active() || !composer.hidden) closeComposer();
    if (!open) stopPicking();
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    if (open) {
      loadInspector();
      const r = anchor.getBoundingClientRect();
      Object.assign(panel.style, { top: `${Math.max(8, r.bottom + 10)}px`, left: `${Math.max(8, Math.min(r.left, innerWidth - 340))}px` });
      greet();
      actions.querySelector("button")?.focus();
    }
  }

  // Picker: click an element, or drag a rectangle over any part of the page --
  const outline = h("div", { class: "sp-outline", hidden: true });
  const box = h("div", { class: "sp-region", hidden: true });
  const hint = h("span", { class: "sp-hint" });
  const useBtn = btn("Use this", useCursors, true);
  useBtn.hidden = true;
  const banner = h("div", { class: "sp-banner", hidden: true },
    hint, useBtn, btn("Whole page", () => compose(null)), btn("Cancel", () => { stopPicking(); greet(); }));
  document.body.append(outline, box, banner);
  let picking = false;
  let hovered = null;
  let down = null;      // pointer-down point while picking
  let dragged = false;  // the current press became a drag
  let region = null;    // marked area in page coordinates
  let lastType = "";    // pointerType of the latest press
  let pins = [];        // touch cursors: { x, y } tip in page coordinates, el

  const ours = (el) => el && (el === queue?.host || panel.contains(el) || banner.contains(el) || composer.contains(el) || anchor.contains(el) || pins.some((p) => p.el.contains(el)));

  function rectFrom(a, b) {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
  }
  function placeBox() {
    if (!region) return;
    Object.assign(box.style, { top: `${region.y - scrollY}px`, left: `${region.x - scrollX}px`, width: `${region.w}px`, height: `${region.h}px` });
  }

  function onDown(e) {
    lastType = e.pointerType;
    if (e.pointerType === "touch") return touchDown(e);
    if (e.button !== 0 || ours(e.target)) return;
    e.preventDefault();
    down = { x: e.clientX, y: e.clientY };
    dragged = false;
  }
  function onMove(e) {
    if (e.pointerType === "touch") return touchMove(e);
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
    highlight(el);
  }
  function highlight(el) {
    hovered = el;
    // Views that describe their own contents draw their own hover outline.
    if (!el || (el.localName === "canvas" && pickHook())) { outline.hidden = true; return; }
    const r = el.getBoundingClientRect();
    outline.hidden = false;
    Object.assign(outline.style, { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
  }
  function onUp(e) {
    if (e.pointerType === "touch") return touchUp(e);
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
    if (picking && !dragged && lastType !== "touch") compose(e.target, pickAt(e.clientX, e.clientY));
    dragged = false;
  }
  function onKey(e) { if (e.key === "Escape" && !inspector?.active()) { stopPicking(); closeComposer(); greet(); } }

  function startPicking() {
    if (picking || queue?.busy) return;
    picking = true;
    region = null;
    box.hidden = true;
    panel.hidden = true;
    banner.hidden = false;
    document.documentElement.classList.add("sp-picking");
    touchMode(matchMedia("(pointer: coarse)").matches);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointermove", onMove, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointercancel", touchCancel, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
  }
  function stopPicking() {
    if (!picking) return;
    picking = false;
    down = null;
    tap = null;
    touches.clear();
    for (const p of pins) p.el.remove();
    pins = [];
    useBtn.hidden = true;
    banner.hidden = true;
    outline.hidden = true;
    document.documentElement.classList.remove("sp-picking", "sp-touch");
    document.removeEventListener("pointerdown", onDown, true);
    document.removeEventListener("pointermove", onMove, true);
    document.removeEventListener("pointerup", onUp, true);
    document.removeEventListener("pointercancel", touchCancel, true);
    // The click that follows this pointerup still has to be swallowed.
    setTimeout(() => { if (!picking) document.removeEventListener("click", onClick, true); }, 0);
  }

  // Touch: a tap places a cursor whose tip marks a point; its grip sits 40px
  // below the tip (site-pet.css) so the finger dragging it doesn't hide the
  // target. A second cursor makes the two tips opposite corners of an area.
  // Taps are told from scrolls and pinches by distance and time; only a drag
  // that starts on a grip is held back from the page.
  let tap = null;            // the touch that may become a tap
  const touches = new Set(); // touch points currently down
  function touchMode(on) {
    document.documentElement.classList.toggle("sp-touch", on);
    hint.textContent = on ? "Tap to point. Tap again for an area." : "Click a part of the page, or drag to mark an area.";
    hint.hidden = false;
    hint.classList.remove("sp-fade");
  }
  function touchDown(e) {
    if (!document.documentElement.classList.contains("sp-touch")) touchMode(true);
    touches.add(e.pointerId);
    tap = touches.size === 1 && !ours(e.target) ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  }
  function touchMove(e) {
    if (tap && e.pointerId === tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) tap = null;
  }
  function touchUp(e) {
    touches.delete(e.pointerId);
    const t = tap;
    if (!t || e.pointerId !== t.id) return;
    tap = null;
    if (e.timeStamp - t.t > 600 || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) return;
    const at = { x: t.x + scrollX, y: t.y + scrollY };
    // A third tap moves the nearer cursor there.
    if (pins.length === 2) {
      const d = (p) => Math.hypot(p.x - at.x, p.y - at.y);
      Object.assign(d(pins[0]) < d(pins[1]) ? pins[0] : pins[1], at);
    } else addPin(at);
    if (!hint.hidden && !hint.classList.contains("sp-fade")) {
      hint.classList.add("sp-fade");
      setTimeout(() => { if (hint.classList.contains("sp-fade")) hint.hidden = true; }, 400);
    }
    showPins();
  }
  function touchCancel(e) {
    touches.delete(e.pointerId);
    if (tap && e.pointerId === tap.id) tap = null;
  }
  function addPin(at) {
    const grip = h("div", { class: "sp-pin-grip" });
    const pin = { ...at, el: h("div", { class: "sp-pin", "aria-hidden": "true" }, grip) };
    grip.addEventListener("pointerdown", (e) => grab(pin, e));
    pins.push(pin);
    document.body.append(pin.el);
  }
  // Drag a cursor by its grip; a tap on the grip removes the cursor.
  function grab(pin, e) {
    e.preventDefault();
    e.stopPropagation();
    const grip = e.currentTarget;
    try { grip.setPointerCapture(e.pointerId); } catch {}
    const off = { x: pin.x - e.clientX, y: pin.y - e.clientY };
    let moved = false;
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 8) return;
      moved = true;
      pin.x = ev.clientX + off.x;
      pin.y = ev.clientY + off.y;
      showPins();
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", end);
      grip.removeEventListener("pointercancel", end);
      if (!moved && ev.type === "pointerup") { pin.el.remove(); pins = pins.filter((p) => p !== pin); }
      showPins();
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
  }
  // The element under a point, looking through the cursors and the banner.
  function probe(x, y) {
    const root = document.documentElement;
    root.classList.add("sp-probe");
    const el = document.elementFromPoint(x, y);
    root.classList.remove("sp-probe");
    return el && !ours(el) && el !== outline && el !== box ? el : null;
  }
  function showPins() {
    useBtn.hidden = !pins.length;
    for (const p of pins) Object.assign(p.el.style, { left: `${p.x - scrollX}px`, top: `${p.y - scrollY}px` });
    if (pins.length === 2) {
      region = rectFrom(pins[0], pins[1]);
      box.hidden = false;
      outline.hidden = true;
      placeBox();
    } else {
      region = null;
      box.hidden = true;
      highlight(pins.length ? probe(pins[0].x - scrollX, pins[0].y - scrollY) : null);
    }
  }
  function useCursors() {
    if (pins.length === 2) return composeRegion();
    const x = pins[0].x - scrollX, y = pins[0].y - scrollY;
    compose(probe(x, y), pickAt(x, y));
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
  // Follow-up question from the feedback server, if it asks one.
  const askLabel = h("label", { class: "sp-ask-label", for: "sp-answer" });
  const answer = h("textarea", { class: "sp-note sp-answer", id: "sp-answer", rows: 2, maxlength: 2000 });
  answer.addEventListener("keydown", (e) => sendKey(e));
  const ask = h("div", { class: "sp-ask", hidden: true }, askLabel, answer);
  // Page details the reader can attach; each one has its own checkbox.
  const ctxList = h("ul", { class: "sp-ctx-list" });
  const ctxSummary = h("summary", {});
  const ctxBox = h("details", { class: "sp-ctx", hidden: true }, ctxSummary, ctxList);
  const note = h("textarea", { class: "sp-note", rows: 4, maxlength: 2000, placeholder: "What should change?", "aria-label": "Feedback", oninput: () => draft(note.value) });
  const trap = h("input", { class: "sp-trap", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
  const status = h("p", { class: "sp-status", "aria-live": "polite" });
  // Cmd+Enter on Apple devices, Ctrl+Enter elsewhere, sends at once.
  const apple = /mac|iphone|ipad|ipod/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent);
  const send = h("button", { type: "button", class: "sp-btn sp-primary", onclick: () => submit(true) },
    "Send", h("kbd", { class: "sp-kbd", "aria-hidden": "true" }, apple ? "⌘↵" : "Ctrl↵"));
  send.setAttribute("aria-keyshortcuts", apple ? "Meta+Enter" : "Control+Enter");
  const enqueue = btn("Queue", () => submit(false));
  enqueue.hidden = true;
  enqueue.title = "Queue note (Enter)";
  const sendKey = (e) => {
    if (e.key !== "Enter" || e.isComposing || e.keyCode === 229 || e.altKey || e.shiftKey) return;
    const all = e.metaKey || e.ctrlKey;
    if (!all && (!queue || e.target !== note)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat && !send.disabled) submit(all);
  };
  note.addEventListener("keydown", sendKey);

  // iOS link previews can expose Web Speech and terminate their host app at
  // the permission prompt. Route iOS, including desktop-mode iPad, to the keyboard.
  const keyboardDictation = /iPhone|iPad|iPod/i.test(navigator.userAgent + " " + navigator.platform)
    || (/Mac/i.test(navigator.platform || navigator.userAgent) && navigator.maxTouchPoints > 1);
  const Recognition = keyboardDictation ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = keyboardDictation || Recognition ? h("button", {
    type: "button", class: "sp-btn sp-mic",
    "aria-label": keyboardDictation ? "Use keyboard dictation" : "Dictate",
    "aria-pressed": keyboardDictation ? null : "false",
    onclick: () => {
      if (keyboardDictation) {
        note.focus();
        status.textContent = "Tap the microphone on the keyboard.";
      } else if (rec) stopDictation();
      else startDictation();
    },
  }) : null;
  if (mic) mic.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z"/></svg>';
  let rec = null;      // the running recognizer
  let spoken = "";     // note text before the current recognizer started
  function startDictation() {
    const r = new Recognition();
    r.continuous = true;
    r.interimResults = true;
    r.lang = document.documentElement.lang || navigator.language || "en-US";
    spoken = note.value.replace(/\s+$/, "");
    let heard = false;   // this session produced text
    let got = false;     // any session of this dictation produced text
    // Every way a dictation ends on its own says why in the status line: a
    // session can end at once, with or without an error (issue #65, iPhone).
    const fail = (text) => { if (rec !== r) return; status.textContent = text; stopDictation(); };
    r.onresult = (e) => {
      let text = "";
      for (const res of e.results) text += res[0].transcript;
      text = text.trim();
      if (text) heard = got = true;
      note.value = spoken && text ? `${spoken} ${text}` : spoken || text;
      draft(note.value);
    };
    r.onerror = (e) => fail(got ? "Dictation stopped." : {
      "not-allowed": "Microphone blocked.", "service-not-allowed": "Dictation unavailable.",
      "audio-capture": "No microphone found.", "no-speech": "No speech heard.",
    }[e.error] || "Dictation stopped.");
    // Browsers end a session after a pause; keep going until the second tap.
    // A restart has no tap behind it, so only restart a session that heard
    // something: one that heard nothing would end, and restart, again.
    r.onend = () => {
      if (rec !== r) return;
      if (!heard) return fail(got ? "Dictation stopped." : "No speech heard.");
      heard = false;
      spoken = note.value.replace(/\s+$/, "");
      try { r.start(); } catch { fail("Dictation stopped."); }
    };
    try { r.start(); } catch { status.textContent = "Dictation unavailable."; return; }
    rec = r;
    status.textContent = "";
    mic.setAttribute("aria-pressed", "true");
    mic.setAttribute("aria-label", "Stop dictation");
  }
  function stopDictation() {
    const r = rec;
    rec = null;
    if (r) try { r.stop(); } catch {}
    if (mic && !keyboardDictation) { mic.setAttribute("aria-pressed", "false"); mic.setAttribute("aria-label", "Dictate"); }
  }

  let inspector;
  let edits = [];
  let selectionVersion = 0;
  const editList = h("div", { class:"sp-edits", hidden:true });
  const editAgain = btn("Edit selection", () => {
    stopDictation();
    ctxGen++; // Freeze the checkboxes already shown before leaving review.
    composer.hidden = true;
    inspector.show();
  });
  editAgain.hidden = true;
  function reviewEdits(changes) {
    edits = changes.map(({property,before,after}) => ({property,before:redact(before),after:redact(after)}));
    editList.replaceChildren(...edits.map(({property,before,after}) =>
      h("div", {}, h("strong", {}, property), " ", h("del", {}, before), " → ", h("ins", {}, after || "(empty)"))));
    editList.hidden = !edits.length;
    editAgain.hidden = false;
    draft(note.value);
    openComposer(selectedRect, true);
  }
  let selectedRect;
  const composer = h("form", { class: "sp-composer", hidden: true, onsubmit: (e) => { e.preventDefault(); submit(); } },
    quote, note, editList, editAgain, ask, ctxBox, trap, status, h("div", { class: "sp-actions" }, mic, btn("Cancel", () => { closeComposer(); greet(); toggle(true); }), enqueue, send));
  document.body.append(composer);
  let target = null;

  // The note is kept in this browser until it is sent, so a failed send or a
  // reload doesn't lose it.
  function draft(value) {
    const draftKey = `sp-draft:${location.pathname}`;
    try {
      if (value === undefined) return localStorage.getItem(draftKey) || "";
      if (value) localStorage.setItem(draftKey, value);
      else localStorage.removeItem(draftKey);
    } catch {}
    return "";
  }
  addEventListener("scroll", () => (pins.length ? showPins() : placeBox()), { passive: true });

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

  // A page can say what lies under a point inside something the DOM can't
  // describe, such as a 3D view on a canvas:
  //   window.sitePetPick(clientX, clientY) -> null | { text: "one line", ... }
  // (Bomain's window.bomainPick has the same shape.) The text replaces the
  // element text; the whole object, under 2 KB, is sent as "pick".
  const pickHook = () => [window.sitePetPick, window.bomainPick].find((f) => typeof f === "function");
  function pickAt(x, y) {
    const fn = pickHook();
    if (!fn) return null;
    try {
      const r = fn(x, y);
      if (!r || typeof r !== "object" || typeof r.text !== "string" || !r.text.trim()) return null;
      const json = JSON.stringify(r);
      return { text: r.text.replace(/\s+/g, " ").trim().slice(0, 400), data: json.length <= 2048 ? JSON.parse(json) : null };
    } catch { return null; }
  }

  async function compose(el, pick) {
    stopPicking();
    region = null;
    box.hidden = true;
    const version = ++selectionVersion;
    const privateSelector = "input, textarea, select, [contenteditable], [data-private], [data-feedback-private]";
    const sensitive = el?.closest(privateSelector) || (el?.localName === "p" && el.querySelector(privateSelector));
    if (sensitive) { el = null; pick = null; }
    target = describe(el);
    if (el?.localName === "p") target.text = redact(target.text);
    if (pick) { target.text = pick.text; target.pick = pick.data; }
    quote.textContent = target.text || (el ? `<${el.localName}>` : "The whole page");
    selectedRect = el?.getBoundingClientRect();
    if (el instanceof HTMLElement && !el.matches("html,body,script,style,iframe,link,meta")) {
      const create = window.createFeedbackInspector || await Promise.race([
        loadInspector(), new Promise(resolve => setTimeout(resolve, 1800))]);
      if (version !== selectionVersion) return;
      if (create && el.isConnected) {
        try {
          inspector ||= create({note, review:reviewEdits, queue:queue ? quickNote : null, close:() => { closeComposer(); toggle(true); }});
          note.value = draft();
          const text = el.localName === "p" && inspector.paragraphText
            ? inspector.paragraphText(el)
            : el.childNodes.length === 1 ? el.innerText?.trim() : "";
          inspector.inspect(el, redact(text));
          return;
        } catch { inspector?.clear(); }
      }
    }
    openComposer(selectedRect);
  }
  function composeRegion() {
    stopPicking();
    const under = underRegion();
    target = { selector: "(area)", text: under.text, elements: under.elements };
    quote.textContent = under.text || `The marked area, ${Math.round(region.w)} × ${Math.round(region.h)}`;
    openComposer(box.getBoundingClientRect());
  }
  function openComposer(r, fromInspector = false) {
    status.textContent = "";
    if (!fromInspector) note.value = draft();
    send.disabled = false;
    composer.hidden = false;
    if (!fromInspector || !composer.hasAttribute("data-prepared")) { composer.setAttribute("data-prepared", ""); prepareContext(); }
    const top = r ? Math.min(r.bottom + 8, innerHeight - composer.offsetHeight - 12) : innerHeight / 2 - composer.offsetHeight / 2;
    const left = r ? Math.min(Math.max(12, r.left), innerWidth - composer.offsetWidth - 12) : innerWidth / 2 - composer.offsetWidth / 2;
    Object.assign(composer.style, { top: `${Math.max(12, top)}px`, left: `${Math.max(12, left)}px` });
    keepInView();
    note.focus();
  }
  // The question and page details appear after the composer opens and can be
  // expanded, so keep its bottom edge (and the Send button) inside the window.
  function keepInView() {
    if (composer.hidden) return;
    const max = `${innerHeight - 24}px`;
    if (composer.style.maxHeight !== max) composer.style.maxHeight = max;
    const top = parseFloat(composer.style.top) || 12;
    const fit = Math.max(12, innerHeight - composer.offsetHeight - 12);
    if (top > fit) composer.style.top = `${fit}px`;
  }
  new ResizeObserver(keepInView).observe(composer);
  composer.addEventListener("toggle", keepInView, true); // <details> opening or closing
  addEventListener("resize", keepInView);
  function closeComposer() {
    selectionVersion++;
    inspector?.clear();
    composer.removeAttribute("data-prepared");
    edits = [];
    editList.replaceChildren();
    editList.hidden = editAgain.hidden = true;
    stopDictation(); ctxGen++; composer.hidden = true; box.hidden = true; region = null; }

  // Page details ------------------------------------------------------------
  // site-pet.js records console errors, uncaught errors, blocked content and
  // failed downloads into window.__sitePetLog from the moment it loads. When
  // the composer opens, the pet tells the feedback server how many of each it
  // has (counts only), the server says which ones it wants, and the reader
  // sees every item, redacted, with a checkbox, before anything is sent.
  const log = window.__sitePetLog || { console: [], errors: [], csp: [], failed: [] };
  const FALLBACK = { question: null, wants: [
    { type: "console", label: "Console errors and warnings", levels: ["error", "warn"], max: 50 },
    { type: "errors", label: "Uncaught errors", max: 20 },
    { type: "csp", label: "Blocked by the page's security policy", max: 20 },
    { type: "resources", label: "Failed or slow downloads", slow_ms: 2000, max: 20 },
    { type: "environment", label: "Browser, screen and graphics card" },
  ] };
  const LIMIT = 48000; // bytes of JSON for all page details together
  const own = (u) => u.includes("/static/site-pet/") || u.startsWith(cfg.endpoint) || (cfg.draft && u.startsWith(cfg.draft));
  const redact = (v) => String(v ?? "")
    .replace(/\b(https?:\/\/[^\s?#"'<>]+)[?#][^\s"'<>]*/g, "$1")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "<email>")
    .replace(/\b(?:gh[pousr]_|github_pat_|sk-|xox[abposr]-|AKIA)[\w-]{8,}/g, "<token>")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "<token>")
    .replace(/((?:token|key|secret|password|passwd|auth)\w*["']?\s*[:=]\s*["']?)[A-Za-z0-9+/_=-]{16,}/gi, "$1<token>");
  const cleanUrl = (u) => redact(String(u || "").replace(/[?#].*$/, ""));

  function resources(slowMs = 2000) {
    const failed = new Map();
    for (const f of log.failed) if (f.url && !own(f.url)) failed.set(f.url, { url: cleanUrl(f.url), kind: f.kind, status: f.status });
    const slow = [];
    for (const e of performance.getEntriesByType("resource")) {
      if (own(e.name)) continue;
      if (e.responseStatus >= 400) failed.set(e.name, { url: cleanUrl(e.name), kind: e.initiatorType, status: e.responseStatus });
      else if (e.duration >= slowMs) slow.push({ url: cleanUrl(e.name), kind: e.initiatorType, ms: Math.round(e.duration) });
    }
    return { failed: [...failed.values()], slow };
  }

  function offer() {
    const r = resources();
    const level = (l) => log.console.filter((c) => c.level === l).length;
    return { console: { error: level("error"), warn: level("warn") }, errors: log.errors.length, csp: log.csp.length,
      resources: { failed: r.failed.length, slow: r.slow.length }, environment: true, webgpu: !!navigator.gpu,
      state: typeof window.sitePetState === "function", area: !!region };
  }

  async function gpuInfo() {
    if (!navigator.gpu) return "unavailable";
    const adapter = await Promise.race([navigator.gpu.requestAdapter(), new Promise((r) => setTimeout(r, 1500))]);
    const i = adapter?.info;
    if (!i) return "unavailable";
    return { vendor: i.vendor || "", architecture: i.architecture || "", device: i.device || "", description: i.description || "" };
  }

  // One item of page details, or null when there is nothing to attach.
  async function gather(w) {
    const max = w.max || 20;
    if (w.type === "console") {
      const levels = w.levels || ["error", "warn"];
      const entries = log.console.filter((c) => levels.includes(c.level)).slice(-max).map((c) => ({ ...c, text: redact(c.text) }));
      return entries.length ? { type: "console", entries } : null;
    }
    if (w.type === "errors") {
      const entries = log.errors.slice(-max).map((e) => ({ ...e, message: redact(e.message), source: cleanUrl(e.source), stack: redact(e.stack) }));
      return entries.length ? { type: "errors", entries } : null;
    }
    if (w.type === "csp") {
      const entries = log.csp.slice(-max).map((e) => ({ ...e, blocked: cleanUrl(e.blocked), source: cleanUrl(e.source) }));
      return entries.length ? { type: "csp", entries } : null;
    }
    if (w.type === "resources") {
      const r = resources(w.slow_ms || 2000);
      return r.failed.length || r.slow.length ? { type: "resources", failed: r.failed.slice(-max), slow: r.slow.slice(-max) } : null;
    }
    if (w.type === "environment") {
      return { type: "environment", ua: navigator.userAgent, viewport: `${innerWidth}×${innerHeight}`, dpr: devicePixelRatio,
        language: navigator.language, color_scheme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
        webgpu: await gpuInfo().catch(() => "unavailable") };
    }
    if (w.type === "state" && typeof window.sitePetState === "function") {
      let json = redact(JSON.stringify(await window.sitePetState()) ?? "null");
      if (json.length > 2048) return { type: "state", data: { truncated: json.slice(0, 2000) } };
      try { return { type: "state", data: JSON.parse(json) }; } catch { return { type: "state", data: { text: json } }; }
    }
    return null;
  }

  // Keep everything under LIMIT by dropping the oldest entries of the largest list.
  function fit(items) {
    const size = () => JSON.stringify(items.map((i) => i.item)).length;
    while (size() > LIMIT) {
      let longest = null;
      for (const { item } of items) for (const k of ["entries", "failed", "slow"])
        if (Array.isArray(item[k]) && item[k].length && (!longest || item[k].length > longest.length)) longest = item[k];
      if (!longest) break;
      longest.shift();
    }
  }

  const count = (item) => (item.entries || []).length + (item.failed || []).length + (item.slow || []).length;
  let ctxGen = 0;
  let ctxItems = [];
  let question = null;
  function renderContext() {
    ctxList.replaceChildren(...ctxItems.map((c) => {
      const box = h("input", { type: "checkbox", checked: c.on, onchange: (e) => { c.on = e.target.checked; summarize(); } });
      const n = count(c.item);
      const { type, ...shown } = c.item;
      return h("li", {},
        h("label", {}, box, " ", c.want.label, n ? h("span", { class: "sp-ctx-n" }, ` ${n}`) : null),
        h("details", {}, h("summary", {}, "Show"), h("pre", {}, JSON.stringify(shown, null, 1))));
    }));
    summarize();
  }
  function summarize() {
    const on = ctxItems.filter((c) => c.on).length;
    ctxSummary.textContent = `Page details: ${on} of ${ctxItems.length}`;
  }

  async function prepareContext() {
    const gen = ++ctxGen;
    ctxItems = [];
    question = null;
    ctxBox.hidden = true;
    ask.hidden = true;
    answer.value = "";
    note.placeholder = "What should change?";
    let plan = FALLBACK;
    if (cfg.draft) {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 3000);
        const res = await fetch(cfg.draft, { method: "POST", headers: { "content-type": "application/json" }, signal: ctl.signal,
          body: JSON.stringify({ v: 1, site: cfg.site, url: cleanUrl(location.href), offer: offer() }) });
        clearTimeout(timer);
        if (res.ok) { const j = await res.json(); if (Array.isArray(j?.wants)) plan = j; }
      } catch {}
    }
    if (gen !== ctxGen) return;
    const items = [];
    for (const w of plan.wants) {
      try { const item = await gather(w); if (item) items.push({ want: w, item, on: true }); } catch {}
    }
    if (gen !== ctxGen) return;
    fit(items);
    ctxItems = items;
    if (plan.request?.label) note.placeholder = String(plan.request.label);
    if (plan.question?.id && plan.question?.text) {
      question = plan.question;
      askLabel.textContent = String(question.text);
      ask.hidden = false;
    }
    if (items.length) { renderContext(); ctxBox.hidden = false; }
    keepInView();
  }

  // Snapshot each selection before the next pick. Direct keyboard notes
  // don't authorize diagnostics. Review owns those checkboxes.
  function entry(changes, reviewed) {
    const text = note.value.trim() || (changes.length ? "Update " + changes.map(e => e.property).join(", ") : "");
    if (!text) return null;
    return {
      note: text, url: cleanUrl(location.href), selector: target.selector, quote: redact(target.text),
      viewport: innerWidth + "×" + innerHeight,
      ...(target.pick && { pick: target.pick }),
      ...(changes.length && { changes }),
      ...(reviewed && question && answer.value.trim() && { answer: { id: question.id, text: answer.value.trim() } }),
      context: reviewed ? ctxItems.filter(c => c.on).map(c => c.item) : [],
      ...(region && {
        region: { x: Math.round(region.x), y: Math.round(region.y), w: Math.round(region.w), h: Math.round(region.h) },
        scroll: { x: Math.round(scrollX), y: Math.round(scrollY) }, dpr: devicePixelRatio, elements: target.elements,
      }),
    };
  }
  function quickNote(changes, all) {
    const safe = changes.map(({property,before,after}) => ({property,before:redact(before),after:redact(after)}));
    return collect(entry(safe, composer.hasAttribute("data-prepared")), all);
  }
  function collect(item, all) {
    if (!item && !(all && queue.count)) return "Write a note first.";
    if (queue.busy) return "Sending…";
    if (trap.value) return "Could not send.";
    if (!queue.append(item, all)) return "Queue full. Shorten or remove a note.";
    return "";
  }
  function resetComposer() {
    stopPicking();
    draft("");
    closeComposer();
    note.value = answer.value = "";
    selectedRect = target = null;
    panel.hidden = true;
  }
  async function postNotes(rows, id) {
    const notes = rows.map(({note, ...rest}) => ({...rest, request: note}));
    const first = notes[0];
    const payload = rows.length === 1 ? { ...first, comment: first.request } :
      { notes, batchId:id, comment: first.request, url:first.url };
    const res = await fetch(cfg.endpoint, {
      method:"POST", headers:{"content-type":"application/json"},
      body: JSON.stringify({site:cfg.site,v:1,website:trap.value,...payload})
    });
    if (!res.ok) throw Object.assign(new Error("Send failed"), { status: res.status });
    const result = await res.json();
    if (!result.ok) throw new Error("Send failed");
    return result;
  }
  function receipt(result) {
    const text = result.queued ? "Queued for GitHub." : result.number ? "Issue #" + result.number : "Feedback sent.";
    setPanel(text, btn("Send more", startPicking, true));
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const r = anchor.getBoundingClientRect();
    panel.style.left = Math.max(8, Math.min(r.left, innerWidth - panel.offsetWidth - 8)) + "px";
    panel.style.top = Math.max(8, Math.min(r.bottom + 8, innerHeight - panel.offsetHeight - 8)) + "px";
  }
  async function submit(all = true) {
    if (send.disabled) return;
    stopDictation();
    const item = entry(edits,true);
    if (queue) {
      const error = collect(item,all);
      if (error) { status.textContent=error; note.focus(); }
      return;
    }
    // If the optional inspector script failed, the basic form still works.
    if (!item) { note.focus(); return; }
    send.disabled = true;
    try {
      const result=await postNotes([item]);
      resetComposer();
      receipt(result);
    } catch {
      send.disabled = false;
      status.textContent = "Send failed. Try again.";
    }
  }
  function setupQueue() {
    if (!window.createFeedbackQueue) return;
    queue=window.createFeedbackQueue({
      anchor:trigger,
      storageKey,
      maxBytes: me.dataset.endpoint ? 58000 : 220000,
      pause: stopPicking,
      next(added) {
        if (!added && (inspector?.active() || !composer.hidden)) return;
        resetComposer();
        startPicking();
      },
      finish() {
        if (inspector?.active()) { inspector.finish("send"); return true; }
        if (!composer.hidden) { submit(true); return true; }
        return false;
      },
      deliver(rows,id) {
        resetComposer();
        return postNotes(rows,id);
      },
      changed(n,busy) {
        send.firstChild.textContent = n ? "Send all" : "Send";
        send.disabled=busy;
        trigger.setAttribute("aria-expanded",String(!!n || !panel.hidden));
      },
      received:receipt,
    });
    enqueue.hidden=false;
  }
  try {
    if (storageKey && sessionStorage.getItem(storageKey)) loadInspector();
  } catch {}
})();
