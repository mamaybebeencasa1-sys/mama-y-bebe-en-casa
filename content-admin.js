import { supabase } from "./supabase-auth.js?v=appointments-1";

const storageBucket = "public-resources";
const maximumFileSize = 20 * 1024 * 1024;
const allowedImageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"]
]);
const publicResourceStatus = document.querySelector("#public-resource-status");
const publicResourceList = document.querySelector("#public-resource-list");
const mainMenu = document.querySelector(".menu");
const publishedResourceSections = document.querySelector("#published-resource-sections");
const adminPanel = document.querySelector("#admin-resource-panel");
const adminStatus = document.querySelector("#resource-admin-status");
const adminResourceList = document.querySelector("#admin-resource-list");
const resourceForm = document.querySelector("#resource-form");
const resourceFormHeading = document.querySelector("#resource-form-heading");
const resourceTitle = document.querySelector("#resource-title");
const resourceContent = document.querySelector("#resource-content");
const resourceImage = document.querySelector("#resource-image");
const resourcePdf = document.querySelector("#resource-pdf");
const resourceVideo = document.querySelector("#resource-video");
const removeImage = document.querySelector("#remove-image");
const removePdf = document.querySelector("#remove-pdf");
const currentImageTools = document.querySelector("#current-image-tools");
const currentImageLink = document.querySelector("#current-image-link");
const currentPdfTools = document.querySelector("#current-pdf-tools");
const currentPdfLink = document.querySelector("#current-pdf-link");
const saveResourceButton = document.querySelector("#resource-save");
const cancelEditButton = document.querySelector("#resource-cancel-edit");
const deleteResourceButton = document.querySelector("#resource-delete");
let editingResource = null;
let resourceRows = [];

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.dataset.error = String(isError);
}

function getPublicFileUrl(path) {
  return supabase.storage.from(storageBucket).getPublicUrl(path).data.publicUrl;
}

function validateYouTubeUrl(value) {
  const trimmedValue = value.trim();
  if (!trimmedValue) return null;

  let url;
  try {
    url = new URL(trimmedValue);
  } catch {
    throw new Error("Escribe un enlace válido de YouTube.");
  }

  const allowedHosts = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"];
  if (url.protocol !== "https:" || !allowedHosts.includes(url.hostname.toLowerCase())) {
    throw new Error("El video debe ser un enlace HTTPS de YouTube.");
  }

  return url.toString();
}

function getYouTubeEmbedUrl(value) {
  const url = new URL(validateYouTubeUrl(value));
  let videoId = null;

  if (url.hostname.toLowerCase() === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0];
  } else if (url.pathname === "/watch") {
    videoId = url.searchParams.get("v");
  } else {
    const pathParts = url.pathname.split("/").filter(Boolean);
    if (["embed", "shorts", "live"].includes(pathParts[0])) {
      videoId = pathParts[1];
    }
  }

  return videoId && /^[\w-]{11}$/.test(videoId)
    ? `https://www.youtube.com/embed/${videoId}`
    : null;
}

function createResourceCard(resource) {
  const card = document.createElement("article");
  card.className = "resource-card";

  const heading = document.createElement("h3");
  heading.textContent = resource.title;
  card.append(heading);

  if (resource.image_path) {
    const image = document.createElement("img");
    image.src = getPublicFileUrl(resource.image_path);
    image.alt = resource.title;
    image.loading = "lazy";
    card.append(image);
  }

  const content = document.createElement("p");
  content.textContent = resource.content;
  card.append(content);

  if (resource.pdf_path) {
    const pdfLink = document.createElement("a");
    pdfLink.href = getPublicFileUrl(resource.pdf_path);
    pdfLink.target = "_blank";
    pdfLink.rel = "noopener";
    pdfLink.textContent = "Abrir documento PDF";
    card.append(pdfLink);
  }

  if (resource.youtube_url) {
    try {
      const videoLink = document.createElement("a");
      videoLink.href = validateYouTubeUrl(resource.youtube_url);
      videoLink.target = "_blank";
      videoLink.rel = "noopener";
      videoLink.textContent = "Ver video en YouTube";
      card.append(videoLink);
    } catch (error) {
      console.error("Se omitió un enlace de video no válido.", error);
    }
  }

  return card;
}

