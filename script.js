const dropdownButton = document.querySelector(".dropdown-button");
const dropdownOptions = document.querySelector(".dropdown-options");
const dropdownCategoryButtons = Array.from(document.querySelectorAll(".dropdown-category-button"));

function closeDropdown() {
  dropdownButton.setAttribute("aria-expanded", "false");
  dropdownOptions.classList.remove("open");
  dropdownCategoryButtons.forEach((button) => {
    button.setAttribute("aria-expanded", "false");
  });
}

dropdownButton.addEventListener("click", () => {
  const isOpen = dropdownButton.getAttribute("aria-expanded") === "true";
  if (isOpen) {
    closeDropdown();
  } else {
    dropdownButton.setAttribute("aria-expanded", "true");
    dropdownOptions.classList.add("open");
  }
});

dropdownCategoryButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const shouldExpand = button.getAttribute("aria-expanded") !== "true";
    dropdownCategoryButtons.forEach((categoryButton) => {
      categoryButton.setAttribute("aria-expanded", "false");
    });
    button.setAttribute("aria-expanded", String(shouldExpand));
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".menu-dropdown")) {
    closeDropdown();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeDropdown();
    dropdownButton.focus();
  }
});

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", () => {
    closeDropdown();
  });
});

const appShell = document.querySelector(".app-shell");
const homeReturnButton = document.querySelector("#home-return");
const accountMenuContainer = document.querySelector(".account-menu-container");
const accountDropdown = document.querySelector("#account-menu");
let previousScrollY = window.scrollY;
let scrollUpdatePending = false;

function updateScrollControlVisibility() {
  scrollUpdatePending = false;
  const currentScrollY = window.scrollY;
  const scrollDelta = currentScrollY - previousScrollY;
  const activeElement = document.activeElement;
  const keyboardControlFocus = activeElement
    && activeElement.matches(":focus-visible")
    && (accountMenuContainer.contains(activeElement) || activeElement === homeReturnButton);

  if (currentScrollY <= 48 || scrollDelta < -4 || !accountDropdown.hidden || keyboardControlFocus) {
    document.body.classList.remove("scroll-controls-hidden");
  } else if (scrollDelta > 4) {
    document.body.classList.add("scroll-controls-hidden");
  }

  previousScrollY = currentScrollY;
}

window.addEventListener("scroll", () => {
  if (scrollUpdatePending) return;
  scrollUpdatePending = true;
  window.requestAnimationFrame(updateScrollControlVisibility);
}, { passive: true });

function refreshImageParallax() {
  if (window.ScrollTrigger) {
    window.requestAnimationFrame(() => window.ScrollTrigger.refresh());
  }
}

