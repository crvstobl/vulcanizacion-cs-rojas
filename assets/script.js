const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
const navClose = document.getElementById('navClose');

if (navToggle && navLinks && navClose) {
  const menuMedia = window.matchMedia('(max-width: 960px)');

  function setMenuOpen(open, returnFocus = false) {
    navLinks.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-open', open);
    if (open) navClose.focus();
    else if (returnFocus) navToggle.focus();
  }

  navToggle.addEventListener('click', () => setMenuOpen(!navLinks.classList.contains('is-open')));
  navClose.addEventListener('click', () => setMenuOpen(false, true));
  navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenuOpen(false)));
  document.addEventListener('click', event => {
    if (!navLinks.classList.contains('is-open')) return;
    if (navLinks.contains(event.target) || navToggle.contains(event.target)) return;
    setMenuOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (!navLinks.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
      setMenuOpen(false, true);
    } else if (event.key === 'Tab') {
      // Mantiene el foco dentro del menú mientras está abierto.
      const items = [...navLinks.querySelectorAll('a[href], button')];
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  // Si se agranda la ventana con el menú abierto, se libera el scroll.
  menuMedia.addEventListener?.('change', event => { if (!event.matches) setMenuOpen(false); });
}

let shop = {};
try {
  shop = JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent || '{}');
} catch {
  shop = {};
}
// Ubicaciones: salen del JSON-LD de cada página. Ambas están en Macul, por eso el id interno NO puede salir de
// addressLocality (se repetiría). Se usa "identifier" (único por dirección) y el nombre visible es la dirección.
const branches = (shop.department || []).map(department => {
  // El id interno sale de "identifier" (único por dirección); el nombre visible es la dirección.
  const name = department.address.streetAddress;
  const place = name + ', ' + department.address.addressLocality;
  const phone = department.telephone;
  const id = department.identifier;
  return {
    id, name, place, phone: 'tel:' + phone, whatsapp: 'https://wa.me/' + phone.slice(1),
    hours: department.openingHoursSpecification
  };
}).filter(branch => branch.id);
const storageKey = 'cs-rojas.sucursal';
const switcher = document.querySelector('.branch-switch');
const switchButtons = document.querySelectorAll('[data-select-branch]');
const panels = document.querySelectorAll('[data-branch-panel]');
const shortcuts = document.querySelectorAll('[data-branch-action]');
const branchField = document.querySelector('select[name="sucursal"]');
let selected = null;

function readSelection() {
  try {
    return branches.find(branch => branch.id === sessionStorage.getItem(storageKey)) || null;
  } catch {
    return null;
  }
}

function showSelection(branch) {
  selected = branch;
  const displayed = branch || branches[0];
  if (!displayed) return;
  switchButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.selectBranch === displayed.id));
  });
  panels.forEach(panel => { panel.hidden = panel.dataset.branchPanel !== displayed.id; });
  if (branchField) branchField.value = branch ? branch.id : '';

  shortcuts.forEach(link => {
    const channel = link.dataset.branchAction;
    const isChat = channel === 'whatsapp';
    // WhatsApp: SIEMPRE se muestra el menú para elegir ubicación (el botón flotante ya no envía directo a la
    // última elegida). Llamar sí recuerda la ubicación elegida.
    const direct = Boolean(branch) && !isChat;
    const verb = 'Llamar a ';
    link.href = direct ? branch[channel] : 'index.html#sucursales';
    const label = direct ? verb + branch.name : 'Elegir sucursal para ' + (isChat ? 'escribir por WhatsApp' : 'llamar');
    link.setAttribute('aria-label', label);
    link.title = label;
    link.removeAttribute('target');
    link.removeAttribute('rel');
  });
}

function chooseBranch(id) {
  const branch = branches.find(item => item.id === id) || null;
  try {
    if (branch) sessionStorage.setItem(storageKey, branch.id);
    else sessionStorage.removeItem(storageKey);
  } catch {
    // La elección sigue funcionando en esta página si el navegador bloquea el almacenamiento.
  }
  showSelection(branch);
  updateStatus();
}

showSelection(readSelection());
if (switcher) {
  switcher.hidden = false;
  switcher.closest('.branch-picker').classList.add('is-interactive');
  switchButtons.forEach(button => {
    button.addEventListener('click', () => chooseBranch(button.dataset.selectBranch));
  });
}
const picker = document.getElementById('sucursales');
if (picker && 'IntersectionObserver' in window) {
  const float = document.querySelector('.whatsapp-float');
  const pickerObserver = new IntersectionObserver(([entry]) => {
    float?.classList.toggle('is-near-picker', entry.isIntersecting);
  });
  pickerObserver.observe(picker);
}

