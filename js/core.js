/* State, helpers, UI kit, shell and router */
const KEY = "tevoren-demo-v6";
let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!S || S.ver !== 9) S = seed();
/* expenses and repayments need an id so a single one can be removed; deleted records wait in the bin */
const tidy = s => { s.bin ||= []; s.pm ||= []; s.reimb ||= []; s.visits ||= []; [["costs", "x"], ["reimb", "b"]].forEach(([k, p]) => s[k].forEach((c, i) => c.id ||= p + "0" + i)); return s; };
tidy(S);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Browser storage is full, remove some photos", "bad"); } };

const P = {};   // pages
const A = {};   // click actions
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const by = (list, id) => S[list].find(x => x.id === id);
let uidN = 0;
const uid = p => p + Date.now().toString(36) + (uidN++).toString(36) + Math.floor(Math.random() * 99);
/* a deleted record keeps its name wherever it is still mentioned */
const was = (list, id) => by(list, id) || S.bin?.flatMap(b => [[b.coll, b.rec], ...b.with]).find(([c, x]) => c === list && x.id === id)?.[1];
const itemOf = id => was("items", id) || { name: "Deleted item", unit: "", rate: 0, reorder: 0, stock: {} };
const nextNo = (list, pre, pad = 0) => pre + String(Math.max(0, ...[...S[list], ...S.bin.filter(b => b.coll === list).map(b => b.rec)].map(x => +String(x.no || x.code || "").replace(pre, "") || 0)) + 1).padStart(pad, "0");
const me = () => S.users.find(u => u.role === S.role);
const uname = id => id === "sys" ? "System (automatic)" : was("users", id)?.name || "–";
const cname = id => was("customers", id)?.name || "–";
const refName = id => id === "Store" ? "Central store" : was("sites", id)?.name || was("projects", id)?.code || was("leads", id)?.name || was("tickets", id)?.no || id || "–";
const today = () => day(0);
const now = () => { const d = new Date(); return `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

/* formatting */
const inr = n => "₹" + Math.round(n).toLocaleString("en-IN");
const short = n => Math.abs(n) >= 1e7 ? "₹" + (n / 1e7).toFixed(2) + " Cr" : Math.abs(n) >= 1e5 ? "₹" + (n / 1e5).toFixed(1) + " L" : inr(n);
const fdate = s => s ? new Date(s.length > 10 ? s : s + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(s.slice(0, 4) !== day(0).slice(0, 4) && { year: "2-digit" }) }) : "–";
/* every time on screen is 12-hour; records keep 24-hour "HH:MM" underneath so sorting and shifts stay exact */
const t12 = hm => { const m = /^(\d{1,2}):(\d\d)/.exec(hm || ""); if (!m) return "–"; const h = +m[1]; return `${h % 12 || 12}:${m[2]} ${h % 24 < 12 ? "AM" : "PM"}`; };
const span12 = (k, sep = " – ") => SHIFTS[k].map(t12).join(sep);
const ftime = s => s ? fdate(s) + ", " + t12(s.slice(11, 16)) : "–";
/* custom 12-hour time picker: the browser's own time box follows the phone's locale and can't be forced to AM/PM */
const timeField = (name, id, v) => {
  const m = /^(\d{1,2}):(\d\d)$/.exec(v || ""), h = m ? +m[1] : null, mi = m ? +m[2] : 0, val = m ? `${pad(h)}:${pad(mi)}` : "";
  const mins = [...new Set([...Array(12)].map((_, i) => i * 5).concat(m ? [mi] : []))].sort((x, y) => x - y);
  return `<div class="t12" data-t12><input type="hidden" name="${name}" value="${val}" data-was="${val}"><select id="${id}" aria-label="Hour"><option value="">--</option>${[...Array(12)].map((_, i) => i + 1).map(x => `<option value="${x}" ${m && h % 12 === x % 12 ? "selected" : ""}>${x}</option>`).join("")}</select><select aria-label="Minute">${mins.map(x => `<option value="${x}" ${m && x === mi ? "selected" : ""}>${pad(x)}</option>`).join("")}</select><select aria-label="AM or PM"><option ${m && h < 12 ? "selected" : ""}>AM</option><option ${m && h >= 12 ? "selected" : ""}>PM</option></select></div>`;
};
const syncTime = box => { const [hs, ms, ps] = box.querySelectorAll("select"), hid = box.querySelector("input"); hid.value = hs.value ? pad((+hs.value % 12) + (ps.value === "PM" ? 12 : 0)) + ":" + pad(+ms.value) : ""; };
const diff = d => Math.round((new Date(d + "T00:00") - new Date(today() + "T00:00")) / 864e5);
const due = d => { const n = diff(d); return n < 0 ? `<span class="late">${-n}d overdue</span>` : n === 0 ? `<span class="soon">Today</span>` : n === 1 ? "Tomorrow" : fdate(d); };

/* icons & small parts */
const ic = (n, c = "") => `<iconify-icon class="ic ${c}" icon="solar:${n}"></iconify-icon>`;
const tile = (n, tone = "navy", size = "") => `<span class="tile t-${tone} ${size}">${ic(n)}</span>`;
const TONE = { Done: "ok", Verified: "ok", Closed: "ok", Paid: "ok", Received: "ok", Won: "ok", Approved: "ok", accepted: "ok", approved: "ok", Present: "ok", Acknowledged: "ok", Issued: "ok",
  "In progress": "info", Active: "info", Ordered: "info", Assigned: "info", "PO raised": "info", "To do": "mute", Pending: "mute", New: "info", draft: "mute",
  "In review": "vio", "Resolved": "vio", "Await customer": "vio", approval: "warn", Requested: "warn", Late: "warn", "Part paid": "warn", Returned: "warn", Medium: "warn", Unpaid: "warn", Reopened: "bad",
  Blocked: "bad", Missed: "bad", Exception: "bad", Overdue: "bad", Lost: "bad", Critical: "bad", High: "bad", Rejected: "bad", Absent: "bad", Cancelled: "mute", Low: "mute" };
const LABEL = { approval: "Awaiting approval", approved: "Approved", accepted: "Accepted", draft: "Draft" };
const X = `<svg class="x" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>`;
const badge = (s, t) => `<span class="badge b-${t || TONE[s] || "mute"}"><i></i>${esc(LABEL[s] || s)}</span>`;
const initials = n => n.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("");
const ava = (id, sz = "") => { const n = uname(id); return `<span class="ava ${sz}" style="--h:${[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 360}" title="${esc(n)}">${initials(n)}</span>`; };
const person = id => `<span class="person">${ava(id, "sm")}${esc(uname(id))}</span>`;
const bar = (pct, tone = "") => `<span class="bar ${tone}"><i style="width:${Math.min(100, Math.max(0, pct))}%"></i></span>`;
const ring = (pct, size = 44, label = true) => `<span class="ring" style="--p:${Math.round(pct)};--s:${size}px">${label ? `<b>${Math.round(pct)}%</b>` : ""}</span>`;
const empty = (t, i = "inbox-bold-duotone") => `<div class="empty">${ic(i)}<p>${esc(t)}</p></div>`;
const btn = (label, act, id = "", cls = "", i = "") => `<button class="btn ${cls}" data-act="${act}" data-id="${esc(id)}">${i ? ic(i) : ""}${label}</button>`;
const card = (title, body, extra = "", cls = "") => `<section class="card ${cls}">${title ? `<header class="card-h"><h3>${title}</h3><div class="card-x">${extra}</div></header>` : ""}${body}</section>`;
const table = (heads, rows, none = "Nothing here yet") => rows.length ? `<div class="tw"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>` : empty(none);
const tr = (cells, act, id) => `<tr ${act ? `class="click" data-act="${act}" data-id="${id}"` : ""}>${cells.map(c => `<td>${c}</td>`).join("")}</tr>`;
const head = (title, sub, actions = "") => `<div class="page-h"><div><h1>${title}</h1><p>${sub}</p></div><div class="page-a">${actions}</div></div>`;
const tabs = (key, list) => `<div class="seg">${list.map(([v, l, i]) => `<button class="${(UIS[key] || list[0][0]) === v ? "on" : ""}" data-act="tab" data-id="${key}:${v}">${i ? ic(i) : ""}${l}</button>`).join("")}</div>`;
const UIS = {}; // view-only choices
const tab = (key, def) => UIS[key] || def;
A.tab = v => { const [k, x] = v.split(":"); UIS[k] = x; render(true); if (k === "it" && innerWidth <= 860) $(".view").scrollTo({ top: 0, behavior: "smooth" }); };

/* photos */
function sample(kind) {
  const water = kind === "sample:water";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='420' viewBox='0 0 640 420'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${water ? "#cfd8d3" : "#dfe4ea"}'/><stop offset='1' stop-color='${water ? "#6f8577" : "#8b96a6"}'/></linearGradient></defs><rect width='640' height='420' fill='url(#g)'/>${water
    ? "<ellipse cx='320' cy='270' rx='230' ry='95' fill='#8c9a7c'/><ellipse cx='320' cy='255' rx='230' ry='80' fill='#a9b295'/><g fill='#d9dcc4' opacity='.7'><circle cx='250' cy='250' r='16'/><circle cx='300' cy='275' r='9'/><circle cx='390' cy='245' r='20'/><circle cx='430' cy='265' r='7'/></g>"
    : "<rect y='170' width='640' height='70' fill='#2f4f86'/><rect x='270' y='140' width='100' height='130' rx='10' fill='#5b6b85'/><circle cx='320' cy='120' r='38' fill='none' stroke='#c0392b' stroke-width='12'/><path d='M330 270q-18 40 0 62q18-22 0-62' fill='#4aa3df'/><ellipse cx='330' cy='375' rx='90' ry='16' fill='#4aa3df' opacity='.5'/>"}<text x='20' y='396' font-family='sans-serif' font-size='18' fill='#fff'>Sample demo photo</text></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
const src = p => p?.startsWith("sample:") ? sample(p) : p;
const photo = (p, cls = "") => p ? `<img class="shot ${cls}" src="${esc(src(p))}" alt="Attached evidence photo" data-act="zoom">` : "";
A.zoom = (_, el) => { const z = document.createElement("div"); z.className = "zoom"; z.innerHTML = `<img src="${el.src}" alt="">`; z.onclick = () => z.remove(); document.body.append(z); };
function shrink(file, cb) {
  const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 800 / img.width), c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL("image/jpeg", .72)); }; img.onerror = () => toast("That file is not an image", "bad"); img.src = r.result; };
  r.readAsDataURL(file);
}

/* layer: modal and drawer */
let drawerFn = null;
function toast(text, tone = "ok", undo) {
  const t = document.createElement("div"); t.className = "toast " + tone;
  t.innerHTML = ic(tone === "bad" ? "danger-circle-bold" : "check-circle-bold") + `<span>${esc(text)}</span>`;
  if (undo) { const b = document.createElement("button"); b.textContent = "Undo"; b.onclick = () => { t.remove(); undo(); }; t.append(b); }
  const box = $("#toasts"), stay = undo ? 6000 : 2800; box.append(t); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.classList.add("out"), stay); setTimeout(() => t.remove(), stay + 400);
}
function drawer(fn) { drawerFn = fn; paintDrawer(); }
function paintDrawer() {
  let w = $("#drawer");
  if (!drawerFn) { w?.remove(); return; }
  const html = drawerFn();
  if (!html) return closeDrawer();
  if (!w) { w = document.createElement("div"); w.id = "drawer"; w.className = "scrim side-scrim"; $("#layer").prepend(w); w.innerHTML = `<aside class="drawer"></aside>`; }
  const d = $(".drawer", w), top = $(".dr-body", d)?.scrollTop || 0;
  d.innerHTML = html; hideDenied(d); if ($(".dr-body", d)) $(".dr-body", d).scrollTop = top;
}
/* a button the role can't use is not shown at all */
const screenOf = el => { const { act, id } = el.dataset; return act === "go" ? id?.split("/")[0] : act === "openLead" || act === "lead" ? "sales" : act === "openInv" ? "finance" : act === "openItem" ? "inventory" : (el.getAttribute("href") || "").startsWith("#/") ? el.getAttribute("href").slice(2).split("/")[0] : ""; };
const hideDenied = root => {
  const nav = ROLES[S.role]?.nav || [];
  $$(".btn[data-act]", root).forEach(b => { if (!allowed(b.dataset.act)) b.remove(); });
  /* a link to a screen this role doesn't have stays readable but leads nowhere */
  $$("[data-act], a[href^='#/']", root).forEach(b => { const to = screenOf(b); if (!to || nav.includes(to)) return; if (b.classList.contains("btn")) return b.remove(); b.removeAttribute("data-act"); b.removeAttribute("href"); b.classList.remove("click"); b.classList.add("inert"); });
};
const closeDrawer = () => { drawerFn = null; $("#drawer")?.remove(); };
const dirtyForm = () => $$("#modal form input, #modal form textarea, #modal form select").some(i => i.type === "file" ? i.files.length : i.tagName === "SELECT" ? ([...i.options].find(o => o.defaultSelected) || i.options[0])?.value !== i.value : i.type === "hidden" ? i.value && i.value !== i.dataset.was : i.value !== i.defaultValue);
/* a stray click or Escape must not throw away what someone typed */
const leaveForm = () => { if (!dirtyForm()) return $("#modal")?.remove(); const f = $("#modal form"); f.classList.remove("nudge"); void f.offsetWidth; f.classList.add("nudge"); toast("Save or cancel this form first", "bad"); };
A.close = () => { if ($("#modal")) $("#modal").remove(); else closeDrawer(); };
const drHead = (kicker, title, extra = "") => `<header class="dr-h"><div><small>${kicker}</small><h2>${title}</h2></div><div class="row">${extra}<button class="icon-btn" data-act="close" aria-label="Close">${X}</button></div></header>`;

/* one set of checks for every form. pos: above zero, neg: may be negative, from: earliest date, max: largest number */
const badPhone = v => v && (!/^[\d\s+()-]+$/.test(v) || v.replace(/\D/g, "").length < 10 || v.replace(/\D/g, "").length > 13);
const badEmail = v => v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
function fieldError(f, raw) {
  const v = String(raw ?? ""), l = f.l.replace(/ \(₹\)/, "").replace(/\?$/, "");
  if (!v) return f.req ? `${l} is required` : "";
  if (f.t === "number") { const n = +v; return !Number.isFinite(n) ? `${l} must be a number` : f.pos && n <= 0 ? `${l} must be above zero` : !f.neg && n < 0 ? `${l} can't be negative` : n > (f.max || 1e11) ? `${l} can't be more than ${(f.max || 1e11).toLocaleString("en-IN")}` : ""; }
  if (f.t === "date") return !/^20\d\d-\d\d-\d\d$/.test(v) ? `Check the year in ${l.toLowerCase()}` : f.from && v < f.from ? `${l} must be ${f.from === today() ? "today" : fdate(f.from)} or later` : "";
  if (f.t === "tel") return badPhone(v) ? "Enter a phone number with 10 digits" : "";
  if (f.t === "email") return badEmail(v) ? "Enter a full email address" : "";
  if (!f.t || f.t === "text" || f.t === "textarea") { const most = f.t === "textarea" ? 1000 : 160; return v.length > most ? `${l} is too long, keep it under ${most} letters` : ""; }
  return "";
}

/* generic form modal. fields: {k,l,t,o,v,req,full,hint,pos,from,max}; del: "action:id" adds a Delete button */
function form(title, fields, onSave, { submit = "Save", note = "", del = "" } = {}) {
  $("#modal")?.remove();
  const none = fields.find(f => f.t === "select" && !f.o.length);
  if (none) return toast(`There is nothing to choose under "${none.l}" yet. Add it first.`, "bad");
  const m = document.createElement("div"); m.id = "modal"; m.className = "scrim";
  const field = f => {
    const v = f.v ?? "", a = `name="${f.k}" id="f_${f.k}" ${f.req ? 'aria-required="true"' : ""}`;
    let c;
    if (f.t === "select") c = `<select ${a}>${f.o.map(o => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? "selected" : ""}>${esc(lab)}</option>`; }).join("")}</select>`;
    else if (f.t === "textarea") c = `<textarea ${a} rows="3" placeholder="${esc(f.ph || "")}">${esc(v)}</textarea>`;
    else if (f.t === "photo") c = `<input type="hidden" name="${f.k}" value="${esc(v)}" data-was="${esc(v)}"><div class="drop"><label class="btn">${ic("camera-bold-duotone")}Take / upload photo<input type="file" accept="image/*" hidden></label><button type="button" class="btn ghost" data-sample="${f.sample || "sample:water"}">Use sample photo</button><img class="shot" hidden alt="Preview"></div>`;
    else if (f.t === "file") c = `<input type="hidden" name="${f.k}" value=""><div class="upl"><label class="btn">Choose a file<input type="file" hidden></label><span class="muted">PDF, picture or office file, up to 600 KB</span></div>`;
    else if (f.t === "time") c = timeField(f.k, "f_" + f.k, v);
    else c = `<input ${a} type="${f.t || "text"}" value="${esc(v)}" placeholder="${esc(f.ph || "")}" ${f.t === "number" ? `step="any" inputmode="decimal" ${f.neg ? "" : 'min="0"'}` : f.from ? `min="${f.from}"` : ""}>`;
    return `<div class="f ${f.full || f.t === "textarea" || f.t === "photo" ? "full" : ""}"><label for="f_${f.k}">${f.l}${f.req ? " *" : ""}</label>${c}${f.hint ? `<small>${f.hint}</small>` : ""}</div>`;
  };
  m.innerHTML = `<form class="modal" novalidate><header class="dr-h"><div><h2>${esc(title)}</h2>${note ? `<small>${note}</small>` : ""}</div><button type="button" class="icon-btn" data-act="close" aria-label="Close">${X}</button></header><div class="fg">${fields.map(field).join("")}</div><footer>${del ? `<button type="button" class="btn ghost danger left" data-act="${del.slice(0, del.indexOf(":"))}" data-id="${esc(del.slice(del.indexOf(":") + 1))}">Delete</button>` : ""}<button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn primary">${submit}</button></footer></form>`;
  const fm = $("form", m);
  $$("[data-t12]", m).forEach(b => b.onchange = () => syncTime(b));

  $$(".upl", m).forEach(box => $("input", box).onchange = e => {
    const x = e.target.files[0], keep = url => { box.previousElementSibling.value = JSON.stringify({ n: x.name, url }); $("span", box).textContent = x.name; };
    if (!x) return;
    if (/^image\/(png|jpe?g|webp)$/.test(x.type)) return shrink(x, keep);
    if (x.size > 6e5) { e.target.value = ""; return toast("Choose a file under 600 KB for this demo", "bad"); }
    const r = new FileReader(); r.onload = () => keep(r.result); r.readAsDataURL(x);
  });
  const setPhoto = (box, val) => { box.previousElementSibling.value = val; const i = $("img", box); i.src = src(val); i.hidden = false; };
  $$(".drop", m).forEach(box => {
    $("input[type=file]", box).onchange = e => e.target.files[0] && shrink(e.target.files[0], d => setPhoto(box, d));
    $("[data-sample]", box).onclick = e => setPhoto(box, e.currentTarget.dataset.sample);
  });
  fm.onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(fm));
    fields.forEach(f => { if (f.t !== "photo" && f.t !== "file") data[f.k] = String(data[f.k] ?? "").trim(); });
    $$(".f.err", m).forEach(x => { x.classList.remove("err"); $(".err-t", x)?.remove(); });
    const wrong = fields.map(f => [f, fieldError(f, data[f.k])]).filter(x => x[1]);
    wrong.forEach(([f, text]) => { const box = $(`#f_${f.k}`, m)?.closest(".f") || $(`[name="${f.k}"]`, m).closest(".f"); box.classList.add("err"); box.insertAdjacentHTML("beforeend", `<small class="err-t">${esc(text)}</small>`); });
    if (wrong.length) { $(`#f_${wrong[0][0].k}`, m)?.focus(); return toast(wrong[0][1], "bad"); }
    if (/^(Edit|Change) /.test(title) && !dirtyForm()) return m.remove(); // nothing was changed, so nothing is recorded
    if (onSave(data) === false) return;
    m.remove();
  };
  $("#layer").append(m);
  $("input:not([type=hidden]),select,textarea", m)?.focus();
}