function initializeImageParallax() {
  const { gsap: gsapLibrary, ScrollTrigger: scrollTriggerPlugin } = window;
  if (!gsapLibrary || !scrollTriggerPlugin) {
    console.error("No se pudo cargar GSAP y ScrollTrigger; el efecto parallax de imágenes no está disponible.");
    return;
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  gsapLibrary.registerPlugin(scrollTriggerPlugin);
  const images = gsapLibrary.utils.toArray(
    ".presentation img, .document-image img, .document-resource img"
  );

  images.forEach((image) => {
    gsapLibrary.fromTo(
      image,
      { "--parallax-scale": 1, "--parallax-y": "14px" },
      {
        "--parallax-scale": 1.035,
        "--parallax-y": "-14px",
        ease: "none",
        scrollTrigger: {
          trigger: image,
          start: "top bottom",
          end: "bottom top",
          scrub: 0.5
        }
      }
    );
    image.addEventListener("load", refreshImageParallax, { once: true });
  });

  const floatingElements = gsapLibrary.utils.toArray(
    ".document-image, .document-resource, .objective-card, .step-card, .alarm-card"
  );

  floatingElements.forEach((element) => {
    gsapLibrary.fromTo(
      element,
      { y: 28, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.7,
        ease: "power2.out",
        scrollTrigger: {
          trigger: element,
          start: "top 90%",
          toggleActions: "play none none reverse"
        }
      }
    );
  });

  const floatingText = gsapLibrary.utils.toArray(
    ".app-shell > section:not(.presentation) .section-heading, " +
      ".app-shell > section:not(.presentation) .subsection-title, " +
      ".app-shell > section:not(.presentation) > p, " +
      ".app-shell > section:not(.presentation) > ul, " +
      ".app-shell > section:not(.presentation) > ol, " +
      ".app-shell > section:not(.presentation) > .table-wrap"
  );

  floatingText.forEach((element) => {
    gsapLibrary.fromTo(
      element,
      { y: 18, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.65,
        ease: "power2.out",
        scrollTrigger: {
          trigger: element,
          start: "top 92%",
          toggleActions: "play none none reverse"
        }
      }
    );
  });
}

function initializeHeroTitleWaveMotion() {
  const { gsap: gsapLibrary, ScrollTrigger: scrollTriggerPlugin } = window;
  const heading = document.querySelector(".hero h1");

  if (
    !heading ||
    !gsapLibrary ||
    !scrollTriggerPlugin ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    heading.children.length > 0
  ) {
    return;
  }

  const text = heading.textContent;
  if (!text.trim()) {
    return;
  }

  if (!heading.hasAttribute("aria-label")) {
    heading.setAttribute("aria-label", text);
  }
  heading.classList.add("hero-title-split");

  const tokens = text.match(/\s+|[^\s]+/gu) || [];
  let characterIndex = 0;
  const fragment = document.createDocumentFragment();

  tokens.forEach((token) => {
    if (/^\s+$/u.test(token)) {
      fragment.append(document.createTextNode(token));
      return;
    }

    const word = document.createElement("span");
    word.className = "wave-title-word";

    Array.from(token).forEach((character) => {
      const characterElement = document.createElement("span");
      characterElement.className = "wave-title-character";
      characterElement.setAttribute("aria-hidden", "true");
      characterElement.style.setProperty("--wave-index", String(characterIndex));
      characterElement.textContent = character;
      word.append(characterElement);
      characterIndex += 1;
    });

    fragment.append(word);
  });

  heading.replaceChildren(fragment);
  scrollTriggerPlugin.create({
    trigger: heading,
    start: "top 90%",
    end: "bottom 10%",
    onToggle: (trigger) => {
      heading.classList.toggle("title-wave-active", trigger.isActive);
    }
  });
}

const babySections = [
  "cuidados-bebe",
  "preguntas-guia-materna",
  "como-amamantar",
  "como-amamantar-recursos",
  "dificultades-lactancia",
  "dificultades-lactancia-infografia",
  "extraccion-conservacion-leche",
  "extraccion-conservacion-infografia",
  "revision-posnatal",
  "revision-posnatal-infografia",
  "cuidados-recien-nacido-casa",
  "sueno-seguro",
  "senales-alarma-bebe"
];

const viewSectionIds = {
  vaginal: [
    "recuperacion-parto-vaginal",
    "recuperacion-parto-infografia",
    "episiotomia-desgarro",
    "episiotomia-desgarro-infografia"
  ],
  cesarea: ["herida-cesarea", "herida-cesarea-infografia"],
  bebe: ["cuidados-recien-nacido-casa", "sueno-seguro", "senales-alarma-bebe"],
  fuentes: ["referencias"],
  creadores: ["creadores"],
  "materiales-nuevos": ["materiales-nuevos"],
  cuenta: ["cuenta"],
  "admin-citas": ["admin-citas"],
  "agendar-cita": ["agendar-cita"]
};

const menuSectionIds = {
  "cuidados-mama": ["cuidados-mama", "preguntas-guia-materna"],
  "cuidados-bebe": babySections,
  "signos-alarma-madre": [
    "signos-alarma-madre",
    "signos-alarma-infografia",
    "preguntas-signos-alarma"
  ],
  "recuperacion-parto-vaginal": ["recuperacion-parto-vaginal", "recuperacion-parto-infografia"],
  "herida-cesarea": ["herida-cesarea", "herida-cesarea-infografia"],
  "episiotomia-desgarro": ["episiotomia-desgarro", "episiotomia-desgarro-infografia"],
  "cambios-puerperio": ["cambios-puerperio"],
  "dolor-indicaciones-alta": ["dolor-indicaciones-alta", "dolor-indicaciones-infografia"],
  "movilidad-actividades": ["movilidad-actividades", "movilidad-actividades-infografia"],
  "alimentacion-hidratacion": ["alimentacion-hidratacion", "alimentacion-hidratacion-infografia"],
  "bienestar-emocional": ["bienestar-emocional", "bienestar-emocional-infografia"],
  "materiales-nuevos": ["materiales-nuevos"],
  "como-amamantar": ["como-amamantar", "como-amamantar-recursos"],
  "dificultades-lactancia": ["dificultades-lactancia", "dificultades-lactancia-infografia"],
  "extraccion-conservacion-leche": [
    "extraccion-conservacion-leche",
    "extraccion-conservacion-infografia"
  ],
  "revision-posnatal": ["revision-posnatal", "revision-posnatal-infografia"],
  "anticoncepcion-salud-sexual": ["anticoncepcion-salud-sexual"],
  "cuidados-recien-nacido-casa": ["cuidados-recien-nacido-casa"],
  "sueno-seguro": ["sueno-seguro"],
  "senales-alarma-bebe": ["senales-alarma-bebe"]
};

function resolveContentSections(sectionIds) {
  const contentSections = Array.from(document.querySelectorAll(
    ".app-shell > section:not(.presentation), #published-resource-sections > section"
  ));
  return sectionIds.map((id) => {
    const section = contentSections.find((candidate) => candidate.id === id);
    if (!section) {
      throw new Error(`No se encontró la sección de contenido "${id}".`);
    }
    return section;
  });
}

function showContentSections(sectionIds, focusTarget) {
  const selectedSections = new Set(resolveContentSections(sectionIds));
  document.querySelectorAll(".app-shell > section:not(.presentation), #published-resource-sections > section").forEach((section) => {
    section.hidden = !selectedSections.has(section);
  });
  appShell.classList.add("content-view");
  closeDropdown();
  refreshImageParallax();
  const containingDetails = focusTarget && focusTarget.closest("details");
  if (containingDetails) {
    containingDetails.open = true;
  }
  (focusTarget || selectedSections.values().next().value).scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function showHomePage() {
  document.querySelectorAll(".app-shell > section:not(.presentation), #published-resource-sections > section").forEach((section) => {
    section.hidden = true;
  });
  appShell.classList.remove("content-view");
  closeDropdown();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".app-shell > section:not(.presentation), #published-resource-sections > section").forEach((section) => {
  section.hidden = true;
});

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();
    const sectionIds = viewSectionIds[button.dataset.view];
    if (!sectionIds) {
      console.error(`No se encontró la vista "${button.dataset.view}".`);
      return;
    }
    showContentSections(sectionIds);
  });
});

