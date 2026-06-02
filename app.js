const STORAGE_KEY = "quel-fit-web-v2";
const DAYS = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"];
const MEAL_COLUMNS = [
  { key: "cafeDaManha", label: "Cafe da manha", time: "09h" },
  { key: "almoco", label: "Almoco", time: "12h" },
  { key: "cafeDaTarde", label: "Cafe da tarde", time: "15h" },
  { key: "janta", label: "Janta", time: "18h" },
];

const state = {
  dietTable: {},
  dietHistory: [],
  measurements: [],
  goals: {
    daily: "",
    weekly: "",
    monthly: "",
  },
  ridesHistory: [],
};

const elements = {
  dietTableBody: document.getElementById("diet-table-body"),
  dietSaveTable: document.getElementById("diet-save-table"),
  measureWeight: document.getElementById("measure-weight"),
  measureAbdomen: document.getElementById("measure-abdomen"),
  measureWaist: document.getElementById("measure-waist"),
  measureSave: document.getElementById("measure-save"),
  measureLatest: document.getElementById("measure-latest"),
  goalDaily: document.getElementById("goal-daily"),
  goalWeekly: document.getElementById("goal-weekly"),
  goalMonthly: document.getElementById("goal-monthly"),
  goalSave: document.getElementById("goal-save"),
  goalPreview: document.getElementById("goal-preview"),
  goal30DayStatus: document.getElementById("goal-30day-status"),
  todayRideKm: document.getElementById("today-ride-km"),
  todayRideSave: document.getElementById("today-ride-save"),
  todayRidePreview: document.getElementById("today-ride-preview"),
  weeklyReportList: document.getElementById("weekly-report-list"),
};

