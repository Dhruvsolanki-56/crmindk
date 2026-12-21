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
for (const [size, viewport] of [["desktop", { width: 1440, height: 900 }], ["phone", { width: 375, height: 812 }]]) {
  const page = await browser.newPage({ viewport });
  let where = "start";
  page.on("pageerror", e => problems.add(`${size}, ${where}: ${e.message}`));
  await page.route(url => !url.href.startsWith(base), r => r.abort()); // fonts and icons come from outside
  await page.goto(base);
  /* S, ROLES, A and P are the demo's own globals */
  const roles = await page.evaluate("Object.entries(ROLES).map(([k, r]) => [k, r.nav])");
  if (roles.length !== 9) problems.add(`expected 9 roles, found ${roles.length}`);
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
          if (v.scrollWidth > v.clientWidth + 1) out.push("scrolls sideways");
          return out; })()`);
        found.forEach(f => problems.add(`${size}, ${where}: ${f}`));
        screens++;
      }
    }
  }
  await page.close();
}
await browser.close();
server.close();
missing.forEach(m => problems.add(`missing file: ${m}`));
console.log(`${screens} screens opened`);
if (problems.size) { console.error([...problems].map(p => "FAIL " + p).join("\n")); process.exit(1); }
console.log("No problems found");
