/* Site service app (phone first) and customer portal */
const TR = {
  gu: { "Today": "આજે", "Logbook": "લોગબુક", "Tasks": "કામ", "Issues": "સમસ્યા", "Review": "તપાસ", "Check in": "હાજરી પૂરો", "Check out": "રજા લો", "Fill logbook": "લોગબુક ભરો", "Request material": "સામાન મંગાવો", "Report problem": "સમસ્યા જણાવો", "Shift handover": "શિફ્ટ સોંપણી", "Checklist": "ચેકલિસ્ટ", "Your shift": "તમારી શિફ્ટ" },
  hi: { "Today": "आज", "Logbook": "लॉगबुक", "Tasks": "काम", "Issues": "समस्या", "Review": "जाँच", "Check in": "हाज़िरी लगाएँ", "Check out": "छुट्टी करें", "Fill logbook": "लॉगबुक भरें", "Request material": "सामान मँगाएँ", "Report problem": "समस्या बताएँ", "Shift handover": "शिफ्ट सौंपें", "Checklist": "चेकलिस्ट", "Your shift": "आपकी शिफ्ट" },
};
const L = s => TR[S.lang]?.[s] || s;
const mySites = () => S.sites.filter(s => me().sites?.includes(s.id));
const curSite = () => mySites().find(s => s.id === UIS.site) || mySites()[0];
const rosterShift = s => Object.keys(s.roster).find(k => s.roster[k][0] === me().id) || curShift();
const myAtt = () => S.attendance.find(a => a.emp === me().id && a.date === today());
A.lang = l => { S.lang = l; save(); render(true); };
A.pickSite = id => { UIS.site = id; render(true); };

