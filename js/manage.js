/* Deleting, restoring, cancelling and the remaining add/edit forms. Loaded last. */

/* ---------- who may use which action. A list means any one of them is enough ---------- */
const NEED = {
  sales: "newLead editLead leadNext lose follow survey quote win toStage leadDoc addNote newCust logCall",
  project: "newProject editProject editStage stageDone addStage addDoc okDoc handover",
  finance: "billMs newInvoice receipt expense payPo billMonth editInv delRcpt",
  task: "newTask editTask addSub", request: "newRequest ack",
  stock: "reqOk reqNo issue po order grn move newItem editItem addVendor vendor delVendor",
  hr: "attOk attAll attFix attAdd newLeave leaveOk leaveNo newEmp editEmp slip payOk reimburse",
  service: "assign renew addReading editReading delReading editSite newVisit editVisit doneVisit newTicket onboard",
};
const ANY = { toProject: ["sales", "project"], toContract: ["sales", "service"], roster: ["hr", "service"], verifyT: ["service", "verify"], verifyLog: ["service", "verify"], fixLog: ["verify", "log"], raise: ["ticket"], confirm: ["ticket"], reopen: ["ticket"], rateVisit: ["ticket"] };
Object.entries(NEED).forEach(([p, l]) => l.split(" ").forEach(a => ANY[a] = [p]));
allowed = a => a === "approveQ" || a === "restore" || a === "perm" || a === "purge" ? S.role === "owner" : !ANY[a] || ANY[a].some(can);

/* ---------- small parts ---------- */
const mine = id => S.role === "owner" || id === me()?.id;
const xBtn = (act, id, label) => `<button type="button" class="x-b" data-act="${act}" data-id="${esc(id)}" aria-label="${esc(label)}" title="${esc(label)}">${X}</button>`;
const delBtn = (coll, id, cls = "", label = "Delete") => { const x = by(coll, id), d = DEL[coll]; return x && d.can(x) ? btn(label, "del", coll + ":" + id, "ghost danger " + cls) : ""; };
let askFn = null;
function ask(title, body, label, fn) {
  $("#modal")?.remove(); askFn = fn;
  const m = document.createElement("div"); m.id = "modal"; m.className = "scrim";
  m.innerHTML = `<div class="modal ask" role="alertdialog" aria-label="${esc(title)}"><h2>${esc(title)}</h2><div class="ask-b">${body}</div><footer><button class="btn ghost" data-act="close">${fn ? "Keep it" : "Close"}</button>${fn ? `<button class="btn primary danger" data-act="yes">${esc(label)}</button>` : ""}</footer></div>`;
  $("#layer").append(m); $("footer .btn", m).focus();
}
A.yes = () => { const f = askFn; askFn = null; $("#modal")?.remove(); f?.(); };