document.querySelector(".menu").addEventListener("click", (event) => {
  const link = event.target.closest("a[data-published-resource]");
  if (!link) return;

  event.preventDefault();
  const targetId = link.getAttribute("href").slice(1);
  const target = document.getElementById(targetId);
  const targetSection = target && target.closest("section");

  if (!targetSection) {
    console.error(`No se encontró la sección del material publicado "#${targetId}".`);
    return;
  }

  showContentSections([targetSection.id], target);
});

dropdownOptions.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;

  event.preventDefault();
  const targetId = link.getAttribute("href").slice(1);
  const target = document.getElementById(targetId);
  const targetSection = target && target.closest("section");

  if (!target || !targetSection) {
    console.error(`No se encontró el destino del menú "#${targetId}".`);
    return;
  }

  showContentSections(menuSectionIds[targetId] || [targetSection.id], target);
});

homeReturnButton.addEventListener("click", showHomePage);

if (window.location.hash) {
  const targetId = window.location.hash.slice(1);
  const target = document.getElementById(targetId);
  const targetSection = target && target.closest("section");
  if (target && targetSection) {
    showContentSections(menuSectionIds[targetId] || [targetSection.id], target);
  }
}

function synchronizeDetails(selector) {
  document.querySelectorAll(selector).forEach((group) => {
    const cards = group.querySelectorAll("details");

    cards.forEach((card) => {
      card.querySelector("summary").addEventListener("click", (event) => {
        event.preventDefault();
        const shouldOpen = !card.open;

        cards.forEach((otherCard) => {
          otherCard.open = shouldOpen;
        });
      });
    });
  });
}

synchronizeDetails(".food-access-grid");
synchronizeDetails("#revision-posnatal .alarm-grid");
synchronizeDetails("#cuidados-recien-nacido-casa .alarm-grid");
synchronizeDetails("#sueno-seguro .alarm-grid");

initializeImageParallax();
initializeHeroTitleWaveMotion();
document.addEventListener("toggle", refreshImageParallax, true);

function initializeSlideViewer(selector, slides) {
  const presentation = document.querySelector(selector);
  if (!presentation) return;

  const slideImage = presentation.querySelector(".slide-viewer-image");
  const imageButton = presentation.querySelector(".slide-image-button");
  const previousButton = presentation.querySelector(".slide-viewer-previous");
  const nextButton = presentation.querySelector(".slide-viewer-next");
  const slideNumber = presentation.querySelector(".slide-viewer-number");
  let currentSlide = 0;

  function showSlide(index) {
    currentSlide = index;
    slideImage.src = slides[currentSlide].src;
    slideImage.alt = slides[currentSlide].alt;
    slideNumber.textContent = String(currentSlide + 1);
    previousButton.disabled = currentSlide === 0;
    nextButton.disabled = currentSlide === slides.length - 1;
    imageButton.disabled = currentSlide === slides.length - 1;
  }

  previousButton.addEventListener("click", () => {
    if (currentSlide > 0) {
      showSlide(currentSlide - 1);
    }
  });

  function advanceSlide() {
    if (currentSlide < slides.length - 1) {
      showSlide(currentSlide + 1);
    }
  }

  nextButton.addEventListener("click", advanceSlide);
  imageButton.addEventListener("click", advanceSlide);
  showSlide(currentSlide);
}

