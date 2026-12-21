/* Site app for operators: one job at a time, big buttons, pictures, larger text on request. Loaded last. */
const lb = s => badge(L(s), TONE[s]);   // a status in the worker's language, keeping its colour

/* read a line out loud in the chosen language, for people who find reading slow */
const canSay = "speechSynthesis" in window;
A.say = text => { if (!canSay) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "en-IN"; speechSynthesis.speak(u); };
const sayBtn = text => canSay ? `<button type="button" class="say" data-act="say" data-id="${esc(text)}" aria-label="${L("Listen")}">${ic("volume-loud-bold-duotone")}</button>` : "";
A.bigText = () => { S.big = !S.big; save(); render(true); };

/* moving between the small screens inside Today */
A.op = v => { const [k, x] = [v.slice(0, v.indexOf(":")), v.slice(v.indexOf(":") + 1)]; if (k === "ov") { UIS.ov = x; if (!x) ["pb", "nd", "hd", "pf"].forEach(n => delete UIS[n]); if (location.hash !== "#/today") return A.go("today"); $(".view")?.scrollTo(0, 0); render(true); } else if (k === "go") A.go(x); else A[x](); };
const back = (to = "") => `<button class="op-back" data-act="op" data-id="ov:${to}">${ic("alt-arrow-left-linear")}${L("Back")}</button>`;
/* a big camera button: a real photo on a phone, a sample on a laptop */
const camBox = k => { const p = UIS[k]?.p; return `<div class="op-cam">${p ? `<img class="shot big" src="${esc(src(p))}" alt="">` : ""}<label class="cam">${ic("camera-bold-duotone")}<span>${p ? L("Photo added") + " ✓" : L("Take photo")}</span><input type="file" accept="image/*" capture="environment" hidden onchange="opPhoto(this.files[0],'${k}')"></label>${p ? "" : `<button type="button" class="btn ghost" data-act="opSample" data-id="${k}">${L("Use sample photo")}</button>`}</div>`; };
function opPhoto(file, k) { if (file) shrink(file, d => { UIS[k].p = d; render(true); }); }
A.opSample = k => { UIS[k].p = k === "lw" ? "sample:water" : "sample:pipe"; render(true); };
const chips = (k, list) => `<div class="op-chips">${list.map(c => `<button type="button" class="${(UIS[k].n || "").includes(L(c)) ? "on" : ""}" data-act="opChip" data-id="${k}:${esc(L(c))}">${L(c)}</button>`).join("")}</div>`;
A.opChip = v => { const i = v.indexOf(":"), k = v.slice(0, i), c = v.slice(i + 1), o = UIS[k]; const has = (o.n || "").split(". ").filter(Boolean); o.n = (has.includes(c) ? has.filter(x => x !== c) : [...has, c]).join(". "); render(true); };
const noteBox = k => `<textarea class="op-note" rows="2" placeholder="${L("Add a note (optional)")}" oninput="UIS['${k}'].n=this.value">${esc(UIS[k].n || "")}</textarea>`;

