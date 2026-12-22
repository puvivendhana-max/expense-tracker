const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const file = process.env.DB_PATH || path.join(__dirname, "expenses.db");
const db = new Database(file);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));

// Starter categories, added only on the very first run
const { n } = db.prepare("SELECT COUNT(*) AS n FROM categories").get();
if (n === 0) {
  const insert = db.prepare("INSERT INTO categories (name) VALUES (?)");
  ["Food", "Travel", "Bills", "Shopping", "Health", "Education", "Other"].forEach((c) => insert.run(c));
}

module.exports = db;