const SNAV = { today: ["Today", "home-angle-bold-duotone"], logbook: ["Logbook", "notebook-bold-duotone"], "s-tasks": ["Tasks", "checklist-minimalistic-bold-duotone"], issues: ["Issues", "danger-triangle-bold-duotone"], review: ["Review", "shield-check-bold-duotone"] };
function siteShell(page, body) {
  const u = me(), al = alerts();
  return `<div class="stage">
  <aside class="stage-info"><div class="brand-row">${logo()}<b>Tevoren</b><span class="tag">Site app</span></div><h2>Made for the plant floor.</h2><p>The shift is five numbered steps. One reading per screen, pictures instead of typing, and Gujarati, Hindi or English. Open it on a phone and it fills the screen.</p>
    <ul>${[["list-check-bold-duotone", "A green button always shows the next step"], ["notebook-bold-duotone", "Readings one at a time, with the normal range drawn"], ["gallery-bold-duotone", "Report a problem by tapping a picture"], ["volume-loud-bold-duotone", "A+ for bigger text, speaker to listen"]].map(([i, t]) => `<li>${ic(i)}${t}</li>`).join("")}</ul>${btn("Switch role", "roles", "", "", "users-group-rounded-bold-duotone")}</aside>
  <div class="phone ${S.big ? "bigt" : ""}">
    <header class="ph-top"><button class="ph-me" data-act="roles">${ava(u.id)}<span><b>${esc(u.name)}</b><small>${esc(u.title)}</small></span></button>
      <div class="lang">${[["en", "EN"], ["gu", "ગુ"], ["hi", "हि"]].map(([k, t]) => `<button class="${S.lang === k ? "on" : ""}" data-act="lang" data-id="${k}">${t}</button>`).join("")}</div>
      <button class="icon-btn txt ${S.big ? "on" : ""}" data-act="bigText" aria-pressed="${!!S.big}" aria-label="${L("Bigger text")}" title="${L("Bigger text")}">A+</button><button class="icon-btn" data-act="bell" aria-label="Notifications">${ic("bell-linear")}${al.length ? "<i class='dot'></i>" : ""}</button></header>
    <div class="view">${mySites().length > 1 ? `<div class="site-pick">${mySites().map(s => `<button class="${curSite().id === s.id ? "on" : ""}" data-act="pickSite" data-id="${s.id}">${esc(s.name)}</button>`).join("")}</div>` : ""}${body}</div>
    <nav class="tabbar">${ROLES[S.role].nav.map(k => `<a class="${page === k ? "on" : ""}" href="#/${k}" onclick="UIS.ov=''">${ic(SNAV[k][1])}<span>${L(SNAV[k][0])}</span></a>`).join("")}</nav>
  </div></div>`;
}
const CHECKS = ["Pumps running, no unusual noise", "No leaks around pipes and valves", "Chemical tanks filled", "Panel lights normal", "Area clean and safe"];
const big = (label, sub, icon, tone, act, id = "") => `<button class="big t-${tone}" data-act="${act}" data-id="${id}">${ic(icon)}<b>${L(label)}</b><small>${sub}</small></button>`;
P.today = () => {
  const s = curSite(), sh = rosterShift(s), att = myAtt(), note = S.hand.filter(h => h.site === s.id).at(0);
  const key = `${s.id}_${today()}_${sh}`, done = S.checks[key] || [], logged = S.logs.some(l => l.site === s.id && l.date === today() && l.shift === sh);
  const sup = S.role === "supervisor";
  return `<div class="shift-card"><small>${L("Your shift")} · ${fdate(today())}</small><h2>Shift ${sh} <span>${SHIFTS[sh].join(" – ")}</span></h2><p>${ic("map-point-bold-duotone")}${esc(s.name)}</p>
    ${att?.in ? `<div class="row between"><span class="pill ok">${ic("check-circle-bold")}In at ${att.in}${att.out ? " · out " + att.out : ""}</span>${att.out ? "" : `<button class="btn glass" data-act="checkout">${L("Check out")}</button>`}</div>` : `<button class="btn light xl" data-act="checkin">${ic("login-3-bold-duotone")}${L("Check in")}</button>`}</div>
  ${note ? `<div class="hand-note">${tile("chat-square-like-bold-duotone", "orange")}<span><b>Note from shift ${note.shift} · ${esc(uname(note.by))}</b><p>${esc(note.notes)}</p>${note.open ? `<small class="soon">Open: ${esc(note.open)}</small>` : ""}</span>${note.by === me().id ? xBtn("del", "hand:" + note.id, "Delete this note") : ""}</div>` : ""}
  <div class="bigs">
    ${sup ? big("Review", `${S.logs.filter(l => me().sites.includes(l.site) && ["Exception", "Missed", "Late", "Submitted"].includes(l.status)).length} entries`, "shield-check-bold-duotone", "blue", "go", "review") : big("Fill logbook", logged ? "Done for this shift" : sh === curShift() ? "Due now" : "Not filled yet", "notebook-bold-duotone", "blue", "go", "logbook")}
    ${big("Report problem", "Photo + one line", "danger-triangle-bold-duotone", "red", "problem")}
    ${can("request") ? big("Request material", "Spares, chemicals", "box-bold-duotone", "orange", "newRequest", s.id) : big("Tasks", "Today's work", "checklist-minimalistic-bold-duotone", "orange", "go", "s-tasks")}
    ${big("Shift handover", "Before you leave", "transfer-horizontal-bold-duotone", "teal", "handNote")}
  </div>
  ${S.role === "operator" ? `<section class="card"><header class="card-h"><h3>${L("Checklist")}</h3><b>${done.length}/${CHECKS.length}</b></header>${bar(done.length / CHECKS.length * 100, "lime")}<div class="checks">${CHECKS.map((c, i) => `<button class="${done.includes(i) ? "on" : ""}" data-act="check" data-id="${key}:${i}">${done.includes(i) ? ic("check-circle-bold") : `<i class="ring"></i>`}${c}</button>`).join("")}</div></section>` : ""}
  ${S.requests.filter(r => r.forId === s.id && r.status !== "Acknowledged" && (r.status !== "Rejected" || -diff(r.at.slice(0, 10)) < 3)).map(r => `<div class="hand-note">${tile("box-bold-duotone", "blue")}<span><b>${r.no} · ${r.qty} × ${esc(itemOf(r.item).name)}</b><p>${badge(r.status)}</p></span>${r.status === "Issued" ? btn("Received", "ack", r.id, "primary") : r.status === "Requested" && r.by === me().id ? delBtn("requests", r.id, "", "Cancel") : ""}</div>`).join("")}`;
};
A.check = v => { const [key, i] = v.split(":"), a = S.checks[key] || []; S.checks[key] = a.includes(+i) ? a.filter(x => x !== +i) : [...a, +i]; save(); render(true); };
A.checkin = () => { if (myAtt()) return; const t = now().slice(11); S.attendance.push({ id: uid("a"), emp: me().id, date: today(), in: t, out: "", status: "Present", ot: 0, approved: false }); commit("Checked in", curSite().name, "Checked in at " + t); };
A.checkout = () => {
  const s = curSite(), sh = rosterShift(s);
  if (!myAtt()) return toast(L("Check in first"), "bad");
  if (myAtt().out) return;
  if (S.role === "operator" && !S.hand.some(h => h.site === s.id && h.date === today() && h.by === me().id)) { toast(L("Do the shift handover first"), "bad"); return A.handNote(); }
  myAtt().out = now().slice(11); commit("Checked out of shift " + sh, s.name);
};
A.handNote = () => { const s = curSite(); form(L("Shift handover"), [{ k: "notes", l: "What should the next shift know?", t: "textarea", req: 1 }, { k: "open", l: "Open issues" }], d => { S.hand.unshift({ id: uid("h"), site: s.id, date: today(), shift: rosterShift(s), by: me().id, ...d }); commit("Submitted shift handover", s.name, "Handover sent to next shift"); }, { submit: "Submit handover" }); };
A.problem = () => { const s = curSite(); form(L("Report problem"), [{ k: "title", l: "What is wrong?", t: "select", o: ["Pump not working", "Leakage", "Water quality looks bad", "Electrical trip", "Chemical finished", "Other"], full: 1 }, { k: "n", l: "Short note (optional)" }, { k: "p", l: "Photo", t: "photo", sample: "sample:pipe" }], d => { S.tasks.unshift({ id: uid("t"), title: "Breakdown: " + d.title, src: s.id, who: "u7", pri: "High", start: today(), due: day(1), status: "To do", approver: "u7", comments: [{ at: now(), by: me().id, text: d.n || d.title, photo: d.p }] }); commit("Reported breakdown", s.name, "Supervisor has been told"); }, { submit: "Send" }); };

