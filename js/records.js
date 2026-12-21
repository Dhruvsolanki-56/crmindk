/* Customer and enquiry pages, the shared calendar, editing in place and keyboard shortcuts. Loaded after more.js. */
const sees = k => ROLES[S.role].nav.includes(k);
const owedOn = v => invDue(v);
const custOfSrc = id => (by("projects", id) || by("sites", id))?.customer;
const leadsOf = c => S.leads.filter(l => l.customer === c.id || l.name.toLowerCase() === c.name.toLowerCase());
const custLink = id => sees("customers") && by("customers", id) ? `<a class="link" href="#/customers/${id}">${esc(cname(id))}</a>` : esc(cname(id));
const isLive = t => !["Done", "Cancelled"].includes(t.status);

/* ---------- edit in place: click a value, type, press Enter ---------- */
const INL = {
  leads: { can: "sales", f: { line: ["Service line", "select", LINES], requirement: ["Requirement"], contact: ["Contact"], phone: ["Phone", "tel"], location: ["Location"], source: ["Source", "select", ["Website", "Referral", "Exhibition", "Field visit", "Direct enquiry"]], value: ["Expected value", "number"], followUp: ["Next follow-up", "date"], owner: ["Assigned to", "select", () => [["u2", uname("u2")], ["u1", uname("u1")]]] } },
  customers: { can: "sales", f: { contact: ["Contact"], phone: ["Phone", "tel"], email: ["Email", "email"], city: ["Location"], gst: ["GSTIN"], state: ["State", "select", STATES] } },
};
const inl = (coll, rec, k, show) => {
  const [label, type = "text", opt] = INL[coll].f[k], id = `${coll}:${rec.id}:${k}`, v = rec[k] ?? "";
  if (!can(INL[coll].can)) return `<div class="il"><small>${label}</small><span>${show || esc(v) || "–"}</span></div>`;
  if (UIS.inl !== id || type === "select" || type === "date") return `<button class="il" data-act="${type === "select" || type === "date" ? "inlPick" : "inl"}" data-id="${id}" title="Edit ${label.toLowerCase()}"><small>${label}</small><span class="${v === "" ? "none" : ""}">${show || esc(v) || "Add"}</span></button>`;
  const at = `class="il-in" data-k="${id}" onblur="inlSave(this)" onkeydown="if(event.key==='Enter'){event.preventDefault();inlSave(this);return}if(event.key==='Escape'){event.stopPropagation();UIS.inl='';render(true)}"`;
  return `<label class="il on"><small>${label}</small>${type === "select" ? `<select ${at} onchange="this.blur()">${(typeof opt === "function" ? opt() : opt).map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}" ${a === v ? "selected" : ""}>${esc(b)}</option>`; }).join("")}</select>` : `<input ${at} type="${type}" value="${esc(v)}">`}</label>`;
};
A.inlPick = (id, el) => {
  const [coll, rid, k] = id.split(":"), rec = by(coll, rid), [label, type, opt] = INL[coll].f[k], v = rec[k] ?? "";
  if (type === "date") return openCal(el, v, { min: today() }, d => inlApply(id, d), label);
  openList(el, (typeof opt === "function" ? opt() : opt).map(o => Array.isArray(o) ? o : [o, o]), v, d => inlApply(id, d), label);
};
A.inl = id => { UIS.inl = id; render(true); const i = $(".il-in"); i?.focus(); if (i?.type === "text") i.select(); };
function inlSave(el) { const id = el.dataset.k; if (UIS.inl !== id) return; UIS.inl = ""; inlApply(id, el.value.trim()); }
function inlApply(id, raw) {
  const [coll, rid, k] = id.split(":"), rec = by(coll, rid), [label, type] = INL[coll].f[k]; let v = String(raw).trim();
  if (type === "number") { if (!(+v > 0)) { toast(label + " must be above zero", "bad"); return render(true); } v = +v; }
  else if (!v && ["contact", "requirement", "followUp"].includes(k)) { toast(label + " can't be empty", "bad"); return render(true); }
  const no = type === "tel" && badPhone(v) ? "Enter a phone number with 10 digits" : type === "email" && badEmail(v) ? "Enter a full email address" : type === "date" && v < today() ? "Choose today or a later day" : String(v).length > 160 ? label + " is too long" : type === "number" && v > 1e11 ? label + " is too large" : "";
  if (String(rec[k] ?? "") === String(v)) return render(true);
  if (no) { toast(no, "bad"); return render(true); }
  rec[k] = v; commit("Changed " + label.toLowerCase(), rec.name, label + " saved");
}

