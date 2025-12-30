/* Habit Tracker – vanilla JS, state in localStorage
   - Month grid with habits x days
   - Progress per habit + overall + weekly rings
   - Export/Import JSON
*/
const LS_KEY = "habit-tracker-v2";
var currentTab = localStorage.getItem("ht2_tab") || "tracker";

const monthSelect = document.getElementById("monthSelect");
const yearInput = document.getElementById("yearInput");
const monthTitle = document.getElementById("monthTitle");
const trackerTable = document.getElementById("trackerTable");
const habitList = document.getElementById("habitList");
const weeksRow = document.getElementById("weeksRow");

const overallPctEl = document.getElementById("overallPct");
const doneCountEl = document.getElementById("doneCount");
const totalCountEl = document.getElementById("totalCount");
const perfectDaysEl = document.getElementById("perfectDays");

const addHabitBtn = document.getElementById("addHabitBtn");
const todayBtn = document.getElementById("todayBtn");
const printBtn = document.getElementById("printBtn");
const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");
const resetBtn = document.getElementById("resetBtn");

const habitDialog = document.getElementById("habitDialog");
const dialogTitle = document.getElementById("dialogTitle");
const habitNameInput = document.getElementById("habitNameInput");
const habitIconInput = document.getElementById("habitIconInput");
const habitIdInput = document.getElementById("habitIdInput");
const reminderEnabledInput = document.getElementById("reminderEnabledInput");
const weeklyGoalInput = document.getElementById("weeklyGoalInput");
const reminderTimeInput = document.getElementById("reminderTimeInput");


const MONTHS_PL = [
  "Styczeń","Luty","Marzec","Kwiecień","Maj","Czerwiec",
  "Lipiec","Sierpień","Wrzesień","Październik","Listopad","Grudzień"
];

function uid(){
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function defaultState(){
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  return {
    year: y,
    month: m,
    habits: [
      { id: uid(), name: "Wstać o 6:00", icon: "⏰" },
      { id: uid(), name: "Siłownia", icon: "🏋️" },
      { id: uid(), name: "10k kroków", icon: "🚶" },
      { id: uid(), name: "Czytanie / nauka", icon: "📚" },
      { id: uid(), name: "Brak alkoholu", icon: "🚫" },
      { id: uid(), name: "Journaling", icon: "📝" },
      { id: uid(), name: "Zimny prysznic", icon: "🚿" }
    ],
    // checks[year-month][habitId][day] = true/false; day is 1..31
    checks: {}
  };
}

let state = loadState();

// If storage contains an empty set of habits (e.g. after reset/import), seed defaults
if(!state.habits || state.habits.length===0){
  const d = defaultState();
  state.habits = d.habits;
  // keep existing checks if any, but ensure buckets exist for current month
  if(!state.checks) state.checks = {};
  saveState();
}
// Safety: jeśli stan został zapisany jako pusty (np. po resecie / migracji),
// to przywróć podstawowe nawyki, aby aplikacja nie startowała „pusta”.
if(!Array.isArray(state.habits) || state.habits.length === 0){
  const base = defaultState();
  state.habits = base.habits;
  state.checks = state.checks || {};
  // If there are no months yet, at least create the current month bucket
  // so Tracker renders immediately.
  const now = new Date();
  const mkNow = ymKey(now.getFullYear(), now.getMonth());
  if(!state.checks[mkNow] || typeof state.checks[mkNow] !== 'object') state.checks[mkNow] = {};
  // Ensure checks buckets exist for the seeded habits (prevents empty UI)
  // We don't touch existing months; we just guarantee that per-month objects
  // won't crash when rendering.
  Object.keys(state.checks).forEach(mk=>{
    if(!state.checks[mk] || typeof state.checks[mk] !== 'object') state.checks[mk] = {};
    state.habits.forEach(h=>{
      if(!state.checks[mk][h.id]) state.checks[mk][h.id] = {};
    });
  });
  try { saveState(); } catch(e) {}
}

function ymKey(year, month){ return `${year}-${String(month+1).padStart(2,"0")}`; }

function loadState(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(!raw) return defaultState();
    const parsed = JSON.parse(raw);
    // minimal migration guard
    if(!parsed.habits || !parsed.checks) return defaultState();

    // If habits got wiped (empty array) seed the starter habits so the UI isn't blank.
    if(Array.isArray(parsed.habits) && parsed.habits.length === 0){
      parsed.habits = defaultState().habits;
    }

    // reminder fields migration
    parsed.habits.forEach(h=>{
      if(typeof h.reminderEnabled !== "boolean") h.reminderEnabled = false;
      if(typeof h.reminderTime !== "string") h.reminderTime = "20:00";
      if(typeof h.weeklyGoal !== "number" || !isFinite(h.weeklyGoal) || h.weeklyGoal < 1 || h.weeklyGoal > 7) h.weeklyGoal = 4;
    });
    return parsed;
  }catch(e){
    return defaultState();
  }
}

