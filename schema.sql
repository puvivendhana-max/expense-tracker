-- Expense Tracker schema (SQLite)
-- Two tables: categories (lookup) and expenses (each expense belongs to one category).

CREATE TABLE IF NOT EXISTS categories (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS expenses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT    NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 80),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),          -- money stored as whole paise, never floats
  category_id  INTEGER NOT NULL REFERENCES categories(id),
  spent_on     TEXT    NOT NULL CHECK (spent_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  note         TEXT    CHECK (note IS NULL OR length(note) <= 200),
  created_at   TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_expenses_spent_on ON expenses(spent_on);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category_id);
