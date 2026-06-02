const DIET_NAME = "Quel Fit - Dieta";
const LEGACY_FOLLOW_MEAL_TYPE = "__dia_seguido__";
const LEGACY_RIDE_DIET_NAME = "Quel Fit - Pedaladas";
const LEGACY_RIDE_MEAL_TYPE = "pedalada";

function getMealTypes() {
  return new Set(MEAL_COLUMNS.map((meal) => meal.key));
}

async function ensureDieta(usuarioId, nome) {
  const query = `?usuario_id=eq.${usuarioId}&nome=eq.${encodeFilterValue(nome)}&select=id,nome,usuario_id`;
  const rows = await supabaseRequest(`/dietas${query}`, { method: "GET" });
  if (Array.isArray(rows) && rows.length > 0) {
    return rows[0].id;
  }

  const created = await supabaseRequest("/dietas", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ usuario_id: usuarioId, nome }),
  });
  const row = Array.isArray(created) ? created[0] : created;
  if (!row?.id) {
    throw new Error(`Não foi possível criar a dieta "${nome}".`);
  }
  return row.id;
}

async function fetchRefeicoesByDieta(dietaId) {
  const query = `?dieta_id=eq.${dietaId}&select=id,dieta_id,dia_semana,tipo_refeicao,descricao`;
  const rows = await supabaseRequest(`/refeicoes_dieta${query}`, { method: "GET" });
  return Array.isArray(rows) ? rows : [];
}

async function deleteRefeicoesByDieta(dietaId) {
  await supabaseRequest(`/refeicoes_dieta?dieta_id=eq.${dietaId}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

async function insertRefeicoes(rows) {
  if (!rows.length) return;
  await supabaseRequest("/refeicoes_dieta", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(rows),
  });
}

function applyMealRowsToState(rows) {
  for (const row of rows) {
    const day = row.dia_semana;
    const tipo = row.tipo_refeicao;
    const descricao = row.descricao || "";

    if (tipo === LEGACY_FOLLOW_MEAL_TYPE) continue;

    if (!getMealTypes().has(tipo) || !DAYS.includes(day)) continue;
    if (!state.dietTable[day]) continue;
    state.dietTable[day][tipo] = descricao;
  }
}

function syncDietTableFollowFlags() {
  for (const day of DAYS) {
    const dayKey = getDateKeyForWeekday(day);
    state.dietTable[day].followed = Boolean(state.dietFollowByDate[dayKey]);
  }
}

function applyBicicletaRowsToState(rows) {
  const rides = rows
    .filter((row) => row.data && row.percorrido != null)
    .map((row) => ({
      date: row.data,
      km: String(row.percorrido),
    }));
  rides.sort((a, b) => (a.date < b.date ? 1 : -1));
  state.ridesHistory = rides.slice(0, 120);
}

async function upsertBicicletaRide(usuarioId, dateKey, km) {
  const percorrido = parseDecimal(km);
  await supabaseRequest(
    `/bicicleta?user_id=eq.${usuarioId}&data=eq.${encodeFilterValue(dateKey)}`,
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );

  await supabaseRequest("/bicicleta", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      user_id: usuarioId,
      percorrido: Number.isNaN(percorrido) ? 0 : percorrido,
      data: dateKey,
    }),
  });
}

async function loadDietFollowFromSupabase(usuarioId) {
  const query = `?user_id=eq.${usuarioId}&select=user_id,data,seguiu&order=data.desc`;
  const rows = await supabaseRequest(`/dieta_dia_seguido${query}`, { method: "GET" });
  if (!Array.isArray(rows)) return;

  for (const row of rows) {
    if (!row.data) continue;
    state.dietFollowByDate[row.data] = Boolean(row.seguiu);
  }
}

async function upsertDietFollow(usuarioId, dataKey, seguiu) {
  await supabaseRequest(
    `/dieta_dia_seguido?user_id=eq.${usuarioId}&data=eq.${encodeFilterValue(dataKey)}`,
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );

  await supabaseRequest("/dieta_dia_seguido", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      user_id: usuarioId,
      data: dataKey,
      seguiu: Boolean(seguiu),
    }),
  });
}

async function saveAllFollowToSupabase(usuarioId) {
  await supabaseRequest(`/dieta_dia_seguido?user_id=eq.${usuarioId}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });

  const rows = Object.entries(state.dietFollowByDate).map(([data, seguiu]) => ({
    user_id: usuarioId,
    data,
    seguiu: Boolean(seguiu),
  }));

  if (!rows.length) return;

  await supabaseRequest("/dieta_dia_seguido", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(rows),
  });
}

