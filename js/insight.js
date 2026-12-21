/* Analytics that follow Tevoren's work: period and plant filters, hover details, and a click on any figure opens the records behind it. The page itself is in analytics.js. */

/* ---------- a hover card for anything with data-tip ---------- */
const tipBox = document.createElement("div"); tipBox.className = "tipx"; tipBox.setAttribute("role", "tooltip"); document.body.append(tipBox);
const showTip = el => { tipBox.textContent = el.dataset.tip; tipBox.classList.add("on"); const r = el.getBoundingClientRect(), w = tipBox.offsetWidth, h = tipBox.offsetHeight; tipBox.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px"; tipBox.style.top = (r.top - h - 10 < 8 ? r.bottom + 10 : r.top - h - 10) + "px"; };
document.addEventListener("pointerover", e => { const el = e.target.closest?.("[data-tip]"); el ? showTip(el) : tipBox.classList.remove("on"); });
document.addEventListener("focusin", e => { const el = e.target.closest?.("[data-tip]"); el ? showTip(el) : tipBox.classList.remove("on"); });
addEventListener("scroll", () => tipBox.classList.remove("on"), true);
addEventListener("hashchange", () => tipBox.classList.remove("on"));

/* ---------- filters ---------- */
const PERIODS = [["30", "30 days"], ["90", "3 months"], ["180", "6 months"]];
const since = () => day(-(+UIS.ap || 90));
const plantOn = id => !UIS.apl || UIS.apl === "all" || id === UIS.apl;
/* a report reads S; while it draws, S holds only the chosen period and plant */
function scoped(fn, use) {
  if (!use) return fn();
  const real = S, from = since(), pl = use.includes("l");
  S = { ...S, leads: S.leads.filter(l => l.created >= from), logs: S.logs.filter(l => l.date >= from && (!pl || plantOn(l.site))), tickets: S.tickets.filter(t => t.created.slice(0, 10) >= from && (!pl || plantOn(t.site))), moves: S.moves.filter(m => m.at.slice(0, 10) >= from), sites: pl ? S.sites.filter(s => plantOn(s.id)) : S.sites };
  try { return fn(); } finally { S = real; }
}
const chipRow = (k, list, cur) => `<div class="an-c" role="group">${list.map(([v, l]) => `<button class="${cur === v ? "on" : ""}" data-act="tab" data-id="${k}:${v}" aria-pressed="${cur === v}">${esc(l)}</button>`).join("")}</div>`;
const filterBar = use => use ? `<div class="an-f">${chipRow("ap", PERIODS, UIS.ap || "90")}${use.includes("l") && S.sites.length > 1 ? chipRow("apl", [["all", "All plants"], ...S.sites.map(s => [s.id, s.name])], UIS.apl || "all") : ""}</div>` : "";

/* small shared parts */
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const avg = l => l.length ? total(l, x => x) / l.length : 0;
const days = (a, b) => Math.max(0, Math.round((new Date(b.slice(0, 10) + "T00:00") - new Date(a.slice(0, 10) + "T00:00")) / 864e5));
const hours = (a, b) => Math.max(0, (new Date(b) - new Date(a)) / 36e5);
const drillHead = (title, n) => `<div class="an-dh"><h4>${title}</h4><button class="link" data-act="tab" data-id="fs:">Close</button></div>`;

/* ---------- 1. the whole chain, from first call to money in the bank ---------- */
REPORT.flow = () => {
  const from = since(), ls = S.leads, quoted = ls.filter(l => l.quotes.length), won = ls.filter(l => l.stage === "Won"), lost = ls.filter(l => l.stage === "Lost");
  const running = S.projects.filter(p => !p.handed), handed = S.projects.filter(p => p.handed && p.handed >= from), logs = S.logs, late = logs.filter(l => ["Late", "Missed"].includes(l.status));
  const tks = S.tickets, shut = tks.filter(t => t.status === "Closed"), inv = S.invoices.filter(v => v.issued >= from), billed = total(inv, v => v.amount), got = total(inv, v => v.paid);
  const N = [
    ["enq", "Enquiries", ls.length, `${short(total(ls, l => l.value))} asked for`, "Every enquiry that came in during this period", "Win the work"],
    ["quo", "Quoted", quoted.length, `${pct(quoted.length, ls.length)}% of enquiries`, "Enquiries that got at least one priced quotation"],
    ["won", "Won", won.length, `${pct(won.length, quoted.length)}% of quotations`, "Deals the customer accepted"],
    ["proj", "Being built", running.length, `${handed.length} handed over`, "Projects being designed, supplied or installed", "Deliver"],
    ["plant", "Plants we run", S.sites.length, `${pct(logs.length - late.length, logs.length)}% shifts on time`, "Plants under operation and maintenance, and how often their logbook was filled on time"],
    ["care", "Complaints", tks.length, `${shut.length} closed`, "Complaints raised by customers in this period", "Look after"],
    ["cash", "Billed", short(billed), `${pct(got, billed)}% collected`, "Invoices raised in this period and how much has been paid"],
  ];
  const sel = UIS.fs || "", node = ([k, t, n, sub, tip]) => `<button class="fl-n ${sel === k ? "on" : ""}" data-act="tab" data-id="fs:${sel === k ? "" : k}" aria-pressed="${sel === k}" data-tip="${esc(tip)}. Click to see them."><small>${t}</small><strong>${n}</strong><span>${sub}</span></button>`;
  const arrow = (a, b) => `<span class="fl-a" data-tip="${pct(a, b)}% moved on to the next step">${ic("alt-arrow-right-linear")}<b>${pct(a, b)}%</b></span>`;
  const chain = `<div class="fl"><section><em>Win the work</em><div>${node(N[0])}${arrow(quoted.length, ls.length)}${node(N[1])}${arrow(won.length, quoted.length)}${node(N[2])}</div></section><section><em>Deliver</em><div>${node(N[3])}${node(N[4])}</div></section><section><em>Look after and get paid</em><div>${node(N[5])}${node(N[6])}</div></section></div>`;

  /* how long each hand-off takes, from dates already on the records */
  const toQuote = quoted.map(l => days(l.created, l.quotes[0].date)), wonAt = l => l.activities.find(a => /moved to Won/.test(a.text))?.at || by("projects", l.converted)?.start;
  const toWin = won.filter(l => l.quotes.length && wonAt(l)).map(l => days(l.quotes.at(-1).date, wonAt(l)));
  const build = S.projects.filter(p => p.handed).map(p => days(p.start, p.handed)), fix = shut.map(t => hours(t.created, t.closed) / 24);
  const T = [["Enquiry to quotation", avg(toQuote), toQuote.length, "quo"], ["Quotation to order", avg(toWin), toWin.length, "won"], ["Order to handover", avg(build), build.length, "proj"], ["Complaint to fix", avg(fix), fix.length, "care"]].filter(x => x[2]);
  const most = Math.max(1, ...T.map(x => x[1]));
  const time = `<div class="tl">${T.map(([l, d, n, k]) => `<button class="${sel === k ? "on" : ""}" data-act="tab" data-id="fs:${sel === k ? "" : k}" data-tip="Average of ${plural(n, "record")}. Click to see them."><span>${l}</span><u><i style="width:${Math.max(3, d / most * 100)}%"></i></u><b>${d < 1 ? (d * 24).toFixed(0) + " h" : Math.round(d) + " d"}</b></button>`).join("")}</div>`;

  const lists = {
    enq: () => table(["Enquiry", "Came in", "Stage", "Value"], ls.map(l => tr([`<b>${esc(l.name)}</b><small class="muted"> ${esc(l.requirement)}</small>`, fdate(l.created), stageBar(l.stage), short(l.value)], "openLead", l.id))),
    quo: () => table(["Enquiry", "Quoted after", "Version", "Status"], quoted.map(l => tr([`<b>${esc(l.name)}</b>`, plural(days(l.created, l.quotes[0].date), "day"), "v" + l.quotes.at(-1).v, badge(l.quotes.at(-1).status)], "openLead", l.id))),
    won: () => table(["Customer", "Value", "Now"], won.map(l => tr([`<b>${esc(l.name)}</b>`, short(l.value), l.converted ? esc(refName(l.converted)) : "Not started yet"], "openLead", l.id)), "Nothing won in this period"),
    proj: () => table(["Project", "Stage", "Started", "Done"], S.projects.filter(p => !p.handed || p.handed >= from).map(p => tr([`<b>${esc(p.name)}</b><small class="muted"> ${esc(p.code)}</small>`, p.handed ? "Handed over " + fdate(p.handed) : esc(p.stages.find(s => s.status === "Active")?.name || "Handover"), fdate(p.start), Math.round(progress(p)) + "%"], "go", "projects/" + p.id))),
    plant: () => table(["Plant", "Shifts", "On time", "Late or missed"], S.sites.map(s => { const l = logs.filter(x => x.site === s.id), b = l.filter(x => ["Late", "Missed"].includes(x.status)).length; return tr([`<b>${esc(s.name)}</b>`, l.length, pct(l.length - b, l.length) + "%", b ? `<span class="late">${b}</span>` : 0], "go", "sites/" + s.id); })),
    care: () => table(["Complaint", "Plant", "Took", "Rating"], tks.map(t => tr([`<b>${t.no}</b><small class="muted"> ${esc(t.cat)}</small>`, esc(refName(t.site)), t.closed ? (hours(t.created, t.closed) < 48 ? Math.round(hours(t.created, t.closed)) + " h" : Math.round(hours(t.created, t.closed) / 24) + " d") : badge(t.status), t.rating ? t.rating + " of 5" : "–"], "go", "tickets/" + t.id))),
    cash: () => table(["Invoice", "Customer", "Amount", "Received"], inv.map(v => tr([`<b>${v.no}</b>`, esc(cname(v.customer)), inr(v.amount), `${inr(v.paid)}${v.amount > v.paid ? ` <small class="${paid(v) === "Overdue" ? "late" : "muted"}">${paid(v).toLowerCase()}</small>` : ""}`], "inv", v.id)), "No invoices in this period"),
  };
  const slow = T.slice().sort((a, b) => b[1] / (b[0] === "Order to handover" ? 4 : 1) - a[1] / (a[0] === "Order to handover" ? 4 : 1))[0];
  return [`${ls.length ? `${pct(won.length, ls.length)}% of enquiries became orders.` : "No enquiries in this period."} ${lost.length ? `${plural(lost.length, "deal")} lost, mostly “${esc(lost[0].lostReason || "no reason given")}”.` : ""}`,
    `${chain}${sel && lists[sel] ? `<div class="an-d">${drillHead(N.find(n => n[0] === sel)[1] + ", " + PERIODS.find(p => p[0] === (UIS.ap || "90"))[1].toLowerCase())}${lists[sel]()}</div>` : `<p class="muted an-hint">Click a step to see the records behind it.</p>`}
    <div class="rp-h"><h4>How long each hand-off takes</h4><p class="muted">Average, from the dates on the records</p></div>${time || `<p class="muted">Not enough finished work in this period.</p>`}
    ${slow ? `<p class="an-note">${ic("lightbulb-bolt-linear")}<span><b>${slow[0]}</b> is the slowest step here, ${slow[1] < 1 ? Math.round(slow[1] * 24) + " hours" : Math.round(slow[1]) + " days"} on average.</span></p>` : ""}`];
};

