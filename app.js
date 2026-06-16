// ============================================================
// Breathy v2 — lógica de la app (rediseño de 5 pantallas)
// Todo en este dispositivo: localStorage + IndexedDB (fotos/audio).
// La app empieza VACÍA y se llena a medida que el usuario la usa.
// ============================================================

// ---------- Almacén ----------
const STORE_KEY = "breathy.v2";
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    return {
      profile: d.profile || {},
      days: d.days || {},          // 'YYYY-MM-DD' -> { mood, energy, clarity, rest, stress, sleepH }
      habits: d.habits || [],      // { id, name, section, icon, tint, history:{key:true} }
      goals: d.goals || [],        // { id, name, icon, tint, target, dates:[] }
      experiment: d.experiment || null, // { text, metric, startKey, targetDays, days:{key:true} }
      journal: d.journal || [],    // { id, ts, dateKey, type, text, themes, people, tone, mediaId }
    };
  } catch (e) {
    return { profile: {}, days: {}, habits: [], goals: [], experiment: null, journal: [] };
  }
}
let DB = load();
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); }

// ---------- IndexedDB (fotos / audio) ----------
let idbPromise = null;
function idb() {
  if (!idbPromise) {
    idbPromise = new Promise((res, rej) => {
      const rq = indexedDB.open("breathy2-media", 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore("media");
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    });
  }
  return idbPromise;
}
async function idbPut(id, blob) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction("media", "readwrite");
    tx.objectStore("media").put(blob, id);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
async function idbGet(id) {
  const db = await idb();
  return new Promise((res, rej) => {
    const rq = db.transaction("media").objectStore("media").get(id);
    rq.onsuccess = () => res(rq.result || null); rq.onerror = () => rej(rq.error);
  });
}

// ---------- Fechas ----------
function keyOf(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function todayKey() { return keyOf(new Date()); }
function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d; }
function lastNDays(n) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(keyOf(daysAgo(i))); return out; }
const WD = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function longDate(d) { return WD[d.getDay()] + ", " + d.getDate() + " de " + MES[d.getMonth()]; }
function weekKeys() { // lunes..domingo de la semana actual
  const d = new Date(); const dow = (d.getDay() + 6) % 7; const mon = new Date(d); mon.setDate(d.getDate() - dow);
  const out = []; for (let i = 0; i < 7; i++) { const x = new Date(mon); x.setDate(mon.getDate() + i); out.push(keyOf(x)); } return out;
}
function uid(p) { return (p || "x") + Math.random().toString(36).slice(2, 9); }

// ---------- Iconos (trazo, estilo del diseño) ----------
const S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">';
const ICONS = {
  gota: S + '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/></svg>',
  sol: S + '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M18.4 5.6l1.4-1.4M4.2 19.8l1.4-1.4"/></svg>',
  corazon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z"/></svg>',
  lapiz: S + '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  hoja: S + '<path d="M11 20A7 7 0 0 1 4 13c0-5 4-9 9-9 1 0 2 .2 2 .2s.8 8.8-4 12.6c-1.2.9-2.6 1.2-4 1.2Z"/></svg>',
  gente: S + '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.4"/><path d="M16 20a5 5 0 0 1 5-3.5"/></svg>',
  diana: S + '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  libro: S + '<path d="M3 5a9 9 0 0 1 9 2 9 9 0 0 1 9-2v13a9 9 0 0 0-9 2 9 9 0 0 0-9-2Z"/><path d="M12 7v13"/></svg>',
  luna: S + '<path d="M20 13A8 8 0 1 1 11 4a7 7 0 0 0 9 9Z"/></svg>',
  olas: S + '<path d="M3 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>',
  rayo: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>',
  cerebro: S + '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5.8A3 3 0 0 0 8 18a2.5 2.5 0 0 0 4 .5"/><path d="M12 4.5V19"/><path d="M12 4a3 3 0 0 1 3 3 3 3 0 0 1 1 5.8A3 3 0 0 1 14 18"/></svg>',
  estrella: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 1.6 5.2L19 8l-4 3.4L16.2 17 12 14l-4.2 3L9 11.4 5 8l5.4-.8L12 2Z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 5 5 9-11"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6"/></svg>',
  pulso: S + '<path d="M3 12h3l2-6 4 12 2-6h3"/></svg>',
  subir: S + '<path d="M4 18 9 12l3.5 3.5L20 7"/><path d="M15 7h5v5"/></svg>',
  mic: S + '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/></svg>',
};
// catálogo para elegir icono al crear hábito/objetivo (icono + tinte)
const ICON_CHOICES = [
  ["sol", "t-yellow"], ["gota", "t-blue"], ["corazon", "t-pink"], ["hoja", "t-green"],
  ["lapiz", "t-purple"], ["libro", "t-green"], ["gente", "t-orange"], ["diana", "t-blue"],
  ["luna", "t-purple"], ["olas", "t-blue"],
];

// ---------- Temas / personas / tono (motor de reglas) ----------
const THEMES = {
  "Creatividad": { kw: ["crear", "creo", "proyecto", "idea", "ideas", "escribir", "diseño", "diseñar", "arte", "componer", "música", "musica"], color: "#6d4ee6", tint: "t-purple", icon: "lapiz" },
  "Surf": { kw: ["surf", "mar", "playa", "olas", "ola", "océano", "oceano"], color: "#7b86cc", tint: "t-blue", icon: "olas" },
  "Trabajo": { kw: ["trabajo", "reunión", "reunion", "oficina", "cliente", "jefe", "empresa", "tarea"], color: "#f5971e", tint: "t-orange", icon: "diana" },
  "Naturaleza": { kw: ["naturaleza", "monte", "montaña", "bosque", "campo", "paseo", "aire", "sol", "caminar"], color: "#2fb86b", tint: "t-green", icon: "hoja" },
  "Relaciones": { kw: ["amigo", "amiga", "amigos", "gente", "hablar", "cena", "compartir", "conversación", "conversacion"], color: "#ef5d8a", tint: "t-pink", icon: "gente" },
  "Familia": { kw: ["familia", "madre", "padre", "hermano", "hermana", "hijo", "hija"], color: "#f1b32e", tint: "t-yellow", icon: "corazon" },
  "Descanso": { kw: ["descanso", "descansar", "dormir", "siesta", "calma", "relajar", "pausa", "respirar"], color: "#7b86cc", tint: "t-blue", icon: "luna" },
  "Deporte": { kw: ["deporte", "correr", "gym", "gimnasio", "entrenar", "bici", "nadar", "yoga"], color: "#2fb86b", tint: "t-green", icon: "rayo" },
};
const POS = new Set("bien feliz alegría alegria gracias agradecido increíble increible bonito ilusión ilusion energía energia vivo amor disfrutar disfruté genial inspirado inspiración paz calma claridad mejor luz ganas motivado orgulloso tranquilo".split(" "));
const NEG = new Set("mal triste cansado agotado estrés estres ansiedad miedo bloqueado perdido preocupado duda peor solo vacío rabia enfado frustrado saturado agobio nervioso".split(" "));
const STOP = new Set("de la el los las un una y o a que en con por para mi me he ha es son está esta estoy muy del al lo se su te tu hoy más pero como cuando si no día sobre algo eso ya".split(" "));
const PEOPLE_BL = new Set(["Hoy", "Mañana", "Ayer", "Breathy", "El", "La", "Y", "Pero", "Cuando", "Me", "Mi", "Es", "Quiero", "Creo", "Siento"]);

