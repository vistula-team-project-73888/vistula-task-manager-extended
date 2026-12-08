let SUPABASE_URL = "";
let SUPABASE_KEY = "";
let allCategories = [];

function getHeaders(preferReturn = false) {
  const headers = {
    "apikey": SUPABASE_KEY,
    "Authorization": `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json"
  };
  if (preferReturn) {
    headers["Prefer"] = "return=representation";
  }
  return headers;
}

async function init() {
  try {
    const res = await fetch("config.json");
    const config = await res.json();
    SUPABASE_URL = `${config.supabaseUrl}/rest/v1`;
    SUPABASE_KEY = config.supabaseAnonKey;

    await loadCategories();
    await loadTasks();
  } catch (err) {
    console.error("Initialization error:", err);
    alert("Failed to load configuration or connect to Supabase.");
  }
}

async function loadCategories() {
  const res = await fetch(`${SUPABASE_URL}/categories?select=*&order=id.asc`, {
    headers: getHeaders()
  });
  allCategories = await res.json();

  const categoryList = document.getElementById("categoryList");
  const taskCategorySelect = document.getElementById("taskCategory");
  const filterCategorySelect = document.getElementById("filterCategory");

  categoryList.innerHTML = "";
  taskCategorySelect.innerHTML = `<option value="">-- Select Category --</option>`;
  filterCategorySelect.innerHTML = `<option value="all">All Categories</option>`;

  allCategories.forEach(cat => {
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.textContent = cat.name;
    categoryList.appendChild(pill);

    const opt1 = document.createElement("option");
    opt1.value = cat.id;
    opt1.textContent = cat.name;
    taskCategorySelect.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = cat.id;
    opt2.textContent = cat.name;
    filterCategorySelect.appendChild(opt2);
  });
}

document.getElementById("categoryForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("categoryName");
  const name = input.value.trim();
  if (!name) return;

  await fetch(`${SUPABASE_URL}/categories`, {
    method: "POST",
    headers: getHeaders(true),
    body: JSON.stringify({ name })
  });

  input.value = "";
  await loadCategories();
  await loadTasks();
});

async function loadTasks() {
  const categoryFilter = document.getElementById("filterCategory").value;
  const statusFilter = document.getElementById("filterStatus").value;

  let endpoint = `${SUPABASE_URL}/tasks?select=*,categories(name)&order=id.asc`;

  if (categoryFilter !== "all") {
    endpoint += `&category_id=eq.${categoryFilter}`;
  }
  if (statusFilter !== "all") {
    endpoint += `&completed=eq.${statusFilter}`;
  }

  const res = await fetch(endpoint, { headers: getHeaders() });
  const tasks = await res.json();

  renderTasks(tasks);
}

function renderTasks(tasks) {
  const taskList = document.getElementById("taskList");
  taskList.innerHTML = "";

  if (!Array.isArray(tasks) || tasks.length === 0) {
    const emptyLi = document.createElement("li");
    emptyLi.className = "task-item";
    emptyLi.textContent = "No tasks found for the selected filters.";
    taskList.appendChild(emptyLi);
    return;
  }

  tasks.forEach(task => {
    const li = document.createElement("li");
    li.className = `task-item ${task.completed ? "completed" : ""}`;

    const infoDiv = document.createElement("div");
    infoDiv.className = "task-info";

    const headerDiv = document.createElement("div");
    headerDiv.className = "task-header";

    const titleSpan = document.createElement("span");
    titleSpan.className = "task-title";
    titleSpan.textContent = task.title;

    const badgeSpan = document.createElement("span");
    badgeSpan.className = "badge";
    badgeSpan.textContent = task.categories ? task.categories.name : "Uncategorized";

    headerDiv.appendChild(titleSpan);
    headerDiv.appendChild(badgeSpan);
    infoDiv.appendChild(headerDiv);

    if (task.description) {
      const descP = document.createElement("p");
      descP.className = "task-desc";
      descP.textContent = task.description;
      infoDiv.appendChild(descP);
    }

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "task-actions";

    const catSelect = document.createElement("select");
    catSelect.setAttribute("aria-label", "Change category");
    allCategories.forEach(cat => {
      const opt = document.createElement("option");
      opt.value = cat.id;
      opt.textContent = cat.name;
      if (cat.id === task.category_id) opt.selected = true;
      catSelect.appendChild(opt);
    });
    catSelect.addEventListener("change", () => changeTaskCategory(task.id, catSelect.value));

    const toggleBtn = document.createElement("button");
    toggleBtn.className = "btn-toggle";
    toggleBtn.textContent = task.completed ? "Undo" : "Complete";
    toggleBtn.addEventListener("click", () => toggleTask(task.id, !task.completed));

    const editBtn = document.createElement("button");
    editBtn.className = "btn-edit";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => editTask(task.id, task.title, task.description || ""));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "btn-delete";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    actionsDiv.appendChild(catSelect);
    actionsDiv.appendChild(toggleBtn);
    actionsDiv.appendChild(editBtn);
    actionsDiv.appendChild(deleteBtn);

    li.appendChild(infoDiv);
    li.appendChild(actionsDiv);
    taskList.appendChild(li);
  });
}

document.getElementById("taskForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("taskTitle").value.trim();
  const description = document.getElementById("taskDescription").value.trim();
  const category_id = parseInt(document.getElementById("taskCategory").value, 10);

  if (!title || isNaN(category_id)) return;

  await fetch(`${SUPABASE_URL}/tasks`, {
    method: "POST",
    headers: getHeaders(true),
    body: JSON.stringify({
      title,
      description: description || null,
      completed: false,
      category_id
    })
  });

  document.getElementById("taskForm").reset();
  await loadTasks();
});

async function changeTaskCategory(id, newCategoryId) {
  await fetch(`${SUPABASE_URL}/tasks?id=eq.${id}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify({ category_id: parseInt(newCategoryId, 10) })
  });
  await loadTasks();
}

async function toggleTask(id, completed) {
  await fetch(`${SUPABASE_URL}/tasks?id=eq.${id}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify({ completed })
  });
  await loadTasks();
}

async function editTask(id, currentTitle, currentDesc) {
  const newTitle = prompt("Edit task title:", currentTitle);
  if (newTitle === null || newTitle.trim() === "") return;

  const newDesc = prompt("Edit task description (optional):", currentDesc);
  if (newDesc === null) return;

  await fetch(`${SUPABASE_URL}/tasks?id=eq.${id}`, {
    method: "PATCH",
    headers: getHeaders(),
    body: JSON.stringify({
      title: newTitle.trim(),
      description: newDesc.trim() || null
    })
  });
  await loadTasks();
}

async function deleteTask(id) {
  if (!confirm("Delete this task?")) return;
  await fetch(`${SUPABASE_URL}/tasks?id=eq.${id}`, {
    method: "DELETE",
    headers: getHeaders()
  });
  await loadTasks();
}

document.getElementById("filterCategory").addEventListener("change", loadTasks);
document.getElementById("filterStatus").addEventListener("change", loadTasks);

init();
