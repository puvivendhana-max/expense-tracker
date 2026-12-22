const express = require("express");
const path = require("path");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Frontend files
const send = (file) => (req, res) => res.sendFile(path.join(__dirname, file));
app.get("/", send("index.html"));
app.get("/style.css", send("style.css"));
app.get("/app.js", send("app.js"));

// ---------- Database statements ----------
const SELECT = `
  SELECT e.id, e.title, e.amount_paise / 100.0 AS amount, e.category_id AS categoryId,
         c.name AS category, e.spent_on AS spentOn, e.note
  FROM expenses e JOIN categories c ON c.id = e.category_id`;

const listAll = db.prepare(`${SELECT} ORDER BY e.spent_on DESC, e.id DESC`);
const listByCategory = db.prepare(`${SELECT} WHERE e.category_id = ? ORDER BY e.spent_on DESC, e.id DESC`);
const getOne = db.prepare(`${SELECT} WHERE e.id = ?`);
const insert = db.prepare(
  "INSERT INTO expenses (title, amount_paise, category_id, spent_on, note) VALUES (?, ?, ?, ?, ?)"
);
const update = db.prepare(
  "UPDATE expenses SET title = ?, amount_paise = ?, category_id = ?, spent_on = ?, note = ? WHERE id = ?"
);
const remove = db.prepare("DELETE FROM expenses WHERE id = ?");
const categoryExists = db.prepare("SELECT 1 FROM categories WHERE id = ?");
const summary = db.prepare(`
  SELECT c.name AS category, SUM(e.amount_paise) / 100.0 AS total
  FROM expenses e JOIN categories c ON c.id = e.category_id
  GROUP BY c.id ORDER BY total DESC`);

// ---------- Validation (runs before anything is stored) ----------
function isRealDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function validate(body) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { error: "Request body must be a JSON object." };
  }
  const { title, amount, categoryId, spentOn, note } = body;

  if (typeof title !== "string" || title.trim() === "" || title.trim().length > 80) {
    return { error: "title is required and must be 1 to 80 characters." };
  }
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
    return { error: "amount must be a number greater than 0 and at most 1,00,00,000." };
  }
  const paise = Math.round(amount * 100);
  if (Math.abs(paise / 100 - amount) > 1e-9) {
    return { error: "amount can have at most 2 decimal places." };
  }
  if (!Number.isInteger(categoryId) || !categoryExists.get(categoryId)) {
    return { error: "categoryId must be the id of an existing category." };
  }
  if (typeof spentOn !== "string" || !isRealDate(spentOn)) {
    return { error: "spentOn must be a real date in YYYY-MM-DD format." };
  }
  if (note !== undefined && note !== null && (typeof note !== "string" || note.length > 200)) {
    return { error: "note must be text of at most 200 characters." };
  }
  const cleanNote = typeof note === "string" && note.trim() !== "" ? note.trim() : null;
  return { value: [title.trim(), paise, categoryId, spentOn, cleanNote] };
}

function parseId(v) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ---------- API ----------
app.get("/api/categories", (req, res) => {
  res.json(db.prepare("SELECT id, name FROM categories ORDER BY id").all());
});

app.get("/api/summary", (req, res) => {
  const byCategory = summary.all();
  const total = byCategory.reduce((sum, r) => sum + r.total, 0);
  res.json({ total: Math.round(total * 100) / 100, byCategory });
});

app.get("/api/expenses", (req, res) => {
  if (req.query.category !== undefined) {
    const id = parseId(req.query.category);
    if (!id) return res.status(400).json({ error: "category must be a category id." });
    return res.json(listByCategory.all(id));
  }
  res.json(listAll.all());
});

app.get("/api/expenses/:id", (req, res) => {
  const row = getOne.get(parseId(req.params.id));
  if (!row) return res.status(404).json({ error: "Expense not found." });
  res.json(row);
});

app.post("/api/expenses", (req, res) => {
  const { error, value } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const info = insert.run(...value);
  res.status(201).location(`/api/expenses/${info.lastInsertRowid}`).json(getOne.get(info.lastInsertRowid));
});

app.put("/api/expenses/:id", (req, res) => {
  const id = parseId(req.params.id);
  if (!id || !getOne.get(id)) return res.status(404).json({ error: "Expense not found." });
  const { error, value } = validate(req.body);
  if (error) return res.status(400).json({ error });
  update.run(...value, id);
  res.json(getOne.get(id));
});

app.delete("/api/expenses/:id", (req, res) => {
  const id = parseId(req.params.id);
  if (!id || remove.run(id).changes === 0) return res.status(404).json({ error: "Expense not found." });
  res.status(204).send();
});

app.use((req, res) => res.status(404).json({ error: "Route not found." }));

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON in request body." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`Expense Tracker running at http://localhost:${PORT}`));
}

module.exports = app;
