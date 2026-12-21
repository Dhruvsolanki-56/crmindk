/* Stores, finance, people, service sites, complaints, analytics, access */

/* ---------- stores & purchase ---------- */
A.newRequest = forId => form("Material request", [
  { k: "item", l: "Item", t: "select", v: String(forId).startsWith("i") ? forId : "", o: S.items.map(i => [i.id, `${i.name} (${i.stock.Store || 0} ${i.unit} in store)`]), full: 1 },
  { k: "qty", l: "Quantity", t: "number", v: 1, req: 1, pos: 1 },
  { k: "forId", l: "For project / plant", t: "select", v: forId, o: [...S.projects.filter(p => !p.handed).map(p => [p.id, p.code]), ...S.sites.map(s => [s.id, s.name])].filter(o => S.role !== "operator" || me().sites.includes(o[0])) },
  { k: "note", l: "Reason", full: 1 },
], d => { const no = nextNo("requests", "MR-", 3); S.requests.unshift({ id: uid("m"), no, ...d, qty: +d.qty, by: me().id, status: "Requested", at: now() }); commit("Requested material " + no, refName(d.forId), "Request sent for approval"); });
A.reqOk = id => { const r = by("requests", id); if (r?.status !== "Requested") return; r.status = "Approved"; commit("Approved " + r.no, refName(r.forId)); };
A.reqNo = id => { const r = by("requests", id); form("Reject " + r.no, [{ k: "why", l: "Reason, shown to the person who asked", req: 1, full: 1 }], d => { r.status = "Rejected"; r.note = [r.note, "Rejected: " + d.why].filter(Boolean).join(". "); commit("Rejected " + r.no, r.no); }, { submit: "Reject" }); };
function move(item, qty, from, to, ref, consumed) {
  const i = by("items", item);
  i.stock[from] = (i.stock[from] || 0) - qty;
  if (!consumed && !String(to).startsWith("p")) i.stock[to] = (i.stock[to] || 0) + qty;
  S.moves.unshift({ at: now(), item, qty, from, to: consumed ? "Consumed" : to, ref, by: me().id });
}
A.issue = id => {
  const r = by("requests", id), i = by("items", r.item);
  if (r.status !== "Approved") return;
  if ((i.stock.Store || 0) < r.qty) return toast("Not enough stock in store, raise a PO", "bad");
  move(r.item, r.qty, "Store", r.forId, r.no); S.costs.push({ id: uid("x"), forId: r.forId, type: "Material", amt: r.qty * i.rate, at: today(), note: `${r.qty} × ${i.name}`, auto: r.no }); r.status = "Issued";
  commit(`Issued ${r.qty} × ${i.name}`, refName(r.forId), "Issued, stock and cost updated");
};
A.ack = id => { const r = by("requests", id); if (r?.status !== "Issued") return; r.status = "Acknowledged"; commit("Acknowledged receipt " + r.no, refName(r.forId)); };
/* against a request, or straight for the store when an item runs low */
A.order = id => A.po("", id);
A.po = (id, item) => {
  const i = by("items", id ? by("requests", id).item : item), r = id ? by("requests", id) : { forId: "Store", qty: Math.max(1, i.reorder * 2 - (i.stock.Store || 0)) };
  if (id && r.status !== "Approved") return;
  form(id ? "Order for " + r.no : "Order " + i.name, [
    { k: "vendor", l: "Vendor", t: "select", o: S.vendors, v: i.supplier }, { k: "qty", l: "Order quantity", t: "number", v: r.qty, req: 1, pos: 1 },
    { k: "rate", l: "Quoted rate (₹)", t: "number", v: i.rate, req: 1, pos: 1 }, { k: "eta", l: "Expected delivery", t: "date", v: day(5), req: 1, from: today() },
    { k: "rfq", l: "Vendor quotation / RFQ ref", ph: "e.g. FP/Q/221" },
  ], d => { if (id && +d.qty < r.qty) { toast(`Order at least the ${r.qty} ${i.unit} that were asked for`, "bad"); return false; } const no = nextNo("pos", "PO-"); S.pos.unshift({ id: uid("o"), no, vendor: d.vendor, item: i.id, qty: +d.qty, rate: +d.rate, rfq: d.rfq, forId: r.forId, req: r.id, status: "Ordered", pay: "Unpaid", date: today(), eta: d.eta }); if (id) r.status = "PO raised"; commit("Raised " + no, refName(r.forId)); }, { submit: "Create PO" });
};
A.grn = id => {
  const o = by("pos", id), left = o.qty - (o.got || 0), i = by("items", o.item);
  if (o.status !== "Ordered") return;
  form("Goods receipt · " + o.no, [{ k: "invref", l: "Vendor invoice reference", req: 1 }, { k: "q", l: `Quantity received, of ${left} ${esc(i.unit)}`, t: "number", v: left, req: 1, pos: 1, max: left }, { k: "rest", l: "If some did not come", t: "select", o: ["Keep the rest on order", "Close the order"], full: 1 }], d => {
    const q = +d.q; o.grn = "GRN-" + (Math.max(771, ...S.pos.map(x => +String(x.grn || "").slice(4) || 0)) + 1); o.invref = d.invref; o.got = (o.got || 0) + q;
    const full = o.got >= o.qty || d.rest === "Close the order"; if (full) { o.status = "Received"; o.qty = o.got; }
    i.stock.Store = (i.stock.Store || 0) + q;
    S.moves.unshift({ at: now(), item: o.item, qty: q, from: o.vendor, to: "Store", ref: o.grn, by: me().id });
    const r = o.req && by("requests", o.req); if (r && full) r.status = "Approved";
    commit(`Recorded ${o.grn} for ${o.no}`, refName(o.forId), !full ? `${q} received, ${o.qty - o.got} still to come` : r ? "Received, you can now issue it" : "Stock updated");
  });
};
A.payPo = id => { const o = by("pos", id); if (o.pay === "Paid" || o.status !== "Received") return; o.pay = "Paid"; o.paidOn = today(); commit("Marked vendor bill paid", o.no, `${inr(o.qty * o.rate)} to ${o.vendor} marked paid`); };
A.move = id => {
  const i = by("items", id), locs = [["Store", "Central store"], ...S.sites.map(s => [s.id, s.name])];
  form("Stock movement · " + i.name, [{ k: "type", l: "Type", t: "select", o: ["Transfer", "Return to store", "Consumption"] }, { k: "from", l: "From", t: "select", o: locs }, { k: "to", l: "To", t: "select", o: locs, v: locs[1]?.[0], hint: "Ignored for consumption" }, { k: "qty", l: "Quantity", t: "number", v: 1, req: 1 }], d => {
    const to = d.type === "Return to store" ? "Store" : d.to, q = +d.qty;
    if (!(q > 0) || q > (i.stock[d.from] || 0)) { toast(`Only ${i.stock[d.from] || 0} available there`, "bad"); return false; }
    if (d.type !== "Consumption" && to === d.from) { toast("Choose a different destination", "bad"); return false; }
    move(id, q, d.from, to, d.type, d.type === "Consumption"); if (d.type === "Consumption" && d.from === "Store") S.costs.push({ id: uid("x"), forId: "Store", type: "Material", amt: q * i.rate, at: today(), note: `${q} × ${i.name} used`, auto: "Stores" });
    commit(`${d.type}: ${q} × ${i.name}`, refName(d.from));
  });
};
const itemClash = (d, id) => { const x = S.items.find(i => i.id !== id && (i.code.toLowerCase() === d.code.toLowerCase() || i.name.toLowerCase() === d.name.toLowerCase())); if (x) toast(`${x.name} (${x.code}) already exists`, "bad"); return !!x; };
A.newItem = () => form("New item", [{ k: "name", l: "Name", req: 1 }, { k: "code", l: "Item code", req: 1 }, { k: "cat", l: "Category", t: "select", o: ["Equipment", "Consumable", "Chemical", "Spare part"] }, { k: "unit", l: "Unit", v: "nos", req: 1 }, { k: "supplier", l: "Supplier", t: "select", o: S.vendors }, { k: "rate", l: "Rate (₹)", t: "number", req: 1, pos: 1 }, { k: "reorder", l: "Reorder level", t: "number", v: 5, req: 1 }, { k: "qty", l: "Opening stock", t: "number", v: 0 }], ({ qty, ...d }) => { if (itemClash(d)) return false; const id = uid("i"); S.items.push({ id, ...d, rate: +d.rate, reorder: +d.reorder, stock: { Store: +qty } }); if (+qty) S.moves.unshift({ at: now(), item: id, qty: +qty, from: "Opening stock", to: "Store", ref: "Opening stock", by: me().id }); UIS.it = id; UIS.inv = "stock"; commit("Added item", d.name); });
A.addVendor = () => form("Add vendor", [{ k: "n", l: "Vendor name", req: 1, full: 1 }, { k: "contact", l: "Contact person" }, { k: "phone", l: "Phone", t: "tel" }], d => { if (S.vendors.some(v => v.toLowerCase() === d.n.toLowerCase())) { toast(d.n + " is already in the list", "bad"); return false; } S.vendors.push(d.n); S.vendorInfo = { ...S.vendorInfo, [d.n]: { contact: d.contact, phone: d.phone, terms: "30 days" } }; commit("Added vendor", d.n); });

