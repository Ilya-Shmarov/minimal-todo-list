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
const categoryInput = document.querySelector("#categoryInput");
const categoryTrigger = document.querySelector("#categoryTrigger");
const categoryMenu = document.querySelector("#categoryMenu");
const categoryValue = document.querySelector("#categoryValue");
const categoryOptions = document.querySelectorAll(".category-option");
const dateInput = document.querySelector("#dateInput");
const datePresets = document.querySelectorAll(".date-preset");
const calendarTrigger = document.querySelector("#calendarTrigger");
const calendarPanel = document.querySelector("#calendarPanel");
const completedDateFilter = document.querySelector("#completedDateFilter");
const completedDateOptions = document.querySelectorAll(".completed-date-option[data-completed-days]");
const completedCalendarTrigger = document.querySelector("#completedCalendarTrigger");
const completedCalendarPanel = document.querySelector("#completedCalendarPanel");
const completedCalendarLabel = document.querySelector("#completedCalendarLabel");
const taskList = document.querySelector("#taskList");
const taskTemplate = document.querySelector("#taskTemplate");
const emptyState = document.querySelector("#emptyState");
const taskCounter = document.querySelector("#taskCounter");
const filters = document.querySelectorAll(".filter");

let tasks = loadTasks();
let currentFilter = "active";
let completedSelectedDate = nextDate(0);
let fallbackTimer;

const dueCalendar = createCalendar(document.querySelector("#dueCalendar"), nextDate(1), (value) => {
  setSelectedDate(value);
  closeCalendar();
});

const completedCalendar = createCalendar(document.querySelector("#completedCalendar"), completedSelectedDate, (value) => {
  completedSelectedDate = value;
  completedDateOptions.forEach((button) => button.classList.remove("is-selected"));
  completedCalendarTrigger.classList.add("is-selected");
  completedCalendarLabel.textContent = formatDate(value);
  closeCompletedCalendar();
  updateView(render);
});

setToday();
setSelectedDate(nextDate(1));
render();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;

  tasks.unshift({
    id: crypto.randomUUID(),
    title,
    category: categoryInput.value,
    date: dateInput.value,
    completed: false,
  });
  saveAndRender("add");
  form.reset();
  setCategory("finance");
  setSelectedDate(nextDate(1));
  closeCategoryMenu();
  closeCalendar();
  taskInput.focus();
});

categoryTrigger.addEventListener("click", () => {
  const isOpen = !categoryMenu.hidden;
  closeCalendar();
  categoryMenu.hidden = isOpen;
  categoryTrigger.setAttribute("aria-expanded", String(!isOpen));
});

categoryOptions.forEach((option) => {
  option.addEventListener("click", () => {
    setCategory(option.dataset.category);
    closeCategoryMenu();
  });
});

datePresets.forEach((button) => {
  button.addEventListener("click", () => {
    setSelectedDate(nextDate(Number(button.dataset.days)));
    closeCalendar();
  });
});

calendarTrigger.addEventListener("click", () => {
  const isOpen = !calendarPanel.hidden;
  closeCategoryMenu();
  calendarPanel.hidden = isOpen;
  calendarTrigger.setAttribute("aria-expanded", String(!isOpen));
  if (!isOpen) dueCalendar.setSelected(dateInput.value);
});

completedDateOptions.forEach((button) => {
  button.addEventListener("click", () => {
    completedSelectedDate = nextDate(Number(button.dataset.completedDays));
    completedDateOptions.forEach((item) => item.classList.toggle("is-selected", item === button));
    completedCalendarTrigger.classList.remove("is-selected");
    completedCalendarLabel.textContent = "Другая дата";
    closeCompletedCalendar();
    updateView(render);
  });
});

completedCalendarTrigger.addEventListener("click", () => {
  const isOpen = !completedCalendarPanel.hidden;
  completedCalendarPanel.hidden = isOpen;
  completedCalendarTrigger.setAttribute("aria-expanded", String(!isOpen));
  if (!isOpen) completedCalendar.setSelected(completedSelectedDate);
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".category-field")) closeCategoryMenu();
  if (!event.target.closest(".date-field")) closeCalendar();
  if (!event.target.closest(".completed-date-filter")) closeCompletedCalendar();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeCategoryMenu();
    closeCalendar();
    closeCompletedCalendar();
  }
});

filters.forEach((button) => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    filters.forEach((item) => item.classList.toggle("is-active", item === button));
    completedDateFilter.hidden = currentFilter !== "completed";
    if (currentFilter !== "completed") closeCompletedCalendar();
    updateView(render);
  });
});

