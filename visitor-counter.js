import { supabase } from "./supabase-auth.js?v=appointments-1";

const visitorStorageKey = "mama-y-bebe-visitor-v1";
const visitorIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const visitorCounter = document.querySelector("#visitor-counter");
const visitorTotal = document.querySelector("#visitor-total");
const visitorStatus = document.querySelector("#visitor-counter-status");
const visitorWelcome = document.querySelector("#visitor-welcome");

function getVisitorRecord() {
  const storedRecord = window.localStorage.getItem(visitorStorageKey);

  if (storedRecord) {
    try {
      const record = JSON.parse(storedRecord);
      const hasValidId = visitorIdPattern.test(record.visitorId);
      const hasValidNumber = record.visitorNumber === null
        || (Number.isSafeInteger(record.visitorNumber) && record.visitorNumber > 0);

      if (hasValidId && hasValidNumber) return record;
      console.warn("El registro local del contador no es válido y se renovará.");
    } catch (error) {
      console.warn("No se pudo leer el registro local del contador y se renovará.", error);
    }
  }

  const record = {
    visitorId: window.crypto.randomUUID(),
    visitorNumber: null
  };
  window.localStorage.setItem(visitorStorageKey, JSON.stringify(record));
  return record;
}

function showVisitorWelcome(visitorNumber) {
  const formattedNumber = visitorNumber.toLocaleString("es-MX");
  visitorWelcome.textContent = `¡Eres la persona visitante número ${formattedNumber}!`;
  visitorWelcome.hidden = false;
  window.setTimeout(() => {
    visitorWelcome.hidden = true;
  }, 7000);
}

async function updateVisitorCounter() {
  try {
    const record = getVisitorRecord();
    const isFirstVisit = record.visitorNumber === null;
    const { data, error } = await supabase.rpc("register_site_visitor", {
      p_visitor_id: record.visitorId
    });

    if (error) throw error;

    const visitor = Array.isArray(data) ? data[0] : null;
    const visitorNumber = Number(visitor && visitor.visitor_number);
    const totalVisitors = Number(visitor && visitor.total_visitors);
    if (
      !Number.isSafeInteger(visitorNumber)
      || visitorNumber < 1
      || !Number.isSafeInteger(totalVisitors)
      || totalVisitors < visitorNumber
    ) {
      throw new Error("Supabase devolvió un contador de visitantes inválido.");
    }

    visitorTotal.textContent = totalVisitors.toLocaleString("es-MX");
    visitorStatus.hidden = true;
    visitorStatus.textContent = "";

    record.visitorNumber = visitorNumber;
    try {
      window.localStorage.setItem(visitorStorageKey, JSON.stringify(record));
    } catch (storageError) {
      console.error("No se pudo guardar el número de visitante en este navegador.", storageError);
      visitorStatus.textContent = "Este navegador podría contarse de nuevo en otra visita.";
      visitorStatus.hidden = false;
    }

    if (isFirstVisit) showVisitorWelcome(visitorNumber);
  } catch (error) {
    console.error("No se pudo actualizar el contador de visitantes.", error);
    visitorTotal.textContent = "—";
    visitorStatus.textContent = error && error.code === "PGRST202"
      ? "Activa el contador ejecutando el SQL de configuración en Supabase."
      : "No se pudo cargar el contador. Revisa la conexión con Supabase.";
    visitorStatus.hidden = false;
    visitorCounter.setAttribute("aria-label", "No se pudo cargar el contador de visitantes.");
  }
}

updateVisitorCounter();