/* ---------- Today: the shift as five numbered steps ---------- */
const today0 = P.today;
P.today = () => S.role === "operator" ? (UIS.ov ? opView() : opToday()) : today0();
function shiftState() {
  const s = curSite(), sh = rosterShift(s), att = myAtt(), key = `${s.id}_${today()}_${sh}`, ticks = S.checks[key] || [];
  const logged = S.logs.find(l => l.site === s.id && l.date === today() && l.shift === sh), handed = S.hand.find(h => h.site === s.id && h.date === today() && h.by === me().id);
  const steps = [
    ["Check in", att?.in ? `${L("Done")}, ${t12(att.in)}` : t12(SHIFTS[sh][0]), !!att?.in, "login-3-bold-duotone", "do:checkin"],
    ["Daily checks", `${ticks.length} / ${CHECKS.length}`, ticks.length === CHECKS.length, "checklist-minimalistic-bold-duotone", "ov:checks"],
    ["Fill readings", logged ? `${L("Done")}, ${t12(logged.at.slice(11, 16))}` : `${s.readings.length} ${L("readings")}`, !!logged, "notebook-bold-duotone", "go:logbook"],
    ["Shift handover", handed ? L("Done") : L("Before you leave"), !!handed, "transfer-horizontal-bold-duotone", "ov:hand"],
    ["Check out", att?.out ? `${L("Done")}, ${t12(att.out)}` : t12(SHIFTS[sh][1]), !!att?.out, "logout-3-bold-duotone", "do:checkout"],
  ];
  return { s, sh, att, key, ticks, steps, now: steps.findIndex(x => !x[2]) };
}
function opToday() {
  const { s, sh, steps, now } = shiftState(), note = S.hand.filter(h => h.site === s.id && h.by !== me().id)[0], done = steps.filter(x => x[2]).length;
  const end = new Date(`${today()}T${SHIFTS[sh][1]}`); if (sh === "C") end.setDate(end.getDate() + 1); const left = Math.round((end - Date.now()) / 6e4);
  const mine = S.tasks.filter(t => t.who === me().id && isLive(t)).sort((a, b) => a.due.localeCompare(b.due));
  const asks = S.requests.filter(r => r.forId === s.id && r.by === me().id && r.status !== "Acknowledged" && (r.status !== "Rejected" || -diff(r.at.slice(0, 10)) < 3));
  return `<section class="op-head"><div><small>${L("Your shift")}, ${fdate(today())}</small><h2>Shift ${sh} <span>${span12(sh, "–")}</span></h2><p>${ic("map-point-bold-duotone")}${esc(s.name)}</p><div class="op-prog" aria-label="${done} of 5 ${L("steps done")}">${steps.map(x => `<i class="${x[2] ? "ok" : ""}"></i>`).join("")}<small>${done}/5</small></div></div></section>
  ${left > 0 && left < 480 ? `<p class="op-left">${ic("clock-circle-linear")}${Math.floor(left / 60)} h ${left % 60} min ${L("time left")}</p>` : ""}
  ${note && !steps[2][2] ? `<section class="op-note-in"><small>${L("Note from last shift")}, ${esc(uname(note.by).split(" ")[0])}</small><p>${esc(note.notes)}</p>${note.open ? `<p class="late">${esc(note.open)}</p>` : ""}${sayBtn(note.notes + ". " + (note.open || ""))}</section>` : ""}
  ${now < 0 ? `<section class="op-fin">${ic("check-circle-bold")}<h3>${L("Shift complete")}</h3><p>${L("Thank you. See you next shift.")}</p></section>` : ""}
  <ol class="op-steps">${steps.map(([t, sub, ok, i, act], k) => `<li class="${ok ? "ok" : k === now ? "now" : ""}"><button data-act="op" data-id="${act}"><i>${ok ? ic("check-circle-bold") : k + 1}</i><span><b>${L(t)}</b><small>${sub}</small></span>${k === now ? `<em>${L("Do this now")}${ic("alt-arrow-right-linear")}</em>` : ok ? "" : ic("alt-arrow-right-linear")}</button></li>`).join("")}</ol>
  <div class="op-two"><button class="op-tile red" data-act="op" data-id="ov:problem">${ic("danger-triangle-bold-duotone")}<b>${L("Something wrong?")}</b><small>${L("Report problem")}</small></button><button class="op-tile amber" data-act="op" data-id="ov:need">${ic("box-bold-duotone")}<b>${L("Need material?")}</b><small>${L("Request material")}</small></button></div>
  ${asks.length ? `<div class="op-asks">${asks.map(r => `<article>${ic("box-minimalistic-bold-duotone")}<span><b>${r.qty} ${esc(itemOf(r.item).unit)} ${esc(itemOf(r.item).name)}</b>${lb(r.status)}</span>${r.status === "Issued" ? btn(L("Received") + " ✓", "ack", r.id, "primary") : ""}</article>`).join("")}</div>` : ""}
  <h3 class="op-h">${L("My work")}</h3>${mine.map(opTask).join("") || `<p class="op-empty">${L("Nothing to do now")}</p>`}`;
}
const opDo = A.op; A.op = v => v.startsWith("do:") ? A[v.slice(3)]() : opDo(v);

