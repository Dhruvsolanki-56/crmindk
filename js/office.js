/* Home, sales, projects, tasks */

/* ---------- charts (single series, hover titles, direct labels) ---------- */
const hbars = (rows, fmt = v => v) => { const max = Math.max(1, ...rows.map(r => r[1])); return `<div class="hbars">${rows.map(([l, v]) => `<div title="${esc(l)}: ${fmt(v)}"><span>${esc(l)}</span><span class="track"><i style="width:${v / max * 100}%"></i></span><b>${fmt(v)}</b></div>`).join("")}</div>`; };
const columns = (rows, fmt = v => v) => { const max = Math.max(1, ...rows.map(r => r[1])); return `<div class="cols">${rows.map(([l, v]) => `<div title="${esc(l)}: ${fmt(v)}"><b>${fmt(v)}</b><i style="height:${Math.max(3, v / max * 100)}%"></i><span>${esc(l)}</span></div>`).join("")}</div>`; };

/* ---------- home ---------- */
const lastMonths = n => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (n - 1 - i)); return [iso(d).slice(0, 7), d.toLocaleDateString("en-IN", { month: "short" })]; });
const niceStep = peak => { const raw = Math.max(1, peak) / 4, mag = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].find(m => m * mag >= raw) * mag; };
const ticks = step => [4, 3, 2, 1, 0].map(t => `<span class="tick" style="top:${(4 - t) * 25}%">${t ? short(step * t).replace(/\.0+ /, " ") : "0"}</span>`).join("");
/* quiet hatched columns, one picked out: rows are {l, a: filled, t: whole, flag, tip} */
function pickBars(rows, at, scale) {
  const step = scale || niceStep(Math.max(...rows.map(r => r.t))), max = step * 4;
  return `<div class="pb"><div class="plot">${scale ? "" : ticks(step)}<div class="pb-r">${rows.map((r, i) => `<button class="${at === i ? "on" : ""}" data-act="month" data-id="${i}" aria-pressed="${at === i}" aria-label="${esc(r.l)}: ${esc(r.tip)}" title="${esc(r.tip)}"><u style="height:${Math.max(2, r.t / max * 100)}%"><i style="height:${r.t ? r.a / r.t * 100 : 0}%"></i>${at === i ? `<b>${r.flag}</b>` : ""}</u></button>`).join("")}</div></div><div class="months">${rows.map((r, i) => `<span class="${at === i ? "on" : ""}">${esc(r.l)}</span>`).join("")}</div></div>`;
}
A.month = i => { UIS.month = +i; render(true); };
A.day = i => { UIS.day = +i; render(true); };
const panel = (title, side, body, cls = "") => `<section class="card ${cls}"><header class="card-h"><h3>${title}</h3><div class="card-x">${side}</div></header>${body}</section>`;
const lead = (big, note) => `<div class="lead"><strong>${big}</strong><span>${note}</span></div>`;
const key = (a, b) => `<p class="key"><span>${a}</span><span class="lite">${b}</span></p>`;
/* each block is as wide as its share; rows are [label, amount, shown] */
const blocks = rows => `<div class="blk">${rows.map((r, i) => r[1] ? `<i class="b${i % 6}" style="flex:${r[1]}" title="${esc(r[0])}: ${r[2] ?? r[1]}"></i>` : "").join("")}</div><ul class="blk-l">${rows.map((r, i) => `<li><i class="b${i % 6}"></i><span>${esc(r[0])}</span><b>${r[2] ?? r[1]}</b></li>`).join("")}</ul>`;
const SHIFT_TONE = { Late: "late", Exception: "bad", Missed: "miss" };
const shiftStrip = (id, n = 10) => { const logs = logsFor(id).slice(0, n).reverse(); return `<div class="shifts">${logs.map(l => `<i class="${SHIFT_TONE[l.status] || ""}" title="${fdate(l.date)}, shift ${l.shift}: ${esc(l.status)}"></i>`).join("")}</div><small class="cap"><span>${logs.length ? `Last ${logs.length} shifts` : "No shifts logged yet"}</span><span>${Math.round(logHealth(id))}% on time</span></small>`; };
/* collections by month, one month picked out */
function monthMoney() {
  const add = (l, k) => l.reduce((a, x) => a + x[k], 0);
  const rows = lastMonths(6).map(([k, l]) => { const v = S.invoices.filter(x => x.issued.slice(0, 7) === k), a = add(v, "paid"), t = add(v, "amount"); return { l, a, t, flag: short(a), tip: `Collected ${short(a)} of ${short(t)} billed` }; });
  const at = Math.min(UIS.month ?? 4, 5), r = rows[at], b = rows[at - 1];
  return { rows, at, r, b, d: b?.a ? Math.round((r.a - b.a) / b.a * 100) : null };
}
function collections() {
  const { rows, at, r, d } = monthMoney();
  return panel("Collections", key("Collected", "Still unpaid"), lead(short(r.a), `${d === null ? "" : `<em class="${d < 0 ? "bad" : "ok"}">${d < 0 ? "↓" : "↑"} ${Math.abs(d)}%</em>`}collected in ${r.l}, of ${short(r.t)} billed`) + pickBars(rows, at), "main-c");
}
/* a thin bar split by share */
const mini = rows => `<div class="mini">${rows.map(([n, v, c]) => v > 0 ? `<i class="${c}" style="flex:${v}" title="${n}: ${v > 999 ? short(v) : v}"></i>` : "").join("")}</div>`;
const GENERIC = /^(Document needs approval|Leave needs approval|New task for you|Task due soon|Task overdue|Follow-up due|Low stock|Contract renewal|Quotation needs approval)$/;
P.home = () => {
  const u = me(), al = alerts(), h = new Date().getHours(), has = k => ROLES[S.role].nav.includes(k), sum = (l, f) => l.reduce((a, x) => a + f(x), 0), share = (a, b) => b ? Math.round(a / b * 100) : 0;
  const open = S.leads.filter(l => !["Won", "Lost"].includes(l.stage)), active = S.projects.filter(p => !p.handed), late = S.tasks.filter(overdueTask).length, urgent = al.filter(a => a.tone === "bad");
  const owed = v => invDue(v), owedAll = sum(S.invoices, owed), od = sum(S.invoices.filter(v => paid(v) === "Overdue"), owed), value = sum(open, l => l.value), quoted = sum(open.filter(l => ["Quotation", "Negotiation"].includes(l.stage)), l => l.value);
  const mine = S.tasks.filter(t => t.who === u.id && !["Done", "Cancelled"].includes(t.status)), breach = openTickets().filter(slaState).length, review = S.logs.filter(l => l.status === "Exception").length, low = lowStock().length, asked = S.requests.filter(r => r.status === "Requested").length;
  const link = (go, label) => has(go) ? `<a class="link" href="#/${go}">${label}</a>` : "";

  /* four figures: the first one leads */
  const figures = [
    has("finance") && ["To collect", short(owedAll), od ? share(od, owedAll) + "%" : "0%", "overdue", od ? "bad" : "ok", "finance", mini(AGES.map((a, i) => [a[1], sum(S.invoices.filter(v => owed(v) > 0 && ageOf(v) === i), owed), "a" + i]))],
    has("sales") && ["Open pipeline", short(value), share(quoted, value) + "%", "already quoted", "ok", "sales", `<div class="mini-c">${openStages.slice(0, 6).map(s => [s, sum(open.filter(l => l.stage === s), l => l.value)]).map(([s, v], i, all) => `<i title="${s}: ${short(v)}" style="height:${Math.max(8, v / Math.max(1, ...all.map(x => x[1])) * 100)}%"></i>`).join("")}</div>`],
    has("projects") && ["Active projects", active.length, late || "None", late ? "tasks late" : "late", late ? "bad" : "ok", "projects", active.slice(0, 2).map(p => `<div class="segs" title="${esc(p.name)}">${p.stages.map(s => `<i class="${s.status}"></i>`).join("")}</div>`).join("")],
    has("sites") && ["Logbooks on time", Math.round(logHealth()) + "%", review || "None", "to review", review ? "warn" : "ok", "sites", `<div class="shifts">${S.logs.slice().sort((a, b) => (b.date + b.shift).localeCompare(a.date + a.shift)).slice(0, 12).reverse().map(l => `<i class="${SHIFT_TONE[l.status] || ""}" title="${esc(refName(l.site))}, ${fdate(l.date)} shift ${l.shift}: ${l.status}"></i>`).join("")}</div>`],
    has("tickets") && ["Open complaints", openTickets().length, breach || "None", "past target", breach ? "bad" : "ok", "tickets", mini([["Past target", breach, "a4"], ["In time", openTickets().length - breach, "a0"]])],
    has("inventory") && ["Low stock items", low, asked || "None", "requests waiting", asked ? "warn" : "ok", "inventory", mini([["Low", low, "a4"], ["Enough", S.items.length - low, "a0"]])],
    has("inventory") && ["Open orders", S.pos.filter(p => p.status !== "Received").length, S.pos.filter(p => p.status === "Received").length, "received", "ok", "inventory", mini([["Received", S.pos.filter(p => p.status === "Received").length, "a0"], ["On order", S.pos.filter(p => p.status !== "Received").length, "a1"]])],
    has("people") && ["Attendance to approve", S.attendance.filter(a => !a.approved).length, share(S.attendance.filter(a => a.approved).length, S.attendance.length) + "%", "approved", "ok", "people", mini([["Approved", S.attendance.filter(a => a.approved).length, "a0"], ["Waiting", S.attendance.filter(a => !a.approved).length, "a1"]])],
    (has("tickets") || has("people")) && ["Contracts to renew", renewals().length, S.sites.length, "plants in service", "ok", has("sites") ? "sites" : "finance"],
    ["My open tasks", mine.length, S.tasks.filter(t => t.who === u.id && t.status === "Done").length, "finished", "ok", "tasks"],
  ].filter(Boolean).slice(0, 4).map(([l, v, p, s, tone, go, viz]) => `<a class="stat" href="#/${go}"><span>${l}</span><strong data-count>${v}</strong><small><em class="${tone}">${p}</em><i>${s}</i></small><div class="viz">${viz || ""}</div></a>`).join("");

  /* one main chart, chosen by what the role looks after */
  let main;
  const chart = (title, big, note, legend, rows, at, scale) => panel(title, legend, lead(big, note) + pickBars(rows, at, scale), "main-c");
  if (has("finance")) main = collections();
  else if (has("sales")) {
    const rows = openStages.slice(0, 6).map(s => { const l = open.filter(x => x.stage === s), v = sum(l, x => x.value); return { l: s, a: v, t: v, n: l.length, flag: short(v), tip: `${l.length} deals worth ${short(v)}` }; });
    const at = Math.min(UIS.month ?? rows.reduce((m, r, i) => r.a > rows[m].a ? i : m, 0), 5), r = rows[at];
    main = chart("Pipeline by stage", short(r.a), `${r.n} deal${r.n === 1 ? "" : "s"} at ${r.l.toLowerCase()}`, link("sales", "Open board"), rows, at);
  } else if (has("sites")) {
    const seen = [...new Set(S.logs.map(l => l.date))].sort().slice(-6), days = seen.length ? seen : [today()], rows = days.map(d => { const l = S.logs.filter(x => x.date === d), a = l.filter(x => !["Missed", "Late"].includes(x.status)).length; return { l: fdate(d), a, t: l.length, flag: `${a} of ${l.length}`, tip: `${a} of ${l.length} logs on time` }; });
    const at = Math.min(UIS.month ?? rows.length - 1, rows.length - 1), r = rows[at];
    main = chart("Shift logbooks", `${r.a} of ${r.t}`, `logs on time on ${r.l}`, key("On time", "Late or missed"), rows, at, Math.max(1, ...rows.map(x => x.t)) / 3.4);
  } else main = panel("Stock against reorder level", link("inventory", "Open stores"), `<div class="stock">${S.items.map(i => { const q = i.stock.Store || 0, under = q <= i.reorder; return `<div><span>${esc(i.name)}</span><u><i class="${under ? "low" : ""}" style="width:${Math.min(100, q / (i.reorder || 1) * 50)}%"></i></u><b>${q} ${esc(i.unit)}</b></div>`; }).join("")}</div><p class="foot-n">The line marks the reorder level.</p>`, "main-c");

  /* blocks: each piece is as wide as its share */
  const mix = has("finance") && has("sales") ? { title: "Pipeline", go: "sales", big: short(value), note: `${open.length} open enquiries`, rows: [["Enquiry", ["New", "Contacted", "Qualified"]], ["Site survey", ["Technical"]], ["Quotation", ["Quotation"]], ["Negotiation", ["Negotiation"]]].map(([l, s]) => { const x = open.filter(y => s.includes(y.stage)), v = sum(x, y => y.value); return [l, v, short(v)]; }) }
    : { title: "Tasks", go: "tasks", big: S.tasks.length, note: late ? `<span class="late">${late} late</span>` : "All on time", rows: ["To do", "In progress", "In review", "Blocked", "Done"].map(s => { const n = S.tasks.filter(t => t.status === s).length; return [s, n, n]; }) };
  const mixed = panel(mix.title, link(mix.go, "Open"), lead(mix.big, mix.note) + blocks(mix.rows), "mix");

  /* the week ahead, from dates already on the records */
  const dated = [
    ...S.tasks.filter(t => !["Done", "Cancelled"].includes(t.status)).map(t => [t.due, t.title, "Task due", "tasks"]),
    ...(has("sales") ? open.map(l => [l.followUp, l.name, "Follow-up", "sales"]) : []),
    ...(has("finance") ? S.invoices.filter(v => owed(v) > 0).map(v => [v.due, cname(v.customer), `${v.no} due, ${short(owed(v))}`, "finance"]) : []),
    ...(has("projects") ? active.flatMap(p => p.stages.filter(s => s.status !== "Done").map(s => [s.due, `${s.name}, ${p.name}`, "Stage target", "projects/" + p.id])) : []),
    ...(has("sites") ? S.sites.map(s => [s.contract?.end, s.name, "Contract ends", "sites/" + s.id]) : []),
  ];
  const week = Array.from({ length: 7 }, (_, i) => { const d = day(i), at = new Date(d + "T00:00"); return { i, n: at.getDate(), w: at.toLocaleDateString("en-IN", { weekday: "narrow" }), full: i ? at.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "Today", list: dated.filter(x => x[0] === d) }; });
  const chosen = week[UIS.day ?? Math.max(0, week.findIndex(d => d.list.length))], next = week.filter(d => d.i > chosen.i).flatMap(d => d.list.map(x => [d, x]));
  const entry = (when, [, t, s, go]) => `<a href="#/${go}"><i></i><span><b>${esc(t)}</b><small>${esc(s)} · ${when}</small></span></a>`;
  const agenda = panel("This week", "", `<div class="wk">${week.map(d => `<button class="${d === chosen ? "on" : ""} ${d.list.length ? "has" : ""}" data-act="day" data-id="${d.i}" aria-pressed="${d === chosen}" aria-label="${d.full}, ${d.list.length} dates"><small>${d.w}</small><b>${d.n}</b></button>`).join("")}</div><div class="ag">${chosen.list.slice(0, 4).map(x => entry(chosen.full, x)).join("") || `<p>Nothing planned on ${chosen.full}.</p>`}${next.slice(0, Math.max(0, 4 - chosen.list.length)).map(([d, x]) => entry(d.full, x).replace("<a ", `<a class="next" `)).join("")}</div>`, "agenda");

  /* one table, three views */
  const about = a => { const rec = { task: "tasks", follow: "leads", openLead: "leads", renew: "sites", receipt: "invoices", assign: "tickets", reqOk: "requests", log: "logs" }[a.act], x = rec && by(rec, a.id) || (a.go.startsWith("tickets/") ? by("tickets", a.go.slice(8)) : null); if (!x) return ["", ""];
    if (a.act === "log") return [fdate(x.date), x.by]; if (a.act === "receipt") return [due(x.due), ""]; if (a.act === "openLead") return [due(x.followUp), x.owner]; if (a.act === "follow") return [due(x.followUp), x.owner]; if (a.act === "renew") return [fdate(x.contract.end), ""]; if (a.act === "reqOk") return [fdate(x.at.slice(0, 10)), x.by];
    return [x.due ? due(x.due) : x.created ? due(x.created.slice(0, 10)) : "", x.who || x.assignee]; };
  const who = id => id && S.users.some(x => x.id === id) ? `<span class="person">${ava(id, "sm")}<em>${esc(uname(id).split(" ")[0])}</em></span>` : `<span class="none">Not assigned</span>`;
  const state = (tone, text) => `<span class="sta ${tone}">${text}</span>`, segs = (list, at) => `<span class="segs">${list.map((s, i) => `<i class="${i < at ? "Done" : i === at ? "Active" : ""}"></i>`).join("")}</span>`;
  const sets = { needs: ["Needs you", al.length], ...(has("projects") && { projects: ["Projects", S.projects.length] }), ...(has("sales") && { deals: ["Deals", open.length] }), mine: ["My tasks", mine.length] };
  const view = sets[tab("hq", "needs")] ? tab("hq", "needs") : "needs", cap = 8;
  const all = view === "projects" ? [...active, ...S.projects.filter(p => p.handed)].map(p => { const i = p.stages.findIndex(s => s.status === "Active"), stuck = !p.handed && S.tasks.some(t => t.src === p.id && t.status === "Blocked"); return [["go", "projects/" + p.id], p.name, cname(p.customer), `${segs(p.stages, p.handed ? 99 : i)}<small>${p.handed ? "All stages done" : esc(p.stages[i]?.name || "Ready for handover")}</small>`, p.handed ? fdate(p.handed) : due(p.end), who(p.pm), p.handed ? state("ok", "Handed over") : stuck ? state("bad", "Blocked") : state("info", "On track")]; })
    : view === "deals" ? [...open].sort((a, b) => b.value - a.value).map(l => [["openLead", l.id], l.name, l.requirement, `${segs(openStages.slice(0, 6), openStages.indexOf(l.stage))}<small>${esc(l.stage)}</small>`, due(l.followUp), who(l.owner), `<b class="amt">${short(l.value)}</b>`])
    : view === "mine" ? mine.map(t => [["task", t.id], t.title, refName(t.src), esc(t.pri) + " priority", due(t.due), who(t.who), state(t.status === "Blocked" ? "bad" : "info", t.status)])
    : [...urgent, ...al.filter(a => a.tone !== "bad")].map(a => { const flip = GENERIC.test(a.title), [when, w] = about(a); return [["go", a.go], flip ? a.sub : a.title, flip ? a.title : a.sub, state(a.tone === "bad" ? "bad" : "warn", a.tone === "bad" ? "Urgent" : "Waiting"), when || "–", who(w), `<button class="btn sm" data-act="${a.act}" data-id="${a.id}">${a.label}</button>`]; });
  const heads = { needs: ["Item", "Priority", "Date", "Owner", "Next step"], projects: ["Project", "Stage", "Finish", "Manager", "Status"], deals: ["Customer", "Stage", "Follow-up", "Owner", "Value"], mine: ["Task", "Priority", "Due", "Owner", "Status"] }[view];
  const shown = UIS.more ? all : all.slice(0, cap);
  const board = `<section class="card board-c"><header class="card-h">${tabs("hq", Object.entries(sets).map(([k, [l, n]]) => [k, `${l}<em>${n}</em>`]))}${view === "needs" ? `<p class="muted">${urgent.length ? `${urgent.length} urgent` : "Nothing urgent"}</p>` : link(view === "deals" ? "sales" : view === "mine" ? "tasks" : "projects", "See all")}</header>
    <div class="gt"><div class="gt-h">${heads.map(x => `<span>${x}</span>`).join("")}</div>${shown.map(([[act, id], a, b, c, d, e, f]) => `<div class="gt-r"><button class="gt-n" data-act="${act}" data-id="${id}"><b>${esc(a)}</b><small>${esc(b)}</small></button><div>${c}</div><div>${d}</div><div>${e}</div><div>${f}</div></div>`).join("") || empty("Nothing here right now")}</div>${all.length > cap ? `<button class="q-more" data-act="more">${UIS.more ? "Show fewer" : `Show ${all.length - cap} more`}</button>` : ""}</section>`;

  const side = has("sites") ? panel("Plants", link("sites", "See all"), `<div class="plt">${S.sites.slice(0, 2).map(s => { const n = openTickets().filter(t => t.site === s.id).length; return `<a href="#/sites/${s.id}"><div class="row between"><b>${esc(s.name)}</b>${n ? state("bad", `${n} complaint${n > 1 ? "s" : ""}`) : state("ok", "All clear")}</div>${shiftStrip(s.id)}${ranges(s, { limit: 5 })}</a>`; }).join("")}</div>`)
    : panel("Recent activity", "", `<div class="time">${S.audit.slice(0, 6).map(a => `<div>${ava(a.by, "sm")}<span><b>${esc(a.what)}</b><small>${esc(uname(a.by))} · ${ftime(a.at)}</small></span></div>`).join("")}</div>`);

  const acts = [has("finance") && btn("New invoice", "newInvoice"), can("task") && btn("New task", "newTask"), can("sales") && btn("New enquiry", "newLead", "", "primary")].filter(Boolean);
  return `<div class="hello"><div><h1>${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, ${esc(u.name.split(" ")[0])}</h1><p>${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}${urgent.length ? `. <b>${urgent.length} urgent</b> ${urgent.length === 1 ? "item needs" : "items need"} you.` : ". Nothing urgent."}</p></div><div class="page-a">${acts.join("")}</div></div>
  <div class="stats">${figures}</div><div class="h3r">${main}${mixed}${agenda}</div><div class="h2r">${board}${side}</div>`;
};
A.more = () => { UIS.more = !UIS.more; render(true); };
A.noop = () => {};

