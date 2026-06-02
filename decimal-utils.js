/** Ex.: "10,20" → "10.20" */
function normalizeDecimalString(value) {
  return String(value ?? "").trim().replace(",", ".");
}

function parseDecimal(value) {
  const normalized = normalizeDecimalString(value);
  if (!normalized) return Number.NaN;
  return Number.parseFloat(normalized);
}