/* ---------- small screens ---------- */
function opView() {
  const v = UIS.ov, s = curSite(), { key, ticks } = shiftState();
  if (v === "checks") return back() + `<h2 class="op-t">${L("Daily checks")}</h2><p class="op-sub">${L("Is it OK?")}</p><div class="op-cks">${CHECKS.map((c, i) => { const on = ticks.includes(i); return `<div class="${on ? "ok" : ""}"><span>${L(c)}</span><div><button class="y ${on ? "on" : ""}" data-act="ck" data-id="${key}:${i}:1" aria-pressed="${on}">${ic("check-circle-bold")}${L("Yes")}</button><button class="n" data-act="ck" data-id="${key}:${i}:0">${ic("close-circle-bold")}${L("No")}</button></div></div>`; }).join("")}</div>${ticks.length === CHECKS.length ? `<button class="btn primary xl" data-act="op" data-id="ov:">${ic("check-circle-bold")}${L("All checked")}, ${L("Back to my shift")}</button>` : ""}`;
  if (v === "problem") { const o = UIS.pb ||= {}; return back() + `<h2 class="op-t">${L("What is wrong?")}</h2><p class="op-sub">${L("Tap a picture")}</p><div class="op-pics">${PROBLEMS.map(([t, i]) => `<button class="${o.t === t ? "on" : ""}" data-act="pbPick" data-id="${t}" aria-pressed="${o.t === t}">${ic(i)}<b>${L(t)}</b></button>`).join("")}</div>${o.t ? camBox("pb") + noteBox("pb") + `<button class="btn primary xl" data-act="pbSend">${ic("plain-bold-duotone")}${L("Send")}</button>` : ""}`; }
  if (v === "need") { const o = UIS.nd ||= {}, n = Object.values(o).filter(x => x > 0).length; return back() + `<h2 class="op-t">${L("Need material?")}</h2><p class="op-sub">${L("Choose what you need")}</p><div class="op-items">${S.items.map(i => { const q = o[i.id] || 0; return `<div class="${q ? "on" : ""}">${ic({ Chemical: "test-tube-bold-duotone", "Spare part": "settings-bold-duotone", Consumable: "filter-bold-duotone" }[i.cat] || "box-bold-duotone")}<span><b>${esc(i.name)}</b><small>${esc(i.unit)}</small></span><div class="op-step"><button data-act="qty" data-id="${i.id}:-1" aria-label="Less" ${q ? "" : "disabled"}>−</button><output>${q}</output><button data-act="qty" data-id="${i.id}:1" aria-label="More">+</button></div></div>`; }).join("")}</div>${n ? `<button class="btn primary xl sticky" data-act="ndSend">${ic("plain-bold-duotone")}${L("Send request")} (${n})</button>` : ""}`; }
  if (v === "hand") { const o = UIS.hd ||= { n: "" }, open = [...S.tasks.filter(t => t.src === s.id && isLive(t) && /^Breakdown/.test(t.title)).map(t => t.title.replace("Breakdown: ", "")), ...openTickets().filter(t => t.site === s.id).map(t => t.cat)]; return back() + `<h2 class="op-t">${L("Shift handover")}</h2><p class="op-sub">${L("Tap what is true")}</p>${chips("hd", ["All normal", "Chemical low", "Pump noisy", "Filter choked", "Leak seen", "Foam", "Colour changed"])}${noteBox("hd")}${open.length ? `<div class="op-open"><small>${L("Open issues")}</small>${[...new Set(open)].map(x => `<p>${esc(x)}</p>`).join("")}</div>` : ""}<button class="btn primary xl" data-act="hdSend">${ic("plain-bold-duotone")}${L("Send")}</button>`; }
  if (v === "pf") { const o = UIS.pf, t = o.k === "task" ? by("tasks", o.id) : by("tickets", o.id); if (!t) { UIS.ov = ""; return opToday(); } return back() + `<h2 class="op-t">${esc(t.title || t.cat)}</h2><p class="op-sub">${o.k === "task" ? L("Work done") : L("I fixed it")}</p>${camBox("pf")}${o.k === "fix" ? `<h4 class="op-q">${L("How long was the plant stopped?")}</h4><div class="op-chips one">${[[0, "Not stopped"], [0.5, "Under 1 hour"], [2, "1 to 4 hours"], [6, "More than 4 hours"]].map(([h, l]) => `<button class="${o.down === h ? "on" : ""}" data-act="pfDown" data-id="${h}">${L(l)}</button>`).join("")}</div>` : ""}${noteBox("pf")}<button class="btn primary xl" data-act="pfSend">${ic("plain-bold-duotone")}${L("Send")}</button>`; }
  if (v === "block") { const o = UIS.pf; return back() + `<h2 class="op-t">${L("Can't do it")}</h2><p class="op-sub">${L("Why?")}</p>${chips("pf", ["No material", "No power", "Need help", "Other"])}${noteBox("pf")}<button class="btn primary xl" data-act="blockSend">${L("Send")}</button>`; }
  UIS.ov = ""; return opToday();
}
const PROBLEMS = [["Pump not working", "settings-bold-duotone"], ["Leakage", "waterdrops-bold-duotone"], ["Water looks bad", "water-bold-duotone"], ["Electrical trip", "bolt-circle-bold-duotone"], ["Chemical finished", "test-tube-bold-duotone"], ["Other", "question-circle-bold-duotone"]];
const PB_EN = { "Water looks bad": "Water quality looks bad" };
A.ck = v => { const [key, i, yes] = v.split(":"), a = S.checks[key] || []; if (+yes) { S.checks[key] = [...new Set([...a, +i])]; save(); if (S.checks[key].length >= CHECKS.length && !a.includes(+i)) { UIS.ov = ""; toast(L("All checked") + " ✓"); render(); return; } render(true); } else { S.checks[key] = a.filter(x => x !== +i); save(); UIS.pb = { t: "Other", n: L(CHECKS[+i]) }; UIS.ov = "problem"; render(true); } };
A.pbPick = t => { const first = !UIS.pb.t; UIS.pb.t = t; render(true); if (first) setTimeout(() => $('[data-act="pbSend"]')?.scrollIntoView({ block: "end", behavior: "smooth" }), 60); };
A.pbSend = () => { const s = curSite(), o = UIS.pb; const title = PB_EN[o.t] || o.t; S.tasks.unshift({ id: uid("t"), title: "Breakdown: " + title, src: s.id, who: "u7", pri: "High", start: today(), due: day(1), status: "To do", approver: "u7", made: today(), comments: [{ at: now(), by: me().id, text: o.n || title, photo: o.p }] }); UIS.ov = ""; delete UIS.pb; commit("Reported breakdown", s.name, "Sent. The supervisor has been told."); };
A.qty = v => { const [id, d] = v.split(":"), o = UIS.nd; o[id] = Math.max(0, (o[id] || 0) + +d); render(true); };
A.ndSend = () => { const s = curSite(), list = Object.entries(UIS.nd).filter(([, q]) => q > 0); list.forEach(([item, qty]) => S.requests.unshift({ id: uid("m"), no: nextNo("requests", "MR-", 3), item, qty, forId: s.id, by: me().id, status: "Requested", at: now(), note: "From the site app" })); UIS.ov = ""; delete UIS.nd; commit(`Requested ${plural(list.length, "item")}`, s.name, "Sent to stores for approval"); };
A.hdSend = () => { const s = curSite(), o = UIS.hd; if (!o.n.trim()) return toast(L("Tap what is true"), "bad"); const open = $(".op-open") ? $$(".op-open p").map(p => p.textContent).join(", ") : ""; S.hand.unshift({ id: uid("h"), site: s.id, date: today(), shift: rosterShift(s), by: me().id, notes: o.n.trim(), open }); UIS.ov = ""; delete UIS.hd; commit("Submitted shift handover", s.name, "Handover sent to the next shift"); };
A.pfDown = h => { UIS.pf.down = +h; render(true); };
A.pfSend = () => {
  const o = UIS.pf; if (!o.p) return toast(L("Take photo") + " " + "first", "bad");
  if (o.k === "task") { const t = by("tasks", o.id); t.comments.unshift({ at: now(), by: me().id, text: o.n || "Work done", photo: o.p }); t.status = "In review"; UIS.ov = ""; delete UIS.pf; return commit("Task in review", t.title, "Sent to the supervisor to check"); }
  if (o.down == null) return toast(L("How long was the plant stopped?"), "bad");
  const t = by("tickets", o.id); t.resolution = { notes: o.n || "Fixed on site", photo: o.p, downtime: o.down }; t.status = "Resolved"; tlog(t, "Corrective action submitted: " + (o.n || "Fixed on site")); UIS.ov = ""; delete UIS.pf; commit("Submitted corrective action " + t.no, refName(t.site), "Sent to the supervisor to verify");
};
A.blockSend = () => { const o = UIS.pf, t = by("tasks", o.id); if (!(o.n || "").trim()) return toast(L("Why?"), "bad"); t.status = "Blocked"; t.reason = o.n; t.comments.unshift({ at: now(), by: me().id, text: "Blocked: " + o.n }); UIS.ov = ""; delete UIS.pf; commit("Task blocked", t.title, "The supervisor has been told"); };
A.handNote = (h0 => () => S.role === "operator" ? (UIS.ov = "hand", render(true)) : h0())(A.handNote);
A.resolve = (r0 => id => S.role === "operator" ? (UIS.pf = { k: "fix", id }, UIS.ov = "pf", location.hash !== "#/today" ? A.go("today") : render(true)) : r0(id))(A.resolve);
A.opTask = v => { const [x, id] = v.split(":"), t = by("tasks", id); if (x === "start") return setTask(id, "In progress"); UIS.pf = { k: "task", id }; UIS.ov = x === "done" ? "pf" : "block"; if (location.hash !== "#/today") A.go("today"); else render(true); };
const opTask = t => `<article class="op-task ${overdueTask(t) ? "late" : ""}"><div><b>${esc(t.title)}</b><small>${esc(refName(t.src))}, ${t.status === "Done" ? L("Done") : due(t.due)}</small></div>${lb(t.status)}${t.reason && t.status !== "In progress" ? `<p class="op-why">${esc(t.reason)}</p>` : ""}
  <div class="op-acts">${t.status === "To do" || t.status === "Returned" ? btn(L(t.status === "Returned" ? "Start again" : "Start work"), "opTask", "start:" + t.id, "primary") + btn(L("Can't do it"), "opTask", "no:" + t.id) : t.status === "In progress" ? btn(L("Work done"), "opTask", "done:" + t.id, "primary", "camera-bold-duotone") + btn(L("Can't do it"), "opTask", "no:" + t.id) : t.status === "Blocked" ? btn(L("Resume"), "opTask", "start:" + t.id, "primary") : t.status === "In review" ? `<p class="op-wait">${ic("hourglass-line-bold-duotone")}${L("Waiting for supervisor")}</p>` : ""}</div></article>`;

