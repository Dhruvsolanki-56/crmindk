/* Fictional demo data. Dates are relative to "today" so overdue items stay overdue. */
const pad = n => String(n).padStart(2, "0");
const iso = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
const day = n => { const t = new Date(); t.setDate(t.getDate() + n); return iso(t); };
const at = (n, hm) => `${day(n)}T${hm}`;

const STAGES = ["New", "Contacted", "Qualified", "Technical", "Quotation", "Negotiation", "Won", "Lost"];
const PSTAGES = ["Design & drawings", "Material / BOM", "Procurement", "Fabrication & supply", "Installation", "Testing", "Commissioning", "Handover"];
const SHIFTS = { A: ["06:00", "14:00"], B: ["14:00", "22:00"], C: ["22:00", "06:00"] };
/* Tevoren's own service lines, from tevoren.com */
const LINES = ["Sewage treatment (STP)", "Effluent treatment (ETP)", "Zero liquid discharge (ZLD)", "UF / RO plant", "Softener, sand and carbon filter", "Heavy metal / DAF / desalination", "Plant audit or treatability study", "O&M of existing plant"];
const COMPANY = { name: "Tevoren Technologies LLP", tag: "Water and wastewater engineering", office: "Office 508, Central, behind 4D Square Mall (PVR Motera), Visat-Koba Road, Chandkheda, Ahmedabad", state: "Gujarat", phone: "+91 99249 37772", email: "service@tevoren.com", web: "tevoren.com", hours: "9:30 AM to 6:00 PM", gstin: "24AAAAT0000A1Z5", bank: "Sample Bank, Motera branch · A/c 0000 0000 0000 · IFSC SAMP0000000", terms: "Payment within the due date shown. Subject to Ahmedabad jurisdiction." }; // GSTIN and bank are placeholders until Tevoren confirms them
const STATES = ["Gujarat", "Maharashtra", "Rajasthan", "Madhya Pradesh", "Karnataka", "Tamil Nadu", "Delhi", "Other state"];
const SLA = { Critical: [2, 24], High: [4, 48], Medium: [8, 72], Low: [24, 120] }; // hours: response, resolution (example only)
/* response and fix targets follow the plan on each service contract. All figures are examples for Tevoren to replace. */
const SLA_TIERS = { Gold: { Critical: [1, 12], High: [2, 24], Medium: [4, 48], Low: [12, 96] }, Silver: SLA, Basic: { Critical: [4, 48], High: [8, 72], Medium: [24, 96], Low: [48, 168] } };
const ESCALATION = [["Service manager", "as soon as a target is missed"], ["Owner", "when a target is missed by half again"]];

