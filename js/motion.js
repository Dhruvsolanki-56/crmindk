/* Movement that explains what happened. Loaded last.
   A new screen: charts draw themselves and figures count up as they come into view.
   A change on the same screen: only what changed moves, from its old value or place to the new one.
   Everything is switched off when the device asks for less motion. */
(() => {
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden || !Element.prototype.animate;
const OUT = "cubic-bezier(.2,.75,.2,1)";
const move = (el, frames, ms, delay = 0, pseudo) => el.animate(frames, { duration: ms, delay, easing: OUT, fill: "backwards", ...(pseudo ? { pseudoElement: pseudo } : {}) });

/* things below the fold wait until they are scrolled to */
const waiting = new WeakMap();
const seen = "IntersectionObserver" in window ? new IntersectionObserver(list => list.forEach(e => {
  if (!e.isIntersecting) return;
  seen.unobserve(e.target); const go = waiting.get(e.target); waiting.delete(e.target); go?.();
}), { rootMargin: "0px 0px -6% 0px" }) : null;
const whenSeen = (el, anims, then) => {
  if (!seen) return then?.();
  anims.forEach(a => a.pause());
  waiting.set(el, () => { anims.forEach(a => a.play()); then?.(); });
  seen.observe(el);
};

/* ---------- figures ---------- */
const FIGURE = /^([₹+−-]*)(\d[\d,]*(?:\.\d+)?)( ?(?:Cr|L|k|%|h|days?|hours?|m³|kg|nos))?$/i;
const numNode = el => { for (const n of el.childNodes) if (n.nodeType === 3 && n.data.trim()) return n; };
const figText = el => el._to ?? numNode(el)?.data.trim() ?? "";
const amount = t => { const m = t.match(FIGURE); return m && { pre: m[1], v: parseFloat(m[2].replace(/,/g, "")), dec: (m[2].split(".")[1] || "").length, comma: m[2].includes(","), post: m[3] || "" }; };
function count(el, from, ms = 850) {
  const node = numNode(el), text = node?.data, to = amount(figText(el)); if (!to || from === to.v) return;
  el._to = figText(el);
  const t0 = performance.now(), end = () => { node.data = text; delete el._to; };
  const step = t => {
    if (!("_to" in el)) return;
    const k = Math.min(1, Math.max(0, (t - t0) / ms)); if (k === 1) return end();
    const v = from + (to.v - from) * (1 - Math.pow(1 - k, 4));
    node.data = to.pre + (to.comma ? Math.round(v).toLocaleString("en-IN") : v.toFixed(to.dec)) + to.post; requestAnimationFrame(step);
  };
  step(t0); setTimeout(() => { if ("_to" in el) end(); }, ms + 150);
}
const FIGS = "[data-count], .ax-tabs strong, .ax-rib-t b, .ax-tree strong, .ax-dr b, .ax-list b, .pj header > strong, .figs b, .figs strong, .flow-b b, .cu-r strong, .lead strong, .qd-t strong";

/* ---------- charts ---------- */
const BARS = "[style*='width:'], [style*='height:'], [style*='flex:']";
const PLACED = ".ax-dot, .ax-pt, .ax-cols i, .ax-db a i, .ax-db u, .ax-stem";
const isBar = el => /^(I|U)$/.test(el.tagName) && !el.closest(".ax-tree, .ax-rib-g") && !el.matches(PLACED);
const grows = el => /(^|;)\s*height:/.test(el.getAttribute("style")) && !/(^|;)\s*width:/.test(el.getAttribute("style")) ? "up" : "across";
const wipe = [{ clipPath: "inset(-20% 100% -20% -2%)" }, { clipPath: "inset(-20% -2% -20% -2%)" }];
const POP = [{ transform: "scale(0)" }, { transform: "scale(1.25)", offset: .7 }, { transform: "none" }];
const nth = el => [...el.parentNode.children].indexOf(el);
const spread = (i, n, all = 700) => i * Math.min(60, all / Math.max(1, n));

/* draw the charts inside root; skip(el) leaves out what was already there */
function draw(root, skip = () => false) {
  const groups = new Map();
  $$(BARS, root).filter(el => isBar(el) && !skip(el)).forEach(el => {
    const box = el.closest(".card, .stat, .ax-dr, .ax-c, .dr-body") || root;
    (groups.get(box) || groups.set(box, []).get(box)).push(el);
  });
  groups.forEach((els, box) => whenSeen(els[0], els.map((el, i) => {
    if (el.children.length) { const k = grows(el) === "up" ? "height" : "width"; return move(el, [{ [k]: 0 }, { [k]: el.style[k] }], 750, spread(i, els.length, 420)); } // a scaled bar would squash its label
    el.style.transformOrigin = grows(el) === "up" ? "bottom" : "left";
    return move(el, [{ transform: grows(el) === "up" ? "scaleY(0)" : "scaleX(0)" }, { transform: "none" }], 750, spread(i, els.length, 420));
  })));

  /* line charts are drawn left to right, and each point lands as the line reaches it */
  $$(".ax-plot", root).filter(p => !skip(p)).forEach(plot => {
    const line = $("svg", plot), dots = $$(".ax-pt, .ax-dot, .ax-cols i", plot), stems = $$(".ax-stem", plot), flag = $(".ax-cols b", plot), norm = $(".ax-norm", plot), at = i => i / Math.max(1, dots.length) * 950;
    whenSeen(plot, [
      ...(line ? [move(line, wipe, 1150)] : []), ...(norm ? [move(norm, wipe, 700)] : []),
      ...dots.map((d, i) => move(d, POP, 380, 120 + at(i))),
      ...stems.map((s, i) => { s.style.transformOrigin = "bottom"; return move(s, [{ transform: "scaleY(0)" }, { transform: "none" }], 420, at(i)); }),
      ...(flag ? [move(flag, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], 350, 950)] : []),
    ]);
  });
  $$(".ax-rib-g svg, .tr-g svg", root).filter(s => !skip(s)).forEach(s => whenSeen(s.parentNode, [move(s, wipe, s.closest(".tr-g") ? 900 : 1200), ...$$("button", s.parentNode).map((b, i, all) => move(b, [{ opacity: 0 }, { opacity: 1 }], 250, i / all.length * 850))]));
  /* projects: both markers leave the start line and stop at their values */
  $$(".ax-db", root).filter(d => !skip(d)).forEach(db => whenSeen(db, $$("a", db).flatMap((a, i) => [
    ...$$("i", a).map(m => move(m, [{ left: "0%" }, { left: m.style.left }], 900, i * 90)),
    ...$$("u", a).map(u => move(u, [{ left: "0%", width: "0%" }, { left: u.style.left, width: u.style.width }], 900, i * 90)),
  ])));
  $$(".ax-tree", root).filter(t => !skip(t)).forEach(t => whenSeen(t, $$("button", t).map((b, i) => move(b, [{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "none" }], 420, i * 45))));
  /* shift map and heat map fill in square by square */
  $$(".sg, .hm, .shifts, .segs", root).filter(g => !skip(g)).forEach(g => { const c = $$("button, i", g); whenSeen(g, c.map((b, i) => move(b, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "none" }], 260, spread(i, c.length, 600)))); });
  /* project stages and plant equipment arrive in working order */
  $$(".pipe", root).filter(p => !skip(p)).forEach(p => whenSeen(p, $$("u", p).map((u, i) => { const down = innerWidth <= 860; return move(u, [{ clipPath: down ? "inset(0 0 100% 0)" : "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], 260, i * 90); })));
  $$(".pline, .si-t", root).filter(p => !skip(p)).forEach(p => whenSeen(p, $$(".unit, .un", p).filter(u => !u.parentNode.closest(".unit")).map((u, i) => move(u, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], 420, i * 80))));
  $$(FIGS, root).filter(f => !skip(f)).forEach(f => { if (!amount(figText(f))) return; if (seen) whenSeen(f, [], () => count(f, 0)); });
}

/* a new screen: rows and cards follow each other in, only the first few so nobody waits */
const ROWS = "tbody tr, .ax-wl > button, .ax-tabs > button, .flow-b, [data-drag], .ax-say > figure";
function arrive(root) {
  const seenIn = new Map();
  $$(ROWS, root).forEach(r => { const i = seenIn.get(r.parentNode) || 0; seenIn.set(r.parentNode, i + 1); if (i < 9) move(r, [{ opacity: 0, transform: "translateY(7px)" }, { opacity: 1, transform: "none" }], 340, 80 + i * 35); });
}

/* ---------- what was on screen before ---------- */
/* a place in the page: tag and position at each level, so the same spot can be found after it is drawn again */
const spot = (el, root) => { let s = ""; for (let n = el; n && n !== root; n = n.parentNode) s = n.tagName + nth(n) + "/" + s; return s; };
const nameOf = el => el.dataset.drag || (el.dataset.act && el.dataset.id ? el.dataset.act + ":" + el.dataset.id : "") || el.getAttribute("href") || "";
const THINGS = "tbody tr, [data-drag], .view article, .ax-wl > button, .ib-l > *, .dr-body li";
function things(root) {
  const m = new Map();
  $$(THINGS, root).forEach(el => {
    const inner = el.matches("[data-act], [href], [data-drag]") ? el : $("[data-act][data-id], a[href^='#/']", el), name = nameOf(el) || (inner && nameOf(inner)); if (!name) return;
    const key = el.tagName + "|" + name; if (!m.has(key)) m.set(key, el);
  });
  return m;
}
const PICK = ".seg, .site-pick, .lang, .chipsf, .an-c, .ax-tabs";
function remember(root) {
  if (!root) return null;
  const bars = new Map(), figs = new Map(), items = new Map(), picks = [], lines = new Map(), charts = new Map();
  $$(BARS, root).filter(isBar).forEach(el => bars.set(spot(el, root), { w: el.offsetWidth, h: el.offsetHeight, s: el.getAttribute("style") }));
  $$(FIGS, root).forEach(el => figs.set(spot(el, root), figText(el)));
  things(root).forEach((el, k) => { const r = el.getBoundingClientRect(); items.set(k, { x: r.left, y: r.top, t: el.textContent, c: el.className }); });
  $$(PICK, root).forEach(g => { const on = $(":scope > .on", g); picks.push(on && { i: nth(on), l: on.offsetLeft, t: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight, n: g.children.length }); });
  $$("svg path[d]", root).filter(p => p.closest(".ax-plot, .ax-rib-g")).forEach(p => lines.set(spot(p, root), p.getAttribute("d")));
  $$(CHARTS, root).forEach(c => charts.set(spot(c, root), c.outerHTML));
  const blocks = new Set($$(BLOCKS, root).map(b => b.textContent)), typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
  return { bars, figs, items, picks, lines, charts, blocks, typing };
}
const CHARTS = ".ax-plot, .ax-rib-g svg, .tr-g svg, .ax-db, .ax-tree, .sg, .hm, .shifts, .segs, .pipe, .pline, .si-t";
const BLOCKS = ".view > *, .card, .ax-main h2, .ax-body > aside, .ax-c, .ib-2";
const shape = d => d.replace(/[^A-Z]/gi, "");

/* the chosen tab slides to its new place */
function slide(g, was) {
  const on = $(":scope > .on", g); if (!on || !was || was.n !== g.children.length || was.i === nth(on)) return;
  const look = getComputedStyle(on), bg = look.backgroundColor; if (bg === "rgba(0, 0, 0, 0)") return;
  if (g.classList.contains("ax-tabs")) return void move(on, [{ backgroundColor: "rgba(255,255,255,0)" }, { backgroundColor: bg }], 260);
  const thumb = document.createElement("span"); thumb.className = "thumb"; thumb.setAttribute("aria-hidden", "true");
  Object.assign(thumb.style, { left: on.offsetLeft + "px", top: on.offsetTop + "px", width: on.offsetWidth + "px", height: on.offsetHeight + "px", background: bg, borderRadius: look.borderRadius, boxShadow: look.boxShadow });
  g.classList.add("sliding"); g.append(thumb);
  const a = move(thumb, [{ transform: `translate(${was.l - on.offsetLeft}px,${was.t - on.offsetTop}px)`, width: was.w + "px" }, { transform: "none", width: on.offsetWidth + "px" }], 260);
  const done = () => { thumb.remove(); g.classList.remove("sliding"); }; a.onfinish = done; a.oncancel = done;
}

/* the same screen drawn again: move only what is different. saved = a record was really changed */
function change(root, was, saved) {
  if (!root || !was) return;
  const old = new Set();
  $$(BARS, root).filter(isBar).forEach(el => {
    const b = was.bars.get(spot(el, root)); if (!b) return; old.add(el);
    if (b.s === el.getAttribute("style")) return;
    const up = grows(el) === "up", from = up ? b.h : b.w, to = up ? el.offsetHeight : el.offsetWidth; if (from === to) return;
    move(el, up ? [{ height: from + "px" }, { height: to + "px" }] : /flex:/.test(b.s) ? [{ opacity: .4 }, { opacity: 1 }] : [{ width: from + "px" }, { width: to + "px" }], 550);
  });
  $$(FIGS, root).forEach(el => {
    const t = was.figs.get(spot(el, root)); if (t === undefined) return; old.add(el); if (t === figText(el)) return;
    const a = amount(t), b = amount(figText(el)); a && b && a.post === b.post ? count(el, a.v, 550) : move(el, [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], 300);
  });
  $$(CHARTS, root).forEach(c => {
    const h = was.charts.get(spot(c, root)); if (!h) return;
    if (h === c.outerHTML) return void old.add(c);
    /* a line whose points only shifted bends into its new shape */
    const paths = $$("path[d]", c).filter(p => !p.closest("defs")), before = paths.map(p => was.lines.get(spot(p, root)));
    if (paths.length && c.matches(".ax-plot, .ax-rib-g svg") && CSS.supports("d", 'path("M0,0")') && paths.every((p, i) => before[i] && shape(before[i]) === shape(p.getAttribute("d")))) {
      old.add(c); paths.forEach((p, i) => move(p, [{ d: `path("${before[i]}")` }, { d: `path("${p.getAttribute("d")}")` }], 600));
      $$(".ax-pt, .ax-dot, .ax-cols b", c).forEach(d => move(d, [{ opacity: 0 }, { opacity: 1 }], 300, 380));
    } else if (saved) old.add(c);
  });
  draw(root, el => old.has(el));

  /* the part a tab, filter or step replaced comes in gently; never while someone is typing */
  if (!was.typing && (!saved || root.closest(".phone"))) {
    const fresh = $$(BLOCKS, root).filter(b => !was.blocks.has(b.textContent));
    fresh.filter(b => !fresh.some(o => o !== b && b.contains(o))).slice(0, 12).forEach((b, i) => move(b, [{ opacity: .15, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], 340, Math.min(i, 5) * 35));
  }

  /* a card or row that moved travels there; a new or edited one is marked for a moment */
  const now = things(root), box = root.getBoundingClientRect(); let marked = 0;
  now.forEach((el, k) => {
    const b = was.items.get(k), r = el.getBoundingClientRect(); if (r.bottom < box.top || r.top > box.bottom) return;
    if (!b) { if (was.items.size && marked++ < 12) { move(el, [{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], 340); if (saved) mark(el); } return; }
    const x = b.x - r.left, y = b.y - r.top;
    if (saved && (Math.abs(x) > 2 || Math.abs(y) > 2)) move(el, [{ transform: `translate(${x}px,${y}px)`, zIndex: 3 }, { transform: "none", zIndex: 3 }], 380);
    if (saved && (b.t !== el.textContent || Math.abs(x) > 40) && marked++ < 6) mark(el);
  });
  $$(PICK, root).forEach((g, i) => slide(g, was.picks[i]));
}
const mark = el => (el.tagName === "TR" ? [...el.cells] : [el]).forEach(c => { const bg = getComputedStyle(c).backgroundColor; move(c, [{ backgroundColor: "#d3ebe0" }, { backgroundColor: "#d3ebe0", offset: .35 }, { backgroundColor: bg }], 1500); });

/* ---------- joined to the app ---------- */
countUp = () => {}; // figures now count when they come into view
let saving = false, shown = "";
const renderNow = render;
render = soft => {
  const same = soft && $(".view") && shown === S.role + location.hash, quiet = still();
  const was = same && !quiet ? remember($(".view")) : null, menu = !quiet && $(".nav-item.active, .cp-top nav .on"), from = menu && { t: menu.getBoundingClientRect(), k: menu.getAttribute("href") };
  renderNow(soft); shown = S.role + location.hash;
  const view = $(".view"); if (quiet || !view) return;
  if (was) change(view, was, saving); else if (!soft) { arrive(view); draw(view); }
  /* the menu highlight travels from the last screen to this one */
  const on = $(".nav-item.active, .cp-top nav .on");
  if (from && on && from.k !== on.getAttribute("href")) { const a = from.t, b = on.getBoundingClientRect(); if (a.width && b.width && getComputedStyle(on, "::after").content !== "none") move(on, [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: "none" }], 300, 0, "::after"); }
};
const commitNow = commit;
commit = (...a) => { saving = true; try { return commitNow(...a); } finally { saving = false; } };

const paintNow = paintDrawer;
let drawerWas = null;
paintDrawer = () => {
  const d = $("#drawer .drawer"), quiet = still(), was = d && drawerWas === drawerFn && !quiet ? remember(d) : null, first = !d || drawerWas !== drawerFn;
  paintNow(); drawerWas = drawerFn;
  const n = $("#drawer .drawer"); if (!n || quiet) return;
  if (was) change(n, was, saving);
  else if (first) { $$(":scope > .dr-body > *", n).slice(0, 10).forEach((x, i) => move(x, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], 360, 90 + i * 40)); draw(n); }
};

/* panels and forms leave the way they came, instead of vanishing */
new MutationObserver(list => {
  const came = list.some(m => [...m.addedNodes].some(n => n.classList?.contains("scrim")));
  $$("body > .leaving").forEach(x => x.remove());
  if (came || still()) return;
  list.flatMap(m => [...m.removedNodes]).filter(n => n.classList?.contains("scrim") && !n.isConnected).forEach(n => {
    n.id = ""; n.inert = true; n.classList.add("leaving"); $$("[id]", n).forEach(x => x.removeAttribute("id")); document.body.append(n);
    const p = n.firstElementChild, end = { duration: 190, easing: "ease-in", fill: "forwards" };
    p?.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: n.classList.contains("side-scrim") ? "translateX(40px)" : "translateY(10px) scale(.98)" }], end);
    n.animate([{ opacity: 1 }, { opacity: 0 }], end).onfinish = () => n.remove(); setTimeout(() => n.remove(), 300);
  });
}).observe($("#layer"), { childList: true });
})();