/* ---------- write down a call, meeting or note ---------- */
const TOUCH = { note: ["Note", "pen-2-linear"], call: ["Call", "phone-linear"], meet: ["Meeting", "users-group-rounded-linear"], mail: ["Email", "letter-linear"] };
const composer = (coll, rec) => { const k = tab("touch", "call"); return `<form class="card cmp" onsubmit="logTouch(event,'${coll}','${rec.id}')"><div class="cmp-k">${Object.entries(TOUCH).map(([x, [n, i]]) => `<button type="button" class="${k === x ? "on" : ""}" data-act="touch" data-id="${x}" aria-pressed="${k === x}">${ic(i)}${n}</button>`).join("")}</div>
  <textarea name="t" rows="2" aria-label="What happened" placeholder="${{ note: "Write a note about", call: "What was said on the call with", meet: "What was agreed in the meeting with", mail: "What was the email to" }[k]} ${esc(rec.contact.split(" ")[0])}${k === "note" ? "" : "?"}"></textarea>
  <footer>${coll === "leads" && !["Won", "Lost"].includes(rec.stage) ? `<label>Next follow-up<input type="date" name="d" min="${today()}"></label>` : "<span></span>"}<button class="btn primary">Save</button></footer></form>`; };
A.touch = (k, el) => { UIS.touch = k; const f = el.closest("form"), t = f.elements.t.value; render(true); const n = $(".cmp textarea"); n.value = t; n.focus(); };
function logTouch(e, coll, id) {
  e.preventDefault(); const rec = by(coll, id), t = e.target.elements.t.value.trim(), d = e.target.elements.d?.value, k = tab("touch", "call");
  if (!t) { toast("Write a few words first", "bad"); return e.target.elements.t.focus(); }
  (rec.activities ||= []).unshift({ at: now(), by: me().id, kind: k, text: t }); if (d) rec.followUp = d;
  commit(`Logged ${k === "mail" ? "an email" : "a " + TOUCH[k][0].toLowerCase()}`, rec.name, d ? `Saved. Next follow-up ${fdate(d)}.` : "Saved");
}
A.logCall = () => { UIS.touch = "call"; const t = $(".cmp textarea"); t?.scrollIntoView({ block: "center" }); t?.focus(); };