if (branchField) branchField.addEventListener('change', () => chooseBranch(branchField.value));
document.querySelectorAll('.branch-panel, .branch').forEach(panel => {
  const telLink = panel.querySelector('a[href^="tel:"]');
  const branch = branches.find(item => item.phone === telLink?.getAttribute('href'));
  if (branch) {
    panel.querySelectorAll('a').forEach(link => link.addEventListener('click', () => chooseBranch(branch.id)));
  }
});
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    showSelection(readSelection());
    updateStatus();
  }
});

const branchDialog = document.createElement('dialog');
if (typeof branchDialog.showModal === 'function') {
  branchDialog.className = 'branch-dialog';
  branchDialog.setAttribute('aria-labelledby', 'dialog-title');
  const heading = document.createElement('h2');
  heading.id = 'dialog-title';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'branch-dialog__close';
  closeButton.textContent = '×';
  closeButton.setAttribute('aria-label', 'Cerrar');
  closeButton.addEventListener('click', () => branchDialog.close());
  const options = document.createElement('div');
  options.className = 'branch-dialog__list';
  branchDialog.append(heading, closeButton, options);
  document.body.append(branchDialog);

  shortcuts.forEach(shortcut => shortcut.addEventListener('click', event => {
    const channel = shortcut.dataset.branchAction;
    const isChat = channel === 'whatsapp';
    // Sin datos de ubicaciones en la página (ej. 404.html) no hay menú: el enlace lleva a index.html#sucursales.
    if (!branches.length) return;
    // WhatsApp siempre abre el menú; llamar solo si todavía no hay una ubicación elegida.
    if ((selected && !isChat) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    heading.textContent = isChat ? '¿A qué sucursal de Macul quieres escribir?' : '¿A qué sucursal de Macul quieres llamar?';
    options.replaceChildren();
    branches.forEach(branch => {
      const link = document.createElement('a');
      link.href = branch[channel];
      if (isChat) {
        link.target = '_blank';
        link.rel = 'noopener';
      } else {
        link.dataset.callBranch = branch.id;
      }
      link.textContent = branch.name;
      link.addEventListener('click', () => {
        chooseBranch(branch.id);
        branchDialog.close();
      });
      options.append(link);
    });
    updateStatus();
    branchDialog.showModal();
    (options.querySelector('a[href]') || closeButton).focus();
  }));
  branchDialog.addEventListener('click', event => {
    if (event.target !== branchDialog) return;
    const bounds = branchDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) branchDialog.close();
  });
}

function enableWhatsAppForm(form, makeMessage) {
  form.hidden = false;
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const branch = branches.find(item => item.id === form.elements.sucursal.value);
    if (!branch) return;
    const message = makeMessage(branch);
    if (!message) return;
    chooseBranch(branch.id);
    const url = new URL(branch.whatsapp);
    url.searchParams.set('text', message);
    window.location.assign(url.href);
  });
}

function readRequiredText(field, prompt) {
  const value = field.value.trim();
  if (!value) {
    field.setCustomValidity(prompt);
    field.reportValidity();
    field.setCustomValidity('');
  }
  return value;
}

const contactForm = document.getElementById('contactForm');
if (contactForm) {
  enableWhatsAppForm(contactForm, branch => {
    const detail = readRequiredText(contactForm.elements.mensaje, 'Cuéntanos qué necesitas.');
    if (!detail) return '';
    const lines = ['Hola, quiero consultar en ' + branch.place + '.', detail];
    const phone = contactForm.elements.telefono.value.trim();
    if (phone) lines.push('Me pueden llamar al ' + phone + '.');
    return lines.join('\n');
  });
}

const quoteForm = document.getElementById('quoteForm');
if (quoteForm) {
  const sizeField = quoteForm.elements.medida;
  const photoOption = quoteForm.elements.foto;
  const photoHint = document.getElementById('photo-hint');
  function showQuoteMode() {
    sizeField.required = !photoOption.checked;
    sizeField.disabled = photoOption.checked;
    sizeField.closest('.field').hidden = photoOption.checked;
    photoHint.hidden = !photoOption.checked;
  }
  showQuoteMode();
  photoOption.addEventListener('change', showQuoteMode);
  window.addEventListener('pageshow', showQuoteMode);

  enableWhatsAppForm(quoteForm, branch => {
    if (photoOption.checked) {
      return 'Hola, quiero consultar disponibilidad de un neumático en ' + branch.place +
        '. Les enviaré una foto del costado. ¿Lo tienen disponible?';
    }
    const size = readRequiredText(sizeField, 'Escribe la medida o elige enviar una foto.');
    if (!size) return '';
    return 'Hola, quiero consultar disponibilidad de neumáticos ' + size + ' en ' + branch.place + '.';
  });
}

const santiagoClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Santiago', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dayNames = ['el domingo', 'el lunes', 'el martes', 'el miércoles', 'el jueves', 'el viernes', 'el sábado'];

function openingStatus(hours, today, time) {
  for (let offset = 0; offset <= 7; offset++) {
    const day = (today + offset) % 7;
    const periods = hours.filter(period => [period.dayOfWeek].flat().includes(weekdays[day]))
      .sort((a, b) => a.opens.localeCompare(b.opens));
    for (const { opens, closes } of periods) {
      if (offset === 0 && time >= closes) continue;
      if (offset === 0 && time >= opens) {
        return { open: true, label: 'Abierto hasta las ' + closes.replace(/^0/, '') };
      }
      const when = offset === 0 ? 'hoy' : offset === 1 ? 'mañana' : dayNames[day];
      return { open: false, label: 'Cerrado · abre ' + when + ' a las ' + opens.replace(/^0/, '') };
    }
  }
  return { open: false, label: 'Cerrado' };
}

function updateCallAvailability(states) {
  document.querySelectorAll('[data-call-branch], [data-branch-action="phone"]').forEach(link => {
    const branch = branches.find(item => item.id === link.dataset.callBranch) || selected;
    const open = branch ? states.get(branch.id).open : branches.some(item => states.get(item.id).open);
    const label = branch ? 'Llamar a ' + branch.name : 'Elegir sucursal para llamar';
    const closedLabel = label + '. Fuera del horario de atención. ' +
      (branch ? states.get(branch.id).label + '. ' : '') + 'Puedes escribir por WhatsApp.';

    link.setAttribute('aria-label', open ? label : closedLabel);
    link.title = open ? label : closedLabel;
    link.href = branch ? branch.phone : 'index.html#sucursales';
    if (open) link.removeAttribute('aria-disabled');
    else link.setAttribute('aria-disabled', 'true');
    const text = link.querySelector('[data-call-label]');
    if (text) text.textContent = open ? text.dataset.callLabel : 'Fuera de horario';
  });

  document.querySelectorAll('[data-call-notice]').forEach(note => {
    const branchId = note.dataset.callNotice || selected?.id;
    note.hidden = branchId ? states.get(branchId).open : branches.every(branch => states.get(branch.id).open);
  });
}

function updateStatus() {
  if (!branches.length) return;
  const parts = Object.fromEntries(santiagoClock.formatToParts(new Date()).map(part => [part.type, part.value]));
  const day = weekdays.indexOf(parts.weekday);
  const time = parts.hour + ':' + parts.minute;
  let headerOpen = false;
  const states = new Map();
  branches.forEach(branch => {
    const state = openingStatus(branch.hours, day, time);
    states.set(branch.id, state);
    const element = document.getElementById('horario-' + branch.id);
    if (element) {
      element.dataset.open = String(state.open);
      element.textContent = state.label;
    }
    if (state.open && (!selected || selected.id === branch.id)) headerOpen = true;
  });
  document.getElementById('status')?.classList.toggle('is-open', headerOpen);
  const statusText = document.getElementById('statusText');
  if (statusText) statusText.textContent = headerOpen ? 'Abierto ahora' : 'Cerrado por ahora';
  updateCallAvailability(states);
}

function refreshStatus() {
  updateStatus();
  window.setTimeout(refreshStatus, 60000 - Date.now() % 60000);
}
refreshStatus();

function guardCall(event) {
  const link = event.target.closest('[data-call-branch], [data-branch-action="phone"]');
  if (!link) return;
  // Revisa también al pulsar, por si la pestaña estuvo suspendida al cerrar el taller.
  updateStatus();
  if (link.getAttribute('aria-disabled') === 'true') {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}
document.addEventListener('click', guardCall, true);
document.addEventListener('auxclick', guardCall, true);
window.addEventListener('focus', updateStatus);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) updateStatus();
});

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.documentElement.classList.add('animate-reveals');
  document.querySelectorAll('.reveal').forEach(element => revealObserver.observe(element));
}

const yearElement = document.getElementById('year');
if (yearElement) yearElement.textContent = new Date().getFullYear();

// ---------- Carruseles (dic 2026) ----------
// Portada (entradas de las dos direcciones) e Inicio > ubicaciones (un carrusel por dirección, cada uno con sus fotos).
// Sin JavaScript, la tira de fotos igual se puede deslizar (scroll-snap en CSS). Con JavaScript se agregan:
// botones Anterior/Siguiente, indicador "1 de N", flechas del teclado y, solo si el carrusel tiene data-autoplay,
// avance lento con botón de pausa. El avance se detiene con el cursor encima, con el foco dentro, con la pestaña oculta
// y no existe con prefers-reduced-motion. No cambia ningún enlace, teléfono ni dato de las ubicaciones.
const carouselReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const carousels = [];