/* ---------- logbook: one reading per screen ---------- */
const logbook0 = P.logbook;
P.logbook = () => {
  if (S.role !== "operator") return logbook0();
  const s = curSite(), sh = rosterShift(s), key = `${s.id}_${today()}_${sh}`, existing = S.logs.find(l => l.site === s.id && l.date === today() && l.shift === sh);
  if (existing) return logbook0();
  if (UIS.lw?.key !== key) UIS.lw = { key, i: 0, v: {}, eq: {}, ok: {}, n: "", p: "" };
  const o = UIS.lw, R = s.readings, n = R.length + 3, dots = `<div class="wz-dots" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i class="${k < o.i ? "ok" : k === o.i ? "on" : ""}"></i>`).join("")}</div>`;
  const foot = (next, label = L("Next")) => `<footer class="wz-f">${o.i ? `<button class="btn xl" data-act="wzBack">${L("Back")}</button>` : ""}<button class="btn primary xl" id="wzGo" data-act="${next}">${label}</button></footer>`;
  if (o.i < R.length) {
    const r = R[o.i], v = o.v[r.key] ?? "", last = lastLog(s)?.values[r.key];
    return `<div class="wz">${dots}<small class="wz-c">${L("Reading")} ${o.i + 1} ${L("of")} ${R.length}</small><h2>${esc(r.label)}${sayBtn(`${r.label}. ${L("Normal")} ${r.min} – ${r.max} ${r.unit}`)}</h2><p class="wz-n">${L("Normal")}: <b>${r.min} – ${r.max}</b> ${esc(r.unit)}</p>
      <div class="wz-band" id="wzBand">${bandHtml(r, v)}</div>
      <div class="wz-in"><button data-act="nudge" data-id="-1" aria-label="Less">−</button><input id="wzv" type="number" step="any" inputmode="decimal" value="${esc(v)}" aria-label="${esc(r.label)}" oninput="wzType(this)" onkeydown="if(event.key==='Enter'){event.preventDefault();A.wzNext()}"><button data-act="nudge" data-id="1" aria-label="More">+</button></div><p class="wz-u">${esc(r.unit)}</p>
      ${last != null ? `<p class="wz-l">${L("Last shift")}: <b>${last}</b>${v === "" ? `<button data-act="wzSame">${L("Same as last")}</button>` : ""}</p>` : ""}
      <p class="wz-v" id="wzVerdict">${verdict(r, v)}</p>${foot("wzNext", o.ok[r.key] ? L("Yes, it is correct") : L("Next"))}</div>`;
  }
  if (o.i === R.length) return `<div class="wz">${dots}<h2>${L("Equipment")}</h2><div class="wz-eq">${s.equipment.map((e, k) => `<div><b>${esc(e)}</b><div>${[["OK", "check-circle-bold", "ok"], ["Needs attention", "danger-triangle-bold", "warn"], ["Not running", "stop-circle-bold", "bad"]].map(([x, i, c]) => `<button class="${c} ${(o.eq[k] || "OK") === x ? "on" : ""}" data-act="wzEq" data-id="${k}:${x}" aria-pressed="${(o.eq[k] || "OK") === x}">${ic(i)}${L(x)}</button>`).join("")}</div></div>`).join("")}</div>${foot("wzNext")}</div>`;
  if (o.i === R.length + 1) return `<div class="wz">${dots}<h2>${L("Anything unusual?")}</h2>${chips("lw", ["All normal", "Foam", "Colour changed", "Bad smell", "Leak seen", "Pump noisy"])}${noteBox("lw")}${camBox("lw")}${foot("wzNext")}</div>`;
  const bad = R.filter(r => outOf(r, +o.v[r.key])), down = s.equipment.filter((e, k) => (o.eq[k] || "OK") !== "OK");
  return `<div class="wz">${dots}<h2>${L("Check and send")}</h2><div class="wz-sum">${R.map((r, k) => `<button class="${outOf(r, +o.v[r.key]) ? "bad" : ""}" data-act="wzTo" data-id="${k}"><span>${esc(r.label)}</span><b>${o.v[r.key]} <small>${esc(r.unit)}</small></b>${ic("pen-2-linear")}</button>`).join("")}${down.map(e => `<button class="bad" data-act="wzTo" data-id="${R.length}"><span>${esc(e)}</span><b>${L(o.eq[s.equipment.indexOf(e)])}</b>${ic("pen-2-linear")}</button>`).join("")}</div>${o.n ? `<p class="box">${esc(o.n)}</p>` : ""}${bad.length || down.length ? `<p class="wz-warn">${ic("danger-triangle-bold")}${plural(bad.length + down.length, "item")} → supervisor</p>` : ""}${foot("wzSend", L("Send readings"))}</div>`;
};
const bandHtml = (r, v) => { const span = (r.max - r.min) || 1, lo = r.min - span * .5, hi = r.max + span * .5, x = k => Math.min(100, Math.max(0, (k - lo) / (hi - lo) * 100)); return `<u style="left:${x(r.min)}%;width:${x(r.max) - x(r.min)}%"></u>${v === "" ? "" : `<s class="${outOf(r, +v) ? "bad" : ""}" style="left:${x(+v)}%"></s>`}<small style="left:${x(r.min)}%">${r.min}</small><small style="left:${x(r.max)}%">${r.max}</small>`; };
const verdict = (r, v) => v === "" ? "" : oddValue(r, +v) ? `<span class="bad">${ic("close-circle-bold")}${L("This can't be right")}. ${L("Check the meter again")}</span>` : +v > r.max ? `<span class="bad">${ic("arrow-up-bold")}${L("Too high")}. ${L("Check the meter again")}</span>` : +v < r.min ? `<span class="bad">${ic("arrow-down-bold")}${L("Too low")}. ${L("Check the meter again")}</span>` : `<span class="ok">${ic("check-circle-bold")}${L("Normal")}</span>`;
function wzType(el) { const o = UIS.lw, r = curSite().readings[o.i]; o.v[r.key] = el.value; delete o.ok[r.key]; $("#wzBand").innerHTML = bandHtml(r, el.value); $("#wzVerdict").innerHTML = verdict(r, el.value); $("#wzGo").textContent = L("Next"); }
A.nudge = d => { const o = UIS.lw, r = curSite().readings[o.i], span = (r.max - r.min) || 1, step = span >= 100 ? 10 : span >= 20 ? 1 : span >= 2 ? 0.1 : 0.05, base = o.v[r.key] !== undefined && o.v[r.key] !== "" ? +o.v[r.key] : lastLog(curSite())?.values[r.key] ?? (r.min + r.max) / 2; const el = $("#wzv"); el.value = +(base + step * +d).toFixed(step < 1 ? 2 : 0); wzType(el); };
A.wzSame = () => { const el = $("#wzv"); el.value = lastLog(curSite()).values[curSite().readings[UIS.lw.i].key]; wzType(el); A.wzNext(); };
A.wzBack = () => { UIS.lw.i = Math.max(0, UIS.lw.i - 1); render(true); $("#wzv")?.focus(); };
A.wzTo = k => { UIS.lw.i = +k; render(true); };
A.wzEq = v => { const [k, x] = v.split(":"); UIS.lw.eq[k] = x; render(true); };
A.wzNext = () => {
  const o = UIS.lw, R = curSite().readings;
  if (o.i < R.length) {
    const r = R[o.i], v = o.v[r.key];
    if (v === undefined || v === "" || !Number.isFinite(+v)) { toast(L("Enter the reading"), "bad"); return $("#wzv")?.focus(); }
    if (oddValue(r, +v)) { toast(L("This can't be right"), "bad"); return $("#wzv")?.focus(); }
    if (outOf(r, +v) && !o.ok[r.key]) { o.ok[r.key] = true; $("#wzGo").textContent = L("Yes, it is correct"); $(".wz-v")?.classList.add("shake"); return; }
  }
  o.i++; render(true); $(".view")?.scrollTo(0, 0); $("#wzv")?.focus();
};
A.wzSend = () => {
  const s = curSite(), sh = rosterShift(s), o = UIS.lw;
  if (S.logs.some(l => l.site === s.id && l.date === today() && l.shift === sh)) return toast("This shift is already filled in", "bad");
  const values = Object.fromEntries(s.readings.map(r => [r.key, +o.v[r.key]])), checks = s.equipment.map((e, k) => [e, o.eq[k] || "OK"]);
  const bad = s.readings.filter(r => outOf(r, values[r.key])), down = checks.filter(c => c[1] !== "OK"), late = (Date.now() - new Date(`${today()}T${SHIFTS[sh][0]}`)) / 36e5 > 2;
  S.logs.push({ id: uid("g"), site: s.id, date: today(), shift: sh, by: me().id, sched: SHIFTS[sh][0], at: now(), checks, list: (S.checks[`${s.id}_${today()}_${sh}`] || []).length, status: bad.length || down.length ? "Exception" : late ? "Late" : "Submitted", values, notes: o.n, photo: o.p });
  delete UIS.lw;
  commit("Submitted logbook" + (bad.length || down.length ? " with exception" : ""), s.name, bad.length || down.length ? "Saved. The supervisor will check " + [...bad.map(r => r.label), ...down.map(c => c[0])].join(", ") : "Readings saved");
  A.go("today");
};

/* ---------- tasks and complaints, with the action on the card ---------- */
const stasks0 = P["s-tasks"], issues0 = P.issues;
P["s-tasks"] = () => S.role !== "operator" ? stasks0() : `<h2 class="ph-h">${L("Tasks")}</h2>${S.tasks.filter(t => t.who === me().id).sort((a, b) => (a.status === "Done") - (b.status === "Done") || a.due.localeCompare(b.due)).map(opTask).join("") || `<p class="op-empty">${L("Nothing to do now")}</p>`}`;
P.issues = () => S.role !== "operator" ? issues0() : `<h2 class="ph-h">${L("Issues")}</h2>${openTickets().filter(t => t.assignee === me().id).map(t => `<article class="op-task"><div><b>${esc(t.cat)}</b><small>${t.no}, ${esc(refName(t.site))}${t.due ? ", " + due(t.due) : ""}</small></div>${lb(t.status)}<p>${esc(t.desc)}</p>${t.cause ? `<p class="op-why">${esc(t.cause)}</p>` : ""}${photo(t.photo, "big")}<div class="op-acts">${t.status === "In progress" ? btn(L("I fixed it"), "resolve", t.id, "primary", "camera-bold-duotone") : `<p class="op-wait">${ic("hourglass-line-bold-duotone")}${L("Waiting for supervisor")}</p>`}</div></article>`).join("") || `<div class="calm">${glyph("out")}<h3>${L("Nothing to do now")}</h3>${btn(L("Report problem"), "op", "ov:problem", "primary xl")}</div>`}`;