/* ---------- sales ---------- */
const openStages = STAGES.slice(0, 7);
const quoteCost = q => q.items.reduce((a, i) => a + i.q * i.c, 0);
const quoteTotal = q => Math.round(quoteCost(q) * (1 + q.margin / 100));
A.csvLeads = () => csv("leads", [["Customer", "Contact", "Source", "Requirement", "Location", "Stage", "Value", "Follow-up"], ...S.leads.map(l => [l.name, l.contact, l.source, l.requirement, l.location, l.stage, l.value, l.followUp])]);
function csv(name, rows) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + rows.map(r => r.map(c => `"${String(c ?? "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" }));
  a.download = `tevoren-${name}-${today()}.csv`; a.click(); toast("Report downloaded");
}
A.newLead = () => form("New enquiry", [
  { k: "name", l: "Customer / company", req: 1 }, { k: "contact", l: "Contact person", req: 1 },
  { k: "source", l: "Source", t: "select", o: ["Website", "Referral", "Exhibition", "Field visit", "Direct enquiry"] }, { k: "location", l: "Location" },
  { k: "line", l: "Tevoren service line", t: "select", o: LINES }, { k: "requirement", l: "Requirement", req: 1, full: 1, ph: "e.g. 100 KLD ETP with recycle" },
  { k: "phone", l: "Phone", t: "tel" }, { k: "value", l: "Expected value (₹)", t: "number", req: 1, pos: 1 }, { k: "followUp", l: "Next follow-up", t: "date", v: day(2), req: 1, from: today() },
  { k: "owner", l: "Assigned to", t: "select", o: [["u2", uname("u2")], ["u1", uname("u1")]] },
], d => {
  S.leads.unshift({ id: uid("l"), ...d, value: +d.value, stage: "New", created: today(), activities: [{ at: now(), by: me().id, text: "Enquiry created." }], quotes: [], survey: "" });
  commit("Created enquiry", d.name, "Enquiry added to pipeline"); A.openLead(S.leads[0].id);
});
function moveLead(id, stage) {
  const l = by("leads", id); if (!l || l.stage === stage) return;
  if (l.converted) return toast("Already converted, stage is locked", "bad");
  if (stage === "Lost") return form("Mark as lost", [{ k: "r", l: "Lost reason", t: "textarea", req: 1 }], d => { l.stage = "Lost"; l.lostReason = d.r; commit("Marked lost", l.name); });
  if (stage === "Won" && l.quotes.at(-1)?.status !== "accepted" && l.quotes.at(-1)?.status !== "approved") return toast("An approved quotation is needed before marking won", "bad");
  l.stage = stage; if (stage === "Won") l.quotes.at(-1).status = "accepted"; if (stage !== "Lost") delete l.lostReason;
  l.activities.unshift({ at: now(), by: me().id, text: "Stage moved to " + stage });
  commit("Moved to " + stage, l.name);
}
bindDrag = () => {
  $$("[data-drag]").forEach(c => c.ondragstart = e => { e.dataTransfer.setData("text", c.dataset.drag); c.classList.add("dragging"); });
  $$("[data-drag]").forEach(c => c.ondragend = () => c.classList.remove("dragging"));
  $$("[data-drop]").forEach(z => {
    z.ondragover = e => { e.preventDefault(); z.classList.add("over"); };
    z.ondragleave = () => z.classList.remove("over");
    z.ondrop = e => { e.preventDefault(); z.classList.remove("over"); const id = e.dataTransfer.getData("text"), [kind, val] = z.dataset.drop.split(":"); kind === "lead" ? can("sales") && moveLead(id, val) : kind === "date" ? moveDate(id, val) : setTask(id, val); };
  });
};
A.print = () => window.print();
const note = (l, text) => l.activities.unshift({ at: now(), by: me().id, text });
A.leadNext = id => { const l = by("leads", id); moveLead(id, openStages[openStages.indexOf(l.stage) + 1]); };
A.lose = id => moveLead(id, "Lost");
A.addNote = id => form("Add note", [{ k: "t", l: "Note / document reference", t: "textarea", req: 1 }], d => { const l = by("leads", id); note(l, d.t); commit("Added note", l.name); });
A.follow = id => { const l = by("leads", id); form("Schedule follow-up", [{ k: "d", l: "Date", t: "date", v: day(2), req: 1, from: today() }, { k: "a", l: "Next action", req: 1, ph: "Call, visit, send revised offer…" }], d => { l.followUp = d.d; note(l, `Follow-up on ${fdate(d.d)}: ${d.a}`); commit("Scheduled follow-up", l.name); }); };
A.survey = id => { const l = by("leads", id); form("Site survey & technical requirement", [{ k: "s", l: "Findings", t: "textarea", v: l.survey, req: 1 }], d => { l.survey = d.s; note(l, "Survey recorded."); commit("Recorded site survey", l.name); }); };
A.quote = id => {
  const l = by("leads", id), q = l.quotes.at(-1) || { v: 0, margin: 20, items: [] };
  const lines = Array.from({ length: Math.max(3, q.items.length + 1) }, (_, n) => n), rows = lines.flatMap(n => [{ k: "d" + n, l: `Equipment / service ${n + 1}`, v: q.items[n]?.d || (n === 0 ? l.requirement + " package" : ""), req: n === 0 }, { k: "c" + n, l: "Cost (₹)", t: "number", v: q.items[n] ? q.items[n].q * q.items[n].c : (n === 0 ? Math.round(l.value * .72) : ""), req: n === 0 }]);
  form(`Quotation v${q.v + 1}`, [...rows, { k: "m", l: "Margin %", t: "number", v: q.margin, req: 1, max: 200 }], d => {
    const half = lines.find(n => !d["d" + n] !== !(+d["c" + n] > 0));
    if (half !== undefined) { toast(`Line ${half + 1} needs both a name and a cost`, "bad"); return false; }
    const items = lines.filter(n => d["d" + n]).map(n => ({ d: d["d" + n], q: q.items[n]?.d === d["d" + n] && q.items[n]?.q * q.items[n]?.c === +d["c" + n] ? q.items[n].q : 1, c: +d["c" + n] })).map((i, k, all) => i.q > 1 ? { ...i, c: i.c / i.q } : i);
    l.quotes.push({ v: q.v + 1, status: "approval", margin: +d.m, items, date: today() });
    if (openStages.indexOf(l.stage) < 4 || l.stage === "Lost") l.stage = "Quotation";
    note(l, `Quotation v${q.v + 1} sent for approval.`); commit("Prepared quotation", l.name, "Sent to owner for approval");
  }, { submit: "Send for approval", note: "Price = costing + margin" });
};
A.approveQ = id => { const l = by("leads", id); l.quotes.at(-1).status = "approved"; note(l, "Quotation approved."); commit("Approved quotation", l.name); };
A.win = id => moveLead(id, "Won");
function custFor(l) {
  let c = S.customers.find(x => x.id === l.customer || x.name.toLowerCase() === l.name.toLowerCase());
  if (!c) { c = { id: uid("c"), name: l.name, contact: l.contact, phone: l.phone || "", city: l.location }; S.customers.push(c); }
  return c.id;
}
/* eight stages spread over the dates that were agreed */
const stagePlan = (a, b) => { const n = (new Date(b) - new Date(a)) / 864e5; return PSTAGES.map((name, i) => { const x = new Date(a + "T00:00"); x.setDate(x.getDate() + Math.round(n * (i + 1) / PSTAGES.length)); return { name, status: i ? "Pending" : "Active", due: iso(x) }; }); };
const codeTaken = (c, id) => S.projects.some(p => p.id !== id && p.code.toLowerCase() === c.toLowerCase());
A.toProject = id => {
  const l = by("leads", id), q = l.quotes.at(-1), code = nextNo("projects", "TV-P-");
  if (l.converted) return toast("This enquiry is already live work", "bad");
  if (!q) return toast("Make a quotation first", "bad");
  form("Create project from won deal", [
    { k: "name", l: "Project name", v: l.requirement, req: 1, full: 1 }, { k: "code", l: "Project code", v: code, req: 1 }, { k: "value", l: "Contract value (₹)", t: "number", v: quoteTotal(q), req: 1, pos: 1 },
    { k: "site", l: "Site", v: l.location, full: 1 }, { k: "start", l: "Start", t: "date", v: today(), req: 1 }, { k: "end", l: "Expected finish", t: "date", v: day(96), req: 1 },
    { k: "pm", l: "Project manager", t: "select", o: [["u3", uname("u3")], ["u1", uname("u1")]] }, { k: "who", l: "First task owner", t: "select", o: [["u12", uname("u12")], ["u3", uname("u3")], ["u4", uname("u4")]] },
  ], d => {
    if (d.end <= d.start) { toast("The finish must be after the start", "bad"); return false; }
    if (codeTaken(d.code)) { toast("Another project already uses the code " + d.code, "bad"); return false; }
    const p = { id: uid("p"), code: d.code, name: d.name, customer: custFor(l), site: d.site, scope: l.requirement, value: +d.value, start: d.start, end: d.end, pm: d.pm, team: [...new Set([d.pm, d.who])], stages: stagePlan(d.start, d.end), billing: [{ n: "Advance", pct: 30 }, { n: "Material supply", pct: 40 }, { n: "Commissioning", pct: 20 }, { n: "Handover", pct: 10 }], docs: ["Accepted quotation v" + q.v + ".pdf", ...(l.docs || []).map(d => ({ ...d, ok: true }))] };
    S.projects.unshift(p);
    const t1 = uid("t");
    S.tasks.unshift({ id: t1, title: "Prepare design & GA drawing", src: p.id, who: d.who, pri: "High", start: today(), due: day(7), status: "To do", approver: "u1", comments: [] },
      { id: uid("t") + "b", title: "Release material / BOM list", src: p.id, who: "u4", pri: "Medium", start: day(7), due: day(14), status: "To do", dep: t1, approver: "u1", comments: [] });
    l.converted = p.id; note(l, "Converted to project " + p.code);
    commit("Converted deal to project " + p.code, l.name, "Project and first tasks created");
  });
};
A.toContract = id => onboard(by("leads", id));

/* ---------- projects ---------- */
function projectCard(p) {
  const blocked = S.tasks.some(t => t.src === p.id && t.status === "Blocked"), stage = p.stages.find(s => s.status === "Active")?.name;
  return `<a class="pcard" href="#/projects/${p.id}"><div class="row between top"><div class="ttl"><h3>${esc(p.name)}</h3><p>${esc(cname(p.customer))}</p></div>${p.handed ? badge("Done") : blocked ? badge("Blocked") : badge("Active")}</div>
  <div class="lead"><strong>${Math.round(progress(p))}%</strong><span>${p.handed ? "Handed over" : esc(stage || "Ready for handover")}</span></div><div class="segs">${p.stages.map(s => `<i class="${s.status}" title="${esc(s.name)}: ${s.status}"></i>`).join("")}</div>
  <dl class="trio"><div><dt>Contract</dt><dd>${short(p.value)}</dd></div><div><dt>Cost so far</dt><dd>${short(costOf(p.id))}</dd></div><div><dt>${p.handed ? "Handed over" : "Finish"}</dt><dd>${p.handed ? fdate(p.handed) : due(p.end)}</dd></div></dl><div class="row between foot">${person(p.pm)}<span>${esc(p.code)}</span></div></a>`;
}
const activityFor = ref => { const list = S.audit.filter(a => a.ref === ref).slice(0, 6); return list.length ? `<div class="time">${list.map(a => `<div>${ava(a.by, "sm")}<span>${esc(a.what)}<small>${esc(uname(a.by))} · ${ftime(a.at)}</small></span></div>`).join("")}</div>` : `<p class="muted pad">Changes to this record will appear here.</p>`; };
function projectPage(p) {
  const v = tab("p_" + p.id, "over"), edit = can("project"), tasks = S.tasks.filter(t => t.src === p.id), cost = k => S.costs.filter(c => c.forId === p.id && c.type === k).reduce((a, c) => a + c.amt, 0);
  const allDone = p.stages.slice(0, -1).every(s => s.status === "Done"), site = S.sites.find(s => s.project === p.id), now = p.stages.find(s => s.status === "Active"), behind = now && !p.handed && diff(now.due) < 0 ? -diff(now.due) : 0;
  const invs = S.invoices.filter(x => x.forId === p.id), billed = invs.reduce((a, x) => a + invTotal(x), 0), got = invs.reduce((a, x) => a + x.paid, 0), spent = costOf(p.id), max = Math.max(1, p.value, billed, spent);
  const open = tasks.filter(t => !["Done", "Cancelled"].includes(t.status)).sort((a, b) => a.due.localeCompare(b.due)), reqs = S.requests.filter(r => r.forId === p.id), pos = S.pos.filter(o => o.forId === p.id);
  let body;
  if (v === "tasks") body = card("Tasks", taskTable(tasks), can("task") ? btn("Add task", "newTask", p.id, "sm") : "") + planner(tasks) + card("Stages, planned and actual", table(["Stage", "Responsible", "Planned", "Finished", "Difference", "Status"], p.stages.map((s, i) => tr([`<b>${esc(s.name)}</b>`, person(s.who || p.pm), fdate(s.due), s.done ? fdate(s.done) : "–", slipText(s), badge(s.status)], edit && !p.handed ? "editStage" : "", p.id + ":" + i))));
  else if (v === "material") body = card("Material requests", `<div class="ord">${reqs.map(reqRow).join("") || empty("No material requested yet")}</div>`, can("request") ? btn("Request material", "newRequest", p.id, "sm primary") : "") + card("Purchase orders", `<div class="ord">${pos.map(ordRow).join("") || empty("No purchase orders")}</div>`);
  else if (v === "money") body = `<section class="card mil"><header class="card-h"><h3>Milestones</h3><p class="muted">${p.billing.filter(b => b.inv).length} of ${p.billing.length} billed</p></header><div>${p.billing.map((b, i) => `<article class="${b.inv ? "on" : ""}" style="flex:${b.pct}"><u></u><small>${b.pct}%</small><b>${esc(b.n)}</b><span>${short(p.value * b.pct / 100)}</span>${b.inv ? `<span class="badge b-ok"><i></i>Billed</span>` : can("finance") ? btn("Raise invoice", "billMs", p.id + ":" + i, "sm") : badge("Pending")}</article>`).join("")}</div></section>
    ${card("Invoices", table(["Invoice", "For", "Due", "Amount", "Received", "Status"], invs.map(x => tr([`<b>${x.no}</b>`, esc(x.desc), fdate(x.due), inr(invTotal(x)), inr(x.paid), badge(paid(x))], sees("finance") ? "inv" : "", x.id)), "Nothing billed yet"))}`;
  else if (v === "docs") body = card("Documents", docList(p.docs, edit ? p.id : ""), edit ? btn("Attach", "addDoc", p.id, "sm") : "");
  else body = `<div class="split"><div><section class="card mny"><header class="card-h"><h3>Money against the contract</h3><p class="muted">${p.value - spent >= 0 ? `${short(p.value - spent)} left after costs` : `<span class="late">${short(spent - p.value)} over the contract</span>`}</p></header>
      ${mrow("Contract", short(p.value), [["Contract", p.value, "m-l"]], max)}${mrow("Billed", short(billed), [["Received", got, "m-1"], ["Not yet received", billed - got, "m-h"]], max)}${mrow("Spent", short(spent), [["Material", cost("Material"), "m-4"], ["Manpower", cost("Manpower"), "m-2"], ["Other", cost("Other"), "m-3"]], max)}
      <p class="mkey"><span><i class="m-1"></i>Received</span><span><i class="m-h"></i>Not yet received</span><span><i class="m-4"></i>Material</span><span><i class="m-2"></i>Manpower</span><span><i class="m-3"></i>Other</span></p></section>
      <section class="card nxt"><header class="card-h"><h3>Do next</h3>${can("task") ? btn("Add task", "newTask", p.id, "sm") : ""}</header>${open.slice(0, 5).map(t => `<button data-act="task" data-id="${t.id}">${ava(t.who, "sm")}<span><b>${esc(t.title)}</b><small>${esc(uname(t.who))}${t.reason ? `, ${esc(t.reason.toLowerCase())}` : ""}</small></span>${badge(t.status)}<em>${due(t.due)}</em></button>`).join("") || empty(p.handed ? "This project is finished" : "No open tasks")}</section></div>
    <aside>${card("People and dates", `<dl class="props"><div><dt>Customer</dt><dd>${custLink(p.customer)}</dd></div><div><dt>Contact</dt><dd>${esc(by("customers", p.customer)?.contact || "–")}</dd></div><div><dt>Manager</dt><dd>${person(p.pm)}</dd></div><div><dt>Team</dt><dd class="stack">${p.team.map(id => ava(id, "sm")).join("")}</dd></div>${p.po ? `<div><dt>Customer PO</dt><dd>${esc(p.po)}</dd></div>` : ""}<div><dt>Started</dt><dd>${fdate(p.start)}</dd></div><div><dt>${p.handed ? "Handed over" : "Finish"}</dt><dd>${p.handed ? fdate(p.handed) : fdate(p.end)}</dd></div></dl>`)}${card("Activity", activityFor(p.code))}</aside></div>`;
  return `<a class="back" href="#/projects">${ic("alt-arrow-left-linear")}All projects</a>` +
    head(esc(p.name), `${esc(p.code)}, ${esc(cname(p.customer))}, ${esc(p.site)}`, `${site ? `<a class="btn" href="#/sites/${site.id}">Open service site</a>` : ""}${edit && !p.handed && allDone ? btn("Hand over plant", "handover", p.id, "primary") : ""}`) +
    `<section class="card pj"><header><strong>${Math.round(progress(p))}%</strong><div><h2>${p.handed ? `Handed over on ${fdate(p.handed)}` : now ? `${esc(now.name)} is ${behind ? `<em class="late">${plural(behind, "day")} late</em>` : "in progress"}` : "Ready for handover"}</h2><p>${p.handed ? "All stages are complete." : `${diff(p.end) >= 0 ? `${plural(diff(p.end), "day")} to the finish date` : `${plural(-diff(p.end), "day")} past the finish date`}, ${plural(open.length, "open task")}.`}</p></div>
      <div class="row wrap">${edit ? btn("Edit", "editProject", p.id) : ""}${edit && !p.handed ? btn("Add stage", "addStage", p.id) : ""}${now && edit && now !== p.stages.at(-1) ? btn("Mark stage complete", "stageDone", p.id, "primary") : ""}</div></header>
      <ol class="pipe">${p.stages.map(s => `<li class="${s.status}"><u><b></b></u><i></i><span>${esc(s.name)}</span><small>${s.status === "Done" ? "Done" : s.status === "Active" && behind ? `<em class="late">Was due ${fdate(s.due)}</em>` : fdate(s.due)}</small></li>`).join("")}</ol></section>
    ${tabs("p_" + p.id, [["over", "Overview"], ["tasks", "Tasks & timeline"], ["material", "Material"], ["money", "Billing"], ["docs", "Documents"]])}${body}`;
}
A.stageDone = id => { const p = by("projects", id), i = p.stages.findIndex(s => s.status === "Active"); if (i < 0 || i === p.stages.length - 1) return; p.stages[i].status = "Done"; p.stages[i].done = today(); if (p.stages[i + 1]) p.stages[i + 1].status = "Active"; commit("Completed stage " + p.stages[i].name, p.code); };
A.addStage = id => form("Add stage", [{ k: "n", l: "Stage name", req: 1 }, { k: "d", l: "Target date", t: "date", v: day(14), req: 1, from: by("projects", id).start }], d => { const p = by("projects", id), s = { name: d.n, due: d.d, status: p.stages.at(-2)?.status === "Done" ? "Active" : "Pending" }; p.stages.splice(p.stages.length - 1, 0, s); if (s.status === "Active") p.stages.at(-1).status = "Pending"; commit("Added stage " + d.n, p.code); });
A.billMs = v => { const [id, i] = v.split(":"), p = by("projects", id), b = p.billing[+i]; if (b.inv) return; b.inv = true; const no = nextInv(); S.invoices.unshift({ id: uid("v"), no, customer: p.customer, forId: p.id, desc: `${b.n} ${b.pct}%`, amount: Math.round(p.value * b.pct / 100), issued: today(), due: day(15), paid: 0 }); commit("Raised invoice " + no, p.code); };
A.handover = id => {
  const p = by("projects", id);
  form("Commissioning checklist & handover", [
    { k: "c1", l: "Commissioning checklist signed", t: "select", o: ["Yes", "No"] }, { k: "c2", l: "Final documents shared", t: "select", o: ["Yes", "No"] },
    { k: "name", l: "Plant name", v: cname(p.customer).split(" ")[0] + " " + p.name, req: 1, full: 1 }, { k: "warranty", l: "Warranty until", t: "date", v: day(365), req: 1, from: today() },
    { k: "value", l: "Annual O&M value (₹)", t: "number", v: 960000, req: 1, pos: 1 },
    ...["A", "B", "C"].map((s, i) => ({ k: s, l: `Shift ${s} operator (${span12(s, "–")})`, t: "select", o: operators().map(u => [u, uname(u)]), v: freeOps()[i] })),
  ], d => {
    if (d.c1 !== "Yes" || d.c2 !== "Yes") { toast("Checklist and final documents must be complete", "bad"); return false; }
    if (new Set([d.A, d.B, d.C]).size < 3) { toast("Each shift needs a different operator", "bad"); return false; }
    if (S.sites.some(s => s.name.toLowerCase() === d.name.toLowerCase())) { toast("A plant called " + d.name + " already exists", "bad"); return false; }
    p.stages.forEach(s => { s.status = "Done"; s.done = s.done || today(); }); p.handed = today(); p.docs.push("Handover certificate.pdf", `Warranty till ${d.warranty}.pdf`);
    const sid = uid("s");
    S.sites.push({ id: sid, name: d.name, customer: p.customer, type: "Tevoren-installed", project: p.id, address: p.site, equipment: ["Feed pumps", "Treatment unit", "Filtration skid"], scope: "Full O&M, 3 shifts", contract: { start: today(), end: day(365), value: +d.value, visits: "Daily, 3 shifts" }, readings: by("sites", "s1").readings.map(r => ({ ...r })), roster: { A: [d.A, "u7"], B: [d.B, "u7"], C: [d.C, "u7"] }, grad: S.sites.length });
    ["u7", d.A, d.B, d.C].forEach(u => { const x = by("users", u); x.sites = [...(x.sites || []), sid]; });
    commit("Handed over plant", p.code, "Plant handed over, service site with 3 shifts is live");
  }, { submit: "Complete handover" });
};

/* ---------- tasks ---------- */
const TSTAT = ["To do", "In progress", "In review", "Done", "Blocked", "Returned", "Cancelled"];
const taskTable = list => table(["Task", "Linked to", "Assigned", "Priority", "Due", "Status"], list.map(t => tr([`<b>${esc(t.title)}</b>${t.dep ? `<small class="muted"> after: ${esc(was("tasks", t.dep)?.title || "")}</small>` : ""}`, esc(refName(t.src)), person(t.who), badge(t.pri), t.status === "Done" ? fdate(t.due) : due(t.due), badge(t.status)], "task", t.id)), "No tasks yet");
A.newTask = src => form("New task", [
  { k: "title", l: "Title", req: 1, full: 1 },
  { k: "src", l: "Linked record", t: "select", v: src, o: [...S.projects.map(p => [p.id, p.code + " " + p.name]), ...S.sites.map(s => [s.id, s.name])] },
  { k: "who", l: "Assign to", t: "select", o: people() },
  { k: "team", l: "With team or vendor", t: "select", o: TEAMS() }, { k: "kind", l: "Type of work", t: "select", o: KINDS, v: String(src || "").startsWith("s") ? "Preventive maintenance" : "Project work" },
  { k: "pri", l: "Priority", t: "select", o: ["High", "Medium", "Low"], v: "Medium" }, { k: "approver", l: "Approver", t: "select", o: [["u1", uname("u1")], ["u3", uname("u3")], ["u7", uname("u7")]] },
  { k: "start", l: "Start", t: "date", v: today(), req: 1 }, { k: "due", l: "Due", t: "date", v: day(5), req: 1, from: today() },
  { k: "dep", l: "Depends on", t: "select", o: [["", "Nothing"], ...S.tasks.filter(isLive).map(t => [t.id, t.title])] },
], d => { if (d.due < d.start) { toast("Due date is before start date", "bad"); return false; } S.tasks.unshift({ id: uid("t"), ...d, made: today(), status: "To do", comments: [] }); commit("Created task", d.title, "Task assigned to " + uname(d.who)); });
function setTask(id, status) {
  const t = by("tasks", id); if (!t || t.status === status) return;
  if (!can("task") && t.who !== me().id) return toast("This task belongs to " + uname(t.who), "bad");
  const dep = t.dep && by("tasks", t.dep);
  if (dep && isLive(dep) && ["In progress", "In review", "Done"].includes(status)) return toast(`Finish "${dep.title}" first`, "bad");
  if (status === "Done" && !["owner", "pm", "supervisor", "service"].includes(S.role) && me().id !== t.approver) return toast("Completion needs approval, submit for review", "bad");
  const go = reason => { t.status = status; delete t.reason; if (status === "Done" && t.pm && typeof rollPM === "function") rollPM(t); if (reason) { t.reason = reason; t.comments.unshift({ at: now(), by: me().id, text: status + ": " + reason }); } commit("Task " + status.toLowerCase(), t.title); };
  if (["Blocked", "Returned", "Cancelled"].includes(status)) return form(status + ", give a reason", [{ k: "r", l: "Reason", t: "textarea", req: 1 }], d => go(d.r));
  go();
}
A.setTask = v => { const [id, s] = v.split(":"); setTask(id, s); };
const TASK_NEXT = { "To do": [["Start", "In progress"], ["Blocked", "Blocked"]], "In progress": [["Submit for review", "In review"], ["Blocked", "Blocked"]], "In review": [["Approve", "Done"], ["Return for correction", "Returned"]], Blocked: [["Resume", "In progress"]], Returned: [["Resume", "In progress"]] };
A.task = id => drawer(() => {
  const t = by("tasks", id); if (!t) return "";
  const acts = TASK_NEXT[t.status] || [];
  return drHead(esc(refName(t.src)), esc(t.title), badge(t.status)) + `<div class="dr-body"><dl class="facts"><div><dt>Assigned</dt><dd>${person(t.who)}</dd></div><div><dt>Approver</dt><dd>${person(t.approver)}</dd></div><div><dt>Priority</dt><dd>${badge(t.pri)}</dd></div><div><dt>Start</dt><dd>${fdate(t.start)}</dd></div><div><dt>Due</dt><dd>${due(t.due)}</dd></div><div><dt>Depends on</dt><dd>${esc(by("tasks", t.dep)?.title || "–")}</dd></div>${t.team ? `<div><dt>With</dt><dd>${esc(t.team)}</dd></div>` : ""}${t.kind ? `<div><dt>Type of work</dt><dd>${esc(t.kind)}</dd></div>` : ""}${t.reason ? `<div><dt>Reason</dt><dd>${esc(t.reason)}</dd></div>` : ""}</dl>
  <div class="row wrap">${acts.map(([l, s], i) => btn(l, "setTask", id + ":" + s, i ? "" : "primary")).join("")}${!["Done", "Cancelled"].includes(t.status) ? btn("Cancel task", "setTask", id + ":Cancelled", "ghost") : ""}${can("task") && !["Done", "Cancelled"].includes(t.status) ? btn("Edit", "editTask", id) : ""}${btn("Comment / attach", "comment", id)}${delBtn("tasks", id)}</div>
  ${subList(t)}
  <h4>Comments & evidence</h4><div class="feed">${t.comments.map((c, i) => `<div>${ava(c.by, "sm")}<span>${esc(c.text)}${photo(c.photo)}<small>${esc(uname(c.by))} · ${ftime(c.at)}${mine(c.by) ? xBtn("delComment", id + ":" + i, "Remove this comment") : ""}</small></span></div>`).join("") || `<p class="muted">No comments yet.</p>`}</div></div>`;
});
A.comment = id => form("Comment", [{ k: "t", l: "Comment", t: "textarea", req: 1 }, { k: "p", l: "Photo", t: "photo", sample: "sample:pipe" }], d => { const t = by("tasks", id); t.comments.unshift({ at: now(), by: me().id, text: d.t, photo: d.p }); commit("Commented on task", t.title); });
