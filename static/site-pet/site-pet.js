// Shared wordmark and feedback pet for sharifhsn.dev and its subdomains.
//
//   <span data-site-mark></span>
//   <script src="https://sharifhsn.dev/static/site-pet/site-pet.js"
//           data-site="wedeo" data-name="Wedeo" data-pet="owl" defer></script>
//
// The wordmark reads "Wedeo.sharifhsn.dev": the name links to the site's
// home, "sharifhsn.dev" links to the main site, and the dot opens the pet.
// The pet offers feedback: the reader picks any element on the page, writes
// a note, and the note is filed as a GitHub issue by the feedback Worker.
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

  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("site-pet.css?v=20261208-1", base).href;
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

  // Element picker ---------------------------------------------------------
  const outline = h("div", { class: "sp-outline", hidden: true });
  const banner = h("div", { class: "sp-banner", hidden: true },
    h("span", {}, "Click the part of the page you want to comment on."),
    btn("Whole page", () => compose(null)), btn("Cancel", () => { stopPicking(); greet(); }));
  document.body.append(outline, banner);
  let picking = false;
  let hovered = null;

  const ours = (el) => el && (panel.contains(el) || banner.contains(el) || composer.contains(el) || anchor.contains(el));

  function onMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || ours(el) || el === outline) return;
    hovered = el;
    const r = el.getBoundingClientRect();
    outline.hidden = false;
    Object.assign(outline.style, { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
  }
  function onClick(e) {
    if (ours(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    compose(hovered || e.target);
  }
  function onKey(e) { if (e.key === "Escape") { stopPicking(); closeComposer(); greet(); } }

  function startPicking() {
    picking = true;
    panel.hidden = true;
    banner.hidden = false;
    document.documentElement.classList.add("sp-picking");
    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
  }
  function stopPicking() {
    if (!picking) return;
    picking = false;
    banner.hidden = true;
    outline.hidden = true;
    document.documentElement.classList.remove("sp-picking");
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("click", onClick, true);
  }

  // Composer ---------------------------------------------------------------
  const quote = h("blockquote", { class: "sp-quote" });
  const note = h("textarea", { class: "sp-note", rows: 4, maxlength: 2000, placeholder: "What should change?", "aria-label": "Your feedback" });
  const trap = h("input", { class: "sp-trap", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
  const status = h("p", { class: "sp-status", "aria-live": "polite" });
  const send = btn("Send", submit, true);
  const composer = h("form", { class: "sp-composer", hidden: true, onsubmit: (e) => { e.preventDefault(); submit(); } },
    quote, note, trap, status, h("div", { class: "sp-actions" }, btn("Cancel", () => { closeComposer(); greet(); toggle(true); }), send));
  document.body.append(composer);
  let target = null;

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
    target = describe(el);
    quote.textContent = target.text || (el ? `<${el.localName}>` : "The whole page");
    status.textContent = "";
    note.value = "";
    send.disabled = false;
    composer.hidden = false;
    const r = el ? el.getBoundingClientRect() : null;
    const top = r ? Math.min(r.bottom + 8, innerHeight - composer.offsetHeight - 12) : innerHeight / 2 - composer.offsetHeight / 2;
    const left = r ? Math.min(Math.max(12, r.left), innerWidth - composer.offsetWidth - 12) : innerWidth / 2 - composer.offsetWidth / 2;
    Object.assign(composer.style, { top: `${Math.max(12, top)}px`, left: `${Math.max(12, left)}px` });
    note.focus();
  }
  function closeComposer() { composer.hidden = true; }

  async function submit() {
    const comment = note.value.trim();
    if (!comment) { status.textContent = "Write a note first."; note.focus(); return; }
    send.disabled = true;
    status.textContent = "Sending…";
    try {
      const res = await fetch(cfg.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          site: cfg.site, url: location.href, selector: target.selector, quote: target.text, comment,
          viewport: `${innerWidth}×${innerHeight}`, website: trap.value,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      closeComposer();
      setPanel("Thanks. Sharif will see it.", btn("Send more", startPicking, true));
      panel.hidden = false;
    } catch {
      send.disabled = false;
      status.textContent = "That didn't send. Try again in a minute.";
    }
  }
})();
