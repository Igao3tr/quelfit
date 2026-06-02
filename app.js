const STORAGE_KEY = "quel-fit-web-v2";
const DAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const MEAL_COLUMNS = [
  { key: "cafeDaManha", label: "Café da manhã", time: "09h" },
  { key: "almoco", label: "Almoço", time: "12h" },
  { key: "cafeDaTarde", label: "Café da tarde", time: "15h" },
  { key: "janta", label: "Janta", time: "18h" },
];

const state = {
  dietTable: {},
  dietHistory: [],
  dietFollowByDate: {},
  dietaId: null,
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
  monthlyReportList: document.getElementById("monthly-report-list"),
  weeklyExportPdf: document.getElementById("weekly-export-pdf"),
  monthlyExportPdf: document.getElementById("monthly-export-pdf"),
};
let latestWeeklyReportRows = [];
let latestMonthlyReportRows = [];

function createEmptyDietTable() {
  const table = {};
  for (const day of DAYS) {
    table[day] = {};
    for (const meal of MEAL_COLUMNS) {
      table[day][meal.key] = "";
    }
    table[day].followed = false;
  }
  return table;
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

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getTodayDayLabel() {
  const jsDay = new Date().getDay();
  const index = jsDay === 0 ? 6 : jsDay - 1;
  return DAYS[index];
}

function getDateKeyForWeekday(dayLabel, referenceDate = new Date()) {
  const weekStart = getWeekStart(referenceDate);
  const dayIndex = DAYS.indexOf(dayLabel);
  const target = new Date(weekStart);
  target.setDate(weekStart.getDate() + (dayIndex >= 0 ? dayIndex : 0));
  return toDateKey(target);
}

function getMonthKey(dateInput) {
  const date = new Date(dateInput);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

function renderDietTable() {
  elements.dietTableBody.innerHTML = "";
  for (const day of DAYS) {
    const row = document.createElement("tr");
    row.className = "diet-row";

    const dayCell = document.createElement("td");
    dayCell.textContent = day;
    dayCell.className = "diet-day";
    dayCell.dataset.label = "Dia";
    row.appendChild(dayCell);

    for (const meal of MEAL_COLUMNS) {
      const value = state.dietTable[day]?.[meal.key] || "";
      const cell = document.createElement("td");
      cell.dataset.label = `${meal.label} (${meal.time})`;
      const textarea = document.createElement("textarea");
      textarea.className = "diet-cell";
      textarea.dataset.day = day;
      textarea.dataset.period = meal.key;
      textarea.value = value;
      cell.appendChild(textarea);
      row.appendChild(cell);
    }

    const followCell = document.createElement("td");
    followCell.className = "diet-follow-cell";
    followCell.dataset.label = "Dia seguido?";
    const followCheckbox = document.createElement("input");
    followCheckbox.type = "checkbox";
    followCheckbox.className = "diet-follow-checkbox";
    followCheckbox.dataset.day = day;
    followCheckbox.dataset.role = "followed";
    const dayDateKey = getDateKeyForWeekday(day);
    const storedValue = state.dietFollowByDate[dayDateKey];
    followCheckbox.checked = typeof storedValue === "boolean"
      ? storedValue
      : Boolean(state.dietTable[day]?.followed);
    followCell.appendChild(followCheckbox);
    row.appendChild(followCell);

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
    `Último registro - Peso: ${latest.weight} kg | Abdominal: ${latest.abdomen} cm | Cintura: ${latest.waist} cm`;
}

function renderGoals() {
  elements.goalDaily.value = state.goals.daily || "";
  elements.goalWeekly.value = state.goals.weekly || "";
  elements.goalMonthly.value = state.goals.monthly || "";
  elements.goalPreview.textContent =
    `Diária: ${state.goals.daily || "-"} km | Semanal: ${state.goals.weekly || "-"} km | Mensal: ${state.goals.monthly || "-"} km`;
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

  const totalKm = validEntries.reduce((sum, entry) => sum + (parseDecimal(entry.km) || 0), 0);
  return {
    totalKm,
    daysLogged: validEntries.length,
  };
}

function render30DayGoalStatus() {
  const monthlyGoal = parseDecimal(state.goals.monthly) || 0;
  const stats = getLast30DaysStats();
  const totalRounded = stats.totalKm.toFixed(1);

  if (monthlyGoal <= 0) {
    elements.goal30DayStatus.textContent = `Últimos 30 dias: ${totalRounded} km registrados (${stats.daysLogged} dia(s)). Defina a meta mensal para comparar.`;
    return;
  }

  const reached = stats.totalKm >= monthlyGoal;
  const diff = Math.abs(monthlyGoal - stats.totalKm).toFixed(1);
  elements.goal30DayStatus.textContent = reached
    ? `Últimos 30 dias: ${totalRounded} km (${stats.daysLogged} dia(s)). Meta mensal atingida! Sobrou ${diff} km.`
    : `Últimos 30 dias: ${totalRounded} km (${stats.daysLogged} dia(s)). Faltam ${diff} km para atingir a meta mensal.`;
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

function upsertDietWeeklySnapshot(tableData) {
  const now = new Date();
  const weekStart = getWeekStart(now);
  const weekKey = toDateKey(weekStart);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const followedDays = Object.entries(state.dietFollowByDate).reduce((sum, [dateKey, value]) => {
    if (!value) return sum;
    const date = new Date(`${dateKey}T00:00:00`);
    if (Number.isNaN(date.getTime())) return sum;
    return date >= weekStart && date <= weekEnd ? sum + 1 : sum;
  }, 0);
  const existingIndex = state.dietHistory.findIndex((entry) => entry.weekKey === weekKey);

  if (existingIndex >= 0) {
    state.dietHistory[existingIndex] = { weekKey, followedDays, savedAt: now.toISOString() };
  } else {
    state.dietHistory.unshift({ weekKey, followedDays, savedAt: now.toISOString() });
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
      dietFollowedDays: null,
    };
  }
  return buckets[weekKey];
}

function renderWeeklyReport() {
  const buckets = {};
  const weeklyGoal = parseDecimal(state.goals.weekly) || 0;

  for (const ride of state.ridesHistory) {
    const weekStart = getWeekStart(`${ride.date}T00:00:00`);
    const weekKey = toDateKey(weekStart);
    const bucket = getOrCreateWeekBucket(buckets, weekKey);
    bucket.rideKm += parseDecimal(ride.km) || 0;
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
    bucket.dietFollowedDays = snapshot.followedDays ?? 0;
  }

  const weeks = Object.values(buckets).sort((a, b) => (a.weekKey < b.weekKey ? 1 : -1)).slice(0, 10);
  latestWeeklyReportRows = [];
  elements.weeklyReportList.innerHTML = "";

  if (!weeks.length) {
    elements.weeklyReportList.innerHTML = '<p class="muted">Sem dados suficientes para montar relatório semanal.</p>';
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
        : "Meta semanal não definida";

    const measureText = week.latestMeasure
      ? `Peso ${week.latestMeasure.weight} kg | Abdômen ${week.latestMeasure.abdomen} cm | Cintura ${week.latestMeasure.waist} cm`
      : "Sem medidas registradas";

    const dietText =
      week.dietFollowedDays === null ? "Sem dieta salva na semana" : `${week.dietFollowedDays}/7 dias seguidos`;

    latestWeeklyReportRows.push({
      title: `Semana ${formatDatePtBr(week.start)} - ${formatDatePtBr(week.end)}`,
      rideText: `${rideTotal} km em ${week.rideDays} dia(s)`,
      weekGoalStatus,
      measureText,
      dietText,
      rideDays: week.rideDays,
    });

    item.innerHTML = `
      <h3>Semana ${formatDatePtBr(week.start)} - ${formatDatePtBr(week.end)}</h3>
      <p><strong>Pedalada:</strong> ${rideTotal} km em ${week.rideDays} dia(s) | ${weekGoalStatus}</p>
      <p><strong>Medidas:</strong> ${measureText}</p>
      <p><strong>Dieta:</strong> ${dietText}</p>
    `;
    elements.weeklyReportList.appendChild(item);
  }
}

function getOrCreateMonthBucket(buckets, monthKey) {
  if (!buckets[monthKey]) {
    buckets[monthKey] = {
      monthKey,
      rideKm: 0,
      rideDays: 0,
      firstWeightEntry: null,
      lastWeightEntry: null,
      latestAbdomen: null,
      latestWaist: null,
      dietFollowedSnapshots: [],
      dietFollowedDaysInMonth: 0,
    };
  }
  return buckets[monthKey];
}

function renderMonthlyReport() {
  const buckets = {};
  const monthlyGoal = parseDecimal(state.goals.monthly) || 0;

  for (const ride of state.ridesHistory) {
    const monthKey = getMonthKey(`${ride.date}T00:00:00`);
    const bucket = getOrCreateMonthBucket(buckets, monthKey);
    bucket.rideKm += parseDecimal(ride.km) || 0;
    bucket.rideDays += 1;
  }

  for (const measure of state.measurements) {
    const monthKey = getMonthKey(measure.createdAt);
    const bucket = getOrCreateMonthBucket(buckets, monthKey);
    const measureDate = new Date(measure.createdAt);
    const weightValue = parseDecimal(measure.weight) || 0;

    if (!bucket.firstWeightEntry || measureDate < new Date(bucket.firstWeightEntry.createdAt)) {
      bucket.firstWeightEntry = { createdAt: measure.createdAt, weight: weightValue };
    }
    if (!bucket.lastWeightEntry || measureDate > new Date(bucket.lastWeightEntry.createdAt)) {
      bucket.lastWeightEntry = { createdAt: measure.createdAt, weight: weightValue };
      bucket.latestAbdomen = measure.abdomen;
      bucket.latestWaist = measure.waist;
    }
  }

  for (const snapshot of state.dietHistory) {
    const monthKey = getMonthKey(`${snapshot.weekKey}T00:00:00`);
    const bucket = getOrCreateMonthBucket(buckets, monthKey);
    bucket.dietFollowedSnapshots.push(snapshot.followedDays ?? 0);
  }

  for (const [dateKey, value] of Object.entries(state.dietFollowByDate)) {
    if (!value) continue;
    const monthKey = getMonthKey(`${dateKey}T00:00:00`);
    const bucket = getOrCreateMonthBucket(buckets, monthKey);
    bucket.dietFollowedDaysInMonth += 1;
  }

  const months = Object.values(buckets).sort((a, b) => (a.monthKey < b.monthKey ? 1 : -1)).slice(0, 12);
  latestMonthlyReportRows = [];
  elements.monthlyReportList.innerHTML = "";

  if (!months.length) {
    elements.monthlyReportList.innerHTML = '<p class="muted">Sem dados suficientes para montar relatório mensal.</p>';
    return;
  }

  for (const month of months) {
    const item = document.createElement("article");
    item.className = "weekly-report-item";

    const totalKm = month.rideKm.toFixed(1);
    const monthlyGoalStatus =
      monthlyGoal > 0
        ? month.rideKm >= monthlyGoal
          ? `Meta mensal atingida (+${(month.rideKm - monthlyGoal).toFixed(1)} km)`
          : `Faltaram ${(monthlyGoal - month.rideKm).toFixed(1)} km para a meta mensal`
        : "Meta mensal não definida";

    let weightLossText = "Sem dados de peso suficientes no mês";
    if (month.firstWeightEntry && month.lastWeightEntry) {
      const delta = month.firstWeightEntry.weight - month.lastWeightEntry.weight;
      if (delta > 0) {
        weightLossText = `Perda total: ${delta.toFixed(1)} kg`;
      } else if (delta < 0) {
        weightLossText = `Houve ganho: ${Math.abs(delta).toFixed(1)} kg`;
      } else {
        weightLossText = "Peso se manteve estável no mês";
      }
    }

    const bodyText =
      month.latestAbdomen && month.latestWaist
        ? `Ultimas medidas: Abd ${month.latestAbdomen} cm | Cintura ${month.latestWaist} cm`
        : "Sem medidas de abdômen/cintura no mês";

    const dietText = month.dietFollowedDaysInMonth > 0
      ? `${month.dietFollowedDaysInMonth} dia(s) seguidos marcados no mês`
      : "Sem dia seguido marcado no mês";

    latestMonthlyReportRows.push({
      title: formatMonthLabel(month.monthKey),
      rideText: `${totalKm} km em ${month.rideDays} dia(s)`,
      monthlyGoalStatus,
      weightLossText,
      bodyText,
      dietText,
      rideDays: month.rideDays,
      dietFollowDays: month.dietFollowedDaysInMonth,
    });

    item.innerHTML = `
      <h3>${formatMonthLabel(month.monthKey)}</h3>
      <p><strong>Pedalada:</strong> ${totalKm} km em ${month.rideDays} dia(s) | ${monthlyGoalStatus}</p>
      <p><strong>Peso:</strong> ${weightLossText}</p>
      <p><strong>Corpo:</strong> ${bodyText}</p>
      <p><strong>Dieta:</strong> ${dietText}</p>
    `;
    elements.monthlyReportList.appendChild(item);
  }
}

function generatePdfReport({ title, fileName, summaryLines, sectionRows }) {
  if (!window.jspdf?.jsPDF) {
    alert("Não foi possível exportar PDF agora. Recarregue a página e tente novamente.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 14;
  const margin = 12;
  const maxWidth = 186;

  const writeWrapped = (text, size = 11, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, maxWidth);
    for (const line of lines) {
      if (y > 285) {
        doc.addPage();
        y = 14;
      }
      doc.text(line, margin, y);
      y += 5;
    }
  };

  writeWrapped(`Quel Fit - ${title}`, 14, true);
  y += 1;
  writeWrapped(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 10, false);
  y += 2;

  for (const line of summaryLines) {
    writeWrapped(line, 11, false);
  }

  y += 2;
  for (const row of sectionRows) {
    writeWrapped(row.title, 12, true);
    for (const line of row.lines) {
      writeWrapped(`- ${line}`, 10, false);
    }
    y += 2;
  }

  doc.save(fileName);
}

function exportWeeklyPdf() {
  if (!latestWeeklyReportRows.length) {
    alert("Sem dados semanais para exportar.");
    return;
  }

  const totalRideDays = latestWeeklyReportRows.reduce((sum, row) => sum + row.rideDays, 0);
  const totalPeriodDays = latestWeeklyReportRows.length * 7;

  generatePdfReport({
    title: "Relatório Semanal",
    fileName: `quel-fit-relatorio-semanal-${getTodayKey()}.pdf`,
    summaryLines: [
      `Semanas exportadas: ${latestWeeklyReportRows.length}`,
      `Dias do período exportado: ${totalPeriodDays}`,
      `Dias com registro de pedalada exportados: ${totalRideDays}`,
    ],
    sectionRows: latestWeeklyReportRows.map((row) => ({
      title: row.title,
      lines: [
        `Pedalada: ${row.rideText} | ${row.weekGoalStatus}`,
        `Medidas: ${row.measureText}`,
        `Dieta: ${row.dietText}`,
      ],
    })),
  });
}

function exportMonthlyPdf() {
  if (!latestMonthlyReportRows.length) {
    alert("Sem dados mensais para exportar.");
    return;
  }

  const totalRideDays = latestMonthlyReportRows.reduce((sum, row) => sum + row.rideDays, 0);
  const totalDietFollowDays = latestMonthlyReportRows.reduce((sum, row) => sum + row.dietFollowDays, 0);

  generatePdfReport({
    title: "Relatório Mensal",
    fileName: `quel-fit-relatorio-mensal-${getTodayKey()}.pdf`,
    summaryLines: [
      `Meses exportados: ${latestMonthlyReportRows.length}`,
      `Dias com registro de pedalada exportados: ${totalRideDays}`,
      `Dias seguidos marcados exportados: ${totalDietFollowDays}`,
    ],
    sectionRows: latestMonthlyReportRows.map((row) => ({
      title: row.title,
      lines: [
        `Pedalada: ${row.rideText} | ${row.monthlyGoalStatus}`,
        `Peso: ${row.weightLossText}`,
        `Corpo: ${row.bodyText}`,
        `Dieta: ${row.dietText}`,
      ],
    })),
  });
}

function buildDietTableFromDom() {
  const nextTable = createEmptyDietTable();
  const allCells = document.querySelectorAll(".diet-cell");
  const followCheckboxes = document.querySelectorAll(".diet-follow-checkbox");

  for (const cell of allCells) {
    const day = cell.dataset.day;
    const period = cell.dataset.period;
    if (!day || !period) continue;
    nextTable[day][period] = cell.value.trim();
  }

  for (const checkbox of followCheckboxes) {
    const day = checkbox.dataset.day;
    if (!day) continue;
    nextTable[day].followed = checkbox.checked;
  }

  return nextTable;
}

async function persistDietFromDom(showFeedback = false) {
  const nextTable = buildDietTableFromDom();
  for (const day of DAYS) {
    const dayKey = getDateKeyForWeekday(day);
    state.dietFollowByDate[dayKey] = Boolean(nextTable[day]?.followed);
  }
  state.dietTable = nextTable;
  upsertDietWeeklySnapshot(nextTable);

  await saveMealsToSupabase();
  renderWeeklyReport();
  renderMonthlyReport();

  if (showFeedback) {
    alert("Textos da dieta salvos no Supabase.");
  }
}

function showDietFollowStatus(message, isError = false) {
  const el = document.getElementById("diet-follow-status");
  if (!el) return;
  el.hidden = !message;
  el.textContent = message;
  el.classList.toggle("diet-follow-status-error", isError);
}

async function handleDietFollowChange(event) {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || !target.classList.contains("diet-follow-checkbox")) {
    return;
  }

  const day = target.dataset.day;
  if (!day) return;

  const dateKey = getDateKeyForWeekday(day);
  const checked = target.checked;
  const previousChecked = !checked;

  state.dietTable[day].followed = checked;
  state.dietFollowByDate[dateKey] = checked;
  upsertDietWeeklySnapshot(state.dietTable);

  showDietFollowStatus(`Salvando ${day}...`);

  try {
    await saveFollowToSupabase(dateKey, checked);
    showDietFollowStatus(`${day} (${formatDatePtBr(`${dateKey}T12:00:00`)}) salvo.`);
    renderWeeklyReport();
    renderMonthlyReport();
    window.setTimeout(() => showDietFollowStatus(""), 2500);
  } catch (error) {
    target.checked = previousChecked;
    state.dietTable[day].followed = previousChecked;
    state.dietFollowByDate[dateKey] = previousChecked;
    showDietFollowStatus(error.message || "Não foi possível salvar o dia seguido.", true);
    alert(error.message || "Não foi possível salvar o dia seguido. Rode o SQL dieta_dia_seguido no Supabase.");
  }
}

async function withSaving(button, action) {
  if (!button) {
    await action();
    return;
  }
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "Salvando...";
  try {
    await action();
  } catch (error) {
    alert(error.message || "Não foi possível salvar no Supabase.");
    throw error;
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

function setupEvents() {
  elements.dietSaveTable.addEventListener("click", () => {
    withSaving(elements.dietSaveTable, () => persistDietFromDom(true));
  });

  document.addEventListener("change", handleDietFollowChange);

  elements.measureSave.addEventListener("click", () => {
    withSaving(elements.measureSave, async () => {
      const weight = normalizeDecimalString(elements.measureWeight.value);
      const abdomen = normalizeDecimalString(elements.measureAbdomen.value);
      const waist = normalizeDecimalString(elements.measureWaist.value);

      if (!weight || !abdomen || !waist) {
        alert("Preencha peso, abdominal e cintura.");
        return;
      }

      await saveMeasurementToSupabase({ weight, abdomen, waist });
      elements.measureWeight.value = "";
      elements.measureAbdomen.value = "";
      elements.measureWaist.value = "";
      renderLatestMeasure();
      renderWeeklyReport();
      renderMonthlyReport();
      alert("Medidas salvas no Supabase.");
    });
  });

  elements.goalSave.addEventListener("click", () => {
    withSaving(elements.goalSave, async () => {
      state.goals.daily = normalizeDecimalString(elements.goalDaily.value);
      state.goals.weekly = normalizeDecimalString(elements.goalWeekly.value);
      state.goals.monthly = normalizeDecimalString(elements.goalMonthly.value);
      await saveGoalsToSupabase();
      renderGoals();
      render30DayGoalStatus();
      renderWeeklyReport();
      renderMonthlyReport();
      alert("Metas salvas no Supabase.");
    });
  });

  elements.todayRideSave.addEventListener("click", () => {
    withSaving(elements.todayRideSave, async () => {
      const km = normalizeDecimalString(elements.todayRideKm.value);
      if (!km) {
        alert("Informe os km pedalados hoje.");
        return;
      }
      const todayKey = getTodayKey();
      const existingIndex = state.ridesHistory.findIndex((entry) => entry.date === todayKey);
      if (existingIndex >= 0) {
        state.ridesHistory[existingIndex].km = km;
      } else {
        state.ridesHistory.unshift({ date: todayKey, km });
      }
      state.ridesHistory = state.ridesHistory.slice(0, 120);
      await saveRideToSupabase(todayKey, km);
      renderTodayRide();
      render30DayGoalStatus();
      renderWeeklyReport();
      renderMonthlyReport();
      alert("Pedalada salva no Supabase.");
    });
  });

  elements.weeklyExportPdf.addEventListener("click", exportWeeklyPdf);
  elements.monthlyExportPdf.addEventListener("click", exportMonthlyPdf);
}

function initAuthUi() {
  const currentUser = requireAuth();
  if (!currentUser) return false;

  const greeting = document.getElementById("user-greeting");
  const logoutBtn = document.getElementById("logout-btn");
  if (greeting) {
    greeting.textContent = `Olá, ${currentUser.user}`;
  }
  if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
  }
  return true;
}

function showDataStatus(message, isError = false) {
  let el = document.getElementById("data-status");
  if (!el) {
    el = document.createElement("p");
    el.id = "data-status";
    el.className = "muted data-status";
    const hero = document.querySelector(".hero");
    if (hero) hero.appendChild(el);
  }
  el.textContent = message;
  el.hidden = !message;
  el.classList.toggle("data-status-error", isError);
}

function renderAllViews() {
  if (!elements.dietTableBody) return;
  renderDietTable();
  renderLatestMeasure();
  renderGoals();
  renderTodayRide();
  render30DayGoalStatus();
  renderWeeklyReport();
  renderMonthlyReport();
}

async function bootstrap() {
  if (!initAuthUi()) return;

  const session = getSession();
  if (!session?.id) return;

  state.dietTable = createEmptyDietTable();
  renderAllViews();
  setupEvents();

  try {
    await loadAllFromSupabase(session.id);
    await migrateLocalStorageToSupabase(session.id);
    showDataStatus("");
  } catch (error) {
    console.error(error);
    showDataStatus(
      "Não foi possível sincronizar tudo com o Supabase. Você ainda pode preencher e salvar.",
      true,
    );
  }

  renderAllViews();
}
