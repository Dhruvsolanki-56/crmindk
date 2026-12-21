/* Analytics page. Seven headline figures are the tabs; the chosen one opens a large chart, what drives it, and the panels underneath. Loaded last. */

/* ---------- drawing ---------- */
const smooth = pts => pts.map(([x, y], i) => i ? `C${(pts[i - 1][0] + x) / 2},${pts[i - 1][1]} ${(pts[i - 1][0] + x) / 2},${y} ${x},${y}` : `M${x},${y}`).join("");
const svgBox = body => `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
const days1 = h => h < 48 ? Math.round(h) + " h" : (h / 24).toFixed(1).replace(/\.0$/, "") + " days";

/* money: what came in against what was billed, month by month */
function moneyChart(rows, at) {
  const top = niceStep(Math.max(...rows.map(r => r.t))) * 4, x = i => (i + .5) / rows.length * 100, y = v => 100 - v / top * 100;
  const a = rows.map((r, i) => [x(i), y(r.a)]), t = rows.map((r, i) => [x(i), y(r.t)]);
  return `<div class="ax-plot">${ticks(top / 4)}${svgBox(`<defs><linearGradient id="axg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d6b57" stop-opacity=".26"/><stop offset="1" stop-color="#1d6b57" stop-opacity=".02"/></linearGradient></defs><path d="${smooth(a)}L${x(rows.length - 1)},100L${x(0)},100Z" fill="url(#axg)"/><path class="ax-dash" d="${smooth(t)}"/><path class="ax-line" d="${smooth(a)}"/>`)}
    <div class="ax-cols">${rows.map((r, i) => `<button class="${i === at ? "on" : ""}" data-act="month" data-id="${i}" aria-pressed="${i === at}" aria-label="${esc(r.l)}: ${esc(r.tip)}" data-tip="${esc(r.l)}\n${esc(r.tip)}"><i style="top:${y(r.a)}%"></i>${i === at ? `<b style="top:${y(Math.max(r.a, r.t))}%">${r.flag}</b>` : ""}<span>${esc(r.l)}${i === rows.length - 1 ? "<small> so far</small>" : ""}</span></button>`).join("")}</div></div>`;
}
/* sales: one ribbon that narrows as enquiries drop out */
function ribbon(path, reach) {
  const n = path.length, h = v => 6 + v / Math.max(1, reach[0]) * 88, w = 100 / n, edge = s => reach.map((v, i) => { const y = 50 + s * h(v) / 2; return (i ? `C${i * w + w * .05},${50 + s * h(reach[i - 1]) / 2} ${i * w + w * .05},${y} ${i * w + w * .3},${y}` : `M0,${y}`) + `L${(i + 1) * w - (i < n - 1 ? w * .2 : 0)},${y}`; }).join("");
  const top = edge(-1), low = reach.map((v, i) => [i, 50 + h(v) / 2]).reverse().map(([i, y], k) => `L${(i + 1) * w - (i < n - 1 ? w * .2 : 0)},${y}L${i ? i * w + w * .3 : 0},${y}` + (i ? `C${i * w + w * .05},${y} ${i * w + w * .05},${50 + h(reach[i - 1]) / 2} ${i * w - w * .2},${50 + h(reach[i - 1]) / 2}` : "")).join("");
  return `<div class="ax-rib"><div class="ax-rib-t">${path.map((s, i) => `<div><b>${reach[i]}</b><span>${s}</span></div>`).join("")}</div><div class="ax-rib-g">${svgBox(`<defs><linearGradient id="axr" x1="0" x2="1"><stop offset="0" stop-color="#cfe3da"/><stop offset=".55" stop-color="#7fb5a1"/><stop offset="1" stop-color="#1d6b57"/></linearGradient></defs><path d="${top}${low}Z" fill="url(#axr)"/>`)}${path.map((s, i) => `<i style="left:${i * w}%;width:${w}%" data-tip="${reach[i]} of ${reach[0]} enquiries reached ${esc(s)}"></i>`).join("")}</div>
    <div class="ax-rib-d">${path.map((s, i) => `<span><small>${s}</small>${i && reach[i - 1] > reach[i] ? `<em>−${reach[i - 1] - reach[i]}</em> stopped` : i ? "none lost" : "came in"}</span>`).join("")}</div></div>`;
}
/* projects: how much is built against how much money is used */
const dumbbells = list => `<div class="ax-db"><div class="ax-db-x"><span></span><div>${[0, 25, 50, 75, 100].map(n => `<small style="left:${n}%">${n}%</small>`).join("")}</div><span></span></div>${list.map(p => { const d = Math.round(progress(p)), c = Math.min(100, Math.round(costOf(p.id) / (p.value || 1) * 100)), over = c > d; return `<a href="#/projects/${p.id}" data-tip="${esc(p.name)}: ${d}% built, ${c}% of its value spent"><span><b>${esc(p.name)}</b><small>${esc(cname(p.customer))}</small></span><div><u class="${over ? "over" : ""}" style="left:${Math.min(c, d)}%;width:${Math.abs(c - d)}%"></u><i class="cost" style="left:${c}%"></i><i style="left:${d}%"></i></div><em class="${over ? "late" : ""}">${over ? `${c - d}% ahead of the work` : `${d - c}% in hand`}</em></a>`; }).join("")}</div>`;
/* plants: one reading over time on its normal band */
function bandChart(r, pts) {
  if (!pts.length) return empty("No readings in this period");
  const vs = pts.map(l => +l.values[r.key]), lo = Math.min(r.min, ...vs), hi = Math.max(r.max, ...vs), pad = (hi - lo) * .12 || 1, y = v => 100 - (v - lo + pad) / (hi - lo + pad * 2) * 100, x = i => pts.length > 1 ? 1 + i / (pts.length - 1) * 98 : 50;
  return `<div class="ax-plot ax-band"><div class="ax-norm" style="top:${y(r.max)}%;height:${y(r.min) - y(r.max)}%"></div><span class="tick" style="top:${y(r.max)}%">${r.max}</span><span class="tick" style="top:${y(r.min)}%">${r.min}</span>${svgBox(`<path class="ax-line" d="${vs.length > 24 ? "M" + vs.map((v, i) => `${x(i)},${y(v)}`).join("L") : smooth(vs.map((v, i) => [x(i), y(v)]))}"/>`)}
    ${pts.map((l, i) => { const bad = outOf(r, vs[i]), t = `${fdate(l.date)}, shift ${l.shift}, ${esc(uname(l.by))}: ${vs[i]} ${esc(r.unit)}${bad ? ", outside the normal range" : ""}`; return `<button class="ax-pt ${bad ? "bad" : ""}" style="left:${x(i)}%;top:${y(vs[i])}%" data-act="log" data-id="${l.id}" data-tip="${t}" aria-label="${t}"></button>`; }).join("")}<p class="ax-ends"><span>${fdate(pts[0].date)}</span><span>${fdate(pts.at(-1).date)}</span></p></div>`;
}
/* complaints: when each was raised, and how much of its allowed time it took */
function fixChart(list) {
  if (!list.length) return empty("No complaints in this period");
  const ms = t => new Date(t).getTime(), t0 = Math.min(...list.map(t => ms(t.created))), t1 = Math.max(...list.map(t => ms(t.created)), t0 + 1), took = t => hours(t.created, t.closed || now()), x = t => 4 + (ms(t.created) - t0) / (t1 - t0) * 92, y = t => 100 - Math.min(190, took(t) / slaOf(t.site, t.sev)[1] * 100) / 2;
  return `<div class="ax-plot ax-fix"><div class="ax-over"></div>${[["200%", 0], ["Target", 50], ["0", 100]].map(([l, p]) => `<span class="tick ${p === 50 ? "tgt" : ""}" style="top:${p}%">${l}</span>`).join("")}${list.map(t => { const late = took(t) > slaOf(t.site, t.sev)[1], s = `${t.no}, ${esc(t.cat)}\n${esc(refName(t.site))}, raised ${fdate(t.created)}\n${t.closed ? "Fixed in" : "Open for"} ${days1(took(t))}, target ${days1(slaOf(t.site, t.sev)[1])}`; return `<i class="ax-stem" style="left:${x(t)}%;top:${y(t)}%"></i><a class="ax-dot ${late ? "bad" : ""} ${t.closed ? "" : "open"}" href="#/tickets/${t.id}" style="left:${x(t)}%;top:${y(t)}%" data-tip="${s}" aria-label="${s}"></a>`; }).join("")}<p class="ax-ends"><span>${fdate(iso(new Date(t0)))}</span><span>${fdate(iso(new Date(t1)))}</span></p></div>`;
}
/* stock: each block is as large as the money in it */
function treemap(items) {
  const out = [], cut = (l, x, y, w, h) => {
    if (l.length === 1) return out.push([l[0], x, y, w, h]);
    const all = total(l, i => i[1]); let k = 1, sum = l[0][1]; while (k < l.length - 1 && sum + l[k][1] / 2 < all / 2) sum += l[k++][1];
    const f = sum / all;
    if (w * (innerWidth > 640 ? 2.1 : .8) >= h) { cut(l.slice(0, k), x, y, w * f, h); cut(l.slice(k), x + w * f, y, w * (1 - f), h); } else { cut(l.slice(0, k), x, y, w, h * f); cut(l.slice(k), x, y + h * f, w, h * (1 - f)); }
  };
  const all = total(items, i => i[1]); cut(items, 0, 0, 100, 100);
  return `<div class="ax-tree">${out.map(([[n, v, id, low], x, y, w, h], i) => `<button class="t${Math.min(i, 4)}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%" data-act="stockItem" data-id="${id}" data-tip="${esc(n)}: ${short(v)}, ${pct(v, all)}% of stock money${low ? ". Below its reorder level" : ""}"><span class="${w < (innerWidth > 640 ? 16 : 34) || h < (innerWidth > 640 ? 24 : 16) ? "tiny" : ""}"><b>${esc(n)}</b><strong>${short(v)}</strong>${low ? `<small>Reorder now</small>` : ""}</span></button>`).join("")}</div>`;
}
A.stockItem = id => { UIS.inv = "stock"; UIS.it = id; location.hash = "#/inventory"; };

/* ---------- parts ---------- */
/* what drives the figure: [name, amount, shown, act, id, tone] */
const drivers = (title, rows, note = "") => { const top = Math.max(1, ...rows.map(r => r[1])); return `<h3>${title}</h3>${rows.length ? `<div class="ax-dr">${rows.map(([n, v, s, act, id, tone]) => `<${act ? `button data-act="${act}" data-id="${id}"` : "div"}><span>${n}</span><b>${s ?? v}</b><u><i class="${tone || ""}" style="width:${Math.max(v ? 2 : 0, v / top * 100)}%"></i></u></${act ? "button" : "div"}>`).join("")}</div>` : `<p class="muted">Nothing to show in this period.</p>`}${note ? `<p class="muted ax-dn">${note}</p>` : ""}`; };
/* [title, body, columns of 12, note] */
const bento = list => `<div class="ax-grid">${list.map(([t, b, w, n]) => `<section class="card" style="--w:${w}"><header class="card-h"><h3>${t}</h3><div class="card-x">${n ? `<p class="muted">${n}</p>` : ""}</div></header>${b}</section>`).join("")}</div>`;
const padded = b => `<div class="ax-pad">${b}</div>`;
const LATE = ["Late", "Missed"];

/* ---------- the seven topics: a figure for the strip, and what it opens ---------- */
const TOPICS = {
  money: { name: "Collected", can: () => can("finance"),
    tile() { const { r, d } = monthMoney(); return [short(r.a), `${d === null ? "" : `<em class="${d < 0 ? "dn" : "up"}">${d < 0 ? "↓" : "↑"} ${Math.abs(d)}%</em> `}in ${r.l}`]; },
    view() {
      const { rows, at, r, d } = monthMoney(), owe = S.customers.map(c => [c, total(S.invoices.filter(v => v.customer === c.id), v => invDue(v))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), k = lastMonths(6)[at][0], inv = S.invoices.filter(v => v.issued.slice(0, 7) === k);
      const open = S.invoices.filter(v => v.amount > 0 && invDue(v) > 0), ages = AGES.map((a, i) => [a[1], total(open.filter(v => ageOf(v) === i), v => invDue(v)), i]).filter(a => a[1]);
      return { line: `${d === null ? `${short(r.a)} came in during ${r.l}.` : `Collections ${d < 0 ? "fell" : "rose"} ${Math.abs(d)}% in ${r.l}.`} ${owe[0] ? `${esc(owe[0][0].name)} owes the most.` : "Nobody owes anything."}`,
        key: `<span class="k-l">Collected</span><span class="k-d">Billed</span>`, chart: moneyChart(rows, at),
        side: drivers("Who still owes us", owe.map(([c, v]) => [esc(c.name), v, short(v), sees("customers") ? "go" : "", "customers/" + c.id]), `${short(total(owe, x => x[1]))} to collect in all`),
        more: [
          [`Invoices raised in ${r.l}`, table(["Invoice", "Customer", "Amount", "Received", "Status"], inv.map(v => tr([`<b>${v.no}</b><small>${esc(v.desc)}</small>`, esc(cname(v.customer)), inr(invTotal(v)), inr(v.paid), badge(paid(v))], "inv", v.id)), "No invoices that month"), 7, "Choose a month in the chart"],
          ["How old the debt is", padded(`<div class="ax-stack">${ages.map(([n, v, i]) => `<i class="a${i}" style="flex:${v}" data-tip="${n}: ${short(v)}"></i>`).join("")}</div><ul class="ax-list">${ages.map(([n, v, i]) => `<li><i class="a${i}"></i><span>${n}</span><b>${short(v)}</b></li>`).join("")}</ul>`), 5],
          ["Month by month", table(["Month", "Billed", "Collected", "Share collected", "Change"], rows.map((x, i) => { const p = rows[i - 1], c = p?.a ? Math.round((x.a - p.a) / p.a * 100) : null; return tr([x.l, inr(x.t), inr(x.a), x.t ? pct(x.a, x.t) + "%" : "–", c === null ? "–" : `<span class="${c < 0 ? "late" : "ok-t"}">${c > 0 ? "+" : c < 0 ? "−" : ""}${Math.abs(c)}%</span>`]); })), 12]] };
    } },
  sales: { name: "Enquiries won", use: "p", can: () => sees("sales"),
    tile() { const w = S.leads.filter(l => l.stage === "Won").length; return [pct(w, S.leads.length) + "%", `${w} of ${S.leads.length}`]; },
    view() {
      const path = STAGES.slice(0, 7), at = l => l.stage === "Lost" ? 1 : path.indexOf(l.stage), reach = path.map((s, i) => S.leads.filter(l => at(l) >= i).length);
      if (!reach[0]) return { line: "No enquiries came in during this period.", chart: empty("Choose a longer period or add an enquiry") };
      const src = [...new Set(S.leads.map(l => l.source))].map(s => { const l = S.leads.filter(x => x.source === s); return [`${esc(s)}<small>${plural(l.length, "enquiry").replace("enquirys", "enquiries")}</small>`, total(l, x => x.value)]; }).sort((a, b) => b[1] - a[1]);
      const drop = reach.slice(1).map((n, i) => [reach[i] - n, i]).sort((a, b) => b[0] - a[0])[0], out = S.leads.filter(l => l.quotes.length && !["Won", "Lost"].includes(l.stage)).map(l => [l, l.quotes.at(-1), -diff(l.quotes.at(-1).date)]).sort((a, b) => b[2] - a[2]);
      const done = S.leads.filter(l => ["Won", "Lost"].includes(l.stage)), months = lastMonths(4).map(([k, n]) => { const l = S.leads.filter(x => x.created.slice(0, 7) === k); return [n, l.length, l.filter(x => x.stage === "Won").length]; }).filter(m => m[1]);
      return { line: `${reach[6]} of ${reach[0]} enquiries became an order.${drop[0] ? ` Most stop after the ${path[drop[1]].toLowerCase()} stage.` : ""}`, chart: ribbon(path, reach),
        side: drivers("Where the value comes from", src.map(r => [r[0], r[1], short(r[1])]), `${short(total(S.leads, l => l.value))} asked for in all`),
        more: [
          ["Quotations waiting for an answer", table(["Customer", "Price", "Waiting", "Status", "Next call"], out.map(([l, q, n]) => tr([`<b>${esc(l.name)}</b><small>Version ${q.v}</small>`, short(quoteTotal(q)), `<span class="${n > 14 ? "late" : ""}">${plural(n, "day")}</span>`, badge(q.status), due(l.followUp)], "openLead", l.id)), "No quotations are waiting"), 7],
          ["Won and lost", done.length ? `<div class="ax-wl">${done.map(l => `<button data-act="openLead" data-id="${l.id}"><span><b>${esc(l.name)}</b><small>${esc(l.lostReason || (l.stage === "Won" ? "Became a project" : "No reason given"))}</small></span><span>${badge(l.stage)}<strong>${short(l.value)}</strong></span></button>`).join("")}</div>` : empty("No results yet"), 5],
          ["Conversion by month", table(["Month", "Enquiries", "Won", "Conversion"], months.map(([n, a, w]) => tr([n, a, w, pct(w, a) + "%"])), "No enquiries"), 12]] };
    } },
  projects: { name: "Projects on time", can: () => sees("projects"),
    tile() { const live = S.projects.filter(p => !p.handed), late = live.filter(p => p.stages.some(s => s.status === "Active" && diff(s.due) < 0)).length; return [`${live.length - late} of ${live.length}`, late ? `<em class="dn">${late} behind</em>` : "All on plan"]; },
    view() {
      const live = S.projects.filter(p => !p.handed), slipD = p => { const s = p.stages.find(x => x.status === "Active"); return s ? Math.max(0, -diff(s.due)) : 0; }, late = live.filter(slipD), stuck = S.tasks.filter(t => t.status === "Blocked"), soon = live.flatMap(p => p.stages.filter(s => s.status !== "Done" && diff(s.due) <= 30).map(s => [p, s])).sort((a, b) => a[1].due.localeCompare(b[1].due));
      return { line: `${late.length ? `${late.length} of ${plural(live.length, "running project")} ${late.length === 1 ? "is" : "are"} behind.` : "Every running project is on plan."} ${stuck.length ? `${plural(stuck.length, "task")} ${stuck.length === 1 ? "is" : "are"} blocked.` : "Nothing is blocked."}`,
        key: `<span class="k-o">Work done</span><span class="k-c">Money spent</span>`, chart: S.projects.length ? dumbbells(S.projects) : empty("No projects yet"),
        side: drivers("Days behind plan", live.map(p => [`${esc(p.name)}<small>${esc(p.stages.find(s => s.status === "Active")?.name || "Handover")}</small>`, slipD(p), slipD(p) ? plural(slipD(p), "day") : "On plan", "go", "projects/" + p.id, "bad"]), "Counted from the date of the stage running now"),
        more: [
          ["Stages due in the next 30 days", table(["Stage", "Project", "Planned", "Responsible"], soon.map(([p, s]) => tr([`<b>${esc(s.name)}</b>`, esc(p.code), due(s.due), person(s.who || p.pm)], "go", "projects/" + p.id)), "Nothing due"), 7],
          ["Blocked work", stuck.length ? `<div class="ax-wl">${stuck.map(t => `<button data-act="task" data-id="${t.id}"><span><b>${esc(t.title)}</b><small>${esc(t.reason || "No reason given")}</small></span>${ava(t.who, "sm")}</button>`).join("")}</div>` : empty("Nothing is blocked"), 5]] };
    } },
  plants: { name: "Readings in range", use: "pl", can: () => sees("sites"),
    tile() { let n = 0, bad = 0; S.logs.forEach(l => (by("sites", l.site)?.readings || []).forEach(r => { if (l.values?.[r.key] != null) { n++; bad += outOf(r, l.values[r.key]) ? 1 : 0; } })); return [n ? ((n - bad) / n * 100).toFixed(1).replace(/\.0$/, "") + "%" : "–", bad ? `<em class="dn">${bad} outside</em>` : "None outside"]; },
    view() {
      const s = S.sites[0]; if (!s) return { line: "No plants yet.", chart: empty("Onboard a plant to see this") };
      const r = s.readings.find(x => x.key === UIS.apr) || s.readings.map(x => [x, S.logs.filter(l => l.site === s.id && l.values?.[x.key] != null && outOf(x, l.values[x.key])).length]).sort((a, b) => b[1] - a[1])[0][0], logs = S.logs.filter(l => l.site === s.id).sort((a, b) => (a.date + a.shift).localeCompare(b.date + b.shift)), pts = logs.filter(l => l.values?.[r.key] != null), vs = pts.map(l => +l.values[r.key]), out = pts.filter(l => outOf(r, l.values[r.key]));
      const flags = S.logs.filter(l => [...LATE, "Exception"].includes(l.status)).sort((a, b) => b.date.localeCompare(a.date)), f = v => +v.toFixed(Math.abs(v) >= 10 ? 0 : 2);
      return { line: `${esc(r.label)} at ${esc(s.name)} ${out.length ? `went outside its normal range on ${plural(out.length, "shift")}.` : "stayed in its normal range on every shift."}`, chips: chipRow("apr", s.readings.map(x => [x.key, x.label]), r.key),
        key: `<span class="k-n">Normal range</span>`, chart: bandChart(r, pts),
        side: `<h3>${esc(r.label)}</h3><dl class="ax-st">${[["Average", vs.length ? f(avg(vs)) : "–"], ["Lowest", vs.length ? Math.min(...vs) : "–"], ["Highest", vs.length ? Math.max(...vs) : "–"], ["Normal", `${r.min} to ${r.max}`]].map(([l, v]) => `<div><dt>${l}</dt><dd>${v} <small>${v === "–" ? "" : esc(r.unit)}</small></dd></div>`).join("")}<div><dt>Shifts in range</dt><dd>${pct(vs.length - out.length, vs.length)}%</dd></div></dl>`,
        more: [
          ...S.sites.map(x => [esc(x.name), `<div class="ax-minis trn"><div>${x.readings.map(q => trend(x, q)).join("")}</div></div>`, 12, "Every reading, last 12 shifts"]),
          ["Shifts to look into", table(["Plant", "Shift", "Operator", "What happened"], flags.map(l => tr([`<b>${esc(refName(l.site))}</b>`, `${fdate(l.date)}, ${l.shift}`, person(l.by), badge(l.status)], "log", l.id)), "Nothing flagged"), 12]] };
    } },
  service: { name: "Average fix", use: "pl", can: () => sees("tickets"),
    tile() { const c = S.tickets.filter(t => t.closed), o = S.tickets.filter(t => t.status !== "Closed").length; return [c.length ? days1(avg(c.map(t => hours(t.created, t.closed)))) : "–", `${plural(o, "complaint")} open`]; },
    view() {
      const rated = S.tickets.filter(t => t.rating), late = openTickets().filter(slaState).length, fixes = S.tickets.filter(t => t.resolution), cats = [...new Set(S.tickets.map(t => t.cat))].map(c => [c, S.tickets.filter(t => t.cat === c).length]).sort((a, b) => b[1] - a[1]);
      const rep = S.sites.flatMap(s => cats.map(([c]) => [`${esc(c)}<small>${esc(s.name)}</small>`, S.tickets.filter(t => t.site === s.id && t.cat === c).length])).filter(r => r[1] > 1), from = since();
      const said = [...rated.map(t => [t.closed, t.customer, t.cat, t.rating, t.feedback]), ...(S.visits || []).filter(v => v.rating && v.date >= from && by("sites", v.site)).map(v => [v.date, by("sites", v.site).customer, v.what, v.rating, v.feedback])].sort((a, b) => b[0].localeCompare(a[0]));
      const wait = t => { const a = t.updates.find(u => /assigned/i.test(u.text)); return a || t.status === "New" ? bullet("Reply", hours(t.created, a ? a.at : now()), slaOf(t.site, t.sev)[0], !a) : `<div class="bul"><small>Reply</small><span>Time not recorded</span></div>`; };
      return { line: `${late ? `${plural(late, "open complaint")} ${late === 1 ? "is" : "are"} past target.` : "Every open complaint is within target."}${rated.length ? ` Customers rate the work ${avg(rated.map(t => t.rating)).toFixed(1)} out of 5.` : ""}`,
        key: `<span class="k-o">Fixed</span><span class="k-h">Still open</span><span class="k-r">Past target</span>`, chart: fixChart(S.tickets), side: drivers("What goes wrong", cats.map(([c, n]) => [esc(c), n]), `${plural(S.tickets.length, "complaint")} in this period`),
        more: [
          ["Reply and fix time against target", `<div class="buls ax-pad">${S.tickets.map(t => `<a href="#/tickets/${t.id}"><span><b>${esc(t.cat)}</b><small>${t.no}, ${esc(refName(t.site))}</small></span><div>${wait(t)}${bullet("Fix", hours(t.created, t.closed || now()), slaOf(t.site, t.sev)[1], !t.closed)}</div></a>`).join("") || empty("No complaints")}</div>`, 8, "The line marks the target"],
          ["Plant downtime", padded(`${drivers("", S.sites.map(s => [esc(s.name), total(fixes.filter(t => t.site === s.id), t => t.resolution.downtime || 0)]).map(r => [...r, r[1] + " h"]))}<h3 class="ax-h2">Problems that came back</h3>${rep.length ? drivers("", rep.map(([n, c]) => [n, c, c + " times"])) : `<p class="muted">No problem has been reported twice at the same plant.</p>`}`), 4],
          ["What customers said", said.length ? `<div class="ax-say">${said.map(([d, c, w, n, t]) => `<figure><p class="stars" aria-label="${n} of 5">${"★".repeat(n)}<span>${"★".repeat(5 - n)}</span></p><blockquote>${esc(t || "No comment left")}</blockquote><figcaption>${esc(cname(c))}<small>${esc(w)}, ${fdate(d)}</small></figcaption></figure>`).join("")}</div>` : empty("No feedback in this period"), 12]] };
    } },
  team: { name: "Logbooks on time", use: "pl", can: () => sees("sites") || sees("people"),
    tile() { const l = S.logs, b = l.filter(x => LATE.includes(x.status)).length; return [l.length ? pct(l.length - b, l.length) + "%" : "–", b ? `<em class="dn">${b} late or missed</em>` : "None late"]; },
    view() {
      const plantOf = l => by("sites", l.site) || was("sites", l.site), who = [...new Set([...S.logs.map(l => l.by), ...S.tickets.map(t => t.assignee).filter(Boolean)])].filter(u => by("users", u) && !["customer", "contact"].includes(by("users", u).role));
      const rows = who.map(u => { const l = S.logs.filter(x => x.by === u), late = l.filter(x => x.status === "Late").length, miss = l.filter(x => x.status === "Missed").length, fx = S.tickets.filter(t => t.assignee === u && t.closed); return { u, shifts: l.length, late, miss, ontime: pct(l.length - late - miss, l.length), flag: l.filter(x => plantOf(x)?.readings.some(r => outOf(r, x.values?.[r.key]))).length, fixed: fx.length, fixH: avg(fx.map(t => hours(t.created, t.closed))), done: S.tasks.filter(t => t.who === u && t.status === "Done").length }; });
      const on = rows.filter(r => r.shifts).sort((a, b) => b.ontime - a.ontime), best = on.filter(r => r.shifts >= 5)[0], worst = rows.filter(r => r.late + r.miss).sort((a, b) => b.late + b.miss - a.late - a.miss)[0];
      const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], dow = d => (new Date(d + "T00:00").getDay() + 6) % 7, cell = (u, i) => { const l = S.logs.filter(x => x.by === u && dow(x.date) === i); return [l.filter(x => LATE.includes(x.status)).length, l.length]; }, peak = Math.max(3, ...on.flatMap(r => wd.map((_, i) => cell(r.u, i)[0]))), wide = innerWidth > 860 ? 28 : 10;
      const ppl = S.employees.map(e => { const a = S.attendance.filter(x => x.emp === e.id); return [e, a.filter(x => x.status === "Present").length, a.filter(x => x.status === "Absent").length, total(a, x => x.ot || 0), total(a, worked)]; }), act = sees("people") ? "emp" : "";
      return { line: best ? `${esc(uname(best.u))} filled ${best.ontime}% of logbooks on time.${worst ? ` ${esc(uname(worst.u))} had ${plural(worst.late + worst.miss, "late or missed shift")}.` : ""}` : "No shifts were logged in this period.",
        chart: S.sites.length ? `<div class="ax-map">${S.sites.map(s => `<div><b>${esc(s.name)}</b>${shiftGrid(s, wide)}</div>`).join("")}${SHIFT_KEY}</div>` : empty("No plants yet"),
        side: drivers("On time, by person", on.map(r => [esc(uname(r.u)), r.ontime, r.ontime + "%", act, r.u, r.ontime < 85 ? "warn" : ""])),
        more: [
          ["When shifts slip", padded(`<div class="hm" style="--c:7"><span></span>${wd.map(d => `<small>${d}</small>`).join("")}${on.map(r => `<span>${esc(uname(r.u).split(" ")[0])}</span>${wd.map((d, i) => { const [b, n] = cell(r.u, i); return `<i style="--a:${b / peak}" data-tip="${esc(uname(r.u))}, ${d}: ${b} of ${plural(n, "shift")} late or missed"></i>`; }).join("")}`).join("")}</div>`), 6, "Darker means more late or missed"],
          ["Who covers which plant", table(["Plant", "Shift A", "Shift B", "Shift C"], S.sites.map(s => tr([`<b>${esc(s.name)}</b>`, ...["A", "B", "C"].map(k => esc(uname(s.roster[k][0])))], "go", "sites/" + s.id))), 6],
          ["Technicians side by side", table(["Person", "Shifts", "On time", "Late", "Missed", "Spotted", "Fixed", "Avg fix", "Tasks done"], rows.sort((a, b) => b.shifts - a.shifts).map(r => tr([person(r.u), r.shifts, r.shifts ? `<span class="${r.ontime < 85 ? "late" : ""}">${r.ontime}%</span>` : "–", r.late || "–", r.miss || "–", r.flag || "–", r.fixed || "–", r.fixed ? Math.round(r.fixH) + " h" : "–", r.done || "–"], act, r.u))), 12, "For coaching and planning, not for blame"],
          ...(sees("people") ? [["Timesheet, last 7 days", table(["Employee", "Works at", "Present", "Absent", "Hours", "Overtime"], ppl.map(([e, p, a, o, h]) => tr([person(e.id), esc(placeOf(e)), p, a ? `<span class="late">${a}</span>` : 0, h ? h.toFixed(1) : "–", o ? o + " h" : "–"], "emp", e.id))), 12]] : [])] };
    } },
  stock: { name: "Stock value", use: "p", can: () => sees("inventory"),
    tile() { const l = lowStock().length; return [short(total(S.items, i => total(Object.values(i.stock), x => x) * i.rate)), l ? `<em class="dn">${l} to reorder</em>` : "Nothing to reorder"]; },
    view() {
      const val = i => total(Object.values(i.stock), x => x) * i.rate, low = lowStock(), items = S.items.map(i => [i.name, val(i), i.id, low.includes(i)]).filter(i => i[1]).sort((a, b) => b[1] - a[1]), all = total(items, i => i[1]);
      if (!all) return { line: "Nothing is in stock.", chart: empty("Add an item or receive an order to see this") };
      const sent = S.sites.map(s => [esc(s.name), total(S.moves.filter(m => m.to === s.id), m => m.qty * (was("items", m.item)?.rate || 0))]).filter(x => x[1]);
      return { line: `${pct(items[0][1], all)}% of the money in stock is ${esc(items[0][0])}.${low.length ? ` ${plural(low.length, "item")} ${low.length === 1 ? "is" : "are"} below the reorder level.` : ""}`, chart: treemap(items),
        side: drivers("Where it is kept", [["Central store", "Store"], ...S.sites.map(s => [s.name, s.id])].map(([n, k]) => [esc(n), total(S.items, i => (i.stock[k] || 0) * i.rate)]).map(r => [...r, short(r[1])]), "Choose a block to open the item"),
        more: [
          ["Below the reorder level", table(["Item", "In store", "Reorder at", "Supplier"], low.map(i => tr([`<b>${esc(i.name)}</b>`, `${i.stock.Store || 0} ${esc(i.unit)}`, i.reorder, esc(i.supplier)], "stockItem", i.id)), "Everything is above its reorder level"), 7],
          ["Sent to plants in this period", padded(drivers("", sent.map(r => [...r, short(r[1])]))), 5]] };
    } },
};

/* ---------- the page ---------- */
P.analytics = () => {
  const mine = Object.keys(TOPICS).filter(k => TOPICS[k].can()), chain = sees("sales") && sees("sites"), modes = [["topics", "Performance"], ...(chain ? [["flow", "Enquiry to service"]] : []), ...(S.role === "owner" ? [["ai", "Ask a question"]] : [])];
  const mode = modes.some(m => m[0] === UIS.anm) ? UIS.anm : "topics", at = mine.includes(UIS.rep) ? UIS.rep : mine[0], T = TOPICS[at];
  const top = head("Analytics", { topics: "Choose a figure to see what is behind it.", flow: "Every enquiry, from the first call to the money in the bank.", ai: "A sample of an optional helper." }[mode], (modes.length > 1 ? tabs("anm", modes) : "") + (mode === "topics" && at === "service" ? btn("Export complaints", "csvTk") : ""));
  if (mode !== "topics") { const use = mode === "flow" ? "p" : "", [line, body] = scoped(() => REPORT[mode](), use); return `${top}<section class="card ax-one"><header><h2>${line}</h2>${filterBar(use)}</header>${body}</section>`; }
  /* the reading chart looks at one plant at a time, so that filter has no "All plants" */
  const real = UIS.apl, one = at === "plants"; if (one && !by("sites", real)) UIS.apl = S.sites[0]?.id;
  const v = scoped(() => T.view(), T.use), filters = one ? filterBar(T.use).replace(/<button[^>]*apl:all[^>]*>[^<]*<\/button>/, "") : filterBar(T.use);
  UIS.apl = real;
  const strip = mine.map(k => { const [n, sub] = scoped(() => TOPICS[k].tile(), TOPICS[k].use); return `<button role="tab" class="${k === at ? "on" : ""}" aria-selected="${k === at}" data-act="tab" data-id="rep:${k}"><small>${TOPICS[k].name}</small><strong>${n}</strong><span>${sub}</span></button>`; }).join("");
  return `${top}<div class="ax"><div class="ax-tabs" role="tablist" aria-label="Figures">${strip}</div>
    <section class="ax-main"><header><h2>${v.line}</h2>${filters}</header>${v.chips || ""}<div class="ax-body ${v.side ? "" : "solo"}"><div class="ax-c">${v.key ? `<p class="ax-key">${v.key}</p>` : ""}${v.chart}</div>${v.side ? `<aside>${v.side}</aside>` : ""}</div></section></div>${v.more ? bento(v.more) : ""}`;
};
/* keep the chosen figure in sight when the strip scrolls sideways */
const tab0 = A.tab;
A.tab = v => { const x = $(".ax-tabs")?.scrollLeft || 0; tab0(v); const s = $(".ax-tabs"); if (s) { s.scrollLeft = x; if (v.startsWith("rep:")) { const b = $(".on", s), l = b.offsetLeft - s.offsetLeft; if (l < s.scrollLeft || l + b.offsetWidth > s.scrollLeft + s.clientWidth) s.scrollLeft = l - 16; } } };