function detectThemes(t) { const x = " " + (t || "").toLowerCase() + " "; return Object.keys(THEMES).filter(k => THEMES[k].kw.some(w => x.includes(w))); }
function toneOf(t) {
  const w = (t || "").toLowerCase().replace(/[^a-záéíóúüñ\s]/g, " ").split(/\s+/);
  let p = 0, n = 0; w.forEach(x => { if (POS.has(x)) p++; if (NEG.has(x)) n++; });
  if (p + n === 0) return null; return Math.round(50 + 50 * (p - n) / (p + n));
}
function peopleIn(t) {
  const found = new Set(); let m;
  const re = /\b(?:con|a|de)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,})/g;
  while ((m = re.exec(t || ""))) if (!PEOPLE_BL.has(m[1])) found.add(m[1]);
  return Array.from(found).slice(0, 4);
}

// ---------- Ánimo ----------
function moodOf(k) { const d = DB.days[k]; return d && d.mood != null ? d.mood : null; }
function score10(k) { const m = moodOf(k); return m == null ? null : m * 2; }

// ============================================================
// NAVEGACIÓN
// ============================================================
const screens = document.querySelectorAll(".screen");
const navs = document.querySelectorAll("[data-target]");
function showScreen(name) {
  let ok = false;
  screens.forEach(s => { const a = s.dataset.screen === name; s.classList.toggle("active", a); if (a) { s.scrollTop = 0; ok = true; } });
  if (!ok) return;
  navs.forEach(n => n.classList.toggle("on", n.dataset.target === name));
  if (name === "diario") renderDiario();
}
navs.forEach(n => n.addEventListener("click", () => showScreen(n.dataset.target)));

// ============================================================
// ONBOARDING (nombre)
// ============================================================
function checkOnboarding() {
  const onb = document.getElementById("onb");
  if (!DB.profile.name) onb.classList.add("show"); else onb.classList.remove("show");
}
document.getElementById("onb-go").addEventListener("click", saveName);
document.getElementById("onb-name").addEventListener("keydown", e => { if (e.key === "Enter") saveName(); });
function saveName() {
  const v = document.getElementById("onb-name").value.trim();
  if (!v) return;
  DB.profile.name = v.charAt(0).toUpperCase() + v.slice(1);
  save(); checkOnboarding(); renderAll();
}

// ============================================================
// HOME
// ============================================================
function greeting() {
  const h = new Date().getHours();
  const part = h < 12 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches";
  return part + (DB.profile.name ? ", " + DB.profile.name : "");
}
const LEVEL3 = { 1: "Baja", 2: "Media", 3: "Alta" };
const REST3 = { 1: "Bajo", 2: "Normal", 3: "Bueno" };

function renderHome() {
  document.getElementById("home-greet").textContent = greeting();
  const k = todayKey(), d = DB.days[k] || {};
  const hasBody = d.energy != null;
  const hasMood = d.mood != null;
  const estado = document.getElementById("estado-card");

  if (!hasBody && !hasMood) {
    document.getElementById("home-sub").textContent = "Vamos a empezar por cómo estás hoy.";
    estado.innerHTML =
      '<div class="empty-b"><span class="eb-ic">' + ICONS.cerebro + '</span>' +
      '<b>¿Cómo estás hoy?</b><p>Haz tu check-in y Breathy te mostrará tu equilibrio entre cuerpo y mente.</p>' +
      '<span class="eb-cta" data-action="checkin">Hacer mi check-in</span></div>';
  } else {
    document.getElementById("home-sub").textContent = "Aquí tienes tu resumen de hoy.";
    const emo = hasMood ? (d.mood >= 4 ? "Positivo" : d.mood === 3 ? "Neutro" : "Bajo") : "—";
    const cells = [
      { ic: ICONS.rayo, tint: "t-green", cl: "cl-green", label: "Energía", val: hasBody ? LEVEL3[d.energy] : "—" },
      { ic: ICONS.cerebro, tint: "t-blue", cl: "cl-blue", label: "Claridad mental", val: hasBody ? LEVEL3[d.clarity] : "—" },
      { ic: ICONS.corazon, tint: "t-purple", cl: "cl-purple", label: "Estado emocional", val: emo },
      { ic: ICONS.luna, tint: "t-orange", cl: "cl-orange", label: "Descanso", val: hasBody ? REST3[d.rest] : "—" },
    ];
    estado.innerHTML =
      '<div class="equi-wrap"><div class="equi-ring">' +
      '<svg viewBox="0 0 226 226" fill="none"><defs><linearGradient id="equi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe8cf"/><stop offset=".5" stop-color="#d7cdf2"/><stop offset="1" stop-color="#c2d6f5"/></linearGradient></defs><circle cx="113" cy="113" r="104" stroke="url(#equi)" stroke-width="3"/></svg>' +
      '<div class="equi-sym">≈</div><div class="equi-title">' + equiTitle(d) + '</div><div class="equi-sub">Así es como te encuentras hoy</div></div></div>' +
      '<div class="metrics">' + cells.map(c =>
        '<div class="metric"><span class="m-ic ' + c.tint + '">' + c.ic + '</span><span class="m-label">' + c.label + '</span><span class="m-val ' + c.cl + '">' + c.val + '</span></div>'
      ).join("") + '</div>' +
      '<div class="adjust tap" data-action="checkin" style="margin-top:12px">' + ICONS.lapiz + 'Actualizar mi check-in</div>';
  }

  // Esta semana (objetivos)
  const gl = document.getElementById("goals-list");
  if (!DB.goals.length) {
    gl.innerHTML = '<div class="empty-mini">Aún no tienes objetivos. Toca <b>“Editar objetivos”</b> para añadir lo que quieres cultivar esta semana.</div>';
  } else {
    const wk = weekKeys();
    gl.innerHTML = DB.goals.map(g => {
      const prog = g.dates.filter(x => wk.includes(x)).length;
      const dots = []; for (let i = 0; i < g.target; i++) dots.push('<span class="dot-c ' + (i < prog ? fillClass(g.tint) : "") + '">' + (i < prog ? ICONS.check : "") + '</span>');
      const cl = colorClass(g.tint);
      return '<div class="goal tap" data-action="goal-tap" data-id="' + g.id + '"><span class="g-ic ' + g.tint + '">' + ICONS[g.icon] + '</span>' +
        '<div class="g-tx"><b>' + esc(g.name) + '</b><small>Objetivo: ' + g.target + ' ' + (g.target === 1 ? "vez" : "veces") + '</small></div>' +
        '<div class="dots">' + dots.join("") + '</div><span class="g-frac ' + cl + '">' + prog + ' / ' + g.target + '</span></div>';
    }).join("");
  }

  // Experimento
  const ex = document.getElementById("exp-card");
  if (!DB.experiment) {
    ex.innerHTML = '<div class="card"><div class="empty-b"><span class="eb-ic">' +
      S + '<path d="M9 3h6"/><path d="M10 3v6l-5 8a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-8V3"/><path d="M7.5 14h9"/></svg></span>' +
      '<b>Crea un experimento</b><p>Prueba un pequeño cambio durante unos días y observa cómo te sienta.</p>' +
      '<span class="eb-cta" data-action="create-exp">Crear experimento</span></div></div>';
  } else {
    const e = DB.experiment, done = Object.keys(e.days).length;
    let days = ""; for (let i = 0; i < e.targetDays; i++) {
      const dk = keyOf(daysAgo(e.targetDays - 1 - i));
      const on = !!e.days[dk];
      days += '<div class="exp-day ' + (on ? "on" : "") + '" data-action="exp-day" data-k="' + dk + '"><span class="c">' + ICONS.check + '</span><small>Día ' + (i + 1) + '</small></div>';
    }
    ex.innerHTML = '<div class="exp"><div class="exp-top"><span class="flask">' +
      S + '<path d="M9 3h6"/><path d="M10 3v6l-5 8a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-8V3"/><path d="M7.5 14h9"/></svg></span>' +
      '<div style="flex:1"><h4>Experimento</h4><p>' + esc(e.text) + '</p></div></div>' +
      '<div class="exp-row"><div class="exp-days">' + days + '</div>' +
      '<div class="exp-mini">' + ICONS.subir + '<b>' + esc(e.metric) + '</b><small>' + done + '/' + e.targetDays + ' días</small></div></div></div>';
  }
}
function equiTitle(d) {
  const vals = [d.energy, d.clarity, d.rest].filter(v => v != null);
  const moodv = d.mood != null ? (d.mood >= 4 ? 3 : d.mood === 3 ? 2 : 1) : null;
  if (moodv != null) vals.push(moodv);
  if (!vals.length) return "Tu día";
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (avg >= 2.5) return "En equilibrio";
  if (avg >= 1.8) return "Bastante bien";
  return "Día de cuidarte";
}
function fillClass(t) { return t === "t-green" ? "f-green" : t === "t-orange" ? "f-orange" : "f-purple"; }
function colorClass(t) { return t === "t-green" ? "cl-green" : t === "t-orange" ? "cl-orange" : t === "t-blue" ? "cl-blue" : "cl-purple"; }

