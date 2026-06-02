async function supabaseRequest(path, options = {}) {
  const url = `${SUPABASE_CONFIG.url}${path}`;
  const headers = {
    apikey: SUPABASE_CONFIG.apiKey,
    Authorization: `Bearer ${SUPABASE_CONFIG.apiKey}`,
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const errMsg =
      data?.message ||
      data?.hint ||
      data?.error ||
      `Erro HTTP ${response.status}`;
    throw new Error(errMsg);
  }

  return data;
}

function encodeFilterValue(value) {
  return encodeURIComponent(String(value));
}