let lastChange = 0, allowed = () => true;
/* every change goes through here: audit trail, persist, repaint */
function commit(what, ref, message) {
  lastChange = Date.now();
  S.audit.unshift({ at: now(), by: me()?.id || "u1", what, ref: ref || "" });
  const before = localStorage.getItem(KEY), mine = S.audit[0];
  save(); render(true); paintDrawer();
  /* undo is offered only while this is still the newest change */
  $$("#toasts .toast button").forEach(b => b.hidden = true); // only the newest change can be undone
  toast(message || what, "ok", before && (() => {
    if (S.audit[0]?.at !== mine.at || S.audit[0]?.what !== mine.what) return toast("Something else changed since, so this can no longer be undone", "bad");
    const { role } = S; S = JSON.parse(before); S.role = role; save(); render(true); paintDrawer(); toast("Undone, everything is back as it was");
  }));
}

/* derived numbers */
/* an invoice's amount is its taxable value; GST is added on top, and receipts are against the total */
const gstRate = v => v.rate ?? 18;
const invTax = v => Math.round(v.amount * gstRate(v) / 100);
const invTotal = v => v.amount + invTax(v);
const invDue = v => invTotal(v) - v.paid;
const stateOf = c => c?.state || COMPANY.state;
const gstSplit = v => { const intra = stateOf(by("customers", v.customer)) === COMPANY.state, tax = invTax(v), half = Math.floor(tax / 2); return intra ? { intra, cgst: half, sgst: tax - half, igst: 0 } : { intra, cgst: 0, sgst: 0, igst: tax }; };
const slaTier = site => by("sites", site)?.contract?.tier || "Silver";
const slaOf = (site, sev) => (SLA_TIERS[slaTier(site)] || SLA)[sev];
const paid = v => v.paid >= invTotal(v) ? "Paid" : diff(v.due) < 0 ? "Overdue" : v.paid ? "Part paid" : "Unpaid";
const overdueTask = t => !["Done", "Cancelled"].includes(t.status) && diff(t.due) < 0;
const costOf = id => S.costs.filter(c => c.forId === id).reduce((a, c) => a + c.amt, 0);
const progress = p => p.stages.filter(s => s.status === "Done").length / p.stages.length * 100;
const lowStock = () => S.items.filter(i => (i.stock.Store || 0) < i.reorder);
const openTickets = () => S.tickets.filter(t => t.status !== "Closed");
const slaState = t => {
  if (t.status === "Closed") return null;
  const hrs = (Date.now() - new Date(t.created)) / 36e5, [resp, res] = slaOf(t.site, t.sev);
  if (t.status === "New" && hrs > resp) return "Response overdue";
  if (hrs > res || (t.due && diff(t.due) < 0)) return "Resolution overdue";
  return null;
};
/* 1 once a target is missed, 2 when it is missed by half again (escalated to the owner) */
const slaLevel = t => { if (!slaState(t)) return 0; const hrs = (Date.now() - new Date(t.created)) / 36e5, [resp, res] = slaOf(t.site, t.sev); return (t.status === "New" ? hrs > resp * 1.5 : hrs > res * 1.5) ? 2 : 1; };
const curShift = () => { const h = new Date().getHours(); return h >= 6 && h < 14 ? "A" : h >= 14 && h < 22 ? "B" : "C"; };
const logHealth = site => { const l = S.logs.filter(x => !site || x.site === site); return l.length ? l.filter(x => !["Missed", "Late"].includes(x.status)).length / l.length * 100 : 100; };
const renewals = () => S.sites.filter(s => diff(s.contract.end) <= 45);

