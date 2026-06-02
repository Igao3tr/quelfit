const SESSION_KEY = "quel_fit_session";

function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function requireAuth() {
  const session = getSession();
  if (!session?.id) {
    window.location.href = "./auth.html";
    return null;
  }
  return session;
}

function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.href = "./auth.html";
}