/* ---------- one history made from every record ---------- */
const TK = { talk: "Conversations", money: "Money", work: "Projects", care: "Service" };
const talkEvents = (l, prefix) => (l.activities || []).map((a, i) => ({ at: a.at, k: "talk", by: a.by, rm: a.kind && mine(a.by) ? `${by("leads", l.id) ? "leads" : "customers"}:${l.id}:${i}` : "", i: TOUCH[a.kind]?.[1] || "pen-2-linear", t: (TOUCH[a.kind] && a.kind !== "note" ? TOUCH[a.kind][0] + " with " + l.contact : prefix || ""), s: a.text }));
function custEvents(c) {
  const ps = S.projects.filter(p => p.customer === c.id), ss = S.sites.filter(s => s.customer === c.id), out = [...talkEvents(c, "Note")];
  if (sees("sales")) leadsOf(c).forEach(l => { out.push(...talkEvents(l, l.requirement)); l.quotes.forEach(q => out.push({ at: q.date, k: "money", i: "document-text-linear", t: `Quotation v${q.v}, ${short(quoteTotal(q))}`, s: l.requirement, go: "sales/" + l.id })); });
  ps.forEach(p => { p.stages.filter(s => s.done).forEach(s => out.push({ at: s.done, k: "work", by: s.who || p.pm, i: "check-circle-linear", t: s.name + " finished", s: p.name, go: "projects/" + p.id })); out.push({ at: p.start, k: "work", by: p.pm, i: "flag-linear", t: "Project started", s: p.name, go: "projects/" + p.id }); if (p.handed) out.push({ at: p.handed, k: "work", by: p.pm, i: "flag-linear", t: "Plant handed over", s: p.name, go: "projects/" + p.id }); });
  if (sees("finance")) S.invoices.filter(v => v.customer === c.id).forEach(v => out.push({ at: v.issued, k: "money", i: "bill-list-linear", t: `${v.no}, ${short(invTotal(v))}`, s: `${v.desc}. ${paid(v)}${owedOn(v) && v.paid ? `, ${short(owedOn(v))} left` : ""}`, act: "openInv", id: v.id }));
  S.tickets.filter(t => t.customer === c.id).forEach(t => { out.push({ at: t.created, k: "care", i: "danger-circle-linear", t: "Complaint: " + t.cat.toLowerCase(), s: t.desc, go: sees("tickets") ? "tickets/" + t.id : "" }); if (t.closed) out.push({ at: t.closed, k: "care", i: "check-circle-linear", t: `Complaint closed${t.rating ? `, rated ${t.rating} of 5` : ""}`, s: t.feedback || t.cat, go: sees("tickets") ? "tickets/" + t.id : "" }); });
  (S.visits || []).filter(v => v.done && ss.some(s => s.id === v.site)).forEach(v => out.push({ at: v.date, k: "care", by: v.by, i: "map-point-linear", t: v.what, s: v.note, act: "report", id: v.id }));
  return out;
}
const history = (list, key) => {
  const f = tab(key, "all"), rows = list.filter(e => f === "all" || e.k === f).sort((a, b) => b.at.localeCompare(a.at)), kinds = Object.keys(TK).filter(k => list.some(e => e.k === k));
  const label = d => d.slice(0, 10) === today() ? "Today" : new Date(d.slice(0, 10) + "T00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" }), shown = UIS["all_" + key] ? rows : rows.slice(0, 12);
  let last = "";
  return `<section class="card hist"><header class="card-h"><h3>History</h3>${kinds.length > 1 ? tabs(key, [["all", "All"], ...kinds.map(k => [k, TK[k]])]) : ""}</header><div>${shown.map(e => { const m = label(e.at), h = m !== last ? `<h4>${m}</h4>` : ""; last = m; const body = `<i class="k-${e.k}">${ic(e.i)}</i><span>${e.t ? `<b>${whole(e.t)}</b>` : ""}<span>${esc(e.s || "")}</span></span><small>${e.by ? esc(uname(e.by).split(" ")[0]) + ", " : ""}${e.at.length > 10 ? ftime(e.at) : fdate(e.at)}${e.rm ? xBtn("delNote", e.rm, "Remove this note") : ""}</small>`; return h + (e.go || e.act ? `<button data-act="${e.act || "go"}" data-id="${e.id || e.go}">${body}</button>` : `<div>${body}</div>`); }).join("") || empty("Nothing here yet")}</div>${rows.length > shown.length ? `<button class="q-more" data-act="histAll" data-id="${key}">Show ${rows.length - shown.length} older</button>` : ""}</section>`;
};
A.histAll = k => { UIS["all_" + k] = true; render(true); };