function alerts() {
  const r = S.role, out = [], add = (roles, i, tone, title, sub, go, label, act, id) => roles.includes(r) && out.push({ i, tone, title, sub, go, label: label || "Open", act: act || "go", id: act ? id : go });
  openTickets().forEach(t => {
    if (t.status === "New") add(["owner", "service"], "chat-round-unread-bold-duotone", "bad", `New complaint ${t.no}`, `${cname(t.customer)} · ${t.cat}`, "tickets/" + t.id, "Assign", "assign", t.id);
    else if (slaState(t)) { add(["service"], "alarm-bold-duotone", "bad", `${t.no} ${slaState(t).toLowerCase()}`, refName(t.site), "tickets/" + t.id); add(["owner"], "alarm-bold-duotone", "bad", `${t.no} ${slaLevel(t) > 1 ? "escalated to you" : slaState(t).toLowerCase()}`, refName(t.site), "tickets/" + t.id); }
    if (t.status === "Resolved") add(["supervisor"], "shield-check-bold-duotone", "vio", `Verify ${t.no}`, "Corrective action submitted", "issues");
    if (t.status === "Await customer") add(["customer"], "star-bold-duotone", "vio", `Confirm ${t.no}`, "Please confirm or reopen", "c-tickets");
  });
  S.tasks.filter(overdueTask).forEach(t => add(["owner", "pm"], "clock-circle-bold-duotone", "warn", "Task overdue", t.title, "tasks", "Open task", "task", t.id));
  S.leads.filter(l => !["Won", "Lost"].includes(l.stage) && diff(l.followUp) <= 0).forEach(l => add(["owner", "sales"], "phone-calling-bold-duotone", "warn", "Follow-up due", l.name, "sales", "Follow up", "follow", l.id));
  S.leads.filter(l => l.quotes.at(-1)?.status === "approval").forEach(l => add(["owner"], "document-add-bold-duotone", "vio", "Quotation needs approval", l.name, "sales", "Review", "openLead", l.id));
  S.requests.filter(x => x.status === "Requested").forEach(x => add(["owner", "purchase"], "box-bold-duotone", "vio", "Material request " + x.no, refName(x.forId), "inventory", "Approve", "reqOk", x.id));
  lowStock().filter(i => !S.pos.some(o => o.item === i.id && o.status === "Ordered" && o.forId === "Store")).forEach(i => add(["owner", "purchase"], "danger-triangle-bold-duotone", "warn", "Low stock", i.name, "inventory", "Order", "order", i.id));
  S.logs.filter(l => ["Missed", "Exception"].includes(l.status) && diff(l.date) >= -3).forEach(l => add(["service", "supervisor", "owner"], "notebook-bold-duotone", "bad", `${l.status} logbook · shift ${l.shift}`, `${refName(l.site)} · ${fdate(l.date)}`, r === "supervisor" ? "review" : "sites/" + l.site, "Review", r === "supervisor" ? "" : "log", l.id));
  renewals().forEach(s => add(["owner", "service"], "refresh-circle-bold-duotone", "warn", "Contract renewal", `${s.name} ends ${fdate(s.contract.end)}`, "sites/" + s.id, "Renew", "renew", s.id));
  S.invoices.filter(v => paid(v) === "Overdue").forEach(v => add(["owner", "hr"], "bill-list-bold-duotone", "bad", v.no + " overdue", `${cname(v.customer)} · ${short(invDue(v))}`, "finance", "Record receipt", "receipt", v.id));
  S.tasks.filter(t => t.who === me()?.id && !["Done", "Cancelled"].includes(t.status)).forEach(t => add(["operator"], "checklist-minimalistic-bold-duotone", "info", "Your task", t.title, "s-tasks"));
  /* today's shifts that are more than two hours in with nothing entered */
  const hr = new Date().getHours() + new Date().getMinutes() / 60;
  S.sites.forEach(s => ["A", "B", "C"].forEach(k => { const at = +SHIFTS[k][0].slice(0, 2); if (hr > at + 2 && s.contract.start < today() && !S.logs.some(l => l.site === s.id && l.date === today() && l.shift === k)) add(["owner", "service", "supervisor"], "notebook-bold-duotone", "warn", `Logbook not filled, shift ${k}`, s.name, r === "supervisor" ? "today" : "sites/" + s.id, "Open plant"); }));
  S.projects.forEach(p => p.docs.forEach((d, i) => d.ok === false && add(["owner", "pm"], "document-add-bold-duotone", "vio", "Document needs approval", `${d.n}, ${p.code}`, "projects/" + p.id, "Approve", "okDoc", p.id + ":" + i)));
  S.leaves.filter(l => l.status === "Pending").forEach(l => add(["owner", "hr"], "user-id-bold-duotone", "vio", "Leave needs approval", `${uname(l.emp)}, ${fdate(l.from)}`, "people", "Approve", "leaveOk", l.id));
  (S.visits || []).filter(v => v.done && !v.rating && by("sites", v.site)?.customer === me()?.customer).forEach(v => add(["customer"], "star-bold-duotone", "info", "Rate the last visit", v.what, "c-tickets"));
  if (r !== "owner") S.tasks.filter(t => t.who === me()?.id && !["Done", "Cancelled"].includes(t.status) && diff(t.due) >= 0).forEach(t => { if (t.made === today()) add([r], "checklist-minimalistic-bold-duotone", "info", "New task for you", t.title, ROLES[r].nav.includes("tasks") ? "tasks" : "s-tasks", "Open task", "task", t.id); else if (diff(t.due) <= 2 && r !== "operator") add([r], "clock-circle-bold-duotone", "info", "Task due soon", t.title, ROLES[r].nav.includes("tasks") ? "tasks" : "s-tasks", "Open task", "task", t.id); });
  return out;
}