async function migrateLegacyFollowFromRefeicoes(usuarioId) {
  if (!state.dietaId) return;

  const rows = await fetchRefeicoesByDieta(state.dietaId);
  const legacy = rows.filter((row) => row.tipo_refeicao === LEGACY_FOLLOW_MEAL_TYPE);
  if (!legacy.length) return;

  for (const row of legacy) {
    const seguiu = row.descricao === "1" || row.descricao === "true";
    state.dietFollowByDate[row.dia_semana] = seguiu;
    await upsertDietFollow(usuarioId, row.dia_semana, seguiu);
  }

  await supabaseRequest(
    `/refeicoes_dieta?dieta_id=eq.${state.dietaId}&tipo_refeicao=eq.${encodeFilterValue(LEGACY_FOLLOW_MEAL_TYPE)}`,
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
}

async function loadDietFromSupabase(usuarioId) {
  state.dietaId = await ensureDieta(usuarioId, DIET_NAME);
  const rows = await fetchRefeicoesByDieta(state.dietaId);
  applyMealRowsToState(rows);
  await loadDietFollowFromSupabase(usuarioId);
  syncDietTableFollowFlags();
  await migrateLegacyFollowFromRefeicoes(usuarioId);
  syncDietTableFollowFlags();
}

async function loadRidesFromSupabase(usuarioId) {
  const query = `?user_id=eq.${usuarioId}&select=id,user_id,percorrido,data&order=data.desc`;
  const rows = await supabaseRequest(`/bicicleta${query}`, { method: "GET" });
  if (!Array.isArray(rows)) {
    state.ridesHistory = [];
    return;
  }
  applyBicicletaRowsToState(rows);
}

async function migrateLegacyRidesFromDieta(usuarioId) {
  if (state.ridesHistory.length > 0) return;

  const query = `?usuario_id=eq.${usuarioId}&nome=eq.${encodeFilterValue(LEGACY_RIDE_DIET_NAME)}&select=id`;
  const dietas = await supabaseRequest(`/dietas${query}`, { method: "GET" });
  if (!Array.isArray(dietas) || dietas.length === 0) return;

  const dietaId = dietas[0].id;
  const rows = await fetchRefeicoesByDieta(dietaId);
  let migrated = 0;

  for (const row of rows) {
    if (row.tipo_refeicao !== LEGACY_RIDE_MEAL_TYPE) continue;
    const date = row.dia_semana;
    const km = String(row.descricao || "").trim();
    if (!date || !km) continue;
    await upsertBicicletaRide(usuarioId, date, km);
    migrated += 1;
  }

  if (migrated > 0) {
    await deleteRefeicoesByDieta(dietaId);
    await loadRidesFromSupabase(usuarioId);
  }
}

async function loadMeasurementsFromSupabase(usuarioId) {
  const query = `?id_usuario=eq.${usuarioId}&select=id_usuario,peso,cintura,abddomem,date&order=date.desc`;
  const rows = await supabaseRequest(`/medidas${query}`, { method: "GET" });
  if (!Array.isArray(rows)) return;

  state.measurements = rows.map((row) => ({
    id: `${row.date}-${row.id_usuario}`,
    weight: String(row.peso ?? ""),
    abdomen: String(row.abddomem ?? ""),
    waist: String(row.cintura ?? ""),
    createdAt: `${row.date}T12:00:00.000Z`,
  }));
}

async function loadGoalsFromSupabase(usuarioId) {
  const query = `?id=eq.${usuarioId}&select=id,meta_diaria,meta_semanal,meta_mensal`;
  const rows = await supabaseRequest(`/bicicleta_medida${query}`, { method: "GET" });
  const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  if (!row) return;

  state.goals = {
    daily: row.meta_diaria != null ? String(row.meta_diaria) : "",
    weekly: row.meta_semanal != null ? String(row.meta_semanal) : "",
    monthly: row.meta_mensal != null ? String(row.meta_mensal) : "",
  };
}

async function loadAllFromSupabase(usuarioId) {
  state.dietTable = createEmptyDietTable();
  state.dietHistory = [];
  state.dietFollowByDate = {};
  state.measurements = [];
  state.goals = { daily: "", weekly: "", monthly: "" };
  state.ridesHistory = [];
  state.dietaId = null;

  const loaders = [
    ["dieta", () => loadDietFromSupabase(usuarioId)],
    ["pedaladas", () => loadRidesFromSupabase(usuarioId)],
    ["pedaladas antigas", () => migrateLegacyRidesFromDieta(usuarioId)],
    ["medidas", () => loadMeasurementsFromSupabase(usuarioId)],
    ["metas", () => loadGoalsFromSupabase(usuarioId)],
  ];

  const errors = [];
  for (const [label, load] of loaders) {
    try {
      await load();
    } catch (error) {
      console.error(`Erro ao carregar ${label}:`, error);
      errors.push(label);
    }
  }

  rebuildDietHistoryFromFollowDates();

  if (errors.length === loaders.length) {
    throw new Error("Não foi possível carregar dados do Supabase.");
  }
  if (errors.length > 0) {
    throw new Error(`Alguns dados não carregaram: ${errors.join(", ")}.`);
  }
}

function buildMealRowsFromState(dietaId) {
  const rows = [];
  for (const day of DAYS) {
    for (const meal of MEAL_COLUMNS) {
      const descricao = state.dietTable[day]?.[meal.key]?.trim() || "";
      if (!descricao) continue;
      rows.push({
        dieta_id: dietaId,
        dia_semana: day,
        tipo_refeicao: meal.key,
        descricao,
      });
    }
  }

  return rows;
}

async function saveMealsToSupabase() {
  const usuarioId = getSession()?.id;
  if (!usuarioId) throw new Error("Sessão expirada. Entre novamente.");

  if (!state.dietaId) {
    state.dietaId = await ensureDieta(usuarioId, DIET_NAME);
  }

  const rows = buildMealRowsFromState(state.dietaId);
  await deleteRefeicoesByDieta(state.dietaId);
  await insertRefeicoes(rows);
}

async function saveDietToSupabase() {
  const usuarioId = getSession()?.id;
  if (!usuarioId) throw new Error("Sessão expirada. Entre novamente.");

  await saveMealsToSupabase();
  await saveAllFollowToSupabase(usuarioId);
  rebuildDietHistoryFromFollowDates();
}

async function saveFollowToSupabase(dateKey, followed) {
  const usuarioId = getSession()?.id;
  if (!usuarioId) throw new Error("Sessão expirada. Entre novamente.");

  await upsertDietFollow(usuarioId, dateKey, followed);
  rebuildDietHistoryFromFollowDates();
}

async function saveMeasurementToSupabase({ weight, abdomen, waist }) {
  const usuarioId = getSession()?.id;
  if (!usuarioId) throw new Error("Sessão expirada. Entre novamente.");

  const date = getTodayKey();
  await supabaseRequest(
    `/medidas?id_usuario=eq.${usuarioId}&date=eq.${encodeFilterValue(date)}`,
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
  );

  await supabaseRequest("/medidas", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id_usuario: usuarioId,
      peso: parseDecimal(weight),
      cintura: parseDecimal(waist),
      abddomem: parseDecimal(abdomen),
      date,
    }),
  });

  await loadMeasurementsFromSupabase(usuarioId);
}