/* ---------- billing & finance ---------- */
A.csvInv = () => csv("invoices", [["Invoice", "Customer", "Against", "Amount", "Received", "Due", "Status"], ...S.invoices.map(x => [x.no, cname(x.customer), refName(x.forId), x.amount, x.paid, x.due, paid(x)])]);
A.newInvoice = () => form("New invoice", [{ k: "forId", l: "Project / service plant", t: "select", full: 1, o: [...S.projects.map(p => [p.id, p.code + " " + p.name]), ...S.sites.map(s => [s.id, s.name + " (service)"])] }, { k: "desc", l: "Description", req: 1, v: "O&M monthly service" }, { k: "amount", l: "Amount (₹)", t: "number", req: 1, pos: 1 }, { k: "due", l: "Due date", t: "date", v: day(15), req: 1, from: today() }], d => { const src = by("projects", d.forId) || by("sites", d.forId), no = nextInv(); S.invoices.unshift({ id: uid("v"), no, customer: src.customer, forId: d.forId, desc: d.desc, amount: +d.amount, issued: today(), due: d.due, paid: 0 }); commit("Created " + no, cname(src.customer)); });
A.receipt = id => { const x = by("invoices", id); form("Record receipt · " + x.no, [{ k: "a", l: "Amount received (₹)", t: "number", v: x.amount - x.paid, req: 1, pos: 1 }, { k: "m", l: "Mode", t: "select", o: ["NEFT / RTGS", "Cheque", "UPI"] }], d => { if (!(+d.a > 0) || +d.a > x.amount - x.paid) { toast(`Only ${inr(x.amount - x.paid)} is left to receive`, "bad"); return false; } x.paid += +d.a; (x.rcpts ||= []).push({ a: +d.a, m: d.m, at: today() }); commit(`Receipt ${inr(+d.a)} by ${d.m}`, x.no); }); };
A.expense = () => form("Add expense", [{ k: "forId", l: "Against", t: "select", o: [...S.projects.map(p => [p.id, p.code]), ...S.sites.map(s => [s.id, s.name])] }, { k: "type", l: "Type", t: "select", o: ["Manpower", "Material", "Other"] }, { k: "amt", l: "Amount (₹)", t: "number", req: 1, pos: 1 }, { k: "at", l: "Date", t: "date", v: today(), req: 1 }, { k: "note", l: "What for", req: 1, full: 1, ph: "Crane hire, diesel, labour" }], d => { if (d.at > today()) { toast("An expense can't be in the future", "bad"); return false; } S.costs.push({ id: uid("x"), ...d, amt: +d.amt }); commit("Recorded expense of " + inr(+d.amt), refName(d.forId)); });