/* roles, navigation and permissions */
const ROLES = {
  owner: { portal: "office", nav: ["home", "calendar", "customers", "sales", "projects", "tasks", "inventory", "finance", "people", "sites", "tickets", "analytics", "admin"], can: "*" },
  sales: { portal: "office", nav: ["home", "calendar", "customers", "sales", "projects", "tasks", "sites"], can: ["sales", "task"] },
  pm: { portal: "office", nav: ["home", "calendar", "customers", "projects", "tasks", "inventory", "sites"], can: ["project", "task", "request"] },
  purchase: { portal: "office", nav: ["home", "calendar", "inventory", "projects", "tasks"], can: ["stock", "request", "task"] },
  hr: { portal: "office", nav: ["home", "calendar", "customers", "people", "finance", "tasks"], can: ["hr", "finance", "task"] },
  service: { portal: "office", nav: ["home", "calendar", "customers", "tickets", "sites", "tasks", "analytics"], can: ["service", "task", "request"] },
  supervisor: { portal: "site", nav: ["today", "review", "issues", "s-tasks"], can: ["verify", "task"] },
  operator: { portal: "site", nav: ["today", "logbook", "s-tasks", "issues"], can: ["log", "request"] },
  customer: { portal: "customer", nav: ["c-home", "c-tickets", "c-docs"], can: ["ticket"] },
};
const can = x => ROLES[S.role].can === "*" || ROLES[S.role].can.includes(x);
const NAV = {
  home: ["Home", "home-angle-bold-duotone"], calendar: ["Calendar", "calendar-bold-duotone"], customers: ["Customers", "buildings-2-bold-duotone"],
  sales: ["Sales & CRM", "users-group-two-rounded-bold-duotone"], projects: ["Projects", "layers-bold-duotone"], tasks: ["Tasks", "checklist-minimalistic-bold-duotone"],
  inventory: ["Stores & purchase", "box-bold-duotone"], finance: ["Billing & finance", "wallet-money-bold-duotone"], people: ["People & payroll", "user-id-bold-duotone"],
  sites: ["Service sites", "waterdrops-bold-duotone"], tickets: ["Complaints", "chat-round-unread-bold-duotone"], analytics: ["Analytics", "pie-chart-2-bold-duotone"], admin: ["Access & audit", "shield-keyhole-bold-duotone"],
};
const nextInv = () => "INV-" + (Math.max(...S.invoices.map(v => +v.no.slice(4))) + 1);
const SHORT = { home: "Home", sales: "Sales", projects: "Projects", tasks: "Tasks", inventory: "Stores", sites: "Plants", tickets: "Complaints", finance: "Finance", people: "People", analytics: "Insights", admin: "Access" };
const logo = () => `<span class="mark">${ic("waterdrop-bold")}</span>`;
const GROUPS = [["", ["home", "calendar", "customers"]], ["Delivery", ["sales", "projects", "tasks"]], ["Operations", ["inventory", "sites", "tickets"]], ["Company", ["finance", "people", "analytics", "admin"]]];