document.querySelectorAll('[data-carousel]').forEach(root => {
  const track = root.querySelector('.carousel__track');
  const slides = [...track.children];
  const controls = root.querySelector('.carousel__controls');
  const status = root.querySelector('.carousel__status');
  const current = root.querySelector('[data-carousel-current]');
  const toggle = root.querySelector('[data-carousel-toggle]');
  const totalLabel = root.querySelector('[data-carousel-total]');
  const delay = Number(root.dataset.autoplay) || 0;
  if (!track || slides.length < 2 || !controls) return;

  let index = 0;
  let timer = null;
  let userPaused = false;
  let hovering = false;
  let focused = false;

  // El total y la etiqueta de cada foto salen de las fotos presentes: al agregar o quitar un <li> no hay que
  // corregir números a mano.
  if (totalLabel) totalLabel.textContent = String(slides.length);
  slides.forEach((slide, i) => {
    const caption = slide.querySelector('.carousel__caption-main')?.textContent.trim();
    slide.setAttribute('aria-label', (i + 1) + ' de ' + slides.length + (caption ? ': ' + caption : ''));
  });
  root.classList.add('is-ready');
  controls.hidden = false;
  track.tabIndex = -1; // la tira no es una parada extra del tabulador; se maneja con los botones
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');

  function render() {
    current.textContent = String(index + 1);
    slides.forEach((slide, i) => {
      slide.setAttribute('aria-hidden', String(i !== index));
      slide.classList.toggle('is-current', i === index);
    });
  }

  function goTo(target, instant = false) {
    index = (target + slides.length) % slides.length;
    track.scrollTo({ left: index * track.clientWidth, behavior: instant || carouselReducedMotion.matches ? 'auto' : 'smooth' });
    render();
  }

  // Si la persona desliza con el dedo, el indicador sigue a la foto visible.
  let scrollTimer = null;
  track.addEventListener('scroll', () => {
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => {
      const visible = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
      if (visible !== index && visible >= 0 && visible < slides.length) { index = visible; render(); }
    }, 90);
  }, { passive: true });
  window.addEventListener('resize', () => goTo(index, true));

  root.querySelector('[data-carousel-prev]').addEventListener('click', () => goTo(index - 1));
  root.querySelector('[data-carousel-next]').addEventListener('click', () => goTo(index + 1));
  root.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(index - 1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); goTo(index + 1); }
  });

  // ---- Avance automático (solo portada) ----
  const canAutoplay = () => delay > 0 && !carouselReducedMotion.matches;
  function updateTimer() {
    const run = canAutoplay() && !userPaused && !hovering && !focused && !document.hidden;
    if (run && !timer) timer = window.setInterval(() => goTo(index + 1), delay);
    if (!run && timer) { window.clearInterval(timer); timer = null; }
    // Mientras avanza solo, no se anuncia cada cambio a los lectores de pantalla.
    status.setAttribute('aria-live', run ? 'off' : 'polite');
    if (toggle) {
      toggle.hidden = !canAutoplay();
      toggle.classList.toggle('is-paused', userPaused);
      toggle.setAttribute('aria-label', userPaused ? 'Reanudar el avance automático' : 'Pausar el avance automático');
    }
  }
  if (toggle) toggle.addEventListener('click', () => { userPaused = !userPaused; updateTimer(); });
  root.addEventListener('mouseenter', () => { hovering = true; updateTimer(); });
  root.addEventListener('mouseleave', () => { hovering = false; updateTimer(); });
  root.addEventListener('focusin', () => { focused = true; updateTimer(); });
  root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget)) { focused = false; updateTimer(); } });
  document.addEventListener('visibilitychange', updateTimer);
  carouselReducedMotion.addEventListener?.('change', updateTimer);

  carousels.push({ slides, goTo, stop() { userPaused = true; updateTimer(); } });
  render();
  updateTimer();
});

// Portada: al elegir una dirección en el selector, el carrusel muestra la entrada de esa dirección y deja de avanzar solo.
function showBranchEntrance(id, instant) {
  carousels.forEach(carousel => {
    const target = carousel.slides.findIndex(slide => slide.dataset.branch === id);
    if (target < 0) return;
    carousel.goTo(target, instant);
    carousel.stop();
  });
}
switchButtons.forEach(button => button.addEventListener('click', () => showBranchEntrance(button.dataset.selectBranch)));
if (selected) showBranchEntrance(selected.id, true);
