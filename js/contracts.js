/* Tevoren's service business: AMC contracts and response plans, preventive maintenance, recurring service billing,
   GST on invoices, and documents on the Tevoren letterhead. Loaded after the screens it extends. */

const addDays = (d, n) => { const t = new Date(d + "T00:00"); t.setDate(t.getDate() + n); return iso(t); };
const addMonths = (d, n) => { const t = new Date(d + "T00:00"), dom = t.getDate(); t.setDate(1); t.setMonth(t.getMonth() + n); t.setDate(Math.min(dom, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate())); return iso(t); };

const CONTRACT_TYPES = {
  "Comprehensive AMC": "Operators, engineer visits, chemicals and spares are all included.",
  "Labour-only AMC": "Operators and engineer visits are included; chemicals and spares are billed separately.",
  "Visit-based service": "Planned engineer visits and service reports only; no resident operators.",
};
const TIERS = { Gold: "Fastest response", Silver: "Standard response", Basic: "Extended response" };
const CYCLES = { Monthly: 1, Quarterly: 3 };
const GST_RATES = [[0, "0%, exempt"], [5, "5%"], [12, "12%"], [18, "18%"], [28, "28%"]];
const EVERY = [[7, "Every week"], [15, "Every 15 days"], [30, "Every month"], [60, "Every 2 months"], [90, "Every 3 months"], [180, "Every 6 months"], [365, "Every year"]];
const everyText = n => (EVERY.find(e => e[0] === n) || [0, `Every ${n} days`])[1];

/* every plant gets complete contract details the first time it is looked at, including plants added later */
const contractOf = s => {
  const c = s.contract; c.type ||= "Labour-only AMC"; c.tier ||= "Silver"; c.renewal ||= "Open";
  c.billing ||= { cycle: "Monthly", amount: Math.round(c.value / 12), rate: 18, next: addMonths(c.start > today() ? c.start : today(), 1), auto: true };
  return c;
};
const contractState = s => { const c = contractOf(s), left = diff(c.end); return left < 0 ? ["Ended", "bad"] : c.renewal === "Quoted" ? ["Renewal quoted", "vio"] : left <= 60 ? ["Renewal due", "warn"] : ["Active", "ok"]; };
const cycleName = b => b.cycle === "Quarterly" ? "quarterly" : "monthly";
const serviceInvoices = s => S.invoices.filter(v => v.forId === s.id && /service/i.test(v.desc)).sort((a, b) => b.issued.localeCompare(a.issued));
const withGst = (amt, rate = 18) => amt + Math.round(amt * rate / 100);

