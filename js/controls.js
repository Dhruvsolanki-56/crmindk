/* Controls drawn by the app instead of the browser: dropdown lists and a date picker. Every <select> and date box on screen is
   upgraded as it appears, so forms keep working as before. Also fits pop-ups to the phone frame in the site app. */

const CHEV = `<svg class="dd-c" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>`;
const TICK = `<svg class="dd-k" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>`;
const CAL_IC = `<svg class="dd-c" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="10" rx="2"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3"/></svg>`;
const selValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value"), inValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
const fireChange = el => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = v => v ? new Date(v + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

/* ---------- one open list or calendar at a time ---------- */
let pop = null;
function closePop(refocus) {
  if (!pop) return; const { el, anchor } = pop; pop = null; el.remove(); $(".pop-back")?.remove();
  anchor?.setAttribute?.("aria-expanded", "false"); if (refocus && anchor?.isConnected) anchor.focus();
}
function mount(el, anchor, title) {
  closePop(); pop = { el, anchor }; anchor.setAttribute?.("aria-expanded", "true");
  if (innerWidth <= 600) {
    const back = document.createElement("div"); back.className = "pop-back"; back.onclick = () => closePop(); document.body.append(back, el); el.classList.add("sheet");
    if (title) el.insertAdjacentHTML("afterbegin", `<header class="pop-t">${esc(title)}</header>`); return;
  }
  document.body.append(el);
  const r = anchor.getBoundingClientRect(); el.style.minWidth = Math.max(r.width, el.classList.contains("cal-p") ? 290 : 0) + "px";
  const h = el.offsetHeight, w = el.offsetWidth; let top = r.bottom + 6;
  if (top + h > innerHeight - 8) top = r.top - 6 - h > 8 ? r.top - 6 - h : Math.max(8, innerHeight - 8 - h);
  el.style.top = top + "px"; el.style.left = Math.min(Math.max(8, r.left), Math.max(8, innerWidth - w - 8)) + "px";
}

/* a list of [value, label] choices */
function openList(anchor, options, value, onPick, title) {
  if (pop?.anchor === anchor) return closePop(true);
  const el = document.createElement("div"); el.className = "dd-menu"; el.setAttribute("role", "listbox");
  el.innerHTML = options.map(([v, l], i) => `<button type="button" class="dd-o${String(v) === String(value) ? " on" : ""}" role="option" aria-selected="${String(v) === String(value)}" data-i="${i}">${esc(l)}${TICK}</button>`).join("");
  mount(el, anchor, title);
  el.addEventListener("click", e => { const b = e.target.closest(".dd-o"); if (!b) return; const v = options[+b.dataset.i][0]; closePop(true); onPick(v); });
  const on = $(".on", el) || $(".dd-o", el); on?.scrollIntoView({ block: "nearest" }); on?.focus({ preventScroll: true });
}

/* a month calendar. opts: min, max (ISO dates), clear (allow an empty date) */
function openCal(anchor, value, { min = "", max = "", clear = false } = {}, onPick, title) {
  if (pop?.anchor === anchor) return closePop(true);
  let view = (value || (min > today() ? min : today())).slice(0, 7) + "-01";
  const el = document.createElement("div"); el.className = "cal-p";
  const paint = () => {
    const first = new Date(view + "T00:00"), y = first.getFullYear(), m = first.getMonth(), lead = (first.getDay() + 6) % 7, cells = [];
    for (let i = 0; i < 42; i++) { const d = new Date(y, m, 1 - lead + i), iso0 = iso(d), off = d.getMonth() !== m, no = (min && iso0 < min) || (max && iso0 > max);
      cells.push(`<button type="button" class="cp-d${off ? " off" : ""}${iso0 === value ? " on" : ""}${iso0 === today() ? " now" : ""}" data-d="${iso0}" ${no ? "disabled" : ""} aria-label="${longDate(iso0)}">${d.getDate()}</button>`); }
    el.innerHTML = `<div class="cp-h"><button type="button" class="cp-n" data-m="-12" aria-label="Previous year">«</button><button type="button" class="cp-n" data-m="-1" aria-label="Previous month">‹</button><b>${MONTHS_LONG[m]} ${y}</b><button type="button" class="cp-n" data-m="1" aria-label="Next month">›</button><button type="button" class="cp-n" data-m="12" aria-label="Next year">»</button></div>
      <div class="cp-w">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(x => `<span>${x}</span>`).join("")}</div><div class="cp-g">${cells.join("")}</div>
      <footer><button type="button" class="cp-f" data-d="${today()}" ${(min && today() < min) || (max && today() > max) ? "disabled" : ""}>Today</button>${clear ? `<button type="button" class="cp-f" data-d="">Clear</button>` : ""}</footer>`;
  };
  paint(); mount(el, anchor, title);
  el.addEventListener("click", e => {
    const n = e.target.closest("[data-m]"), d = e.target.closest("[data-d]");
    if (n) { const t = new Date(view + "T00:00"); t.setMonth(t.getMonth() + +n.dataset.m); view = iso(t).slice(0, 7) + "-01"; paint(); $(`[data-m="${n.dataset.m}"]`, el)?.focus(); }
    else if (d && !d.disabled) { closePop(true); onPick(d.dataset.d); }
  });
  ($(".on", el) || $(".now", el) || $(".cp-d:not(.off):not([disabled])", el))?.focus({ preventScroll: true });
}

/* ---------- upgrade the browser's own controls ---------- */
function enhanceSelect(sel) {
  if (sel.dataset.dd || sel.multiple || sel.closest("[data-native]")) return; sel.dataset.dd = "1";
  const b = document.createElement("button"); b.type = "button"; b.className = "dd " + sel.className.replace(/\bil-in\b/, "").trim(); b.setAttribute("aria-haspopup", "listbox"); b.setAttribute("aria-expanded", "false");
  const lab = (sel.getAttribute("aria-label") || (sel.id && $(`label[for="${sel.id}"]`)?.textContent) || "").replace(/\s*\*$/, "");
  if (lab) b.setAttribute("aria-label", lab);
  const paint = () => { const o = sel.options[sel.selectedIndex]; b.innerHTML = `<span>${esc(o?.textContent ?? "")}</span>${CHEV}`; b.disabled = sel.disabled; };
  sel.classList.add("dd-native"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true"); sel.after(b);
  Object.defineProperty(sel, "value", { get() { return selValue.get.call(this); }, set(v) { selValue.set.call(this, v); paint(); }, configurable: true });
  sel.addEventListener("change", paint); sel.addEventListener("focus", () => b.focus());
  new MutationObserver(paint).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "selected"] });
  b.onclick = () => openList(b, [...sel.options].map(o => [o.value, o.textContent]), sel.value, v => { sel.value = v; fireChange(sel); }, lab);
  paint();
}
function enhanceDate(inp) {
  if (inp.dataset.dd || inp.closest("[data-native]")) return; inp.dataset.dd = "1";
  const b = document.createElement("button"); b.type = "button"; b.className = "dd dd-date"; b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-expanded", "false");
  const lab = (inp.getAttribute("aria-label") || (inp.id && $(`label[for="${inp.id}"]`)?.textContent) || "Choose a date").replace(/\s*\*$/, ""); b.setAttribute("aria-label", lab);
  const paint = () => { b.innerHTML = `<span class="${inp.value ? "" : "ph"}">${inp.value ? longDate(inp.value) : "Choose a date"}</span>${CAL_IC}`; b.disabled = inp.disabled; };
  inp.classList.add("dd-native"); inp.tabIndex = -1; inp.setAttribute("aria-hidden", "true"); inp.after(b);
  Object.defineProperty(inp, "value", { get() { return inValue.get.call(this); }, set(v) { inValue.set.call(this, v); paint(); }, configurable: true });
  inp.addEventListener("change", paint); inp.addEventListener("focus", () => b.focus());
  b.onclick = () => openCal(b, inp.value, { min: inp.min, max: inp.max, clear: !inp.getAttribute("aria-required") && !inp.required }, v => { inp.value = v; fireChange(inp); }, lab);
  paint();
}
/* whatever is selected (tab, menu item, chip, list row) is scrolled into view inside its own scroller, once per render */
const SELECTED = ".seg>.on, .nav-item.active, .dk-chips .on, .dk-r.on, .site-pick .on, .an-c .on, .roles .on, .tabbar .on, .pw .on";
function revealIn(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const cs = getComputedStyle(p), pr = p.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1 && (r.left < pr.left + 6 || r.right > pr.right - 6)) p.scrollLeft += (r.left + r.width / 2) - (pr.left + pr.width / 2);
    if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1 && !p.matches(".view") && (r.top < pr.top + 6 || r.bottom > pr.bottom - 6)) p.scrollTop += (r.top + r.height / 2) - (pr.top + pr.height / 2);
  }
}
const revealSelected = () => $$(SELECTED).forEach(el => { if (el.dataset.rv) return; el.dataset.rv = "1"; revealIn(el); });
let scanning = false;
const scanControls = () => {
  scanning = false;
  $$("select:not([data-dd])").forEach(enhanceSelect); $$("input[type=date]:not([data-dd])").forEach(enhanceDate);
  if (pop && !pop.anchor.isConnected) closePop();
  revealSelected();
};
new MutationObserver(() => { if (!scanning) { scanning = true; queueMicrotask(scanControls); } }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- closing and keyboard ---------- */
document.addEventListener("pointerdown", e => { if (pop && !pop.el.contains(e.target) && !pop.anchor.contains(e.target)) closePop(); }, true);
addEventListener("scroll", e => { if (pop && !pop.el.contains(e.target) && !pop.el.classList.contains("sheet")) closePop(); }, true);
addEventListener("resize", () => { closePop(); fitOverlays(); });
addEventListener("keydown", e => {
  if (!pop) return;
  const items = $$(".dd-o, .cp-d:not([disabled])", pop.el), at = items.indexOf(document.activeElement), isCal = pop.el.classList.contains("cal-p");
  if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); return closePop(true); }
  if (e.key === "Tab") return closePop();
  const step = { ArrowDown: isCal ? 7 : 1, ArrowUp: isCal ? -7 : -1, ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step && items.length) { e.preventDefault(); items[Math.max(0, Math.min(items.length - 1, (at < 0 ? 0 : at + step)))].focus(); }
  else if (e.key === "Home" && items.length) { e.preventDefault(); items[0].focus(); } else if (e.key === "End" && items.length) { e.preventDefault(); items.at(-1).focus(); }
  else if (!isCal && e.key.length === 1 && /\S/.test(e.key)) { const hit = items.slice(at + 1).concat(items.slice(0, at + 1)).find(i => i.textContent.trim().toLowerCase().startsWith(e.key.toLowerCase())); hit?.focus(); }
}, true);