/* ---------- people & payroll ---------- */
const month = e => {
  const at = S.attendance.filter(a => a.emp === e.id && a.approved), absent = at.filter(a => a.status === "Absent").length, ot = at.reduce((a, x) => a + (x.ot || 0), 0);
  const back = (S.reimb || []).filter(r => r.emp === e.id).reduce((a, r) => a + r.amt, 0), perDay = e.basic / 30, otPay = Math.round(ot * perDay / 8 * 1.5), loss = Math.round(absent * perDay);
  return { days: at.filter(a => a.status === "Present").length, absent, ot, otPay, loss, back, net: back + e.basic + e.allow + otPay - e.deduct - loss };
};
A.attOk = id => { const a = by("attendance", id); if (a.approved) return; a.approved = true; commit("Approved attendance", uname(a.emp)); };
A.attAll = () => { S.attendance.forEach(a => a.approved = true); commit("Approved all pending attendance", "HR"); };
A.attFix = id => { const a = by("attendance", id); form("Attendance correction", [{ k: "in", l: "Check-in", t: "time", v: a.in }, { k: "out", l: "Check-out", t: "time", v: a.out }, { k: "status", l: "Status", t: "select", o: ["Present", "Absent", "Leave", "Weekly off"], v: a.status }, { k: "ot", l: "Overtime hours", t: "number", v: a.ot, max: 12 }, { k: "why", l: "Reason", req: 1, full: 1 }], d => { const here = d.status === "Present"; if (here && !d.in) { toast("Enter the check-in time, or change the status", "bad"); return false; } if (!here) d.in = d.out = d.ot = ""; S.payRun = null; a.history = [...(a.history || []), { in: a.in, out: a.out, status: a.status }]; Object.assign(a, { in: d.in, out: d.out, status: d.status, ot: +d.ot, correction: d.why, approved: false }); commit("Corrected attendance", uname(a.emp), "Saved, needs approval"); }, { note: "The original entry is kept in history" }); };
A.roster = v => { const [sid, k] = v.split(":"), s = by("sites", sid); form(`Shift ${k} · ${s.name}`, [{ k: "op", l: "Operator", t: "select", o: operators().map(u => { const other = S.sites.find(x => x.id !== sid && x.roster[k][0] === u); return [u, uname(u) + (other ? ` (also at ${other.name})` : "")]; }), v: s.roster[k][0] }, { k: "sup", l: "Supervisor", t: "select", o: S.users.filter(u => /supervisor|engineer/i.test(u.title) && u.role !== "customer").map(u => [u.id, u.name]), v: s.roster[k][1] }], d => { const twice = Object.keys(SHIFTS).find(x => x !== k && s.roster[x][0] === d.op); if (twice) { toast(`${uname(d.op)} already works shift ${twice} here`, "bad"); return false; } const old = by("users", s.roster[k][0]); s.roster[k] = [d.op, d.sup]; if (old && !Object.values(s.roster).some(r => r[0] === old.id)) old.sites = (old.sites || []).filter(x => x !== sid); [d.op, d.sup].forEach(x => { const u = by("users", x); u.sites = [...new Set([...(u.sites || []), sid])]; }); commit(`Updated shift ${k} roster`, s.name); }); };
A.newLeave = () => form("Leave or weekly off", [{ k: "kind", l: "Type", t: "select", o: ["Leave", "Weekly off"], full: 1 }, { k: "emp", l: "Employee", t: "select", o: S.employees.map(e => [e.id, uname(e.id)]) }, { k: "why", l: "Reason", req: 1 }, { k: "from", l: "From", t: "date", v: day(3), req: 1, from: day(-60) }, { k: "to", l: "To", t: "date", v: day(3), req: 1 }], d => { const l = S.leaves.find(x => x.emp === d.emp && x.status !== "Rejected" && x.from <= d.to && x.to >= d.from); if (l) { toast(`${uname(d.emp)} is already away ${fdate(l.from)} to ${fdate(l.to)}`, "bad"); return false; } if (d.to < d.from) { toast("'To' is before 'From'", "bad"); return false; } S.leaves.unshift({ id: uid("lv"), ...d, status: "Pending", cover: "" }); commit("Added leave request", uname(d.emp)); });
A.leaveOk = id => { const l = by("leaves", id); form("Approve leave", [{ k: "c", l: "Replacement cover", t: "select", o: S.employees.filter(e => e.id !== l.emp).sort((a, b) => (b.dept === by("employees", l.emp)?.dept) - (a.dept === by("employees", l.emp)?.dept)).map(e => [e.id, uname(e.id)]), full: 1 }], d => { const busy = S.leaves.find(x => x.emp === d.c && x.status === "Approved" && x.from <= l.to && x.to >= l.from); if (busy) { toast(uname(d.c) + " is away on those days too", "bad"); return false; } l.status = "Approved"; l.cover = d.c; commit("Approved leave with cover", uname(l.emp)); }); };
A.newEmp = () => form("Add employee", [{ k: "name", l: "Name", req: 1 }, { k: "title", l: "Designation", req: 1 }, { k: "dept", l: "Department", t: "select", o: ["Sales", "Projects", "Stores", "Accounts & HR", "Service", "Operations"] }, { k: "site", l: "Assigned to", t: "select", o: ["Motera office", ...S.sites.map(s => [s.id, s.name])] }, { k: "shift", l: "Shift", t: "select", o: ["General", "A", "B", "C"] }, { k: "basic", l: "Monthly basic (₹)", t: "number", req: 1, pos: 1 }], d => { const id = uid("u"); S.payRun = null; UIS.hr = "emp"; S.users.push({ id, name: d.name, role: "staff", title: d.title }); S.employees.push({ id, dept: d.dept, site: d.site, shift: d.shift, basic: +d.basic, allow: Math.round(d.basic * .2), deduct: Math.round(d.basic * .07), manager: "u1", joined: today() }); commit("Added employee", d.name); });
/* everyone who can run a plant, and who has the fewest shifts already */
const operators = () => S.users.filter(u => /operator/i.test(u.title)).map(u => u.id);
const freeOps = () => { const n = u => S.sites.reduce((a, s) => a + Object.values(s.roster).filter(r => r[0] === u).length, 0); return operators().sort((a, b) => n(a) - n(b)); };
const placeOf = e => refName(e.site);
A.emp = id => drawer(() => {
  const e = by("employees", id), u = by("users", id); if (!e) return "";
  const days = S.attendance.filter(a => a.emp === id).sort((a, b) => a.date.localeCompare(b.date)), jobs = S.tasks.filter(t => t.who === id && !["Done", "Cancelled"].includes(t.status)), off = S.leaves.filter(l => l.emp === id), m = month(e);
  return drHead(esc(u.title), esc(u.name), can("hr") ? btn("Edit", "editEmp", id, "sm") + btn("Payslip", "slip", id, "sm") + delBtn("employees", id, "sm") : "") + `<div class="dr-body"><dl class="props flat"><div><dt>Works at</dt><dd>${esc(placeOf(e))}</dd></div><div><dt>Shift</dt><dd>${e.shift === "General" ? "Office hours" : `Shift ${e.shift}, ${SHIFTS[e.shift].join(" to ")}`}</dd></div><div><dt>Reports to</dt><dd>${person(e.manager)}</dd></div><div><dt>Joined</dt><dd>${fdate(e.joined)}</dd></div>${can("hr") ? `<div><dt>Pay this month</dt><dd>${inr(m.net)}</dd></div>` : ""}</dl>
    <h4>Last 7 days</h4><div class="pw">${days.slice(-7).map(a => `<button class="${a.status !== "Present" ? "off" : a.approved ? "" : "wait"}" data-act="att" data-id="${a.id}" title="${fdate(a.date)}: ${a.status}"><small>${new Date(a.date + "T00:00").toLocaleDateString("en-IN", { weekday: "short" })}</small><b>${a.status === "Present" ? a.in : "Off"}</b></button>`).join("") || `<p class="muted">No attendance yet.</p>`}</div>
    <h4>Open tasks</h4>${jobs.map(t => `<button class="ln" data-act="task" data-id="${t.id}"><span>${esc(t.title)}</span>${due(t.due)}</button>`).join("") || `<p class="muted">No open tasks.</p>`}
    ${can("hr") && (S.reimb || []).some(x => x.emp === id) ? `<h4>Repaid to ${esc(u.name.split(" ")[0])}</h4>${S.reimb.filter(x => x.emp === id).map(x => `<div class="ln"><span>${esc(x.why)}, ${fdate(x.at)}</span><b>${inr(x.amt)}</b>${xBtn("del", "reimb:" + x.id, "Delete this repayment")}</div>`).join("")}` : ""}
    <h4>Leave</h4>${off.map(l => `<div class="ln"><span>${fdate(l.from)} to ${fdate(l.to)}, ${esc(l.why.toLowerCase())}</span>${badge(l.status)}</div>`).join("") || `<p class="muted">No leave booked.</p>`}</div>`;
});
A.slip = id => drawer(() => { const e = by("employees", id), m = month(e), u = by("users", id); return drHead("Payslip preview · " + new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }), esc(u.name), btn("Print", "print", "", "sm", "printer-bold-duotone")) + `<div class="dr-body"><p class="muted">${esc(u.title)} · ${e.dept} · joined ${fdate(e.joined)}</p><div class="quote"><table><tbody><tr><td>Basic</td><td>${inr(e.basic)}</td></tr><tr><td>Allowances</td><td>${inr(e.allow)}</td></tr><tr><td>Reimbursements</td><td>${inr(m.back)}</td></tr><tr><td>Overtime (${m.ot} h)</td><td>${inr(m.otPay)}</td></tr><tr><td>Deductions</td><td>− ${inr(e.deduct)}</td></tr><tr><td>Absence (${m.absent} d)</td><td>− ${inr(m.loss)}</td></tr><tr class="total"><td>Payable</td><td>${inr(m.net)}</td></tr></tbody></table></div><p class="muted">${m.days} approved days in this demo window. Preview only.</p></div>`; });
A.payOk = () => { if (S.attendance.some(a => !a.approved)) return toast("Approve all attendance first", "bad"); S.payRun = today(); commit("Reviewed payroll preview", "HR"); };

