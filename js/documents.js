/* Documents: every invoice, quotation, report and file on the Tevoren letterhead, previewed inside the system.
   A builder returns [title, body]; the same builder feeds the pop-up, the Documents screen and the customer portal. */

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"], TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const below100 = n => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
const below1000 = n => (n >= 100 ? ONES[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " : "") : "") + below100(n % 100);
const inWords = n => { n = Math.round(n); const cr = Math.floor(n / 1e7), lk = Math.floor(n % 1e7 / 1e5), th = Math.floor(n % 1e5 / 1e3), r = n % 1e3; return [cr && below100(cr) + " Crore", lk && below100(lk) + " Lakh", th && below100(th) + " Thousand", r && below1000(r)].filter(Boolean).join(" ") || "Zero"; };
const letterhead = () => `<header class="lh"><span class="mark">${ic("waterdrop-bold")}</span><div class="lh-n"><b>${esc(COMPANY.name)}</b><small>${esc(COMPANY.tag)}</small></div><address>${esc(COMPANY.office)}<br>${esc(COMPANY.phone)} · ${esc(COMPANY.email)} · ${esc(COMPANY.web)}<br>GSTIN ${esc(COMPANY.gstin)}</address></header>`;
const docFoot = () => `<footer class="lf"><div><b>Bank details</b><br>${esc(COMPANY.bank)}</div><div><b>Terms</b><br>${esc(COMPANY.terms)}</div><p>Sample document from the working demo. GSTIN and bank details are placeholders until Tevoren confirms them.</p></footer>`;
const paperOf = (body, cls = "") => `<div class="paper ${cls}">${letterhead()}${body}${docFoot()}</div>`;
const metaList = rows => `<dl class="dm-l">${rows.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const billTo = c => `<div class="dm-b"><small>Bill to</small><b>${esc(c.name)}</b><br>${esc(c.city || "")}${c.city ? ", " : ""}${esc(stateOf(c))}<br>GSTIN ${esc(c.gst || "not given")}</div>`;

/* the pop-up preview */
function docPreview(title, body) {
  $("#modal")?.remove(); const m = document.createElement("div"); m.id = "modal"; m.className = "scrim";
  m.innerHTML = `<div class="modal wide docm" role="dialog" aria-label="${esc(title)}"><header class="dr-h"><div><h2>${esc(title)}</h2><small>Preview on the Tevoren letterhead</small></div><div class="row"><button class="btn primary" data-act="printNow">${ic("printer-bold-duotone")}Print or save as PDF</button><button class="icon-btn" data-act="close" aria-label="Close">${X}</button></div></header>${paperOf(body)}</div>`;
  $("#layer").append(m);
}
const showDoc = d => d ? docPreview(...d) : toast("There is nothing to show for this yet", "bad");
A.printNow = () => window.print();

/* ---------- the documents themselves ---------- */
const invDoc = id => {
  const x = by("invoices", id), c = by("customers", x.customer), g = gstSplit(x);
  return [x.no, `<h2 class="dt">Tax invoice</h2><div class="dm">${billTo(c)}${metaList([["Invoice no.", x.no], ["Date", fdate(x.issued)], ["Pay by", fdate(x.due)], ["Place of supply", esc(stateOf(c))], ["Against", esc(refName(x.forId))]])}</div>
  <table class="dt-t"><thead><tr><th>Description</th><th>Taxable value</th></tr></thead><tbody><tr><td>${esc(x.desc)}<br><small>${esc(refName(x.forId))}</small></td><td>${inr(x.amount)}</td></tr>${gstRows(x, g)}<tr class="total"><td>Invoice total</td><td>${inr(invTotal(x))}</td></tr>${x.paid ? `<tr><td>Received</td><td>− ${inr(x.paid)}</td></tr><tr class="total"><td>Balance</td><td>${inr(invDue(x))}</td></tr>` : ""}</tbody></table>
  <p class="words">Amount in words: Rupees ${inWords(invTotal(x))} only</p>`];
};
const quoteDoc = (id, ver) => {
  const l = by("leads", id), q = ver ? l.quotes.find(x => x.v === +ver) : l.quotes.at(-1); if (!q) return null;
  const k = 1 + q.margin / 100, lines = q.items.map(i => Math.round(i.q * i.c * k)), total0 = quoteTotal(q); if (lines.length) lines[lines.length - 1] += total0 - lines.reduce((a, b) => a + b, 0);
  const c = by("customers", l.customer), gst = Math.round(total0 * .18);
  return [`Quotation v${q.v}, ${l.name}`, `<h2 class="dt">Quotation</h2><div class="dm"><div class="dm-b"><small>Prepared for</small><b>${esc(l.name)}</b><br>${esc(l.contact)}<br>${esc(l.location)}${c?.gst ? `<br>GSTIN ${esc(c.gst)}` : ""}</div>${metaList([["Quotation no.", `QT-${l.id.toUpperCase()}-V${q.v}`], ["Date", fdate(q.date)], ["Valid until", fdate(addDays(q.date, 30))], ["Service line", esc(l.line || "–")], ["Prepared by", esc(uname(l.owner))]])}</div>
  <p class="words"><b>Subject:</b> ${esc(l.requirement)}</p>
  <table class="dt-t"><thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead><tbody>${q.items.map((i, n) => `<tr><td>${esc(i.d)}</td><td>${i.q}</td><td>${inr(lines[n])}</td></tr>`).join("")}<tr><td colspan="2">Quotation value</td><td>${inr(total0)}</td></tr><tr><td colspan="2">GST at 18%</td><td>${inr(gst)}</td></tr><tr class="total"><td colspan="2">Total with GST</td><td>${inr(total0 + gst)}</td></tr></tbody></table>
  <p class="words">Amount in words: Rupees ${inWords(total0 + gst)} only</p>${l.survey ? `<h4 class="dt-h">Site survey notes</h4><p>${esc(l.survey)}</p>` : ""}<h4 class="dt-h">Commercial terms (sample)</h4><p>Payment follows the project milestones agreed in the order. Prices are valid for 30 days. Delivery and commissioning dates are confirmed with the order.</p>`];
};
const slipDoc = id => {
  const e = by("employees", id), m = month(e), u = by("users", id), mon = new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  return [`Payslip, ${u.name}`, `<h2 class="dt">Payslip, ${mon}</h2><div class="dm"><div class="dm-b"><small>Employee</small><b>${esc(u.name)}</b><br>${esc(u.title)}<br>${esc(e.dept)}</div>${metaList([["Joined", fdate(e.joined)], ["Works at", esc(refName(e.site))], ["Approved days", String(m.days)]])}</div>
  <table class="dt-t"><thead><tr><th>Earnings and deductions</th><th>Amount</th></tr></thead><tbody><tr><td>Basic</td><td>${inr(e.basic)}</td></tr><tr><td>Allowances</td><td>${inr(e.allow)}</td></tr><tr><td>Reimbursements</td><td>${inr(m.back)}</td></tr><tr><td>Overtime (${m.ot} h)</td><td>${inr(m.otPay)}</td></tr><tr><td>Deductions</td><td>− ${inr(e.deduct)}</td></tr><tr><td>Absence (${m.absent} d)</td><td>− ${inr(m.loss)}</td></tr><tr class="total"><td>Payable</td><td>${inr(m.net)}</td></tr></tbody></table>
  <p class="words">Preview only. PF, ESI, professional tax and TDS rules are confirmed with Tevoren before real payroll.</p>`];
};
const readingTable = s => { const l = lastLog(s, true); return l ? table(["Reading", "Value", "Example normal range"], s.readings.map(r => tr([esc(r.label), `${l.values[r.key] ?? "–"} ${esc(r.unit)}`, `${r.min} to ${r.max} ${esc(r.unit)}`]))) + `<p class="muted">Verified entry of ${fdate(l.date)}, shift ${l.shift}. Ranges are examples; Tevoren engineers set the real limits.</p>` : `<p class="muted">No verified readings yet.</p>`; };
const visitDoc = id => {
  const v = by("visits", id), s = by("sites", v.site);
  return [`Service report, ${s.name}`, `<h2 class="dt">Service visit report</h2><div class="dm"><div class="dm-b"><small>Plant</small><b>${esc(s.name)}</b><br>${esc(cname(s.customer))}<br>${esc(s.address)}</div>${metaList([["Visit date", fdate(v.date)], ["Work", esc(v.what)], ["Visited by", esc(uname(v.by))], ["Contract", esc(contractOf(s).type)]])}</div><h4 class="dt-h">What was done</h4><p>${esc(v.note || "Not recorded yet.")}</p>${v.photo ? photo(v.photo, "big") : ""}<h4 class="dt-h">Verified readings</h4>${readingTable(s)}`];
};
/* a month of the plant's records in one page, for the customer file */
const siteReportDoc = id => {
  const s = by("sites", id), c = contractOf(s), from = day(-30), logs = S.logs.filter(l => l.site === id && l.date >= from), days = Math.min(30, Math.max(1, -diff(c.start))), need = days * 3, n = k => logs.filter(l => l.status === k).length;
  const tk = S.tickets.filter(t => t.site === id && t.created.slice(0, 10) >= from), shut = tk.filter(t => t.status === "Closed"), down = total(shut, t => t.resolution?.downtime || 0);
  const pm = S.pm.filter(p => p.site === id), pmDone = pm.flatMap(p => (p.hist || []).filter(h => h.at >= from).map(h => ({ ...h, p }))), pmDue = pm.filter(p => pmState(p)[0] === "Overdue");
  const visits = visitsOf(id).filter(v => v.done && v.date >= from), moves = S.moves.filter(m => m.to === id && m.at.slice(0, 10) >= from), exc = logs.filter(l => l.status === "Exception");
  const fix = shut.length ? Math.round(total(shut, t => (new Date(t.closed) - new Date(t.created)) / 36e5) / shut.length) : 0;
  return [`Monthly service report, ${s.name}`, `<h2 class="dt">Monthly service report</h2><div class="dm"><div class="dm-b"><small>Plant</small><b>${esc(s.name)}</b><br>${esc(cname(s.customer))}<br>${esc(s.address)}</div>${metaList([["Period", `${fdate(from)} to ${fdate(today())}`], ["Contract", esc(c.type)], ["Response plan", esc(c.tier)], ["Contract ends", fdate(c.end)]])}</div>
  <h4 class="dt-h">Logbook</h4><table class="dt-t"><tbody><tr><td>Entries expected</td><td>${need}</td></tr><tr><td>Entries recorded</td><td>${logs.length - n("Missed")}</td></tr><tr><td>Recorded late</td><td>${n("Late")}</td></tr><tr><td>Missed</td><td>${n("Missed")}</td></tr><tr><td>Flagged for review</td><td>${exc.length}</td></tr></tbody></table>${exc.length ? `<p>${exc.map(l => `${fdate(l.date)}, shift ${l.shift}: ${esc(l.notes || "reading outside the example range")}`).join("<br>")}</p>` : ""}
  <h4 class="dt-h">Complaints</h4><table class="dt-t"><tbody><tr><td>Raised in the period</td><td>${tk.length}</td></tr><tr><td>Closed</td><td>${shut.length}</td></tr><tr><td>Average time to fix</td><td>${shut.length ? fix + " h" : "–"}</td></tr><tr><td>Plant downtime recorded</td><td>${down} h</td></tr></tbody></table>
  <h4 class="dt-h">Maintenance</h4><table class="dt-t"><tbody><tr><td>Engineer visits completed</td><td>${visits.length}</td></tr><tr><td>Planned maintenance completed</td><td>${pmDone.length}</td></tr><tr><td>Planned maintenance overdue</td><td>${pmDue.length}</td></tr></tbody></table>${pmDone.length ? `<p>${pmDone.map(h => `${fdate(h.at)}: ${esc(h.p.title)}, ${esc(h.p.equip)}`).join("<br>")}</p>` : ""}
  ${moves.length ? `<h4 class="dt-h">Spares and chemicals sent to the plant</h4><p>${moves.map(m => `${m.qty} ${esc(itemOf(m.item).unit)} ${esc(itemOf(m.item).name)}, ${fdate(m.at)}`).join("<br>")}</p>` : ""}
  <h4 class="dt-h">Latest verified readings</h4>${readingTable(s)}<div class="sign"><span>Prepared by, Tevoren service desk</span><span>Received by, ${esc(cname(s.customer))}</span></div>`];
};
const renewalDoc = s => { const c = contractOf(s), q = c.renewQuote || { value: c.value, at: today() }, gst = Math.round(q.value * .18), b = c.billing, per = Math.round(q.value / (b.cycle === "Quarterly" ? 4 : 12));
  return ["Renewal quotation", `<h2 class="dt">Service contract renewal</h2><div class="dm">${billTo(by("customers", s.customer))}${metaList([["Quotation date", fdate(q.at)], ["Plant", esc(s.name)], ["Current term ends", fdate(c.end)], ["Next term", `${fdate(addDays(c.end, 1))} to ${fdate(addMonths(c.end, 12))}`], ["Response plan", esc(c.tier)]])}</div>
  <table class="dt-t"><thead><tr><th>Item</th><th>Amount</th></tr></thead><tbody><tr><td>${esc(c.type)}, one year<br><small>${esc(CONTRACT_TYPES[c.type])}</small></td><td>${inr(q.value)}</td></tr><tr><td>GST at 18%</td><td>${inr(gst)}</td></tr><tr class="total"><td>Total for the year</td><td>${inr(q.value + gst)}</td></tr></tbody></table>
  <p class="words">Billed ${b.cycle.toLowerCase()}: ${inr(per)} plus GST each time. Amount in words: Rupees ${inWords(q.value + gst)} only</p><h4 class="dt-h">Response targets</h4>${tierTable(c.tier)}`]; };

/* a stored file: the real picture or PDF when there is one, otherwise a clearly labelled sample sheet */
const drawingSheet = name => { const nodes = ["Equalisation tank", "Feed pump", "DAF unit", "UF skid", "RO skid", "Treated water"];
  return `<svg class="dwg" viewBox="0 0 720 270" role="img" aria-label="Sample process sheet for ${esc(name)}"><defs><marker id="ar" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L6 3L0 6z" fill="#1d6b57"/></marker></defs><rect x="1" y="1" width="718" height="268" fill="none" stroke="#1b1c1a"/>${nodes.map((n, i) => `<rect x="${22 + i * 114}" y="72" width="98" height="56" rx="6" fill="#f1f4f1" stroke="#1d6b57"/><text x="${71 + i * 114}" y="104" text-anchor="middle" font-size="11" fill="#1b1c1a">${n}</text>${i < 5 ? `<path d="M${122 + i * 114} 100h14" stroke="#1d6b57" marker-end="url(#ar)"/>` : ""}`).join("")}<g font-size="10" fill="#1b1c1a"><rect x="470" y="196" width="240" height="64" fill="none" stroke="#1b1c1a"/><text x="480" y="214">Drawing: ${esc(name)}</text><text x="480" y="230">Not to scale, sample sheet</text><text x="480" y="246">${esc(COMPANY.name)}</text></g></svg>`; };
const outlineSheet = name => { const pick = /checklist/i.test(name) ? ["Pre-start checks", "Electrical and instrument checks", "Hydro-test results", "Performance run readings", "Sign-off by customer"] : /manual/i.test(name) ? ["Process description", "Start-up and shut-down", "Daily checks and logbook", "Preventive maintenance", "Troubleshooting"] : /warranty|certificate/i.test(name) ? ["Equipment covered", "Warranty period and start date", "What is not covered", "How to raise a claim"] : /po|order/i.test(name) ? ["Customer order reference", "Items and quantities", "Price and taxes", "Payment milestones", "Delivery schedule"] : ["Purpose and scope", "Details", "Approvals", "Revision history"];
  return `<h4 class="dt-h">Contents</h4><ol class="outl">${pick.map(x => `<li>${x}</li>`).join("")}</ol>`; };
const fileDoc = (d, from) => {
  const m = d.n.match(/^(.*)\.(\w{2,4})$/), name = m ? m[1] : d.n, ext = m ? m[2].toUpperCase() : "FILE";
  const view = d.url?.startsWith("data:image") ? `<img class="shot big" src="${esc(d.url)}" alt="${esc(name)}">`
    : d.url?.startsWith("data:application/pdf") ? `<object class="pdfv" data="${esc(d.url)}" type="application/pdf"><p class="muted">This browser can't show the PDF here.</p></object>`
    : d.url ? `<p class="muted">This file type can't be previewed here.</p>`
    : /drawing|p&id|layout|\bga\b/i.test(d.n) ? drawingSheet(name) : outlineSheet(name);
  return [name, `<h2 class="dt">${esc(name)}</h2><div class="dm"><div class="dm-b"><small>${ext} file</small><b>${esc(d.n)}</b></div>${metaList([["Belongs to", esc(from || "–")], ["Status", d.ok === false ? "Waiting for approval" : "Approved"], ["Shared with customer", d.share ? "Yes" : "No"]])}</div>${view}${d.url ? `<p><a class="btn sm" download="${esc(d.n)}" href="${d.url}">Download the file</a></p>` : `<p class="words muted">Sample preview for the demo. An uploaded file opens here as it is.</p>`}`];
};
/* tiles on project and enquiry screens open the same preview */
const DOCPOOL = [];
const docPoolId = (d, x) => { const k = `${d.n}|${d.from || ""}|${d.url?.length || 0}`; let i = DOCPOOL.findIndex(p => p.k === k); if (i < 0) i = DOCPOOL.push({ k, d, from: d.from }) - 1; else DOCPOOL[i].d = d; return i; };
A.docView = id => { const p = DOCPOOL[+id]; if (p) docPreview(...fileDoc(p.d, p.from || "")); };

A.printInv = id => showDoc(invDoc(id));
A.printQuote = id => showDoc(quoteDoc(id));
A.printSlip = id => showDoc(slipDoc(id));
A.printReport = id => showDoc(visitDoc(id));
A.siteReport = id => showDoc(siteReportDoc(id));
A.printRenewal = id => showDoc(renewalDoc(by("sites", id)));

/* ---------- the Documents screen ---------- */
const KIND_ICON = { "Tax invoice": "bill-list-bold-duotone", Quotation: "document-add-bold-duotone", "Renewal quotation": "refresh-circle-bold-duotone", "Monthly report": "document-text-bold-duotone", "Visit report": "clipboard-check-bold-duotone", Payslip: "wallet-money-bold-duotone", "Project file": "folder-with-files-bold-duotone" };
const DOC_KINDS = { owner: "*", sales: ["Quotation", "Project file"], pm: ["Project file"], hr: ["Tax invoice", "Payslip"], service: ["Monthly report", "Visit report", "Renewal quotation", "Project file"], customer: ["Tax invoice", "Monthly report", "Visit report", "Renewal quotation", "Project file"] };
function docRegistry() {
  const out = [], add = e => out.push(e);
  S.invoices.forEach(v => add({ key: "inv:" + v.id, kind: "Tax invoice", title: v.no, sub: `${cname(v.customer)}, ${v.desc}`, date: v.issued, status: paid(v), cust: v.customer, build: () => invDoc(v.id) }));
  S.leads.forEach(l => l.quotes.forEach(q => add({ key: `qt:${l.id}:${q.v}`, kind: "Quotation", title: `QT-${l.id.toUpperCase()}-V${q.v}`, sub: l.name, date: q.date, status: q.status, build: () => quoteDoc(l.id, q.v) })));
  S.sites.forEach(s => { const c = contractOf(s);
    if (c.renewQuote) add({ key: "rn:" + s.id, kind: "Renewal quotation", title: `Renewal, ${s.name}`, sub: cname(s.customer), date: c.renewQuote.at, status: "Quoted", cust: s.customer, build: () => renewalDoc(s) });
    add({ key: "mr:" + s.id, kind: "Monthly report", title: `Monthly report, ${s.name}`, sub: `${cname(s.customer)}, last 30 days`, date: today(), status: "Ready", cust: s.customer, build: () => siteReportDoc(s.id) }); });
  (S.visits || []).filter(v => v.done).forEach(v => { const s = by("sites", v.site); add({ key: "vr:" + v.id, kind: "Visit report", title: `Visit, ${s.name}`, sub: v.what, date: v.date, status: "Done", cust: s.customer, build: () => visitDoc(v.id) }); });
  S.employees.forEach(e => add({ key: "ps:" + e.id, kind: "Payslip", title: `Payslip, ${uname(e.id)}`, sub: new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }), date: today(), status: S.payRun ? "Reviewed" : "Preview", build: () => slipDoc(e.id) }));
  S.projects.forEach(p => p.docs.forEach((x, i) => { const d = docOf(x); add({ key: `pf:${p.id}:${i}`, kind: "Project file", title: d.n, sub: `${p.code}, ${p.name}`, date: p.start, status: d.ok === false ? "Waiting" : "Approved", cust: d.ok !== false && d.share ? p.customer : null, build: () => fileDoc(d, p.code) }); }));
  return out;
}
const myDocs = () => { const k = DOC_KINDS[S.role]; return docRegistry().filter(d => k === "*" || k?.includes(d.kind)).filter(d => S.role !== "customer" || d.cust === myCust()); };
const docRow = (d, sel, act = "docSel") => `<button class="dk-r ${sel ? "on" : ""}" data-act="${act}" data-id="${esc(d.key)}" data-q="${esc((d.title + " " + d.sub + " " + d.kind).toLowerCase())}"><i class="dk-i">${ic(KIND_ICON[d.kind] || "document-bold-duotone")}</i><span class="dk-t"><b>${esc(d.title)}</b><small>${esc(d.kind)} · ${esc(d.sub)}</small></span><span class="dk-m"><small>${fdate(d.date)}</small>${badge(d.status)}</span></button>`;
const docFilter = el => { UIS.docq = el.value; const q = el.value.trim().toLowerCase(); $$(".dk-r").forEach(r => r.hidden = !!q && !r.dataset.q.includes(q)); $(".dk-none")?.toggleAttribute("hidden", !!$(".dk-r:not([hidden])")); };
const narrow = () => matchMedia("(max-width: 900px)").matches;
A.docSel = key => { const d = docRegistry().find(x => x.key === key); if (!d) return; if (narrow()) return showDoc(d.build()); UIS.doc = key; render(true); };
A.docOpen = key => showDoc(docRegistry().find(x => x.key === key)?.build());