/* ---------- recurring service billing ---------- */
function issueServiceInvoice(s, on) {
  const b = contractOf(s).billing, no = nextInv();
  S.invoices.unshift({ id: uid("v"), no, customer: s.customer, forId: s.id, desc: `O&M ${cycleName(b)} service`, amount: b.amount, rate: b.rate ?? 18, issued: on, due: addDays(on, 15), paid: 0, auto: true });
  b.next = addMonths(b.next, CYCLES[b.cycle]);
  return no;
}
/* bills every cycle that has fallen due; safe to run any number of times */
function runBilling() {
  let n = 0;
  S.sites.forEach(s => { const c = contractOf(s), b = c.billing; let guard = 0;
    while (b.auto && !b.paused && b.next <= today() && b.next <= c.end && guard++ < 12) { const no = issueServiceInvoice(s, b.next); S.audit.unshift({ at: now(), by: "sys", what: `Raised ${cycleName(b)} service invoice ${no}`, ref: s.name }); n++; } });
  return n;
}
A.billNow = id => { const s = by("sites", id), b = contractOf(s).billing; if (diff(contractOf(s).end) < 0) return toast("This contract has ended", "bad"); const no = issueServiceInvoice(s, today()); commit(`Raised service invoice ${no}`, s.name, `${no} raised, next invoice on ${fdate(b.next)}`); };
A.billToggle = id => { const s = by("sites", id), b = contractOf(s).billing; b.paused = !b.paused; commit(b.paused ? "Paused recurring billing" : "Resumed recurring billing", s.name); };
A.billAll = () => { const n = runBilling(); if (!n) return toast("Nothing is due to be billed yet"); commit(`Raised ${plural(n, "recurring invoice")}`, "Finance"); };
/* the existing "Bill monthly service" button now follows each contract's own amount and cycle */
A.billMonth = () => {
  const m = today().slice(0, 7), list = S.sites.filter(s => contractOf(s).end >= today() && !S.invoices.some(v => v.forId === s.id && v.issued.slice(0, 7) === m && /service/i.test(v.desc)));
  if (!list.length) return toast("Every plant is already billed for this month");
  form("Bill this month's service", [{ k: "due", l: "Payment due by", t: "date", v: day(15), req: 1, full: 1, from: today() }], d => {
    list.forEach(s => { const b = contractOf(s).billing, no = nextInv(); S.invoices.unshift({ id: uid("v"), no, customer: s.customer, forId: s.id, desc: `O&M ${cycleName(b)} service`, amount: b.amount, rate: b.rate ?? 18, issued: today(), due: d.due, paid: 0 });
      let g = 0; while (b.next.slice(0, 7) <= m && g++ < 12) b.next = addMonths(b.next, CYCLES[b.cycle]); });
    commit(`Billed service for ${plural(list.length, "plant")}`, "Finance"); },
  { submit: "Create " + plural(list.length, "invoice"), note: list.map(s => `${esc(s.name)} ${inr(withGst(contractOf(s).billing.amount, contractOf(s).billing.rate))} with GST`).join(", ") });
};

/* ---------- preventive maintenance ---------- */
const pmState = p => p.paused ? ["Paused", "mute"] : diff(p.next) < 0 ? ["Overdue", "bad"] : diff(p.next) <= 7 ? ["Due soon", "warn"] : ["Scheduled", "ok"];
const pmTask = p => S.tasks.find(t => t.pm === p.id && !["Done", "Cancelled"].includes(t.status));
function makePMTask(p) {
  const t = { id: uid("t"), title: `${p.title}, ${p.equip}`, src: p.site, who: p.who, pri: diff(p.next) < 0 ? "High" : "Medium", start: p.next < today() ? p.next : addDays(p.next, -2), due: p.next, status: "To do", approver: "u1", comments: [], kind: "Preventive maintenance", pm: p.id, made: today(), subs: (p.checks || []).map(x => ({ t: x })) };
  S.tasks.unshift(t); S.audit.unshift({ at: now(), by: "sys", what: `Scheduled maintenance task, ${p.title}`, ref: refName(p.site) });
  return t;
}
/* a task goes out a week before the work is due, and only one open task per schedule */
function genPM() { let n = 0; (S.pm || []).forEach(p => { if (!p.paused && by("sites", p.site) && diff(p.next) <= 7 && !pmTask(p)) { makePMTask(p); n++; } }); return n; }
function rollPM(t) {
  const p = by("pm", t.pm); if (!p) return;
  (p.hist ||= []).unshift({ at: today(), by: t.who, task: t.id }); p.last = today(); p.next = addDays(today(), p.every);
}
function autoRun() { const a = runBilling(), b = genPM(); if (a || b) save(); return [a, b]; }
const role0 = A.role; A.role = r => { autoRun(); role0(r); };
A.runAuto = () => { const [a, b] = autoRun(); if (!a && !b) return toast("Nothing is due yet"); commit(`Ran schedules: ${plural(a, "invoice")}, ${plural(b, "maintenance task")}`, "Automatic schedules"); };

