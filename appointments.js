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
const adminAgendaDate = document.querySelector("#admin-agenda-date");
const adminAgendaStatus = document.querySelector("#admin-agenda-status");
const adminAgendaList = document.querySelector("#admin-agenda-list");

const appointmentStatuses = {
  pending: "Pendiente de confirmación",
  suggested: "Horario sugerido",
  confirmed: "Confirmada",
  cancelled: "Cancelada"
};
let accessRequestVersion = 0;
let activeUserId = null;
let activeRole = null;
let adminAppointments = [];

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

function dateTimeLocalValue(value) {
  return value ? value.replace(" ", "T").slice(0, 16) : "";
}

function effectiveAppointmentTime(appointment) {
  return appointment.scheduled_at || appointment.requested_at;
}

async function checkAppointmentTimeAvailable(value, excludedAppointmentId) {
  const { data, error } = await supabase
    .from("appointments")
    .select("id, requested_at, scheduled_at")
    .eq("status", "confirmed");

  if (error) throw error;
  const desiredTime = dateTimeLocalValue(value);
  return !(data || []).some((appointment) =>
    appointment.id !== excludedAppointmentId
    && dateTimeLocalValue(effectiveAppointmentTime(appointment)) === desiredTime
  );
}

function renderAdminAgenda(appointments) {
  const selectedDate = adminAgendaDate.value;
  const scheduledForDay = appointments
    .filter((appointment) => appointment.status === "confirmed")
    .filter((appointment) => dateTimeLocalValue(effectiveAppointmentTime(appointment)).startsWith(selectedDate))
    .sort((first, second) => effectiveAppointmentTime(first).localeCompare(effectiveAppointmentTime(second)));

  adminAgendaList.replaceChildren();
  if (!scheduledForDay.length) {
    setStatus(adminAgendaStatus, "No hay citas confirmadas para este día.");
    return;
  }

  scheduledForDay.forEach((appointment) => {
    const entry = document.createElement("article");
    entry.className = "resource-card";
    const heading = document.createElement("h4");
    heading.textContent = formatAppointmentTime(effectiveAppointmentTime(appointment));
    const visitor = document.createElement("p");
    visitor.textContent = `${appointment.visitor_name} · ${appointment.contact_phone}`;
    entry.append(heading, visitor);
    adminAgendaList.append(entry);
  });
  setStatus(adminAgendaStatus, `${scheduledForDay.length} ${scheduledForDay.length === 1 ? "cita confirmada" : "citas confirmadas"}.`);
}