A.role = r => { S.role = r; save(); closeDrawer(); $("#modal")?.remove(); location.hash = "#/" + ROLES[r].nav[0]; render(); };
A.logout = () => { S.role = null; save(); location.hash = ""; render(); };
A.roles = () => {
  $("#modal")?.remove();
  const m = document.createElement("div"); m.id = "modal"; m.className = "scrim";
  m.innerHTML = `<div class="modal wide"><header class="dr-h"><div><h2>Switch demo role</h2><small>Each role sees only its own menu, records and actions.</small></div><button class="icon-btn" data-act="close">${X}</button></header>${roleGrid()}<footer>${btn("Reset demo data", "reset", "", "ghost", "restart-bold")}${btn("Sign out", "logout", "", "", "logout-2-bold-duotone")}</footer></div>`;
  $("#layer").append(m);
};
A.reset = () => ask("Reset the demo data?", "<p>Every record goes back to the starting data. Anything you added or changed is lost.</p>", "Reset data", () => { localStorage.removeItem(KEY); location.hash = ""; location.reload(); });
const ROLE_ICON = { owner: ["crown-bold-duotone", "navy"], sales: ["graph-up-bold-duotone", "blue"], pm: ["layers-bold-duotone", "teal"], purchase: ["box-bold-duotone", "orange"], hr: ["wallet-money-bold-duotone", "violet"], service: ["headphones-round-sound-bold-duotone", "blue"], supervisor: ["shield-user-bold-duotone", "lime"], operator: ["smartphone-bold-duotone", "teal"], customer: ["buildings-2-bold-duotone", "orange"] };
const roleGrid = () => `<div class="roles">${[["Motera office", ["owner", "sales", "pm", "purchase", "hr", "service"]], ["Site service app", ["supervisor", "operator"]], ["Customer portal", ["customer"]]].map(([g, rs]) => `<div class="role-g"><h4>${g}</h4><div>${rs.map(r => { const u = S.users.find(x => x.role === r); return `<button class="role ${S.role === r ? "on" : ""}" data-act="role" data-id="${r}">${ava(u.id)}<span><b>${esc(u.name)}</b><small>${esc(u.title)}</small></span>${ic("alt-arrow-right-linear", "go")}</button>`; }).join("")}</div></div>`).join("")}</div>`;

