// ---------- STATE ----------
const STORAGE_KEY = "breathe-app-data";

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { days: {}, bestStreak: 0, soundOn: true };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

let data = loadData();

function todayKey() {
  const d = new Date();
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

// day record: { mood: 1-5 or null, usedApp: bool }
function getDay(key) {
  if (!data.days[key]) data.days[key] = { mood: null, usedApp: false };
  return data.days[key];
}

function getMoodEmoji(mood) {
  switch (Number(mood)) {
    case 1:
      return "😔";
    case 2:
      return "😕";
    case 3:
      return "😐";
    case 4:
      return "🙂";
    case 5:
      return "😊";
    default:
      return "";
  }
}

function setMood(mood) {
  const key = todayKey();
  getDay(key).mood = mood;
  saveData();
  renderStreak();
}

function markUsedApp() {
  const key = todayKey();
  getDay(key).usedApp = true;
  saveData();
}

// ---------- STREAK LOGIC ----------
// A day counts as "calm" if mood >= 4 and usedApp is false.
function calculateStreak() {
  let streak = 0;
  let cursor = new Date();
  for (let i = 0; i < 3650; i++) {
    const key = cursor.toISOString().slice(0, 10);
    const rec = data.days[key];
    const isCalm = rec && rec.mood >= 4 && !rec.usedApp;

    if (isCalm) {
      streak++;
    } else if (i === 0 && !rec) {
      // today has no record yet — skip without breaking the streak
    } else {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function renderStreak() {
  const streak = calculateStreak();
  document.getElementById("streak-count").textContent = streak;
  if (streak > data.bestStreak) {
    data.bestStreak = streak;
    saveData();
  }
  document.getElementById("best-streak").textContent = data.bestStreak;

  const key = todayKey();
  const rec = data.days[key];
  document.querySelectorAll("#mood-row .mood-btn").forEach((btn) => {
    btn.classList.toggle(
      "selected",
      rec && Number(btn.dataset.mood) === rec.mood,
    );
  });
}

// ---------- MOOD BUTTONS (home screen) ----------
document.querySelectorAll("#mood-row .mood-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    setMood(Number(btn.dataset.mood));
  });
});

// ---------- MOOD BUTTONS (post-session check-in) ----------
document.querySelectorAll("#post-mood-row .mood-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll("#post-mood-row .mood-btn")
      .forEach((b) => b.classList.remove("selected"));
    btn.classList.add("selected");
    setMood(Number(btn.dataset.mood));
  });
});