async function acceptAppointmentSuggestion(appointmentId, button) {
  button.disabled = true;
  const requestVersion = accessRequestVersion;

  try {
    const { error } = await supabase.rpc("accept_appointment_suggestion", {
      p_appointment_id: appointmentId
    });
    if (error) throw error;
    if (requestVersion !== accessRequestVersion) return;

    setStatus(userAppointmentsStatus, "Horario sugerido aceptado; tu cita quedó confirmada.");
    await loadAppointments("user", requestVersion);
  } catch (error) {
    if (requestVersion !== accessRequestVersion) return;
    console.error("No se pudo aceptar el horario sugerido.", error);
    setStatus(userAppointmentsStatus, error.message || "No se pudo aceptar el horario sugerido.", true);
  } finally {
    button.disabled = false;
  }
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

  if (appointment.status === "confirmed") {
    const confirmedTime = document.createElement("p");
    confirmedTime.textContent = `Horario confirmado: ${formatAppointmentTime(effectiveAppointmentTime(appointment))}`;
    card.append(confirmedTime);
  }

  if (appointment.status === "suggested" && appointment.suggested_at) {
    const suggestion = document.createElement("p");
    suggestion.textContent = `Horario alternativo sugerido: ${formatAppointmentTime(appointment.suggested_at)}`;
    card.append(suggestion);
    if (!isAdmin) {
      const acceptButton = document.createElement("button");
      acceptButton.type = "button";
      acceptButton.textContent = "Aceptar horario sugerido";
      acceptButton.addEventListener("click", () => {
        acceptAppointmentSuggestion(appointment.id, acceptButton);
      });
      card.append(acceptButton);
    }
  }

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

    if (appointment.status === "pending") {
      const confirmButton = document.createElement("button");
      confirmButton.type = "button";
      confirmButton.textContent = "Confirmar horario solicitado";
      confirmButton.addEventListener("click", () => {
        confirmAppointment(appointment, appointment.requested_at, confirmButton);
      });
      controls.append(confirmButton);
    }

    if (appointment.status === "pending" || appointment.status === "suggested") {
      const suggestionId = `appointment-suggestion-${appointment.id}`;
      const suggestionLabel = document.createElement("label");
      suggestionLabel.htmlFor = suggestionId;
      suggestionLabel.textContent = "Sugerir otro día y horario";
      const suggestionInput = document.createElement("input");
      suggestionInput.id = suggestionId;
      suggestionInput.type = "datetime-local";
      suggestionInput.min = mexicoDateTimeValue();
      suggestionInput.required = true;
      const suggestButton = document.createElement("button");
      suggestButton.type = "button";
      suggestButton.textContent = "Enviar sugerencia";
      suggestButton.addEventListener("click", () => {
        saveAppointmentSuggestion(appointment.id, suggestionInput, suggestButton);
      });
      controls.append(suggestionLabel, suggestionInput, suggestButton);
    }

    if (appointment.status === "confirmed" || appointment.status === "pending" || appointment.status === "suggested") {
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "account-secondary-button";
      cancelButton.textContent = "Cancelar cita";
      cancelButton.addEventListener("click", () => {
        updateAppointmentStatus(appointment.id, {
          status: "cancelled",
          scheduled_at: null,
          suggested_at: null
        }, cancelButton);
      });
      controls.append(cancelButton);
    }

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
      .select("id, visitor_name, contact_phone, requested_at, scheduled_at, suggested_at, status")
      .order("requested_at", { ascending: true });

    if (error) throw error;
    if (requestVersion !== accessRequestVersion) return;

    if (isAdmin) {
      adminAppointments = data || [];
      renderAdminAgenda(adminAppointments);
    }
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

async function updateAppointmentStatus(appointmentId, values, saveButton) {
  saveButton.disabled = true;
  const requestVersion = accessRequestVersion;

  try {
    const { data, error } = await supabase
      .from("appointments")
      .update(values)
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

async function confirmAppointment(appointment, requestedTime, button) {
  button.disabled = true;
  const requestVersion = accessRequestVersion;

  try {
    if (requestedTime <= mexicoDateTimeValue()) {
      throw new Error("No se puede confirmar un horario que ya pasó.");
    }
    if (!(await checkAppointmentTimeAvailable(requestedTime, appointment.id))) {
      throw new Error("Ese horario ya está ocupado. Consulta la agenda y sugiere otra fecha y hora.");
    }

    await updateAppointmentStatus(appointment.id, {
      status: "confirmed",
      scheduled_at: requestedTime,
      suggested_at: null
    }, button);
  } catch (error) {
    if (requestVersion !== accessRequestVersion) return;
    console.error("No se pudo confirmar el horario solicitado.", error);
    setStatus(adminAppointmentsStatus, error.message || "No se pudo confirmar el horario.", true);
  } finally {
    button.disabled = false;
  }
}

async function saveAppointmentSuggestion(appointmentId, input, button) {
  const suggestedAt = input.value;
  if (!suggestedAt || suggestedAt <= mexicoDateTimeValue()) {
    setStatus(adminAppointmentsStatus, "Elige un día y horario futuros para la sugerencia.", true);
    return;
  }

  button.disabled = true;
  const requestVersion = accessRequestVersion;

  try {
    if (!(await checkAppointmentTimeAvailable(suggestedAt, appointmentId))) {
      throw new Error("Ese horario ya está ocupado. Consulta la agenda y elige otro.");
    }
    await updateAppointmentStatus(appointmentId, {
      status: "suggested",
      scheduled_at: null,
      suggested_at: suggestedAt
    }, button);
  } catch (error) {
    if (requestVersion !== accessRequestVersion) return;
    console.error("No se pudo guardar la sugerencia de horario.", error);
    setStatus(adminAppointmentsStatus, error.message || "No se pudo guardar la sugerencia.", true);
  } finally {
    button.disabled = false;
  }
}

appointmentRequestedAt.min = mexicoDateTimeValue();
adminAgendaDate.value = mexicoDateTimeValue().slice(0, 10);
adminAgendaDate.addEventListener("change", () => renderAdminAgenda(adminAppointments));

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
