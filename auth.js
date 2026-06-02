const SESSION_KEY = "quel_fit_session";

const elements = {
  tabs: document.querySelectorAll(".auth-tab"),
  loginForm: document.getElementById("login-form"),
  registerForm: document.getElementById("register-form"),
  message: document.getElementById("auth-message"),
  loginSubmit: document.getElementById("login-submit"),
  registerSubmit: document.getElementById("register-submit"),
};

function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(user) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

function redirectIfLoggedIn() {
  if (getSession()) {
    window.location.href = "./index.html";
  }
}

function showMessage(text, type = "error") {
  elements.message.hidden = false;
  elements.message.textContent = text;
  elements.message.className = `auth-message ${type}`;
}

function hideMessage() {
  elements.message.hidden = true;
  elements.message.textContent = "";
}

function setLoading(button, loading) {
  button.disabled = loading;
}

async function findUserByCredentials(user, senha) {
  const query = `?user=eq.${encodeFilterValue(user)}&senha=eq.${encodeFilterValue(senha)}&select=id,user`;
  const rows = await supabaseRequest(`/users${query}`, { method: "GET" });
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

async function findUserByName(user) {
  const query = `?user=eq.${encodeFilterValue(user)}&select=id`;
  const rows = await supabaseRequest(`/users${query}`, { method: "GET" });
  return Array.isArray(rows) && rows.length > 0;
}

async function registerUser(user, senha) {
  const exists = await findUserByName(user);
  if (exists) {
    throw new Error("Este usuário já está cadastrado.");
  }

  const created = await supabaseRequest("/users", {
    method: "POST",
    headers: {
      Prefer: "return=representation",
    },
    body: JSON.stringify({ user, senha }),
  });

  const row = Array.isArray(created) ? created[0] : created;
  if (!row?.id) {
    throw new Error("Cadastro criado, mas não foi possível obter o ID do usuário.");
  }
  return row;
}

function switchTab(tabName) {
  const isLogin = tabName === "login";
  elements.tabs.forEach((tab) => {
    const active = tab.dataset.tab === tabName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", active ? "true" : "false");
  });
  elements.loginForm.classList.toggle("hidden", !isLogin);
  elements.registerForm.classList.toggle("hidden", isLogin);
  hideMessage();
}

elements.tabs.forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

elements.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideMessage();
  setLoading(elements.loginSubmit, true);

  const user = document.getElementById("login-user").value.trim();
  const senha = document.getElementById("login-password").value;

  try {
    const found = await findUserByCredentials(user, senha);
    if (!found) {
      showMessage("Usuário ou senha incorretos.", "error");
      return;
    }
    saveSession({ id: found.id, user: found.user });
    window.location.href = "./index.html";
  } catch (error) {
    showMessage(error.message || "Não foi possível entrar.", "error");
  } finally {
    setLoading(elements.loginSubmit, false);
  }
});

elements.registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideMessage();
  setLoading(elements.registerSubmit, true);

  const user = document.getElementById("register-user").value.trim();
  const senha = document.getElementById("register-password").value;
  const confirm = document.getElementById("register-password-confirm").value;

  if (senha !== confirm) {
    showMessage("As senhas não coincidem.", "error");
    setLoading(elements.registerSubmit, false);
    return;
  }

  try {
    const created = await registerUser(user, senha);
    saveSession({ id: created.id, user: created.user });
    showMessage("Conta criada! Entrando...", "success");
    setTimeout(() => {
      window.location.href = "./index.html";
    }, 600);
  } catch (error) {
    showMessage(error.message || "Não foi possível cadastrar.", "error");
    setLoading(elements.registerSubmit, false);
  }
});

redirectIfLoggedIn();