const login = () => `<main class="si"><section class="si-a"><div class="brand-row">${logo()}<b>Tevoren</b></div>
  <div><h1>From first enquiry to the daily logbook.</h1><p>${COMPANY.name}: water and wastewater plants, built and kept running. Office, plant team and customer all work on the same record.</p></div>
  <div class="si-t">${[["Enquiry", "tank"], ["Quotation", "dose"], ["Project", "filter"], ["Handover", "membrane"], ["Daily service", "out"]].map(([n, g]) => `<div>${glyph(g)}<span>${n}</span></div>`).join("")}</div></section>
  <section class="si-b"><div><h2>Who is signing in?</h2><p>Choose a person to open their view. Names and figures are made up, and there is no password.</p>${roleGrid()}</div></section></main>`;

/* office shell: flat labelled sidebar, quick actions on top, plain white page */
function officeShell(page, content) {
  const u = me(), al = alerts(), n = ROLES[S.role].nav, late = { tasks: S.tasks.filter(overdueTask).length, tickets: openTickets().length };
  const link = k => `<a class="nav-item ${page === k ? "active" : ""}" href="#/${k}" title="${NAV[k][0]}">${navIcon(k)}<span>${NAV[k][0]}</span>${late[k] ? `<em>${late[k]}</em>` : ""}</a>`;
  const groups = GROUPS.map(([head, keys]) => { const vis = keys.filter(k => n.includes(k)); return vis.length ? `${head ? `<div class="nav-h">${head}</div>` : ""}${vis.map(link).join("")}` : ""; }).join("");
  return `<div class="window ${UIS.menu ? "menu" : ""} ${UIS.slim ? "slim" : ""}">
  <aside class="side">
    <div class="brand"><a class="brand-id" href="#/home" title="Home">${logo()}<span><b>Tevoren</b><small>Motera office</small></span></a>
      <button class="side-toggle slim-b" data-act="slim" title="Collapse sidebar" aria-label="Collapse sidebar">${ic("sidebar-minimalistic-linear")}</button></div>
    <div class="side-acts"><button data-act="create" title="Create something new">${ic("add-circle-linear")}<span>Quick actions</span></button></div>
    <nav aria-label="Main">${groups}</nav>
    <button class="me" data-act="roles" title="Switch role">${ava(u.id)}<span><b>${esc(u.name)}</b><small>${esc(u.title)}</small></span>${ic("menu-dots-bold")}</button>
  </aside>
  <div class="veil" data-act="menu"></div>
  <main class="main"><header class="bar-top"><button class="icon-btn only-sm" data-act="menu" aria-label="Menu">${ic("hamburger-menu-linear")}</button>
    <button class="find-all" data-act="search">${ic("magnifer-linear")}<span>Search or jump to</span><kbd>Ctrl K</kbd></button>${recordName() ? `<nav class="crumbs" aria-label="Breadcrumb"><a href="#/${page}">${NAV[page]?.[0] || ""}</a>${ic("alt-arrow-right-linear")}<b>${esc(recordName())}</b></nav>` : `<span class="crumbs"></span>`}
    ${n.includes("sites") ? `<a class="now-on" href="#/sites"><i></i>Shift ${curShift()} running</a>` : ""}
    <button class="icon-btn only-sm" data-act="search" aria-label="Search">${ic("magnifer-linear")}</button><button class="icon-btn only-sm" data-act="create" aria-label="Create">${ic("add-circle-linear")}</button>
    <button class="icon-btn" data-act="bell" aria-label="Notifications">${ic("bell-linear")}${al.length ? `<em class="cnt">${al.length}</em>` : ""}</button></header><div class="view">${content}</div></main>
  </div>`;
}
const recordName = () => { const [p, id] = location.hash.replace("#/", "").split("/"); if (!id) return ""; const x = p === "customers" ? by("customers", id)?.name : p === "sales" ? by("leads", id)?.name : p === "projects" ? by("projects", id)?.code : p === "sites" ? by("sites", id)?.name : p === "tickets" ? by("tickets", id)?.no : ""; return x || ""; };
/* everything a role can create, in one place */
const creators = () => { const n = ROLES[S.role].nav; return [
  can("sales") && ["New enquiry", "Add a lead to the pipeline", "newLead", "users-group-two-rounded-bold-duotone"],
  can("task") && ["New task", "Assign work with a due date", "newTask", "checklist-minimalistic-bold-duotone"],
  can("request") && n.includes("inventory") && ["Material request", "Ask stores for items", "newRequest", "box-bold-duotone"],
  can("finance") && n.includes("finance") && ["New invoice", "Bill a project or plant", "newInvoice", "bill-list-bold-duotone"],
  can("finance") && n.includes("finance") && ["Record expense", "Cost against a project or plant", "expense", "wallet-money-bold-duotone"],
  can("service") && ["Log a complaint", "Write down a problem a customer phoned in", "newTicket", "chat-round-unread-bold-duotone"],
  can("sales") && n.includes("customers") && ["New customer", "Add a company without an enquiry", "newCust", "buildings-2-bold-duotone"],
  can("project") && ["New project", "Start work without a won enquiry", "newProject", "layers-bold-duotone"],
  can("service") && ["Onboard a plant", "Third-party operation and maintenance", "onboard", "waterdrops-bold-duotone"],
  can("hr") && n.includes("people") && ["New employee", "Add to the employee master", "newEmp", "user-id-bold-duotone"],
].filter(Boolean); };
A.create = () => {
  $("#modal")?.remove();
  const m = document.createElement("div"); m.id = "modal"; m.className = "scrim top";
  m.innerHTML = `<div class="modal menu-m"><div class="list">${creators().map(([t, d, a, i]) => `<button class="note" data-act="${a}">${tile(i)}<span><b>${t}</b><small>${d}</small></span></button>`).join("") || empty("Nothing to create for this role")}</div></div>`;
  $("#layer").append(m);
};
A.slim = () => { UIS.slim = !UIS.slim; $(".window")?.classList.toggle("slim", UIS.slim); };
A.mini = () => { UIS.mini = !UIS.mini; render(true); };
A.menu = () => { UIS.menu = !UIS.menu; $(".window")?.classList.toggle("menu", UIS.menu); };
A.go = h => { if (!ROLES[S.role].nav.includes(h.split("/")[0])) return toast("Your role does not have that screen", "bad"); closeDrawer(); $("#modal")?.remove(); location.hash = "#/" + h; };
A.search = () => {
  $("#modal")?.remove();
  const m = document.createElement("div"); m.id = "modal"; m.className = "scrim top";
  const records = [...S.customers.map(x => ["Customer", x.name, x.contact, "customers/" + x.id]), ...S.leads.map(x => ["Enquiry", x.name, x.requirement, "sales", x.id]), ...S.projects.map(x => ["Project", x.code + " " + x.name, cname(x.customer), "projects/" + x.id]), ...S.sites.map(x => ["Plant", x.name, x.type, "sites/" + x.id]), ...S.tickets.map(x => ["Ticket", x.no + " " + x.cat, cname(x.customer), "tickets/" + x.id]), ...S.items.map(x => ["Item", x.name, x.code, "inventory", x.id, "openItem"]), ...S.invoices.map(x => ["Invoice", x.no, cname(x.customer), "finance", x.id, "openInv"])].filter(r => ROLES[S.role].nav.includes(r[3].split("/")[0]));
  const actions = creators().map(([t, d, a]) => ["Create", t, d, "", "", a]);
  const pages = ROLES[S.role].nav.map(k => ["Go to", NAV[k][0], "", k]);
  const recent = (UIS.recent || []).filter(r => ROLES[S.role].nav.includes(r[3].split("/")[0])), all = [...records, ...pages, ...actions], start = [...recent, ...pages, ...actions];
  m.innerHTML = `<div class="modal search"><div class="s-in">${ic("magnifer-linear")}<input placeholder="Search records, pages or actions…" aria-label="Search"><kbd>Esc</kbd></div><div class="s-out"></div><div class="s-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><button type="button" data-act="keys">Keyboard shortcuts</button></div></div>`;
  $("#layer").append(m);
  let at = 0;
  const mark = () => $$(".s-out .note", m).forEach((b, i) => { b.classList.toggle("sel", i === at); if (i === at) b.scrollIntoView({ block: "nearest" }); });
  const run = q => { $(".s-out", m).innerHTML = (q ? all : start).filter(r => (r[0] + " " + r[1] + " " + r[2]).toLowerCase().includes(q.toLowerCase())).slice(0, q ? 9 : 99).map(r => `<button class="note" data-act="${r[5] || (r[0] === "Enquiry" ? "openLead" : "go")}" data-id="${r[4] || r[3]}"><span class="tag">${r[0]}</span><span><b>${esc(r[1])}</b><small>${esc(r[2])}</small></span></button>`).join("") || empty("No matching records"); at = 0; mark(); };
  const input = $("input", m);
  input.oninput = e => run(e.target.value);
  input.onkeydown = e => {
    const rows = $$(".s-out .note", m);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % (rows.length || 1); mark(); }
    if (e.key === "Enter") { e.preventDefault(); const b = rows[at]; if (b) { m.remove(); A[b.dataset.act](b.dataset.id, b); } }
  };
  run(""); input.focus();
};