/* ---------- everything with a date on it ---------- */
const CK = { task: "Tasks", call: "Follow-ups", visit: "Visits", money: "Payments", stage: "Stages", end: "Contracts", leave: "Leave" };
function dated() {
  const o = [];
  if (sees("tasks")) S.tasks.filter(isLive).forEach(t => o.push({ d: t.due, k: "task", t: t.title, s: refName(t.src), act: "task", id: t.id, who: t.who, c: custOfSrc(t.src), mv: "task:" + t.id, late: overdueTask(t) }));
  if (sees("sales")) openLeads().forEach(l => o.push({ d: l.followUp, k: "call", t: l.name, s: "Call " + l.contact, act: "openLead", id: l.id, who: l.owner, c: S.customers.find(c => leadsOf(c).includes(l))?.id, mv: "call:" + l.id, late: diff(l.followUp) < 0 }));
  if (sees("sites")) { (S.visits || []).filter(v => !v.done).forEach(v => o.push({ d: v.date, k: "visit", t: v.what, s: refName(v.site), act: "go", id: "sites/" + v.site, who: v.by, c: custOfSrc(v.site), mv: "visit:" + v.id })); S.sites.forEach(s => o.push({ d: s.contract.end, k: "end", t: "Contract ends", s: s.name, act: "go", id: "sites/" + s.id, c: s.customer })); }
  if (sees("finance")) S.invoices.filter(v => owedOn(v) > 0).forEach(v => o.push({ d: v.due, k: "money", t: `${short(owedOn(v))} due`, s: `${cname(v.customer)}, ${v.no}`, act: can("finance") ? "receipt" : "go", id: can("finance") ? v.id : "finance", c: v.customer, late: diff(v.due) < 0 }));
  if (sees("projects")) S.projects.filter(p => !p.handed).forEach(p => p.stages.filter(s => s.status !== "Done").forEach(s => o.push({ d: s.due, k: "stage", t: s.name, s: p.name, act: "go", id: "projects/" + p.id, who: s.who || p.pm, c: p.customer, late: diff(s.due) < 0 })));
  if (sees("people")) S.leaves.filter(l => l.status !== "Rejected").forEach(l => o.push({ d: l.from, k: "leave", t: uname(l.emp) + " away", s: l.why || "Leave", act: "go", id: "people", who: l.emp }));
  return o.sort((a, b) => a.d.localeCompare(b.d));
}
/* a code such as P-101 never breaks at its hyphen */
const whole = t => esc(t).replace(/-(?=\d)/g, "-\u2060");
const dateRow = e => `<button class="dr k-${e.k} ${e.late ? "late" : ""}" data-act="${e.act}" data-id="${e.id}"><i></i><span><b>${whole(e.t)}</b><small>${esc(e.s)}</small></span>${e.who ? ava(e.who, "sm") : ""}</button>`;
function moveDate(id, d) {
  const [k, x] = id.split(":"), set = { task: ["tasks", "due", "task"], call: ["leads", "followUp", "sales"], visit: ["visits", "date", "service"] }[k]; if (!set) return;
  const r = by(set[0], x); if (!can(set[2])) return toast("Your role can't move this", "bad"); if (r[set[1]] === d) return;
  if (d < today()) return toast("Choose today or a later day", "bad");
  r[set[1]] = d; if (k === "task" && r.start > d) r.start = d; UIS.cd = d;
  commit(`Moved to ${fdate(d)}`, r.title || r.name || r.what, `Moved to ${fdate(d)}`);
}
P.calendar = () => {
  const off = UIS.cm || 0, f = new Date(); f.setDate(1); f.setMonth(f.getMonth() + off); const month = iso(f).slice(0, 7), lead = (f.getDay() + 6) % 7, n = Math.ceil((lead + new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate()) / 7) * 7;
  const all = dated(), kind = tab("ck", "all"), list = all.filter(e => kind === "all" || e.k === kind), sel = UIS.cd || today(), kinds = Object.keys(CK).filter(k => all.some(e => e.k === k));
  const cells = Array.from({ length: n }, (_, i) => { const d = new Date(f); d.setDate(1 - lead + i); return iso(d); }), on = list.filter(e => e.d === sel), behind = list.filter(e => e.late && e.d < today());
  const title = new Date(sel + "T00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return `<div class="cal"><section class="card cal-m"><header><h1>${f.toLocaleDateString("en-IN", { month: "long" })} <em>${f.getFullYear()}</em></h1><div class="row"><button class="icon-btn" data-act="calGo" data-id="-1" aria-label="Previous month">${ic("alt-arrow-left-linear")}</button>${btn("Today", "calGo", "0", "sm")}<button class="icon-btn" data-act="calGo" data-id="1" aria-label="Next month">${ic("alt-arrow-right-linear")}</button></div></header>
    <div class="cal-k">${[["all", "Everything"], ...kinds.map(k => [k, CK[k]])].map(([k, l]) => `<button class="k-${k} ${kind === k ? "on" : ""}" data-act="tab" data-id="ck:${k}" aria-pressed="${kind === k}">${k === "all" ? "" : "<i></i>"}${l}</button>`).join("")}</div>
    <div class="cal-g"><div class="cal-w">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<span>${d}</span>`).join("")}</div>${cells.map(d => { const l = list.filter(e => e.d === d); return `<div class="cal-d ${d.slice(0, 7) !== month ? "out" : ""} ${d === today() ? "now" : ""} ${d === sel ? "sel" : ""}" data-drop="date:${d}"><button class="cal-n" data-act="calDay" data-id="${d}" aria-label="${fdate(d)}, ${plural(l.length, "item")}"><b>${+d.slice(8)}</b></button>${l.slice(0, l.length > 3 ? 2 : 3).map(e => `<button class="ev k-${e.k} ${e.late ? "late" : ""}" ${e.mv ? `draggable="true" data-drag="${e.mv}"` : ""} data-act="${e.act}" data-id="${e.id}" title="${esc(e.t)}, ${esc(e.s)}"><span>${whole(e.t)}</span></button>`).join("")}${l.length > 3 ? `<button class="ev-m" data-act="calDay" data-id="${d}">${l.length - 2} more</button>` : ""}</div>`; }).join("")}</div></section>
  <aside><section class="card"><header class="card-h"><h3>${sel === today() ? "Today" : title}</h3>${can("task") ? btn("Add task", "newTask", "", "sm") : ""}</header><div class="cal-a">${on.map(dateRow).join("") || `<p class="muted">Nothing planned${sel === today() ? " today" : ""}.</p>`}</div></section>
  ${behind.length ? `<section class="card"><header class="card-h"><h3>Running late</h3><p class="muted">${behind.length}</p></header><div class="cal-a">${behind.slice(0, UIS.behind ? 99 : 5).map(dateRow).join("")}</div>${behind.length > 5 && !UIS.behind ? `<button class="q-more" data-act="behind">Show ${behind.length - 5} more</button>` : ""}</section>` : ""}<p class="muted tip">Drag a task, follow-up or visit to another day to move it.</p></aside></div>`;
};
A.calGo = v => { UIS.cm = +v ? (UIS.cm || 0) + +v : 0; if (!+v) UIS.cd = today(); render(true); };
A.calDay = d => { UIS.cd = d; render(true); };
A.behind = () => { UIS.behind = true; render(true); };

/* ---------- customers ---------- */
const monoOf = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("");
const custState = c => { const t = openTickets().filter(x => x.customer === c.id), late = t.filter(slaState).length, od = total(S.invoices.filter(v => v.customer === c.id && paid(v) === "Overdue"), owedOn);
  return late ? ["bad", plural(late, "complaint") + " past target"] : t.length ? ["warn", plural(t.length, "open complaint")] : od && sees("finance") ? ["warn", short(od) + " overdue"] : ["ok", "All good"]; };
const custMoney = c => { const v = S.invoices.filter(x => x.customer === c.id), billed = total(v, invTotal), got = total(v, x => x.paid); return { v, billed, got, owed: billed - got, od: total(v.filter(x => paid(x) === "Overdue"), owedOn) }; };
function custList() {
  const max = Math.max(1, ...S.customers.map(c => custMoney(c).billed)), money = sees("finance"), pros = sees("sales") ? openLeads().filter(l => !S.customers.some(c => leadsOf(c).includes(l))).sort((a, b) => b.value - a.value) : [];
  const rows = S.customers.map(c => { const m = custMoney(c), ps = S.projects.filter(p => p.customer === c.id), ss = S.sites.filter(s => s.customer === c.id), deals = sees("sales") ? leadsOf(c).filter(l => !["Won", "Lost"].includes(l.stage)) : [], [tone, text] = custState(c), last = custEvents(c).filter(e => e.at.slice(0, 10) <= today()).sort((a, b) => b.at.localeCompare(a.at))[0];
    return `<a class="cu" href="#/customers/${c.id}"><div class="cu-a"><i class="mono">${monoOf(c.name)}</i><span><b>${esc(c.name)}</b><small>${esc(c.contact)}, ${esc(c.city || "")}</small></span></div>
    <ul>${[...ps.filter(p => !p.handed).map(p => [p.name, Math.round(progress(p)) + "% built", progress(p)]), ...ss.map(s => [s.name, Math.round(logHealth(s.id)) + "% logbooks on time", logHealth(s.id)]), ...deals.map(l => [l.requirement, l.stage + ", " + short(l.value), openStages.indexOf(l.stage) / 6 * 100])].slice(0, 3).map(([a, b, p]) => `<li><span>${esc(a)}</span><small>${esc(b)}</small><u><i style="width:${p}%"></i></u></li>`).join("") || `<li><span>${ps.length ? esc(ps[0].name) : "No open work"}</span><small>${ps.length ? "Handed over" : ""}</small></li>`}</ul>
    ${money ? `<div class="cu-m"><strong>${short(m.billed)}</strong><small>billed${m.owed ? `, <em class="${m.od ? "late" : ""}">${short(m.owed)} to pay</em>` : m.billed ? ", all paid" : " so far"}</small><u style="width:${Math.max(12, m.billed / max * 100)}%"><i style="flex:${m.got}"></i>${m.owed ? `<i class="o" style="flex:${m.owed}"></i>` : ""}</u></div>` : ""}
    <div class="cu-s"><span class="sta ${tone}">${text}</span><small>${last ? `Last: ${esc(last.t || last.s)}, ${fdate(last.at.slice(0, 10))}` : "No contact yet"}</small></div></a>`; }).join("");
  return head("Customers", `${plural(S.customers.length, "customer")}${money ? `, ${short(total(S.customers, c => custMoney(c).billed))} billed in six months` : ""}.`, can("sales") ? btn("New customer", "newCust") + btn("New enquiry", "newLead", "", "primary") : "") + `<section class="card cus ${money ? "" : "no-m"}">${rows}</section>${pros.length ? `<h4 class="sec">Not customers yet</h4><section class="pros">${pros.map(l => `<button data-act="openLead" data-id="${l.id}"><i class="mono">${monoOf(l.name)}</i><span><b>${esc(l.name)}</b><small>${esc(l.requirement)}</small></span><strong>${short(l.value)}</strong></button>`).join("")}</section>` : ""}`;
}
function custPage(c) {
  const m = custMoney(c), money = sees("finance"), ps = S.projects.filter(p => p.customer === c.id), ss = S.sites.filter(s => s.customer === c.id), deals = sees("sales") ? leadsOf(c).filter(l => !["Won", "Lost"].includes(l.stage)) : [], [tone, text] = custState(c);
  const rated = [...S.tickets.filter(t => t.customer === c.id && t.rating), ...(S.visits || []).filter(v => v.rating && ss.some(s => s.id === v.site))], next = dated().filter(e => e.c === c.id && e.d >= today()).slice(0, 5), first = [...ps.map(p => p.start), ...ss.map(s => s.contract.start)].sort()[0];
  const figs = [money && ["Billed", short(m.billed), m.owed ? `${short(m.owed)} still to pay` : m.billed ? "All paid" : "Nothing billed yet", m.od], ["Work open", ps.filter(p => !p.handed).length + deals.length, [ps.some(p => !p.handed) && plural(ps.filter(p => !p.handed).length, "project"), deals.length && plural(deals.length, "enquiry").replace("enquirys", "enquiries")].filter(Boolean).join(", ") || "Nothing running"], ["Plants we run", ss.length, ss.length ? `${Math.round(total(ss, s => logHealth(s.id)) / ss.length)}% logbooks on time` : "None yet"], ["Rating", rated.length ? (total(rated, r => r.rating) / rated.length).toFixed(1) : "–", rated.length ? `from ${plural(rated.length, "review")}` : "Not rated yet"]].filter(Boolean);
  const work = [...ps.map(p => ["projects/" + p.id, p.name, p.handed ? "Handed over " + fdate(p.handed) : (p.stages.find(s => s.status === "Active")?.name || "Handover") + ", " + Math.round(progress(p)) + "%", progress(p), "projects"]), ...ss.map(s => ["sites/" + s.id, s.name, "Contract until " + fdate(s.contract.end), logHealth(s.id), "sites"]), ...deals.map(l => ["sales/" + l.id, l.requirement, `${l.stage}, ${short(l.value)}`, openStages.indexOf(l.stage) / 6 * 100, "sales"])].filter(w => sees(w[4]));
  return `<a class="back" href="#/customers">${ic("alt-arrow-left-linear")}All customers</a><div class="cp2"><aside><section class="card id"><i class="mono xl">${monoOf(c.name)}</i><h1>${esc(c.name)}</h1><p><span class="sta ${tone}">${text}</span></p>${first ? `<p class="muted">With Tevoren since ${new Date(first + "T00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>` : ""}<div class="row">${c.phone ? `<a class="btn" href="tel:${esc(c.phone.replace(/\s/g, ""))}">Call</a>` : ""}${btn("Log a call", "logCall", "", "primary")}</div>
    <div class="ils">${["contact", "phone", "email", "city", "gst", "state"].map(k => inl("customers", c, k)).join("")}</div>${delBtn("customers", c.id, "sm", "Delete customer")}</section>
    <section class="card"><header class="card-h"><h3>Coming up</h3></header><div class="cal-a">${next.map(e => dateRow(e).replace("<i></i>", `<time>${fdate(e.d).split(" ").slice(0, 2).join("<small>").concat("</small>")}</time>`)).join("") || `<p class="muted">Nothing planned with this customer.</p>`}</div></section></aside>
  <div><section class="card figs">${figs.map(([l, v, s, bad]) => `<div><small>${l}</small><strong>${v}</strong><span class="${bad ? "late" : ""}">${s}</span></div>`).join("")}</section>
    ${work.length ? `<section class="works">${work.map(([go, n, s, p]) => `<a href="#/${go}"><b>${esc(n)}</b><small>${esc(s)}</small><u><i style="width:${p}%"></i></u></a>`).join("")}</section>` : ""}${composer("customers", c)}${history(custEvents(c), "h_" + c.id)}</div></div>`;
}
P.customers = id => by("customers", id) ? custPage(by("customers", id)) : custList();

/* ---------- enquiry page: where it stands, what to do next, what was said ---------- */
function nextStep(l) {
  const q = l.quotes.at(-1), n = -diff(l.followUp), name = l.contact.split(" ")[0], to = openStages[openStages.indexOf(l.stage) + 1];
  if (l.converted) return ["This enquiry is now live work", refName(l.converted), btn("Open " + (by("projects", l.converted) ? "project" : "plant"), "go", (by("projects", l.converted) ? "projects/" : "sites/") + l.converted, "primary")];
  if (l.stage === "Lost") return ["This enquiry was lost", l.lostReason, btn("Open it again", "toStage", l.id + ":Contacted")];
  if (l.stage === "Won") return ["Won. Turn it into work", "Customer, scope and value carry over, with nothing to type again.", btn("Create project", "toProject", l.id, "primary") + btn("Service contract", "toContract", l.id)];
  if (q?.status === "approval") return S.role === "owner" ? ["Check the price and approve it", `Version ${q.v} is ${short(quoteTotal(q))} with a ${q.margin}% margin.`, btn("Approve quotation", "approveQ", l.id, "primary") + btn("Change it", "quote", l.id)] : ["Waiting for Rajiv to approve the price", `Version ${q.v}, ${short(quoteTotal(q))}.`, btn("Change it", "quote", l.id)];
  if (n >= 0) return [`Call ${name}${n ? `, it is ${plural(n, "day")} late` : " today"}`, q ? `The ${short(quoteTotal(q))} quotation is approved and waiting for an answer.` : l.requirement, btn("Log the call", "logCall", "", "primary") + (q?.status === "approved" ? btn("Customer accepted", "win", l.id) : btn("Change the date", "inl", `leads:${l.id}:followUp`))];
  if (q?.status === "approved") return [`Get ${name}'s answer on the price`, `Version ${q.v}, ${short(quoteTotal(q))}. Next call ${fdate(l.followUp)}.`, btn("Customer accepted", "win", l.id, "primary") + btn("Log a call", "logCall")];
  if (!l.survey && openStages.indexOf(l.stage) >= 2) return ["Record the site survey", "The price depends on inlet water, flow and space.", btn("Add survey", "survey", l.id, "primary") + btn("Make quotation", "quote", l.id)];
  if (l.survey && !q) return ["Make the quotation", "The survey is done, so the cost can be worked out.", btn("Make quotation", "quote", l.id, "primary")];
  return [`Next call is ${fdate(l.followUp)}`, "Move it along once the customer agrees.", to ? btn("Move to " + to, "leadNext", l.id, "primary") : ""];
}
function leadPage(l) {
  const at = openStages.indexOf(l.stage), q = l.quotes.at(-1), edit = can("sales"), [t, s, b] = nextStep(l), cust = S.customers.find(c => leadsOf(c).includes(l));
  const ev = [...talkEvents(l), ...l.quotes.map(x => ({ at: x.date, k: "money", i: "document-text-linear", t: `Quotation v${x.v}, ${short(quoteTotal(x))}`, s: x.items.map(i => i.d).join(", ") }))];
  return `<a class="back" href="#/sales">${ic("alt-arrow-left-linear")}All enquiries</a><div class="page-h lp-h"><div><h1>${esc(l.name)}</h1><p>${esc(l.requirement)}${cust && sees("customers") ? `. <a class="link" href="#/customers/${cust.id}">Existing customer</a>` : ""}</p></div><strong>${short(l.value)}</strong></div>
  <nav class="path ${l.stage === "Lost" ? "lost" : ""}" aria-label="Stage">${openStages.map((x, i) => `<button class="${i < at ? "done" : i === at ? "on" : ""}" ${edit && !l.converted ? `data-act="toStage" data-id="${l.id}:${x}"` : "disabled"} ${i === at ? 'aria-current="step"' : ""}>${x}</button>`).join("")}</nav>
  <div class="lp"><div><section class="nx"><div><small>Next step</small><h2>${esc(t)}</h2><p>${esc(s || "")}</p></div>${edit || l.converted ? `<div class="row wrap">${b}</div>` : ""}</section>${edit ? composer("leads", l) : ""}${history(ev, "h_" + l.id)}</div>
  <aside><section class="card"><header class="card-h"><h3>Details</h3>${edit && !["Won", "Lost"].includes(l.stage) ? btn("Mark as lost", "lose", l.id, "sm") : ""}</header><div class="ils">${inl("leads", l, "contact")}${inl("leads", l, "phone")}${inl("leads", l, "value", inr(l.value))}${inl("leads", l, "followUp", ["Won", "Lost"].includes(l.stage) ? fdate(l.followUp) : due(l.followUp))}${inl("leads", l, "line")}${inl("leads", l, "requirement")}${inl("leads", l, "location")}${inl("leads", l, "source")}${inl("leads", l, "owner", person(l.owner))}</div></section>
  <section class="card qd"><header class="card-h"><h3>Quotation${q ? ` v${q.v}` : ""}</h3>${q ? badge(q.status) : ""}</header>${q ? `<ul>${q.items.map(i => `<li><span>${esc(i.d)}</span><b>${inr(i.q * i.c)}</b></li>`).join("")}<li class="m"><span>Margin, ${q.margin}%</span><b>${inr(quoteTotal(q) - quoteCost(q))}</b></li></ul><div class="qd-t"><span>Price</span><strong>${inr(quoteTotal(q))}</strong></div>${l.quotes.length > 1 ? `<p class="muted">Earlier: ${l.quotes.slice(0, -1).map(x => `v${x.v} ${inr(quoteTotal(x))}`).join(", ")}</p>` : ""}<div class="row wrap">${edit && !l.converted ? btn("Revise", "quote", l.id, "sm") : ""}${btn("Print", "printQuote", l.id, "sm", "printer-bold-duotone")}</div>` : `<p class="muted">No price yet.</p>${edit ? `<div class="row">${btn("Make quotation", "quote", l.id, "sm")}</div>` : ""}`}</section>
  <section class="card"><header class="card-h"><h3>Site survey</h3>${edit ? btn(l.survey ? "Edit" : "Add", "survey", l.id, "sm") : ""}</header><p class="sv">${l.survey ? esc(l.survey) : `<span class="muted">Not done yet.</span>`}</p></section>
  <section class="card"><header class="card-h"><h3>Documents</h3>${edit ? btn("Add", "leadDoc", l.id, "sm") : ""}</header>${l.docs?.length ? docList(l.docs.map(d => ({ ...d, from: "Enquiry document" })), "", edit && !l.converted ? "leads:" + l.id : "") : `<p class="sv muted">No documents yet.</p>`}</section>${delBtn("leads", l.id, "sm", "Delete enquiry")}</aside></div>`;
}
A.toStage = v => { const i = v.indexOf(":"); moveLead(v.slice(0, i), v.slice(i + 1)); };
const salesBoard = P.sales;
P.sales = id => by("leads", id) ? leadPage(by("leads", id)) : salesBoard();
A.lead = A.openLead = id => { closeDrawer(); $("#modal")?.remove(); location.hash = "#/sales/" + id; };

/* quick filters above the sales board and list */
const SF = { all: ["All", () => true], call: ["To call now", l => openLeads().includes(l) && diff(l.followUp) <= 0], ok: ["Waiting for approval", l => l.quotes.at(-1)?.status === "approval"], big: ["Above ₹30 L", l => l.value >= 3e6], idle: ["No quotation yet", l => openLeads().includes(l) && !l.quotes.length] };
const salesPick = l => SF[tab("sf", "all")][1](l);
const salesChips = () => `<div class="chipsf">${Object.entries(SF).map(([k, [n, f]]) => `<button class="${tab("sf", "all") === k ? "on" : ""}" data-act="tab" data-id="sf:${k}" aria-pressed="${tab("sf", "all") === k}">${n}<em>${S.leads.filter(f).length}</em></button>`).join("")}</div>`;

/* ---------- keyboard ---------- */
const KEYS = { h: "home", c: "customers", k: "calendar", s: "sales", p: "projects", t: "tasks", i: "inventory", v: "sites", q: "tickets", f: "finance", e: "people", a: "analytics" };
let gAt = 0;
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || !S?.role || ROLES[S.role].portal !== "office" || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $("#modal")) return;
  if (Date.now() - gAt < 1200 && KEYS[e.key]) { gAt = 0; if (sees(KEYS[e.key])) { e.preventDefault(); A.go(KEYS[e.key]); } return; }
  if (e.key === "g") gAt = Date.now();
  else if (e.key === "/") { e.preventDefault(); A.search(); }
  else if (e.key === "n") { e.preventDefault(); A.create(); }
  else if (e.key === "?") A.keys();
});
A.keys = () => {
  $("#modal")?.remove(); const m = document.createElement("div"); m.id = "modal"; m.className = "scrim";
  const row = (k, t) => `<div><span>${t}</span><span>${k.split(" ").map(x => `<kbd>${x}</kbd>`).join("")}</span></div>`;
  m.innerHTML = `<div class="modal"><header class="dr-h"><div><h2>Keyboard shortcuts</h2></div><button class="icon-btn" data-act="close" aria-label="Close">${X}</button></header><div class="keys">${row("/", "Search")}${row("N", "Add something new")}${row("Esc", "Close")}${Object.entries(KEYS).filter(([, p]) => sees(p)).map(([k, p]) => row("G " + k.toUpperCase(), NAV[p][0])).join("")}</div></div>`; $("#layer").append(m);
};
