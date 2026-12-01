import { supabase } from "./supabase-auth.js?v=appointments-1";

const appointmentForm = document.querySelector("#appointment-form");
const appointmentName = document.querySelector("#appointment-name");
const appointmentPhone = document.querySelector("#appointment-phone");
const appointmentRequestedAt = document.querySelector("#appointment-requested-at");
const appointmentSubmit = document.querySelector("#appointment-submit");
const appointmentFormStatus = document.querySelector("#appointment-form-status");
const bookingAccessStatus = document.querySelector("#appointment-booking-access");
const bookingContent = document.querySelector("#appointment-booking-content");
const userAppointmentsStatus = document.querySelector("#user-appointments-status");
const userAppointmentsList = document.querySelector("#user-appointments-list");
const adminAccessStatus = document.querySelector("#admin-appointments-access");
const adminAppointmentsContent = document.querySelector("#admin-appointments-content");
const adminAppointmentsStatus = document.querySelector("#admin-appointments-status");
const adminAppointmentsList = document.querySelector("#admin-appointments-list");

const appointmentStatuses = {
  pending: "Pendiente de confirmación",
  confirmed: "Confirmada",
  cancelled: "Cancelada"
};
let accessRequestVersion = 0;
let activeUserId = null;
let activeRole = null;

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.dataset.error = String(isError);
}

function mexicoDateTimeValue(date = new Date()) {
  const parts = new Map(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date).map(({ type, value }) => [type, value]));

  return `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}T${parts.get("hour")}:${parts.get("minute")}`;
}

function formatAppointmentTime(value) {
  const appointmentDate = new Date(`${value.replace(" ", "T")}Z`);
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "UTC"
  }).format(appointmentDate);
}

function createAppointmentCard(appointment, isAdmin) {
  const card = document.createElement("article");
  card.className = "resource-card appointment-card";

  const heading = document.createElement("h3");
  heading.textContent = isAdmin
    ? `Solicitud de ${appointment.visitor_name}`
    : formatAppointmentTime(appointment.requested_at);
  card.append(heading);

  const date = document.createElement("p");
  date.textContent = `Fecha y hora: ${formatAppointmentTime(appointment.requested_at)}`;
  card.append(date);

  if (isAdmin) {
    const contact = document.createElement("p");
    contact.textContent = `Teléfono o WhatsApp: ${appointment.contact_phone}`;
    card.append(contact);
  } else {
    const name = document.createElement("p");
    name.textContent = `Nombre: ${appointment.visitor_name}`;
    card.append(name);

    const phone = document.createElement("p");
    phone.textContent = `Teléfono o WhatsApp: ${appointment.contact_phone}`;
    card.append(phone);
  }

  const status = document.createElement("p");
  status.textContent = `Estado: ${appointmentStatuses[appointment.status] || "Desconocido"}`;
  card.append(status);

  if (isAdmin) {
    const controls = document.createElement("div");
    controls.className = "appointment-status-control";

    const selectId = `appointment-status-${appointment.id}`;
    const label = document.createElement("label");
    label.htmlFor = selectId;
    label.textContent = "Cambiar estado";

    const select = document.createElement("select");
    select.id = selectId;
    select.setAttribute("aria-label", `Estado de la cita de ${appointment.visitor_name}`);
    Object.entries(appointmentStatuses).forEach(([value, text]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      option.selected = value === appointment.status;
      select.append(option);
    });

    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.textContent = "Guardar estado";
    saveButton.addEventListener("click", () => {
      updateAppointmentStatus(appointment.id, select.value, saveButton);
    });

    controls.append(label, select, saveButton);
    card.append(controls);
  }

  return card;
}

async function loadAppointments(role, requestVersion = accessRequestVersion) {
  const isAdmin = role === "admin";
  const statusElement = isAdmin ? adminAppointmentsStatus : userAppointmentsStatus;
  const listElement = isAdmin ? adminAppointmentsList : userAppointmentsList;
  setStatus(statusElement, "Cargando solicitudes...");

  try {
    const { data, error } = await supabase
      .from("appointments")
      .select("id, visitor_name, contact_phone, requested_at, status")
      .order("requested_at", { ascending: true });

    if (error) throw error;
    if (requestVersion !== accessRequestVersion) return;

    listElement.replaceChildren();
    if (!data.length) {
      setStatus(statusElement, isAdmin
        ? "Todavía no hay solicitudes de cita."
        : "Todavía no has solicitado una cita.");
      return;
    }

    data.forEach((appointment) => {
      listElement.append(createAppointmentCard(appointment, isAdmin));
    });
    setStatus(statusElement, `${data.length} ${data.length === 1 ? "solicitud" : "solicitudes"}.`);
  } catch (error) {
    if (requestVersion !== accessRequestVersion) return;
    console.error("No se pudieron cargar las citas.", error);
    setStatus(statusElement, "No se pudieron cargar las citas. Inténtalo de nuevo más tarde.", true);
  }
}

