/* Plant health: each reading drawn against its normal band */
function lastLog(site, verifiedOnly) { return logsFor(site.id).find(l => Object.keys(l.values).length && (!verifiedOnly || l.status === "Verified")); }
function ranges(site, { verifiedOnly = false, limit = 9 } = {}) {
  const last = lastLog(site, verifiedOnly);
  return `<div class="ranges">${site.readings.slice(0, limit).map(r => {
    const v = last?.values[r.key], span = (r.max - r.min) || 1, lo = r.min - span * .35, hi = r.max + span * .35;
    const at = Math.min(100, Math.max(0, (v - lo) / (hi - lo) * 100)), bad = v != null && outOf(r, v) && !verifiedOnly;
    return `<div class="range ${bad ? "bad" : ""}"><span>${esc(r.label)}</span><i title="Normal ${r.min} to ${r.max} ${esc(r.unit)}"><u style="left:${(r.min - lo) / (hi - lo) * 100}%;width:${(r.max - r.min) / (hi - lo) * 100}%"></u>${v == null ? "" : `<s style="left:${at}%"></s>`}</i><b>${v ?? "–"}<small> ${esc(r.unit)}</small></b></div>`;
  }).join("")}</div>`;
}
function plantLine(site, opts = {}) {
  const last = lastLog(site, opts.verifiedOnly);
  return `${ranges(site, opts)}<p class="plant-foot">${last ? `Shift ${last.shift}, ${fdate(last.date)} · ${esc(uname(last.by))} · shaded band is the example normal range` : "No readings yet"}</p>`;
}
