// Quick end-to-end check. Run with: npm test
// Uses a throwaway database file, so your real data is never touched.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const DB = path.join(os.tmpdir(), `expense-test-${Date.now()}.db`);
const PORT = 3999;
const base = `http://localhost:${PORT}`;
let server;
let failed = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const start = async () => {
  server = spawn("node", ["server.js"], { env: { ...process.env, PORT, DB_PATH: DB }, stdio: "ignore" });
  await sleep(1200);
};
const stop = async () => { server.kill(); await sleep(300); };
const call = (m, p, b) =>
  fetch(base + p, { method: m, headers: { "Content-Type": "application/json" }, body: b && JSON.stringify(b) });
const check = (name, ok) => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); if (!ok) failed++; };
const good = { title: "Lunch", amount: 120.5, categoryId: 1, spentOn: "2026-12-20", note: "thali" };

(async () => {
  await start();
  let r = await call("POST", "/api/expenses", good);
  const created = await r.json();
  check("POST valid expense -> 201", r.status === 201 && created.amount === 120.5);

  for (const [label, bad] of [
    ["missing title", { ...good, title: "  " }],
    ["negative amount", { ...good, amount: -5 }],
    ["amount as text", { ...good, amount: "abc" }],
    ["3 decimal places", { ...good, amount: 1.234 }],
    ["unknown category", { ...good, categoryId: 99 }],
    ["impossible date", { ...good, spentOn: "2026-02-31" }],
  ]) {
    r = await call("POST", "/api/expenses", bad);
    check(`POST invalid (${label}) -> 400`, r.status === 400);
  }

  r = await call("PUT", `/api/expenses/${created.id}`, { ...good, title: "Dinner", amount: 200 });
  check("PUT valid -> 200", r.status === 200 && (await r.json()).title === "Dinner");
  r = await call("PUT", "/api/expenses/999", good);
  check("PUT missing -> 404", r.status === 404);
  r = await call("GET", "/api/expenses/999");
  check("GET missing -> 404", r.status === 404);

  await stop();
  await start(); // restart the server
  r = await call("GET", "/api/expenses");
  const after = await r.json();
  check("Data survives a restart", after.length === 1 && after[0].title === "Dinner");

  r = await call("DELETE", `/api/expenses/${created.id}`);
  check("DELETE -> 204", r.status === 204);
  r = await call("DELETE", `/api/expenses/${created.id}`);
  check("DELETE again -> 404", r.status === 404);

  await stop();
  for (const f of [DB, DB + "-wal", DB + "-shm"]) fs.rmSync(f, { force: true });
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
})();
