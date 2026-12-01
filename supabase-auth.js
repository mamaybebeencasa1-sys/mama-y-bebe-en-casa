import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const supabaseUrl = "https://ffnwbauizbxrmcdwnyhk.supabase.co";
const supabasePublishableKey = "sb_publishable_az772aRShe1oVzlHq-hDSQ_5UrdDkiE";
export const supabase = createClient(supabaseUrl, supabasePublishableKey);

const loginForm = document.querySelector("#account-login-form");
const signupForm = document.querySelector("#account-signup-form");
const accountForms = document.querySelector("#account-forms");
const accountSession = document.querySelector("#account-session");
const accountEmail = document.querySelector("#account-session-email");
const accountRole = document.querySelector("#account-session-role");
const accountStatus = document.querySelector("#account-status");
const passwordUpdateForm = document.querySelector("#account-password-update-form");
const resetPasswordButton = document.querySelector("#reset-password");
const signoutButton = document.querySelector("#account-signout");
const accountMenuToggle = document.querySelector("#account-menu-toggle");
const accountMenu = document.querySelector("#account-menu");
const accountMenuLinks = Array.from(accountMenu.querySelectorAll("[data-account-menu-role]"));
const accountViewLink = document.querySelector("#account-view-link");
let isPasswordRecovery = false;
let currentSession = null;
let currentRole = null;

function setStatus(message, isError = false) {
  accountStatus.textContent = message;
  accountStatus.dataset.error = String(isError);
}

function setFormBusy(form, isBusy) {
  form.querySelectorAll("button").forEach((button) => {
    button.disabled = isBusy;
  });
}

function reportAuthError(context, error) {
  console.error(context, error);
  setStatus(error.message || "No se pudo completar la solicitud. Inténtalo de nuevo.", true);
}

function closeAccountMenu() {
  accountMenu.hidden = true;
  accountMenuToggle.setAttribute("aria-expanded", "false");
}

function setAccountMenuRole(role) {
  accountMenuLinks.forEach((link) => {
    link.hidden = link.dataset.accountMenuRole !== "all" && link.dataset.accountMenuRole !== role;
  });
}

accountMenuToggle.addEventListener("click", () => {
  if (!currentSession || !currentRole) {
    accountViewLink.click();
    return;
  }

  const shouldOpen = accountMenu.hidden;
  accountMenu.hidden = !shouldOpen;
  accountMenuToggle.setAttribute("aria-expanded", String(shouldOpen));
});

accountMenu.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeAccountMenu();
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".account-menu-container")) closeAccountMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !accountMenu.hidden) {
    closeAccountMenu();
    accountMenuToggle.focus();
  }
});

async function showSession(session) {
  currentSession = session;
  currentRole = null;
  setAccountMenuRole(null);
  closeAccountMenu();
  accountForms.hidden = Boolean(session) || isPasswordRecovery;
  accountSession.hidden = !session || isPasswordRecovery;
  passwordUpdateForm.hidden = !isPasswordRecovery;

  if (!session) {
    accountEmail.textContent = "";
    accountRole.textContent = "";
    return;
  }

  if (isPasswordRecovery) {
    setStatus("Escribe una nueva contraseña para completar la recuperación.");
    return;
  }

  accountEmail.textContent = session.user.email || "";
  accountRole.textContent = "Consultando permisos de la cuenta...";

  try {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", session.user.id)
      .maybeSingle();

    if (error) throw error;
    if (!profile) {
      accountRole.textContent = "Falta configurar el perfil en la base de datos.";
      setStatus("Ejecuta el SQL de configuración de Supabase para habilitar los perfiles.", true);
      return;
    }

    currentRole = profile.role;
    setAccountMenuRole(currentRole);
    accountRole.textContent = profile.role === "admin"
      ? "Rol: administradora"
      : "Rol: visitante";
    setStatus("Sesión iniciada correctamente.");
  } catch (error) {
    console.error("No se pudo cargar el perfil de Supabase.", error);
    setAccountMenuRole(null);
    accountRole.textContent = "No se pudieron consultar los permisos.";
    setStatus("Revisa la configuración de la tabla y las políticas de seguridad en Supabase.", true);
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setFormBusy(loginForm, true);

  try {
    const formData = new FormData(loginForm);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(formData.get("email")).trim(),
      password: String(formData.get("password"))
    });

    if (error) throw error;
    setStatus("Sesión iniciada correctamente.");
  } catch (error) {
    reportAuthError("No se pudo iniciar sesión.", error);
  } finally {
    setFormBusy(loginForm, false);
  }
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setFormBusy(signupForm, true);

  try {
    const formData = new FormData(signupForm);
    const { data, error } = await supabase.auth.signUp({
      email: String(formData.get("email")).trim(),
      password: String(formData.get("password")),
      options: {
        emailRedirectTo: window.location.href.split("#")[0]
      }
    });

    if (error) throw error;
    signupForm.reset();
    setStatus(data.session
      ? "Cuenta creada. Ya puedes usar tu sesión."
      : "Cuenta creada. Revisa tu correo para confirmar el registro.");
  } catch (error) {
    reportAuthError("No se pudo crear la cuenta.", error);
  } finally {
    setFormBusy(signupForm, false);
  }
});

passwordUpdateForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setFormBusy(passwordUpdateForm, true);

  try {
    const formData = new FormData(passwordUpdateForm);
    const { error } = await supabase.auth.updateUser({
      password: String(formData.get("password"))
    });

    if (error) throw error;
    isPasswordRecovery = false;
    passwordUpdateForm.reset();
    setStatus("Contraseña actualizada correctamente.");
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    await showSession(data.session);
  } catch (error) {
    reportAuthError("No se pudo actualizar la contraseña.", error);
  } finally {
    setFormBusy(passwordUpdateForm, false);
  }
});

resetPasswordButton.addEventListener("click", async () => {
  const email = String(new FormData(loginForm).get("email") || "").trim();
  if (!email) {
    setStatus("Escribe tu correo electrónico para recibir el enlace de recuperación.", true);
    loginForm.elements.email.focus();
    return;
  }

  resetPasswordButton.disabled = true;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.href.split("#")[0]
    });
    if (error) throw error;
    setStatus("Si el correo está registrado, recibirás un enlace para restablecer la contraseña.");
  } catch (error) {
    reportAuthError("No se pudo enviar el enlace de recuperación.", error);
  } finally {
    resetPasswordButton.disabled = false;
  }
});

signoutButton.addEventListener("click", async () => {
  signoutButton.disabled = true;
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setStatus("Sesión cerrada.");
  } catch (error) {
    reportAuthError("No se pudo cerrar sesión.", error);
  } finally {
    signoutButton.disabled = false;
  }
});

supabase.auth.onAuthStateChange((eventName, session) => {
  if (eventName === "PASSWORD_RECOVERY") {
    isPasswordRecovery = true;
    accountViewLink.click();
  }
  window.setTimeout(() => {
    showSession(session);
  }, 0);
});

try {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  await showSession(data.session);
} catch (error) {
  reportAuthError("No se pudo conectar con Supabase.", error);
}