// ============================================================
// RUTINA (hábitos + motor de 21 días)
// ============================================================
const SECTIONS = [
  { id: "manana", title: "Mañana", sub: "Empieza tu día con intención.", tint: "t-yellow", ic: ICONS.sol },
  { id: "dia", title: "Durante el día", sub: "Mantén el foco y cuida tu energía.", tint: "t-orange", ic: ICONS.sol },
  { id: "noche", title: "Noche", sub: "Desconecta y recarga.", tint: "t-purple", ic: ICONS.luna },
];
function habitStreak(h) {
  let n = 0, d = new Date();
  if (!h.history[keyOf(d)]) d.setDate(d.getDate() - 1);
  while (h.history[keyOf(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function stageInfo(n) {
  if (n >= 21) return { cls: "formed", label: "Conquistado", formed: true };
  if (n >= 14) return { cls: "st-root", label: "Arraigando · día " + n };
  if (n >= 7) return { cls: "st-sprout", label: "Brote · día " + n };
  return { cls: "st-seed", label: "Semilla · día " + n };
}
function overallStreak() {
  if (!DB.habits.length) return 0;
  const any = k => DB.habits.some(h => h.history[k]);
  let n = 0, d = new Date();
  if (!any(keyOf(d))) d.setDate(d.getDate() - 1);
  while (any(keyOf(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function renderRutina() {
  const stats = document.getElementById("rutina-stats");
  const conq = document.getElementById("conquest-card");
  const secWrap = document.getElementById("habit-sections");
  const insWrap = document.getElementById("rutina-insight");
  const tk = todayKey();

  if (!DB.habits.length) {
    stats.innerHTML = "";
    conq.innerHTML = "";
    secWrap.innerHTML = '<div class="card"><div class="empty-b"><span class="eb-ic">' + ICONS.check + '</span>' +
      '<b>Crea tu primera rutina</b><p>Añade pequeños hábitos. Cada uno se vuelve tuyo cuando lo repites 21 días seguidos.</p>' +
      '<span class="eb-cta" data-action="add-habit" data-sec="manana">+ Añadir hábito</span></div></div>';
    insWrap.innerHTML = "";
    return;
  }

  const total = DB.habits.length;
  const done = DB.habits.filter(h => h.history[tk]).length;
  const pct = Math.round(done / total * 100);
  const circ = 169.6, off = (circ * (1 - pct / 100)).toFixed(1);
  const formed = DB.habits.filter(h => habitStreak(h) >= 21).length;
  stats.innerHTML = '<div class="card stat3">' +
    '<div class="st"><div class="donut"><svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="none" stroke="#eceaf6" stroke-width="7"/><circle cx="32" cy="32" r="27" fill="none" stroke="#6d4ee6" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + circ + ' ' + circ + '" stroke-dashoffset="' + off + '" transform="rotate(-90 32 32)"/></svg><b>' + pct + '%</b></div><small>Completado hoy</small></div>' +
    '<div class="st"><span class="st-ic t-purple">' + S + '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5L16 9"/></svg></span><b class="big">' + done + ' / ' + total + '</b><small>hábitos completados</small></div>' +
    '<div class="st"><span class="st-ic t-orange">' + ICONS.rayo + '</span><b class="big">' + overallStreak() + '</b><small>racha actual (días)</small></div></div>';

  // Conquest: hábito no formado más cercano a 21
  const near = DB.habits.map(h => ({ h, n: habitStreak(h) })).filter(o => o.n < 21).sort((a, b) => b.n - a.n)[0];
  if (near && near.n > 0) {
    const left = 21 - near.n, pc = near.n / 21, cc = 150.8;
    conq.innerHTML = '<div class="conquest"><div class="cq-main"><span class="cq-ring"><svg class="rg" viewBox="0 0 56 56"><circle class="ring-bg" cx="28" cy="28" r="24"/><circle class="ring-fg" cx="28" cy="28" r="24" stroke-dasharray="' + (cc * pc).toFixed(1) + ' 999" transform="rotate(-90 28 28)"/></svg><span class="cq-ic">' + ICONS[near.h.icon] + '</span></span>' +
      '<div class="cq-tx"><span class="cq-eb">A punto de conquistar</span><b>' + esc(near.h.name) + '</b><span class="cq-sub">Solo ' + left + ' ' + (left === 1 ? "día" : "días") + ' para que sea tuyo ✦</span></div></div>' +
      '<div class="cq-foot"><b>' + formed + ' conquistado' + (formed === 1 ? "" : "s") + '</b> · cada hábito se vuelve tuyo en 21 días</div></div>';
  } else {
    conq.innerHTML = "";
  }

  // Secciones
  secWrap.innerHTML = SECTIONS.map(sec => {
    const list = DB.habits.filter(h => h.section === sec.id);
    const sd = list.filter(h => h.history[tk]).length;
    let rows = list.map(h => {
      const n = habitStreak(h), st = stageInfo(n), on = !!h.history[tk];
      return '<div class="habit" data-action="habit-toggle" data-id="' + h.id + '"><span class="h-ring ' + (st.formed ? "formed" : "") + '"><span class="h-ic ' + h.tint + '">' + ICONS[h.icon] + '</span></span>' +
        '<div class="h-tx"><b>' + esc(h.name) + '</b><small class="h-prog ' + st.cls + '">' + st.label + '</small></div>' +
        '<span class="h-check ' + (on ? "on" : "") + '">' + ICONS.check + '</span></div>';
    }).join("");
    return '<div class="card"><div style="display:flex;align-items:center;justify-content:space-between"><div class="block-h"><span class="bh-ic ' + sec.tint + '">' + sec.ic + '</span><div><h4>' + sec.title + '</h4><p>' + sec.sub + '</p></div></div>' +
      (list.length ? '<span class="pill-done">' + sd + ' / ' + list.length + ' completados</span>' : "") + '</div>' +
      rows + '<div class="add-habit" data-action="add-habit" data-sec="' + sec.id + '">+ Añadir hábito</div></div>';
  }).join("");

  // Insight del día
  const ins = rutinaInsight();
  insWrap.innerHTML = ins ? '<div class="card insight-card"><span class="ic">' + ICONS.estrella + '</span><div class="tx"><b>Insight del día</b><p>' + ins + '</p></div><span class="see-pat" data-goto="patrones">Ver mis patrones →</span></div>' : "";
}
function rutinaInsight() {
  const formed = DB.habits.filter(h => habitStreak(h) >= 21).length;
  if (formed) return "Ya has conquistado " + formed + " hábito" + (formed === 1 ? "" : "s") + ". Lo que repites, te construye.";
  const os = overallStreak();
  if (os >= 2) return "Llevas " + os + " días seguidos cuidándote. La constancia es tu superpoder.";
  if (DB.habits.length) return "Marca tus hábitos cada día: en 21 días seguidos se vuelven tuyos.";
  return null;
}

// ============================================================
// DIARIO
// ============================================================
function renderDiario() {
  document.getElementById("diary-date").innerHTML = longDate(new Date()) + ' ' +
    S + '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/></svg>';
  // ánimo de hoy
  const m = moodOf(todayKey());
  document.querySelectorAll("#faces .face").forEach(f => f.classList.toggle("sel", Number(f.dataset.mood) === m));

  // Resumen del día (última entrada de hoy)
  const today = DB.journal.filter(j => j.dateKey === todayKey());
  const last = today[0];
  const sum = document.getElementById("diary-summary");
  const depth = document.getElementById("diary-depth");
  if (!last) {
    sum.innerHTML = '<div class="card"><div class="empty-b"><span class="eb-ic">' + ICONS.estrella + '</span><b>Tu día, en tus palabras</b><p>Cuéntale a Breathy cómo ha ido. Detectará temas, personas y el tono de tu día.</p></div></div>';
    depth.innerHTML = "";
    return;
  }
  const themes = last.themes || [];
  const chips = themes.slice(0, 3).map(t => { const m2 = THEMES[t] || { tint: "t-purple", icon: "diana" }; return '<span class="rg-chip ' + m2.tint + '">' + ICONS[m2.icon] + esc(t) + '</span>'; }).join("<br/>");
  const ppl = (last.people || []).map(p => '<div class="person2"><span class="pc t-purple">' + esc(p[0]) + '</span><small>' + esc(p) + '</small></div>').join("");
  const topics = themes.slice(0, 4).map(t => { const c = (THEMES[t] || {}).color || "#6d4ee6"; return '<div class="topic"><i style="background:' + c + '"></i>' + esc(t) + '</div>'; }).join("");
  sum.innerHTML = '<div class="card"><div class="card-h"><span class="ci">' + ICONS.estrella + '</span><div style="flex:1"><h4>Resumen</h4><p>Breathy ha identificado lo más importante de tu día.</p></div></div>' +
    '<div class="resum-grid"><div><span class="rg-t">Has hablado sobre</span>' + (chips || '<span class="empty-mini">—</span>') + '</div>' +
    '<div><span class="rg-t">Personas</span>' + (ppl ? '<div class="people">' + ppl + '</div>' : '<span class="empty-mini">—</span>') + '</div>' +
    '<div><span class="rg-t">Temas</span>' + (topics || '<span class="empty-mini">—</span>') + '</div></div></div>';

  // Profundizar (preguntas según temas)
  const QS = {
    "Creatividad": "¿Qué es lo que más te ilusiona ahora mismo?",
    "Trabajo": "¿Qué parte de tu trabajo te da energía y cuál te la quita?",
    "Relaciones": "¿Con quién te gustaría pasar más tiempo?",
    "Surf": "¿Cómo te sientes cuando estás en el agua?",
    "Familia": "¿Qué te gustaría cuidar en tus vínculos?",
    "Descanso": "¿Qué te ayuda de verdad a descansar?",
    "Naturaleza": "¿Cuándo fue la última vez que paraste a respirar?",
    "Deporte": "¿Cómo se siente tu cuerpo estos días?",
  };
  const picked = themes.filter(t => QS[t]).slice(0, 2);
  if (picked.length) {
    depth.innerHTML = '<div class="card"><div class="card-h"><span class="ci">' + ICONS.olas + '</span><div><h4>Profundizar</h4><p>Preguntas basadas en lo que has compartido.</p></div></div>' +
      picked.map(t => '<div class="depth-q"><svg class="sp" viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 1.3 4.4L17.5 8l-3.3 2.8 1 4.4L12 13l-3.2 2.2 1-4.4L6.5 8l4.2-.6L12 3Z"/></svg>' +
        '<div class="qt"><em>Has mencionado ' + t.toLowerCase() + '.</em><b>' + QS[t] + '</b></div>' +
        '<span class="resp-btn" data-action="mic">' + ICONS.mic + 'Responder</span></div>').join("") + '</div>';
  } else depth.innerHTML = "";
}

// faces
document.querySelectorAll("#faces .face").forEach(f => f.addEventListener("click", () => {
  const v = Number(f.dataset.mood), k = todayKey();
  DB.days[k] = DB.days[k] || {}; DB.days[k].mood = v; save();
  renderDiario(); renderHome();
}));

// ---------- Grabación de voz ----------
let mediaRec = null, recChunks = [], recTimer = null, recSecs = 0, recog = null, recFinal = "";
const micBig = document.getElementById("mic-big");
micBig.addEventListener("click", toggleRec);
document.addEventListener("click", e => { if (e.target.closest('[data-action="mic"]')) { showScreen("diario"); toggleRec(); } });

async function toggleRec() {
  if (mediaRec && mediaRec.state === "recording") { stopRec(); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { openWriteSheet("No he podido acceder al micrófono. Escríbelo aquí:"); return; }
  recChunks = []; recSecs = 0; recFinal = "";
  mediaRec = new MediaRecorder(stream);
  mediaRec.ondataavailable = e => recChunks.push(e.data);
  mediaRec.onstop = async () => {
    stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(recChunks, { type: mediaRec.mimeType || "audio/webm" });
    const text = (recFinal || "").trim();
    await saveEntry("voice", text, blob, recSecs);
  };
  mediaRec.start();
  micBig.classList.add("rec");
  document.getElementById("mic-title").textContent = "Te escucho…";
  document.getElementById("mic-sub").textContent = "Toca para terminar";
  recTimer = setInterval(() => { recSecs++; renderRecArea(); }, 1000);
  renderRecArea();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    recog = new SR(); recog.lang = "es-ES"; recog.continuous = true; recog.interimResults = true;
    recog.onresult = ev => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) recFinal += ev.results[i][0].transcript + " "; else interim += ev.results[i][0].transcript;
      }
      renderRecArea((recFinal + interim).trim());
    };
    try { recog.start(); } catch (e) {}
  }
}
function stopRec() {
  if (mediaRec && mediaRec.state === "recording") mediaRec.stop();
  if (recTimer) { clearInterval(recTimer); recTimer = null; }
  if (recog) { try { recog.stop(); } catch (e) {} recog = null; }
  micBig.classList.remove("rec");
  document.getElementById("mic-title").textContent = "Cuéntame tu día";
  document.getElementById("mic-sub").textContent = "Toca para hablar";
  document.getElementById("rec-area").innerHTML = "";
}
function renderRecArea(transcript) {
  const t = Math.floor(recSecs / 60) + ":" + String(recSecs % 60).padStart(2, "0");
  document.getElementById("rec-area").innerHTML =
    '<div class="rec-line"><div class="rec-time">' + t + '</div><div class="rec-hint">Grabando… habla con calma</div></div>' +
    (transcript ? '<div class="rec-transcript">' + esc(transcript) + '</div>' : "");
}

// ---------- Escribir en vez de hablar ----------
document.getElementById("write-instead").addEventListener("click", () => openWriteSheet());
function openWriteSheet(hint) {
  openSheet('<div class="sheet-h"><h3>Escribe tu día</h3><button class="sheet-x" data-action="close">' + ICONS.x + '</button></div>' +
    (hint ? '<p style="font-size:13px;color:var(--muted)">' + hint + '</p>' : "") +
    '<textarea class="diary-textarea" id="write-text" rows="7" placeholder="Hoy..."></textarea>' +
    '<button class="btn-grad" data-action="save-text">Guardar</button>');
  setTimeout(() => { const ta = document.getElementById("write-text"); if (ta) ta.focus(); }, 60);
}

async function saveEntry(type, text, blob, dur) {
  if (type !== "moment" && !text && !blob) { return; }
  const id = uid("j");
  const entry = {
    id, ts: Date.now(), dateKey: todayKey(), type,
    text: text || "", themes: detectThemes(text), people: peopleIn(text), tone: toneOf(text), dur: dur || 0,
  };
  if (blob) { entry.mediaId = id; await idbPut(id, blob); }
  DB.journal.unshift(entry); save();
  renderDiario(); renderPatrones();
}

// ============================================================
// PATRONES
// ============================================================
function daysWithMood() { return Object.keys(DB.days).filter(k => DB.days[k].mood != null); }
function themeEffects() {
  // mapa fecha -> set de temas (del journal)
  const dt = {};
  DB.journal.forEach(j => { (j.themes || []).forEach(t => { (dt[j.dateKey] = dt[j.dateKey] || new Set()).add(t); }); });
  const days = daysWithMood();
  if (days.length < 5) return [];
  const avg = arr => arr.reduce((a, k) => a + moodOf(k), 0) / arr.length;
  const themes = new Set(); Object.values(dt).forEach(s => s.forEach(t => themes.add(t)));
  const out = [];
  themes.forEach(t => {
    const w = days.filter(k => dt[k] && dt[k].has(t)), wo = days.filter(k => !(dt[k] && dt[k].has(t)));
    if (w.length >= 2 && wo.length >= 1) out.push({ theme: t, diff: (avg(w) - avg(wo)) });
  });
  return out.sort((a, b) => b.diff - a.diff);
}
function renderPatrones() {
  const body = document.getElementById("patrones-body");
  const moods = daysWithMood();
  if (moods.length < 3) {
    const n = moods.length, pct = Math.min(100, n / 7 * 100);
    body.innerHTML = '<div class="card"><div class="empty-b"><span class="eb-ic">' + ICONS.estrella + '</span>' +
      '<b>Breathy te está conociendo</b><p>Registra tu ánimo unos días y aquí verás tus patrones: lo que te impulsa y lo que te frena.</p></div>' +
      '<div class="prog-wrap"><div class="prog-bar"><i style="width:' + pct + '%"></i></div><div class="empty-mini">Llevas ' + n + ' de 7 días registrados.</div></div></div>';
    return;
  }
  // week mood chart (últimos 7 días)
  const wk = lastNDays(7);
  const vals = wk.map(k => score10(k));
  const pts = [], W = 280, X0 = 10;
  let known = vals.map((v, i) => ({ v, i })).filter(o => o.v != null);
  known.forEach(o => { const x = X0 + (o.i / 6) * W; const y = 64 - (o.v / 10) * 50; pts.push(x.toFixed(1) + "," + y.toFixed(1)); });
  const avgNow = avg(known.map(o => o.v));
  const prevVals = lastNDays(14).slice(0, 7).map(k => score10(k)).filter(v => v != null);
  const trend = prevVals.length ? (avgNow - avg(prevVals)) : 0;
  const bestI = known.length ? known.reduce((a, b) => b.v > a.v ? b : a).i : -1;
  const dayLetters = ["L", "M", "X", "J", "V", "S", "D"];
  const todayDow = (new Date().getDay() + 6) % 7;
  let daysHtml = "";
  for (let i = 0; i < 7; i++) { const dl = dayLetters[(todayDow - 6 + i + 7) % 7]; daysHtml += '<span class="' + (i === bestI ? "hi" : "") + '">' + dl + '</span>'; }
  let dots = known.map(o => { const x = X0 + (o.i / 6) * W; const y = 64 - (o.v / 10) * 50; return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2" fill="#7c5cea" opacity=".4"/>'; }).join("");
  let bestDot = ""; if (bestI >= 0) { const o = known.find(k => k.i === bestI); const x = X0 + (o.i / 6) * W; const y = 64 - (o.v / 10) * 50; bestDot = '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" fill="#7c5cea" stroke="#fff" stroke-width="2.5"/>'; }
  const line = pts.length > 1 ? '<polyline points="' + pts.join(" ") + '" fill="none" stroke="#7c5cea" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' : "";
  const area = pts.length > 1 ? '<path d="M' + pts.join(" L") + ' L290 74 L10 74 Z" fill="url(#wgrad)"/>' : "";
  const trendHtml = trend >= 0.1 ? '<span class="wc-trend">' + ICONS.flecha + '+' + trend.toFixed(1) + '</span>' : (trend <= -0.1 ? '<span class="wc-trend" style="color:var(--orange)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>' + trend.toFixed(1) + '</span>' : "");

  let html = '<div class="week-card"><div class="wc-top"><div><span class="wc-eb">Tu ánimo esta semana</span><div class="wc-num">' + (avgNow != null ? avgNow.toFixed(1) : "—") + trendHtml + '</div></div><span class="wc-pill">' + known.length + '/7 días</span></div>' +
    '<svg class="wc-chart" viewBox="0 0 300 74"><defs><linearGradient id="wgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6cee" stop-opacity=".22"/><stop offset="1" stop-color="#8a6cee" stop-opacity="0"/></linearGradient></defs>' + area + line + dots + bestDot + '</svg>' +
    '<div class="wc-days">' + daysHtml + '</div></div>';

  // Te frena / Te impulsa
  const eff = themeEffects();
  const impulsa = eff.filter(e => e.diff > 0.3);
  const frena = eff.filter(e => e.diff < -0.3).reverse();
  if (impulsa.length || frena.length) {
    html += '<div class="peyebrow">Lo que se repite en ti</div><div class="vpills">' +
      '<span class="vpill frena ' + (frena.length ? "active" : "") + '" data-action="pill" data-group="frena"><span class="vp-dot"></span>Te frena<span class="vp-n">' + frena.length + '</span></span>' +
      '<span class="vpill impulsa ' + (!frena.length && impulsa.length ? "active" : "") + '" data-action="pill" data-group="impulsa"><span class="vp-dot"></span>Te impulsa<span class="vp-n">' + impulsa.length + '</span></span></div>';
    html += '<div class="vpanel frena ' + (frena.length ? "show" : "") + '" data-panel="frena">' + (frena.length ? frena.map(e =>
      prow(e.theme, "Los días con " + e.theme.toLowerCase() + " tu ánimo tiende a bajar.", "Resta unos " + Math.abs(e.diff).toFixed(1) + " puntos a tu día.")).join("") : '<div class="empty-mini">Nada que te frene de forma clara. 🌿</div>') + '</div>';
    html += '<div class="vpanel impulsa ' + (!frena.length && impulsa.length ? "show" : "") + '" data-panel="impulsa">' + (impulsa.length ? impulsa.map(e =>
      prow(e.theme, "Los días con " + e.theme.toLowerCase() + " sueles estar mejor.", "Suma " + e.diff.toFixed(1) + " puntos — priorízalo.")).join("") : '<div class="empty-mini">Sigue registrando para descubrir lo que te impulsa.</div>') + '</div>';
  } else {
    html += '<div class="empty-mini">Sigue escribiendo en tu diario: los patrones aparecen solos.</div>';
  }
  body.innerHTML = html;
}
function prow(name, desc, impact) {
  const m = THEMES[name] || { icon: "diana" };
  return '<div class="prow"><span class="pic">' + ICONS[m.icon] + '</span><div class="ptx"><b>' + esc(name) + '</b><p>' + desc + '</p><div class="pimpact">' + impact + '</div></div></div>';
}
function avg(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; }

// ============================================================
// SALUD
// ============================================================
function renderSalud() {
  const statsEl = document.getElementById("salud-stats");
  const evoEl = document.getElementById("salud-evo");
  const insEl = document.getElementById("salud-insights");
  const k = todayKey(), d = DB.days[k] || {};
  const haveAny = Object.keys(DB.days).some(x => DB.days[x].energy != null);

  if (!haveAny) {
    statsEl.innerHTML = '<div class="card"><div class="empty-b"><span class="eb-ic">' + ICONS.pulso + '</span>' +
      '<b>Aún no hay datos de tu cuerpo</b><p>Haz tu check-in en Inicio (energía, claridad, descanso, estrés y sueño) y aquí verás tu evolución.</p>' +
      '<span class="eb-cta" data-action="checkin">Hacer mi check-in</span></div></div>';
    evoEl.innerHTML = ""; insEl.innerHTML = ""; return;
  }
  const stress = d.stress != null ? d.stress : null;
  const sleepH = d.sleepH != null ? d.sleepH : null;
  const energy = d.energy != null ? d.energy : null;
  const sStatus = stress == null ? "—" : stress >= 70 ? "Alto" : stress >= 45 ? "Moderado" : "Bajo";
  const sleepStr = sleepH == null ? "—" : Math.floor(sleepH) + "h " + Math.round((sleepH % 1) * 60) + "min";
  statsEl.innerHTML = '<div class="hstats">' +
    hstat(ICONS.pulso, "Estrés", stress == null ? "—" : stress, stress == null ? "" : "/100", sStatus, stress || 0, "spark", sparkStress()) +
    hstat(ICONS.luna, "Sueño", sleepH == null ? "—" : sleepStr, "", sleepH == null ? "—" : sleepH >= 7 ? "Bueno" : "Mejorable", sleepH == null ? 0 : Math.min(100, sleepH / 9 * 100), "spark", sparkSleep()) +
    hstat(ICONS.rayo, "Energía", energy == null ? "—" : LEVEL3[energy], "", energy == null ? "—" : "hoy", energy == null ? 0 : energy / 3 * 100, "", "") +
    '</div>';

  // Evolución 7 días (estrés morado / sueño azul / energía verde)
  const wk = lastNDays(7);
  const sV = wk.map(x => (DB.days[x] || {}).stress);
  const slV = wk.map(x => { const h = (DB.days[x] || {}).sleepH; return h == null ? null : h / 12 * 100; });
  const eV = wk.map(x => { const e = (DB.days[x] || {}).energy; return e == null ? null : e / 3 * 100; });
  const haveSeries = sV.concat(slV, eV).some(v => v != null);
  if (haveSeries) {
    evoEl.innerHTML = '<div class="card"><div class="evo-head"><div class="eh-l"><span class="ei">' + ICONS.subir + '</span><h4>Evolución de los últimos 7 días</h4></div></div>' +
      '<svg viewBox="0 0 320 170" style="width:100%;height:auto;margin-top:10px">' +
      '<line x1="8" y1="28" x2="290" y2="28" stroke="#ecebf3" stroke-width="1" stroke-dasharray="3 4"/><line x1="8" y1="140" x2="290" y2="140" stroke="#ecebf3" stroke-width="1" stroke-dasharray="3 4"/>' +
      '<text x="296" y="32" font-size="11" fill="#a3a2b5" font-family="Inter">Alto</text><text x="296" y="90" font-size="11" fill="#a3a2b5" font-family="Inter">Medio</text><text x="296" y="144" font-size="11" fill="#a3a2b5" font-family="Inter">Bajo</text>' +
      seriesPoly(sV, "#6d4ee6") + seriesPoly(slV, "#7b86cc") + seriesPoly(eV, "#2fb86b") +
      '<g font-size="11" fill="#a3a2b5" font-family="Inter" text-anchor="middle">' + ["L", "M", "X", "J", "V", "S", "D"].map((d2, i) => '<text x="' + (14 + i * 45.3).toFixed(0) + '" y="162">' + d2 + '</text>').join("") + '</g>' +
      '</svg><div class="legend"><span><i style="background:#6d4ee6"></i>Estrés</span><span><i style="background:#7b86cc"></i>Sueño</span><span><i style="background:#2fb86b"></i>Energía</span></div></div>';
  } else evoEl.innerHTML = "";

  // Insights
  const ins = saludInsights();
  insEl.innerHTML = '<div class="card"><div class="block-h" style="margin-bottom:2px"><span class="bh-ic t-purple">' + ICONS.lapiz + '</span><h4>Insights para ti</h4></div>' +
    (ins.length ? ins.map(o => '<div class="ins-row"><span class="ii ' + o.tint + '">' + ICONS[o.icon] + '</span><div class="it"><b>' + o.b + '</b><p>' + o.p + '</p></div>' + ICONS.chev + '</div>').join("")
      : '<div class="empty-mini">Sigue registrando unos días y aquí aparecerán observaciones sobre tu cuerpo.</div>') + '</div>';
}
function hstat(ic, label, val, unit, status, barPct, sparkCls, sparkSvg) {
  return '<div class="hstat"><div class="hh"><span class="hi">' + ic + '</span><span>' + label + '</span></div>' +
    '<div class="val">' + val + (unit ? '<small>' + unit + '</small>' : "") + '</div><div class="status">' + status + '</div>' +
    '<div class="hbar"><i style="width:' + barPct + '%"></i></div>' + (sparkSvg || "") + '</div>';
}
function sparkStress() {
  const v = lastNDays(7).map(k => (DB.days[k] || {}).stress).filter(x => x != null);
  if (v.length < 2) return "";
  const pts = v.map((x, i) => (2 + (i / (v.length - 1)) * 116).toFixed(1) + "," + (34 - x / 100 * 28).toFixed(1));
  return '<svg class="spark" viewBox="0 0 120 38" preserveAspectRatio="none"><polyline points="' + pts.join(" ") + '" fill="none" stroke="#6d4ee6" stroke-width="2" stroke-linecap="round"/></svg>';
}
function sparkSleep() {
  const v = lastNDays(7).map(k => (DB.days[k] || {}).sleepH).filter(x => x != null);
  if (!v.length) return "";
  const bw = 110 / v.length;
  return '<svg class="spark" viewBox="0 0 120 38" preserveAspectRatio="none">' + v.map((x, i) => { const h = Math.max(4, x / 10 * 32); return '<rect x="' + (3 + i * (bw + 2)).toFixed(1) + '" y="' + (38 - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="#6d4ee6"/>'; }).join("") + '</svg>';
}
function seriesPoly(arr, color) {
  const known = arr.map((v, i) => ({ v, i })).filter(o => o.v != null);
  if (!known.length) return "";
  const pt = o => (14 + o.i * 45.3).toFixed(1) + "," + (140 - o.v / 100 * 105).toFixed(1);
  const line = known.length > 1 ? '<polyline points="' + known.map(pt).join(" ") + '" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' : "";
  const dots = known.map(o => '<circle cx="' + (14 + o.i * 45.3).toFixed(1) + '" cy="' + (140 - o.v / 100 * 105).toFixed(1) + '" r="3.4" fill="' + color + '"/>').join("");
  return line + dots;
}
function saludInsights() {
  const out = [];
  const slp = lastNDays(7).map(k => (DB.days[k] || {}).sleepH).filter(x => x != null);
  if (slp.length >= 2) { const a = avg(slp); out.push({ tint: "t-purple", icon: "luna", b: "Duermes una media de " + a.toFixed(1) + "h.", p: a >= 7 ? "Buen descanso. Intenta mantener el ritmo." : "Intenta sumar algo más de sueño esta semana." }); }
  const str = lastNDays(7).map(k => (DB.days[k] || {}).stress).filter(x => x != null);
  if (str.length >= 2) { const a = avg(str); out.push({ tint: "t-purple", icon: "pulso", b: a >= 60 ? "Tu estrés está algo alto." : "Tu estrés se mantiene a raya.", p: a >= 60 ? "Planifica pausas activas en tu día." : "Sigue cuidando tus pausas." }); }
  const en = lastNDays(7).map(k => (DB.days[k] || {}).energy).filter(x => x != null);
  if (en.length >= 2) { out.push({ tint: "t-green", icon: "rayo", b: "Tu energía está registrada.", p: "La constancia en el check-in afina lo que Breathy puede contarte." }); }
  return out;
}

// ============================================================
// MODALES (hojas inferiores)
// ============================================================
const modal = document.getElementById("modal");
const sheet = document.getElementById("sheet");
function openSheet(html) { sheet.innerHTML = html; modal.classList.add("show"); }
function closeSheet() { modal.classList.remove("show"); sheet.innerHTML = ""; }
modal.addEventListener("click", e => { if (e.target === modal) closeSheet(); });

let iconPick = ICON_CHOICES[0];
function iconPickerHtml(selName) {
  return '<div class="seg" id="icon-seg">' + ICON_CHOICES.map(([n, t], i) =>
    '<button type="button" class="seg-ic ' + (n === selName ? "sel" : "") + '" data-ic="' + n + '" data-tint="' + t + '" style="flex:0 0 auto;min-width:46px;padding:9px"><span class="' + t + '" style="display:inline-flex;width:26px;height:26px;border-radius:8px;align-items:center;justify-content:center">' + small(ICONS[n]) + '</span></button>'
  ).join("") + '</div>';
}
function small(svg) { return svg.replace('viewBox="0 0 24 24"', 'viewBox="0 0 24 24" width="16" height="16"'); }

function openAddHabit(sec) {
  iconPick = ICON_CHOICES[0];
  const secOpts = SECTIONS.map(s => '<button type="button" data-sec="' + s.id + '" class="' + (s.id === sec ? "sel" : "") + '">' + s.title + '</button>').join("");
  openSheet('<div class="sheet-h"><h3>Nuevo hábito</h3><button class="sheet-x" data-action="close">' + ICONS.x + '</button></div>' +
    '<label>¿Qué hábito quieres cultivar?</label><input class="field" id="hb-name" placeholder="Ej. Leer 10 min" />' +
    '<label>¿Cuándo?</label><div class="seg" id="hb-sec">' + secOpts + '</div>' +
    '<label>Icono</label>' + iconPickerHtml("sol") +
    '<button class="btn-grad" data-action="save-habit">Añadir hábito</button>');
  document.getElementById("hb-sec").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; document.querySelectorAll("#hb-sec button").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); });
  wireIconSeg();
  setTimeout(() => document.getElementById("hb-name").focus(), 60);
}
function wireIconSeg() {
  const seg = document.getElementById("icon-seg"); if (!seg) return;
  seg.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; seg.querySelectorAll("button").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); iconPick = [b.dataset.ic, b.dataset.tint]; });
}
function openAddGoal() {
  iconPick = ICON_CHOICES[0];
  const existing = DB.goals.length ? '<label>Tus objetivos</label>' + DB.goals.map(g =>
    '<div class="goal" style="padding:8px 0"><span class="g-ic ' + g.tint + '">' + ICONS[g.icon] + '</span><div class="g-tx"><b>' + esc(g.name) + '</b><small>' + g.target + ' / semana</small></div><button class="sheet-x" data-action="del-goal" data-id="' + g.id + '">' + ICONS.x + '</button></div>'
  ).join("") : "";
  openSheet('<div class="sheet-h"><h3>Objetivos de la semana</h3><button class="sheet-x" data-action="close">' + ICONS.x + '</button></div>' +
    existing +
    '<label>Nuevo objetivo</label><input class="field" id="gl-name" placeholder="Ej. Surfear" />' +
    '<label>Veces por semana</label><div class="seg" id="gl-target">' + [1, 2, 3, 4, 5].map(n => '<button type="button" data-n="' + n + '" class="' + (n === 3 ? "sel" : "") + '">' + n + '</button>').join("") + '</div>' +
    '<label>Icono</label>' + iconPickerHtml("sol") +
    '<button class="btn-grad" data-action="save-goal">Añadir objetivo</button>');
  document.getElementById("gl-target").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; document.querySelectorAll("#gl-target button").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); });
  wireIconSeg();
}
function openCheckin() {
  const d = DB.days[todayKey()] || {};
  const seg = (id, opts, sel) => '<div class="seg" data-seg="' + id + '">' + opts.map((o, i) => '<button type="button" data-v="' + (i + 1) + '" class="' + ((i + 1) === sel ? "sel" : "") + '">' + o + '</button>').join("") + '</div>';
  openSheet('<div class="sheet-h"><h3>Tu check-in de hoy</h3><button class="sheet-x" data-action="close">' + ICONS.x + '</button></div>' +
    '<label>Energía</label>' + seg("energy", ["Baja", "Media", "Alta"], d.energy) +
    '<label>Claridad mental</label>' + seg("clarity", ["Baja", "Media", "Alta"], d.clarity) +
    '<label>Descanso</label>' + seg("rest", ["Bajo", "Normal", "Bueno"], d.rest) +
    '<label>Estrés</label>' + seg("stressL", ["Bajo", "Medio", "Alto"], d.stress == null ? 0 : d.stress >= 70 ? 3 : d.stress >= 45 ? 2 : 1) +
    '<label>¿Cuántas horas dormiste?</label><input class="field" id="ci-sleep" type="number" min="0" max="14" step="0.5" placeholder="Ej. 7.5" value="' + (d.sleepH != null ? d.sleepH : "") + '" />' +
    '<button class="btn-grad" data-action="save-checkin">Guardar check-in</button>');
  sheet.querySelectorAll("[data-seg]").forEach(s => s.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; s.querySelectorAll("button").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); }));
}
function openCreateExp() {
  openSheet('<div class="sheet-h"><h3>Nuevo experimento</h3><button class="sheet-x" data-action="close">' + ICONS.x + '</button></div>' +
    '<label>¿Qué quieres probar?</label><input class="field" id="ex-text" placeholder="Ej. Pasear 20 min al aire libre" />' +
    '<label>¿Qué esperas mejorar?</label><input class="field" id="ex-metric" placeholder="Ej. Claridad mental" />' +
    '<label>¿Durante cuántos días?</label><div class="seg" id="ex-days">' + [3, 5, 7].map(n => '<button type="button" data-n="' + n + '" class="' + (n === 5 ? "sel" : "") + '">' + n + ' días</button>').join("") + '</div>' +
    '<button class="btn-grad" data-action="save-exp">Crear experimento</button>');
  document.getElementById("ex-days").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; document.querySelectorAll("#ex-days button").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); });
}
function openSettings() {
  openSheet('<div class="sheet-h"><h3>Ajustes</h3><button class="sheet-x" data-action="close">' + ICONS.x + '</button></div>' +
    '<label>Tu nombre</label><input class="field" id="set-name" value="' + esc(DB.profile.name || "") + '" />' +
    '<button class="btn-grad" data-action="save-name2">Guardar</button>' +
    '<button class="seg" style="border:1px solid var(--line);background:#fff;color:var(--orange);border-radius:12px;padding:13px;font-weight:600;cursor:pointer" data-action="reset">Empezar de cero (borrar mis datos)</button>');
}