function seed() {
  const users = [
    { id: "u1", name: "Rajiv Mehta", role: "owner", title: "Owner · Super admin" },
    { id: "u2", name: "Priya Shah", role: "sales", title: "Sales executive" },
    { id: "u3", name: "Karan Desai", role: "pm", title: "Project manager" },
    { id: "u4", name: "Neha Patel", role: "purchase", title: "Purchase & stores" },
    { id: "u5", name: "Amit Joshi", role: "hr", title: "HR & accounts" },
    { id: "u6", name: "Farhan Shaikh", role: "service", title: "Service manager" },
    { id: "u7", name: "Mahesh Solanki", role: "supervisor", title: "Site supervisor", sites: ["s1", "s2"] },
    { id: "u8", name: "Ramesh Parmar", role: "operator", title: "Plant operator", sites: ["s1"] },
    { id: "u9", name: "Hetal Trivedi", role: "customer", title: "EHS head · Aster Textile Mills", customer: "c1" },
    { id: "u10", name: "Dinesh Thakor", role: "staff", title: "Plant operator" },
    { id: "u11", name: "Suresh Vaghela", role: "staff", title: "Plant operator" },
    { id: "u12", name: "Jignesh Rathod", role: "staff", title: "Service engineer" },
    { id: "u13", name: "Kiran Makwana", role: "staff", title: "Plant operator" },
    { id: "u14", name: "Bhavesh Rathva", role: "staff", title: "Plant operator" },
    { id: "u15", name: "Imran Qureshi", role: "staff", title: "Plant operator" },
    { id: "u16", name: "Nilesh Gandhi", role: "contact", title: "Plant head · Vedant Pharma Chem" },
  ];
  const customers = [
    { id: "c1", name: "Aster Textile Mills", contact: "Hetal Trivedi", phone: "98250 11001", city: "Narol, Ahmedabad", state: "Gujarat", gst: "24AACCA1234F1Z5" },
    { id: "c2", name: "Vedant Pharma Chem", contact: "Nilesh Gandhi", phone: "98250 22002", city: "Vatva GIDC", state: "Gujarat", gst: "24AABCV5678K1Z2" },
    { id: "c3", name: "Nilkanth Foods", contact: "Bhavna Amin", phone: "98250 33003", city: "Sanand", state: "Gujarat", gst: "24AAECN9012P1Z8" },
  ];
  const q = (v, status, margin, items) => ({ v, status, margin, items, date: day(-12) });
  const lead = (id, name, contact, source, requirement, location, value, stage, follow, extra = {}) =>
    ({ id, name, contact, source, requirement, location, value, stage, followUp: day(follow), owner: "u2", created: day(-30 + +id.slice(1)), activities: [{ at: at(-6, "11:20"), by: "u2", text: "First discussion recorded." }], quotes: [], survey: "", ...extra });
  const leads = [
    lead("l1", "Shreeji Dye Works", "Mitesh Kapadia", "Referral", "150 KLD ETP with ZLD", "Pirana, Ahmedabad", 8600000, "Negotiation", 0, { line: "Zero liquid discharge (ZLD)", survey: "Inlet COD high; batch dyeing. Space available 18 x 12 m.", quotes: [q(1, "approved", 22, [{ d: "ETP civil + mechanical package", q: 1, c: 4200000 }, { d: "UF + RO skid", q: 1, c: 2100000 }, { d: "Installation & commissioning", q: 1, c: 600000 }])] }),
    lead("l2", "Suryam Electroplaters", "Ketan Shah", "Exhibition", "Heavy metal removal plant", "Odhav", 2400000, "Quotation", 2, { line: "Heavy metal / DAF / desalination", quotes: [q(1, "approval", 18, [{ d: "Soda-lime softening system", q: 1, c: 1650000 }, { d: "Dosing & instrumentation", q: 1, c: 380000 }])] }),
    lead("l3", "Gopinath Dairy", "Vishal Chaudhary", "Website", "60 KLD STP + recycle", "Mehsana", 3100000, "Technical", 4, { line: "Sewage treatment (STP)" }),
    lead("l4", "Orchid Paper Mills", "Sameer Vyas", "Field visit", "DAF for TSS removal", "Kalol", 1900000, "Qualified", -3, { line: "Heavy metal / DAF / desalination" }),
    lead("l5", "Zenith Ceramics", "Harsh Modi", "Direct enquiry", "RO plant 10 m³/h", "Morbi", 1450000, "Contacted", 1, { line: "UF / RO plant" }),
    lead("l6", "Maruti Auto Parts", "Rakesh Jain", "Website", "DM plant for boiler feed", "Changodar", 920000, "New", 3, { line: "Softener, sand and carbon filter" }),
    lead("l7", "Sagar Speciality Chem", "Anil Dave", "Referral", "MEE pre-treatment", "Ankleshwar", 5200000, "Lost", -10, { line: "Effluent treatment (ETP)", lostReason: "Budget deferred to next financial year" }),
    lead("l9", "Vedant Pharma Chem", "Nilesh Gandhi", "Referral", "200 KLD ETP + RO", "Vatva GIDC", 12400000, "Won", -20, { line: "Effluent treatment (ETP)", customer: "c2", converted: "p1" }),
    lead("l8", "Nilkanth Foods", "Bhavna Amin", "Referral", "UF polishing add-on", "Sanand", 1180000, "Qualified", 6, { line: "O&M of existing plant", customer: "c3" }),
  ];
  const stageList = (done, start) => PSTAGES.map((n, i) => ({ name: n, status: i < done ? "Done" : i === done ? "Active" : "Pending", due: day(start + i * 12), ...(i < done && { done: day(start + i * 12 + [0, 2, -1, 3, 1, 0, 2, 0][i]) }) }));
  const projects = [
    { id: "p1", code: "TV-P-101", po: "4481", name: "200 KLD ETP + RO", customer: "c2", site: "Vatva GIDC, Phase II", scope: "Effluent treatment with UF/RO recycle", value: 12400000, start: day(-70), end: day(35), pm: "u3", team: ["u3", "u12", "u4"], stages: stageList(4, -55), billing: [{ n: "Advance", pct: 30, inv: true }, { n: "Material supply", pct: 40, inv: true }, { n: "Commissioning", pct: 20 }, { n: "Handover", pct: 10 }], docs: ["P&ID rev C.pdf", { n: "Panel wiring drawing rev B.pdf", ok: false, share: true }, "GA drawing approved.pdf", "Customer PO 4481.pdf"] },
    { id: "p2", code: "TV-P-102", name: "80 KLD STP", customer: "c3", site: "Sanand food park", scope: "MBR based sewage treatment", value: 4800000, start: day(-28), end: day(58), pm: "u3", team: ["u3", "u12"], stages: stageList(2, -22), billing: [{ n: "Advance", pct: 30, inv: true }, { n: "Material supply", pct: 50 }, { n: "Commissioning", pct: 20 }], docs: ["Survey report.pdf", "Layout draft.pdf"] },
    { id: "p0", code: "TV-P-094", name: "ETP with ZLD, 120 KLD", customer: "c1", site: "Narol industrial estate", scope: "ETP, UF, RO and evaporator feed", value: 9600000, start: day(-260), end: day(-95), pm: "u3", team: ["u3"], stages: stageList(8, -200), billing: [{ n: "Advance", pct: 30, inv: true }, { n: "Material supply", pct: 60, inv: true }, { n: "Handover", pct: 10, inv: true }], docs: ["Commissioning checklist.pdf", "O&M manual.pdf", "Warranty certificate.pdf"], handed: day(-95) },
    { id: "p9", code: "TV-P-088", name: "DM + softener plant, 10 m³/h", customer: "c3", site: "Sanand food park", scope: "Boiler feed water treatment", value: 6200000, start: day(-150), end: day(-50), pm: "u3", team: ["u3", "u12"], stages: stageList(8, -140), billing: [{ n: "Advance", pct: 30, inv: true }, { n: "Material supply", pct: 60, inv: true }, { n: "Handover", pct: 10, inv: true }], docs: ["Commissioning checklist.pdf", "O&M manual.pdf"], handed: day(-50) },
  ];
  const R = (key, label, unit, min, max) => ({ key, label, unit, min, max });
  const sites = [
    { id: "s1", name: "Aster Narol ETP", customer: "c1", type: "Tevoren-installed", project: "p0", address: "Narol industrial estate, Ahmedabad", equipment: ["Equalisation tank", "Feed pumps P-101A/B", "DAF unit", "UF skid", "RO skid", "Filter press"], scope: "Full O&M, 3 shifts", contact: { name: "Hetal Trivedi", phone: "98250 11001" }, contract: { start: day(-90), end: day(275), value: 1440000, visits: "Daily, 3 shifts", type: "Comprehensive AMC", tier: "Gold", renewal: "Open", billing: { cycle: "Monthly", amount: 120000, rate: 18, next: day(12), auto: true } }, readings: [R("ph", "pH at outlet", "pH", 6.5, 8.5), R("tds", "RO permeate TDS", "mg/L", 0, 500), R("flow", "Inlet flow", "m³/h", 3, 8), R("dp", "UF differential pressure", "bar", 0, 1.2), R("chem", "Coagulant used", "kg", 0, 25)], roster: { A: ["u8", "u7"], B: ["u10", "u7"], C: ["u11", "u7"] }, grad: 0 },
    { id: "s2", name: "Kaveri Chem RO", customer: "c2", type: "Third-party", address: "Plot 212, Vatva GIDC", equipment: ["MGF + ACF", "Softener", "RO 8 m³/h", "Dosing pumps"], scope: "O&M of existing third-party RO plant", contact: { name: "Nilesh Gandhi", phone: "98250 22002" }, contract: { start: day(-200), end: day(24), value: 720000, visits: "Daily, 3 shifts", type: "Labour-only AMC", tier: "Silver", renewal: "Open", billing: { cycle: "Monthly", amount: 60000, rate: 18, next: day(-4), auto: true } }, readings: [R("ph", "Feed pH", "pH", 6.5, 8.5), R("tds", "Permeate TDS", "mg/L", 0, 250), R("press", "RO feed pressure", "bar", 9, 14)], roster: { A: ["u13", "u7"], B: ["u14", "u7"], C: ["u15", "u7"] }, grad: 1 },
  ];
  const item = (id, code, name, unit, cat, supplier, rate, reorder, stock) => ({ id, code, name, unit, cat, supplier, rate, reorder, stock });
  const items = [
    item("i1", "SP-PMP-014", "Pump mechanical seal", "nos", "Spare part", "Flowtech Pumps", 2400, 6, { Store: 4, s1: 1 }),
    item("i2", "CH-PAC-001", "PAC coagulant", "kg", "Chemical", "Narmada Chemicals", 38, 500, { Store: 1250, s1: 180 }),
    item("i3", "EQ-MEM-804", "RO membrane 8040", "nos", "Equipment", "Aquapure Membranes", 28500, 4, { Store: 9 }),
    item("i4", "CS-CRT-020", "Cartridge filter 20 inch", "nos", "Consumable", "Aquapure Membranes", 310, 40, { Store: 22, s2: 12 }),
    item("i5", "EQ-DOS-006", "Dosing pump 6 LPH", "nos", "Equipment", "Flowtech Pumps", 11800, 2, { Store: 5 }),
    item("i6", "CH-ANS-002", "RO antiscalant", "kg", "Chemical", "Narmada Chemicals", 265, 80, { Store: 140, s2: 30 }),
  ];
  const vendors = ["Flowtech Pumps", "Narmada Chemicals", "Aquapure Membranes", "Sabarmati Fabricators"];
  const requests = [
    { id: "m1", no: "MR-041", item: "i1", qty: 2, forId: "s1", by: "u8", status: "Requested", at: at(-1, "09:40"), note: "Feed pump P-101A leaking" },
    { id: "m2", no: "MR-040", item: "i3", qty: 4, forId: "p1", by: "u3", status: "Approved", at: at(-3, "15:10") },
  ];
  const pos = [
    { id: "o1", no: "PO-2291", vendor: "Flowtech Pumps", item: "i5", qty: 3, rate: 11800, forId: "p1", status: "Ordered", pay: "Unpaid", date: day(-6), eta: day(2) },
    { id: "o2", no: "PO-2288", vendor: "Narmada Chemicals", item: "i2", qty: 1000, rate: 38, forId: "Store", status: "Received", pay: "Paid", grn: "GRN-771", invref: "NC/88/214", date: day(-20) },
    { id: "o3", no: "PO-2284", vendor: "Aquapure Membranes", item: "i3", qty: 6, rate: 28500, forId: "p1", status: "Received", pay: "Unpaid", grn: "GRN-765", invref: "AM-5521", date: day(-32) },
  ];
  const costs = [
    { forId: "p1", type: "Manpower", amt: 1180000, note: "Erection and piping crew", at: day(-9) }, { forId: "p1", type: "Material", amt: 6350000, note: "Tanks, pumps, piping and panels", at: day(-14) }, { forId: "p1", type: "Other", amt: 240000, note: "Crane hire and transport", at: day(-12) },
    { forId: "p2", type: "Manpower", amt: 260000, note: "Design and civil supervision", at: day(-11) }, { forId: "p2", type: "Material", amt: 900000, note: "First lot of MBR material", at: day(-7) },
    { forId: "p0", type: "Material", amt: 5900000, note: "Plant equipment and piping", at: day(-150) }, { forId: "p0", type: "Manpower", amt: 1350000, note: "Erection and commissioning crew", at: day(-110) },
    { forId: "p9", type: "Material", amt: 3850000, note: "Resin vessels and piping", at: day(-95) }, { forId: "p9", type: "Manpower", amt: 780000, note: "Erection crew", at: day(-70) }, { forId: "p9", type: "Other", amt: 90000, note: "Transport and insurance", at: day(-72) },
    { forId: "s1", type: "Manpower", amt: 246000, note: "Operator wages, three shifts", at: day(-5) }, { forId: "s1", type: "Material", amt: 41000, note: "Chemicals and spares", at: day(-4) }, { forId: "s2", type: "Manpower", amt: 252000, note: "Operator wages, three shifts", at: day(-5) }, { forId: "s2", type: "Material", amt: 38000, note: "Chemicals and filters", at: day(-3) },
  ];
  const T = a => Math.round(a * 1.18); // taxable value plus 18% GST
  const inv = (id, no, customer, forId, desc, amount, issued, due, paid) => ({ id, no, customer, forId, desc, amount, rate: 18, issued: day(issued), due: day(due), paid });
  const invoices = [
    inv("v1", "INV-3107", "c2", "p1", "Advance 30%", 3720000, -68, -53, T(3720000)),
    inv("v2", "INV-3142", "c2", "p1", "Material supply 40%", 4960000, -24, -9, 2500000),
    inv("v3", "INV-3150", "c3", "p2", "Advance 30%", 1440000, -26, -11, T(1440000)),
    inv("v4", "INV-3161", "c1", "s1", "O&M monthly service", 120000, -18, -3, 0),
    inv("v5", "INV-3162", "c2", "s2", "O&M monthly service", 60000, -34, 10, 0),
  ];
  /* older milestones and monthly service bills; every project stays within its contract value */
  [["INV-3060", "c1", "p0", "Material supply 60%", 5760000, -150, 200000], ["INV-3068", "c3", "p9", "Advance 30%", 1860000, -122, 0], ["INV-3074", "c1", "p0", "Handover 10%", 960000, -90, 200000],
    ["INV-3081", "c1", "s1", "O&M monthly service", 120000, -78, 0], ["INV-3112", "c3", "p9", "Material supply 60%", 3720000, -60, 500000], ["INV-3118", "c2", "s2", "O&M monthly service", 60000, -96, 0],
    ["INV-3126", "c1", "s1", "O&M monthly service", 120000, -48, 0], ["INV-3130", "c3", "p9", "Handover 10%", 620000, -47, 0], ["INV-3137", "c2", "s2", "O&M monthly service", 60000, -65, 0]]
    .forEach(([no, c, src, desc, amount, issued, left], i) => invoices.push(inv("h" + i, no, c, src, desc, amount, issued, issued + 15, T(amount) - left)));
  const task = (id, title, src, who, pri, s, d, status, extra = {}) => ({ id, title, src, who, pri, start: day(s), due: day(d), status, approver: "u1", comments: [], ...extra });
  const tasks = [
    task("t1", "Erect RO skid and interconnect piping", "p1", "u12", "High", -9, 3, "In progress", { team: "Installation team", subs: [{ t: "Place the skid on its foundation", done: true }, { t: "Connect feed and permeate pipes", done: true }, { t: "Pressure test" }] }),
    task("t2", "Electrical panel termination", "p1", "u12", "Medium", 1, 8, "To do", { dep: "t1", team: "Installation team" }),
    task("t3", "Customer approval of STP layout", "p2", "u3", "High", -14, -4, "Blocked", { reason: "Waiting for customer civil drawing" }),
    task("t4", "Raise BOM for MBR modules", "p2", "u4", "Medium", -6, -1, "In progress"),
    task("t5", "Hydro-test equalisation tank", "p1", "u12", "Medium", -5, 1, "In review"),
    task("t6", "Quarterly pump maintenance, Feed pumps P-101A/B", "s1", "u8", "Medium", -2, 0, "To do", { kind: "Preventive maintenance", pm: "pm1" }),
    task("t7", "Calibrate online pH meter", "s2", "u13", "Low", -8, -2, "To do", { kind: "Scheduled check" }),
    task("t8", "Follow up final GA drawing", "p1", "u3", "Low", -20, -12, "Done"),
  ];
  const emp = (u, dept, site, shift, basic) => ({ id: u, dept, site, shift, basic, allow: Math.round(basic * .2), deduct: Math.round(basic * .07), manager: dept === "Operations" ? "u6" : "u1", joined: "2023-04-01" });
  const employees = [emp("u2", "Sales", "Motera office", "General", 36000), emp("u3", "Projects", "Motera office", "General", 62000), emp("u4", "Stores", "Motera office", "General", 34000), emp("u5", "Accounts & HR", "Motera office", "General", 40000), emp("u6", "Service", "Motera office", "General", 52000), emp("u7", "Operations", "s1", "A", 32000), emp("u8", "Operations", "s1", "A", 21000), emp("u10", "Operations", "s1", "B", 20000), emp("u11", "Operations", "s1", "C", 20500), emp("u12", "Projects", "p1", "General", 30000), emp("u13", "Operations", "s2", "A", 19500), emp("u14", "Operations", "s2", "B", 19800), emp("u15", "Operations", "s2", "C", 20200)];
  const attendance = [];
  employees.forEach((e, k) => { for (let n = -6; n <= 0; n++) {
    const absent = (k === 7 && n === -2);
    if (n === 0 && ["u8", "u10", "u11", "u14", "u15"].includes(e.id)) continue;
    const inT = e.shift === "B" ? "13:56" : e.shift === "C" ? "21:58" : e.shift === "A" ? "05:54" : "09:2" + (k % 9);
    const outT = e.shift === "B" ? "22:04" : e.shift === "C" ? "06:03" : e.shift === "A" ? "14:07" : "18:3" + (k % 9);
    attendance.push({ id: `a${k}_${n + 6}`, emp: e.id, date: day(n), in: absent ? "" : inT, out: absent || n === 0 ? "" : outT, status: absent ? "Absent" : "Present", ot: (k + n) % 5 === 0 && !absent ? 2 : 0, approved: n < -1 });
  } });
  attendance.find(a => a.id === "a6_5").correction = "Forgot check-out; left 2:10 PM";

  const logs = [];
  const log = (site, n, shift, by, status, values, extra = {}) => logs.push({ id: "g" + logs.length, site, date: day(n), shift, by, sched: SHIFTS[shift][0], at: status === "Missed" ? "" : at(n, shift === "A" ? "06:18" : shift === "B" ? "14:12" : "22:15"), status, values, notes: "", ...extra });
  /* four weeks of shifts: small daily drift, and each operator with their own habits */
  const w = (n, k, s) => Math.sin(n * 1.7 + k) * s, f = (v, d = 1) => +v.toFixed(d);
  for (let n = -28; n <= -1; n++) {
    const old = n < -5, lateB = old && (n + 28) % 6 === 3, lateA = old && (n + 28) % 11 === 5;
    log("s1", n, "A", "u8", lateA ? "Late" : "Verified", { ph: f(7.2 + w(n, 1, .22)), tds: Math.round(318 + n * .8 + w(n, 2, 18)), flow: f(5.7 + w(n, 3, .25)), dp: f(.8 + w(n, 4, .1), 2), chem: Math.round(14 + w(n, 5, 2)) }, lateA ? { at: at(n, "08:55") } : {});
    if (n === -2) log("s1", n, "B", "u10", "Missed", {}, { notes: "" });
    else log("s1", n, "B", "u10", lateB ? "Late" : "Verified", { ph: f(7.4 + w(n, 6, .2)), tds: Math.round(332 + w(n, 7, 20)), flow: f(5.9 + w(n, 8, .2)), dp: f(.82 + w(n, 9, .1), 2), chem: Math.round(15 + w(n, 1, 2)) }, lateB ? { at: at(n, "16:50") } : {});
    if (n === -1) log("s1", n, "C", "u11", "Exception", { ph: 7.8, tds: 690, flow: 6.1, dp: 1.5, chem: 9 }, { notes: "Permeate looks cloudy. UF pressure rising." });
    else if (n === -13 || n === -21) log("s1", n, "C", "u11", "Verified", { ph: 7.6, tds: 520 + n, flow: 5.8, dp: 1.3, chem: 11 }, { notes: "TDS high after membrane flush.", review: "Checked next morning, back to normal." });
    else log("s1", n, "C", "u11", "Verified", { ph: f(7.3 + w(n, 2, .2)), tds: Math.round(345 + w(n, 3, 22)), flow: f(5.7 + w(n, 4, .2)), dp: f(.9 + w(n, 5, .1), 2), chem: Math.round(13 + w(n, 6, 2)) });
    if (n === -17) log("s2", n, "C", "u15", "Missed", {});
    else log("s2", n, "C", "u15", "Verified", { ph: f(7.1 + w(n, 7, .2)), tds: Math.round(188 + w(n, 8, 14)), press: f(11.5 + w(n, 9, .5)) });
    log("s2", n, "A", "u13", "Verified", { ph: f(7.1 + w(n, 1, .18)), tds: Math.round(180 + w(n, 2, 12)), press: f(11.4 + w(n, 3, .4)) });
    const lateS2 = n === -1 || (old && (n + 28) % 5 === 2);
    if (n === -9) log("s2", n, "B", "u14", "Verified", { ph: 6.2, tds: 262, press: 12.6 }, { notes: "Softener regenerated late.", review: "Regeneration timer reset." });
    else log("s2", n, "B", "u14", lateS2 ? "Late" : "Verified", { ph: f(7.1 + w(n, 4, .2)), tds: Math.round(195 + w(n, 5, 14)), press: f(11.7 + w(n, 6, .4)) }, lateS2 ? { at: at(n, "17:40") } : {});
  }
  const pmx = (id, site, equip, title, every, last, who, checks) => ({ id, site, equip, title, every, last: day(last), next: day(last + every), who, checks, hist: [] });
  const pm = [
    pmx("pm1", "s1", "Feed pumps P-101A/B", "Quarterly pump maintenance", 90, -90, "u8", ["Check mechanical seal and coupling", "Grease the bearings", "Listen for noise, check vibration", "Note the motor current"]),
    pmx("pm2", "s1", "DAF unit", "Monthly scraper and bearing check", 30, -27, "u8", ["Check scraper chain and bearings", "Clean the saturator nozzle", "Check the air supply"]),
    pmx("pm3", "s1", "UF skid", "UF chemical cleaning", 60, -50, "u12", ["Isolate the skid", "Run the cleaning cycle", "Record pressure before and after"]),
    pmx("pm4", "s1", "RO skid", "RO membrane inspection and flush", 90, -30, "u12", ["Record feed and permeate readings", "Flush the membranes", "Inspect the pressure vessels"]),
    pmx("pm5", "s2", "Dosing pumps", "Dosing pump calibration", 30, -40, "u13", ["Check the stroke setting", "Measure the actual dose", "Replace worn tubing"]),
    pmx("pm6", "s2", "Softener", "Softener resin and brine check", 30, -20, "u14", ["Check the brine tank level", "Test the outlet hardness", "Check the regeneration timer"]),
    pmx("pm7", "s2", "RO 8 m³/h", "RO pressure gauge calibration", 180, -100, "u12", ["Compare with a test gauge", "Replace the gauge if it drifts"]),
  ];
  const hand = [{ id: "h1", site: "s1", date: day(-1), shift: "C", by: "u11", notes: "UF differential pressure high. Backwash done once. Please check in morning shift.", open: "Cloudy permeate, seal leak on P-101A" }];
  const tickets = [
    { id: "k1", no: "TKT-1042", customer: "c1", site: "s1", cat: "Poor plant performance", sev: "High", desc: "Treated water looks cloudy since last night and our process team rejected it.", photo: "sample:water", status: "New", created: at(0, "07:45"), updates: [{ at: at(0, "07:45"), by: "u9", text: "Ticket raised from customer portal." }] },
    { id: "k2", no: "TKT-1031", customer: "c2", site: "s2", cat: "Leakage", sev: "Medium", desc: "Water leaking near softener valve.", photo: "sample:pipe", status: "In progress", created: at(-5, "10:05"), assignee: "u13", due: day(-3), cause: "Worn valve gasket (to be confirmed)", updates: [{ at: at(-5, "10:05"), by: "u16", text: "Ticket raised." }, { at: at(-5, "11:30"), by: "u6", text: "Assigned to Kiran Makwana." }] },
    { id: "k3", no: "TKT-1018", customer: "c1", site: "s1", cat: "Equipment breakdown", sev: "High", desc: "Sludge pump tripping repeatedly.", photo: "sample:pipe", status: "Closed", created: at(-24, "09:00"), closed: at(-23, "16:00"), rating: 4, feedback: "Fixed the next day. Please inform us earlier.", assignee: "u12", cause: "Choked suction strainer", resolution: { notes: "Cleaned the suction strainer and tested the pump for two hours.", photo: "sample:pipe", downtime: 3 }, updates: [{ at: at(-23, "16:00"), by: "u9", text: "Customer confirmed resolution." }] },
    ...[["k4", "TKT-1036", "c2", "s2", "Water quality", "Medium", -14, 2, 30, "u13", 4, "Softener resin tired", 1], ["k5", "TKT-1027", "c1", "s1", "Leakage", "Low", -38, 3, 44, "u8", 5, "Loose flange on the feed line", 0], ["k6", "TKT-1022", "c1", "s1", "Poor plant performance", "High", -52, 9, 70, "u11", 3, "UF membrane fouled", 6], ["k7", "TKT-1012", "c2", "s2", "Equipment breakdown", "Critical", -70, 1, 20, "u12", 4, "High-pressure pump bearing", 4], ["k8", "TKT-1008", "c1", "s1", "Service visit", "Low", -80, 20, 60, "u12", 5, "Quarterly visit asked early", 0]]
      .map(([id, no, customer, site, cat, sev, n, reply, fix, who, rating, cause, down]) => { const t0 = new Date(at(n, "09:30")), h = x => { const d = new Date(t0.getTime() + x * 36e5); return `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }; return { id, no, customer, site, cat, sev, desc: cause + ".", status: "Closed", created: at(n, "09:30"), closed: h(fix), rating, feedback: rating > 3 ? "Fixed well." : "Took longer than we hoped.", assignee: who, cause, resolution: { notes: "Fixed: " + cause.toLowerCase() + ".", photo: "sample:pipe", downtime: down }, updates: [{ at: at(n, "09:30"), by: customer === "c1" ? "u9" : "u16", text: "Ticket raised." }, { at: h(reply), by: "u6", text: "Assigned to " + ({ u8: "Ramesh Parmar", u11: "Suresh Vaghela", u12: "Jignesh Rathod", u13: "Kiran Makwana" })[who] + "." }, { at: h(fix), by: customer === "c1" ? "u9" : "u16", text: "Customer confirmed resolution." }] }; }),
  ];
  const audit = [
    { at: at(0, "07:45"), by: "u9", what: "Raised ticket TKT-1042", ref: "Aster Narol ETP" },
    { at: at(-1, "22:15"), by: "u11", what: "Logbook exception recorded", ref: "Aster Narol ETP" },
    { at: at(-1, "09:40"), by: "u8", what: "Requested 2 × Pump mechanical seal", ref: "MR-041" },
    { at: at(-2, "17:05"), by: "u1", what: "Approved quotation v1", ref: "Shreeji Dye Works" },
    { at: at(-3, "15:10"), by: "u3", what: "Requested 4 × RO membrane 8040", ref: "TV-P-101" },
    { at: at(-5, "11:30"), by: "u6", what: "Assigned ticket TKT-1031", ref: "Kaveri Chem RO" },
    { at: at(-16, "16:20"), by: "u3", what: "Completed stage Fabrication & supply", ref: "TV-P-101" },
    { at: at(-8, "12:05"), by: "u3", what: "Completed stage Material / BOM", ref: "TV-P-102" },
  ];
  return { ver: 9, role: null, users, pm, customers, leads, projects, sites, items, vendors, requests, pos, costs, invoices, tasks, employees, attendance, logs, hand, tickets, audit, moves: [
    { at: at(-2, "10:15"), item: "i2", qty: 60, from: "Store", to: "s1", ref: "Weekly issue", by: "u4" },
    { at: at(-4, "16:30"), item: "i4", qty: 12, from: "Store", to: "s2", ref: "Filter change", by: "u4" },
    { at: at(-6, "11:00"), item: "i6", qty: 30, from: "Store", to: "s2", ref: "Weekly issue", by: "u4" },
  ], leaves: [{ id: "lv1", emp: "u10", from: day(2), to: day(3), why: "Family function", status: "Pending", cover: "" }], checks: {}, payRun: null,
    vendorInfo: { "Flowtech Pumps": { contact: "Mehul Panchal", phone: "98240 41001", terms: "30 days" }, "Narmada Chemicals": { contact: "Sejal Dave", phone: "98240 41002", terms: "15 days" }, "Aquapure Membranes": { contact: "Rohan Iyer", phone: "98240 41003", terms: "45 days" }, "Sabarmati Fabricators": { contact: "Jayesh Suthar", phone: "98240 41004", terms: "On delivery" } },
    reimb: [{ emp: "u12", amt: 1850, why: "Travel to Vatva site", at: day(-4) }],
    visits: [
      { id: "vs1", site: "s1", date: day(-42), what: "Monthly engineer visit", by: "u12", done: true, note: "Checked dosing and cleaned the sample line.", rating: 5, feedback: "Explained everything clearly." },
      { id: "vs2", site: "s1", date: day(-12), what: "Monthly engineer visit", by: "u12", done: true, note: "Checked the UF skid and tightened the feed pump coupling." },
      { id: "vs3", site: "s1", date: day(6), what: "Quarterly service", by: "u12" },
      { id: "vs4", site: "s2", date: day(9), what: "Monthly engineer visit", by: "u12" },
    ] };
}