P.logbook = () => {
  const s = curSite(), sh = rosterShift(s), existing = S.logs.find(l => l.site === s.id && l.date === today() && l.shift === sh);
  const past = logsFor(s.id).slice(0, 6);
  const entry = existing ? `<div class="done-card">${ic("check-circle-bold")}<h3>Shift ${sh} logbook submitted</h3><p>${ftime(existing.at)}</p>${badge(existing.status)}${btn("View entry", "log", existing.id, "")}</div>`
    : `<form class="logform" onsubmit="submitLog(event)" oninput="countRead(this)"><p class="muted">Shift ${sh}, due at ${SHIFTS[sh][0]}, ${esc(s.name)}</p><div class="fill"><u>${s.readings.map(() => "<i></i>").join("")}</u><span id="filled">0 of ${s.readings.length} readings</span></div>
    ${s.readings.map(r => `<label class="read"><span><b>${esc(r.label)}</b><small>Normal ${r.min} – ${r.max} ${esc(r.unit)}</small></span><input name="${r.key}" type="number" step="any" inputmode="decimal" required data-min="${r.min}" data-max="${r.max}" oninput="this.parentNode.classList.toggle('bad', this.value!=='' && (+this.value<+this.dataset.min || +this.value>+this.dataset.max))" placeholder="–"></label>`).join("")}
    <div class="eqc"><b>Equipment</b>${s.equipment.map((e, i) => `<label><span>${esc(e)}</span><select name="eq${i}">${["OK", "Needs attention", "Not running"].map(o => `<option>${o}</option>`).join("")}</select></label>`).join("")}</div>
    <label class="obs"><b>Observation</b><textarea name="notes" rows="2" placeholder="Anything unusual? (optional)"></textarea></label>
    <label class="cam">${ic("camera-bold-duotone")}<span id="camT">Add a photo</span><input type="file" accept="image/*" capture="environment" hidden onchange="logPhoto(this.files[0])"></label>
    <button type="button" class="btn ghost" onclick="logPhoto()">Use sample photo</button><img id="camP" class="shot big" hidden alt="Attached preview">
    <button class="btn primary xl">${ic("check-circle-bold")}Submit readings</button></form>`;
  return `<h2 class="ph-h">${L("Logbook")}</h2>${entry}<h4>Earlier entries</h4>${past.map(l => `<button class="note" data-act="log" data-id="${l.id}">${tile("notebook-bold-duotone", ["Missed", "Exception"].includes(l.status) ? "red" : l.status === "Late" ? "orange" : "teal")}<span><b>${fdate(l.date)} · Shift ${l.shift}</b><small>${esc(uname(l.by))}</small></span>${badge(l.status)}</button>`).join("")}`;
};
let logShot = "";
function logPhoto(file) {
  const done = d => { logShot = d; const i = $("#camP"); i.src = src(d); i.hidden = false; $("#camT").textContent = "Photo attached ✓"; };
  file ? shrink(file, done) : done("sample:water");
}
function countRead(f) { const i = $$(".read input", f), n = i.filter(x => x.value !== "").length; $$(".fill u i", f).forEach((x, k) => x.className = k < n ? "on" : ""); $("#filled").textContent = `${n} of ${i.length} readings`; }
function submitLog(e) {
  e.preventDefault();
  const s = curSite(), sh = rosterShift(s), d = Object.fromEntries(new FormData(e.target)), values = {};
  if (S.logs.some(l => l.site === s.id && l.date === today() && l.shift === sh)) return toast("This shift is already filled in", "bad");
  s.readings.forEach(r => values[r.key] = +d[r.key]);
  const odd = s.readings.find(r => oddValue(r, values[r.key]));
  if (odd) { toast(`Check ${odd.label}. ${values[odd.key]} can't be right.`, "bad"); return e.target.elements[odd.key].focus(); }
  const bad = s.readings.filter(r => outOf(r, values[r.key])), checks = s.equipment.map((e, i) => [e, d["eq" + i] || "OK"]), down = checks.filter(c => c[1] !== "OK");
  const start = new Date(`${today()}T${SHIFTS[sh][0]}`), late = (Date.now() - start) / 36e5 > 2;
  S.logs.push({ id: uid("g"), site: s.id, date: today(), shift: sh, by: me().id, sched: SHIFTS[sh][0], at: now(), checks, list: (S.checks[`${s.id}_${today()}_${sh}`] || []).length, status: bad.length || down.length ? "Exception" : late ? "Late" : "Submitted", values, notes: d.notes, photo: logShot });
  logShot = "";
  commit("Submitted logbook" + (bad.length || down.length ? " with exception" : ""), s.name, bad.length || down.length ? "Saved. Supervisor will review " + [...bad.map(r => r.label), ...down.map(c => c[0])].join(", ") : "Logbook saved");
}