/* ---------- pop-ups stay inside the phone frame in the site app ---------- */
function fitOverlays() {
  const root = document.documentElement.style, p = $(".phone"), keys = ["--ph-x", "--ph-y", "--ph-w", "--ph-h", "--ph-r"];
  if (!p || innerWidth <= 860) return keys.forEach(k => root.removeProperty(k));
  const b = p.getBoundingClientRect(), cs = getComputedStyle(p), bw = parseFloat(cs.borderLeftWidth) || 0;
  root.setProperty("--ph-x", b.left + bw + "px"); root.setProperty("--ph-y", b.top + bw + "px"); root.setProperty("--ph-w", b.width - bw * 2 + "px"); root.setProperty("--ph-h", b.height - bw * 2 + "px"); root.setProperty("--ph-r", Math.max(0, (parseFloat(cs.borderTopLeftRadius) || 0) - bw) + "px");
}

/* ---------- a slim scrollbar drawn by the app, in place of the browser's ---------- */
const SB = { v: null, h: null, el: null, timer: 0, drag: null };
const sbMake = k => { const d = document.createElement("div"); d.className = "sb " + k; d.setAttribute("aria-hidden", "true"); document.body.append(d); return d; };
/* tab and chip bars scroll by themselves to the chosen item, so they never get a bar */
const SB_SKIP = ".seg, .dk-chips, .an-c, .site-pick, .chips-r, .mkey, .tabbar, .cp-top nav, .dd-menu.sheet";
const sbScroller = (from, axis) => {
  for (let e = from; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
    if (e.matches?.(SB_SKIP)) continue;
    const cs = getComputedStyle(e), o = axis === "v" ? cs.overflowY : cs.overflowX;
    if (/(auto|scroll)/.test(o) && (axis === "v" ? e.scrollHeight > e.clientHeight + 6 : e.scrollWidth > e.clientWidth + 6)) return e;
  }
  const d = document.scrollingElement; return d && (axis === "v" ? d.scrollHeight > innerHeight + 1 : d.scrollWidth > innerWidth + 1) && !$("#app .window, #app .stage") ? d : null;
};
/* a light thumb only where the surface behind it is dark */
const sbOnDark = el => { for (let e = el; e; e = e.parentElement) { const m = getComputedStyle(e).backgroundColor.match(/rgba?\(([^)]+)\)/); if (m) { const [r, g, b, a = 1] = m[1].split(",").map(Number); if (a > .5) return (0.299 * r + 0.587 * g + 0.114 * b) < 110; } } return false; };
const sbRect = e => e === document.scrollingElement ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight } : e.getBoundingClientRect();
function sbPaint() {
  const { v, h } = SB;
  for (const [axis, bar] of [["v", SB.v], ["h", SB.h]]) {
    const e = SB.el?.[axis]; if (!e || !e.isConnected) { bar?.classList.remove("on"); continue; }
    const r = sbRect(e), vis = axis === "v" ? r.height : r.width, all = axis === "v" ? e.scrollHeight : e.scrollWidth, pos = axis === "v" ? e.scrollTop : e.scrollLeft, room = vis - 12;
    if (all <= vis + 1 || room < 30) { bar.classList.remove("on"); continue; }
    const len = Math.max(36, Math.round(room * vis / all)), at = Math.round(6 + (room - len) * (pos / (all - vis)));
    if (axis === "v") Object.assign(bar.style, { height: len + "px", left: Math.min(innerWidth - 7, r.right - 8) + "px", top: Math.max(0, r.top) + at + "px", width: "" });
    else Object.assign(bar.style, { width: len + "px", top: Math.min(innerHeight - 7, r.bottom - 8) + "px", left: Math.max(0, r.left) + at + "px", height: "" });
    bar.classList.add("on"); bar.classList.toggle("dark", sbOnDark(e));
  }
  void v; void h;
}
function sbShow(from, keep) {
  SB.v ||= sbMake("v"); SB.h ||= sbMake("h");
  SB.el = { v: sbScroller(from, "v"), h: sbScroller(from, "h") }; sbPaint();
  clearTimeout(SB.timer); if (!keep) SB.timer = setTimeout(() => { if (!SB.drag) [SB.v, SB.h].forEach(b => b.classList.remove("on")); }, 1100);
}
/* the bar appears only while scrolling, or when the mouse goes to the scroller's edge to reach it */
document.addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || SB.drag || e.target.nodeType !== 1 || e.target.classList?.contains("sb")) return;
  const t = e.target, a = sbScroller(t, "v"), c = sbScroller(t, "h"); let hot = false;
  if (a) { const r = sbRect(a); hot = e.clientX > r.right - 16 && e.clientX <= r.right; }
  if (!hot && c) { const r = sbRect(c); hot = e.clientY > r.bottom - 16 && e.clientY <= r.bottom; }
  if (hot) sbShow(t);
}, { passive: true });
/* only scrolling the person actually did shows the bar, not the page restoring its position or the app scrolling to a selection */
let lastInput = 0; const touchInput = () => { lastInput = performance.now(); };
["wheel", "touchmove"].forEach(t => addEventListener(t, touchInput, { capture: true, passive: true }));
addEventListener("keydown", e => { if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) touchInput(); }, { capture: true, passive: true });
addEventListener("scroll", e => { if (SB.drag || performance.now() - lastInput > 600) return; const t = e.target === document ? document.scrollingElement : e.target; if (t?.nodeType === 1) sbShow(t); }, { capture: true, passive: true });
const sbDown = e => {
  const axis = e.currentTarget.classList.contains("v") ? "v" : "h", el = SB.el?.[axis]; if (!el) return; e.preventDefault(); e.stopPropagation();
  const r = sbRect(el), vis = axis === "v" ? r.height : r.width, all = axis === "v" ? el.scrollHeight : el.scrollWidth, bar = e.currentTarget, thumb = axis === "v" ? bar.offsetHeight : bar.offsetWidth, ratio = (all - vis) / Math.max(1, vis - 12 - thumb);
  SB.drag = { axis, el, start: axis === "v" ? e.clientY : e.clientX, from: axis === "v" ? el.scrollTop : el.scrollLeft, ratio }; bar.classList.add("drag"); bar.setPointerCapture(e.pointerId);
};
const sbMove = e => { const d = SB.drag; if (!d) return; const delta = ((d.axis === "v" ? e.clientY : e.clientX) - d.start) * d.ratio; d.axis === "v" ? d.el.scrollTop = d.from + delta : d.el.scrollLeft = d.from + delta; sbPaint(); };
const sbUp = e => { if (!SB.drag) return; SB.drag = null; e.currentTarget.classList.remove("drag"); clearTimeout(SB.timer); SB.timer = setTimeout(() => [SB.v, SB.h].forEach(b => b.classList.remove("on")), 1100); };
queueMicrotask(() => { SB.v ||= sbMake("v"); SB.h ||= sbMake("h"); [SB.v, SB.h].forEach(b => { b.addEventListener("pointerdown", sbDown); b.addEventListener("pointermove", sbMove); b.addEventListener("pointerup", sbUp); b.addEventListener("pointercancel", sbUp); b.addEventListener("pointerenter", () => clearTimeout(SB.timer)); b.addEventListener("pointerleave", () => { if (!SB.drag) { clearTimeout(SB.timer); SB.timer = setTimeout(() => [SB.v, SB.h].forEach(x => x.classList.remove("on")), 700); } }); }); });
addEventListener("resize", () => SB.el && sbPaint());
