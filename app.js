const STORAGE_KEY = "minimal-todo.tasks.v1";

const categories = {
  finance: "Финансы",
  personal: "Личное",
  career: "Карьера",
  home: "Дом",
};

const initialTasks = [
  { id: crypto.randomUUID(), title: "Оплатить коммунальные услуги", category: "finance", date: nextDate(2), completed: false },
  { id: crypto.randomUUID(), title: "Записаться на тренировку", category: "personal", date: nextDate(4), completed: false },
  { id: crypto.randomUUID(), title: "Обновить портфолио", category: "career", date: nextDate(6), completed: false },
  { id: crypto.randomUUID(), title: "Купить растения для гостиной", category: "home", date: nextDate(8), completed: true },
];

const form = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const categorySelect = document.querySelector("#categorySelect");
const dateInput = document.querySelector("#dateInput");
const taskList = document.querySelector("#taskList");
const taskTemplate = document.querySelector("#taskTemplate");
const emptyState = document.querySelector("#emptyState");
const taskCounter = document.querySelector("#taskCounter");
const filters = document.querySelectorAll(".filter");

let tasks = loadTasks();
let currentFilter = "all";
let fallbackTimer;

setToday();
dateInput.value = nextDate(1);
render();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;

  tasks.unshift({
    id: crypto.randomUUID(),
    title,
    category: categorySelect.value,
    date: dateInput.value,
    completed: false,
  });
  saveAndRender("add");
  form.reset();
  dateInput.value = nextDate(1);
  taskInput.focus();
});

filters.forEach((button) => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    filters.forEach((item) => item.classList.toggle("is-active", item === button));
    updateView(render);
  });
});

function render() {
  taskList.replaceChildren();
  const visibleTasks = tasks.filter((task) => {
    if (currentFilter === "active") return !task.completed;
    if (currentFilter === "completed") return task.completed;
    return true;
  });

  visibleTasks.forEach((task) => {
    const node = taskTemplate.content.firstElementChild.cloneNode(true);
    node.dataset.category = task.category;
    node.dataset.taskId = task.id;
    node.style.viewTransitionName = `task-${task.id}`;
    node.classList.toggle("is-completed", task.completed);

    const toggle = node.querySelector(".task-toggle");
    toggle.setAttribute("aria-label", task.completed ? "Вернуть задачу в активные" : "Отметить задачу выполненной");
    toggle.setAttribute("aria-pressed", String(task.completed));
    toggle.addEventListener("click", () => {
      task.completed = !task.completed;
      saveAndRender("toggle");
    });

    node.querySelector(".task-title").textContent = task.title;
    node.querySelector(".category-pill").textContent = categories[task.category] || "Другое";

    const time = node.querySelector(".task-date");
    if (task.date) {
      time.dateTime = task.date;
      time.textContent = formatDate(task.date);
    } else {
      time.remove();
    }

    node.querySelector(".delete-button").addEventListener("click", () => {
      tasks = tasks.filter((item) => item.id !== task.id);
      saveAndRender("delete");
    });
    taskList.append(node);
  });

  emptyState.hidden = visibleTasks.length !== 0;
  const openCount = tasks.filter((task) => !task.completed).length;
  taskCounter.textContent = `${openCount} ${pluralize(openCount, "активная", "активные", "активных")}`;
}

function saveAndRender(action) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  updateView(render, action);
}

function updateView(callback, action = "filter") {
  document.documentElement.dataset.transition = action;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    callback();
    delete document.documentElement.dataset.transition;
    return;
  }

  if (!document.startViewTransition) {
    const previousHeight = taskList.getBoundingClientRect().height;
    callback();
    const nextHeight = taskList.getBoundingClientRect().height;

    clearTimeout(fallbackTimer);
    taskList.classList.remove("is-transitioning");
    taskList.style.height = `${previousHeight}px`;
    void taskList.offsetHeight;
    taskList.classList.add("is-transitioning");

    requestAnimationFrame(() => {
      taskList.style.height = `${nextHeight}px`;
    });

    fallbackTimer = setTimeout(() => {
      taskList.classList.remove("is-transitioning");
      taskList.style.height = "";
      delete document.documentElement.dataset.transition;
    }, 420);
    return;
  }

  const transition = document.startViewTransition(callback);
  transition.finished.finally(() => {
    delete document.documentElement.dataset.transition;
  });
}

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : initialTasks;
  } catch {
    return initialTasks;
  }
}

function setToday() {
  const today = new Date();
  document.querySelector("#todayDay").textContent = today.getDate();
  document.querySelector("#todayMonth").textContent = new Intl.DateTimeFormat("ru-RU", { month: "short" }).format(today).replace(".", "");
}

function nextDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(new Date(`${value}T12:00:00`));
}

function pluralize(number, one, few, many) {
  const mod10 = number % 10;
  const mod100 = number % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
