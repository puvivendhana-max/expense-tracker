const $ = (id) => document.getElementById(id);
const form = $("form"), list = $("list"), errorBox = $("error");
let editingId = null;

const money = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

async function loadCategories() {
  const cats = await api("/api/categories");
  for (const c of cats) {
    $("categoryId").add(new Option(c.name, c.id));
    $("filter").add(new Option(c.name, c.id));
  }
}

async function refresh() {
  const filter = $("filter").value;
  const [items, sum] = await Promise.all([
    api(filter ? `/api/expenses?category=${filter}` : "/api/expenses"),
    api("/api/summary"),
  ]);

  $("total").textContent = money(sum.total);
  $("breakdown").replaceChildren(
    ...sum.byCategory.map((r) => {
      const s = document.createElement("span");
      s.textContent = `${r.category}: ${money(r.total)}`;
      return s;
    })
  );

  $("empty").hidden = items.length > 0;
  list.replaceChildren(...items.map(renderItem));
}

function renderItem(e) {
  const li = document.createElement("li");
  li.className = "item";

  const name = document.createElement("div");
  name.className = "name";
  name.textContent = e.title;

  const amt = document.createElement("div");
  amt.className = "amt";
  amt.textContent = money(e.amount);

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = `${e.category} · ${e.spentOn}` + (e.note ? ` · ${e.note}` : "");

  const btns = document.createElement("div");
  btns.className = "btns";
  const edit = document.createElement("button");
  edit.className = "link";
  edit.textContent = "Edit";
  edit.onclick = () => startEdit(e);
  const del = document.createElement("button");
  del.className = "link del";
  del.textContent = "Delete";
  del.onclick = () => removeExpense(e);
  btns.append(edit, del);

  li.append(name, amt, meta, btns);
  return li;
}

function startEdit(e) {
  editingId = e.id;
  $("title").value = e.title;
  $("amount").value = e.amount;
  $("spentOn").value = e.spentOn;
  $("categoryId").value = e.categoryId;
  $("note").value = e.note || "";
  $("form-title").textContent = "Edit expense";
  $("save").textContent = "Save changes";
  $("cancel").hidden = false;
  errorBox.textContent = "";
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  $("title").focus();
}

function resetForm() {
  editingId = null;
  form.reset();
  $("spentOn").value = today();
  $("form-title").textContent = "Add an expense";
  $("save").textContent = "Add expense";
  $("cancel").hidden = true;
}

async function removeExpense(e) {
  if (!confirm(`Delete "${e.title}"?`)) return;
  try {
    await api(`/api/expenses/${e.id}`, { method: "DELETE" });
    if (editingId === e.id) resetForm();
    await refresh();
  } catch (err) {
    alert(err.message);
  }
}

form.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  errorBox.textContent = "";
  const body = {
    title: $("title").value,
    amount: $("amount").value === "" ? null : Number($("amount").value),
    categoryId: Number($("categoryId").value),
    spentOn: $("spentOn").value,
    note: $("note").value,
  };
  try {
    if (editingId) {
      await api(`/api/expenses/${editingId}`, { method: "PUT", body: JSON.stringify(body) });
    } else {
      await api("/api/expenses", { method: "POST", body: JSON.stringify(body) });
    }
    resetForm();
    await refresh();
  } catch (err) {
    errorBox.textContent = err.message; // message comes from the server's validation
  }
});

$("cancel").addEventListener("click", resetForm);
$("filter").addEventListener("change", refresh);

(async function init() {
  $("spentOn").value = today();
  try {
    await loadCategories();
    await refresh();
  } catch (err) {
    errorBox.textContent = "Could not reach the server. Is it running?";
  }
})();