/* ---------- what can be deleted, what stops it and what goes with it ---------- */
const count = (n, w) => n && (n === 1 ? "1 " + w : `${n} ${w.endsWith("y") ? w.slice(0, -1) + "ies" : w + "s"}`);
const tied = id => [count(S.invoices.filter(v => v.forId === id).length, "invoice"), count(S.pos.filter(o => o.forId === id).length, "purchase order"), count(S.requests.filter(r => r.forId === id).length, "material request"), count(S.costs.filter(c => c.forId === id).length, "expense"), count(S.employees.filter(e => e.site === id).length, "employee") ];
const DEL = {
  leads: { n: "enquiry", can: () => can("sales"), name: l => l.name, go: "sales", uses: l => [l.converted && by("projects", l.converted) && "the project " + refName(l.converted), l.converted && by("sites", l.converted) && "the plant " + refName(l.converted)] },
  customers: { n: "customer", can: () => can("sales"), name: c => c.name, go: "customers", uses: c => [count(S.projects.filter(p => p.customer === c.id).length, "project"), count(S.sites.filter(s => s.customer === c.id).length, "plant"), count(S.invoices.filter(v => v.customer === c.id).length, "invoice"), count(S.tickets.filter(t => t.customer === c.id).length, "complaint"), count(leadsOf(c).length, "enquiry")] },
  projects: { n: "project", can: () => can("project"), name: p => p.code + " " + p.name, go: "projects", uses: p => [...tied(p.id), count(S.sites.filter(s => s.project === p.id).length, "plant")], takes: p => [["tasks", S.tasks.filter(t => t.src === p.id)]],
    after: p => S.leads.filter(l => l.converted === p.id).forEach(l => { delete l.converted; p.lead = l.id; }), back: p => { const l = by("leads", p.lead); if (l && !l.converted) l.converted = p.id; } },
  tasks: { n: "task", can: t => can("task"), name: t => t.title, uses: () => [], after: t => { t.held = S.tasks.filter(x => x.dep === t.id).map(x => { x.dep = ""; return x.id; }); }, back: t => { (t.held || []).forEach(id => { const x = by("tasks", id); if (x) x.dep = t.id; }); delete t.held; } },
  sites: { n: "plant", can: () => can("service"), name: s => s.name, go: "sites", uses: s => [...tied(s.id), count(S.tickets.filter(t => t.site === s.id).length, "complaint"), count(S.logs.filter(l => l.site === s.id).length, "logbook entry"), S.items.some(i => i.stock[s.id] > 0) && "stock kept there"], takes: s => [["tasks", S.tasks.filter(t => t.src === s.id)], ["visits", S.visits.filter(v => v.site === s.id)], ["hand", S.hand.filter(h => h.site === s.id)]],
    after: s => { S.users.forEach(u => { if (u.sites) u.sites = u.sites.filter(x => x !== s.id); }); S.leads.forEach(l => { if (l.converted === s.id) { delete l.converted; s.lead = l.id; } }); }, back: s => { Object.values(s.roster).flat().forEach(id => { const u = by("users", id); if (u) u.sites = [...new Set([...(u.sites || []), s.id])]; }); const l = by("leads", s.lead); if (l && !l.converted) l.converted = s.id; } },
  tickets: { n: "complaint", can: t => t.status === "New" && (can("service") || (S.role === "customer" && t.customer === me().customer)), name: t => t.no, uses: t => [t.status !== "New" && "work that has already started"] },
  items: { n: "item", can: () => can("stock"), name: i => i.name, uses: i => [total(Object.values(i.stock), x => x) > 0 && `${total(Object.values(i.stock), x => x)} ${i.unit} still in stock`, count(S.requests.filter(r => r.item === i.id && ["Requested", "Approved", "PO raised", "Issued"].includes(r.status)).length, "open request"), count(S.pos.filter(o => o.item === i.id && (o.status === "Ordered" || o.pay !== "Paid")).length, "open order")] },
  requests: { n: "request", can: r => ["Requested", "Rejected"].includes(r.status) && (can("stock") || r.by === me().id), name: r => r.no, uses: () => [] },
  pos: { n: "order", verb: "Cancel", can: o => can("stock") && o.status === "Ordered" && !o.got, name: o => `${o.no} to ${o.vendor}`, uses: () => [], after: o => { const r = by("requests", o.req); if (r) r.status = "Approved"; }, back: o => { const r = by("requests", o.req); if (r) r.status = "PO raised"; } },
  invoices: { n: "invoice", can: () => can("finance"), name: v => v.no, uses: v => [v.paid > 0 && `${inr(v.paid)} received against it. Remove the receipt first`],
    after: v => { const b = by("projects", v.forId)?.billing.find(b => `${b.n} ${b.pct}%` === v.desc); if (b) b.inv = false; }, back: v => { const b = by("projects", v.forId)?.billing.find(b => `${b.n} ${b.pct}%` === v.desc); if (b) b.inv = true; } },
  costs: { n: "expense", can: c => can("finance") && !c.auto, name: c => `${inr(c.amt)} on ${refName(c.forId)}`, uses: () => [] },
  reimb: { n: "repayment", can: () => can("hr"), name: r => `${inr(r.amt)} to ${uname(r.emp)}`, uses: () => [], after: () => S.payRun = null },
  employees: { n: "employee", can: e => can("hr") && e.id !== me().id, name: e => uname(e.id), uses: e => [by("users", e.id)?.role !== "staff" && "a login in this demo", ...S.sites.flatMap(s => Object.keys(SHIFTS).filter(k => s.roster[k].includes(e.id)).map(k => `shift ${k} at ${s.name}`)), count(S.tasks.filter(t => t.who === e.id && isLive(t)).length, "open task"), count(openTickets().filter(t => t.assignee === e.id).length, "open complaint"), count(S.visits.filter(v => v.by === e.id && !v.done).length, "planned visit")],
    takes: e => [["users", S.users.filter(u => u.id === e.id)], ["attendance", S.attendance.filter(a => a.emp === e.id)], ["leaves", S.leaves.filter(l => l.emp === e.id)]], after: () => S.payRun = null },
  leaves: { n: "leave", can: () => can("hr"), name: l => `${uname(l.emp)}, ${fdate(l.from)}`, uses: () => [] },
  visits: { n: "visit", can: v => can("service") && !v.done, name: v => v.what, uses: () => [] },
  hand: { n: "handover note", can: h => mine(h.by), name: h => "shift " + h.shift, uses: () => [] },
};
A.del = v => {
  const [coll, id] = v.split(":"), d = DEL[coll], x = by(coll, id); if (!x) return;
  if (!d.can(x)) return toast("This can't be deleted any more, or your role can't delete it", "bad");
  const uses = d.uses(x).filter(Boolean), verb = d.verb || "Delete", name = d.name(x), takes = (d.takes?.(x) || []).filter(t => t[1].length);
  if (uses.length) return ask(`${name} can't be deleted`, `<p>It is still linked to:</p><ul>${uses.map(u => `<li>${esc(u)}</li>`).join("")}</ul><p class="muted">Deleting it would leave those records without a home.</p>`);
  const also = takes.filter(t => t[0] !== "users").map(([k, l]) => count(l.length, { tasks: "task", visits: "visit", hand: "handover note", attendance: "attendance entry", leaves: "leave record" }[k]));
  ask(`${verb} ${name}?`, `<p>${also.length ? `This also removes ${esc(also.join(" and "))}. ` : ""}The owner can bring it back from Access & audit.</p>`, `${verb} ${d.n}`, () => remove(coll, x, name));
};
function remove(coll, x, name) {
  const d = DEL[coll], taken = (d.takes?.(x) || []).flatMap(([k, l]) => l.map(r => [k, r]));
  [[coll, x], ...taken].forEach(([k, r]) => S[k].splice(S[k].indexOf(r), 1));
  S.bin.unshift({ id: uid("z"), coll, rec: x, with: taken, n: d.n, name, at: now(), by: me().id }); S.bin.length = Math.min(S.bin.length, 60);
  d.after?.(x);
  const here = location.hash.split("/")[2] === x.id;
  commit(`${d.verb === "Cancel" ? "Cancelled" : "Deleted"} ${d.n} ${name}`, name, `${name} ${d.verb === "Cancel" ? "cancelled" : "deleted"}`);
  if (here) location.hash = location.hash.split("/").slice(0, 2).join("/");
}
A.restore = id => {
  const b = by("bin", id); if (!b) return;
  if (b.coll === "projects" && S.projects.some(p => p.code === b.rec.code)) return toast("Another project now uses this code", "bad");
  S.bin.splice(S.bin.indexOf(b), 1); [[b.coll, b.rec], ...b.with].forEach(([k, r]) => S[k].unshift(r)); DEL[b.coll].back?.(b.rec);
  commit(`Restored ${b.n} ${b.name}`, b.name, `${b.name} is back`);
};
A.purge = () => ask("Empty the deleted list?", `<p>${plural(S.bin.length, "record")} will be gone for good.</p>`, "Empty the list", () => { S.bin = []; commit("Emptied the deleted list", "Access & audit"); });
const binBody = () => card("Deleted records", `<div class="lv">${S.bin.map(b => `<article>${ava(b.by)}<span><b>${esc(b.name)}</b><small>${esc(b.n[0].toUpperCase() + b.n.slice(1))}, removed by ${esc(uname(b.by))} on ${ftime(b.at)}${b.with.length ? `, with ${plural(b.with.length, "linked record")}` : ""}</small></span>${btn("Restore", "restore", b.id, "sm")}</article>`).join("") || empty("Nothing has been deleted")}</div>`, S.bin.length ? btn("Empty the list", "purge", "", "sm ghost danger") : "");