/* ---------- service sites ---------- */
/* a typing slip, not a bad reading: below zero or a hundred times the limit */
const oddValue = (r, v) => Math.abs(v) > Math.max(1e4, Math.abs(r.max) * 100) || (r.min >= 0 && v < 0);
const outOf = (r, v) => v !== "" && v != null && (+v < r.min || +v > r.max);
/* every figure in a column shows the same decimals */
const places = (logs, k) => Math.min(2, Math.max(0, ...logs.map(l => (String(l.values[k] ?? "").split(".")[1] || "").length)));
const logTable = (site, logs) => `<div class="lt">${table(["Shift", "Entered", ...site.readings.map(r => `${esc(r.label)}<small> ${esc(r.unit)}</small>`), "Status"], logs.map(l => tr([`${fdate(l.date)}, ${l.shift}<small>${esc(uname(l.by))}</small>`, `${l.at ? l.at.slice(11, 16) : "–"}<small>due ${l.sched}</small>`, ...site.readings.map(r => l.values[r.key] == null ? "–" : `<span class="${outOf(r, l.values[r.key]) ? "oor" : ""}">${Number.isFinite(+l.values[r.key]) ? (+l.values[r.key]).toFixed(places(logs, r.key)) : l.values[r.key]}</span>`), badge(l.status)], "log", l.id)), "No logbook entries yet")}</div>`;
const logsFor = id => S.logs.filter(l => l.site === id).sort((a, b) => (b.date + b.shift).localeCompare(a.date + a.shift));
A.log = id => drawer(() => {
  const l = by("logs", id); if (!l) return ""; const s = by("sites", l.site);
  return drHead(`${esc(s.name)} · Shift ${l.shift}`, "Logbook " + fdate(l.date), badge(l.status)) + `<div class="dr-body"><dl class="facts"><div><dt>Operator</dt><dd>${person(l.by)}</dd></div><div><dt>Scheduled</dt><dd>${l.sched}</dd></div><div><dt>Actual entry</dt><dd>${ftime(l.at)}</dd></div></dl>
  <div class="readings">${s.readings.map(r => `<div class="${outOf(r, l.values[r.key]) ? "bad" : ""}"><small>${esc(r.label)}</small><b>${l.values[r.key] ?? "–"}<span> ${esc(r.unit)}</span></b><em>range ${r.min}–${r.max}</em></div>`).join("")}</div>
  ${l.checks?.length ? `<h4>Equipment</h4><dl class="props flat">${l.checks.map(([n, v]) => `<div><dt>${esc(n)}</dt><dd class="${v === "OK" ? "" : "late"}">${esc(v)}</dd></div>`).join("")}</dl>` : ""}${l.list != null ? `<p class="muted">${l.list} of ${CHECKS.length} daily checks ticked.</p>` : ""}
  ${l.notes ? `<p class="box">${esc(l.notes)}</p>` : ""}${photo(l.photo, "big")}${l.review ? `<p class="box"><b>Supervisor:</b> ${esc(l.review)}</p>` : ""}
  ${(l.corrections || []).map(c => `<p class="muted">Corrected ${ftime(c.at)} by ${uname(c.by)}: ${esc(c.why)} (original ${esc(c.old)})</p>`).join("")}
  <div class="row wrap">${(can("verify") || S.role === "service" || S.role === "owner") && l.status !== "Verified" ? btn("Review & verify", "verifyLog", id, "primary", "shield-check-bold-duotone") : ""}${l.status !== "Missed" && (can("verify") || can("log")) ? btn("Correct a reading", "fixLog", id) : ""}</div>
  <p class="muted">Ranges are examples. The software flags entries for human review; it does not control the plant.</p></div>`;
});
A.verifyLog = id => { const l = by("logs", id); form("Supervisor review", [{ k: "n", l: "Review note", t: "textarea", req: 1 }], d => { l.review = d.n; l.status = "Verified"; commit("Verified logbook entry", refName(l.site)); }); };
A.fixLog = id => { const l = by("logs", id), s = by("sites", l.site); form("Correct reading", [{ k: "key", l: "Reading", t: "select", o: s.readings.map(r => [r.key, r.label]) }, { k: "v", l: "Correct value", t: "number", req: 1, neg: 1 }, { k: "why", l: "Reason", req: 1, full: 1 }], d => { const rd = s.readings.find(r => r.key === d.key); if (oddValue(rd, +d.v)) { toast(`Check the value. ${d.v} can't be right for ${rd.label}.`, "bad"); return false; } l.corrections = [...(l.corrections || []), { at: now(), by: me().id, why: d.why, old: `${d.key} = ${l.values[d.key]}` }]; l.values[d.key] = +d.v; if (l.status !== "Late") l.status = s.readings.some(r => outOf(r, l.values[r.key])) ? "Exception" : "Submitted"; commit("Corrected a logbook reading", s.name); }, { note: "The original value is preserved" }); };
A.csvLog = id => { const s = by("sites", id); csv("logbook-" + id, [["Date", "Shift", "Operator", "Status", ...s.readings.map(r => r.label)], ...logsFor(id).map(l => [l.date, l.shift, uname(l.by), l.status, ...s.readings.map(r => l.values[r.key])])]); };
A.renew = id => { const s = by("sites", id); form("Renew contract", [{ k: "end", l: "New end date", t: "date", v: (e => { const x = new Date((e > today() ? e : today()) + "T00:00"); x.setFullYear(x.getFullYear() + 1); return iso(x); })(s.contract.end), req: 1 }, { k: "value", l: "Annual value (₹)", t: "number", v: s.contract.value, req: 1, pos: 1 }], d => { if (d.end <= s.contract.end || d.end <= today()) { toast(`Choose a date after ${fdate(s.contract.end > today() ? s.contract.end : today())}`, "bad"); return false; } s.contract.end = d.end; s.contract.value = +d.value; commit("Renewed service contract", s.name); }); };
const readingBad = (s, d, r) => +d.max <= +d.min ? (toast("The highest value must be above the lowest", "bad"), true) : s.readings.some(x => x !== r && x.label.toLowerCase() === d.label.toLowerCase()) ? (toast(`${d.label} is already in this logbook`, "bad"), true) : false;
A.addReading = id => { const s = by("sites", id); form("Add reading field", [{ k: "label", l: "Parameter", req: 1 }, { k: "unit", l: "Unit" }, { k: "min", l: "Lowest normal", t: "number", v: 0, req: 1, neg: 1 }, { k: "max", l: "Highest normal", t: "number", v: 100, req: 1, neg: 1 }, { k: "freq", l: "How often", t: "select", o: FREQ }], d => { if (readingBad(s, d)) return false; s.readings.push({ key: uid("r"), label: d.label, unit: d.unit, min: +d.min, max: +d.max, freq: d.freq }); commit("Added logbook field " + d.label, s.name); }); };
function onboard(lead) {
  form(lead ? "Create service contract" : "Onboard third-party plant", [
    { k: "cust", l: "Customer", v: lead?.name, req: 1 }, { k: "name", l: "Plant name", req: 1, v: lead ? lead.name.split(" ")[0] + " plant" : "" },
    { k: "address", l: "Address", v: lead?.location, full: 1, req: 1 }, { k: "audit", l: "Plant audit findings", t: "textarea" },
    { k: "eq", l: "Equipment (comma separated)", full: 1, req: 1, v: "Feed pump, Filtration, RO skid" },
    { k: "value", l: "Annual contract value (₹)", t: "number", v: 600000, req: 1, pos: 1 }, { k: "visits", l: "Service frequency", t: "select", o: ["Daily, 3 shifts", "Weekly visit", "Monthly visit"] },
    { k: "start", l: "Start", t: "date", v: today(), req: 1 }, { k: "end", l: "End", t: "date", v: day(365), req: 1 },
    ...["A", "B", "C"].map((s, i) => ({ k: s, l: `Shift ${s} operator`, t: "select", o: operators().map(u => [u, uname(u)]), v: freeOps()[i] })),
  ], d => {
    if (d.end <= d.start) { toast("The contract must end after it starts", "bad"); return false; }
    if (new Set([d.A, d.B, d.C]).size < 3) { toast("Each shift needs a different operator", "bad"); return false; }
    if (S.sites.some(s => s.name.toLowerCase() === d.name.toLowerCase())) { toast("A plant called " + d.name + " already exists", "bad"); return false; }
    if (!d.eq.split(",").some(x => x.trim())) { toast("List at least one piece of equipment", "bad"); return false; }
    const c = custFor({ name: d.cust, contact: lead?.contact || "", phone: lead?.phone || "", location: d.address, customer: lead?.customer }), sid = uid("s");
    S.sites.push({ id: sid, name: d.name, customer: c, type: "Third-party", address: d.address, audit: d.audit, equipment: d.eq.split(",").map(x => x.trim()).filter(Boolean), scope: "O&M of existing plant", contact: { name: lead?.contact || "", phone: lead?.phone || "" }, contract: { start: d.start, end: d.end, value: +d.value, visits: d.visits }, readings: by("sites", "s2").readings.map(r => ({ ...r })), roster: { A: [d.A, "u7"], B: [d.B, "u7"], C: [d.C, "u7"] }, grad: S.sites.length });
    ["u7", d.A, d.B, d.C].forEach(u => { const x = by("users", u); x.sites = [...new Set([...(x.sites || []), sid])]; });
    if (lead) lead.converted = sid;
    commit("Onboarded service plant", d.name, "Service site created, no installation project needed");
  }, { submit: "Start O&M" });
}
A.onboard = () => onboard();