/* ---------- list tools ---------- */
const cellValue = t => {
  const s = t.trim().replace(/[₹,]/g, ""), n = s.match(/^-?[\d.]+/);
  const d = s.match(/^(\d{1,2}) ([A-Z][a-z]{2})[a-z]*(?: (\d{2}))?/); if (d) return new Date(`${d[1]} ${d[2]} ${d[3] ? "20" + d[3] : new Date().getFullYear()}`).getTime();
  return n ? parseFloat(n[0]) * (/ Cr/.test(s) ? 1e7 : / L\b/.test(s) ? 1e5 : 1) : s.toLowerCase();
};
/* a task name sits in its bar when it fits, otherwise beside it */
function fitPlan() {
  $$(".plan-r button").forEach(b => { const s = $("span", b), room = b.parentElement.clientWidth - b.offsetLeft - b.offsetWidth, w = s.offsetWidth; b.classList.remove("after", "before"); if (w + 22 > b.offsetWidth) b.classList.add(w + 8 < room ? "after" : "before"); });
}
/* the top bar follows the page's scrollbar, so both share one right edge */
const fitBar = () => { const v = $(".view"); if (v) document.documentElement.style.setProperty("--sbw", v.offsetWidth - v.clientWidth + "px"); };
addEventListener("resize", () => { fitPlan(); fitBar(); });
function enhance() {
  fitPlan(); fitBar();
  $$(".view .card table, .cp .card table").forEach((table, i) => {
    if (table.closest(".quote")) return;
    const heads = $$("thead th", table), body = table.tBodies[0], rows = [...body.rows];
    rows.forEach(r => [...r.cells].forEach((td, k) => td.dataset.label = heads[k]?.textContent.trim() || ""));
    /* figures line up on the right, a lone button sits at the edge */
    heads.forEach((th, k) => {
      const cells = rows.map(r => r.cells[k]).filter(Boolean), said = cells.map(c => c.innerText.trim().split("\n")[0]).filter(x => x && x !== "–");
      const num = k && said.length && said.every(x => /^[₹+−-]*[\d,.]+ ?(Cr|L|k|%|h|d|days?|nos|kg)?$/i.test(x)), act = k && k === heads.length - 1 && !th.textContent.trim() && cells.some(c => $(".btn", c));
      if (num || act) [th, ...cells].forEach(c => c.classList.add("rt"));
    });
    const box = table.closest(".card"), key = location.hash + "|" + ($(".card-h h3", box)?.textContent || "") + "|" + i;
    heads.forEach((th, k) => {
      if (!th.textContent.trim() || rows.length < 2) return;
      th.classList.add("sortable");
      th.onclick = () => { const cur = UIS["s:" + key]; UIS["s:" + key] = { k, dir: cur?.k === k ? -cur.dir : 1 }; apply(); };
    });
    const apply = () => {
      const s = UIS["s:" + key], q = (UIS["q:" + key] || "").toLowerCase();
      if (s) rows.slice().sort((a, b) => { const x = cellValue(a.cells[s.k]?.innerText || ""), y = cellValue(b.cells[s.k]?.innerText || ""); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * s.dir; }).forEach(r => body.append(r));
      heads.forEach((th, k) => th.dataset.dir = s?.k === k ? (s.dir > 0 ? "up" : "down") : "");
      const cut = !q && !UIS["all:" + key] && rows.length > 20 ? 15 : 0;
      let shown = 0; [...body.rows].forEach(r => { const hit = r.textContent.toLowerCase().includes(q) && (!cut || shown < cut); r.hidden = !hit; shown += hit; });
      const count = table.parentElement.nextElementSibling;
      if (count?.classList.contains("count")) {
        count.textContent = shown === rows.length ? `${rows.length} records` : `${shown} of ${rows.length} records`; count.classList.toggle("more", !!cut);
        if (cut) { count.insertAdjacentHTML("beforeend", `<button type="button" class="link">Show all ${rows.length}</button>`); $("button", count).onclick = () => { UIS["all:" + key] = 1; apply(); }; }
      }
    };
    if (rows.length >= 4) {
      table.parentElement.insertAdjacentHTML("afterend", `<p class="count"></p>`);
      const head = $(".card-h", box);
      if (head && !$(".find", head)) {
        head.querySelector(".card-x").insertAdjacentHTML("afterbegin", `<label class="find">${ic("magnifer-linear")}<input type="search" placeholder="Search" aria-label="Search this list" value="${esc(UIS["q:" + key] || "")}"></label>`);
        $(".find input", head).oninput = e => { UIS["q:" + key] = e.target.value; apply(); };
      }
    }
    apply();
  });
  $$(".view .board").forEach(board => {
    const key = "b:" + location.hash;
    board.insertAdjacentHTML("beforebegin", `<div class="board-tools"><label class="find">${ic("magnifer-linear")}<input type="search" placeholder="Filter cards by name, person or plant" aria-label="Filter cards" value="${esc(UIS[key] || "")}"></label></div>`);
    const apply = () => { const q = (UIS[key] || "").toLowerCase(); $$(".kard", board).forEach(k => k.hidden = !(k.textContent + " " + ($(".ava", k)?.title || "")).toLowerCase().includes(q)); };
    $(".find input", board.previousElementSibling).oninput = e => { UIS[key] = e.target.value; apply(); };
    apply();
  });
}