/* ---------- small things go at once, Undo brings them back ---------- */
A.delDoc = v => { const [coll, id, i] = v.split(":"), x = by(coll, id), [d] = x.docs.splice(+i, 1), n = docOf(d).n; commit("Removed document " + n, x.code || x.name, n + " removed"); };
A.delStep = v => { const [id, i] = v.split(":"), t = by("tasks", id), [s] = t.subs.splice(+i, 1); commit("Removed step " + s.t, t.title, "Step removed"); };
A.delComment = v => { const [id, i] = v.split(":"), t = by("tasks", id); if (!mine(t.comments[+i]?.by)) return; t.comments.splice(+i, 1); commit("Removed a comment", t.title, "Comment removed"); };
A.delNote = v => { const [coll, id, i] = v.split(":"), x = by(coll, id); if (!mine(x.activities[+i]?.by)) return; x.activities.splice(+i, 1); commit("Removed a note", x.name, "Note removed"); };
A.delReading = v => { const [id, i] = v.split(":"), s = by("sites", id), r = s.readings[+i]; if (s.readings.length < 2) return toast("A logbook needs at least one reading", "bad"); ask(`Stop recording ${r.label}?`, "<p>Operators will no longer see it. Values already entered stay in old entries.</p>", "Remove reading", () => { s.readings.splice(s.readings.indexOf(r), 1); commit("Removed reading " + r.label, s.name); }); };
A.delVendor = n => {
  const uses = [count(S.items.filter(i => i.supplier === n).length, "item"), count(S.pos.filter(o => o.vendor === n && (o.status === "Ordered" || o.pay !== "Paid")).length, "open order or unpaid bill").toString().replace(/bills$/, "bills")].filter(x => x && x !== "0");
  if (uses.length) return ask(`${n} can't be deleted`, `<p>It is still linked to:</p><ul>${uses.map(u => `<li>${esc(u)}</li>`).join("")}</ul><p class="muted">Choose another supplier for those first.</p>`);
  ask(`Delete ${n}?`, "<p>Paid orders from this vendor stay in the list.</p>", "Delete vendor", () => { S.vendors.splice(S.vendors.indexOf(n), 1); commit("Deleted vendor " + n, n); });
};