// ============================================================
// DELEGACIÓN DE EVENTOS (contenido dinámico)
// ============================================================
document.addEventListener("click", async e => {
  const goto = e.target.closest("[data-goto]");
  if (goto) { e.stopPropagation(); showScreen(goto.dataset.goto); return; }
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const a = el.dataset.action;
  if (a === "checkin") openCheckin();
  else if (a === "create-exp") openCreateExp();
  else if (a === "add-habit") openAddHabit(el.dataset.sec || "manana");
  else if (a === "close") closeSheet();
  else if (a === "habit-toggle") {
    const h = DB.habits.find(x => x.id === el.dataset.id); if (!h) return;
    const k = todayKey(); if (h.history[k]) delete h.history[k]; else h.history[k] = true;
    save(); renderRutina();
  }
  else if (a === "goal-tap") {
    const g = DB.goals.find(x => x.id === el.dataset.id); if (!g) return;
    const k = todayKey(); const i = g.dates.indexOf(k); if (i >= 0) g.dates.splice(i, 1); else g.dates.push(k);
    save(); renderHome();
  }
  else if (a === "exp-day") {
    const k = el.dataset.k; if (!DB.experiment) return;
    if (DB.experiment.days[k]) delete DB.experiment.days[k]; else DB.experiment.days[k] = true;
    save(); renderHome();
  }
  else if (a === "pill") {
    const group = el.dataset.group, wasActive = el.classList.contains("active");
    document.querySelectorAll(".vpill").forEach(x => x.classList.remove("active"));
    document.querySelectorAll(".vpanel").forEach(x => x.classList.remove("show"));
    if (!wasActive) { el.classList.add("active"); const p = document.querySelector('.vpanel[data-panel="' + group + '"]'); if (p) p.classList.add("show"); }
  }
  else if (a === "save-habit") {
    const name = (document.getElementById("hb-name").value || "").trim(); if (!name) return;
    const sec = (document.querySelector("#hb-sec button.sel") || {}).dataset?.sec || "manana";
    DB.habits.push({ id: uid("h"), name, section: sec, icon: iconPick[0], tint: iconPick[1], history: {} });
    save(); closeSheet(); renderRutina();
  }
  else if (a === "save-goal") {
    const name = (document.getElementById("gl-name").value || "").trim(); if (!name) return;
    const target = Number((document.querySelector("#gl-target button.sel") || {}).dataset?.n || 3);
    DB.goals.push({ id: uid("g"), name, target, icon: iconPick[0], tint: iconPick[1], dates: [] });
    save(); openAddGoal(); renderHome();
  }
  else if (a === "del-goal") { DB.goals = DB.goals.filter(g => g.id !== el.dataset.id); save(); openAddGoal(); renderHome(); }
  else if (a === "save-checkin") {
    const k = todayKey(); const d = DB.days[k] = DB.days[k] || {};
    const val = id => { const b = sheet.querySelector('[data-seg="' + id + '"] button.sel'); return b ? Number(b.dataset.v) : null; };
    if (val("energy")) d.energy = val("energy");
    if (val("clarity")) d.clarity = val("clarity");
    if (val("rest")) d.rest = val("rest");
    const sl = val("stressL"); if (sl) d.stress = sl === 3 ? 85 : sl === 2 ? 60 : 30;
    const sh = parseFloat(document.getElementById("ci-sleep").value); if (!isNaN(sh)) d.sleepH = sh;
    save(); closeSheet(); renderHome(); renderSalud();
  }
  else if (a === "save-exp") {
    const text = (document.getElementById("ex-text").value || "").trim();
    const metric = (document.getElementById("ex-metric").value || "").trim() || "Bienestar";
    if (!text) return;
    const targetDays = Number((document.querySelector("#ex-days button.sel") || {}).dataset?.n || 5);
    DB.experiment = { text, metric, startKey: todayKey(), targetDays, days: {} };
    save(); closeSheet(); renderHome();
  }
  else if (a === "save-text") {
    const t = (document.getElementById("write-text").value || "").trim(); if (!t) return;
    closeSheet(); await saveEntry("text", t, null, 0);
  }
  else if (a === "save-name2") { const v = (document.getElementById("set-name").value || "").trim(); if (v) { DB.profile.name = v; save(); closeSheet(); renderAll(); } }
  else if (a === "reset") { if (confirm("¿Seguro? Se borrarán todos tus datos de Breathy en este dispositivo.")) { localStorage.removeItem(STORE_KEY); DB = load(); save(); closeSheet(); checkOnboarding(); renderAll(); } }
});