P.review = () => {
  const ids = me().sites, logs = S.logs.filter(l => ids.includes(l.site) && ["Exception", "Missed", "Late", "Submitted"].includes(l.status)).sort((a, b) => b.date.localeCompare(a.date));
  const reviews = S.tasks.filter(t => ids.includes(t.src) && t.status === "In review");
  return `<h2 class="ph-h">${L("Review")}</h2><h4>Logbook entries</h4>${logs.map(l => `<button class="note" data-act="log" data-id="${l.id}">${tile("notebook-bold-duotone", l.status === "Submitted" ? "teal" : "red")}<span><b>${esc(refName(l.site))}</b><small>${fdate(l.date)} · Shift ${l.shift} · ${esc(uname(l.by))}</small></span>${badge(l.status)}</button>`).join("") || empty("Nothing to review")}
  <h4>Completed work to approve</h4>${reviews.map(t => taskRow(t)).join("") || empty("No work waiting")}`;
};
const taskRow = t => `<button class="note" data-act="task" data-id="${t.id}">${tile("checklist-minimalistic-bold-duotone", overdueTask(t) ? "red" : "blue")}<span><b>${esc(t.title)}</b><small>${esc(refName(t.src))} · ${t.status === "Done" ? "done" : due(t.due)}</small></span>${badge(t.status)}</button>`;
P["s-tasks"] = () => {
  const mine = S.tasks.filter(t => S.role === "supervisor" ? me().sites.includes(t.src) : t.who === me().id);
  return `<h2 class="ph-h">${L("Tasks")}</h2>${mine.sort((a, b) => (a.status === "Done") - (b.status === "Done") || a.due.localeCompare(b.due)).map(taskRow).join("") || `<div class="calm">${glyph("filter")}<h3>No tasks for you today</h3><p>New work from your supervisor will appear here.</p></div>`}`;
};
P.issues = () => {
  const list = openTickets().filter(t => S.role === "operator" ? t.assignee === me().id : me().sites.includes(t.site));
  return `<h2 class="ph-h">${L("Issues")}</h2>${list.map(t => `<article class="card pad issue"><div class="row between"><b>${t.no} · ${esc(t.cat)}</b>${badge(t.status)}</div><small class="muted">${esc(refName(t.site))}${t.due ? " · due " + due(t.due) : ""}</small><p>${esc(t.desc)}</p>${photo(t.photo, "big")}
    ${t.status === "In progress" && t.assignee === me().id ? btn("I fixed it, send proof", "resolve", t.id, "primary xl", "camera-bold-duotone") : ""}
    ${t.status === "Resolved" && S.role === "supervisor" ? `<p class="box">${esc(t.resolution.notes)}</p>${photo(t.resolution.photo, "big")}${btn("Verify work", "verifyT", t.id, "primary xl", "shield-check-bold-duotone")}` : ""}
    ${t.status === "New" ? `<p class="muted">Waiting for the service manager to assign.</p>` : ""}</article>`).join("") || `<div class="calm">${glyph("out")}<h3>No open issues</h3><p>If something looks wrong at the plant, tell your supervisor now.</p>${btn(L("Report problem"), "problem", "", "primary xl")}</div>`}`;
};
A.resolve = id => { const t = by("tickets", id); form("Corrective action", [{ k: "notes", l: "What did you do?", t: "textarea", req: 1 }, { k: "photo", l: "Completion photo", t: "photo", sample: "sample:pipe", req: 1 }, { k: "down", l: "Plant downtime (hours)", t: "number", v: 0, max: 720 }], d => { t.resolution = { notes: d.notes, photo: d.photo, downtime: +d.down }; t.status = "Resolved"; tlog(t, "Corrective action submitted: " + d.notes); commit("Submitted corrective action " + t.no, refName(t.site), "Sent to supervisor for verification"); }, { submit: "Send for verification" }); };