function createResourceSection(resource) {
  const section = document.createElement("section");
  section.className = "guide published-resource-section";
  section.id = `published-resource-${resource.id}`;
  section.hidden = true;

  const sectionHeading = document.createElement("div");
  sectionHeading.className = "section-heading";

  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = "Material de la comunidad";

  const heading = document.createElement("h2");
  heading.textContent = resource.title;
  sectionHeading.append(eyebrow, heading);
  section.append(sectionHeading);

  const card = document.createElement("article");
  card.className = "resource-card published-resource-card";

  const informationHeading = document.createElement("h3");
  informationHeading.textContent = "Información";
  card.append(informationHeading);

  const content = document.createElement("p");
  content.textContent = resource.content;
  card.append(content);

  if (resource.image_path) {
    const image = document.createElement("img");
    image.src = getPublicFileUrl(resource.image_path);
    image.alt = resource.title;
    image.loading = "lazy";
    card.append(image);
  }

  if (resource.pdf_path) {
    const pdfLink = document.createElement("a");
    pdfLink.className = "secondary-resource";
    pdfLink.href = getPublicFileUrl(resource.pdf_path);
    pdfLink.target = "_blank";
    pdfLink.rel = "noopener";
    pdfLink.textContent = "Abrir documento PDF";
    card.append(pdfLink);
  }

  if (resource.youtube_url) {
    try {
      const embedUrl = getYouTubeEmbedUrl(resource.youtube_url);
      if (embedUrl) {
        const videoHeading = document.createElement("h3");
        videoHeading.textContent = "Video";

        const videoWindow = document.createElement("div");
        videoWindow.className = "youtube-window";

        const iframe = document.createElement("iframe");
        iframe.src = embedUrl;
        iframe.title = `Video: ${resource.title}`;
        iframe.loading = "lazy";
        iframe.referrerPolicy = "strict-origin-when-cross-origin";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true;
        videoWindow.append(iframe);

        const videoLink = document.createElement("a");
        videoLink.className = "youtube-link";
        videoLink.href = validateYouTubeUrl(resource.youtube_url);
        videoLink.target = "_blank";
        videoLink.rel = "noopener";
        videoLink.textContent = "Abrir video en YouTube";

        card.append(videoHeading, videoWindow, videoLink);
      } else {
        console.error("Se omitió un enlace de video no compatible con la reproducción integrada.");
      }
    } catch (error) {
      console.error("Se omitió un enlace de video no válido.", error);
    }
  }

  section.append(card);
  return section;
}

function createResourceMenuButton(resource) {
  const menuButton = document.createElement("a");
  menuButton.className = "menu-button published-resource-menu-button";
  menuButton.href = `#published-resource-${resource.id}`;
  menuButton.dataset.publishedResource = "";

  const title = document.createElement("span");
  title.className = "published-resource-title";
  title.textContent = resource.title;

  const arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  arrow.classList.add("arrow");
  arrow.setAttribute("viewBox", "0 0 24 24");
  arrow.setAttribute("aria-hidden", "true");

  const arrowPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  arrowPath.setAttribute("d", "M9 5l7 7-7 7");
  arrow.append(arrowPath);
  menuButton.append(title, arrow);

  return menuButton;
}

function renderPublicResources(resources) {
  publicResourceList.replaceChildren();
  mainMenu.querySelectorAll(".published-resource-menu-button").forEach((button) => button.remove());
  publishedResourceSections.replaceChildren();

  if (resources.length === 0) {
    setStatus(publicResourceStatus, "Todavía no hay materiales publicados.");
    return;
  }

  resources.forEach((resource) => {
    publicResourceList.append(createResourceCard(resource));
    mainMenu.append(createResourceMenuButton(resource));
    publishedResourceSections.append(createResourceSection(resource));
  });

  setStatus(publicResourceStatus, `${resources.length} material${resources.length === 1 ? "" : "es"} publicado${resources.length === 1 ? "" : "s"}.`);

  const initialResourceLink = Array.from(mainMenu.querySelectorAll(".published-resource-menu-button"))
    .find((link) => link.hash === window.location.hash);
  if (initialResourceLink) initialResourceLink.click();
}

function renderAdminResources(resources) {
  adminResourceList.replaceChildren();

  if (resources.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.textContent = "Aún no has publicado materiales.";
    adminResourceList.append(emptyMessage);
    return;
  }

  resources.forEach((resource) => {
    const row = document.createElement("article");
    row.className = "resource-card admin-resource-row";

    const heading = document.createElement("h4");
    heading.textContent = resource.title;
    row.append(heading);

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Editar";
    editButton.addEventListener("click", () => beginEditingResource(resource));

    const actions = document.createElement("div");
    actions.className = "resource-card-actions";
    actions.append(editButton);
    row.append(actions);
    adminResourceList.append(row);
  });
}

