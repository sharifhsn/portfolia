// Editing bar injected into every page by scripts/live-edit/server.py.
(() => {
  "use strict";

  const UI_ATTR = "data-live-edit-ui";
  const store = {
    get(key) { try { return sessionStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { sessionStorage.setItem(key, value); } catch { /* ignore */ } },
    del(key) { try { sessionStorage.removeItem(key); } catch { /* ignore */ } },
  };

  let editing = store.get("le-editing") === "1";
  let active = null; // { el, nodes: [[node, original]], text }
  let loadedVersion = null;
  let lastStatus = null;

  // ---- UI ---------------------------------------------------------------

  const bar = el("div", { class: "le-bar", [UI_ATTR]: "" });
  const toggle = el("button", { type: "button", class: "le-btn le-primary" });
  const status = el("span", { class: "le-status", role: "status" });
  const undo = el("button", { type: "button", class: "le-btn" }, "Undo");
  const publish = el("button", { type: "button", class: "le-btn" }, "Publish");
  bar.append(toggle, status, undo, publish);

  const note = el("div", { class: "le-note", [UI_ATTR]: "", hidden: "" });
  const panel = el("aside", { class: "le-panel", [UI_ATTR]: "", hidden: "", "aria-label": "Publish" });

  document.body.append(bar, note, panel);

  function el(tag, attrs = {}, text) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function isUi(node) {
    return node instanceof Element && node.closest(`[${UI_ATTR}]`);
  }

  function renderToggle() {
    toggle.textContent = editing ? "Done editing" : "Edit text";
    toggle.setAttribute("aria-pressed", String(editing));
    document.documentElement.classList.toggle("le-editing", editing);
  }

  function setStatus(text) {
    status.textContent = text;
  }

  function showNote(content, { sticky = false } = {}) {
    note.replaceChildren(...(Array.isArray(content) ? content : [document.createTextNode(content)]));
    note.hidden = false;
    clearTimeout(showNote.timer);
    if (!sticky) showNote.timer = setTimeout(() => { note.hidden = true; }, 4000);
  }

  toggle.addEventListener("click", () => {
    if (active) finish(true);
    editing = !editing;
    store.set("le-editing", editing ? "1" : "0");
    renderToggle();
    if (editing) showNote("Click any text to change it. Enter saves, Esc cancels.");
  });

  undo.addEventListener("click", async () => {
    const res = await post("/__edit/undo", {});
    showNote(res.undone ? `Undid "${res.undone.label}".` : "Nothing to undo.");
    poll();
  });

  publish.addEventListener("click", openPanel);

  // ---- Editing ----------------------------------------------------------

  function textNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const out = [];
    while (walker.nextNode()) out.push(walker.currentNode);
    return out;
  }

  function ownText(node) {
    return [...node.childNodes].some((c) => c.nodeType === 3 && c.data.trim());
  }

  function editableTarget(start) {
    let node = start instanceof Element ? start : start.parentElement;
    while (node && node !== document.body) {
      if (isUi(node)) return null;
      if (ownText(node)) {
        // Edit the whole inline run, e.g. a paragraph with a link inside it.
        const inline = getComputedStyle(node).display.startsWith("inline");
        const parent = node.parentElement;
        if (inline && parent && parent !== document.body && ownText(parent)) {
          node = parent;
          continue;
        }
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function begin(target, x, y) {
    active = {
      el: target,
      nodes: textNodes(target).map((n) => [n, n.data]),
      text: target.textContent,
    };
    target.setAttribute("contenteditable", "plaintext-only");
    target.classList.add("le-active");
    target.focus();
    const range = document.caretRangeFromPoint?.(x, y);
    if (range && target.contains(range.startContainer)) {
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }

  function collectChanges() {
    const { el: target, nodes, text } = active;
    if (target.textContent === text) return [];
    const intact = nodes.every(([n]) => target.contains(n));
    if (intact) {
      return nodes
        .filter(([n, original]) => n.data !== original)
        .map(([n, original]) => ({ old: original, new: n.data }));
    }
    return [{ old: text, new: target.textContent }];
  }

  function restore() {
    const { el: target, nodes, text } = active;
    if (nodes.every(([n]) => target.contains(n))) {
      for (const [n, original] of nodes) n.data = original;
    } else {
      target.textContent = text;
    }
  }

  async function finish(save) {
    if (!active) return;
    const current = active;
    const changes = save ? collectChanges() : [];
    if (!save) restore();
    active = null; // before the blur that removing contenteditable fires
    current.el.removeAttribute("contenteditable");
    current.el.classList.remove("le-active");
    if (!changes.length) return;
    setStatus("Saving…");
    let res;
    try {
      res = await post("/__edit/save", { changes });
    } catch {
      active = current; restore(); active = null;
      setStatus("");
      showNote("Couldn't reach the editor. Is server.py still running?", { sticky: true });
      return;
    }
    const failed = res.results.filter((r) => r.status === "not_found");
    const ambiguous = res.results.filter((r) => r.status === "ambiguous");
    const applied = res.results.filter((r) => r.status === "applied");
    if (failed.length) {
      active = current; restore(); active = null;
      showNote(`Not saved. ${failed[0].reason} Ask Claude to change this one.`, { sticky: true });
    } else if (ambiguous.length) {
      chooseCandidate(ambiguous[0], current);
    } else if (applied.length) {
      showNote(`Saved to ${applied.flatMap((r) => r.where).join(", ")}.`);
    }
    poll();
  }

  function chooseCandidate(result, current) {
    const items = [el("p", {}, `This text appears in ${result.candidates.length} places. Which one did you mean?`)];
    const list = el("div", { class: "le-choices" });
    const pick = async (choice) => {
      const res = await post("/__edit/choose", { old: result.old, new: result.new, choice });
      showNote(res.status === "applied" ? `Saved to ${res.where.join(", ")}.` : "Not saved.");
      poll();
    };
    for (const c of result.candidates) {
      const button = el("button", { type: "button", class: "le-choice" });
      button.append(el("strong", {}, `${c.file} line ${c.line}`), el("span", {}, c.snippet));
      button.addEventListener("click", () => pick({ file: c.file, start: c.start }));
      list.append(button);
    }
    const files = new Set(result.candidates.map((c) => c.file));
    if (files.size === 1) {
      const all = el("button", { type: "button", class: "le-btn" }, "Change all of them");
      all.addEventListener("click", () => pick({ file: [...files][0], all: true }));
      list.append(all);
    }
    const cancel = el("button", { type: "button", class: "le-btn" }, "Cancel");
    cancel.addEventListener("click", () => {
      active = current; restore(); active = null;
      note.hidden = true;
    });
    list.append(cancel);
    items.push(list);
    showNote(items, { sticky: true });
  }

  document.addEventListener("click", (event) => {
    if (!editing || isUi(event.target)) return;
    if (active && active.el.contains(event.target)) {
      event.preventDefault(); // keep links from navigating while editing them
      return;
    }
    const target = editableTarget(event.target);
    event.preventDefault();
    event.stopPropagation();
    if (active) finish(true);
    if (target) begin(target, event.clientX, event.clientY);
  }, true);

  document.addEventListener("keydown", (event) => {
    if (!active) return;
    if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    } else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      finish(true);
    }
  }, true);

  document.addEventListener("focusout", (event) => {
    if (active && event.target === active.el && !isUi(event.relatedTarget)) finish(true);
  });

  document.addEventListener("mouseover", (event) => {
    if (!editing || active) return;
    document.querySelector(".le-hover")?.classList.remove("le-hover");
    const target = editableTarget(event.target);
    target?.classList.add("le-hover");
  });

  // ---- Publish panel ----------------------------------------------------

  async function openPanel() {
    panel.hidden = false;
    panel.replaceChildren(el("p", {}, "Loading changes…"));
    const data = await (await fetch("/__edit/pending")).json();
    renderPanel(data);
  }

  function renderPanel(data) {
    const close = el("button", { type: "button", class: "le-btn le-close" }, "Close");
    close.addEventListener("click", () => { panel.hidden = true; });
    const head = el("div", { class: "le-panel-head" });
    head.append(el("h2", {}, "Publish to sharifhsn.dev"), close);
    const parts = [head];

    if (!data.files.length && !data.commits.length) {
      parts.push(el("p", {}, "No changes yet."));
    }
    if (data.files.length) {
      parts.push(el("h3", {}, "Your edits"));
      parts.push(el("pre", { class: "le-diff" }, data.diff));
    }
    if (data.commits.length) {
      parts.push(el("h3", {}, "Also going out (made earlier, not yet live)"));
      const ul = el("ul");
      for (const line of data.commits) ul.append(el("li", {}, line));
      parts.push(ul);
    }
    if (data.files.length || data.commits.length) {
      const label = el("label", { for: "le-message" }, "Describe the change");
      const input = el("input", { id: "le-message", type: "text", maxlength: "200", value: "Copy edits" });
      const go = el("button", { type: "button", class: "le-btn le-primary" }, "Publish");
      go.addEventListener("click", async () => {
        go.disabled = true;
        const res = await post("/__edit/publish", { message: input.value });
        if (res.error) showNote(res.error);
        poll();
      });
      const row = el("div", { class: "le-row" });
      row.append(input, go);
      parts.push(label, row);
    }
    const log = el("div", { class: "le-log", "data-le-log": "" });
    parts.push(log);
    panel.replaceChildren(...parts);
    renderPublish(data.publish);
  }

  function renderPublish(p) {
    const log = panel.querySelector("[data-le-log]");
    if (!log || !p || p.state === "idle") return;
    const lines = p.log.map((line) => el("p", {}, line));
    if (p.run_url) {
      const a = el("a", { href: p.run_url, target: "_blank", rel: "noopener" }, "Deploy log on GitHub");
      lines.push(el("p", {}, "")); lines.at(-1).append(a);
    }
    log.replaceChildren(...lines);
  }

  // ---- Status -----------------------------------------------------------

  async function post(url, body) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.json();
  }

  async function poll() {
    let s;
    try {
      s = await (await fetch("/__edit/status", { cache: "no-store" })).json();
    } catch {
      setStatus("Editor offline");
      return;
    }
    lastStatus = s;
    if (loadedVersion === null) loadedVersion = s.version;
    publish.textContent = s.changed ? `Publish (${s.changed})` : "Publish";
    undo.disabled = !s.undo;
    if (s.state === "building") setStatus("Updating the page…");
    else if (s.state === "error") {
      setStatus("Build failed");
      if (s.error === poll.shownError) return;
      poll.shownError = s.error;
      const pre = el("pre", { class: "le-diff" }, s.error);
      showNote([el("p", {}, "The site didn't build after that edit. Undo it, or ask Claude."), pre], { sticky: true });
    } else if (s.publish.state === "pushing" || s.publish.state === "deploying") setStatus("Publishing…");
    else if (s.publish.state === "done") setStatus("Published");
    else if (s.publish.state === "failed") setStatus("Publish failed");
    else setStatus("");
    if (!panel.hidden) renderPublish(s.publish);
    if (s.state === "ready" && s.version !== loadedVersion && !active) {
      store.set("le-scroll", String(scrollY));
      location.reload();
    }
  }

  const savedScroll = store.get("le-scroll");
  if (savedScroll !== null) {
    store.del("le-scroll");
    addEventListener("load", () => scrollTo(0, Number(savedScroll)));
  }

  renderToggle();
  poll();
  setInterval(() => {
    const busy = lastStatus && (lastStatus.state === "building" || ["pushing", "deploying"].includes(lastStatus.publish.state));
    if (busy || document.visibilityState === "visible") poll();
  }, 1000);
})();