/* ---------- one invoice, opened ---------- */
A.inv = id => drawer(() => {
  const x = by("invoices", id); if (!x) return ""; const left = owedOn(x), known = total(x.rcpts || [], r => r.a), src = by("projects", x.forId) ? "projects/" : "sites/";
  return drHead(esc(cname(x.customer)), x.no, badge(paid(x))) + `<div class="dr-body"><div class="quote"><table><tbody><tr><td>${esc(x.desc)}</td><td>${inr(x.amount)}</td></tr><tr><td>Received</td><td>− ${inr(x.paid)}</td></tr><tr class="total"><td>Left to receive</td><td>${inr(left)}</td></tr></tbody></table></div>
  <dl class="props flat"><div><dt>For</dt><dd>${sees(src.slice(0, -1)) ? `<a class="link" href="#/${src}${x.forId}">${esc(refName(x.forId))}</a>` : esc(refName(x.forId))}</dd></div><div><dt>Sent on</dt><dd>${fdate(x.issued)}</dd></div><div><dt>Pay by</dt><dd>${left > 0 ? due(x.due) : fdate(x.due)}</dd></div></dl>
  <h4>Receipts</h4>${x.paid ? `${x.paid > known ? `<div class="ln"><span>Received earlier</span><b>${inr(x.paid - known)}</b></div>` : ""}${(x.rcpts || []).map((r, i) => `<div class="ln"><span>${fdate(r.at)}, ${esc(r.m)}</span><b>${inr(r.a)}</b>${can("finance") ? xBtn("delRcpt", id + ":" + i, "Remove this receipt") : ""}</div>`).join("")}` : `<p class="muted">No money received yet.</p>`}
  <br><div class="row wrap">${left > 0 ? btn("Record receipt", "receipt", id, "primary") : ""}${btn("Edit", "editInv", id)}${btn("Print", "print")}${delBtn("invoices", id)}</div></div>`;
});
A.openInv = id => { A.go("finance"); setTimeout(() => A.inv(id), 60); };
A.openItem = id => { UIS.inv = "stock"; UIS.it = id; A.go("inventory"); render(true); };
A.delRcpt = v => { const [id, i] = v.split(":"), x = by("invoices", id), [r] = x.rcpts.splice(+i, 1); x.paid -= r.a; commit(`Removed receipt of ${inr(r.a)}`, x.no, "Receipt removed, the balance is open again"); };
A.editInv = id => { const x = by("invoices", id); form("Edit " + x.no, [{ k: "desc", l: "Description", v: x.desc, req: 1, full: 1 }, { k: "amount", l: "Amount (₹)", t: "number", v: x.amount, req: 1, pos: 1 }, { k: "due", l: "Pay by", t: "date", v: x.due, req: 1 }], d => {
  if (+d.amount < x.paid) { toast(`${inr(x.paid)} is already received, so it can't be less`, "bad"); return false; }
  if (d.due < x.issued) { toast("The due date is before the invoice date", "bad"); return false; }
  Object.assign(x, d, { amount: +d.amount }); commit("Edited " + x.no, x.no); }); };