// ---------- SCREEN NAVIGATION ----------
function showScreen(id) {
  document
    .querySelectorAll(".screen")
    .forEach((s) => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

document.getElementById("go-progress").addEventListener("click", () => {
  renderCalendar();
  showScreen("screen-progress");
});
document.getElementById("back-home").addEventListener("click", () => {
  renderStreak();
  showScreen("screen-home");
});

// ---------- SOUND TOGGLE ----------
const audioEl = document.getElementById("calm-audio");
const soundBtn = document.getElementById("sound-toggle");
function updateSoundIcon() {
  soundBtn.textContent = data.soundOn ? "🔊" : "🔇";
}
soundBtn.addEventListener("click", () => {
  data.soundOn = !data.soundOn;
  saveData();
  updateSoundIcon();
  if (data.soundOn) {
    audioEl.play().catch(() => {});
  } else {
    audioEl.pause();
  }
});
updateSoundIcon();

// ---------- BREATHING PATTERNS ----------
const PATTERNS = {
  box: {
    name: "Box breathing",
    phases: [
      { label: "Breathe in", seconds: 4, scale: 1.0 },
      { label: "Hold", seconds: 4, scale: 1.0 },
      { label: "Breathe out", seconds: 4, scale: 0.7 },
      { label: "Hold", seconds: 4, scale: 0.7 },
    ],
  },
  478: {
    name: "4-7-8 breathing",
    phases: [
      { label: "Breathe in", seconds: 4, scale: 1.0 },
      { label: "Hold", seconds: 7, scale: 1.0 },
      { label: "Breathe out", seconds: 8, scale: 0.7 },
    ],
  },
};

const TOTAL_CYCLES = 4;
let sessionTimer = null;
let currentPatternKey = "box";
let phaseIndex = 0;
let cycleIndex = 1;
let secondsLeft = 0;

document.querySelectorAll(".pattern-card").forEach((card) => {
  card.addEventListener("click", () => {
    currentPatternKey = card.dataset.pattern;
    startSession(currentPatternKey);
  });
});

function buildDots(count) {
  const dotsEl = document.getElementById("phase-dots");
  dotsEl.innerHTML = "";
  for (let i = 0; i < count; i++) {
    const d = document.createElement("div");
    d.className = "dot";
    dotsEl.appendChild(d);
  }
}

function updateDots(activeIndex) {
  document.querySelectorAll("#phase-dots .dot").forEach((d, i) => {
    d.classList.toggle("active", i === activeIndex);
  });
}

function startSession(key) {
  const pattern = PATTERNS[key];
  document.getElementById("session-pattern-name").textContent = pattern.name;
  phaseIndex = 0;
  cycleIndex = 1;
  buildDots(pattern.phases.length);
  markUsedApp();
  renderStreak();
  showScreen("screen-session");
  if (data.soundOn) audioEl.play().catch(() => {});
  runPhase(pattern);
}

function runPhase(pattern) {
  clearInterval(sessionTimer);
  const phase = pattern.phases[phaseIndex];
  secondsLeft = phase.seconds;

  document.getElementById("phase-label").textContent = phase.label;
  document.getElementById("count-label").textContent = secondsLeft;
  document.getElementById("circle-outer").style.transform =
    `scale(${phase.scale})`;
  document.getElementById("cycle-label").textContent =
    `Cycle ${cycleIndex} of ${TOTAL_CYCLES}`;
  updateDots(phaseIndex);

  sessionTimer = setInterval(() => {
    secondsLeft--;
    if (secondsLeft > 0) {
      document.getElementById("count-label").textContent = secondsLeft;
    } else {
      clearInterval(sessionTimer);
      phaseIndex++;
      if (phaseIndex >= pattern.phases.length) {
        phaseIndex = 0;
        cycleIndex++;
      }
      if (cycleIndex > TOTAL_CYCLES) {
        finishSession();
      } else {
        runPhase(pattern);
      }
    }
  }, 1000);
}

function finishSession() {
  clearInterval(sessionTimer);
  audioEl.pause();
  showScreen("screen-checkin");
}

document.getElementById("end-session").addEventListener("click", () => {
  clearInterval(sessionTimer);
  audioEl.pause();
  renderStreak();
  showScreen("screen-home");
});

document.getElementById("checkin-done").addEventListener("click", () => {
  renderStreak();
  showScreen("screen-home");
});

// ---------- CALENDAR ----------
function renderCalendar() {
  const grid = document.getElementById("cal-grid");
  grid.innerHTML = "";
  const dayLabels = ["Su", "M", "T", "W", "Th", "F", "Sa"];
  dayLabels.forEach((l) => {
    const el = document.createElement("div");
    el.className = "day-label";
    el.textContent = l;
    grid.appendChild(el);
  });

  const today = new Date();
  const endOfWeek = new Date(today);
  endOfWeek.setDate(today.getDate() + (6 - today.getDay()));

  const totalCells = 35;
  const startDate = new Date(endOfWeek);
  startDate.setDate(endOfWeek.getDate() - totalCells + 1);

  for (let i = 0; i < totalCells; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const rec = data.days[key];
    const cell = document.createElement("div");

    if (d > today) {
      cell.className = "cal-cell empty-cell";
    } else if (rec && rec.usedApp) {
      cell.className = "cal-cell used";
    } else if (rec && rec.mood >= 4) {
      cell.className = "cal-cell calm";
    } else {
      cell.className = "cal-cell";
    }
    grid.appendChild(cell);
    if (rec && rec.mood) {
      cell.textContent = getMoodEmoji(rec.mood);
    }
  }
}

// ---------- INIT ----------
renderStreak();

// Best-effort autoplay: browsers may block audible autoplay without user gesture.
window.addEventListener("load", () => {
  if (data.soundOn && audioEl) {
    audioEl.play().catch((err) => {
      // Autoplay blocked — keep sound state but log for debugging.
      console.log("Autoplay blocked or prevented by browser:", err);
    });
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js");
  }
});