async function loadResources() {
  setStatus(publicResourceStatus, "Cargando materiales...");
  const { data, error } = await supabase
    .from("resources")
    .select("id, title, content, image_path, pdf_path, youtube_url, updated_at")
    .order("updated_at", { ascending: false });

  if (error) throw error;
  resourceRows = data || [];
  renderPublicResources(resourceRows);
  if (!adminPanel.hidden) {
    renderAdminResources(resourceRows);
  }
}

function beginEditingResource(resource) {
  editingResource = resource;
  resourceFormHeading.textContent = "Editar material";
  resourceTitle.value = resource.title;
  resourceContent.value = resource.content;
  resourceVideo.value = resource.youtube_url || "";
  resourceImage.value = "";
  resourcePdf.value = "";
  removeImage.checked = false;
  removePdf.checked = false;

  currentImageTools.hidden = !resource.image_path;
  if (resource.image_path) currentImageLink.href = getPublicFileUrl(resource.image_path);
  currentPdfTools.hidden = !resource.pdf_path;
  if (resource.pdf_path) currentPdfLink.href = getPublicFileUrl(resource.pdf_path);

  saveResourceButton.textContent = "Guardar cambios";
  cancelEditButton.hidden = false;
  deleteResourceButton.hidden = false;
  setStatus(adminStatus, "Editando material.");
  resourceForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetResourceForm() {
  editingResource = null;
  resourceForm.reset();
  resourceFormHeading.textContent = "Agregar material";
  saveResourceButton.textContent = "Publicar material";
  cancelEditButton.hidden = true;
  deleteResourceButton.hidden = true;
  currentImageTools.hidden = true;
  currentPdfTools.hidden = true;
}

async function deleteResource(resource, button) {
  if (!window.confirm(`¿Eliminar el material "${resource.title}"? Esta acción no se puede deshacer.`)) return;

  button.disabled = true;
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      throw new Error("Inicia sesión con una cuenta administradora para eliminar materiales.");
    }

    const { data: deletedResource, error } = await supabase
      .from("resources")
      .delete()
      .eq("id", resource.id)
      .select("id")
      .single();
    if (error) throw error;
    if (!deletedResource) throw new Error("No se encontró el material para eliminar.");

    if (editingResource?.id === resource.id) {
      resetResourceForm();
    }

    let cleanupError = null;
    try {
      cleanupError = await removeUploadedFiles([resource.image_path, resource.pdf_path].filter(Boolean));
    } catch (error) {
      cleanupError = error;
    }

    try {
      await loadResources();
    } catch (error) {
      console.error("El material se eliminó, pero no se pudo actualizar la lista.", error);
      setStatus(adminStatus, "El material se eliminó, pero no se pudo actualizar la lista.", true);
      return;
    }

    if (cleanupError) {
      console.error("El material se eliminó, pero no se pudieron retirar sus archivos.", cleanupError);
      setStatus(adminStatus, "Material eliminado; no se pudieron retirar sus archivos del almacenamiento.", true);
    } else {
      setStatus(adminStatus, "Material eliminado correctamente.");
    }
  } catch (error) {
    console.error("No se pudo eliminar el material.", error);
    setStatus(adminStatus, error.message || "No se pudo eliminar el material.", true);
  } finally {
    button.disabled = false;
  }
}

function validateFile(file, acceptedTypes, kind) {
  if (!file) return;
  if (!acceptedTypes.has(file.type)) {
    throw new Error(`El archivo de ${kind} tiene un formato no permitido.`);
  }
  if (file.size === 0 || file.size > maximumFileSize) {
    throw new Error(`El archivo de ${kind} debe pesar entre 1 byte y 20 MB.`);
  }
}