/* every cost, so a wrong one can be found and removed */
const expenseList = () => { const all = S.costs.slice().sort((a, b) => (b.at || "").localeCompare(a.at || "")), show = UIS.exAll ? all : all.slice(0, 8);
  return card("Every expense", `<div class="lv ex">${show.map(c => `<article><span><b>${esc(c.note || "Total before this month")}</b><small>${esc(refName(c.forId))}, ${esc(c.type.toLowerCase())}${c.at ? `, ${fdate(c.at)}` : ""}${c.auto ? `, from stores ${esc(c.auto === "Stores" ? "" : c.auto)}` : ""}</small></span><strong>${inr(c.amt)}</strong>${DEL.costs.can(c) ? xBtn("del", "costs:" + c.id, "Delete this expense") : "<i class='x-b'></i>"}</article>`).join("") || empty("No expenses yet")}</div>${all.length > show.length ? `<button class="q-more" data-act="tab" data-id="exAll:1">Show ${all.length - show.length} more</button>` : ""}`); };

/* ---------- forms that were missing ---------- */
A.newCust = () => form("New customer", [{ k: "name", l: "Company", req: 1 }, { k: "contact", l: "Contact person", req: 1 }, { k: "phone", l: "Phone", t: "tel" }, { k: "email", l: "Email", t: "email" }, { k: "city", l: "Location" }, { k: "gst", l: "GST number" }], d => {
  if (S.customers.some(c => c.name.toLowerCase() === d.name.toLowerCase())) { toast(d.name + " is already a customer", "bad"); return false; }
  const id = uid("c"); S.customers.push({ id, ...d }); commit("Added customer", d.name); A.go("customers/" + id); });