function createEmptyDietTable() {
  const table = {};
  for (const day of DAYS) {
    table[day] = {};
    for (const meal of MEAL_COLUMNS) {
      table[day][meal.key] = "";
    }
  }
  return table;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state.dietTable = parsed.dietTable || createEmptyDietTable();
    state.dietHistory = parsed.dietHistory || [];
    state.measurements = parsed.measurements || [];
    state.goals = parsed.goals || state.goals;
    state.ridesHistory = parsed.ridesHistory || [];
    if (!state.ridesHistory.length && parsed.todayRide?.km) {
      const normalizedDate = parsed.todayRide.date ? parsed.todayRide.date.slice(0, 10) : new Date().toISOString().slice(0, 10);
      state.ridesHistory = [{ date: normalizedDate, km: parsed.todayRide.km }];
    }
  } catch {
    alert("Nao foi possivel carregar dados locais do navegador.");
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getWeekStart(dateInput) {
  const date = new Date(dateInput);
  const day = date.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function toDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function formatDatePtBr(date) {
  return new Date(date).toLocaleDateString("pt-BR");
}

function renderDietTable() {
  elements.dietTableBody.innerHTML = "";
  for (const day of DAYS) {
    const row = document.createElement("tr");

    const dayCell = document.createElement("td");
    dayCell.textContent = day;
    dayCell.className = "diet-day";
    row.appendChild(dayCell);

    for (const meal of MEAL_COLUMNS) {
      const value = state.dietTable[day]?.[meal.key] || "";
      const cell = document.createElement("td");
      const textarea = document.createElement("textarea");
      textarea.className = "diet-cell";
      textarea.dataset.day = day;
      textarea.dataset.period = meal.key;
      textarea.value = value;
      cell.appendChild(textarea);
      row.appendChild(cell);
    }

    elements.dietTableBody.appendChild(row);
  }
}

function renderLatestMeasure() {
  const latest = state.measurements[0];
  if (!latest) {
    elements.measureLatest.textContent = "Nenhuma medida registrada ainda.";
    return;
  }
  elements.measureLatest.textContent =
    `Ultimo registro - Peso: ${latest.weight} kg | Abdominal: ${latest.abdomen} cm | Cintura: ${latest.waist} cm`;
}

function renderGoals() {
  elements.goalDaily.value = state.goals.daily || "";
  elements.goalWeekly.value = state.goals.weekly || "";
  elements.goalMonthly.value = state.goals.monthly || "";
  elements.goalPreview.textContent =
    `Diaria: ${state.goals.daily || "-"} km | Semanal: ${state.goals.weekly || "-"} km | Mensal: ${state.goals.monthly || "-"} km`;
}

function getLast30DaysStats() {
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - 29);
  start.setHours(0, 0, 0, 0);

  const validEntries = state.ridesHistory.filter((entry) => {
    const date = new Date(`${entry.date}T00:00:00`);
    return !Number.isNaN(date.getTime()) && date >= start && date <= now;
  });

  const totalKm = validEntries.reduce((sum, entry) => sum + Number.parseFloat(entry.km || "0"), 0);
  return {
    totalKm,
    daysLogged: validEntries.length,
  };
}

function render30DayGoalStatus() {
  const monthlyGoal = Number.parseFloat(state.goals.monthly || "0");
  const stats = getLast30DaysStats();
  const totalRounded = stats.totalKm.toFixed(1);

  if (monthlyGoal <= 0) {
    elements.goal30DayStatus.textContent = `Ultimos 30 dias: ${totalRounded} km registrados (${stats.daysLogged} dia(s)). Defina a meta mensal para comparar.`;
    return;
  }

  const reached = stats.totalKm >= monthlyGoal;
  const diff = Math.abs(monthlyGoal - stats.totalKm).toFixed(1);
  elements.goal30DayStatus.textContent = reached
    ? `Ultimos 30 dias: ${totalRounded} km (${stats.daysLogged} dia(s)). Meta mensal atingida! Sobrou ${diff} km.`
    : `Ultimos 30 dias: ${totalRounded} km (${stats.daysLogged} dia(s)). Faltam ${diff} km para atingir a meta mensal.`;
}

function renderTodayRide() {
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayEntry = state.ridesHistory.find((entry) => entry.date === todayKey);
  elements.todayRideKm.value = todayEntry?.km || "";

  if (!todayEntry?.km) {
    elements.todayRidePreview.textContent = "Nenhuma pedalada registrada hoje.";
    return;
  }
  elements.todayRidePreview.textContent = `${todayEntry.km} km registrados hoje.`;
}

function countFilledDietCells(tableData) {
  let filled = 0;
  for (const day of DAYS) {
    for (const meal of MEAL_COLUMNS) {
      if ((tableData[day]?.[meal.key] || "").trim()) {
        filled += 1;
      }
    }
  }
  return filled;
}

function upsertDietWeeklySnapshot(tableData) {
  const now = new Date();
  const weekStart = getWeekStart(now);
  const weekKey = toDateKey(weekStart);
  const filledCells = countFilledDietCells(tableData);
  const existingIndex = state.dietHistory.findIndex((entry) => entry.weekKey === weekKey);

  if (existingIndex >= 0) {
    state.dietHistory[existingIndex] = { weekKey, filledCells, savedAt: now.toISOString() };
  } else {
    state.dietHistory.unshift({ weekKey, filledCells, savedAt: now.toISOString() });
  }
  state.dietHistory = state.dietHistory.slice(0, 24);
}

function getOrCreateWeekBucket(buckets, weekKey) {
  if (!buckets[weekKey]) {
    const start = new Date(`${weekKey}T00:00:00`);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    buckets[weekKey] = {
      weekKey,
      start,
      end,
      rideKm: 0,
      rideDays: 0,
      latestMeasure: null,
      dietFilledCells: null,
    };
  }
  return buckets[weekKey];
}

function renderWeeklyReport() {
  const buckets = {};
  const weeklyGoal = Number.parseFloat(state.goals.weekly || "0");

  for (const ride of state.ridesHistory) {
    const weekStart = getWeekStart(`${ride.date}T00:00:00`);
    const weekKey = toDateKey(weekStart);
    const bucket = getOrCreateWeekBucket(buckets, weekKey);
    bucket.rideKm += Number.parseFloat(ride.km || "0");
    bucket.rideDays += 1;
  }

  for (const measure of state.measurements) {
    const weekStart = getWeekStart(measure.createdAt);
    const weekKey = toDateKey(weekStart);
    const bucket = getOrCreateWeekBucket(buckets, weekKey);
    if (!bucket.latestMeasure || new Date(measure.createdAt) > new Date(bucket.latestMeasure.createdAt)) {
      bucket.latestMeasure = measure;
    }
  }

  for (const snapshot of state.dietHistory) {
    const bucket = getOrCreateWeekBucket(buckets, snapshot.weekKey);
    bucket.dietFilledCells = snapshot.filledCells;
  }

  const weeks = Object.values(buckets).sort((a, b) => (a.weekKey < b.weekKey ? 1 : -1)).slice(0, 10);
  elements.weeklyReportList.innerHTML = "";

  if (!weeks.length) {
    elements.weeklyReportList.innerHTML = '<p class="muted">Sem dados suficientes para montar relatorio semanal.</p>';
    return;
  }

  for (const week of weeks) {
    const item = document.createElement("article");
    item.className = "weekly-report-item";

    const rideTotal = week.rideKm.toFixed(1);
    const weekGoalStatus =
      weeklyGoal > 0
        ? week.rideKm >= weeklyGoal
          ? `Meta semanal atingida (+${(week.rideKm - weeklyGoal).toFixed(1)} km)`
          : `Faltaram ${(weeklyGoal - week.rideKm).toFixed(1)} km para a meta semanal`
        : "Meta semanal nao definida";

    const measureText = week.latestMeasure
      ? `Peso ${week.latestMeasure.weight} kg | Abd ${week.latestMeasure.abdomen} cm | Cintura ${week.latestMeasure.waist} cm`
      : "Sem medidas registradas";

    const dietText =
      week.dietFilledCells === null ? "Sem dieta salva na semana" : `${week.dietFilledCells}/${DAYS.length * MEAL_COLUMNS.length} campos preenchidos`;

    item.innerHTML = `
      <h3>Semana ${formatDatePtBr(week.start)} - ${formatDatePtBr(week.end)}</h3>
      <p><strong>Pedalada:</strong> ${rideTotal} km em ${week.rideDays} dia(s) | ${weekGoalStatus}</p>
      <p><strong>Medidas:</strong> ${measureText}</p>
      <p><strong>Dieta:</strong> ${dietText}</p>
    `;
    elements.weeklyReportList.appendChild(item);
  }
}

function setupEvents() {
  elements.dietSaveTable.addEventListener("click", () => {
    const allCells = document.querySelectorAll(".diet-cell");
    const nextTable = createEmptyDietTable();

    for (const cell of allCells) {
      const day = cell.dataset.day;
      const period = cell.dataset.period;
      if (!day || !period) continue;
      nextTable[day][period] = cell.value.trim();
    }

    state.dietTable = nextTable;
    upsertDietWeeklySnapshot(nextTable);
    saveState();
    renderWeeklyReport();
    alert("Tabela da dieta salva.");
  });

  elements.measureSave.addEventListener("click", () => {
    const weight = elements.measureWeight.value.trim();
    const abdomen = elements.measureAbdomen.value.trim();
    const waist = elements.measureWaist.value.trim();

    if (!weight || !abdomen || !waist) {
      alert("Preencha peso, abdominal e cintura.");
      return;
    }
    state.measurements.unshift({
      id: Date.now().toString(),
      weight,
      abdomen,
      waist,
      createdAt: new Date().toISOString(),
    });
    elements.measureWeight.value = "";
    elements.measureAbdomen.value = "";
    elements.measureWaist.value = "";
    saveState();
    renderLatestMeasure();
    renderWeeklyReport();
  });

  elements.goalSave.addEventListener("click", () => {
    state.goals.daily = elements.goalDaily.value.trim();
    state.goals.weekly = elements.goalWeekly.value.trim();
    state.goals.monthly = elements.goalMonthly.value.trim();
    saveState();
    renderGoals();
    render30DayGoalStatus();
    renderWeeklyReport();
    alert("Metas salvas.");
  });

  elements.todayRideSave.addEventListener("click", () => {
    const km = elements.todayRideKm.value.trim();
    if (!km) {
      alert("Informe os km pedalados hoje.");
      return;
    }
    const todayKey = new Date().toISOString().slice(0, 10);
    const existingIndex = state.ridesHistory.findIndex((entry) => entry.date === todayKey);
    if (existingIndex >= 0) {
      state.ridesHistory[existingIndex].km = km;
    } else {
      state.ridesHistory.unshift({ date: todayKey, km });
    }
    state.ridesHistory = state.ridesHistory.slice(0, 120);
    saveState();
    renderTodayRide();
    render30DayGoalStatus();
    renderWeeklyReport();
    alert("Pedalada de hoje salva.");
  });
}

function bootstrap() {
  state.dietTable = createEmptyDietTable();
  loadState();
  renderDietTable();
  renderLatestMeasure();
  renderGoals();
  renderTodayRide();
  render30DayGoalStatus();
  renderWeeklyReport();
  setupEvents();
}

bootstrap();