async function uploadFile(resourceId, file, extension) {
  const path = `${resourceId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(storageBucket)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });

  if (error) throw error;
  return path;
}

async function removeUploadedFiles(paths) {
  if (paths.length === 0) return null;
  const { error } = await supabase.storage.from(storageBucket).remove(paths);
  return error;
}

resourceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveResourceButton.disabled = true;
  cancelEditButton.disabled = true;

  const uploadedPaths = [];
  let resourceSaved = false;

  try {
    const title = resourceTitle.value.trim();
    const content = resourceContent.value.trim();
    const youtubeUrl = validateYouTubeUrl(resourceVideo.value);
    const imageFile = resourceImage.files[0];
    const pdfFile = resourcePdf.files[0];

    if (!title || !content) {
      throw new Error("Escribe un título y la información del material.");
    }

    validateFile(imageFile, allowedImageTypes, "imagen");
    validateFile(pdfFile, new Set(["application/pdf"]), "PDF");

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      throw new Error("Inicia sesión con una cuenta administradora para publicar.");
    }

    const resourceId = editingResource ? editingResource.id : crypto.randomUUID();
    let imagePath = editingResource ? editingResource.image_path : null;
    let pdfPath = editingResource ? editingResource.pdf_path : null;

    if (removeImage.checked) imagePath = null;
    if (removePdf.checked) pdfPath = null;

    if (imageFile) {
      imagePath = await uploadFile(resourceId, imageFile, allowedImageTypes.get(imageFile.type));
      uploadedPaths.push(imagePath);
    }
    if (pdfFile) {
      pdfPath = await uploadFile(resourceId, pdfFile, "pdf");
      uploadedPaths.push(pdfPath);
    }

    const payload = {
      title,
      content,
      image_path: imagePath,
      pdf_path: pdfPath,
      youtube_url: youtubeUrl,
      updated_at: new Date().toISOString()
    };

    const result = editingResource
      ? await supabase.from("resources").update(payload).eq("id", resourceId).select("id").single()
      : await supabase.from("resources").insert({
        id: resourceId,
        ...payload,
        created_by: sessionData.session.user.id
      }).select("id").single();

    if (result.error) throw result.error;
    resourceSaved = true;

    const obsoletePaths = [];
    if (editingResource?.image_path && editingResource.image_path !== imagePath) {
      obsoletePaths.push(editingResource.image_path);
    }
    if (editingResource?.pdf_path && editingResource.pdf_path !== pdfPath) {
      obsoletePaths.push(editingResource.pdf_path);
    }

    let cleanupError = null;
    try {
      cleanupError = await removeUploadedFiles(obsoletePaths);
    } catch (error) {
      cleanupError = error;
    }

    resetResourceForm();
    try {
      await loadResources();
    } catch (error) {
      console.error("El material se guardó, pero no se pudo actualizar la lista.", error);
      setStatus(publicResourceStatus, "El material se guardó, pero no se pudo actualizar la lista.", true);
    }

    if (cleanupError) {
      console.error("El material se guardó, pero no se pudo retirar un archivo reemplazado.", cleanupError);
      setStatus(adminStatus, "Material guardado; no se pudo retirar un archivo anterior del almacenamiento.", true);
    } else {
      setStatus(adminStatus, "Material publicado correctamente.");
    }
  } catch (error) {
    console.error("No se pudo guardar el material.", error);
    let message = error.message || "No se pudo guardar el material.";

    if (!resourceSaved) {
      let cleanupError = null;
      try {
        cleanupError = await removeUploadedFiles(uploadedPaths);
      } catch (cleanupFailure) {
        cleanupError = cleanupFailure;
      }

      if (cleanupError) {
        console.error("No se pudieron limpiar los archivos de una publicación fallida.", cleanupError);
        message += " Además, no se pudieron limpiar los archivos temporales.";
      }
    }

    setStatus(adminStatus, message, true);
  } finally {
    saveResourceButton.disabled = false;
    cancelEditButton.disabled = false;
  }
});

cancelEditButton.addEventListener("click", () => {
  resetResourceForm();
  setStatus(adminStatus, "Edición cancelada.");
});

deleteResourceButton.addEventListener("click", () => {
  if (editingResource) {
    deleteResource(editingResource, deleteResourceButton);
  }
});

async function refreshAdminAccess() {
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;

    if (!sessionData.session) {
      adminPanel.hidden = true;
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", sessionData.session.user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    adminPanel.hidden = profile?.role !== "admin";
    if (profile?.role === "admin") {
      renderAdminResources(resourceRows);
    }
  } catch (error) {
    adminPanel.hidden = true;
    console.error("No se pudo verificar el acceso de administrador.", error);
    setStatus(adminStatus, "No se pudo verificar el permiso de administrador.", true);
  }
}

supabase.auth.onAuthStateChange(() => {
  window.setTimeout(() => {
    refreshAdminAccess();
  }, 0);
});

loadResources().catch((error) => {
  console.error("No se pudieron cargar los materiales.", error);
  setStatus(publicResourceStatus, "No se pudieron cargar los materiales. Inténtalo más tarde.", true);
});
refreshAdminAccess();