/* ---------- complaints ---------- */
const ticketTable = list => table(["Ticket", "Customer / plant", "Issue", "Severity", "Status", "Assigned", "Age"], list.map(t => tr([`<b>${t.no}</b>`, `${esc(cname(t.customer))}<small class="muted"> ${esc(refName(t.site))}</small>`, esc(t.cat), badge(t.sev), badge(t.status) + (slaState(t) ? ` <small class="late">${slaState(t)}</small>` : ""), t.assignee ? person(t.assignee) : "–", t.status === "Closed" ? "Closed " + fdate(t.closed) : Math.max(0, -diff(t.created.slice(0, 10))) + "d"], "go", "tickets/" + t.id)), "No tickets");
const tlog = (t, text) => t.updates.push({ at: now(), by: me().id, text });
A.assign = id => { const t = by("tickets", id); form("Assign corrective action", [{ k: "cause", l: "Likely cause (after checking evidence)", t: "textarea", v: t.cause, req: 1 }, { k: "who", l: "Responsible person", t: "select", o: [...operators(), "u12"].map(u => [u, uname(u)]), v: t.assignee }, { k: "due", l: "Deadline", t: "date", v: day(1), req: 1, from: today() }], d => { Object.assign(t, { cause: d.cause, assignee: d.who, due: d.due, status: "In progress", resolution: null }); tlog(t, `Action assigned to ${uname(d.who)}, due ${fdate(d.due)}.`); commit("Assigned action on " + t.no, refName(t.site), "Assigned, visible in the site app"); }); };
A.verifyT = id => { const t = by("tickets", id); form("Verify resolution", [{ k: "ok", l: "Result", t: "select", o: ["Verified", "Send back for rework"] }, { k: "n", l: "Verification note", t: "textarea", req: 1 }], d => { const ok = d.ok === "Verified"; t.status = ok ? "Await customer" : "In progress"; tlog(t, `${ok ? "Verified" : "Returned"}: ${d.n}`); commit(`${ok ? "Verified" : "Returned"} ${t.no}`, refName(t.site), ok ? "Customer asked to confirm" : "Sent back"); }); };

/* ---------- analytics ---------- */
A.csvTk = () => csv("tickets", [["Ticket", "Customer", "Plant", "Category", "Severity", "Status", "Raised", "Rating"], ...S.tickets.map(t => [t.no, cname(t.customer), refName(t.site), t.cat, t.sev, t.status, t.created, t.rating])]);