/* router */
function render(soft) {
  applyPerms();
  const app = $("#app");
  if (!S.role) { document.body.className = "is-login"; app.innerHTML = login(); return; }
  const role = ROLES[S.role];
  let [page, id] = location.hash.replace("#/", "").split("/");
  if (!role.nav.includes(page)) { page = role.nav[0]; id = undefined; window.history.replaceState(null, "", "#/" + page); }
  const y = $(".view")?.scrollTop || 0;
  if (recordName() && !soft) UIS.recent = [["Recent", recordName(), NAV[page]?.[0] || "", page + "/" + id], ...(UIS.recent || []).filter(r => r[3] !== page + "/" + id)].slice(0, 4);
  const body = role.portal === "site" && !mySites().length ? `<div class="calm">${glyph("filter")}<h3>No plant assigned</h3><p>The service manager can add you to a shift under Service sites.</p></div>` : P[page](id);
  document.body.className = "is-" + role.portal + (soft ? " soft" : "");
  app.innerHTML = role.portal === "office" ? officeShell(page, body) : role.portal === "site" ? siteShell(page, body) : customerShell(page, body);
  fitOverlays();
  if (soft) { if ($(".view")) $(".view").scrollTop = y; } else { countUp(); }
  hideDenied(app); bindDrag(); enhance();
  $$(".plan-s", app).forEach(g => { const d = $(".now", g); if (d && g.scrollWidth > g.clientWidth) g.scrollLeft = d.getBoundingClientRect().left - g.getBoundingClientRect().left - g.clientWidth * .65; });
  $$(".seg, .path", app).forEach(g => { const on = $(".on", g); if (on && g.scrollWidth > g.clientWidth) g.scrollLeft = on.offsetLeft - g.offsetLeft - (g.clientWidth - on.offsetWidth) / 2; });
  $$("[data-act]:not(button):not(a):not(.veil)", app).forEach(x => x.tabIndex = 0);
  document.title = `${recordName() || $("h1, .ph-h", app)?.textContent || L(SNAV[page]?.[0] || "Sign in")} · Tevoren FlowOS`;
}
function countUp() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  $$("[data-count]").forEach(el => {
    const full = el.textContent, m = full.match(/^(\D*)([\d,.]+)(.*)$/); if (!m) return;
    const target = parseFloat(m[2].replace(/,/g, "")), dec = (m[2].split(".")[1] || "").length, t0 = performance.now();
    if (!target) return;
    const step = t => { const k = Math.min(1, (t - t0) / 800), v = target * (1 - Math.pow(1 - k, 4)); el.textContent = k === 1 ? full : m[1] + (m[2].includes(",") ? Math.round(v).toLocaleString("en-IN") : v.toFixed(dec)) + m[3]; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); setTimeout(() => el.textContent = full, 900);
  });
}
let bindDrag = () => {};

function boot() {
  document.addEventListener("click", e => {
    if (e.target.classList?.contains("scrim")) { e.target.id === "drawer" ? closeDrawer() : $("form", e.target) ? leaveForm() : e.target.remove(); return; }
    const el = e.target.closest("[data-act]");
    if (!el || !A[el.dataset.act]) return;
    e.preventDefault();
    if (e.detail > 1 && Date.now() - lastChange < 450) return; // the second half of a double click must not run the next step too
    if (!allowed(el.dataset.act)) return toast("Your role can't do this", "bad");
    A[el.dataset.act](el.dataset.id, el);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { if ($(".zoom")) $(".zoom").remove(); else if ($("#modal form")) leaveForm(); else A.close(); }
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[data-act]:not(button):not(a)")) { e.preventDefault(); e.target.click(); }
    if ((e.ctrlKey || e.metaKey) && e.key === "k" && S.role && ROLES[S.role].portal === "office") { e.preventDefault(); A.search(); }
  });
  addEventListener("hashchange", () => { UIS.menu = false; closeDrawer(); $("#modal")?.remove(); render(); });
  addEventListener("storage", e => { if (e.key === KEY) { const r = S.role; S = tidy(JSON.parse(e.newValue) || seed()); S.role = r; render(true); paintDrawer(); } });
  typeof autoRun === "function" && autoRun();
  render();
}