async function saveGoalsToSupabase() {
  const usuarioId = getSession()?.id;
  if (!usuarioId) throw new Error("Sessão expirada. Entre novamente.");

  const body = {
    meta_diaria: state.goals.daily ? parseDecimal(state.goals.daily) : null,
    meta_semanal: state.goals.weekly ? parseDecimal(state.goals.weekly) : null,
    meta_mensal: state.goals.monthly ? parseDecimal(state.goals.monthly) : null,
  };

  const updated = await supabaseRequest(`/bicicleta_medida?id=eq.${usuarioId}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(body),
  });

  if (!Array.isArray(updated) || updated.length === 0) {
    await supabaseRequest("/bicicleta_medida", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ id: usuarioId, ...body }),
    });
  }
}

async function saveRideToSupabase(dateKey, km) {
  const usuarioId = getSession()?.id;
  if (!usuarioId) throw new Error("Sessão expirada. Entre novamente.");

  await upsertBicicletaRide(usuarioId, dateKey, km);
  await loadRidesFromSupabase(usuarioId);
}

async function saveAllRidesToSupabase() {
  const usuarioId = getSession()?.id;
  if (!usuarioId) throw new Error("Sessão expirada. Entre novamente.");

  for (const entry of state.ridesHistory) {
    if (!entry.date || !entry.km) continue;
    await upsertBicicletaRide(usuarioId, entry.date, entry.km);
  }
  await loadRidesFromSupabase(usuarioId);
}

function rebuildDietHistoryFromFollowDates() {
  const buckets = {};
  for (const [dateKey, value] of Object.entries(state.dietFollowByDate)) {
    if (!value) continue;
    const date = new Date(`${dateKey}T00:00:00`);
    if (Number.isNaN(date.getTime())) continue;
    const weekKey = toDateKey(getWeekStart(date));
    buckets[weekKey] = (buckets[weekKey] || 0) + 1;
  }

  state.dietHistory = Object.entries(buckets)
    .map(([weekKey, followedDays]) => ({
      weekKey,
      followedDays,
      savedAt: new Date().toISOString(),
    }))
    .sort((a, b) => (a.weekKey < b.weekKey ? 1 : -1))
    .slice(0, 24);
}

async function migrateLocalStorageToSupabase(usuarioId) {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }

  const hasRemoteMeasures = state.measurements.length > 0;
  const hasRemoteRides = state.ridesHistory.length > 0;
  const hasRemoteDiet = Object.values(state.dietTable).some((day) =>
    MEAL_COLUMNS.some((meal) => day[meal.key]?.trim()),
  );

  if (!hasRemoteMeasures && Array.isArray(parsed.measurements) && parsed.measurements.length) {
    for (const measure of [...parsed.measurements].reverse()) {
      const date = measure.createdAt ? measure.createdAt.slice(0, 10) : getTodayKey();
      await supabaseRequest("/medidas", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          id_usuario: usuarioId,
          peso: parseDecimal(measure.weight),
          cintura: parseDecimal(measure.waist),
          abddomem: parseDecimal(measure.abdomen),
          date,
        }),
      });
    }
    await loadMeasurementsFromSupabase(usuarioId);
  }

  if (!hasRemoteDiet && parsed.dietTable) {
    state.dietTable = parsed.dietTable;
    state.dietFollowByDate = parsed.dietFollowByDate || {};
    await saveDietToSupabase();
  } else if (
    parsed.dietFollowByDate &&
    Object.keys(parsed.dietFollowByDate).length &&
    Object.keys(state.dietFollowByDate).length === 0
  ) {
    state.dietFollowByDate = parsed.dietFollowByDate;
    await saveAllFollowToSupabase(usuarioId);
  }

  if (!hasRemoteRides && Array.isArray(parsed.ridesHistory) && parsed.ridesHistory.length) {
    state.ridesHistory = parsed.ridesHistory;
    if (parsed.goals) state.goals = parsed.goals;
    await saveAllRidesToSupabase();
    if (parsed.goals) await saveGoalsToSupabase();
  } else if (parsed.goals && !state.goals.daily && !state.goals.weekly && !state.goals.monthly) {
    state.goals = parsed.goals;
    await saveGoalsToSupabase();
    await loadGoalsFromSupabase(usuarioId);
  }

  localStorage.removeItem(STORAGE_KEY);
}