async function updateAppointmentStatus(appointmentId, status, saveButton) {
  saveButton.disabled = true;
  const requestVersion = accessRequestVersion;

  try {
    const { data, error } = await supabase
      .from("appointments")
      .update({ status })
      .eq("id", appointmentId)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("No se encontró la solicitud o no tienes permiso para actualizarla.");
    if (requestVersion !== accessRequestVersion) return;

    setStatus(adminAppointmentsStatus, "Estado de la cita actualizado.");
    await loadAppointments("admin", requestVersion);
  } catch (error) {
    if (requestVersion !== accessRequestVersion) return;
    console.error("No se pudo actualizar el estado de la cita.", error);
    setStatus(adminAppointmentsStatus, error.message || "No se pudo actualizar la cita.", true);
  } finally {
    saveButton.disabled = false;
  }
}

appointmentRequestedAt.min = mexicoDateTimeValue();

appointmentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  appointmentSubmit.disabled = true;

  try {
    const requestedAt = appointmentRequestedAt.value;
    if (!requestedAt || requestedAt <= mexicoDateTimeValue()) {
      throw new Error("Elige una fecha y hora futuras.");
    }

    const visitorName = appointmentName.value.trim();
    const contactPhone = appointmentPhone.value.trim();
    if (!visitorName || !contactPhone) {
      throw new Error("Escribe tu nombre y un teléfono o WhatsApp de contacto.");
    }
    if (contactPhone.length < 7) {
      throw new Error("El teléfono o WhatsApp debe tener al menos 7 caracteres.");
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session || sessionData.session.user.id !== activeUserId || activeRole !== "user") {
      throw new Error("Inicia sesión con una cuenta de visitante para solicitar una cita.");
    }

    const { error } = await supabase
      .from("appointments")
      .insert({
        visitor_name: visitorName,
        contact_phone: contactPhone,
        requested_at: requestedAt
      });

    if (error) throw error;

    appointmentForm.reset();
    appointmentRequestedAt.min = mexicoDateTimeValue();
    setStatus(appointmentFormStatus, "Solicitud enviada. La cita quedará pendiente hasta que la administradora la confirme.");
    await loadAppointments("user");
  } catch (error) {
    console.error("No se pudo enviar la solicitud de cita.", error);
    setStatus(appointmentFormStatus, error.message || "No se pudo enviar la solicitud. Inténtalo de nuevo.", true);
  } finally {
    appointmentSubmit.disabled = false;
  }
});

async function refreshAppointmentAccess() {
  const requestVersion = ++accessRequestVersion;
  bookingContent.hidden = true;
  adminAppointmentsContent.hidden = true;
  bookingAccessStatus.hidden = false;
  adminAccessStatus.hidden = false;

  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (requestVersion !== accessRequestVersion) return;

    if (!sessionData.session) {
      activeUserId = null;
      activeRole = null;
      appointmentForm.reset();
      appointmentRequestedAt.min = mexicoDateTimeValue();
      appointmentFormStatus.textContent = "";
      userAppointmentsList.replaceChildren();
      adminAppointmentsList.replaceChildren();
      setStatus(bookingAccessStatus, "Inicia sesión con una cuenta de visitante para solicitar una cita.");
      setStatus(adminAccessStatus, "Inicia sesión con una cuenta administradora para ver las citas.");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", sessionData.session.user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    if (requestVersion !== accessRequestVersion) return;
    if (!profile) throw new Error("Falta configurar el perfil de esta cuenta.");

    const userId = sessionData.session.user.id;
    if (activeUserId !== userId || activeRole !== profile.role) {
      appointmentForm.reset();
      appointmentRequestedAt.min = mexicoDateTimeValue();
      appointmentFormStatus.textContent = "";
      userAppointmentsList.replaceChildren();
      adminAppointmentsList.replaceChildren();
    }
    activeUserId = userId;
    activeRole = profile.role;

    if (profile.role === "admin") {
      bookingAccessStatus.textContent = "El agendamiento está disponible para cuentas de visitante.";
      adminAccessStatus.hidden = true;
      adminAppointmentsContent.hidden = false;
      await loadAppointments("admin");
      return;
    }

    if (profile.role === "user") {
      bookingAccessStatus.hidden = true;
      bookingContent.hidden = false;
      adminAccessStatus.textContent = "Esta sección es solo para cuentas administradoras.";
      await loadAppointments("user");
      return;
    }

    throw new Error("El rol de esta cuenta no puede usar las citas.");
  } catch (error) {
    if (requestVersion !== accessRequestVersion) return;
    console.error("No se pudo verificar el acceso a las citas.", error);
    setStatus(bookingAccessStatus, "No se pudo verificar el acceso a las citas. Revisa la configuración de Supabase.", true);
    setStatus(adminAccessStatus, "No se pudo verificar el acceso a las citas. Revisa la configuración de Supabase.", true);
  }
}

supabase.auth.onAuthStateChange(() => {
  window.setTimeout(() => {
    refreshAppointmentAccess();
  }, 0);
});

refreshAppointmentAccess();