initializeSlideViewer("#amamantar-presentation", [
  { src: "tema%2011/diapositivas/diapositiva-01.png", alt: "Diapositiva 1: ¿Cómo amamantar?" },
  { src: "tema%2011/diapositivas/diapositiva-02.png", alt: "Diapositiva 2: ¿Qué es la lactancia materna?" },
  { src: "tema%2011/diapositivas/diapositiva-03.png", alt: "Diapositiva 3: beneficios de la lactancia para el bebé y la madre" },
  { src: "tema%2011/diapositivas/diapositiva-04.png", alt: "Diapositiva 4: señales de hambre del recién nacido" },
  { src: "tema%2011/diapositivas/diapositiva-05.png", alt: "Diapositiva 5: cómo dar una buena lactancia" },
  { src: "tema%2011/diapositivas/diapositiva-06.png", alt: "Diapositiva 6: posiciones para lactar" },
  { src: "tema%2011/diapositivas/diapositiva-07.png", alt: "Diapositiva 7: muchas gracias" }
]);

initializeSlideViewer("#cuidados-recien-nacido-presentation", [
  { src: "tema%2016/diapositivas/diapositiva-01.png", alt: "Diapositiva 1: Cuidados en casa para mamá y bebé" },
  { src: "tema%2016/diapositivas/diapositiva-02.png", alt: "Diapositiva 2: Educación a la familia sobre cuidados neonatales" },
  { src: "tema%2016/diapositivas/diapositiva-03.png", alt: "Diapositiva 3: Higiene de manos para prevenir infecciones" },
  { src: "tema%2016/diapositivas/diapositiva-04.png", alt: "Diapositiva 4: Cambio de pañal y cuidado de mamá" },
  { src: "tema%2016/diapositivas/diapositiva-05.png", alt: "Diapositiva 5: Lactancia y revisiones del bebé" },
  { src: "tema%2016/diapositivas/diapositiva-06.png", alt: "Diapositiva 6: Cierre sobre cuidados en casa" }
]);

document.querySelectorAll(".comprehension-card").forEach((card) => {
  const buttons = card.querySelectorAll(".answer-button");
  const feedback = card.querySelector(".answer-feedback");

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const isCorrect = button.dataset.correct === "true";

      buttons.forEach((option) => {
        option.disabled = true;
        if (option.dataset.correct === "true") {
          option.classList.add("correct");
        }
      });

      if (isCorrect) {
        feedback.textContent = "¡Correcto! Esa es la respuesta adecuada.";
        button.classList.remove("incorrect");
      } else {
        button.classList.add("incorrect");
        feedback.textContent = "Respuesta incorrecta. El recuadro de color verde es la respuesta correcta.";
      }
    });
  });
});

const routeButton = document.querySelector("#calculate-route");
const routeStatus = document.querySelector("#route-status");

if (routeButton && routeStatus) {
  routeButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
      routeStatus.textContent = "Tu navegador no permite obtener la ubicación.";
      routeStatus.hidden = false;
      return;
    }

    const routeWindow = window.open("about:blank", "_blank");
    if (!routeWindow) {
      routeStatus.textContent = "El navegador bloqueó la nueva pestaña. Permite las ventanas emergentes e inténtalo de nuevo.";
      routeStatus.hidden = false;
      return;
    }
    routeWindow.opener = null;

    routeButton.disabled = true;
    routeStatus.textContent = "Obteniendo tu ubicación...";
    routeStatus.hidden = false;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const routeUrl = `https://www.google.com/maps/dir/?api=1&origin=${latitude},${longitude}&destination=Hospital+General+Huixtla+Chiapas&travelmode=driving`;
        routeButton.disabled = false;
        routeWindow.location.replace(routeUrl);
        routeStatus.hidden = true;
      },
      (error) => {
        routeWindow.close();
        routeButton.disabled = false;
        routeStatus.textContent = error.code === error.PERMISSION_DENIED
          ? "Debes permitir el acceso a tu ubicación para calcular la ruta."
          : "No fue posible obtener tu ubicación. Verifica el GPS y vuelve a intentarlo.";
        routeStatus.hidden = false;
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 300000
      }
    );
  });
}