/* ---------- customer portal: only this customer's records; no costs, payroll or other customers ---------- */
const myCust = () => me().customer;
const cSites = () => S.sites.filter(s => s.customer === myCust());
const cTickets = () => S.tickets.filter(t => t.customer === myCust()).sort((a, b) => b.created.localeCompare(a.created));
function customerShell(page, body) {
  const u = me(), al = alerts();
  return `<div class="cp"><header class="cp-top"><div class="brand-row dark">${logo()}<b>Tevoren</b></div>
    <nav>${[["c-home", "Overview", "home-angle-bold-duotone"], ["c-tickets", "Tickets & feedback", "chat-round-unread-bold-duotone"], ["c-docs", "Reports & documents", "folder-with-files-bold-duotone"]].map(([k, l, i]) => `<a class="${page === k ? "on" : ""}" href="#/${k}">${ic(i)}<span>${l}</span></a>`).join("")}</nav>
    <div class="row"><button class="icon-btn" data-act="bell" aria-label="Notifications">${ic("bell-linear")}${al.length ? "<i class='dot'></i>" : ""}</button><button class="cp-me" data-act="roles">${ava(u.id)}<span><b>${esc(u.name)}</b><small>${esc(cname(u.customer))}</small></span></button></div></header>
    <div class="view"><div class="cp-wrap">${body}</div></div></div>`;
}
P["c-tickets"] = () => head("Tickets & feedback", "Track resolution, confirm it, or reopen it.", btn("Raise an issue", "raise", "", "primary", "add-circle-bold")) +
  cTickets().map(t => {
    const step = { New: 0, Reopened: 1, "In progress": 2, Resolved: 2, "Await customer": 3, Closed: 4 }[t.status];
    const shown = { Resolved: "In progress", "Await customer": "Resolved" }[t.status] || t.status;
    return `<section class="card ticket"><div class="t-grid">${photo(t.photo)}<div><div class="row between wrap"><h3>${t.no} · ${esc(t.cat)}</h3><span class="row">${badge(t.sev)}${badge(shown)}</span></div><p>${esc(t.desc)}</p><small class="muted">${esc(refName(t.site))} · raised ${ftime(t.created)} · target response ${SLA[t.sev][0]} h, resolution ${SLA[t.sev][1]} h</small>
    <div class="track-steps">${["Received", "Assigned", "Working", "Please confirm", "Closed"].map((n, i) => `<span class="${i <= step ? "on" : ""}"><i></i>${n}</span>`).join("")}</div>
    ${["Await customer", "Closed"].includes(t.status) && t.resolution ? `<p class="box"><b>What was done:</b> ${esc(t.resolution.notes)}</p>${photo(t.resolution.photo)}` : ""}
    ${t.status === "New" ? `<div class="row">${delBtn("tickets", t.id, "sm", "Withdraw")}</div>` : ""}${t.status === "Await customer" ? `<div class="row wrap">${btn("Confirm & rate", "confirm", t.id, "primary", "star-bold-duotone")}${btn("Not resolved, reopen", "reopen", t.id)}</div>` : ""}
    ${t.feedback || t.rating ? `<p class="stars">${"★".repeat(t.rating)}<span>${"★".repeat(5 - t.rating)}</span> <small>${esc(t.feedback)}</small></p>` : ""}</div></div></section>`;
  }).join("") || empty("No tickets yet");