function ymdKey(d){
  const y = d.getFullYear();
  const m = String(d.getMonth()+1).padStart(2,"0");
  const day = String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${day}`;
}
function monthKeyFromDate(d){
  return ymKey(d.getFullYear(), d.getMonth());
}
function humanDatePL(d){
  // DD.MM.YYYY (stable)
  const dd = String(d.getDate()).padStart(2,"0");
  const mm = String(d.getMonth()+1).padStart(2,"0");
  const yy = d.getFullYear();
  return `${dd}.${mm}.${yy}`;
}
function saveState(){
  localStorage.setItem(LS_KEY, JSON.stringify(state));
}

function ensureMonthBucket(year, month){
  const key = ymKey(year, month);
  if(!state.checks[key]) state.checks[key] = {};
  for(const h of state.habits){
    if(!state.checks[key][h.id]) state.checks[key][h.id] = {};
  }
}

function isDayAllChecked(day){
  const key = ymKey(state.year, state.month);
  ensureMonthBucket(state.year, state.month);
  if(!state.habits.length) return false;
  return state.habits.every(h => !!(state.checks[key] && state.checks[key][h.id] && state.checks[key][h.id][day]));
}

function toggleAllForDay(day){
  const key = ymKey(state.year, state.month);
  ensureMonthBucket(state.year, state.month);
  const shouldSet = !isDayAllChecked(day);
  for(const h of state.habits){
    state.checks[key][h.id][day] = shouldSet;
  }
  saveState();
  renderAll();
  if(currentTab === "stats") renderStats();
  if(currentTab === "history") renderHistory();
}

function daysInMonth(year, month){
  return new Date(year, month+1, 0).getDate();
}

function dayOfWeekMon0(date){
  // JS: 0=Sun..6=Sat -> convert to Mon=0..Sun=6
  const d = date.getDay();
  return (d + 6) % 7;
}

function computeWeeks(year, month){
  // Returns array of week objects: {label, days:[1..], pct}
  // Week boundaries: Monday..Sunday
  const dim = daysInMonth(year, month);
  const days = Array.from({length: dim}, (_,i)=>i+1);

  // map each day to week index based on monday-start calendar
  const weekMap = [];
  for(const day of days){
    const date = new Date(year, month, day);
    // compute ISO-ish week segment inside month:
    // shift to monday-start day index
    weekMap.push({day, dow: dayOfWeekMon0(date)});
  }

  // build weeks by scanning days and splitting on monday boundaries
  const weeks = [];
  let current = [];
  for(let i=0;i<weekMap.length;i++){
    const {day, dow} = weekMap[i];
    if(i===0){
      current.push(day);
    }else{
      // new week when dow==0 (Monday)
      if(dow===0){
        weeks.push(current);
        current = [day];
      }else{
        current.push(day);
      }
    }
  }
  if(current.length) weeks.push(current);

  // Limit display to max 6, like typical month view
  return weeks.map((daysArr, idx)=>({
    label: `Tydz. ${idx+1}`,
    days: daysArr
  }));
}

function pct(n,d){ return d===0 ? 0 : Math.round((n/d)*100); }

function renderMonthControls(){
  monthSelect.innerHTML = "";
  MONTHS_PL.forEach((name, idx)=>{
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = name;
    monthSelect.appendChild(opt);
  });
  monthSelect.value = String(state.month);
  yearInput.value = String(state.year);
}


// --------------------
// Streaks & weekly goals (computed)
// --------------------
function pad2(n){ return String(n).padStart(2,"0"); }
function dateKeyFromParts(y,m,d){ return `${y}-${pad2(m)}-${pad2(d)}`; }
function parseYmKey(ym){
  const parts = String(ym).split("-");
  return {y: parseInt(parts[0],10), m: parseInt(parts[1],10)};
}
function addDays(dateObj, delta){
  const d = new Date(dateObj.getTime());
  d.setDate(d.getDate()+delta);
  return d;
}
function startOfWeekMonday(dateObj){
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  const day = d.getDay(); // 0 Sun .. 6 Sat
  const diff = (day === 0 ? -6 : 1 - day);
  d.setDate(d.getDate() + diff);
  d.setHours(0,0,0,0);
  return d;
}
function buildHabitDateSets(){
  const sets = {};
  if(!state.checks) return sets;
  for(const ym of Object.keys(state.checks)){
    const bucket = state.checks[ym];
    if(!bucket) continue;
    const {y,m} = parseYmKey(ym);
    for(const habitId of Object.keys(bucket)){
      const days = bucket[habitId] || {};
      if(!sets[habitId]) sets[habitId] = new Set();
      for(const dStr of Object.keys(days)){
        if(days[dStr]){
          const d = parseInt(dStr,10);
          if(!isFinite(d)) continue;
          sets[habitId].add(dateKeyFromParts(y,m,d));
        }
      }
    }
  }
  return sets;
}

function getStreakAnchor(doneSet){
  // Duolingo-style: if today isn't done yet, streak counts up to yesterday
  const d = new Date();
  const todayKey = dateKeyFromParts(d.getFullYear(), d.getMonth()+1, d.getDate());
  if(doneSet && doneSet.has && !doneSet.has(todayKey)){
    d.setDate(d.getDate()-1);
  }
  return d;
}

function computeStreakCurrent(doneSet, refDate){
  let streak = 0;
  let d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  for(;;){
    const key = dateKeyFromParts(d.getFullYear(), d.getMonth()+1, d.getDate());
    if(!doneSet.has(key)) break;
    streak++;
    d = addDays(d, -1);
  }
  return streak;
}
function computeStreakBest(doneSet){
  if(!doneSet || doneSet.size===0) return 0;
  const dates = Array.from(doneSet).sort();
  let best = 1, cur = 1;
  for(let i=1;i<dates.length;i++){
    const prev = new Date(dates[i-1]);
    const curr = new Date(dates[i]);
    const diffDays = Math.round((curr - prev)/86400000);
    if(diffDays === 1){
      cur++;
      if(cur>best) best=cur;
    } else if(diffDays !== 0){
      cur = 1;
    }
  }
  return best;
}
function computeWeekProgress(doneSet, refDate){
  const start = startOfWeekMonday(refDate);
  let done = 0;
  for(let i=0;i<7;i++){
    const d = addDays(start, i);
    const key = dateKeyFromParts(d.getFullYear(), d.getMonth()+1, d.getDate());
    if(doneSet.has(key)) done++;
  }
  return done;
}

function renderHabitList(habitStats){
  habitList.innerHTML = "";
  const key = ymKey(state.year, state.month);
  ensureMonthBucket(state.year, state.month);

  const dim = daysInMonth(state.year, state.month);

  state.habits.forEach((h, i)=>{
    const wrap = document.createElement("div");
    wrap.className = "habitItem";

    const icon = document.createElement("div");
    icon.className = "icon";
    icon.textContent = h.icon || "✅";

    const name = document.createElement("div");
    name.className = "name";
    name.contentEditable = "true";
    name.spellcheck = false;
    name.textContent = h.name;
    name.addEventListener("blur", ()=>{
      h.name = name.textContent.trim() || h.name;
      saveState();
      renderAll();
    });

    // progress for this habit in current month
    let done = 0;
    for(let d=1; d<=dim; d++){
      if(state.checks[key][h.id][d]) done++;
    }
    const mini = document.createElement("div");
    mini.className = "mini";
    mini.textContent = `${pct(done, dim)}%`;

    
    const streakMini = document.createElement("div");
    streakMini.className = "mini";
    const st = habitStats && habitStats[h.id] ? (habitStats[h.id].currentStreak || 0) : 0;
    const best = habitStats && habitStats[h.id] ? (habitStats[h.id].bestStreak || 0) : 0;
    streakMini.style.opacity = st > 0 ? "1" : "0.55";
    streakMini.title = `Streak: ${st} • Najlepszy: ${best}`;
    streakMini.textContent = `🔥 ${st}`;
const actions = document.createElement("div");
    actions.className = "actions";

    const upBtn = document.createElement("button");
    upBtn.className = "iconBtn";
    upBtn.title = "Przesuń w górę";
    upBtn.textContent = "↑";
    upBtn.disabled = (i===0);
    upBtn.onclick = ()=>{ moveHabit(i, i-1); };

    const downBtn = document.createElement("button");
    downBtn.className = "iconBtn";
    downBtn.title = "Przesuń w dół";
    downBtn.textContent = "↓";
    downBtn.disabled = (i===state.habits.length-1);
    downBtn.onclick = ()=>{ moveHabit(i, i+1); };

    const editBtn = document.createElement("button");
    editBtn.className = "iconBtn";
    editBtn.title = "Edytuj";
    editBtn.textContent = "✎";
    editBtn.onclick = ()=> openHabitDialog(h);

    const delBtn = document.createElement("button");
    delBtn.className = "iconBtn";
    delBtn.title = "Usuń";
    delBtn.textContent = "🗑";
    delBtn.onclick = ()=>{
      if(confirm(`Usunąć nawyk: "${h.name}"?`)){
        deleteHabit(h.id);
      }
    };

    actions.append(upBtn, downBtn, editBtn, delBtn);
    wrap.append(icon, name, mini, streakMini, actions);
    habitList.appendChild(wrap);
  });
}

function moveHabit(from, to){
  const arr = state.habits;
  const [it] = arr.splice(from, 1);
  arr.splice(to, 0, it);
  saveState();
  renderAll();
}

function openHabitDialog(habit=null){
  if(habit){
    dialogTitle.textContent = "Edytuj nawyk";
    habitNameInput.value = habit.name;
    habitIconInput.value = habit.icon || "";
    habitIdInput.value = habit.id;
    reminderEnabledInput.checked = !!habit.reminderEnabled;
    reminderTimeInput.value = habit.reminderTime || "20:00";
  }else{
    dialogTitle.textContent = "Dodaj nawyk";
    habitNameInput.value = "";
    habitIconInput.value = "";
    habitIdInput.value = "";
    reminderEnabledInput.checked = false;
    reminderTimeInput.value = "20:00";
  }
  habitDialog.showModal();
}

habitDialog.addEventListener("close", ()=>{
  if(habitDialog.returnValue !== "default") return;
  const name = habitNameInput.value.trim();
  const icon = habitIconInput.value.trim() || "✅";
  const id = habitIdInput.value.trim();
  const remEnabled = !!reminderEnabledInput.checked;
  const remTime = (reminderTimeInput.value || "20:00").trim();
  if(!name) return;

  if(id){
    const h = state.habits.find(x=>x.id===id);
    if(h){ h.name = name; h.icon = icon; h.reminderEnabled = remEnabled; h.reminderTime = remTime; }
  }else{
    const newHabit = { id: uid(), name, icon, reminderEnabled: remEnabled, reminderTime: remTime };
    state.habits.push(newHabit);
  }
  ensureMonthBucket(state.year, state.month);
  saveState();
  renderAll();
});

function deleteHabit(habitId){
  state.habits = state.habits.filter(h=>h.id!==habitId);
  // keep checks (for possible restore), but hide from UI
  saveState();
  renderAll();
}

function renderWeeks(){
  weeksRow.innerHTML = "";
  const key = ymKey(state.year, state.month);
  const weeks = computeWeeks(state.year, state.month);
  const dim = daysInMonth(state.year, state.month);

  for(const w of weeks){
    const total = w.days.length * state.habits.length;
    let done = 0;
    for(const d of w.days){
      for(const h of state.habits){
        if(state.checks[key]?.[h.id]?.[d]) done++;
      }
    }
    const p = pct(done, total);

    const card = document.createElement("div");
    card.className = "weekCard";

    const ring = makeRing(p);
    ring.className = "ring";

    const txt = document.createElement("div");
    txt.className = "wkTxt";
    const l = document.createElement("div");
    l.className = "wkLabel";
    l.textContent = w.label;
    const v = document.createElement("div");
    v.className = "wkValue";
    v.textContent = `${p}%`;
    txt.append(l,v);

    card.append(ring, txt);
    weeksRow.appendChild(card);
  }
}

function makeRing(percent){
  const size = 44;
  const stroke = 6;
  const r = (size - stroke)/2;
  const c = 2 * Math.PI * r;
  const offset = c - (percent/100) * c;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));

  const bg = document.createElementNS(svg.namespaceURI, "circle");
  bg.setAttribute("cx", String(size/2));
  bg.setAttribute("cy", String(size/2));
  bg.setAttribute("r", String(r));
  bg.setAttribute("fill", "none");
  bg.setAttribute("stroke", "rgba(255,255,255,.10)");
  bg.setAttribute("stroke-width", String(stroke));

  const fg = document.createElementNS(svg.namespaceURI, "circle");
  fg.setAttribute("cx", String(size/2));
  fg.setAttribute("cy", String(size/2));
  fg.setAttribute("r", String(r));
  fg.setAttribute("fill", "none");
  fg.setAttribute("stroke", "rgba(57,217,138,.95)");
  fg.setAttribute("stroke-width", String(stroke));
  fg.setAttribute("stroke-linecap", "round");
  fg.setAttribute("stroke-dasharray", String(c));
  fg.setAttribute("stroke-dashoffset", String(offset));
  fg.setAttribute("transform", `rotate(-90 ${size/2} ${size/2})`);

  svg.append(bg, fg);
  return svg;
}

function renderTable(habitStats){
  ensureMonthBucket(state.year, state.month);
  const y = state.year;
  const m = state.month;
  const key = ymKey(y, m);
  const dim = daysInMonth(y, m);

  monthTitle.textContent = `${MONTHS_PL[m]} ${y}`;

  // header
  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  const th0 = document.createElement("th");
  th0.textContent = "Nawyk";
  hr.appendChild(th0);

  for(let d=1; d<=dim; d++){
    const th = document.createElement("th");
    th.className = "dayHdr";
    // day number
    const dayNum = document.createElement("div");
    dayNum.textContent = String(d);
    dayNum.style.fontWeight = "600";

    // action: mark/unmark all habits for that day
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dayAllBtn";
    btn.dataset.day = String(d);
    btn.textContent = isDayAllChecked(d) ? "Odznacz" : "Zaznacz";
    btn.title = "Zaznacz/odznacz wszystkie nawyki w tym dniu";
    btn.addEventListener("click", (e)=>{
      e.preventDefault();
      e.stopPropagation();
      toggleAllForDay(d);
      // full rerender so header buttons + week rings refresh
      renderAll();
    });

    th.appendChild(dayNum);
    th.appendChild(btn);
    // small weekend hint (Mon=0)
    const dow = dayOfWeekMon0(new Date(y,m,d));
    if(dow>=5) th.style.color = "rgba(255,255,255,.75)";
    hr.appendChild(th);
  }
  const thEnd = document.createElement("th");
  thEnd.textContent = "Postęp";
  hr.appendChild(thEnd);
  thead.appendChild(hr);

  const tbody = document.createElement("tbody");

  // rows per habit
  state.habits.forEach((h)=>{
    const tr = document.createElement("tr");
    const tdName = document.createElement("td");
    tdName.textContent = `${h.icon ? h.icon+" " : ""}${h.name}`;
    tr.appendChild(tdName);

    let done = 0;
    for(let d=1; d<=dim; d++){
      const td = document.createElement("td");
      const boxWrap = document.createElement("div");
      boxWrap.className = "chk";
      const cb = document.createElement("checkbox"); // placeholder; will replace with input
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = !!state.checks[key][h.id][d];
      input.addEventListener("change", ()=>{
        state.checks[key][h.id][d] = input.checked;
        saveState();
        // cheap partial refresh (stats + row progress + week rings)
        renderAll();
      });
      if(input.checked) done++;
      boxWrap.appendChild(input);
      td.appendChild(boxWrap);
      tr.appendChild(td);
    }

    const tdEnd = document.createElement("td");
    tdEnd.className = "rowEnd";
    tdEnd.textContent = `${pct(done, dim)}%`;
    tr.appendChild(tdEnd);

    tbody.appendChild(tr);
  });

  // footer totals by day + overall
  const tfoot = document.createElement("tfoot");
  const fr = document.createElement("tr");
  const ft0 = document.createElement("td");
  ft0.textContent = "Suma dnia";
  fr.appendChild(ft0);

  let totalChecks = 0;
  let doneChecks = 0;
  let perfectDays = 0;

  for(let d=1; d<=dim; d++){
    const td = document.createElement("td");
    let dayDone = 0;
    for(const h of state.habits){
      totalChecks++;
      if(state.checks[key][h.id][d]){
        dayDone++; doneChecks++;
      }
    }
    if(state.habits.length>0 && dayDone === state.habits.length) perfectDays++;
    td.style.textAlign = "center";
    td.textContent = state.habits.length ? `${pct(dayDone, state.habits.length)}%` : "-";
    fr.appendChild(td);
  }
  const ftEnd = document.createElement("td");
  ftEnd.className = "rowEnd";
  const overall = pct(doneChecks, totalChecks);
  ftEnd.textContent = `${overall}%`;
  fr.appendChild(ftEnd);
  tfoot.appendChild(fr);

  trackerTable.innerHTML = "";
  trackerTable.append(thead, tbody, tfoot);

  // KPIs
  overallPctEl.textContent = `${overall}%`;
  doneCountEl.textContent = String(doneChecks);
  totalCountEl.textContent = String(totalChecks);
  perfectDaysEl.textContent = String(perfectDays);
}


// ----------------- Reminders (simple local notifications while app is open) -----------------
let reminderTimers = [];

function clearReminderTimers(){
  reminderTimers.forEach(t => clearTimeout(t));
  reminderTimers = [];
}

function requestNotifPermissionIfNeeded(){
  if(!("Notification" in window)) return Promise.resolve("unsupported");
  if(Notification.permission === "granted" || Notification.permission === "denied"){
    return Promise.resolve(Notification.permission);
  }
  return Notification.requestPermission();
}

function msUntilTime(hhmm){
  const [hh, mm] = (hhmm || "20:00").split(":").map(x=>parseInt(x,10));
  const now = new Date();
  const target = new Date(now);
  target.setHours(isNaN(hh)?20:hh, isNaN(mm)?0:mm, 0, 0);
  if(target <= now){
    // next day
    target.setDate(target.getDate() + 1);
  }
  return target.getTime() - now.getTime();
}

function fireReminder(habit){
  const title = "Przypomnienie";
  const body = habit.icon ? `${habit.icon} ${habit.name}` : habit.name;

  if("Notification" in window && Notification.permission === "granted"){
    try{
      new Notification(title, { body, tag: "habit-reminder-"+habit.id });
    }catch(e){
      // fallback
      alert(body);
    }
  }else{
    // fallback in-app
    // (deliberately minimal – you can later replace with toast)
    console.log("REMINDER:", body);
  }
  // reschedule
  scheduleSingleReminder(habit);
}



function scheduleSingleReminder(h){
  if(!h || !h.reminderEnabled) return;
  const key = "habit:"+h.id;
  if(reminderTimers[key]){
    clearTimeout(reminderTimers[key]);
    delete reminderTimers[key];
  }
  const ms = msUntilTime(h.reminderTime || "20:00");
  reminderTimers[key] = setTimeout(()=>fireReminder(h), ms);
}

function scheduleReminders(){
  clearReminderTimers();

  const enabledHabits = (state.habits || []).filter(h => h && h.reminderEnabled);
  if(enabledHabits.length === 0) return;

  // ask permission once per session if any reminders enabled
  requestNotifPermissionIfNeeded().then(()=>{});

  enabledHabits.forEach(h=>{
    const delay = msUntilTime(h.reminderTime || "20:00");
    const t = setTimeout(()=> fireReminder(h), delay);
    reminderTimers.push(t);
  });
}


function renderAll(){
  const habitDateSets = buildHabitDateSets();
  const today = new Date();
  const refDate = (state.year===today.getFullYear() && state.month===today.getMonth()+1)
    ? today
    : new Date(state.year, state.month-1, daysInMonth(state.year, state.month));
  const habitStats = {};
  for(const h of state.habits){
    const set = habitDateSets[h.id] || new Set();
    habitStats[h.id] = {
      currentStreak: computeStreakCurrent(set, getStreakAnchor(set)),
      bestStreak: computeStreakBest(set),
      weekDone: computeWeekProgress(set, refDate),
      weekGoal: (typeof h.weeklyGoal==="number" ? h.weeklyGoal : 4)
    };
  }
  renderHabitList(habitStats);
  renderWeeks();
  renderTable(habitStats);
  scheduleReminders();

    if(currentTab==="history") renderHistory();
    if(currentTab==="stats") renderStats();
  }


function setToToday(){
  const now = new Date();
  state.year = now.getFullYear();
  state.month = now.getMonth();
  saveState();
  renderMonthControls();
  renderAll();
}

// events
monthSelect.addEventListener("change", ()=>{
  state.month = Number(monthSelect.value);
  saveState();
  renderAll();
});
yearInput.addEventListener("change", ()=>{
  state.year = Number(yearInput.value);
  saveState();
  renderAll();
});

addHabitBtn.addEventListener("click", ()=>openHabitDialog());
todayBtn.addEventListener("click", setToToday);
printBtn.addEventListener("click", ()=>window.print());

exportBtn.addEventListener("click", ()=>{
  const blob = new Blob([JSON.stringify(state, null, 2)], {type:"application/json"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `habit-tracker-${ymKey(state.year,state.month)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

importInput.addEventListener("change", async ()=>{
  const file = importInput.files?.[0];
  if(!file) return;
  try{
    const text = await file.text();
    const parsed = JSON.parse(text);
    // basic validation
    if(!parsed.habits || !parsed.checks) throw new Error("Niepoprawny plik");
    state = parsed;
    saveState();
    renderMonthControls();
    renderAll();
  }catch(e){
    alert("Nie udało się zaimportować pliku JSON.");
  }finally{
    importInput.value = "";
  }
});

resetBtn.addEventListener("click", ()=>{
  if(confirm("Na pewno zresetować dane? (To usunie zapis z przeglądarki)")){
    localStorage.removeItem(LS_KEY);
    state = defaultState();
    saveState();
    renderMonthControls();
    renderAll();
  }
});

// init
renderMonthControls();
// First paint (previous versions loaded directly into the tracker view)
try{ renderAll(); }catch(e){ console.error(e); }


// -----------------------------
// Tabs
// Tabs: Tracker / Historia / Statystyki
(function(){
  const tabBtnTracker = document.getElementById("tabBtnTracker");
  const tabBtnHistory = document.getElementById("tabBtnHistory");
  const tabBtnStats = document.getElementById("tabBtnStats");

  const viewTracker = document.getElementById("viewTracker");
  const viewHistory = document.getElementById("viewHistory");
  const viewStats = document.getElementById("viewStats");

  // If index.html doesn't include tabs yet, do nothing (keeps backward compatibility)
  if(!tabBtnTracker || !tabBtnHistory || !tabBtnStats || !viewTracker || !viewHistory || !viewStats){
    return;
  }

  function setActiveTab(which){
    currentTab = which;
    const tabs = [
      {btn: tabBtnTracker, view: viewTracker, key:"tracker"},
      {btn: tabBtnHistory, view: viewHistory, key:"history"},
      {btn: tabBtnStats, view: viewStats, key:"stats"},
    ];
    for(const t of tabs){
      const on = t.key === which;
      t.btn.classList.toggle("active", on);
      t.view.classList.toggle("active", on);
      t.view.setAttribute("aria-hidden", on ? "false" : "true");
    }
    // Charts (stats) depend on element sizes; when a view just became visible
    // its canvases can still report 0 width/height in the same tick.
    // Defer rendering to the next frame to ensure layouts are calculated.
    if(which === "history"){
      requestAnimationFrame(() => renderHistory());
    }
    if(which === "stats"){
      requestAnimationFrame(() => renderStats());
    }
    if(which === "tracker"){
      requestAnimationFrame(() => renderAll());
    }
  }

  tabBtnTracker.addEventListener("click", ()=>setActiveTab("tracker"));
  tabBtnHistory.addEventListener("click", ()=>setActiveTab("history"));
  tabBtnStats.addEventListener("click", ()=>setActiveTab("stats"));

  // -----------------------------
  // Historia (miesięczna)
  const historyYear = document.getElementById("historyYear");
  const historyMonth = document.getElementById("historyMonth");
  const historyOnlyActive = document.getElementById("historyOnlyActive");
  const historySummary = document.getElementById("historySummary");
  const historyList = document.getElementById("historyList");
  const historyRefresh = document.getElementById("historyRefresh");


  // -----------------------------
  // Statystyki
  const statsRange = document.getElementById("statsRange");
  const statsSummary = document.getElementById("statsSummary");
  const statsSpark = document.getElementById("statsSpark");
  const statsHabitsTable = document.getElementById("statsHabitsTable");
  const statsRefresh = document.getElementById("statsRefresh");

  function clamp(n, a, b){ return Math.max(a, Math.min(b, n)); }

  function getCheck(habitId, d){
    const mk = ymKey(d.getFullYear(), d.getMonth());
    const dd = d.getDate();
    const month = state.checks[mk] || {};
    return !!(month[habitId] && month[habitId][dd]);
  }

  function listDatesBack(days){
    const out = [];
    const today = new Date();
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    for(let i=days-1;i>=0;i--){
      const d = new Date(end);
      d.setDate(d.getDate()-i);
      out.push(d);
    }
    return out;
  }

  function renderSparkline(values){
    // values: 0..100
    const w = 600, h = 110, pad = 10;
    const n = values.length || 1;
    const xs = (i)=> pad + (w-2*pad) * (n===1 ? 0 : (i/(n-1)));
    const ys = (v)=> pad + (h-2*pad) * (1 - clamp(v,0,100)/100);
    let d = "";
    values.forEach((v,i)=>{
      const x = xs(i), y = ys(v);
      d += (i===0 ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2) + " ";
    });
    const last = values[values.length-1] ?? 0;
    const avg = values.reduce((a,b)=>a+b,0)/(values.length||1);
    statsSpark.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-label="Trend ukończeń">
        <path d="${d}" fill="none" stroke="currentColor" stroke-width="3" opacity="0.9"/>
        <path d="M${pad} ${ys(avg)} L${w-pad} ${ys(avg)}" stroke="currentColor" stroke-width="1" opacity="0.25"/>
        <text x="${w-pad}" y="${pad+12}" text-anchor="end" font-size="12" opacity="0.7">avg ${avg.toFixed(0)}%</text>
        <text x="${w-pad}" y="${h-pad}" text-anchor="end" font-size="12" opacity="0.7">last ${last.toFixed(0)}%</text>
      </svg>
    `;
  }

  // ---- Canvas charts (Stats) ----
  function withHiDPICanvas(canvas){
    if(!canvas) return null;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || canvas.width || 1);
    const cssH = Math.max(1, rect.height || canvas.height || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr,0,0,dpr,0,0);
    return {ctx, w: cssW, h: cssH};
  }

  function getAccent(){
    const v = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    return v || "#34d399";
  }

  function drawLineChart(canvas, values, labels){
    const pack = withHiDPICanvas(canvas);
    if(!pack) return;
    const {ctx, w, h} = pack;
    ctx.clearRect(0,0,w,h);
    const padL = 36, padR = 10, padT = 10, padB = 24;
    const iw = w - padL - padR;
    const ih = h - padT - padB;
    const n = Math.max(1, values.length);
    const maxV = 100;
    const minV = 0;
    const xAt = (i)=> padL + (n===1 ? 0 : (i/(n-1))*iw);
    const yAt = (v)=> padT + (1 - (clamp(v,minV,maxV)-minV)/(maxV-minV)) * ih;

    // grid
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    for(let g=0; g<=4; g++){
      const y = padT + (g/4)*ih;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL+iw, y); ctx.stroke();
      const val = Math.round(maxV - (g/4)*(maxV-minV));
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto";
      ctx.fillText(val+"%", 6, y+4);
    }

    // line
    const col = getAccent();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    values.forEach((v,i)=>{
      const x = xAt(i);
      const y = yAt(v);
      if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    ctx.stroke();

    // dots
    ctx.fillStyle = col;
    values.forEach((v,i)=>{
      const x = xAt(i);
      const y = yAt(v);
      ctx.beginPath(); ctx.arc(x,y,2.8,0,Math.PI*2); ctx.fill();
    });

    // x labels (first/mid/last)
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto";
    const pick = [0, Math.floor((n-1)/2), n-1].filter((v,i,a)=>a.indexOf(v)===i);
    pick.forEach(i=>{
      const txt = labels && labels[i] ? labels[i] : String(i+1);
      const x = xAt(i);
      ctx.fillText(txt, Math.max(padL, Math.min(x-18, w-60)), h-8);
    });
  }

  function drawBarChart(canvas, items){
    // items: [{label,value(0..100)}]
    const pack = withHiDPICanvas(canvas);
    if(!pack) return;
    const {ctx, w, h} = pack;
    ctx.clearRect(0,0,w,h);
    const padL = 10, padR = 10, padT = 10, padB = 18;
    const iw = w - padL - padR;
    const ih = h - padT - padB;
    const col = getAccent();
    const n = Math.max(1, items.length);
    const gap = 8;
    const bw = (iw - gap*(n-1)) / n;

    // baseline
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, padT+ih); ctx.lineTo(padL+iw, padT+ih); ctx.stroke();

    items.forEach((it,i)=>{
      // Be defensive: values may arrive as strings ("23" / "23%") or be undefined in older exports
      const vRaw = Number(String(it.value ?? "0").replace("%", ""));
      const v = Number.isFinite(vRaw) ? clamp(vRaw,0,100) : 0;
      const bh = (v/100)*ih;
      const x = padL + i*(bw+gap);
      const y = padT + (ih-bh);
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      ctx.fillRect(x, padT, bw, ih);
      ctx.fillStyle = col;
      ctx.fillRect(x, y, bw, bh);
      // label
      ctx.save();
      ctx.translate(x + bw/2, h-4);
      ctx.rotate(-Math.PI/6);
      ctx.fillStyle = "rgba(255,255,255,0.60)";
      ctx.font = "12px system-ui, -apple-system, Segoe UI, Roboto";
      const t = (it.label||"").slice(0,10);
      ctx.textAlign = "center";
      ctx.fillText(t, 0, 0);
      ctx.restore();
    });
  }

  function kpi(title, value, hint=""){
    return `
      <div class="kpi">
        <div class="kTitle">${escapeHtml(title)}</div>
        <div class="kValue">${escapeHtml(value)}</div>
        ${hint ? `<div class="kHint">${escapeHtml(hint)}</div>` : ""}
      </div>
    `;
  }

  function computeStreakForHabit(habitId){
    // current streak up to today
    const today = new Date();
    let d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    let cur = 0;
    while(getCheck(habitId, d)){
      cur++;
      d.setDate(d.getDate()-1);
    }
    // best streak across all recorded checks
    // We'll scan back 3650 days max to keep it fast.
    const maxDays = 3650;
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    let best = 0, run = 0;
    for(let i=maxDays-1;i>=0;i--){
      const x = new Date(end);
      x.setDate(x.getDate()-i);
      if(getCheck(habitId, x)){
        run++;
        if(run>best) best=run;
      } else {
        run=0;
      }
    }
    return {cur, best};
  }

  function renderStats(){
    if(!statsRange || !statsSummary || !statsSpark || !statsHabitsTable) return;

    const days = parseInt(statsRange.value || "30", 10);
    const dates = listDatesBack(days);

    const habits = state.habits || [];
    const totalPossible = dates.length * habits.length;

    let totalDone = 0;
    let perfectDays = 0;
    const dailyPct = [];

    dates.forEach(d=>{
      let done = 0;
      habits.forEach(h=>{
        if(getCheck(h.id, d)) done++;
      });
      totalDone += done;
      const pct = habits.length ? (done / habits.length * 100) : 0;
      dailyPct.push(pct);
      if(habits.length && done===habits.length) perfectDays++;
    });

    const overallPct = totalPossible ? (totalDone/totalPossible*100) : 0;

    // best day label
    let bestIdx = 0;
    for(let i=1;i<dailyPct.length;i++) if(dailyPct[i] > dailyPct[bestIdx]) bestIdx=i;
    const bestDay = dates[bestIdx] ? humanDatePL(dates[bestIdx]) : "-";

    statsSummary.innerHTML = [
      kpi("Ukończenia", `${totalDone}/${totalPossible}`, `${overallPct.toFixed(0)}% w wybranym zakresie`),
      kpi("Dni z kompletem", String(perfectDays), `Najlepszy dzień: ${bestDay}`),
      kpi("Średnio dziennie", `${(totalDone/(dates.length||1)).toFixed(1)}`, `z ${habits.length} nawyków`)
    ].join("");

    renderSparkline(dailyPct);

    // charts
    // (rendered after layout so canvases have a real size)
    const dailyLabels = dates.map(d=>humanDatePL(d));
    // Build per-habit stats once and reuse them for both the table and charts.
    // This avoids subtle discrepancies and guarantees that "Top nawyki (%)"
    // matches what the user sees in the list below.
    const habitRows = habits.map(h=>{
      let done = 0;
      dates.forEach(d=>{ if(getCheck(h.id, d)) done++; });
      const pct = dates.length ? (done / dates.length * 100) : 0;
      return { habit: h, name: (h.icon ? `${h.icon} ${h.name}` : h.name), done, pct };
    });

    const top = habitRows
      .filter(x => Number.isFinite(x.pct) && (x.done > 0))
      .sort((a,b)=> (b.pct-a.pct) || (b.done-a.done))
      .slice(0,8);

    const drawCharts = () => {
      drawLineChart(document.getElementById('statsChartDaily'), dailyPct, dailyLabels);
      const topVals = top.map(x=>Number(x.pct)).map(v=> (Number.isFinite(v) ? v : 0));
      const topLabels = top.map(x=>String(x.name));
      const topCanvas = document.getElementById('statsChartHabits');
      if(!topCanvas) return;
      if(topVals.length === 0){
        // czytelny komunikat zamiast pustego wykresu
        const ctx = topCanvas.getContext('2d');
        if(ctx){
          ctx.clearRect(0,0,topCanvas.width, topCanvas.height);
          ctx.save();
          ctx.fillStyle = '#9aa3af';
          ctx.font = '13px system-ui, -apple-system, Segoe UI, Roboto, Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Brak danych w wybranym zakresie', topCanvas.width/2, topCanvas.height/2);
          ctx.restore();
        }
      } else {
      // drawBarChart expects items in format: [{label, value(0..100)}]
      const topItems = topLabels.map((label, i) => ({
        label,
        value: topVals[i] ?? 0
      }));
      drawBarChart(topCanvas, topItems);
      }
    };
    // double RAF is robust when switching tabs
    requestAnimationFrame(() => requestAnimationFrame(drawCharts));

    // per habit table
    const tbody = statsHabitsTable.querySelector("tbody");
    tbody.innerHTML = "";
    const rows = habits.map(h=>{
      let done = 0;
      dates.forEach(d=>{ if(getCheck(h.id,d)) done++; });
      const pct = dates.length ? (done/dates.length*100) : 0;
      const st = computeStreakForHabit(h.id);
      return {h, done, pct, cur: st.cur, best: st.best};
    }).sort((a,b)=> b.pct - a.pct);

    rows.forEach(r=>{
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(r.h.icon || "✅")} ${escapeHtml(r.h.name)}</td>
        <td>${r.done}/${dates.length}</td>
        <td>${r.pct.toFixed(0)}%</td>
        <td>🔥 ${r.cur}</td>
        <td>🏆 ${r.best}</td>
      `;
      tbody.appendChild(tr);
    });
  }


  function escapeHtml(s){
    return String(s)
      .replace(/&/g,'&amp;')
      .replace(/</g,'&lt;')
      .replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;')
      .replace(/'/g,'&#039;');
  }

  function fmtPL(d){
    const dd = String(d.getDate()).padStart(2,"0");
    const mm = String(d.getMonth()+1).padStart(2,"0");
    const yy = d.getFullYear();
    return `${dd}.${mm}.${yy}`;
  }
  function weekdayPL(d){
    // 0=Sun
    const days = ["Nd","Pn","Wt","Śr","Cz","Pt","So"];
    return days[d.getDay()];
  }

  function getHabitMap(){
    const map = new Map();
    for(const h of (state?.habits || [])){
      map.set(h.id, h);
    }
    return map;
  }

  function doneForDate(d){
    const y = d.getFullYear();
    const m = d.getMonth();
    const day = d.getDate(); // 1..31
    const mk = ymKey(y, m);
    const bucket = (state.checks && state.checks[mk]) ? state.checks[mk] : null;
    if(!bucket) return [];
    const out = [];
    for(const [hid, days] of Object.entries(bucket)){
      if(days && days[day]){
        out.push(hid);
      }
    }
    return out;
  }

  function populateHistorySelectors(){
    if(!historyYear || !historyMonth) return;
    // lata na podstawie zapisanych danych + bieżący
    const years = new Set([state.year, new Date().getFullYear()]);
    if(state.checks){
      for(const k of Object.keys(state.checks)){
        // format: YYYY-MM
        const y = parseInt(String(k).slice(0,4), 10);
        if(Number.isFinite(y)) years.add(y);
      }
    }
    const ys = Array.from(years).sort((a,b)=>a-b);
    historyYear.innerHTML = ys.map(y=>`<option value="${y}">${y}</option>`).join("");
    historyYear.value = String(state.year);
    historyMonth.innerHTML = MONTHS_PL.map((m,i)=>`<option value="${i}">${m}</option>`).join("");
    historyMonth.value = String(state.month);
  }

  function renderHistory(){
    if(!historyList) return;
    populateHistorySelectors();
    const y = historyYear ? parseInt(historyYear.value, 10) : state.year;
    const m = historyMonth ? parseInt(historyMonth.value, 10) : state.month;
    const onlyActiveDays = historyOnlyActive ? !!historyOnlyActive.checked : true;
    const habitMap = getHabitMap();
    const totalHabits = (state?.habits || []).length || 0;

    // Miesięczne podsumowanie (liczone z całego miesiąca, niezależnie od filtrowania listy dni)
    let monthDone = 0;
    let monthPerfectDays = 0;
    let bestDay = { day: 1, done: -1 };

    const daysIn = new Date(y, m+1, 0).getDate();
    const rows = [];
    for(let day=1; day<=daysIn; day++){
      const d = new Date(y, m, day, 12,0,0,0);
      const doneIds = doneForDate(d);
      const doneNames = doneIds
        .map(id => habitMap.get(id)?.name || "")
        .filter(Boolean);

      // podsumowanie miesiąca
      monthDone += doneNames.length;
      if(totalHabits && doneNames.length === totalHabits) monthPerfectDays += 1;
      if(doneNames.length > bestDay.done) bestDay = { day, done: doneNames.length };

      const pct = totalHabits ? Math.round((doneNames.length / totalHabits) * 100) : 0;
      if(onlyActiveDays && doneNames.length === 0) continue;
      rows.push({d, doneNames, pct});
    }

    // najnowsze na górze
    rows.sort((a,b)=>b.d - a.d);

    // render miesięcznego podsumowania
    if(historySummary){
      const monthPossible = totalHabits * daysIn;
      const monthPct = monthPossible ? Math.round((monthDone / monthPossible) * 100) : 0;
      const avgPerDay = daysIn ? (monthDone / daysIn) : 0;
      const bestDate = new Date(y, m, bestDay.day, 12,0,0,0);
      const bestLabel = `${bestDate.getDate().toString().padStart(2,'0')}.${(bestDate.getMonth()+1).toString().padStart(2,'0')}.${bestDate.getFullYear()}`;

      historySummary.innerHTML = `
        <div class="kpi">
          <div class="kpiLabel">Ukończenia</div>
          <div class="kpiValue">${monthDone}/${monthPossible}</div>
          <div class="kpiSub">${monthPct}% w miesiącu • średnio ${avgPerDay.toFixed(1)}/dzień</div>
        </div>
        <div class="kpi">
          <div class="kpiLabel">Dni z kompletem</div>
          <div class="kpiValue">${monthPerfectDays}</div>
          <div class="kpiSub">na ${daysIn} dni</div>
        </div>
        <div class="kpi">
          <div class="kpiLabel">Najlepszy dzień</div>
          <div class="kpiValue">${bestLabel}</div>
          <div class="kpiSub">${bestDay.done}/${totalHabits} nawyków</div>
        </div>
      `;
    }

    if(rows.length === 0){
      historyList.innerHTML = `<div class="muted">Brak danych w tym miesiącu.</div>`;
      return;
    }

    historyList.innerHTML = rows.map(r=>{
      const items = r.doneNames.length
        ? r.doneNames.map(n=>`<span class="historyChip">${escapeHtml(n)}</span>`).join("")
        : `<span class="muted">Brak</span>`;
      return `
        <div class="historyDay">
          <div class="historyDayHead">
            <div class="historyDate">${weekdayPL(r.d)} • ${fmtPL(r.d)}</div>
            <div class="historyPct">${r.pct}%</div>
          </div>
          <div class="historyItems">${items}</div>
        </div>
      `;
    }).join("");
  }

  if(historyRefresh) historyRefresh.addEventListener("click", renderHistory);
  if(historyYear) historyYear.addEventListener("change", ()=>{ state.year = parseInt(historyYear.value,10); renderAll(); });
  if(historyMonth) historyMonth.addEventListener("change", ()=>{ state.month = parseInt(historyMonth.value,10); renderAll(); });
  if(historyOnlyActive) historyOnlyActive.addEventListener("change", renderHistory);

  if(statsRefresh) statsRefresh.addEventListener("click", renderStats);
  if(statsRange) statsRange.addEventListener("change", renderStats);

  // Expose for debugging if needed
  window.__htRenderHistory = renderHistory;
  window.__htRenderStats = renderStats;

})();