A.newProject = () => form("New project", [{ k: "name", l: "Project name", req: 1, full: 1, ph: "e.g. 100 KLD STP" }, { k: "customer", l: "Customer", t: "select", o: S.customers.map(c => [c.id, c.name]) }, { k: "code", l: "Project code", v: nextNo("projects", "TV-P-"), req: 1 }, { k: "value", l: "Contract value (₹)", t: "number", req: 1, pos: 1 }, { k: "pm", l: "Project manager", t: "select", o: people(), v: "u3" }, { k: "start", l: "Start", t: "date", v: today(), req: 1 }, { k: "end", l: "Expected finish", t: "date", v: day(96), req: 1 }, { k: "site", l: "Site", full: 1 }], d => {
  if (d.end <= d.start) { toast("The finish must be after the start", "bad"); return false; }
  if (codeTaken(d.code)) { toast("Another project already uses the code " + d.code, "bad"); return false; }
  const id = uid("p"); S.projects.unshift({ id, ...d, value: +d.value, scope: "", team: [d.pm], stages: stagePlan(d.start, d.end), billing: [{ n: "Advance", pct: 30 }, { n: "Material supply", pct: 40 }, { n: "Commissioning", pct: 20 }, { n: "Handover", pct: 10 }], docs: [] });
  commit("Created project " + d.code, d.code); A.go("projects/" + id); });
A.newTicket = () => form("Log a complaint", [{ k: "site", l: "Plant", t: "select", o: S.sites.map(s => [s.id, `${s.name}, ${cname(s.customer)}`]), full: 1 }, { k: "cat", l: "Category", t: "select", o: ["Poor plant performance", "Leakage", "Equipment breakdown", "Water quality", "Service visit", "Other"] }, { k: "sev", l: "Severity", t: "select", o: ["Critical", "High", "Medium", "Low"], v: "High" }, { k: "desc", l: "What did the customer say?", t: "textarea", req: 1 }, { k: "photo", l: "Photo", t: "photo" }], d => {
  const no = nextNo("tickets", "TKT-"), id = uid("k"); S.tickets.unshift({ id, no, customer: by("sites", d.site).customer, ...d, status: "New", created: now(), updates: [{ at: now(), by: me().id, text: "Written down from a phone call." }] });
  UIS.tk = "open"; commit("Logged complaint " + no, refName(d.site), no + " logged, now assign it"); A.go("tickets/" + id); });
A.editVisit = id => { const v = by("visits", id); form("Change visit", [{ k: "what", l: "What for", v: v.what, req: 1, full: 1 }, { k: "date", l: "Date", t: "date", v: v.date, req: 1, from: v.date < today() ? v.date : today() }, { k: "by", l: "Who goes", t: "select", o: people(), v: v.by }], d => { Object.assign(v, d); commit("Changed visit to " + fdate(d.date), refName(v.site)); }, { del: "del:visits:" + id }); };
A.leaveNo = id => { const l = by("leaves", id); form("Reject leave", [{ k: "r", l: "Reason, shown to the employee", req: 1, full: 1 }], d => { l.status = "Rejected"; l.why += ". Rejected: " + d.r; commit("Rejected leave", uname(l.emp)); }, { submit: "Reject" }); };
A.attAdd = v => { const [emp, date] = v.split(":"), e = by("employees", emp), [a, b] = SHIFTS[e.shift] || ["09:30", "18:30"]; form(`${uname(emp)}, ${fdate(date)}`, [{ k: "status", l: "Status", t: "select", o: ["Present", "Absent", "Leave", "Weekly off"] }, { k: "ot", l: "Overtime hours", t: "number", v: 0, max: 12 }, { k: "in", l: "Check-in", t: "time", v: a }, { k: "out", l: "Check-out", t: "time", v: date === today() ? "" : b }, { k: "why", l: "Reason", req: 1, full: 1, ph: "Forgot to check in" }], d => {
  const here = d.status === "Present"; if (here && !d.in) { toast("Enter the check-in time", "bad"); return false; }
  S.payRun = null; S.attendance.push({ id: uid("a"), emp, date, in: here ? d.in : "", out: here ? d.out : "", status: d.status, ot: here ? +d.ot : 0, correction: d.why, approved: false }); commit("Added attendance", uname(emp), "Added, needs approval"); }, { note: "No check-in was recorded on this day" }); };