function render() {
  taskList.replaceChildren();
  const visibleTasks = tasks.filter((task) => {
    if (currentFilter === "completed") {
      return task.completed && (task.completedAt || nextDate(0)) === completedSelectedDate;
    }
    return !task.completed;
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
    toggle.addEventListener("click", async () => {
      toggle.disabled = true;
      const completing = !task.completed;

      if (completing && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const animation = node.animate(
          [
            { transform: "translateX(0)", opacity: 1 },
            { transform: "translateX(18px)", opacity: 1, offset: 0.35 },
            { transform: "translateX(85px)", opacity: 0 },
          ],
          { duration: 320, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" },
        );
        await animation.finished.catch(() => {});
      }

      task.completed = !task.completed;
      if (task.completed) task.completedAt = nextDate(0);
      else delete task.completedAt;
      saveAndRender("toggle");
    });

    node.querySelector(".task-title").textContent = task.title;
    node.querySelector(".category-pill").textContent = categories[task.category] || "Другое";

    const time = node.querySelector(".task-date");
    const displayedDate = task.completed ? (task.completedAt || nextDate(0)) : task.date;
    if (displayedDate) {
      time.dateTime = displayedDate;
      time.textContent = task.completed ? `Выполнено ${formatDate(displayedDate)}` : formatDate(displayedDate);
      if (!task.completed && task.date < nextDate(0)) {
        time.classList.add("is-overdue");
        time.textContent = `Просрочено · ${formatDate(task.date)}`;
      }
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
  emptyState.querySelector("h3").textContent = currentFilter === "completed" ? "Ничего не выполнено" : "Активных задач нет";
  emptyState.querySelector("p").textContent = currentFilter === "completed" ? "За выбранный день завершённых задач не найдено." : "Добавьте новую задачу — или немного отдохните.";
  const openCount = tasks.filter((task) => !task.completed).length;
  taskCounter.textContent = currentFilter === "completed"
    ? `${visibleTasks.length} ${pluralize(visibleTasks.length, "выполнена", "выполнены", "выполнено")}`
    : `${openCount} ${pluralize(openCount, "активная", "активные", "активных")}`;
}

function setCategory(value) {
  categoryInput.value = value;
  categoryValue.textContent = categories[value];
  categoryTrigger.querySelector(".category-dot").dataset.category = value;
  categoryOptions.forEach((option) => {
    const selected = option.dataset.category === value;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-selected", String(selected));
  });
}

function closeCategoryMenu() {
  categoryMenu.hidden = true;
  categoryTrigger.setAttribute("aria-expanded", "false");
}

function setSelectedDate(value) {
  dateInput.value = value;
  dueCalendar?.setSelected(value);
  datePresets.forEach((button) => {
    button.classList.toggle("is-selected", value === nextDate(Number(button.dataset.days)));
  });
}

function closeCalendar() {
  calendarPanel.hidden = true;
  calendarTrigger.setAttribute("aria-expanded", "false");
}

function closeCompletedCalendar() {
  completedCalendarPanel.hidden = true;
  completedCalendarTrigger.setAttribute("aria-expanded", "false");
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
    if (!Array.isArray(saved)) return initialTasks;

    let migrated = false;
    const normalized = saved.map((task) => {
      if (task.completed && !task.completedAt) {
        migrated = true;
        return { ...task, completedAt: nextDate(0) };
      }
      return task;
    });
    if (migrated) localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  } catch {
    return initialTasks;
  }
}

function createCalendar(element, initialValue, onSelect) {
  let selectedValue = initialValue;
  let viewDate = parseISODate(initialValue);

  element.addEventListener("click", (event) => {
    const control = event.target.closest("button");
    if (!control) return;

    if (control.dataset.action === "previous") {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
      renderMonth();
    } else if (control.dataset.action === "next") {
      viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
      renderMonth();
    } else if (control.dataset.date) {
      selectedValue = control.dataset.date;
      viewDate = parseISODate(selectedValue);
      renderMonth();
      onSelect(selectedValue);
    }
  });

  function renderMonth() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthTitle = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(new Date(year, month, 1));
    const dayButtons = [];

    for (let index = 0; index < firstWeekday; index += 1) {
      dayButtons.push('<span class="calendar-day calendar-day--empty" aria-hidden="true"></span>');
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const value = toISODate(new Date(year, month, day));
      const classes = ["calendar-day"];
      if (value === nextDate(0)) classes.push("is-today");
      if (value === selectedValue) classes.push("is-selected");
      dayButtons.push(`<button class="${classes.join(" ")}" type="button" data-date="${value}" aria-label="${formatDate(value)}" aria-pressed="${value === selectedValue}">${day}</button>`);
    }

    element.innerHTML = `
      <div class="calendar-header">
        <button class="calendar-nav" type="button" data-action="previous" aria-label="Предыдущий месяц">‹</button>
        <strong class="calendar-title">${monthTitle}</strong>
        <button class="calendar-nav" type="button" data-action="next" aria-label="Следующий месяц">›</button>
      </div>
      <div class="calendar-weekdays" aria-hidden="true"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div>
      <div class="calendar-grid">${dayButtons.join("")}</div>
    `;
  }

  renderMonth();

  return {
    setSelected(value) {
      if (!value) return;
      selectedValue = value;
      viewDate = parseISODate(value);
      renderMonth();
    },
  };
}

function parseISODate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function setToday() {
  const today = new Date();
  document.querySelector("#todayDay").textContent = today.getDate();
  document.querySelector("#todayMonth").textContent = new Intl.DateTimeFormat("ru-RU", { month: "short" }).format(today).replace(".", "");
}

function nextDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISODate(date);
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