P.documents = () => {
  const all = myDocs(), kinds = [...new Set(all.map(d => d.kind))], kind = tab("dockind", "all"), q = (UIS.docq || "").trim().toLowerCase();
  const list = (kind === "all" ? all : all.filter(d => d.kind === kind)).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)), shown = list.filter(d => !q || (d.title + " " + d.sub + " " + d.kind).toLowerCase().includes(q));
  const sel = shown.find(d => d.key === UIS.doc) || shown[0], built = sel?.build();
  return head("Documents", `${plural(all.length, "document")}. Each one opens on the Tevoren letterhead and can be printed or saved as a PDF.`) +
    `<div class="dk-bar"><div class="dk-chips" role="group" aria-label="Kind of document">${["all", ...kinds].map(k => `<button class="${kind === k ? "on" : ""}" data-act="tab" data-id="dockind:${esc(k)}" aria-pressed="${kind === k}">${k === "all" ? "All" : esc(k)}<small>${k === "all" ? all.length : all.filter(d => d.kind === k).length}</small></button>`).join("")}</div>
      <label class="find dk-find">${ic("magnifer-linear")}<input type="search" placeholder="Search documents" value="${esc(UIS.docq || "")}" oninput="docFilter(this)" aria-label="Search documents"></label></div>
    <div class="dk-g"><section class="card dk-l">${list.map(d => docRow(d, d === sel)).join("")}<p class="dk-none muted" ${shown.length ? "hidden" : ""}>No document matches.</p></section>
      <section class="card dk-p">${built ? `<header class="dk-ph"><div><small>${esc(sel.kind)}</small><h3>${esc(built[0])}</h3></div><div class="row">${btn("Print or save as PDF", "docPrint", sel.key, "sm primary", "printer-bold-duotone")}${btn("Open large", "docOpen", sel.key, "sm")}</div></header><div class="dk-pv">${paperOf(built[1], "inline")}</div>` : empty("Choose a document to preview it")}</section></div>`;
};
A.docPrint = key => { A.docOpen(key); setTimeout(() => window.print(), 250); };

/* a customer's own documents, in the portal */
const custDocsCard = () => { const list = myDocs().sort((a, b) => b.date.localeCompare(a.date)); return card("Your documents", list.length ? `<div class="dk-list">${list.map(d => docRow(d, false, "docOpen")).join("")}</div>` : empty("No documents yet"), `<small class="muted">Tap one to preview it</small>`); };

NAV.documents = ["Documents", "folder-with-files-bold-duotone"];
NAV_ART.documents = ["#5b4a8a", "#cfc6e8", "<path fill=\"var(--l)\" d=\"M6 2.5h8l5 5v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20.5v-16A2 2 0 0 1 6 2.5Z\"/><path fill=\"currentColor\" d=\"M14 2.5v4a1.5 1.5 0 0 0 1.5 1.5H19zM8 12.5h8v1.4H8zm0 3.5h8v1.4H8z\" opacity=\".85\"/>"];
SHORT.documents = "Docs";
GROUPS.find(g => g[0] === "Company")[1].unshift("documents");
["owner", "sales", "pm", "hr", "service"].forEach(r => ROLES[r].nav.splice(ROLES[r].nav.indexOf("tasks") + 1 || ROLES[r].nav.length, 0, "documents"));