P["c-docs"] = () => {
  const docs = S.projects.filter(p => p.customer === myCust()).flatMap(p => p.docs.map(docOf).filter(d => d.ok && d.share).map(d => ({ ...d, from: p.code })));
  const invs = S.invoices.filter(v => v.customer === myCust());
  return head("Reports & documents", "Only approved information for your sites.") + card("Approved documents", docList(docs)) +
    card("Service history", table(["Date", "Plant", "Work", "Status"], [...S.tasks.filter(t => cSites().some(s => s.id === t.src) && t.status === "Done").map(t => tr([fdate(t.due), esc(refName(t.src)), esc(t.title), badge("Done")])), ...cTickets().filter(t => t.status === "Closed").map(t => tr([fdate(t.closed), esc(refName(t.site)), esc(t.cat), badge("Closed")]))])) +
    card("Invoices", table(["Invoice", "For", "Amount", "Due", "Status"], invs.map(v => tr([v.no, esc(v.desc), inr(v.amount), fdate(v.due), badge(paid(v))]))));
};
A.raise = () => form("Raise an issue", [
  { k: "site", l: "Plant", t: "select", o: cSites().map(s => [s.id, s.name]) }, { k: "cat", l: "Category", t: "select", o: ["Poor plant performance", "Leakage", "Equipment breakdown", "Water quality", "Service visit", "Other"] },
  { k: "sev", l: "Severity", t: "select", o: ["Critical", "High", "Medium", "Low"], v: "High" }, { k: "desc", l: "What is happening?", t: "textarea", req: 1 }, { k: "photo", l: "Photo", t: "photo" },
], d => { const no = nextNo("tickets", "TKT-"); S.tickets.unshift({ id: uid("k"), no, customer: myCust(), ...d, status: "New", created: now(), updates: [{ at: now(), by: me().id, text: "Ticket raised from customer portal." }] }); commit("Raised ticket " + no, refName(d.site), `${no} created · response target ${SLA[d.sev][0]} h`); location.hash = "#/c-tickets"; }, { submit: "Submit ticket" });
A.confirm = id => { const t = by("tickets", id); form("Confirm & give feedback", [{ k: "r", l: "Rating", t: "select", o: [[5, "★★★★★ Excellent"], [4, "★★★★ Good"], [3, "★★★ Okay"], [2, "★★ Poor"], [1, "★ Bad"]] }, { k: "f", l: "Comments", t: "textarea" }], d => { Object.assign(t, { status: "Closed", closed: now(), rating: +d.r, feedback: d.f }); tlog(t, "Customer confirmed resolution."); commit("Confirmed and rated " + t.no, refName(t.site), "Thank you, ticket closed"); }); };
A.reopen = id => { const t = by("tickets", id); form("Reopen ticket", [{ k: "w", l: "What is still wrong?", t: "textarea", req: 1 }], d => { t.status = "Reopened"; tlog(t, "Reopened by customer: " + d.w); commit("Reopened " + t.no, refName(t.site)); }); };