const techs = () => S.users.filter(u => ["staff", "operator", "supervisor"].includes(u.role)).map(u => [u.id, u.name]);
function pmForm(p, siteId) {
  const s = by("sites", p?.site || siteId);
  form(p ? "Edit maintenance schedule" : "New maintenance schedule", [
    ...(s ? [] : [{ k: "site", l: "Plant", t: "select", o: S.sites.map(x => [x.id, x.name]), full: 1 }]),
    { k: "equip", l: "Equipment", v: p?.equip, req: 1, ph: s ? "e.g. " + s.equipment[0] : "e.g. Feed pumps", full: 1 },
    { k: "title", l: "What is done", v: p?.title, req: 1, ph: "Quarterly pump maintenance", full: 1 },
    { k: "every", l: "How often", t: "select", o: EVERY, v: p?.every ?? 30 },
    { k: "next", l: p ? "Next due" : "First due", t: "date", v: p?.next || day(14), req: 1 },
    { k: "who", l: "Done by", t: "select", o: techs(), v: p?.who },
    { k: "checks", l: "Checklist, one step per line", t: "textarea", v: (p?.checks || []).join("\n"), full: 1 },
  ], d => {
    const rec = { site: s?.id || d.site, equip: d.equip, title: d.title, every: +d.every, next: d.next, who: d.who, checks: d.checks.split("\n").map(x => x.trim()).filter(Boolean) };
    if (p) Object.assign(p, rec); else S.pm.push({ id: uid("pm"), ...rec, last: "", hist: [] });
    commit(p ? "Edited maintenance schedule" : "Added maintenance schedule", `${rec.title}, ${refName(rec.site)}`);
  }, p ? { del: "pmDel:" + p.id } : {});
}
A.addPM = id => pmForm(null, id);
A.editPM = id => pmForm(by("pm", id));
A.pmDel = id => { const p = by("pm", id); ask(`Remove "${p.title}"?`, "<p>Tasks already created from it stay in the task list.</p>", "Remove schedule", () => { S.pm.splice(S.pm.indexOf(p), 1); commit("Removed maintenance schedule", p.title); }); };
A.pmToggle = id => { const p = by("pm", id); p.paused = !p.paused; commit(p.paused ? "Paused maintenance schedule" : "Resumed maintenance schedule", p.title); };
A.pmNow = id => { const p = by("pm", id); if (pmTask(p)) return toast("A task for this is already open", "bad"); makePMTask(p); commit("Created maintenance task", p.title, "Task created and assigned to " + uname(p.who)); };
const pmTable = (list, showPlant) => table(["Equipment", ...(showPlant ? ["Plant"] : []), "How often", "Last done", "Next due", "Done by", "Status", ""], list.slice().sort((a, b) => a.next.localeCompare(b.next)).map(p => {
  const [text, tone] = pmState(p), t = pmTask(p);
  return tr([`<b>${esc(p.equip)}</b><small class="muted"> ${esc(p.title)}</small>`, ...(showPlant ? [esc(refName(p.site))] : []), everyText(p.every), p.last ? fdate(p.last) : "–", p.paused ? "–" : due(p.next), person(p.who), badge(text, tone),
    can("service") ? `<span class="row">${t ? `<a class="btn sm ghost" href="#/tasks">Task open</a>` : btn("Create task", "pmNow", p.id, "sm")}${btn(p.paused ? "Resume" : "Pause", "pmToggle", p.id, "sm ghost")}</span>` : ""], can("service") ? "editPM" : "", p.id);
}), "No maintenance schedules yet");
const pmSummary = list => { const n = k => list.filter(p => pmState(p)[0] === k).length; return `<div class="chips-r"><span class="badge b-bad"><i></i>${n("Overdue")} overdue</span><span class="badge b-warn"><i></i>${n("Due soon")} due this week</span><span class="badge b-ok"><i></i>${n("Scheduled")} scheduled</span></div>`; };
const pmBody = s => { const list = S.pm.filter(p => p.site === s.id), done = list.flatMap(p => (p.hist || []).map(h => ({ ...h, p }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
  return card("Preventive maintenance", pmSummary(list) + pmTable(list, false), can("service") ? btn("Add schedule", "addPM", s.id, "sm primary", "add-circle-bold") + btn("Create due tasks", "runAuto", "", "sm") : "") +
    card("Recently completed", done.length ? done.map(h => `<div class="ln"><span>${esc(h.p.title)}, ${esc(h.p.equip)}</span><small class="muted">${fdate(h.at)}, ${esc(uname(h.by))}</small></div>`).join("") : `<p class="muted">Nothing completed since schedules were set up.</p>`); };

/* ---------- AMC contracts and response plans ---------- */
A.editContract = id => {
  const s = by("sites", id), c = contractOf(s), b = c.billing;
  form("Edit service contract", [
    { k: "type", l: "Contract type", t: "select", o: Object.keys(CONTRACT_TYPES), v: c.type, full: 1, hint: esc(CONTRACT_TYPES[c.type]) },
    { k: "tier", l: "Response plan", t: "select", o: Object.entries(TIERS).map(([k, v]) => [k, `${k}, ${v.toLowerCase()}`]), v: c.tier },
    { k: "visits", l: "Service frequency", v: c.visits },
    { k: "value", l: "Yearly value, before GST (₹)", t: "number", v: c.value, req: 1, pos: 1 },
    { k: "cycle", l: "Billed", t: "select", o: Object.keys(CYCLES), v: b.cycle },
    { k: "amount", l: "Amount each time, before GST (₹)", t: "number", v: b.amount, req: 1, pos: 1 },
    { k: "rate", l: "GST rate", t: "select", o: GST_RATES, v: b.rate ?? 18 },
    { k: "next", l: "Next invoice on", t: "date", v: b.next, req: 1 },
    { k: "auto", l: "Raise invoices automatically", t: "select", o: [["yes", "Yes"], ["no", "No, I will do it myself"]], v: b.auto ? "yes" : "no", full: 1 },
  ], d => {
    Object.assign(c, { type: d.type, tier: d.tier, visits: d.visits, value: +d.value });
    Object.assign(b, { cycle: d.cycle, amount: +d.amount, rate: +d.rate, next: d.next, auto: d.auto === "yes" });
    commit("Edited service contract", s.name, "Contract updated");
  });
};
A.renewQuote = id => {
  const s = by("sites", id), c = contractOf(s);
  form("Renewal quotation", [{ k: "value", l: "Yearly value for the next term, before GST (₹)", t: "number", v: Math.round(c.value * 1.05 / 1000) * 1000, req: 1, pos: 1, full: 1, hint: "Pre-filled with a 5% increase for the demo. Tevoren decides the real figure." }], d => {
    c.renewal = "Quoted"; c.renewQuote = { value: +d.value, at: today(), by: me().id };
    commit("Sent renewal quotation", s.name, "Renewal quotation ready to print"); showDoc(renewalDoc(s));
  }, { submit: "Create quotation" });
};
const tierTable = tier => table(["Complaint severity", "We reply within", "We fix within"], Object.entries(SLA_TIERS[tier]).map(([sev, [r, f]]) => tr([badge(sev), `${r} h`, `${f} h`])));
const escalationList = () => `<div class="esc">${ESCALATION.map(([who, when], i) => `<div class="ln"><span><b>Level ${i + 1}: ${who}</b></span><small class="muted">${when}</small></div>`).join("")}</div>`;
const contractBody = s => {
  const c = contractOf(s), b = c.billing, [st, tone] = contractState(s), left = diff(c.end), last = serviceInvoices(s)[0];
  return `<div class="grid g-2">${card("Service contract", `<dl class="facts"><div><dt>Status</dt><dd>${badge(st, tone)}</dd></div><div><dt>Type</dt><dd><b>${esc(c.type)}</b><br><small class="muted">${esc(CONTRACT_TYPES[c.type])}</small></dd></div><div><dt>Term</dt><dd>${fdate(c.start)} to ${fdate(c.end)}${left >= 0 ? ` <small class="${left <= 60 ? "late" : "muted"}">${plural(left, "day")} left</small>` : ""}</dd></div><div><dt>Yearly value</dt><dd>${inr(c.value)} <small class="muted">before GST</small></dd></div><div><dt>Service frequency</dt><dd>${esc(c.visits)}</dd></div><div><dt>Response plan</dt><dd>${esc(c.tier)}, ${TIERS[c.tier].toLowerCase()}</dd></div></dl>`,
    `${btn("Monthly report", "siteReport", s.id, "sm", "document-text-bold-duotone")}${can("service") ? btn("Edit", "editContract", s.id, "sm") : ""}${can("service") ? btn(c.renewal === "Quoted" ? "Print renewal quote" : "Renewal quote", c.renewal === "Quoted" ? "printRenewal" : "renewQuote", s.id, "sm") : ""}${can("service") && left <= 90 ? btn("Renew", "renew", s.id, "sm primary") : ""}`)}
    ${card("Recurring service bill", `<dl class="facts"><div><dt>Billed</dt><dd>${b.cycle}</dd></div><div><dt>Each invoice</dt><dd>${inr(b.amount)} <small class="muted">+ ${b.rate ?? 18}% GST = ${inr(withGst(b.amount, b.rate ?? 18))}</small></dd></div><div><dt>Next invoice</dt><dd>${left < 0 ? "Contract ended" : b.paused ? "Paused" : fdate(b.next)}${b.auto && !b.paused ? ` <small class="muted">raised automatically</small>` : ""}</dd></div><div><dt>Last invoice</dt><dd>${last ? `${last.no}, ${fdate(last.issued)}, ${badge(paid(last))}` : "None yet"}</dd></div></dl>`, can("finance") ? btn("Raise one now", "billNow", s.id, "sm") : "")}</div>
  <div class="grid g-2">${card(`Response targets, ${c.tier} plan`, tierTable(c.tier) + `<p class="muted pad">Example figures. Tevoren sets the real targets for each contract.</p>`)}
    ${card("If a target is missed", escalationList() + `<p class="muted pad">Alerts go to each level automatically, and the complaint shows who it is with.</p>`)}</div>`;
};
const contractRows = list => table(["Plant", "Contract", "Response plan", "Term", "Yearly value", "Billing", "Status"], list.map(s => { const c = contractOf(s), [st, tone] = contractState(s), b = c.billing;
  return tr([`<b>${esc(s.name)}</b><small>${esc(cname(s.customer))}</small>`, esc(c.type), esc(c.tier), `${fdate(c.start)} to ${fdate(c.end)}`, inr(c.value), `${b.cycle}, next ${b.paused ? "paused" : fdate(b.next)}`, badge(st, tone)], "go", "sites/" + s.id); }), "No contracts yet");
function sitesIndex() {
  const v = tab("sitesv", "plants"), act = S.sites.filter(s => diff(contractOf(s).end) >= 0), renew = act.filter(s => diff(contractOf(s).end) <= 60).length;
  const body = v === "contracts" ? `<div class="kpi-r">${[["Active contracts", act.length], ["Yearly value", short(total(act, s => s.contract.value))], ["Renewals in 60 days", renew], ["Next invoice", act.length ? fdate(act.map(s => s.contract.billing.next).sort()[0]) : "–"]].map(([k, n]) => `<div class="card kpi"><small>${k}</small><b>${n}</b></div>`).join("")}</div>${card("Service contracts", contractRows(S.sites))}`
    : v === "pm" ? card("Preventive maintenance, all plants", pmSummary(S.pm) + pmTable(S.pm, true), can("service") ? btn("Add schedule", "addPM", "", "sm primary", "add-circle-bold") + btn("Create due tasks", "runAuto", "", "sm") : "")
    : siteBands();
  return head("Service sites", `${plural(S.sites.length, "plant")} under operation and maintenance.`, can("service") ? btn("Onboard third-party plant", "onboard", "", "primary") : "") + tabs("sitesv", [["plants", "Plants"], ["contracts", "AMC contracts"], ["pm", "Preventive maintenance"]]) + body;
}

/* ---------- GST on invoices, recurring billing and GST screens ---------- */
const sumInv = (list, f) => total(list, f);
function billingTab() {
  const rows = S.sites.map(s => { const c = contractOf(s), b = c.billing, last = serviceInvoices(s)[0], ended = diff(c.end) < 0;
    return tr([`<b>${esc(s.name)}</b><small>${esc(cname(s.customer))}</small>`, `${b.cycle}`, `${inr(b.amount)}<small>+ ${b.rate ?? 18}% GST = ${inr(withGst(b.amount, b.rate ?? 18))}</small>`, ended ? "–" : b.paused ? "Paused" : due(b.next), last ? `${last.no}<small>${fdate(last.issued)}${last.auto ? ", automatic" : ""}</small>` : "–", badge(ended ? "Ended" : b.paused ? "Paused" : b.auto ? "Automatic" : "Manual", ended ? "bad" : b.paused ? "mute" : b.auto ? "ok" : "info"),
      can("finance") || can("service") ? `<span class="row">${ended ? "" : btn("Raise now", "billNow", s.id, "sm")}${ended ? "" : btn(b.paused ? "Resume" : "Pause", "billToggle", s.id, "sm ghost")}${btn("Edit", "editContract", s.id, "sm ghost")}</span>` : ""]); });
  const upcoming = S.sites.filter(s => { const c = contractOf(s); return c.billing.auto && !c.billing.paused && c.billing.next <= addDays(today(), 30) && c.billing.next <= c.end; });
  return `<div class="kpi-r">${[["Plants on recurring billing", S.sites.filter(s => s.contract.billing.auto && !s.contract.billing.paused).length], ["Invoices due in 30 days", upcoming.length], ["Value of those, with GST", short(total(upcoming, s => withGst(s.contract.billing.amount, s.contract.billing.rate ?? 18)))]].map(([k, n]) => `<div class="card kpi"><small>${k}</small><b>${n}</b></div>`).join("")}</div>` +
    card("Recurring service billing", table(["Plant", "Billed", "Each invoice", "Next invoice", "Last invoice", "Mode", ""], rows), can("finance") ? btn("Raise all that are due", "billAll", "", "sm primary") : "") +
    `<p class="muted pad">Invoices on automatic billing are raised on their due date when the app opens. The amount and cycle come from each service contract.</p>`;
}
const gstWindow = () => { const p = tab("gstp", "90"); return [p, p === "all" ? "0000-00-00" : day(-(+p))]; };
function gstTab() {
  const [p, from] = gstWindow(), list = S.invoices.filter(v => v.issued >= from).sort((a, b) => b.issued.localeCompare(a.issued)), g = list.map(gstSplit);
  const t = k => total(g, x => x[k]);
  return `<div class="an-f"><div class="an-c" role="group">${[["30", "30 days"], ["90", "3 months"], ["all", "All time"]].map(([v, l]) => `<button class="${p === v ? "on" : ""}" data-act="tab" data-id="gstp:${v}" aria-pressed="${p === v}">${l}</button>`).join("")}</div></div>
  <div class="kpi-r">${[["Taxable value", short(total(list, v => v.amount))], ["CGST", short(t("cgst"))], ["SGST", short(t("sgst"))], ["IGST", short(t("igst"))]].map(([k, n]) => `<div class="card kpi"><small>${k}</small><b>${n}</b></div>`).join("")}</div>` +
    card("GST charged on invoices", table(["Invoice", "Date", "Customer", "Taxable value", "CGST", "SGST", "IGST", "Total"], list.map((v, i) => tr([`<b>${v.no}</b>`, fdate(v.issued), `${esc(cname(v.customer))}<small>${esc(by("customers", v.customer)?.gst || "No GSTIN")}</small>`, inr(v.amount), g[i].cgst ? inr(g[i].cgst) : "–", g[i].sgst ? inr(g[i].sgst) : "–", g[i].igst ? inr(g[i].igst) : "–", `<b>${inr(invTotal(v))}</b>`], "inv", v.id)), "No invoices in this period"), btn("Export", "csvGst", "", "sm ghost", "download-minimalistic-bold-duotone")) +
    `<p class="muted pad">Tax is split into CGST and SGST for customers in ${COMPANY.state}, and charged as IGST for other states. This is a summary of the demo invoices, not a GST return. Tevoren's accountant confirms rates, HSN/SAC codes and filing.</p>`;
}
A.csvGst = () => { const [, from] = gstWindow(); csv("gst", [["Invoice", "Date", "Customer", "GSTIN", "Taxable value", "CGST", "SGST", "IGST", "Total"], ...S.invoices.filter(v => v.issued >= from).map(v => { const g = gstSplit(v); return [v.no, v.issued, cname(v.customer), by("customers", v.customer)?.gst || "", v.amount, g.cgst, g.sgst, g.igst, invTotal(v)]; })]); };

const gstRows = (x, g) => g.intra ? `<tr><td>CGST at ${gstRate(x) / 2}%</td><td>${inr(g.cgst)}</td></tr><tr><td>SGST at ${gstRate(x) / 2}%</td><td>${inr(g.sgst)}</td></tr>` : `<tr><td>IGST at ${gstRate(x)}%</td><td>${inr(g.igst)}</td></tr>`;
A.inv = id => drawer(() => {
  const x = by("invoices", id); if (!x) return ""; const c = by("customers", x.customer), g = gstSplit(x), left = invDue(x), known = total(x.rcpts || [], r => r.a), src = by("projects", x.forId) ? "projects/" : "sites/";
  return drHead(esc(cname(x.customer)), x.no, badge(paid(x))) + `<div class="dr-body"><div class="quote"><table><tbody><tr><td>${esc(x.desc)}</td><td>${inr(x.amount)}</td></tr>${gstRows(x, g)}<tr class="total"><td>Invoice total</td><td>${inr(invTotal(x))}</td></tr><tr><td>Received</td><td>− ${inr(x.paid)}</td></tr><tr class="total"><td>Left to receive</td><td>${inr(left)}</td></tr></tbody></table></div>
  <dl class="props flat"><div><dt>For</dt><dd>${sees(src.slice(0, -1)) ? `<a class="link" href="#/${src}${x.forId}">${esc(refName(x.forId))}</a>` : esc(refName(x.forId))}</dd></div><div><dt>Sent on</dt><dd>${fdate(x.issued)}${x.auto ? ` <small class="muted">raised automatically</small>` : ""}</dd></div><div><dt>Pay by</dt><dd>${left > 0 ? due(x.due) : fdate(x.due)}</dd></div><div><dt>Customer GSTIN</dt><dd>${esc(c?.gst || "Not given")}</dd></div><div><dt>Place of supply</dt><dd>${esc(stateOf(c))}</dd></div></dl>
  <h4>Receipts</h4>${x.paid ? `${x.paid > known ? `<div class="ln"><span>Received earlier</span><b>${inr(x.paid - known)}</b></div>` : ""}${(x.rcpts || []).map((r, i) => `<div class="ln"><span>${fdate(r.at)}, ${esc(r.m)}</span><b>${inr(r.a)}</b>${can("finance") ? xBtn("delRcpt", id + ":" + i, "Remove this receipt") : ""}</div>`).join("")}` : `<p class="muted">No money received yet.</p>`}
  <br><div class="row wrap">${left > 0 ? btn("Record receipt", "receipt", id, "primary") : ""}${btn("Edit", "editInv", id)}${btn("Print invoice", "printInv", id, "", "printer-bold-duotone")}${delBtn("invoices", id)}</div></div>`;
});
const rateField = v => ({ k: "rate", l: "GST rate", t: "select", o: GST_RATES, v: v ?? 18 });
A.newInvoice = () => form("New invoice", [{ k: "forId", l: "Project / service plant", t: "select", full: 1, o: [...S.projects.map(p => [p.id, p.code + " " + p.name]), ...S.sites.map(s => [s.id, s.name + " (service)"])] }, { k: "desc", l: "Description", req: 1, v: "O&M monthly service" }, { k: "amount", l: "Value before GST (₹)", t: "number", req: 1, pos: 1 }, rateField(), { k: "due", l: "Due date", t: "date", v: day(15), req: 1, from: today() }], d => {
  const src = by("projects", d.forId) || by("sites", d.forId), no = nextInv();
  S.invoices.unshift({ id: uid("v"), no, customer: src.customer, forId: d.forId, desc: d.desc, amount: +d.amount, rate: +d.rate, issued: today(), due: d.due, paid: 0 }); commit("Created " + no, cname(src.customer)); }, { note: "GST is added on top of this value." });
A.editInv = id => { const x = by("invoices", id); form("Edit " + x.no, [{ k: "desc", l: "Description", v: x.desc, req: 1, full: 1 }, { k: "amount", l: "Value before GST (₹)", t: "number", v: x.amount, req: 1, pos: 1 }, rateField(gstRate(x)), { k: "due", l: "Pay by", t: "date", v: x.due, req: 1 }], d => {
  const next = { ...x, amount: +d.amount, rate: +d.rate };
  if (invTotal(next) < x.paid) { toast(`${inr(x.paid)} is already received, so the total can't be less`, "bad"); return false; }
  if (d.due < x.issued) { toast("The due date is before the invoice date", "bad"); return false; }
  Object.assign(x, d, { amount: +d.amount, rate: +d.rate }); commit("Edited " + x.no, x.no); }); };

/* documents on the Tevoren letterhead are in documents.js */

/* permissions: contract and schedule changes sit with the service desk, billing runs with finance */
Object.assign(ANY, { editContract: ["service", "finance"], renewQuote: ["service"], printRenewal: ["service"], addPM: ["service"], editPM: ["service"], pmDel: ["service"], pmToggle: ["service"], pmNow: ["service"], runAuto: ["service", "finance"], billNow: ["finance", "service"], billToggle: ["finance", "service"], billAll: ["finance"], csvGst: ["finance"], printInv: ["finance"], printQuote: ["sales"], printSlip: ["hr"] });

/* what a customer sees about their own service contract: plan, response times, renewal, next planned work */
const custContractCard = () => card("Your service contract", cSites().map(s => { const c = contractOf(s), [st, tone] = contractState(s), next = S.pm.filter(p => p.site === s.id && !p.paused).sort((a, b) => a.next.localeCompare(b.next))[0];
  return `<div class="cu-ct"><div class="row between"><b>${esc(s.name)}</b>${badge(st, tone)}</div><dl class="facts"><div><dt>Contract</dt><dd>${esc(c.type)}</dd></div><div><dt>Term</dt><dd>${fdate(c.start)} to ${fdate(c.end)}</dd></div><div><dt>Response plan</dt><dd>${esc(c.tier)}: reply within ${slaOf(s.id, "High")[0]} h and fix within ${slaOf(s.id, "High")[1]} h for a high-severity complaint</dd></div><div><dt>Next planned maintenance</dt><dd>${next ? `${esc(next.title)}, ${esc(next.equip)}, ${fdate(next.next)}` : "None planned"}</dd></div></dl>${btn("Monthly service report", "siteReport", s.id, "sm", "document-text-bold-duotone")}</div>`; }).join("") || empty("No service contract yet"));
