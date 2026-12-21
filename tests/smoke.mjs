/* Opens every screen as every role, on desktop and phone, and fails on a script error, broken text or sideways scroll.
   Run: npm install --no-save playwright && npx playwright install chromium && node tests/smoke.mjs */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const missing = [];
const server = createServer(async (req, res) => {
  const path = normalize(new URL(req.url, "http://x").pathname).replace(/^[\\/]+/, "") || "index.html";
  try { const body = await readFile(join(root, path)); res.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" }).end(body); }
  catch { if (path !== "favicon.ico") missing.push(path); res.writeHead(404).end(); }
}).listen(0);
await new Promise(ok => server.once("listening", ok));
const base = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
const problems = new Set();
let screens = 0;
/* "wide font" stands in for phones whose own font is broader than ours */
const sizes = { desktop: { width: 1440, height: 900 }, tablet: { width: 768, height: 1024 }, phone: { width: 375, height: 812 }, "phone with a wide font": { width: 375, height: 812 } };
async function open(viewport) {
  const page = await browser.newPage({ viewport }); // each page is a separate visitor with its own saved data
  await page.route(url => !url.href.startsWith(base), r => r.abort()); // fonts and icons come from outside
  return page;
}
/* S, ROLES, A and P are the demo's own globals */
async function visit(size, roles) {
  const page = await open(sizes[size]);
  let where = "start";
  page.on("pageerror", e => problems.add(`${size}, ${where}: ${e.message}`));
  await page.goto(base);
  if (size.includes("wide")) await page.addStyleTag({ content: "*{font-family:Verdana,'DejaVu Sans',sans-serif!important}" });
  for (const [role, nav] of roles) {
    await page.evaluate(`A.role(${JSON.stringify(role)})`);
    const records = await page.evaluate("({ customers: S.customers[0].id, sales: S.leads[0].id, projects: S.projects[0].id, sites: S.sites[0].id, tickets: S.tickets[0].id })");
    for (const hash of nav.flatMap(n => records[n] ? [n, `${n}/${records[n]}`] : [n])) {
      where = `${role} ${hash}`;
      await page.evaluate(`location.hash = "#/${hash}"`);
      await page.waitForTimeout(60);
      const tabs = await page.evaluate(`[...new Set([...document.querySelectorAll('.view [data-act="tab"]')].map(b => b.dataset.id))]`);
      for (const tab of [null, ...tabs]) {
        where = `${role} ${hash}${tab ? ` ${tab}` : ""}`;
        const found = await page.evaluate(`(() => {
          ${tab ? `try { A.tab(${JSON.stringify(tab)}); } catch (e) { return ["script error: " + e.message]; }` : ""}
          const v = document.querySelector(".view"), out = [];
          if (!v || v.innerText.trim().length < 20) return ["the screen is empty"];
          if (/\\bundefined\\b|\\bNaN\\b|\\[object /.test(v.innerText)) out.push("broken text on screen");
          if (/\\b([01]?\\d|2[0-3]):[0-5]\\d\\b(?!\\s?[AP]M)/.test(v.innerText)) out.push("24-hour time on screen: " + v.innerText.match(/.{0,25}\\b([01]?\\d|2[0-3]):[0-5]\\d\\b(?!\\s?[AP]M).{0,10}/)[0].replace(/\\s+/g, " "));
          if (v.scrollWidth > v.clientWidth + 1) out.push("scrolls sideways");
          scanControls(); /* the upgrade normally runs just before the browser paints */
          if (document.querySelector("select:not(.dd-native), input[type=date]:not(.dd-native)")) out.push("browser dropdown or date box on screen");
          return out; })()`);
        found.forEach(f => problems.add(`${size}, ${where}: ${f}`));
        screens++;
      }
    }
  }
  await page.close();
}
const start = await open(sizes.desktop);
await start.goto(base);
const roles = await start.evaluate("Object.entries(ROLES).map(([k, r]) => [k, r.nav])");
await start.close();
if (roles.length !== 9) problems.add(`expected 9 roles, found ${roles.length}`);
/* every size with every role, four visitors at a time */
const queue = Object.keys(sizes).flatMap(size => roles.map(r => [size, [r]]));
const worker = async () => { for (let job; (job = queue.shift());) await visit(...job).catch(e => problems.add(`${job[0]}, ${job[1][0][0]}: ${e.message}`)); };
await Promise.all([worker(), worker(), worker(), worker()]);
await browser.close();
server.close();
missing.forEach(m => problems.add(`missing file: ${m}`));
console.log(`${screens} screens opened`);
if (process.env.GITHUB_ACTIONS) [...problems].slice(0, 9).forEach(p => console.log("::error::" + p.replace(/\s+/g, " "))); // shown on the run's own page
if (problems.size) { console.error([...problems].map(p => "FAIL " + p).join("\n")); process.exit(1); }
console.log("No problems found");
