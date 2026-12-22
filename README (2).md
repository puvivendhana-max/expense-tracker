# Expense Tracker: CRUD app on a database

Task 03 of the UpStartInterns Full Stack Development track. A working expense tracker: a browser frontend talks to an Express API, and the API stores everything in a real **SQLite** database, so changes survive a restart.

## How to run
Requires [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/puvivendhana-max/expense-tracker.git
cd expense-tracker
npm install
npm start
```

Open **http://localhost:3000** in a browser. The database file `expenses.db` is created automatically on first run. To check everything works, run `npm test`.

To prove persistence: add an expense, stop the server (Ctrl+C), start it again with `npm start`, and refresh the page. The expense is still there.

## The schema I designed
Two tables, defined in `schema.sql`:

| Table | Columns | Notes |
|-------|---------|-------|
| `categories` | `id`, `name` | Lookup table. `name` is unique. Seeded with Food, Travel, Bills, Shopping, Health, Education, Other. |
| `expenses` | `id`, `title`, `amount_paise`, `category_id`, `spent_on`, `note`, `created_at` | Each expense belongs to one category through the foreign key `category_id`. |

Design decisions:
- **Money is stored as whole paise** (an integer), not as a decimal, to avoid rounding errors. The API accepts and returns rupees.
- **Categories are a separate table** so names are not repeated and a category cannot be misspelled.
- **The database enforces rules too** (`CHECK` constraints and the foreign key), so bad data is rejected even if it bypasses the API.
- **Indexes** on `spent_on` and `category_id` keep the list and filter fast.

## How the frontend reads and writes through the API
The page (`index.html`, `style.css`, `app.js`) never touches the database. Every action is a `fetch` call to the API:

| Action | Request |
|--------|---------|
| Load the list and filter | `GET /api/expenses` and `GET /api/expenses?category=ID` |
| Load categories and totals | `GET /api/categories`, `GET /api/summary` |
| Add | `POST /api/expenses` (201) |
| Edit | `PUT /api/expenses/:id` (200) |
| Delete | `DELETE /api/expenses/:id` (204) |

Missing records return 404 and invalid input returns 400, both as JSON such as `{ "error": "Expense not found." }`.

## Input validation before storing
The server checks every POST and PUT before anything reaches the database:
- `title`: required text, 1 to 80 characters
- `amount`: a number above 0, at most 2 decimal places
- `categoryId`: must be an existing category
- `spentOn`: a real calendar date in `YYYY-MM-DD` (so `2026-02-31` is rejected)
- `note`: optional text, up to 200 characters

The browser form also uses `required`, `min` and `maxlength`, but the server is the real gatekeeper. The frontend shows the server's error message under the form. All SQL uses prepared statements, and the list is built with `textContent`, so user text cannot inject SQL or HTML.

## Files
- `server.js`: Express API and validation
- `db.js`: opens the database and applies the schema
- `schema.sql`: the table design
- `index.html`, `style.css`, `app.js`: the frontend
- `test.js`: automated checks (`npm test`)
- `package.json`: dependencies and scripts