// ---------- "Momento del día": foto ----------
let momentBlob = null;
document.getElementById("add-photo").addEventListener("click", () => document.getElementById("file-photo").click());
document.getElementById("file-photo").addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  momentBlob = await resizeImage(f);
  const img = document.getElementById("moment-photo");
  img.src = URL.createObjectURL(momentBlob); img.hidden = false;
  e.target.value = "";
});
document.getElementById("save-moment").addEventListener("click", async () => {
  if (!momentBlob) { document.getElementById("file-photo").click(); return; }
  await saveEntry("moment", "", momentBlob, 0);
  momentBlob = null;
  const img = document.getElementById("moment-photo"); img.hidden = true; img.src = "";
});
function resizeImage(file) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const MAX = 1280, s = Math.min(1, MAX / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
      c.toBlob(b => res(b), "image/jpeg", 0.82);
    };
    img.src = URL.createObjectURL(file);
  });
}

// ---------- care2 (nota "Cuídate") ----------
const care2 = document.getElementById("care2");
care2.querySelector(".care2-btn").addEventListener("click", () => care2.classList.add("open"));
care2.querySelector(".care2-close").addEventListener("click", () => care2.classList.remove("open"));

// ---------- avatar -> ajustes ----------
document.getElementById("avatar").addEventListener("click", openSettings);

// ---------- reloj de la barra de estado ----------
function tickClock() { const d = new Date(); document.getElementById("sb-clock").textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }

// ---------- utilidades ----------
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

// ============================================================
// ARRANQUE
// ============================================================
function renderAll() { renderHome(); renderRutina(); renderDiario(); renderPatrones(); renderSalud(); }
tickClock(); setInterval(tickClock, 30000);
checkOnboarding();
renderAll();
showScreen("home");
