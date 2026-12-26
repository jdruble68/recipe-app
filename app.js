// Dawn's Family GF/DF Meal Planner Application Logic
// Saved at: G:\Shared drives\INFOTECH\GOOGLE\AntiGravity Projects\RecipeApp

const API_BASE = window.location.protocol.startsWith("http")
  ? ""
  : "http://localhost:3456";

const DAYS_OF_WEEK = [
  { key: "Sunday", defaultVibe: "pioneer", note: "Sunday Ranch Classic" },
  { key: "Monday", defaultVibe: "low", note: "Busy Work + School Start" },
  { key: "Tuesday", defaultVibe: "seafood", note: "Seasoned Salmon + Grace's Swap" },
  { key: "Wednesday", defaultVibe: "low", note: "Midweek Slow Cooker Relief" },
  { key: "Thursday", defaultVibe: "seafood", note: "Seasoned Shrimp + Grace's Swap" },
  { key: "Friday", defaultVibe: "pioneer", note: "Pioneer Woman Comfort Night!" },
  { key: "Saturday", defaultVibe: "hse", note: "How Sweet Eats / Leftovers" }
];

const DEFAULT_CHRISTMAS_SLOTS = [
  { key: "🎄 Dec 23 / Make-Ahead", defaultVibe: "low", note: "Bake-Ahead Desserts, Dressings & Early Prep" },
  { key: "🕯️ Christmas Eve", defaultVibe: "seafood", note: "Christmas Eve Dinner & Appetizers" },
  { key: "🎁 Christmas Morning", defaultVibe: "pioneer", note: "Christmas Morning Breakfast & Brunch" },
  { key: "🍖 Christmas Day Dinner", defaultVibe: "pioneer", note: "Christmas Mains, Sides & Salads" },
  { key: "🍰 Holiday Desserts & Treats", defaultVibe: "hse", note: "Cakes, Cookies & Holiday Baking" },
  { key: "🥂 Dec 26 / Family Hosting", defaultVibe: "low", note: "Day-After Christmas Crowd Meals" }
];

const HOUSEHOLD_CHEF_CHOICES = [
  "👩‍🍳 Dawn",
  "👵 Mom",
  "👧 Grace",
  "👨 Husband",
  "👨‍👩‍👧‍👦 Family / Potluck"
];

function createDefaultPlanBoards() {
  return {
    christmas: {
      id: "christmas",
      name: "Christmas Plan",
      emoji: "🎄",
      isHolidayBoard: true,
      slots: DEFAULT_CHRISTMAS_SLOTS.map(s => ({ ...s })),
      plan: {},
      checkedGroceries: {},
      checkedHelpers: {},
      dishAssignees: {},
      timeline: null
    },
    "next-week": {
      id: "next-week",
      name: "Next Week",
      emoji: "🗓️",
      isHolidayBoard: false,
      slots: DAYS_OF_WEEK.map(s => ({ ...s })),
      plan: {},
      checkedGroceries: {},
      checkedHelpers: {},
      dishAssignees: {},
      timeline: null
    }
  };
}

function ensurePlanBoardsInitialized(targetState = state) {
  if (!targetState) return;
  if (!targetState.activePlanBoardId) targetState.activePlanBoardId = "weekly";
  if (!targetState.dishAssignees || typeof targetState.dishAssignees !== "object") {
    targetState.dishAssignees = {};
  }
  const cleanText = v => String(v || "").replace(/\uFFFD+/g, "").replace(/\s{2,}/g, " ").trim();
  const defaults = createDefaultPlanBoards();
  if (!targetState.planBoards || typeof targetState.planBoards !== "object") {
    targetState.planBoards = defaults;
  } else {
    Object.keys(defaults).forEach(k => {
      if (!targetState.planBoards[k]) {
        targetState.planBoards[k] = defaults[k];
      } else {
        targetState.planBoards[k] = {
          ...defaults[k],
          ...targetState.planBoards[k],
          slots: Array.isArray(targetState.planBoards[k].slots) && targetState.planBoards[k].slots.length
            ? targetState.planBoards[k].slots
            : defaults[k].slots,
          plan: targetState.planBoards[k].plan || {},
          checkedGroceries: targetState.planBoards[k].checkedGroceries || {},
          checkedHelpers: targetState.planBoards[k].checkedHelpers || {},
          dishAssignees: targetState.planBoards[k].dishAssignees || {}
        };
      }
    });
    // Sanitize any corrupted replacement characters () in saved board names/emojis/slot keys
    Object.values(targetState.planBoards).forEach(b => {
      if (!b || typeof b !== "object") return;
      if (b.name && /\uFFFD/.test(b.name)) b.name = cleanText(b.name);
      if (b.emoji && /\uFFFD/.test(b.emoji)) b.emoji = cleanText(b.emoji) || "🎉";
      if (Array.isArray(b.slots)) {
        b.slots.forEach(slot => {
          if (!slot || !slot.key || !/\uFFFD/.test(slot.key)) return;
          const oldKey = slot.key;
          const newKey = cleanText(oldKey) || "Dinner";
          slot.key = newKey;
          if (b.plan && Object.prototype.hasOwnProperty.call(b.plan, oldKey)) {
            b.plan[newKey] = b.plan[oldKey];
            delete b.plan[oldKey];
          }
          if (b.dishAssignees && Object.prototype.hasOwnProperty.call(b.dishAssignees, oldKey)) {
            b.dishAssignees[newKey] = b.dishAssignees[oldKey];
            delete b.dishAssignees[oldKey];
          }
        });
      }
    });
  }
  if (targetState.activePlanBoardId !== "weekly" && targetState.activePlanBoardId !== "calendar-range" && !targetState.planBoards[targetState.activePlanBoardId]) {
    targetState.activePlanBoardId = "weekly";
  }
  if (!targetState.calendarPlan || typeof targetState.calendarPlan !== "object") {
    targetState.calendarPlan = {};
  }
  if (!targetState.calendarCheckedGroceries || typeof targetState.calendarCheckedGroceries !== "object") {
    targetState.calendarCheckedGroceries = {};
  }
  if (!targetState.calendarCheckedHelpers || typeof targetState.calendarCheckedHelpers !== "object") {
    targetState.calendarCheckedHelpers = {};
  }
  if (!targetState.calendarTimelines || typeof targetState.calendarTimelines !== "object") {
    targetState.calendarTimelines = {};
  }
}

function toIsoDateStr(d) {
  const dt = d instanceof Date ? d : new Date();
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoDateLocal(isoStr) {
  const parts = String(isoStr || "").split("-").map(Number);
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date();
}

function formatShortDateLabel(isoStr) {
  const dt = parseIsoDateLocal(isoStr);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatCalendarDateHeading(isoStr) {
  const dt = parseIsoDateLocal(isoStr);
  return dt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function getWeekRangeForIsoDate(isoStr) {
  const dt = parseIsoDateLocal(isoStr);
  const start = new Date(dt);
  start.setDate(dt.getDate() - dt.getDay()); // Sunday
  const end = new Date(start);
  end.setDate(start.getDate() + 6); // Saturday
  return { from: toIsoDateStr(start), to: toIsoDateStr(end) };
}

function enumerateIsoDatesInRange(fromIso, toIso) {
  const start = parseIsoDateLocal(fromIso);
  const end = parseIsoDateLocal(toIso);
  if (start > end) return [];
  const out = [];
  const cur = new Date(start);
  for (let i = 0; i < 45 && cur <= end; i++) {
    out.push(toIsoDateStr(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

function getCalendarRangeSlots() {
  const todayIso = toIsoDateStr(new Date());
  const range = state.calendarShopRange && state.calendarShopRange.from && state.calendarShopRange.to
    ? state.calendarShopRange
    : getWeekRangeForIsoDate(state.calendarSelectedDate || todayIso);
  return enumerateIsoDatesInRange(range.from, range.to).map(iso => {
    const dt = parseIsoDateLocal(iso);
    return {
      key: iso,
      displayLabel: dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
      defaultVibe: "pioneer",
      note: formatCalendarDateHeading(iso)
    };
  });
}

function getEffectiveWeeklyPlanRange() {
  const today = new Date();
  const todayIso = toIsoDateStr(today);
  const currentWeek = getWeekRangeForIsoDate(todayIso);

  if (state.weeklyPlanStartDate && /^\d{4}-\d{2}-\d{2}$/.test(state.weeklyPlanStartDate) && state.weeklyPlanStartDate >= currentWeek.from) {
    return getWeekRangeForIsoDate(state.weeklyPlanStartDate);
  }

  // On Saturday, default "This Week's Plan" on the calendar to the upcoming Sunday–Saturday week
  if (today.getDay() === 6) {
    const comingSun = parseIsoDateLocal(currentWeek.from);
    comingSun.setDate(comingSun.getDate() + 7);
    return getWeekRangeForIsoDate(toIsoDateStr(comingSun));
  }

  return currentWeek;
}

function formatShortDateRange(fromIso, toIso) {
  const f = parseIsoDateLocal(fromIso);
  const t = parseIsoDateLocal(toIso);
  const fStr = f.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const tStr = f.getMonth() === t.getMonth()
    ? String(t.getDate())
    : t.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${fStr}–${tStr}`;
}

function shiftWeeklyPlanWeekOnCalendar(deltaWeeks) {
  const todayIso = toIsoDateStr(new Date());
  const currentWeek = getWeekRangeForIsoDate(todayIso);
  const currentRange = getEffectiveWeeklyPlanRange();
  const targetSun = parseIsoDateLocal(currentRange.from);
  targetSun.setDate(targetSun.getDate() + (deltaWeeks * 7));
  const targetIso = toIsoDateStr(targetSun);
  if (targetIso < currentWeek.from) {
    showToast(`📅 Plan week is already on the current week (${formatShortDateRange(currentWeek.from, currentWeek.to)}).`);
    return;
  }
  const newRange = getWeekRangeForIsoDate(targetIso);

  state.weeklyPlanStartDate = newRange.from;
  state.calendarSelectedDate = newRange.from;
  state.calendarViewYear = targetSun.getFullYear();
  state.calendarViewMonth = targetSun.getMonth();
  saveState();
  renderApp();
  showToast(`📅 "This Week" meals moved on calendar to ${formatShortDateRange(newRange.from, newRange.to)}`);
}

function getSyncedBoardTargetsForIsoDate(isoStr) {
  const thisWeek = getEffectiveWeeklyPlanRange();
  const nextWeekStart = parseIsoDateLocal(thisWeek.from);
  nextWeekStart.setDate(nextWeekStart.getDate() + 7);
  const nextWeek = getWeekRangeForIsoDate(toIsoDateStr(nextWeekStart));
  const dt = parseIsoDateLocal(isoStr);
  const weekdayName = DAYS_OF_WEEK[dt.getDay()]?.key || "Sunday";
  const mmdd = isoStr.slice(5); // "MM-DD"

  const targets = [];
  if (isoStr >= thisWeek.from && isoStr <= thisWeek.to) {
    targets.push({ boardId: "weekly", slotKey: weekdayName, label: "This Week" });
  } else if (isoStr >= nextWeek.from && isoStr <= nextWeek.to) {
    targets.push({ boardId: "next-week", slotKey: weekdayName, label: "Next Week" });
  }

  if (mmdd === "12-23") targets.push({ boardId: "christmas", slotKey: "🎄 Dec 23 / Make-Ahead", label: "Christmas Plan" });
  if (mmdd === "12-24") targets.push({ boardId: "christmas", slotKey: "🕯️ Christmas Eve", label: "Christmas Plan" });
  if (mmdd === "12-25") {
    targets.push({ boardId: "christmas", slotKey: "🎁 Christmas Morning", label: "Christmas Plan" });
    targets.push({ boardId: "christmas", slotKey: "🍖 Christmas Day Dinner", label: "Christmas Plan" });
  }
  if (mmdd === "12-26") targets.push({ boardId: "christmas", slotKey: "🥂 Dec 26 / Family Hosting", label: "Christmas Plan" });

  return targets;
}

function getCalendarDateRecipeIds(isoStr) {
  ensurePlanBoardsInitialized();
  const ids = [];
  const seen = new Set();

  // 1. Pull directly from synced Menu Boards (This Week, Next Week, Christmas Plan)
  const targets = getSyncedBoardTargetsForIsoDate(isoStr);
  targets.forEach(t => {
    const planMap = getBoardPlanMap(t.boardId);
    const val = planMap ? planMap[t.slotKey] : null;
    if (val && val !== "leftovers") {
      const list = Array.isArray(val) ? val : [val];
      list.forEach(id => {
        if (id && id !== "leftovers" && !seen.has(id) && getRecipeById(id)) {
          seen.add(id);
          ids.push(id);
        }
      });
    }
  });

  // 2. Also include any date-specific dishes saved directly on calendarPlan
  const val = state.calendarPlan[isoStr];
  if (val && val !== "leftovers") {
    const rawList = Array.isArray(val) ? val : [val];
    rawList.forEach(id => {
      if (id && id !== "leftovers" && !seen.has(id) && getRecipeById(id)) {
        seen.add(id);
        ids.push(id);
      }
    });
  }
  return ids;
}

function getCalendarDateRecipes(isoStr) {
  return getCalendarDateRecipeIds(isoStr).map(id => getRecipeById(id)).filter(Boolean);
}

function addCalendarDateRecipe(isoStr, recipeId, notify = true) {
  if (!isoStr || !recipeId || recipeId === "leftovers") return;
  ensurePlanBoardsInitialized();

  // If this date belongs to This Week or Next Week, sync directly to that board too!
  const targets = getSyncedBoardTargetsForIsoDate(isoStr);
  const weekTarget = targets.find(t => t.boardId === "weekly" || t.boardId === "next-week");
  if (weekTarget) {
    addDayRecipe(`${weekTarget.boardId}::${weekTarget.slotKey}`, recipeId, false);
    if (notify) {
      const r = getRecipeById(recipeId);
      showToast(`📆 Added "${r ? r.title : "Recipe"}" to ${formatShortDateLabel(isoStr)} (synced with ${weekTarget.label})!`);
    }
    return;
  }

  const existing = Array.isArray(state.calendarPlan[isoStr]) ? [...state.calendarPlan[isoStr]] : (state.calendarPlan[isoStr] ? [state.calendarPlan[isoStr]] : []);
  if (!existing.includes(recipeId)) existing.push(recipeId);
  state.calendarPlan[isoStr] = existing;
  saveState();
  renderApp();
  if (notify) {
    const r = getRecipeById(recipeId);
    showToast(`📆 Added "${r ? r.title : "Recipe"}" to ${formatShortDateLabel(isoStr)}!`);
  }
}

function removeCalendarDateRecipe(isoStr, recipeId = null) {
  ensurePlanBoardsInitialized();
  // Remove from any synced board slots for this date
  const targets = getSyncedBoardTargetsForIsoDate(isoStr);
  targets.forEach(t => {
    const planMap = getBoardPlanMap(t.boardId);
    const val = planMap ? planMap[t.slotKey] : null;
    if (val && val !== "leftovers") {
      const list = Array.isArray(val) ? val : [val];
      if (!recipeId || list.includes(recipeId)) {
        const rem = recipeId ? list.filter(id => id !== recipeId) : [];
        planMap[t.slotKey] = rem.length === 0 ? "leftovers" : (rem.length === 1 ? rem[0] : rem);
      }
    }
  });

  // Also remove from calendarPlan
  if (!recipeId) {
    delete state.calendarPlan[isoStr];
  } else if (state.calendarPlan[isoStr]) {
    const cur = Array.isArray(state.calendarPlan[isoStr]) ? state.calendarPlan[isoStr] : [state.calendarPlan[isoStr]];
    const remaining = cur.filter(id => id !== recipeId);
    if (remaining.length === 0) delete state.calendarPlan[isoStr];
    else state.calendarPlan[isoStr] = remaining;
  }
  saveState();
  renderApp();
}

function selectCalendarDate(isoStr) {
  state.calendarSelectedDate = isoStr;
  const dt = parseIsoDateLocal(isoStr);
  state.calendarViewYear = dt.getFullYear();
  state.calendarViewMonth = dt.getMonth();
  renderApp();
}

function shiftCalendarMonth(delta) {
  const curY = Number.isFinite(state.calendarViewYear) ? state.calendarViewYear : new Date().getFullYear();
  const curM = Number.isFinite(state.calendarViewMonth) ? state.calendarViewMonth : new Date().getMonth();
  const next = new Date(curY, curM + delta, 1);
  state.calendarViewYear = next.getFullYear();
  state.calendarViewMonth = next.getMonth();
  renderApp();
}

function jumpCalendarToToday() {
  const now = new Date();
  state.calendarViewYear = now.getFullYear();
  state.calendarViewMonth = now.getMonth();
  state.calendarSelectedDate = toIsoDateStr(now);
  renderApp();
}

function setPlannerViewMode(mode) {
  state.plannerViewMode = mode === "calendar" ? "calendar" : "board";
  if (state.plannerViewMode === "board" && state.activePlanBoardId === "calendar-range") {
    state.activePlanBoardId = "weekly";
  }
  if (state.plannerViewMode === "calendar" && !state.calendarSelectedDate) {
    state.calendarSelectedDate = toIsoDateStr(new Date());
  }
  saveState();
  renderApp();
}

function shopCalendarDateRange(fromIso, toIso, openGrocery = true) {
  ensurePlanBoardsInitialized();
  if (!fromIso || !toIso) return;
  const f = fromIso <= toIso ? fromIso : toIso;
  const t = fromIso <= toIso ? toIso : fromIso;
  state.calendarShopRange = { from: f, to: t };
  state.activePlanBoardId = "calendar-range";
  saveState();
  if (openGrocery) {
    state.activeTab = "grocery";
    renderApp();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    renderApp();
  }
  showToast(`🛒 Grocery List updated for ${formatShortDateLabel(f)} – ${formatShortDateLabel(t)}!`);
}

function getHiddenPlanBoardIds(profile = getActiveProfile()) {
  return (profile && Array.isArray(profile.hiddenPlanBoards)) ? profile.hiddenPlanBoards : [];
}

function isPlanBoardHidden(boardId, profile = getActiveProfile()) {
  if (!boardId || boardId === "weekly" || boardId === "next-week" || boardId === "calendar-range") return false;
  return getHiddenPlanBoardIds(profile).includes(boardId);
}

function getAllPlanBoardsList(includeHidden = false) {
  ensurePlanBoardsInitialized();
  const weeklyBoard = {
    id: "weekly",
    name: "This Week",
    emoji: "📅",
    isHolidayBoard: false,
    slots: DAYS_OF_WEEK
  };
  const hiddenSet = new Set(includeHidden ? [] : getHiddenPlanBoardIds());
  const others = Object.values(state.planBoards || {}).filter(b => b && !hiddenSet.has(b.id));
  const list = [weeklyBoard, ...others];
  if (state.calendarShopRange && state.calendarShopRange.from && state.calendarShopRange.to) {
    list.push({
      id: "calendar-range",
      name: `Calendar (${formatShortDateLabel(state.calendarShopRange.from)}–${formatShortDateLabel(state.calendarShopRange.to)})`,
      emoji: "📆",
      isHolidayBoard: false,
      slots: getCalendarRangeSlots()
    });
  }
  return list;
}

function getActivePlanBoard() {
  ensurePlanBoardsInitialized();
  if (isPlanBoardHidden(state.activePlanBoardId)) {
    state.activePlanBoardId = "weekly";
  }
  if (state.activePlanBoardId === "calendar-range") {
    const r = state.calendarShopRange || getWeekRangeForIsoDate(state.calendarSelectedDate || toIsoDateStr(new Date()));
    return {
      id: "calendar-range",
      name: `Calendar (${formatShortDateLabel(r.from)}–${formatShortDateLabel(r.to)})`,
      emoji: "📆",
      isHolidayBoard: false,
      slots: getCalendarRangeSlots(),
      plan: state.calendarPlan,
      checkedGroceries: state.calendarCheckedGroceries,
      checkedHelpers: state.calendarCheckedHelpers,
      dishAssignees: state.dishAssignees,
      timeline: (state.calendarTimelines && state.calendarTimelines[`${r.from}..${r.to}`]) || null
    };
  }
  if (!state.activePlanBoardId || state.activePlanBoardId === "weekly") {
    return {
      id: "weekly",
      name: "This Week",
      emoji: "📅",
      isHolidayBoard: false,
      slots: DAYS_OF_WEEK,
      plan: state.weeklyPlan,
      checkedGroceries: state.checkedGroceries,
      checkedHelpers: state.checkedHelpers,
      dishAssignees: state.dishAssignees,
      timeline: state.weeklyTimeline || null
    };
  }
  return state.planBoards[state.activePlanBoardId] || {
    id: "weekly",
    name: "This Week",
    emoji: "📅",
    isHolidayBoard: false,
    slots: DAYS_OF_WEEK,
    plan: state.weeklyPlan,
    checkedGroceries: state.checkedGroceries,
    checkedHelpers: state.checkedHelpers,
    dishAssignees: state.dishAssignees,
    timeline: null
  };
}

function getActivePlanSlots() {
  const b = getActivePlanBoard();
  return (b && Array.isArray(b.slots) && b.slots.length) ? b.slots : DAYS_OF_WEEK;
}

function getBoardPlanMap(boardId = state.activePlanBoardId) {
  ensurePlanBoardsInitialized();
  if (boardId === "calendar-range") {
    if (!state.calendarPlan) state.calendarPlan = {};
    return state.calendarPlan;
  }
  if (!boardId || boardId === "weekly") {
    if (!state.weeklyPlan) state.weeklyPlan = {};
    return state.weeklyPlan;
  }
  const b = state.planBoards[boardId];
  if (!b) return state.weeklyPlan;
  if (!b.plan) b.plan = {};
  return b.plan;
}

function getActiveCheckedGroceriesMap() {
  ensurePlanBoardsInitialized();
  if (state.activePlanBoardId === "calendar-range") {
    if (!state.calendarCheckedGroceries) state.calendarCheckedGroceries = {};
    return state.calendarCheckedGroceries;
  }
  if (!state.activePlanBoardId || state.activePlanBoardId === "weekly") {
    if (!state.checkedGroceries) state.checkedGroceries = {};
    return state.checkedGroceries;
  }
  const b = state.planBoards[state.activePlanBoardId];
  if (!b.checkedGroceries) b.checkedGroceries = {};
  return b.checkedGroceries;
}

function getActiveCheckedHelpersMap() {
  ensurePlanBoardsInitialized();
  if (state.activePlanBoardId === "calendar-range") {
    if (!state.calendarCheckedHelpers) state.calendarCheckedHelpers = {};
    return state.calendarCheckedHelpers;
  }
  if (!state.activePlanBoardId || state.activePlanBoardId === "weekly") {
    if (!state.checkedHelpers) state.checkedHelpers = {};
    return state.checkedHelpers;
  }
  const b = state.planBoards[state.activePlanBoardId];
  if (!b.checkedHelpers) b.checkedHelpers = {};
  return b.checkedHelpers;
}

function getActiveDishAssigneesMap(boardId = state.activePlanBoardId) {
  ensurePlanBoardsInitialized();
  if (!boardId || boardId === "weekly") {
    if (!state.dishAssignees) state.dishAssignees = {};
    return state.dishAssignees;
  }
  const b = state.planBoards[boardId];
  if (!b) return state.dishAssignees;
  if (!b.dishAssignees) b.dishAssignees = {};
  return b.dishAssignees;
}

function getHouseholdChefChoices(profile = getActiveProfile()) {
  if (!profile || profile.id === "dawn") return HOUSEHOLD_CHEF_CHOICES;
  const membersRaw = String(profile.members || "").trim();
  const parsed = membersRaw
    ? membersRaw.split(/[,&•]+|\band\b/i).map(s => s.trim()).filter(Boolean)
    : [];
  const choices = [];
  if (parsed.length > 0) {
    parsed.forEach((m, idx) => choices.push(`${idx === 0 ? "👩‍🍳" : "👤"} ${m}`));
  } else {
    const fallbackName = String(authStore?.user?.name || profile.name || "Chef").split(/\s+/)[0];
    choices.push(`👩‍🍳 ${fallbackName}`);
    choices.push("🤝 Helper");
  }
  choices.push("👨‍👩‍👧‍👦 Family / Potluck");
  return [...new Set(choices)];
}

function getDishAssignee(dayKey, recipeId, boardId = state.activePlanBoardId) {
  const map = getActiveDishAssigneesMap(boardId);
  const choices = getHouseholdChefChoices();
  return map[`${dayKey}::${recipeId}`] || choices[0] || "👩‍🍳 Chef";
}

function setDishAssignee(dayKey, recipeId, who) {
  const map = getActiveDishAssigneesMap();
  map[`${dayKey}::${recipeId}`] = who;
  saveState();
  renderApp();
  showToast(`👤 Assigned dish on ${dayKey} to ${who}!`);
}

function switchPlanBoard(boardId) {
  ensurePlanBoardsInitialized();
  if (boardId !== "weekly" && boardId !== "calendar-range" && !state.planBoards[boardId]) return;
  state.activePlanBoardId = boardId;
  saveState();
  renderApp();
  const b = getActivePlanBoard();
  showToast(`${b.emoji || "📋"} Switched to "${b.name}" — Grocery List & Prep Tasks now show this plan!`);
}

function createNewPlanBoard() {
  ensurePlanBoardsInitialized();
  const rawName = prompt(
    "Name your new Menu Board (e.g., New Year's Hosting, Easter Dinner, Beach Vacation, Thanksgiving):",
    ""
  );
  if (!rawName || !rawName.trim()) return;
  const name = rawName.trim();
  const existing = Object.values(state.planBoards || {}).find(
    b => b && String(b.name || "").trim().toLowerCase() === name.toLowerCase()
  );
  if (existing) {
    state.activePlanBoardId = existing.id;
    renderApp();
    showToast(`📋 "${existing.name}" already exists — switched to it instead of duplicating!`);
    return;
  }
  const id = "board-" + Date.now().toString(36);
  const useHolidaySlots = confirm(
    `How should "${name}" be organized?\n\nClick OK for Holiday / Multi-Day Event Slots (Make-Ahead, Eve, Main Dinner, Sides, Desserts)\nClick Cancel for Standard 7-Day Week (Sunday–Saturday)`
  );
  const slots = useHolidaySlots
    ? [
        { key: "📋 Make-Ahead & Early Prep", defaultVibe: "low", note: "Prep 1–2 days ahead" },
        { key: "🥂 Night Before / Welcome", defaultVibe: "seafood", note: "Appetizers & casual dinner" },
        { key: "🍖 Main Event Dinner", defaultVibe: "pioneer", note: "Main courses & centerpieces" },
        { key: "🥗 Sides, Salads & Breads", defaultVibe: "hse", note: "Side dishes & salads" },
        { key: "🍰 Desserts & Sweet Treats", defaultVibe: "hse", note: "Cakes, pies & treats" },
        { key: "🍳 Next Morning Brunch", defaultVibe: "low", note: "Breakfast & crowd leftovers" }
      ]
    : DAYS_OF_WEEK.map(s => ({ ...s }));

  state.planBoards[id] = {
    id,
    name,
    emoji: useHolidaySlots ? "🎉" : "🗓️",
    isHolidayBoard: useHolidaySlots,
    slots,
    plan: {},
    checkedGroceries: {},
    checkedHelpers: {},
    dishAssignees: {},
    timeline: null
  };
  state.activePlanBoardId = id;
  saveState();
  renderApp();
  showToast(`🎉 Created "${name}" board!`);
}

function addCustomSlotToActiveBoard() {
  ensurePlanBoardsInitialized();
  if (state.activePlanBoardId === "weekly") {
    switchPlanBoard("christmas");
  }
  const b = state.planBoards[state.activePlanBoardId];
  if (!b) return;
  const rawSlot = prompt(
    `Add a new Day or Category slot to "${b.name}" (e.g., "🎄 Dec 24 Lunch", "🥗 Holiday Appetizers", "🥂 New Year's Eve"):`
  );
  if (!rawSlot || !rawSlot.trim()) return;
  const key = rawSlot.trim();
  if (b.slots.some(s => s.key.toLowerCase() === key.toLowerCase())) {
    showToast("That slot already exists on this board!");
    return;
  }
  b.slots.push({ key, defaultVibe: "pioneer", note: "Custom Event Slot" });
  saveState();
  renderApp();
  showToast(`➕ Added "${key}" to ${b.name}!`);
}

function deleteCustomBoardById(boardId) {
  ensurePlanBoardsInitialized();
  if (!boardId || boardId === "weekly" || boardId === "christmas" || boardId === "next-week") return;
  if (boardId === "calendar-range") {
    state.calendarShopRange = null;
    if (state.activePlanBoardId === "calendar-range") state.activePlanBoardId = "weekly";
    saveState();
    renderApp();
    showToast("📆 Closed Calendar date-range view.");
    return;
  }
  const b = state.planBoards && state.planBoards[boardId];
  if (!b) return;
  if (!confirm(`Delete custom board "${b.name}"? (Your saved recipes in the Recipe Box will not be deleted.)`)) return;
  delete state.planBoards[boardId];
  if (state.activePlanBoardId === boardId) {
    state.activePlanBoardId = "weekly";
  }
  saveState();
  renderApp();
  showToast(`🗑️ Deleted board "${b.name}".`);
}

function deleteActiveCustomBoard() {
  deleteCustomBoardById(state.activePlanBoardId);
}

function buildPlanTargetSelectOptionsHtml(includeTodayLabel = false) {
  ensurePlanBoardsInitialized();
  const activeBoard = getActivePlanBoard();
  const activeSlots = getActivePlanSlots();
  const todayDayKey = DAYS_OF_WEEK[new Date().getDay()]?.key || "Sunday";

  const activeGroupHtml = `
    <optgroup label="${escapeHtml(activeBoard.emoji || '📅')} ${escapeHtml(activeBoard.name)} (Active Board)">
      ${activeSlots.map(s => `<option value="${escapeHtml(s.key)}">${escapeHtml(s.key)}${includeTodayLabel && activeBoard.id === "weekly" && s.key === todayDayKey ? " (Tonight)" : ""}</option>`).join("")}
    </optgroup>
  `;

  const otherBoardsHtml = getAllPlanBoardsList()
    .filter(b => b.id !== activeBoard.id)
    .map(b => {
      const slots = b.id === "weekly" ? DAYS_OF_WEEK : (b.slots || []);
      return `
        <optgroup label="${escapeHtml(b.emoji || '📋')} ${escapeHtml(b.name)}">
          ${slots.map(s => `<option value="${escapeHtml(b.id)}::${escapeHtml(s.key)}">${escapeHtml(b.emoji || '📋')} ${escapeHtml(s.key)}</option>`).join("")}
        </optgroup>
      `;
    }).join("");

  return activeGroupHtml + otherBoardsHtml;
}

function getPlannedLocationsForRecipe(recipeId) {
  ensurePlanBoardsInitialized();
  const locations = [];
  const activeBoard = getActivePlanBoard();
  getActivePlanSlots().forEach(s => {
    if (getDayRecipeIds(s.key, activeBoard.id).includes(recipeId)) {
      locations.push(activeBoard.id === "weekly" ? s.key : `${s.key}`);
    }
  });
  getAllPlanBoardsList().forEach(b => {
    if (b.id === activeBoard.id) return;
    const slots = b.id === "weekly" ? DAYS_OF_WEEK : (b.slots || []);
    slots.forEach(s => {
      if (getDayRecipeIds(s.key, b.id).includes(recipeId)) {
        locations.push(`${b.emoji || "📋"} ${s.key}`);
      }
    });
  });
  return locations;
}

const DEFAULT_DAWN_PROFILE = {
  id: "dawn",
  name: "Dawn's Family Table",
  emoji: "🤠",
  members: "Dawn, Husband, Grace & Mom",
  subtitle: "❤️ Dawn, Husband, Grace & Mom • 🐟 Seasoned Salmon/Shrimp + Grace's Swap • 🍠 Sweet Potato Split",
  dietary: {
    glutenFree: true,
    dairyFree: true,
    noSourCream: true,
    noSeafood: false,
    vegetarian: false,
    nutFree: false,
    lowCarb: false,
    seafoodSwapBar: true,
    dislikes: "sour cream, cream cheese"
  },
  stores: ["Aldi", "Publix", "Walmart", "Food Lion"],
  quickSearches: ["🤠 Pioneer Woman", "✨ How Sweet Eats", "🍋 Ina Garten", "🐟 Salmon", "🍤 Shrimp"],
  recipeFilterPills: ["🍗 Grace Swap", "⚡ Slow Cooker", "🍠 Sweet Potato Split"],
  graceSwapItems: [
    "🍗 Chicken Breast Tenders (1/2 lb)",
    "🥩 Sirloin Steak Bites (1/2 lb)",
    "🍗 Rotisserie / Pulled Chicken (2 cups)",
    "🥡 Makes Own / Leftovers"
  ],
  isDefault: true
};

const DEFAULT_QUICK_SEARCHES_DAWN = ["🤠 Pioneer Woman", "✨ How Sweet Eats", "🍋 Ina Garten", "🐟 Salmon", "🍤 Shrimp"];
const DEFAULT_QUICK_SEARCHES_GENERIC = ["🍗 Chicken", "🥩 Beef", "🍝 Pasta", "🍲 Soup", "🥗 High Protein"];
const DEFAULT_FILTER_PILLS_DAWN = ["🍗 Grace Swap", "⚡ Slow Cooker", "🍠 Sweet Potato Split"];
const DEFAULT_FILTER_PILLS_GENERIC = ["⚡ Slow Cooker"];
const DEFAULT_GRACE_SWAP_ITEMS = [
  "🍗 Chicken Breast Tenders (1/2 lb)",
  "🥩 Sirloin Steak Bites (1/2 lb)",
  "🍗 Rotisserie / Pulled Chicken (2 cups)",
  "🥡 Makes Own / Leftovers"
];

const STORAGE_KEY = "dawn_family_table_gf_df_state_v6";

let profileStore = {
  activeProfileId: resolveInitialProfileId(),
  profiles: [DEFAULT_DAWN_PROFILE],
  hasPin: false,
  isAdminUnlocked: true,
  showModal: false,
  editingProfileId: null,
  adminPin: sessionStorage.getItem("recipe_app_admin_pin") || ""
};

function resolveInitialProfileId() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("profile");
    if (fromUrl) {
      const clean = fromUrl.toLowerCase().trim().replace(/[^a-z0-9-_]/g, "-");
      if (clean) {
        localStorage.setItem("recipe_app_active_profile", clean);
        return clean;
      }
    }
    return localStorage.getItem("recipe_app_active_profile") || "dawn";
  } catch (_) {
    return "dawn";
  }
}

function getProfileStorageKey(profileId = profileStore.activeProfileId) {
  return profileId === "dawn" ? STORAGE_KEY : `recipe_app_state_${profileId}_v1`;
}

function getActiveProfile() {
  return profileStore.profiles.find(p => p.id === profileStore.activeProfileId)
    || profileStore.profiles[0]
    || DEFAULT_DAWN_PROFILE;
}

function getActiveDietary() {
  const base = (getActiveProfile() && getActiveProfile().dietary) || DEFAULT_DAWN_PROFILE.dietary;
  return { ...base };
}

function getDisplayAisleName(aisleName) {
  if (aisleName === "Dairy & Plant Alternatives" && !getActiveDietary().dairyFree) {
    return "Dairy & Eggs";
  }
  return aisleName;
}

function parseCustomDietaryRules(customRulesStr) {
  const parts = String(customRulesStr || "").split(",").map(s => s.trim()).filter(Boolean);
  const tags = [];
  const swaps = [];
  parts.forEach(p => {
    const m = p.match(/^(.+?)\s*(?:->|=>|→)\s*(.+)$/);
    if (m && m[1].trim() && m[2].trim()) {
      swaps.push({ from: m[1].trim(), to: m[2].trim() });
      tags.push(`${m[1].trim()} → ${m[2].trim()}`);
    } else {
      tags.push(p);
    }
  });
  return { tags, swaps };
}

function getProfileCustomFoodTypes(profile = getActiveProfile()) {
  return (profile && Array.isArray(profile.customFoodTypes)) ? profile.customFoodTypes.filter(Boolean) : [];
}

function getCustomFoodTypeKey(label) {
  const clean = String(label || "").replace(/^[^\w]+/, "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `custom:${clean || "other"}`;
}

function getActiveDietaryBadgeText() {
  const d = getActiveDietary();
  const parts = [];
  if (d.glutenFree && d.dairyFree) parts.push("GF/DF");
  else {
    if (d.glutenFree) parts.push("GF");
    if (d.dairyFree) parts.push("DF");
  }
  if (d.noSourCream) parts.push("No Sour Cream");
  if (d.vegetarian) parts.push("Vegetarian");
  if (d.nutFree) parts.push("Nut-Free");
  if (d.lowCarb) parts.push("Low-Carb");
  if (d.customRules) {
    parseCustomDietaryRules(d.customRules).tags.slice(0, 3).forEach(t => parts.push(t));
  }
  return parts.join(" • ");
}

function toggleDietaryRule(ruleKey) {
  const current = getActiveDietary();
  const nextVal = !current[ruleKey];

  const profile = getActiveProfile();
  if (profile) {
    if (!profile.dietary) profile.dietary = {};
    profile.dietary[ruleKey] = nextVal;
    // Persist the updated dietary rule to the profile on the server
    fetch(`${API_BASE}/api/profiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Pin": profileStore.adminPin || ""
      },
      body: JSON.stringify({ adminPin: profileStore.adminPin || "", profile })
    }).catch(() => {});
  }
  if (state.familyPrefs && state.familyPrefs.dietaryOverrides) {
    state.familyPrefs.dietaryOverrides = {};
  }

  reEvaluateAllRecipeSwaps();
  saveState();
  renderApp();
  if (state.activeRecipeModal || cookModeStore.recipeId) renderModal();

  const labels = {
    glutenFree: "🌾 Gluten-Free Swaps",
    dairyFree: "🥛 Dairy-Free Swaps",
    noSourCream: "🚫 No Sour Cream / Cream Cheese"
  };
  const label = labels[ruleKey] || ruleKey;
  showToast(nextVal
    ? `✅ Enabled ${label} — Grocery List & Recipes updated!`
    : `↩️ Turned OFF ${label} — Grocery List & Recipes reverted to original ingredients!`);
}

function getActiveStores() {
  const p = getActiveProfile();
  if (p && Array.isArray(p.stores) && p.stores.length) return p.stores;
  return ["Aldi", "Publix", "Walmart", "Food Lion"];
}

function isBarEnabled(profile = getActiveProfile()) {
  return Boolean(profile && profile.enableBar);
}

let drinkPairingStore = {
  isLoading: false,
  targetKey: null, // "board" or recipeId
  pairing: null
};

async function suggestDrinkPairing(recipeId = null) {
  if (!isBarEnabled()) return;
  const targetKey = recipeId || "board";
  drinkPairingStore.isLoading = true;
  drinkPairingStore.targetKey = targetKey;
  drinkPairingStore.pairing = null;
  if (recipeId) renderModal();
  else renderApp();

  try {
    const activeProf = getActiveProfile();
    let payload = {
      dietary: getActiveDietary(),
      barPrefs: (activeProf && activeProf.barPrefs) || ""
    };
    if (recipeId) {
      const r = getRecipeById(recipeId);
      if (!r) return;
      payload.title = r.title;
      payload.ingredients = (r.ingredients || []).slice(0, 12).map(i => i.item);
    } else {
      const b = getActivePlanBoard();
      const dishes = [];
      getActivePlanSlots().forEach(s => {
        getDayRecipes(s.key).forEach(r => dishes.push(`${s.key}: ${r.title}`));
      });
      if (dishes.length === 0) {
        showToast("Add at least 1 dish to this plan first!");
        drinkPairingStore.isLoading = false;
        renderApp();
        return;
      }
      payload.title = b.name;
      payload.dishes = dishes.slice(0, 10);
    }

    const res = await fetch(`${API_BASE}/api/drink-pairing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data || !data.ok || !data.pairing) {
      throw new Error((data && data.error) || "Could not get drink pairings.");
    }
    drinkPairingStore.pairing = data.pairing;
    showToast("🍷 Drink pairings ready!");
  } catch (err) {
    showToast("⚠️ " + (err.message || "Could not fetch pairings right now."));
    drinkPairingStore.targetKey = null;
  } finally {
    drinkPairingStore.isLoading = false;
    if (recipeId) renderModal();
    else renderApp();
  }
}

function clearDrinkPairing() {
  drinkPairingStore.pairing = null;
  drinkPairingStore.targetKey = null;
  drinkPairingStore.isLoading = false;
  renderApp();
  if (state.activeRecipeModal) renderModal();
}

function savePairedDrinkToRecipeBox(kind) {
  const pairing = drinkPairingStore && drinkPairingStore.pairing;
  if (!pairing) return;
  const item = kind === "mocktail" ? pairing.mocktail : pairing.cocktail;
  if (!item || !item.name) return;

  const isMocktail = kind === "mocktail";
  const rawIngs = String(item.ingredients || "")
    .split(/,|•|;|\n/)
    .map(s => s.trim())
    .filter(Boolean);
  const parsedIngs = rawIngs.length
    ? rawIngs.map(line => parseAndConvertIngredientLine(line, item.name))
    : [{ item: "Assorted bar mixers & garnish", amount: "1", aisle: "🍷 Wine, Beer & Spirits", note: "" }];

  const newRecipe = {
    id: `drink-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: `${isMocktail ? "🥂 " : "🍸 "}${item.name}`,
    category: "Cocktails & Drinks",
    customType: "drinks",
    isFamilyRegular: false,
    isHoliday: Boolean(getActivePlanBoard().isHolidayBoard || state.activePlanBoardId === "christmas"),
    cookbookNote: `Paired with ${pairing.heading || "Family Dinner"} — saved from Bar & Drink Pairings!`,
    energy: "low",
    energyLabel: isMocktail ? "🥂 Zero-Proof Mocktail" : "🍸 Signature Cocktail",
    prepTime: "5 min",
    cookTime: "0 min",
    servings: 2,
    hasPotatoSplit: false,
    hasFishSwap: false,
    momShoppingTip: "Check the Wine, Beer & Spirits aisle on your Grocery List.",
    helperTasks: [{ assignee: "Bartender", task: "Chill glasses and prep citrus garnish before serving." }],
    ingredients: parsedIngs,
    steps: [item.howToMake || "Combine ingredients with ice, stir or shake well, and garnish."]
  };

  state.recipes.unshift(newRecipe);
  saveState();
  renderApp();
  showToast(`🍸 Saved "${item.name}" to Cocktails & Drinks!`);
}

function renderDrinkPairingCardHtml(pairing) {
  if (!pairing) return "";
  const activeProf = getActiveProfile();
  const cardCount = [pairing.wine, pairing.beer, pairing.cocktail, pairing.mocktail].filter(Boolean).length;
  const gridColsClass = cardCount <= 1 ? "grid-cols-1" : cardCount === 2 ? "grid-cols-1 md:grid-cols-2" : cardCount === 3 ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 md:grid-cols-2 xl:grid-cols-4";
  return `
    <div class="drink-pairing-card bg-gradient-to-br from-rose-50/90 via-white to-amber-50/60 rounded-2xl border-2 border-rose-300/80 p-4 mb-4 shadow-sm">
      <div class="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-rose-200/70">
        <div>
          <span class="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-900 text-white">🍷 Bar & Drink Pairings</span>
          <h4 class="font-extrabold text-sm sm:text-base text-[#33415C] mt-1">${escapeHtml(pairing.heading || "Suggested Pairings")}</h4>
          ${activeProf && activeProf.barPrefs ? `<p class="text-[11px] text-stone-500 mt-0.5">Tailored to: <strong>${escapeHtml(activeProf.barPrefs)}</strong></p>` : ""}
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="openProfileManager('${escapeHtml(activeProf.id)}')" class="text-[11px] font-bold text-[#B85028] hover:underline">✏️ Drink Likes/Dislikes</button>
          <button type="button" onclick="clearDrinkPairing()" class="text-xs font-bold text-stone-400 hover:text-red-600 px-1.5 py-0.5">✕ Close</button>
        </div>
      </div>
      <div class="grid ${gridColsClass} gap-3 mt-3 text-xs">
        ${pairing.wine ? `
          <div class="bg-white rounded-xl border border-rose-200/70 p-3">
            <div class="font-extrabold text-rose-900 mb-1">🍷 Wine Pairing</div>
            <div class="font-bold text-stone-900">${escapeHtml(pairing.wine.name || "")}</div>
            <p class="text-stone-600 mt-1 leading-relaxed">${escapeHtml(pairing.wine.why || "")}</p>
          </div>
        ` : ""}
        ${pairing.beer ? `
          <div class="bg-white rounded-xl border border-amber-300/70 p-3">
            <div class="font-extrabold text-amber-900 mb-1">🍺 Beer Pairing</div>
            <div class="font-bold text-stone-900">${escapeHtml(pairing.beer.name || "")}</div>
            <p class="text-stone-600 mt-1 leading-relaxed">${escapeHtml(pairing.beer.why || "")}</p>
          </div>
        ` : ""}
        ${pairing.cocktail ? `
          <div class="bg-white rounded-xl border border-amber-200/70 p-3 flex flex-col justify-between gap-2">
            <div>
              <div class="font-extrabold text-[#B85028] mb-1">🍸 Signature Cocktail</div>
              <div class="font-bold text-stone-900">${escapeHtml(pairing.cocktail.name || "")}</div>
              ${pairing.cocktail.ingredients ? `<p class="text-[11px] font-semibold text-stone-700 mt-1">${escapeHtml(pairing.cocktail.ingredients)}</p>` : ""}
              <p class="text-stone-600 mt-1 leading-relaxed">${escapeHtml(pairing.cocktail.howToMake || "")}</p>
            </div>
            <button type="button" onclick="savePairedDrinkToRecipeBox('cocktail')" class="w-full text-[11px] font-extrabold bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 py-1.5 rounded-lg transition">+ Save to Cocktails & Drinks</button>
          </div>
        ` : ""}
        ${pairing.mocktail ? `
          <div class="bg-white rounded-xl border border-emerald-200/70 p-3 flex flex-col justify-between gap-2">
            <div>
              <div class="font-extrabold text-emerald-800 mb-1">🥂 Zero-Proof Mocktail</div>
              <div class="font-bold text-stone-900">${escapeHtml(pairing.mocktail.name || "")}</div>
              ${pairing.mocktail.ingredients ? `<p class="text-[11px] font-semibold text-stone-700 mt-1">${escapeHtml(pairing.mocktail.ingredients)}</p>` : ""}
              <p class="text-stone-600 mt-1 leading-relaxed">${escapeHtml(pairing.mocktail.howToMake || "")}</p>
            </div>
            <button type="button" onclick="savePairedDrinkToRecipeBox('mocktail')" class="w-full text-[11px] font-extrabold bg-emerald-50 hover:bg-emerald-700 text-emerald-800 hover:text-white border border-emerald-300 py-1.5 rounded-lg transition">+ Save to Cocktails & Drinks</button>
          </div>
        ` : ""}
      </div>
    </div>
  `;
}

function getProfileQuickSearches(profile) {
  if (profile && Array.isArray(profile.quickSearches) && profile.quickSearches.length) {
    return profile.quickSearches;
  }
  return (!profile || profile.id === "dawn") ? DEFAULT_QUICK_SEARCHES_DAWN : DEFAULT_QUICK_SEARCHES_GENERIC;
}

function isQuickSearchesEnabled(profile = getActiveProfile()) {
  return !profile || profile.enableQuickSearches !== false;
}

function isRecipeFilterPillsEnabled(profile = getActiveProfile()) {
  return !profile || profile.enableRecipeFilterPills !== false;
}

function isGraceSwapEnabled(profile = getActiveProfile()) {
  return !profile || profile.enableGraceSwap !== false;
}

function isFamilyHelperPrepEnabled(profile = getActiveProfile()) {
  return Boolean(profile && profile.enableFamilyHelperPrep);
}

function isAutoPlanButtonsEnabled(profile = getActiveProfile()) {
  return Boolean(profile && profile.enableAutoPlanButtons);
}

function getActiveQuickSearches() {
  const profile = getActiveProfile();
  if (!isQuickSearchesEnabled(profile)) return [];
  return getProfileQuickSearches(profile);
}

function getProfileRecipeFilterPills(profile) {
  if (profile && Array.isArray(profile.recipeFilterPills)) {
    return profile.recipeFilterPills;
  }
  return (!profile || profile.id === "dawn") ? DEFAULT_FILTER_PILLS_DAWN : DEFAULT_FILTER_PILLS_GENERIC;
}

function getActiveRecipeFilterPills() {
  const profile = getActiveProfile();
  if (!isRecipeFilterPillsEnabled(profile)) return [];
  const pills = getProfileRecipeFilterPills(profile);
  if (!isGraceSwapEnabled(profile)) {
    return pills.filter(p => !/grace|swap|seafood|fish/i.test(String(p || "")));
  }
  return pills;
}

function matchesCustomFilterPill(r, pillLabel) {
  const clean = String(pillLabel || "").toLowerCase();
  if (/grace|swap|seafood|fish/.test(clean)) return Boolean(r.hasFishSwap);
  if (/slow\s*cook|crockpot|zero\s*energy|low\s*energy/.test(clean)) {
    return r.energy === "low" || /slow\s*cook|crockpot/i.test(`${r.title || ""} ${r.energyLabel || ""}`);
  }
  if (/sweet\s*potato|potato\s*split/.test(clean)) return Boolean(r.hasPotatoSplit);
  if (/pioneer|drummond/.test(clean)) return Boolean(r.isPioneerWoman);
  if (/how\s*sweet|merchant/.test(clean)) return Boolean(r.isHowSweetEats);
  const keyword = clean.replace(/^[^\w@#]+/i, "").trim();
  if (!keyword) return true;
  const hay = `${r.title || ""} ${r.category || ""} ${r.energyLabel || ""} ${getRecipeStoreTag(r) || ""} ${(r.ingredients || []).map(i => i.item || "").join(" ")}`.toLowerCase();
  return hay.includes(keyword);
}

function getProfileGraceSwapList(profile) {
  if (profile && Array.isArray(profile.graceSwapItems) && profile.graceSwapItems.length) {
    return profile.graceSwapItems;
  }
  return DEFAULT_GRACE_SWAP_ITEMS;
}

function buildGraceSwapOptionsMap(profile = getActiveProfile()) {
  const rawItems = getProfileGraceSwapList(profile);
  const map = {};
  rawItems.forEach((rawStr, idx) => {
    const label = String(rawStr || "").trim();
    if (!label) return;
    const key = idx === 0 ? "chicken-tenders" : `swap-${idx}`;
    const isSkip = /makes?\s*(her|their)?\s*own|leftover|skip|none/i.test(label);
    if (isSkip) {
      map[key] = {
        label,
        groceryItem: null,
        groceryAmount: null,
        aisle: null,
        cookInstruction: "Doing leftovers or their own meal tonight—no extra swap protein needed!"
      };
    } else {
      const parenMatch = label.match(/\(([^)]+)\)\s*$/);
      const amount = parenMatch ? parenMatch[1].trim() : "1/2 lb";
      const cleanName = label
        .replace(/\([^)]*\)\s*$/, "")
        .replace(/^[^\w]+/, "")
        .trim() || label;
      map[key] = {
        label,
        groceryItem: `${cleanName} (Grace Swap)`,
        groceryAmount: amount,
        aisle: classifyGroceryAisle(cleanName),
        cookInstruction: `Cook ${cleanName} (${amount}) in a separate small pan or tray with the same seasoning.`
      };
    }
  });
  // Keep legacy keys mapped if someone previously selected steak-bites / rotisserie-chicken / grace-own
  if (!map["chicken-tenders"] && window.GRACE_SWAP_OPTIONS?.["chicken-tenders"]) {
    map["chicken-tenders"] = window.GRACE_SWAP_OPTIONS["chicken-tenders"];
  }
  return map;
}

function runQuickSearchByIndex(idx) {
  const list = getActiveQuickSearches();
  const raw = String(list[idx] || "").trim();
  if (!raw) return;
  // Strip leading decorative emoji/symbols while keeping words, @handles, or URLs intact
  const cleanQuery = raw.replace(/^[^\w@#h]+/i, "").trim() || raw;
  const input = document.getElementById("online-search-input");
  if (input) {
    input.value = cleanQuery;
    handleSearchOnlineChefRecipes();
  }
}

function getBaseRecipesForProfile(profileId = profileStore.activeProfileId) {
  if (!profileId || profileId === "dawn") {
    return window.INITIAL_RECIPES || [];
  }
  return window.GENERIC_STARTER_RECIPES || window.INITIAL_RECIPES || [];
}

function getFreshStateForProfile(profile) {
  const isDawn = !profile || profile.id === "dawn";
  const baseRecipes = getBaseRecipesForProfile(profile ? profile.id : "dawn");
  return {
    activeTab: "planner",
    recipes: [...baseRecipes],
    familyPrefs: {
      graceSwapKey: "chicken-tenders",
      seafoodSeasoningKey: "recipe-default",
      enablePotatoSplit: isDawn
    },
    weeklyPlan: isDawn ? {
      Sunday: "pw-italian-meatloaf",
      Monday: "pw-crockpot-spaghetti",
      Tuesday: "pinterest-chili-lime-sweet-potato-taco-bowls",
      Wednesday: "pinterest-slow-cooker-chicken-noodle-soup",
      Thursday: "pw-shrimp-and-grits-grace-swap",
      Friday: "pinterest-mini-calzones-modular",
      Saturday: "pinterest-italian-grinder-salad"
    } : {
      Sunday: "starter-weeknight-bolognese-pasta",
      Monday: "starter-tuscan-garlic-herb-skillet-chicken",
      Tuesday: "starter-sweet-potato-beef-taco-bowls",
      Wednesday: "starter-slow-cooker-chicken-tortilla-soup",
      Thursday: "starter-honey-garlic-salmon-sheet-pan",
      Friday: "leftovers",
      Saturday: "leftovers"
    },
    checkedGroceries: {},
    customGroceries: isDawn ? [
      { id: "c1", item: "Country Crock Plant Butter (Sticks with Olive/Avocado Oil)", amount: "2 packs", aisle: "Dairy & Plant Alternatives", note: "100% DF/GF staple for Dawn's recipes" }
    ] : [],
    groceryViewMode: "aisle",
    groceryListMode: "plan",
    storeOverrides: {},
    checkedHelpers: {},
    activePlanBoardId: "weekly",
    planBoards: createDefaultPlanBoards(),
    plannerViewMode: "board",
    calendarPlan: {},
    weeklyPlanStartDate: null,
    calendarCheckedGroceries: {},
    calendarCheckedHelpers: {},
    calendarShopRange: null,
    calendarSelectedDate: toIsoDateStr(new Date()),
    calendarViewYear: new Date().getFullYear(),
    calendarViewMonth: new Date().getMonth(),
    dishAssignees: {},
    customCollections: [],
    showHolidayShortlist: true,
    isBuildingHolidayTimeline: false,
    recipeFilter: "all",
    categoryFilter: "all",
    sourceFilter: "all",
    searchQuery: "",
    onlineSearchResults: [],
    isSearchingOnline: false,
    isAskingGemini: false,
    activeRecipeModal: null,
    editingRecipeId: null,
    showDropdownManager: false,
    showRemovedPicker: false,
    deletedRecipeIds: [],
    removedRecipesTrash: [],
    editedRecipes: {}
  };
}

// Client-side instant fallback catalog in case server.js isn't running
const OFFLINE_CHEF_CATALOG = [
  {
    title: "Pioneer Woman's Salisbury Steak with Onion Gravy",
    chef: "The Pioneer Woman (Ree Drummond)",
    sourceUrl: "https://www.thepioneerwoman.com/food-cooking/recipes/a9916/salisbury-steak-recipe/",
    prepTime: "15 min",
    cookTime: "25 min",
    ingredients: [
      "2 lbs lean ground beef",
      "1/2 cup seasoned breadcrumbs",
      "1 large egg",
      "2 tbsp Worcestershire sauce",
      "1 tsp dry mustard",
      "4 tbsp salted butter",
      "2 large yellow onions, thinly sliced",
      "1/4 cup all-purpose flour",
      "3 cups beef broth"
    ],
    steps: [
      "Mix ground beef, GF breadcrumbs, egg, 1 tbsp Worcestershire, dry mustard, salt, and pepper; shape into 6 oval patties.",
      "Brown patties in a large skillet for 4 minutes per side; transfer to a plate.",
      "In the same skillet, melt plant butter and caramelize the sliced onions for 10 minutes.",
      "Sprinkle in GF 1-to-1 flour, cook 1 minute, then whisk in GF beef broth and remaining Worcestershire.",
      "Return Salisbury steaks to the onion gravy and simmer 10 minutes until cooked through."
    ]
  },
  {
    title: "Pioneer Woman's Chicken Tortilla Soup",
    chef: "The Pioneer Woman (Ree Drummond)",
    sourceUrl: "https://www.thepioneerwoman.com/food-cooking/recipes/a11595/chicken-tortilla-soup/",
    prepTime: "15 min",
    cookTime: "30 min",
    ingredients: [
      "2 lbs boneless skinless chicken breasts",
      "1 large onion, diced",
      "2 bell peppers, diced",
      "4 cloves garlic, minced",
      "1 tbsp ground cumin & 1 tbsp chili powder",
      "6 cups chicken broth",
      "1 can (14.5 oz) diced tomatoes",
      "1 can (15 oz) black beans, rinsed",
      "1 cup frozen corn",
      "8 corn tortillas, cut into strips",
      "2 avocados, diced"
    ],
    steps: [
      "Sauté diced onion, bell peppers, and garlic in olive oil with cumin and chili powder for 5 minutes.",
      "Pour in GF chicken broth, diced tomatoes, black beans, corn, and chicken. Simmer 20 minutes, then shred chicken.",
      "Crisp the corn tortilla strips at 400°F for 8 minutes and serve on top with diced avocado."
    ]
  },
  {
    title: "Pioneer Woman's Beef Stroganoff (No Sour Cream Remake!)",
    chef: "The Pioneer Woman (Ree Drummond)",
    sourceUrl: "https://www.thepioneerwoman.com/food-cooking/recipes/",
    prepTime: "15 min",
    cookTime: "25 min",
    ingredients: [
      "2 lbs top sirloin steak, cut into strips",
      "4 tbsp salted butter",
      "12 oz sliced cremini mushrooms",
      "1 medium yellow onion, diced",
      "3 cloves garlic, minced",
      "3 tbsp all-purpose flour",
      "2 cups beef broth",
      "1 tbsp Worcestershire sauce",
      "1/2 cup sour cream",
      "12 oz wide egg noodles"
    ],
    steps: [
      "Sear seasoned sirloin strips quickly in 2 tbsp plant butter; transfer to a plate.",
      "Sauté mushrooms, onion, and garlic in remaining plant butter for 6 minutes.",
      "Sprinkle in GF flour, whisk in GF beef broth and the savory oat-milk velouté splash (no sour cream!), and serve over Jovial GF Egg Noodles."
    ]
  },
  {
    title: "How Sweet Eats: Crispy Firecracker Chicken Meatballs",
    chef: "Jessica Merchant (How Sweet Eats)",
    sourceUrl: "https://www.howsweeteats.com/",
    prepTime: "10 min",
    cookTime: "15 min",
    ingredients: [
      "1.5 lbs ground chicken",
      "1/2 cup panko breadcrumbs",
      "1 large egg",
      "3 cloves garlic, minced",
      "1/3 cup honey",
      "3 tbsp soy sauce",
      "1 tbsp rice vinegar",
      "1 tsp smoked paprika & garlic powder",
      "2 cups jasmine rice"
    ],
    steps: [
      "Mix ground chicken, GF breadcrumbs, egg, garlic powder, salt, and pepper; roll into meatballs and bake at 425°F for 15 minutes.",
      "Simmer honey, GF tamari, rice vinegar, garlic, and smoked paprika for 2 minutes, toss meatballs in glaze, and serve over jasmine rice."
    ]
  },
  {
    title: "Ina Garten's (Barefoot Contessa) Lemon Skillet Chicken",
    chef: "Ina Garten (Barefoot Contessa)",
    sourceUrl: "https://www.foodnetwork.com/",
    prepTime: "10 min",
    cookTime: "25 min",
    ingredients: [
      "2 lbs boneless chicken breasts or thighs",
      "1/4 cup olive oil",
      "4 cloves garlic, minced",
      "1/2 cup chicken broth",
      "2 lemons (juiced & sliced)",
      "2 tsp fresh thyme & oregano",
      "2 tbsp salted butter"
    ],
    steps: [
      "Sear seasoned chicken in olive oil in a hot skillet for 5 minutes per side.",
      "Add garlic, lemon slices, thyme, oregano, lemon juice, and GF chicken broth; simmer 12 minutes and swirl in plant butter."
    ]
  },
  {
    title: "The Defined Dish: Hibachi Steak & Shrimp Bowls (+ Grace's Extra Steak)",
    chef: "Alex Snodgrass (The Defined Dish)",
    sourceUrl: "https://thedefineddish.com/",
    prepTime: "15 min",
    cookTime: "15 min",
    ingredients: [
      "1.5 lbs sirloin steak, cubed",
      "1 lb large peeled shrimp",
      "1/3 cup soy sauce",
      "3 tbsp salted butter",
      "2 zucchini, diced",
      "1 yellow onion, diced",
      "2 cups jasmine rice",
      "2 tbsp toasted sesame oil & 3 cloves garlic"
    ],
    steps: [
      "Cook jasmine rice and sauté diced zucchini and onion in sesame oil.",
      "Sear cubed sirloin steak first (for Grace and the family!) in plant butter, garlic, and GF tamari; remove to plates.",
      "Sear the seasoned shrimp in the hot skillet for 3-4 minutes until pink."
    ]
  }
];

let state = {
  activeTab: "planner", // planner | grocery | helpers | converter
  recipes: [...window.INITIAL_RECIPES],
  familyPrefs: {
    graceSwapKey: "chicken-tenders",
    seafoodSeasoningKey: "recipe-default",
    enablePotatoSplit: true
  },
  weeklyPlan: {
    Monday: "pw-crockpot-spaghetti",
    Tuesday: "pinterest-chili-lime-sweet-potato-taco-bowls",
    Wednesday: "pinterest-slow-cooker-chicken-noodle-soup",
    Thursday: "pw-shrimp-and-grits-grace-swap",
    Friday: "pinterest-mini-calzones-modular",
    Saturday: "pinterest-italian-grinder-salad",
    Sunday: "pw-italian-meatloaf"
  },
  checkedGroceries: {},
  pantryStaples: {},
  showPantrySection: false,
  customGroceries: [
    { id: "c1", item: "Country Crock Plant Butter (Sticks with Olive/Avocado Oil)", amount: "2 packs", aisle: "Dairy & Plant Alternatives", note: "100% DF/GF staple for Dawn's recipes" }
  ],
  checkedHelpers: {},
  activePlanBoardId: "weekly",
  planBoards: createDefaultPlanBoards(),
  plannerViewMode: "board",
  calendarPlan: {},
  weeklyPlanStartDate: null,
  calendarCheckedGroceries: {},
  calendarCheckedHelpers: {},
  calendarShopRange: null,
  calendarSelectedDate: toIsoDateStr(new Date()),
  calendarViewYear: new Date().getFullYear(),
  calendarViewMonth: new Date().getMonth(),
  dishAssignees: {},
  customCollections: [],
  showHolidayShortlist: true,
  isBuildingHolidayTimeline: false,
  recipeFilter: "all", // all | regulars | holiday | pioneer | hse | fish | low | potato
  categoryFilter: "all", // all | chicken | beef | pork | seafood | pasta | soup | salad | vegetarian
  sourceFilter: "all",
  searchQuery: "",
  onlineSearchResults: [],
  isSearchingOnline: false,
  isAskingGemini: false,
  activeRecipeModal: null,
  editingRecipeId: null,
  showDropdownManager: false,
  deletedRecipeIds: [],
  editedRecipes: {}
};

function applyLoadedData(parsed) {
  if (!parsed) return;
  const currentTab = state.activeTab;
  const activeProfile = getActiveProfile();
  const isDawn = !activeProfile || activeProfile.id === "dawn";
  const baseList = getBaseRecipesForProfile(activeProfile ? activeProfile.id : "dawn");

  state = {
    ...state,
    ...parsed,
    activeTab: currentTab || parsed.activeTab || "planner",
    familyPrefs: { ...state.familyPrefs, ...(parsed.familyPrefs || {}) },
    pantryStaples: parsed.pantryStaples || {},
    deletedRecipeIds: parsed.deletedRecipeIds || [],
    removedRecipesTrash: Array.isArray(parsed.removedRecipesTrash) ? parsed.removedRecipesTrash : [],
    editedRecipes: parsed.editedRecipes || {},
    activePlanBoardId: parsed.activePlanBoardId || state.activePlanBoardId || "weekly",
    planBoards: parsed.planBoards || state.planBoards || createDefaultPlanBoards(),
    plannerViewMode: parsed.plannerViewMode || state.plannerViewMode || "board",
    calendarPlan: parsed.calendarPlan || state.calendarPlan || {},
    weeklyPlanStartDate: parsed.weeklyPlanStartDate !== undefined ? parsed.weeklyPlanStartDate : (state.weeklyPlanStartDate || null),
    calendarCheckedGroceries: parsed.calendarCheckedGroceries || state.calendarCheckedGroceries || {},
    calendarCheckedHelpers: parsed.calendarCheckedHelpers || state.calendarCheckedHelpers || {},
    calendarShopRange: parsed.calendarShopRange || state.calendarShopRange || null,
    dishAssignees: parsed.dishAssignees || state.dishAssignees || {},
    customCollections: Array.isArray(parsed.customCollections) ? parsed.customCollections : (Array.isArray(state.customCollections) ? state.customCollections : []),
    onlineSearchResults: state.onlineSearchResults,
    isSearchingOnline: false,
    isAskingGemini: false,
    isBuildingHolidayTimeline: false,
    editingRecipeId: null,
    showDropdownManager: false
  };
  ensurePlanBoardsInitialized(state);
  const deletedSet = new Set(state.deletedRecipeIds);
  const baseById = new Map(baseList.map(r => [r.id, r]));
  const dawnInitialIds = new Set((window.INITIAL_RECIPES || []).map(r => r.id));

  // For non-Dawn profiles, exclude unedited Dawn-specific initial recipes so new profiles only have their own custom recipes + starter recipes
  const customRecipes = (parsed.recipes || []).filter(r => {
    if (deletedSet.has(r.id) || baseById.has(r.id)) return false;
    if (!isDawn && dawnInitialIds.has(r.id) && !state.editedRecipes[r.id]) return false;
    return true;
  }).map(r => {
    const isImportedId = /^(imported-|fridge-)/.test(String(r.id || ""));
    const wasExplicitlyEdited = Boolean(state.editedRecipes && state.editedRecipes[r.id]);
    if (isImportedId && !wasExplicitlyEdited && r.isFamilyRegular) {
      return { ...r, isFamilyRegular: false };
    }
    return r;
  });

  const activeInitials = baseList
    .filter(r => !deletedSet.has(r.id))
    .map(r => state.editedRecipes[r.id] ? { ...r, ...state.editedRecipes[r.id] } : r);
  state.recipes = [...customRecipes, ...activeInitials];
  reEvaluateAllRecipeSwaps();
}

let authStore = {
  user: null,
  households: [],
  showModal: false,
  requireOnboarding: false,
  authTab: "login", // login | register
  registerMode: "create", // create | join
  errorMsg: "",
  adminUsers: [],
  adminUsersLoaded: false
};

async function loadAdminUsers() {
  try {
    const res = await fetch(`${API_BASE}/api/admin/users`, {
      headers: profileStore.adminPin ? { "X-Admin-Pin": profileStore.adminPin } : {}
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok) {
        authStore.adminUsers = data.users || [];
        authStore.adminUsersLoaded = true;
        if (profileStore.showModal) renderModal();
      }
    }
  } catch (_) {}
}

async function submitUpdateAccountForm(e) {
  e.preventDefault();
  authStore.errorMsg = "";
  const name = e.target.accountName.value.trim();
  const newPassword = e.target.newPassword.value;
  try {
    const res = await fetch(`${API_BASE}/api/auth/update-profile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, newPassword })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      authStore.errorMsg = data.error || "Could not update account.";
      renderModal();
      return;
    }
    authStore.user = data.user;
    if (e.target.newPassword) e.target.newPassword.value = "";
    renderApp();
    renderModal();
    showToast("✅ Account updated!");
  } catch (err) {
    authStore.errorMsg = err.message || "Network error";
    renderModal();
  }
}

async function adminResetUserPassword(userId, userEmail) {
  const newPassword = prompt(`Enter a new password (min 6 chars) for ${userEmail}:`);
  if (!newPassword) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/users/reset-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(profileStore.adminPin ? { "X-Admin-Pin": profileStore.adminPin } : {})
      },
      body: JSON.stringify({ userId, newPassword })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast(data.error || "Could not reset password.");
      return;
    }
    showToast(`🔑 Password updated for ${userEmail}`);
  } catch (err) {
    showToast("Error resetting password.");
  }
}

async function adminDeleteUser(userId, userEmail) {
  if (!confirm(`Remove account "${userEmail}"? (Their household recipes will remain intact.)`)) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/users?id=${encodeURIComponent(userId)}`, {
      method: "DELETE",
      headers: profileStore.adminPin ? { "X-Admin-Pin": profileStore.adminPin } : {}
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      authStore.adminUsers = data.users || [];
      renderModal();
      showToast(`🗑️ Removed account ${userEmail}`);
    }
  } catch (_) {
    showToast("Error removing account.");
  }
}

async function loadCurrentUser() {
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok) {
        authStore.user = data.user || null;
        authStore.households = data.households || [];
      }
    }
  } catch (_) {}
}

function hasExistingDeviceHousehold() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("profile")) {
      localStorage.setItem("ft_household_claimed", "1");
      return true;
    }
    if (localStorage.getItem("ft_household_claimed") === "1") return true;
    if (localStorage.getItem(STORAGE_KEY)) {
      localStorage.setItem("ft_household_claimed", "1");
      return true;
    }
    if (localStorage.getItem("recipe_app_active_profile")) {
      localStorage.setItem("ft_household_claimed", "1");
      return true;
    }
    if (sessionStorage.getItem("recipe_app_admin_pin")) {
      localStorage.setItem("ft_household_claimed", "1");
      return true;
    }
  } catch (_) {}
  return false;
}

function openAuthModal(tab = "login") {
  authStore.showModal = true;
  authStore.authTab = tab;
  authStore.errorMsg = "";
  pushOverlayHistoryState();
  renderModal();
}

function closeAuthModal() {
  if (authStore.requireOnboarding && !authStore.user) return;
  authStore.showModal = false;
  authStore.errorMsg = "";
  renderModal();
}

function copyInviteCode(code) {
  if (!code) return;
  navigator.clipboard.writeText(code).then(() => {
    showToast(`🎟️ Copied Household Invite Code: ${code}`);
  }).catch(() => {
    showToast(`🎟️ Invite Code: ${code}`);
  });
}

async function submitLoginForm(e) {
  e.preventDefault();
  authStore.errorMsg = "";
  const email = e.target.email.value.trim();
  const password = e.target.password.value;
  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      authStore.errorMsg = data.error || "Sign in failed.";
      renderModal();
      return;
    }
    authStore.user = data.user;
    authStore.households = data.households || [];
    authStore.requireOnboarding = false;
    authStore.showModal = false;
    try { localStorage.setItem("ft_household_claimed", "1"); } catch (_) {}
    if (data.activeProfileId) {
      await switchProfile(data.activeProfileId);
    }
    await loadProfiles();
    renderApp();
    renderModal();
    showToast(`👋 Welcome back, ${data.user.name}!`);
  } catch (err) {
    authStore.errorMsg = err.message || "Network error";
    renderModal();
  }
}

async function submitRegisterForm(e) {
  e.preventDefault();
  authStore.errorMsg = "";
  const name = e.target.name.value.trim();
  const email = e.target.email.value.trim();
  const password = e.target.password.value;
  const mode = authStore.registerMode;
  const householdName = e.target.householdName ? e.target.householdName.value.trim() : "";
  const inviteCode = e.target.inviteCode ? e.target.inviteCode.value.trim().toUpperCase() : "";
  const dietary = {
    glutenFree: Boolean(e.target.regGlutenFree && e.target.regGlutenFree.checked),
    dairyFree: Boolean(e.target.regDairyFree && e.target.regDairyFree.checked),
    vegetarian: Boolean(e.target.regVegetarian && e.target.regVegetarian.checked),
    noSeafood: Boolean(e.target.regNoSeafood && e.target.regNoSeafood.checked),
    lowCarb: Boolean(e.target.regLowCarb && e.target.regLowCarb.checked)
  };

  try {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, mode, householdName, inviteCode, dietary })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      authStore.errorMsg = data.error || "Could not create account.";
      renderModal();
      return;
    }
    authStore.user = data.user;
    authStore.households = data.households || [];
    authStore.requireOnboarding = false;
    authStore.showModal = false;
    try { localStorage.setItem("ft_household_claimed", "1"); } catch (_) {}
    if (data.activeProfileId) {
      await switchProfile(data.activeProfileId);
    }
    await loadProfiles();
    renderApp();
    renderModal();
    showToast(mode === "join"
      ? `🎉 Welcome, ${data.user.name}! Joined household.`
      : `🎉 Welcome, ${data.user.name}! Your household & starter recipes are ready.`);
  } catch (err) {
    authStore.errorMsg = err.message || "Network error";
    renderModal();
  }
}

async function submitJoinHouseholdForm(e) {
  e.preventDefault();
  authStore.errorMsg = "";
  const inviteCode = e.target.joinCode.value.trim().toUpperCase();
  if (!inviteCode) return;
  try {
    const res = await fetch(`${API_BASE}/api/auth/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      authStore.errorMsg = data.error || "Invalid invite code.";
      renderModal();
      return;
    }
    authStore.households = data.households || [];
    await loadProfiles();
    if (data.joinedProfile?.id) {
      await switchProfile(data.joinedProfile.id);
    }
    authStore.showModal = false;
    renderApp();
    renderModal();
    showToast(`🎉 Joined "${data.joinedProfile?.name}"!`);
  } catch (err) {
    authStore.errorMsg = err.message || "Network error";
    renderModal();
  }
}

async function logoutAccount() {
  try {
    await fetch(`${API_BASE}/api/auth/logout`, { method: "POST" });
  } catch (_) {}
  authStore.user = null;
  authStore.households = [];
  if (!localStorage.getItem(STORAGE_KEY)) {
    try {
      localStorage.removeItem("ft_household_claimed");
      localStorage.removeItem("recipe_app_active_profile");
    } catch (_) {}
    authStore.requireOnboarding = true;
    authStore.showModal = true;
    authStore.authTab = "login";
  } else {
    authStore.showModal = false;
  }
  await loadProfiles();
  renderApp();
  renderModal();
  showToast("Signed out.");
}

async function deleteOwnAccount() {
  if (!authStore.user) return;
  const confirmed = confirm(
    `Are you sure you want to permanently delete your account (${authStore.user.email})?\n\nYour household recipes and meal plans will remain safe for your family.`
  );
  if (!confirmed) return;

  try {
    const res = await fetch(`${API_BASE}/api/auth/delete-account`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({})
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      authStore.errorMsg = data.error || "Could not delete account.";
      renderModal();
      return;
    }
    authStore.user = null;
    authStore.households = [];
    if (!localStorage.getItem(STORAGE_KEY)) {
      try {
        localStorage.removeItem("ft_household_claimed");
        localStorage.removeItem("recipe_app_active_profile");
      } catch (_) {}
      authStore.requireOnboarding = true;
      authStore.showModal = true;
      authStore.authTab = "register";
    } else {
      authStore.showModal = false;
    }
    await loadProfiles();
    renderApp();
    renderModal();
    showToast("🗑️ Your account has been permanently deleted.");
  } catch (err) {
    authStore.errorMsg = "Network error while deleting account.";
    renderModal();
  }
}

async function loadProfiles() {
  try {
    const res = await fetch(`${API_BASE}/api/profiles?profile=${encodeURIComponent(profileStore.activeProfileId)}`, {
      headers: profileStore.adminPin ? { "X-Admin-Pin": profileStore.adminPin } : {}
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.profiles) && data.profiles.length > 0) {
        profileStore.profiles = data.profiles;
        profileStore.hasPin = Boolean(data.hasPin);
        profileStore.isAdminUnlocked = Boolean(data.isAdminUnlocked);
        if (!profileStore.profiles.some(p => p.id === profileStore.activeProfileId)) {
          profileStore.activeProfileId = profileStore.profiles[0].id;
        }
      }
    }
  } catch (_) {
    // Offline fallback uses DEFAULT_DAWN_PROFILE
  }
}

async function unlockAdminMode(e) {
  e.preventDefault();
  const pin = e.target.adminUnlockPin.value.trim();
  if (!pin) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Admin-Pin": pin },
      body: JSON.stringify({ pin })
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || "Incorrect Admin PIN.");
      return;
    }
    profileStore.adminPin = pin;
    sessionStorage.setItem("recipe_app_admin_pin", pin);
    profileStore.isAdminUnlocked = true;
    profileStore.profiles = data.profiles || profileStore.profiles;
    showToast("🔓 Admin mode unlocked!");
    loadAdminUsers();
    renderModal();
    renderApp();
  } catch (_) {
    showToast("Could not reach server to verify PIN.");
  }
}

function lockAdminMode() {
  profileStore.adminPin = "";
  sessionStorage.removeItem("recipe_app_admin_pin");
  profileStore.isAdminUnlocked = false;
  profileStore.editingProfileId = null;
  profileStore.profiles = profileStore.profiles.filter(p => p.id === profileStore.activeProfileId);
  showToast("🔒 Admin mode locked.");
  renderModal();
  renderApp();
}

async function loadState() {
  await loadProfiles();
  const activeProfile = getActiveProfile();
  state = getFreshStateForProfile(activeProfile);
  const storageKey = getProfileStorageKey(activeProfile.id);

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      applyLoadedData(JSON.parse(saved));
    }
  } catch (e) {
    console.warn("Could not load local state:", e);
  }

  // Also check shared server state (per-profile cloud sync on Railway!)
  try {
    const res = await fetch(`${API_BASE}/api/state?profile=${encodeURIComponent(activeProfile.id)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok && data.state) {
        applyLoadedData(data.state);
        localStorage.setItem(storageKey, JSON.stringify(state));
      }
    }
  } catch (_) {
    // Offline or file:// mode — localStorage is used
  }
  renderApp();
  loadFamilyCookbooks();
}

let cookbookStore = {
  open: false,
  isLoading: false,
  cookbooks: [],
  activeCookbookId: null,
  sharingRecipeId: null,
  showCreateJoin: false,
  searchQuery: ""
};

async function loadFamilyCookbooks(silent = true) {
  const activeProfile = getActiveProfile();
  if (!activeProfile) return;
  if (!silent) {
    cookbookStore.isLoading = true;
    renderModal();
  }
  try {
    const res = await fetch(`${API_BASE}/api/cookbooks?profile=${encodeURIComponent(activeProfile.id)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.cookbooks)) {
        cookbookStore.cookbooks = data.cookbooks;
        if (!cookbookStore.activeCookbookId || !data.cookbooks.some(c => c.id === cookbookStore.activeCookbookId)) {
          cookbookStore.activeCookbookId = data.cookbooks[0]?.id || null;
        }
      }
    }
  } catch (_) {}
  cookbookStore.isLoading = false;
  if (cookbookStore.open) renderModal();
  else renderApp();
}

function openFamilyCookbookModal(sharingRecipeId = null) {
  cookbookStore.open = true;
  cookbookStore.sharingRecipeId = sharingRecipeId || null;
  cookbookStore.showCreateJoin = false;
  cookbookStore.searchQuery = "";
  pushOverlayHistoryState();
  renderModal();
  loadFamilyCookbooks(false);
}

function closeFamilyCookbookModal() {
  cookbookStore.open = false;
  cookbookStore.sharingRecipeId = null;
  cookbookStore.showCreateJoin = false;
  renderModal();
}

async function createFamilyCookbook(e) {
  if (e) e.preventDefault();
  const inp = document.getElementById("cookbook-create-name");
  const name = inp ? inp.value.trim() : "";
  if (!name) {
    showToast("Enter a name for your Family Cookbook first!");
    return;
  }
  const profile = getActiveProfile();
  try {
    const res = await fetch(`${API_BASE}/api/cookbooks/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: profile.id, name })
    });
    const data = await res.json();
    if (!data || !data.ok) {
      showToast(data?.error || "Could not create Family Cookbook.");
      return;
    }
    cookbookStore.activeCookbookId = data.cookbook.id;
    cookbookStore.showCreateJoin = false;
    await loadFamilyCookbooks(false);
    showToast(`📖 Created "${data.cookbook.name}"! Share code ${data.cookbook.code} with your family.`);
  } catch (_) {
    showToast("Network error creating Family Cookbook.");
  }
}

async function joinFamilyCookbook(e) {
  if (e) e.preventDefault();
  const inp = document.getElementById("cookbook-join-code");
  const code = inp ? inp.value.trim().toUpperCase() : "";
  if (!code) {
    showToast("Enter the 6-character Family Cookbook code first!");
    return;
  }
  const profile = getActiveProfile();
  try {
    const res = await fetch(`${API_BASE}/api/cookbooks/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: profile.id, code })
    });
    const data = await res.json();
    if (!data || !data.ok) {
      showToast(data?.error || "Could not join Family Cookbook.");
      return;
    }
    cookbookStore.activeCookbookId = data.cookbook.id;
    cookbookStore.showCreateJoin = false;
    await loadFamilyCookbooks(false);
    showToast(`🎉 Joined "${data.cookbook.name}"!`);
  } catch (_) {
    showToast("Network error joining Family Cookbook.");
  }
}

async function leaveFamilyCookbook(cookbookId) {
  const cb = cookbookStore.cookbooks.find(c => c.id === cookbookId);
  if (!cb) return;
  if (!confirm(`Leave "${cb.name}"? (Recipes you already saved to your own Recipe Box will stay.)`)) return;
  const profile = getActiveProfile();
  try {
    await fetch(`${API_BASE}/api/cookbooks/leave`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: profile.id, cookbookId })
    });
    cookbookStore.activeCookbookId = null;
    await loadFamilyCookbooks(false);
    showToast(`Left "${cb.name}".`);
  } catch (_) {}
}

function copyCookbookCode(code, cbName) {
  const text = `Join our "${cbName}" in Family Table! Open Recipes -> 📖 Family Cookbook -> Join with Code: ${code}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(`📋 Copied Family Cookbook invite (${code})!`)).catch(() => showToast(`Cookbook Code: ${code}`));
  } else {
    showToast(`Cookbook Code: ${code}`);
  }
}

async function submitShareRecipeToCookbook(e) {
  if (e) e.preventDefault();
  const r = getRecipeById(cookbookStore.sharingRecipeId);
  if (!r) return;
  const cbSelect = document.getElementById("cookbook-share-target");
  const noteEl = document.getElementById("cookbook-share-note");
  const cookbookId = cbSelect ? cbSelect.value : cookbookStore.activeCookbookId;
  const shareNote = noteEl ? noteEl.value.trim() : "";
  if (!cookbookId) {
    showToast("Create or join a Family Cookbook first!");
    return;
  }
  const profile = getActiveProfile();
  const sharedByName = authStore.user?.name
    ? `${authStore.user.name} (${profile.name})`
    : profile.name;
  try {
    const res = await fetch(`${API_BASE}/api/cookbooks/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profileId: profile.id,
        cookbookId,
        sharedByName,
        shareNote,
        recipe: r
      })
    });
    const data = await res.json();
    if (!data || !data.ok) {
      showToast(data?.error || "Could not share recipe.");
      return;
    }
    cookbookStore.sharingRecipeId = null;
    cookbookStore.activeCookbookId = cookbookId;
    await loadFamilyCookbooks(false);
    showToast(`📤 Shared "${r.title}" to ${data.cookbook.name}!`);
  } catch (_) {
    showToast("Network error sharing recipe.");
  }
}

async function unshareRecipeFromCookbook(cookbookId, shareId, title) {
  if (!confirm(`Remove "${title}" from this Family Cookbook?`)) return;
  const profile = getActiveProfile();
  try {
    const res = await fetch(`${API_BASE}/api/cookbooks/unshare`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: profile.id, cookbookId, shareId })
    });
    const data = await res.json();
    if (data && data.ok) {
      await loadFamilyCookbooks(false);
      showToast(`Removed "${title}" from Family Cookbook.`);
    }
  } catch (_) {}
}

function saveSharedCookbookRecipe(cookbookId, shareId) {
  const cb = cookbookStore.cookbooks.find(c => c.id === cookbookId);
  const entry = cb && Array.isArray(cb.recipes) ? cb.recipes.find(x => x.shareId === shareId) : null;
  if (!entry || !entry.recipe) return;
  const src = entry.recipe;
  const rawIngStrings = (src.ingredients || []).map(i => `${i.amount || ""} ${i.item || ""}`.trim()).filter(Boolean);
  const built = buildImportedRecipeObject({
    title: src.title,
    chef: entry.sharedByName || cb.name,
    prepTime: src.prepTime || "15 min",
    cookTime: src.cookTime || "25 min",
    sourceUrl: src.sourceUrl || "",
    storeTag: src.storeTag || "",
    macros: src.macros || null,
    ingredients: rawIngStrings,
    steps: src.steps || []
  });
  if (src.customType) built.customType = src.customType;
  built.energyLabel = `📖 Shared by ${entry.sharedByName.split("(")[0].trim()}`;
  if (entry.shareNote) {
    built.cookbookNote = `📖 From ${cb.name} (${entry.sharedByName}): "${entry.shareNote}"`;
  }
  state.recipes.unshift(built);
  saveState();
  renderApp();
  showToast(`✅ Saved "${built.title}" to your Recipe Box (with your household's rules applied)!`);
}

function renderFamilyCookbookModal() {
  const profile = getActiveProfile();
  const cookbooks = cookbookStore.cookbooks || [];
  const activeCb = cookbooks.find(c => c.id === cookbookStore.activeCookbookId) || cookbooks[0] || null;
  const sharingRecipe = cookbookStore.sharingRecipeId ? getRecipeById(cookbookStore.sharingRecipeId) : null;
  const q = (cookbookStore.searchQuery || "").trim().toLowerCase();

  const createJoinCardsHtml = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
      <form onsubmit="createFamilyCookbook(event)" class="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
        <div>
          <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#B85028] text-white">Create New</span>
          <h3 class="font-extrabold text-stone-900 text-sm mt-1.5">✨ Start a Family Cookbook</h3>
          <p class="text-xs text-stone-500 mt-0.5">Get a private 6-character code to text to your kids, parents, or friends.</p>
        </div>
        <input id="cookbook-create-name" type="text" required placeholder="e.g., Ruble Family Cookbook" class="w-full text-sm rounded-xl border border-stone-300 bg-white px-3 py-2 text-stone-900" />
        <button type="submit" class="w-full bg-[#B85028] hover:bg-[#33415C] text-white font-extrabold text-xs py-2.5 rounded-xl transition">
          ✨ Create Cookbook &amp; Get Code
        </button>
      </form>
      <form onsubmit="joinFamilyCookbook(event)" class="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
        <div>
          <span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-700 text-white">Join Existing</span>
          <h3 class="font-extrabold text-stone-900 text-sm mt-1.5">🎟️ Join with a Code</h3>
          <p class="text-xs text-stone-500 mt-0.5">Enter the 6-character code someone in your family sent you.</p>
        </div>
        <input id="cookbook-join-code" type="text" required placeholder="e.g., K7M4P2" class="w-full text-sm font-mono uppercase tracking-widest rounded-xl border border-stone-300 bg-white px-3 py-2 text-stone-900" />
        <button type="submit" class="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs py-2.5 rounded-xl transition">
          🎟️ Join Family Cookbook
        </button>
      </form>
    </div>
  `;

  const shareBannerHtml = sharingRecipe && cookbooks.length > 0 ? `
    <form onsubmit="submitShareRecipeToCookbook(event)" class="mt-4 bg-[#fdf4f0] border-2 border-[#B85028]/50 rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div class="text-xs font-extrabold text-[#B85028] uppercase tracking-wider">📤 Share Recipe to Family Cookbook</div>
        <button type="button" onclick="cookbookStore.sharingRecipeId=null; renderModal();" class="text-xs font-bold text-stone-500 hover:text-stone-800">Cancel</button>
      </div>
      <div class="font-extrabold text-sm text-stone-900">${escapeHtml(sharingRecipe.title)}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <select id="cookbook-share-target" class="text-xs font-bold rounded-xl border border-stone-300 bg-white px-3 py-2 text-stone-800">
          ${cookbooks.map(c => `<option value="${escapeHtml(c.id)}" ${activeCb && c.id === activeCb.id ? "selected" : ""}>📖 ${escapeHtml(c.name)} (${c.code})</option>`).join("")}
        </select>
        <input id="cookbook-share-note" type="text" placeholder="Optional note (e.g., Huge hit on Christmas Eve!)" class="text-xs rounded-xl border border-stone-300 bg-white px-3 py-2 text-stone-900" />
      </div>
      <div class="flex justify-end">
        <button type="submit" class="bg-[#B85028] hover:bg-[#33415C] text-white font-extrabold text-xs px-4 py-2 rounded-xl transition">
          📤 Share to Family Cookbook
        </button>
      </div>
    </form>
  ` : "";

  const sharedList = activeCb && Array.isArray(activeCb.recipes)
    ? activeCb.recipes.filter(entry => {
        if (!q) return true;
        const r = entry.recipe || {};
        const hay = `${r.title || ""} ${entry.sharedByName || ""} ${entry.shareNote || ""} ${(r.ingredients || []).map(i => i.item || "").join(" ")}`.toLowerCase();
        return hay.includes(q);
      })
    : [];

  return `
    <div class="fixed inset-0 z-50 bg-stone-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto" onclick="if(event.target === this) closeFamilyCookbookModal()">
      <div class="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-7 shadow-2xl border border-stone-200 max-h-[90vh] flex flex-col">
        <div class="flex items-start justify-between gap-3 pb-3.5 border-b border-stone-200">
          <div>
            <span class="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fdf4f0] text-[#B85028]">📖 Private Family Recipe Sharing</span>
            <h2 class="text-xl sm:text-2xl font-extrabold text-stone-900 mt-1.5">Family Cookbook</h2>
            <p class="text-xs text-stone-500 mt-0.5">Share favorite recipes across households while keeping each family's meal plan, grocery list &amp; dietary rules private.</p>
          </div>
          <button type="button" onclick="closeFamilyCookbookModal()" class="text-stone-400 hover:text-stone-700 text-2xl font-bold leading-none px-2">✕</button>
        </div>

        <div class="overflow-y-auto flex-1 pr-1">
          ${cookbookStore.isLoading ? `<div class="p-10 text-center text-sm font-semibold text-stone-500">⏳ Loading Family Cookbook...</div>` : ""}

          ${shareBannerHtml}

          ${!cookbookStore.isLoading && (cookbooks.length === 0 || cookbookStore.showCreateJoin) ? createJoinCardsHtml : ""}

          ${!cookbookStore.isLoading && activeCb ? `
            <div class="mt-4 space-y-4">
              <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <div class="flex flex-wrap items-center gap-2">
                  ${cookbooks.length > 1 ? `
                    <select onchange="cookbookStore.activeCookbookId=this.value; renderModal();" class="text-xs font-extrabold rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-[#33415C]">
                      ${cookbooks.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === activeCb.id ? "selected" : ""}>📖 ${escapeHtml(c.name)}</option>`).join("")}
                    </select>
                  ` : `<span class="font-extrabold text-sm text-[#33415C]">📖 ${escapeHtml(activeCb.name)}</span>`}
                  <span class="text-[11px] font-semibold text-stone-500">${activeCb.memberCount || 1} ${(activeCb.memberCount || 1) === 1 ? "household" : "households"}</span>
                  <span class="text-xs font-semibold text-stone-600">Code: <code class="bg-[#fdf4f0] text-[#B85028] font-extrabold px-2 py-0.5 rounded select-all">${escapeHtml(activeCb.code)}</code></span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <button type="button" onclick="copyCookbookCode('${escapeHtml(activeCb.code)}', '${escapeHtml(activeCb.name).replace(/'/g, "\\'")}')" class="text-xs font-bold bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#B85028] px-2.5 py-1.5 rounded-xl">📋 Copy Code</button>
                  <button type="button" onclick="cookbookStore.showCreateJoin=!cookbookStore.showCreateJoin; renderModal();" class="text-xs font-bold bg-white hover:bg-stone-100 border border-stone-300 text-stone-700 px-2.5 py-1.5 rounded-xl">${cookbookStore.showCreateJoin ? "Hide Join/Create" : "+ Create / Join"}</button>
                  <button type="button" onclick="leaveFamilyCookbook('${escapeHtml(activeCb.id)}')" class="text-xs font-bold text-stone-400 hover:text-red-600 px-2 py-1.5">Leave</button>
                </div>
              </div>

              ${(activeCb.recipes || []).length > 0 ? `
                <input type="text" value="${escapeHtml(cookbookStore.searchQuery)}" oninput="cookbookStore.searchQuery=this.value; renderModal();" placeholder="🔍 Search shared family recipes by title, person, or ingredient..." class="w-full text-xs sm:text-sm rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-stone-900" />
              ` : ""}

              ${sharedList.length === 0 ? `
                <div class="bg-stone-50 border-2 border-dashed border-stone-200 rounded-2xl p-8 text-center">
                  <div class="text-3xl mb-2">📖</div>
                  <h4 class="font-extrabold text-sm text-stone-800">${(activeCb.recipes || []).length === 0 ? "No Shared Recipes Yet!" : "No Matching Shared Recipes"}</h4>
                  <p class="text-xs text-stone-500 mt-1 max-w-md mx-auto">
                    ${(activeCb.recipes || []).length === 0
                      ? `Share code <strong>${escapeHtml(activeCb.code)}</strong> with your family, then tap <strong>📤 Share</strong> on any recipe card in your Recipe Box to drop it here!`
                      : "Try a different search word."}
                  </p>
                </div>
              ` : `
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  ${sharedList.map(entry => {
                    const sr = entry.recipe || {};
                    const canRemove = entry.sharedByProfileId === profile.id || activeCb.createdByProfileId === profile.id;
                    const dtLabel = entry.sharedAt ? new Date(entry.sharedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
                    return `
                      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col justify-between gap-2.5">
                        <div>
                          <div class="flex items-center justify-between gap-2 text-[11px] text-stone-500">
                            <span class="font-bold text-[#33415C] truncate">👤 ${escapeHtml(entry.sharedByName || "Family")}</span>
                            <span class="shrink-0">${escapeHtml(dtLabel)}</span>
                          </div>
                          <h4 class="font-extrabold text-sm text-stone-900 mt-1">${escapeHtml(sr.title || "Shared Recipe")}</h4>
                          <div class="text-[11px] text-stone-500 mt-0.5">🔪 ${escapeHtml(sr.prepTime || "15 min")} • 🔥 ${escapeHtml(sr.cookTime || "25 min")} • ${(sr.ingredients || []).length} ingredients</div>
                          ${entry.shareNote ? `<p class="text-xs italic text-[#B85028] bg-[#fdf4f0] border border-[#B85028]/25 rounded-xl px-2.5 py-1.5 mt-2">"${escapeHtml(entry.shareNote)}"</p>` : ""}
                        </div>
                        <div class="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
                          <button type="button" onclick="saveSharedCookbookRecipe('${escapeHtml(activeCb.id)}', '${escapeHtml(entry.shareId)}')" class="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs px-3 py-2 rounded-xl transition">
                            ➕ Save to My Recipes
                          </button>
                          ${canRemove ? `
                            <button type="button" onclick="unshareRecipeFromCookbook('${escapeHtml(activeCb.id)}', '${escapeHtml(entry.shareId)}', '${escapeHtml(sr.title || "Recipe").replace(/'/g, "\\'")}')" title="Remove from Family Cookbook" class="bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold px-2.5 py-2 rounded-xl">🗑️</button>
                          ` : ""}
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              `}
            </div>
          ` : ""}
        </div>
      </div>
    </div>
  `;
}

let lastLocalSaveAt = 0;
let inFlightSaves = 0;

function saveState() {
  const activeProfile = getActiveProfile();
  const storageKey = getProfileStorageKey(activeProfile.id);
  lastLocalSaveAt = Date.now();
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch (e) {
    console.warn("Could not save local state:", e);
  }
  // Sync to Railway / server per profile!
  try {
    const payloadObj = {
      recipes: state.recipes,
      familyPrefs: state.familyPrefs,
      weeklyPlan: state.weeklyPlan,
      checkedGroceries: state.checkedGroceries,
      pantryStaples: state.pantryStaples || {},
      customGroceries: state.customGroceries,
      storeOverrides: state.storeOverrides,
      groceryListMode: state.groceryListMode || "plan",
      checkedHelpers: state.checkedHelpers,
      activePlanBoardId: state.activePlanBoardId || "weekly",
      planBoards: state.planBoards || {},
      plannerViewMode: state.plannerViewMode || "board",
      calendarPlan: state.calendarPlan || {},
      weeklyPlanStartDate: state.weeklyPlanStartDate || null,
      calendarCheckedGroceries: state.calendarCheckedGroceries || {},
      calendarCheckedHelpers: state.calendarCheckedHelpers || {},
      calendarShopRange: state.calendarShopRange || null,
      dishAssignees: state.dishAssignees || {},
      customCollections: Array.isArray(state.customCollections) ? state.customCollections : [],
      deletedRecipeIds: state.deletedRecipeIds,
      removedRecipesTrash: state.removedRecipesTrash || [],
      editedRecipes: state.editedRecipes
    };
    const payloadJson = JSON.stringify(payloadObj);
    lastSyncSnapshot = payloadJson;
    inFlightSaves++;
    fetch(`${API_BASE}/api/state?profile=${encodeURIComponent(activeProfile.id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payloadJson
    })
      .then(res => {
        if (!res.ok) console.warn("Server state save returned HTTP", res.status);
      })
      .catch(() => {})
      .finally(() => {
        inFlightSaves = Math.max(0, inFlightSaves - 1);
        lastLocalSaveAt = Date.now();
      });
  } catch (_) {}
}

// ============================================================================
// 1. LIVE AUTO-SYNC, WAKE LOCK, PANTRY STAPLES & START FRESH WEEK
// ============================================================================
let wakeLockState = {
  sentinel: null,
  active: false
};

async function toggleWakeLock() {
  if (!("wakeLock" in navigator)) {
    showToast("Screen Wake Lock isn't supported in this browser—works on Chrome/Android & Safari 16.4+!");
    return;
  }
  if (wakeLockState.active && wakeLockState.sentinel) {
    try { await wakeLockState.sentinel.release(); } catch (_) {}
    wakeLockState.sentinel = null;
    wakeLockState.active = false;
    renderApp();
    if (cookModeStore.recipeId) renderModal();
    showToast("🌙 Screen Wake Lock turned off.");
    return;
  }
  try {
    wakeLockState.sentinel = await navigator.wakeLock.request("screen");
    wakeLockState.active = true;
    wakeLockState.sentinel.addEventListener("release", () => {
      wakeLockState.active = false;
      wakeLockState.sentinel = null;
      renderApp();
    });
    renderApp();
    if (cookModeStore.recipeId) renderModal();
    showToast("☀️ Screen will stay awake while shopping or cooking!");
  } catch (err) {
    showToast("Could not lock screen awake: " + err.message);
  }
}

let lastSyncSnapshot = "";
async function syncFromServerSilently() {
  if (document.hidden) return;
  if (inFlightSaves > 0 || (Date.now() - lastLocalSaveAt) < 8000) return;
  const activeTag = document.activeElement?.tagName?.toLowerCase();
  if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") return;
  if (authStore.showModal || profileStore.showModal || state.editingRecipeId || state.showDropdownManager || cookModeStore.recipeId || state.isAskingGemini || state.isSearchingOnline) return;

  const startedAt = Date.now();
  const activeProfile = getActiveProfile();
  try {
    const res = await fetch(`${API_BASE}/api/state?profile=${encodeURIComponent(activeProfile.id)}`);
    if (!res.ok) return;
    const data = await res.json();
    // Abort applying if the user made a local edit while this GET was in flight!
    if (inFlightSaves > 0 || lastLocalSaveAt >= startedAt || (Date.now() - lastLocalSaveAt) < 8000) return;
    if (data && data.ok && data.state) {
      const incomingJson = JSON.stringify(data.state);
      if (incomingJson !== lastSyncSnapshot) {
        lastSyncSnapshot = incomingJson;
        applyLoadedData(data.state);
        localStorage.setItem(getProfileStorageKey(activeProfile.id), JSON.stringify(state));
        renderApp();
      }
    }
  } catch (_) {}
}

function startFreshWeek() {
  const b = getActivePlanBoard();
  if (!state.activePlanBoardId || state.activePlanBoardId === "weekly") {
    state.checkedGroceries = {};
    state.checkedHelpers = {};
  } else if (state.planBoards && state.planBoards[state.activePlanBoardId]) {
    state.planBoards[state.activePlanBoardId].checkedGroceries = {};
    state.planBoards[state.activePlanBoardId].checkedHelpers = {};
  }
  saveState();
  renderApp();
  showToast(`🔄 Cleared grocery & prep checkmarks for "${b.name}"!`);
}

function togglePantryStaple(itemName) {
  const key = String(itemName || "").toLowerCase().trim();
  if (!key) return;
  if (!state.pantryStaples) state.pantryStaples = {};
  if (state.pantryStaples[key]) {
    delete state.pantryStaples[key];
    showToast(`🛒 Moved "${itemName}" back to Active Shopping List`);
  } else {
    state.pantryStaples[key] = true;
    showToast(`🏠 Marked "${itemName}" as In Pantry`);
  }
  saveState();
  renderApp();
}

// ============================================================================
// 2. ONE-TAP COOK MODE WITH LIVE COUNTDOWN TIMERS
// ============================================================================
let cookModeStore = {
  recipeId: null,
  showVideo: false,
  checkedIngs: {},
  doneSteps: {},
  timers: {}
};

function getRecipeVideoAndSourceInfo(recipe) {
  if (!recipe) return null;
  const rawUrl = (recipe.sourceUrl && /^https?:\/\//i.test(recipe.sourceUrl))
    ? recipe.sourceUrl.trim()
    : extractFirstUrlFromText(recipe.cookbookNote || "");
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return null;

  // 1. Instagram Reel / Post / TV (Instagram blocks cross-site iframe login, so open clean Reel URL directly in popup/app!)
  const igMatch = rawUrl.match(/instagram\.com\/(?:[^/]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  if (igMatch) {
    const kind = igMatch[1].toLowerCase() === "reels" ? "reel" : igMatch[1].toLowerCase();
    const code = igMatch[2];
    const cleanIgUrl = `https://www.instagram.com/${kind}/${code}/`;
    return {
      url: cleanIgUrl,
      platform: "Instagram Reel / Video",
      buttonLabel: "🎬 Watch Instagram Video",
      isVideo: true,
      openInPopup: true,
      embedUrl: null
    };
  }

  // 2. YouTube / YouTube Shorts
  const ytMatch = rawUrl.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
  if (ytMatch) {
    return {
      url: rawUrl,
      platform: "YouTube Video",
      buttonLabel: "🎬 Watch Recipe Video",
      isVideo: true,
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}`
    };
  }

  // 3. TikTok Video
  const ttMatch = rawUrl.match(/tiktok\.com\/.*\/video\/(\d+)/i);
  if (ttMatch) {
    return {
      url: rawUrl,
      platform: "TikTok Video",
      buttonLabel: "🎬 Watch TikTok Video",
      isVideo: true,
      embedUrl: `https://www.tiktok.com/embed/v2/${ttMatch[1]}`
    };
  }

  // 4. General TikTok / Pinterest / Website link
  const isSocialVideo = /tiktok\.com|vm\.tiktok|facebook\.com|fb\.watch|pinterest\.com/i.test(rawUrl);
  return {
    url: rawUrl,
    platform: isSocialVideo ? "Original Video / Post" : "Original Recipe Page",
    buttonLabel: isSocialVideo ? "🎬 Open Original Video" : "🔗 Original Recipe Link",
    isVideo: false,
    embedUrl: null
  };
}

function toggleCookModeVideo() {
  cookModeStore.showVideo = !cookModeStore.showVideo;
  renderModal();
}

function openExternalVideoViewer(url) {
  if (!url) return;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "") || window.innerWidth < 768;
  if (!isMobile) {
    // Open a sleek floating side-by-side video window on desktop/laptop so Cook Mode stays visible!
    const w = 430;
    const h = 760;
    const left = Math.max(20, window.screenX + window.outerWidth - w - 40);
    const top = Math.max(20, window.screenY + 60);
    const win = window.open(
      url,
      "ft_recipe_video",
      `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );
    if (win) {
      win.focus();
      return;
    }
  }
  window.open(url, "_blank", "noopener");
}

function pushOverlayHistoryState() {
  try {
    if (!window.history.state || !window.history.state.ftOverlay) {
      window.history.pushState({ ftOverlay: true }, "");
    }
  } catch (_) {}
}

let servingScaleStore = {};
function getRecipeBaseServings(recipe) {
  return Number(recipe && recipe.servings) > 0 ? Number(recipe.servings) : 4;
}

function getActiveServingsForRecipe(recipe) {
  if (!recipe) return 4;
  return servingScaleStore[recipe.id] || getRecipeBaseServings(recipe);
}

function setActiveServingsForRecipe(recipeId, servingsCount) {
  servingScaleStore[recipeId] = Number(servingsCount) || 4;
  renderModal();
}

function formatScaledNumber(val) {
  if (!isFinite(val) || val <= 0) return "";
  const whole = Math.floor(val + 1e-6);
  const rem = val - whole;
  const fracs = [
    { v: 0, s: "" },
    { v: 1 / 4, s: "1/4" },
    { v: 1 / 3, s: "1/3" },
    { v: 1 / 2, s: "1/2" },
    { v: 2 / 3, s: "2/3" },
    { v: 3 / 4, s: "3/4" },
    { v: 1, s: "1" }
  ];
  let best = fracs[0];
  let minDiff = 999;
  for (const f of fracs) {
    const d = Math.abs(rem - f.v);
    if (d < minDiff) {
      minDiff = d;
      best = f;
    }
  }
  if (minDiff <= 0.09) {
    if (best.s === "1") return String(whole + 1);
    if (best.s === "") return String(whole || 1);
    return whole > 0 ? `${whole} ${best.s}` : best.s;
  }
  return String(Math.round(val * 10) / 10);
}

function scaleAmountString(amountStr, factor) {
  const raw = String(amountStr || "").trim();
  if (!raw || !factor || Math.abs(factor - 1) < 0.02) return raw;

  return raw.replace(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)/, match => {
    let num = 0;
    if (match.includes(" ") && match.includes("/")) {
      const [w, f] = match.split(/\s+/);
      const [n, d] = f.split("/");
      num = Number(w) + (Number(n) / Number(d));
    } else if (match.includes("/")) {
      const [n, d] = match.split("/");
      num = Number(n) / Number(d);
    } else {
      num = Number(match);
    }
    if (!num || !isFinite(num)) return match;
    return formatScaledNumber(num * factor);
  });
}

function openCookMode(recipeId) {
  clearAllCookTimers();
  stopCookVoiceControl();
  stopCookSpeech();
  cookModeStore.recipeId = recipeId;
  cookModeStore.showVideo = false;
  cookModeStore.checkedIngs = {};
  cookModeStore.doneSteps = {};
  cookModeStore.timers = {};
  cookModeStore.activeStepIdx = 0;
  cookModeStore.lastVoiceHeard = "";
  state.activeRecipeModal = null;
  document.body.classList.add("overflow-hidden");
  pushOverlayHistoryState();
  renderModal();
}

function closeCookMode() {
  clearAllCookTimers();
  stopCookVoiceControl();
  stopCookSpeech();
  cookModeStore.recipeId = null;
  cookModeStore.showVideo = false;
  document.body.classList.remove("overflow-hidden");
  renderModal();
}

function isVoiceRecognitionSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function stopCookSpeech() {
  cookModeStore.isSpeaking = false;
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch (_) {}
}

function speakCookStep(idx) {
  const r = getRecipeById(cookModeStore.recipeId);
  if (!r || !r.steps || !r.steps[idx]) return;
  cookModeStore.activeStepIdx = idx;
  if (!("speechSynthesis" in window)) {
    renderModal();
    showToast("Read aloud is not supported on this browser.");
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`Step ${idx + 1}. ${r.steps[idx]}`);
    utter.rate = 0.98;
    cookModeStore.isSpeaking = true;
    utter.onend = () => {
      cookModeStore.isSpeaking = false;
      if (cookModeStore.recipeId) renderModal();
    };
    utter.onerror = () => {
      cookModeStore.isSpeaking = false;
      if (cookModeStore.recipeId) renderModal();
    };
    renderModal();
    window.speechSynthesis.speak(utter);
  } catch (_) {
    cookModeStore.isSpeaking = false;
    renderModal();
  }
}

function toggleCookReadCurrentStep() {
  if (cookModeStore.isSpeaking) {
    stopCookSpeech();
    renderModal();
  } else {
    speakCookStep(cookModeStore.activeStepIdx || 0);
  }
}

function stopCookVoiceControl() {
  cookModeStore.voiceActive = false;
  if (cookModeStore.recognition) {
    try {
      cookModeStore.recognition.onend = null;
      cookModeStore.recognition.stop();
    } catch (_) {}
    cookModeStore.recognition = null;
  }
}

function handleCookVoiceCommand(transcript) {
  const r = getRecipeById(cookModeStore.recipeId);
  if (!r || !r.steps || !r.steps.length) return;
  const cmd = String(transcript || "").toLowerCase().trim();
  if (!cmd) return;
  cookModeStore.lastVoiceHeard = cmd;

  const curIdx = Math.max(0, Math.min(cookModeStore.activeStepIdx || 0, r.steps.length - 1));
  if (/\b(next|done|forward)\b/.test(cmd)) {
    cookModeStore.doneSteps[curIdx] = true;
    const nextIdx = Math.min(curIdx + 1, r.steps.length - 1);
    cookModeStore.activeStepIdx = nextIdx;
    speakCookStep(nextIdx);
  } else if (/\b(back|previous)\b/.test(cmd)) {
    const prevIdx = Math.max(curIdx - 1, 0);
    cookModeStore.activeStepIdx = prevIdx;
    speakCookStep(prevIdx);
  } else if (/\b(read|repeat|again|step)\b/.test(cmd)) {
    speakCookStep(curIdx);
  } else if (/\b(timer|start timer)\b/.test(cmd)) {
    const timerInfo = extractStepTimer(r.steps[curIdx]);
    if (timerInfo) {
      startOrToggleStepTimer(`step-${curIdx}`, timerInfo.seconds, timerInfo.label);
      showToast(`⏱️ Timer toggled for Step ${curIdx + 1}`);
    } else {
      showToast(`No timer found on Step ${curIdx + 1}`);
      renderModal();
    }
  } else if (/\b(stop|quiet|mute|pause)\b/.test(cmd)) {
    stopCookSpeech();
    renderModal();
  } else {
    renderModal();
  }
}

function toggleCookVoiceControl() {
  if (cookModeStore.voiceActive) {
    stopCookVoiceControl();
    renderModal();
    return;
  }
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    showToast("Voice commands are supported on Chrome/Edge (tap 🔊 Read on any step for audio!).");
    return;
  }
  try {
    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = event => {
      const last = event.results[event.results.length - 1];
      if (last && last[0]) {
        handleCookVoiceCommand(last[0].transcript);
      }
    };
    rec.onerror = err => {
      if (err && (err.error === "not-allowed" || err.error === "service-not-allowed")) {
        showToast("Microphone permission denied. You can still tap 🔊 Read on any step!");
        stopCookVoiceControl();
        renderModal();
      }
    };
    rec.onend = () => {
      if (cookModeStore.voiceActive && cookModeStore.recipeId) {
        try { rec.start(); } catch (_) { stopCookVoiceControl(); renderModal(); }
      }
    };
    rec.start();
    cookModeStore.recognition = rec;
    cookModeStore.voiceActive = true;
    cookModeStore.lastVoiceHeard = "";
    renderModal();
    showToast('🎙️ Voice ON — say "Next", "Back", "Read", or "Timer"');
  } catch (_) {
    showToast("Could not start microphone on this browser.");
    stopCookVoiceControl();
    renderModal();
  }
}

function clearAllCookTimers() {
  Object.values(cookModeStore.timers || {}).forEach(t => {
    if (t.intervalId) clearInterval(t.intervalId);
  });
  cookModeStore.timers = {};
}

function toggleCookIng(idx) {
  cookModeStore.checkedIngs[idx] = !cookModeStore.checkedIngs[idx];
  renderModal();
}

function toggleCookStep(idx) {
  cookModeStore.doneSteps[idx] = !cookModeStore.doneSteps[idx];
  renderModal();
}

function startOrToggleStepTimer(timerKey, seconds, label) {
  const existing = cookModeStore.timers[timerKey];
  if (existing && existing.running) {
    clearInterval(existing.intervalId);
    existing.running = false;
    existing.intervalId = null;
    renderModal();
    return;
  }
  const startSec = existing && existing.remainingSec > 0 ? existing.remainingSec : seconds;
  const intervalId = setInterval(() => {
    const t = cookModeStore.timers[timerKey];
    if (!t || !t.running) return;
    t.remainingSec -= 1;
    if (t.remainingSec <= 0) {
      clearInterval(t.intervalId);
      t.remainingSec = 0;
      t.running = false;
      t.intervalId = null;
      showToast(`⏰ Timer finished: ${t.label}!`);
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        osc.frequency.value = 880;
        osc.connect(ctx.destination);
        osc.start();
        setTimeout(() => osc.stop(), 350);
      } catch (_) {}
    }
    if (cookModeStore.recipeId) renderModal();
  }, 1000);

  cookModeStore.timers[timerKey] = {
    label,
    remainingSec: startSec,
    running: true,
    intervalId
  };
  renderModal();
}

function formatTimerSeconds(sec) {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${mins}:${String(s).padStart(2, "0")}`;
}

function extractStepTimer(stepText) {
  const minMatch = stepText.match(/(\d+)(?:\s*-\s*\d+)?\s*(?:minutes?|mins?)\b/i);
  if (minMatch) {
    const mins = parseInt(minMatch[1], 10);
    if (mins > 0 && mins <= 180) return { seconds: mins * 60, label: `${mins} min` };
  }
  const hrMatch = stepText.match(/(\d+)(?:\s*-\s*\d+)?\s*(?:hours?|hrs?)\b/i);
  if (hrMatch) {
    const hrs = parseInt(hrMatch[1], 10);
    if (hrs > 0 && hrs <= 12) return { seconds: hrs * 3600, label: `${hrs} hr` };
  }
  return null;
}

async function switchProfile(profileId) {
  profileStore.activeProfileId = profileId;
  localStorage.setItem("recipe_app_active_profile", profileId);
  try {
    const url = new URL(window.location.href);
    if (profileId === "dawn") {
      url.searchParams.delete("profile");
    } else {
      url.searchParams.set("profile", profileId);
    }
    window.history.replaceState({}, "", url.toString());
  } catch (_) {}
  profileStore.showModal = false;
  profileStore.editingProfileId = null;
  await loadState();
  const p = getActiveProfile();
  showToast(`Switched to ${p.emoji || "🍽️"} ${p.name}`);
}

function openProfileManager(editId = null) {
  profileStore.showModal = true;
  profileStore.editingProfileId = editId;
  pushOverlayHistoryState();
  renderModal();
}

function closeProfileManager() {
  profileStore.showModal = false;
  profileStore.editingProfileId = null;
  renderModal();
}

function getProfileShareUrl(profileId) {
  const url = new URL(window.location.href);
  if (profileId === "dawn") {
    url.searchParams.delete("profile");
  } else {
    url.searchParams.set("profile", profileId);
  }
  return url.toString();
}

function copyProfileLink(profileId) {
  const link = getProfileShareUrl(profileId);
  navigator.clipboard.writeText(link).then(() => {
    showToast("Personal profile link copied! Ready to text or bookmark.");
  }).catch(() => {
    prompt("Copy this personal profile link:", link);
  });
}

async function saveProfileFromForm(e) {
  e.preventDefault();
  const form = e.target;
  const name = form.profileName.value.trim();
  if (!name) return;

  const pinField = form.adminPin ? form.adminPin.value.trim() : "";
  if (pinField) {
    profileStore.adminPin = pinField;
    sessionStorage.setItem("recipe_app_admin_pin", pinField);
  }

  const payload = {
    adminPin: profileStore.adminPin,
    profile: {
      id: form.profileId.value.trim() || name,
      name,
      emoji: form.profileEmoji.value.trim() || "🍽️",
      members: form.profileMembers.value.trim(),
      subtitle: form.profileSubtitle.value.trim(),
      stores: (form.profileStores ? form.profileStores.value : "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean),
      quickSearches: (form.profileQuickSearches ? form.profileQuickSearches.value : "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean),
      enableQuickSearches: form.profileEnableQuickSearches ? Boolean(form.profileEnableQuickSearches.checked) : true,
      recipeFilterPills: (form.profileRecipeFilterPills ? form.profileRecipeFilterPills.value : "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean),
      enableRecipeFilterPills: form.profileEnableRecipeFilterPills ? Boolean(form.profileEnableRecipeFilterPills.checked) : true,
      graceSwapItems: (form.profileGraceSwapItems ? form.profileGraceSwapItems.value : "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean),
      customFoodTypes: (form.profileCustomFoodTypes ? form.profileCustomFoodTypes.value : "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean),
      enableGraceSwap: form.profileEnableGraceSwap ? Boolean(form.profileEnableGraceSwap.checked) : true,
      enableFamilyHelperPrep: Boolean(form.profileEnableFamilyHelperPrep && form.profileEnableFamilyHelperPrep.checked),
      enableAutoPlanButtons: Boolean(form.profileEnableAutoPlanButtons && form.profileEnableAutoPlanButtons.checked),
      hiddenPlanBoards: (() => {
        const boxes = form.querySelectorAll('input[name="profileSeasonalBoard"]');
        if (!boxes || !boxes.length) {
          const curProf = profileStore.profiles.find(p => p.id === (form.profileId.value.trim() || name));
          return Array.isArray(curProf?.hiddenPlanBoards) ? curProf.hiddenPlanBoards : [];
        }
        const hidden = [];
        boxes.forEach(cb => { if (!cb.checked && cb.value) hidden.push(cb.value); });
        return hidden;
      })(),
      enableBar: Boolean(form.profileEnableBar && form.profileEnableBar.checked),
      barPrefs: form.profileBarPrefs ? form.profileBarPrefs.value.trim() : "",
      dietary: {
        glutenFree: form.dietGlutenFree.checked,
        dairyFree: form.dietDairyFree.checked,
        noSourCream: form.dietNoSourCream.checked,
        noSeafood: form.dietNoSeafood.checked,
        vegetarian: form.dietVegetarian.checked,
        nutFree: form.dietNutFree.checked,
        lowCarb: form.dietLowCarb.checked,
        seafoodSwapBar: form.dietSeafoodSwapBar.checked,
        customRules: form.dietCustomRules ? form.dietCustomRules.value.trim() : "",
        dislikes: form.dietDislikes.value.trim()
      }
    }
  };

  try {
    const res = await fetch(`${API_BASE}/api/profiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Pin": profileStore.adminPin || ""
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || "Could not save profile.");
      return;
    }
    profileStore.profiles = data.profiles;
    profileStore.editingProfileId = null;
    if (data.profile && data.profile.id === profileStore.activeProfileId) {
      if (state.familyPrefs && state.familyPrefs.dietaryOverrides) {
        state.familyPrefs.dietaryOverrides = {};
      }
      reEvaluateAllRecipeSwaps();
      saveState();
    }
    showToast(`Saved profile "${data.profile.name}" & updated recipes/grocery list!`);
    renderModal();
    renderApp();
  } catch (err) {
    showToast("Could not reach server to save profile.");
  }
}

async function deleteProfileById(profileId) {
  if (profileId === "dawn") return;
  if (!confirm(`Delete profile "${profileId}" and its saved meal plan?`)) return;
  try {
    const res = await fetch(`${API_BASE}/api/profiles?id=${encodeURIComponent(profileId)}`, {
      method: "DELETE",
      headers: { "X-Admin-Pin": profileStore.adminPin || "" }
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || "Could not delete profile (check Admin PIN).");
      return;
    }
    profileStore.profiles = data.profiles;
    if (profileStore.activeProfileId === profileId) {
      await switchProfile("dawn");
    } else {
      renderModal();
      renderApp();
    }
    showToast("Profile deleted.");
  } catch (_) {
    showToast("Could not reach server to delete profile.");
  }
}

async function saveAdminPinSetting(e) {
  e.preventDefault();
  const form = e.target;
  const currentPin = (form.currentPin ? form.currentPin.value.trim() : "") || profileStore.adminPin || "";
  const newPin = form.newPin.value.trim();
  try {
    const res = await fetch(`${API_BASE}/api/admin/pin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Pin": currentPin
      },
      body: JSON.stringify({ currentPin, newPin })
    });
    const data = await res.json();
    if (!data.ok) {
      showToast(data.error || "Could not update PIN.");
      return;
    }
    profileStore.hasPin = Boolean(data.hasPin);
    profileStore.adminPin = newPin;
    profileStore.isAdminUnlocked = true;
    if (newPin) {
      sessionStorage.setItem("recipe_app_admin_pin", newPin);
    } else {
      sessionStorage.removeItem("recipe_app_admin_pin");
    }
    await loadProfiles();
    showToast(profileStore.hasPin ? "Admin PIN updated! Switcher is now hidden unless unlocked." : "Admin PIN removed.");
    renderModal();
    renderApp();
  } catch (_) {
    showToast("Could not reach server to update PIN.");
  }
}

// ============================================================================
// SMART INGREDIENT PARSER, GF/DF CONVERTER & GROCERY AISLE CLASSIFIER
// ============================================================================
function classifyGroceryAisle(itemText) {
  const t = itemText.toLowerCase();
  if (isBarEnabled() && !/vinegar/.test(t) && /\b(wine|red wine|white wine|ros[eé]|prosecco|champagne|sparkling wine|beer|ipa|lager|ale|cider|vodka|gin|rum|dark rum|white rum|tequila|mezcal|bourbon|whiskey|whisky|scotch|brandy|cognac|liqueur|triple sec|cointreau|kahlua|baileys|amaretto|vermouth|aperol|campari|bitters|grenadine|tonic water|club soda|ginger beer|margarita mix|bloody mary mix|simple syrup)\b/.test(t)) {
    return "🍷 Wine, Beer & Spirits";
  }
  if (/\b(pasta|spaghetti|rotini|penne|noodles?|macaroni|orzo|lasagna|tagliatelle|rice|grits|tortillas?|quinoa|bread|rolls?|stuffing)\b/.test(t) && !/rice vinegar|breadcrumbs/.test(t)) {
    return "Grains & Pasta";
  }
  if (/\b(broth|stock|canned|condensed|beans|black-eyed peas|chickpeas?|ro-tel|diced tomatoes|crushed tomatoes|tomato paste|tomato sauce|olives|green chiles?)\b/.test(t)) {
    return "Canned Goods";
  }
  if (/\b(black pepper|cracked.*pepper|red pepper flakes|garlic powder|onion powder|cumin|paprika|chili powder|oregano|thyme|rosemary|sage|seasoning|cajun|old bay|cinnamon|nutmeg|cayenne|turmeric|bay leaf)\b/.test(t)) {
    return "Spices";
  }
  if (/\b(mustard|ketchup|mayo|mayonnaise|bbq|worcestershire|peperoncini|pickle|vinegar|marinara|buffalo.*sauce|hot sauce|wing sauce|ranch|dressing|vinaigrette)\b/.test(t) && !/rice vinegar/.test(t)) {
    return "Condiments & Sauces";
  }
  if (/\b(salmon|shrimp|cod|tilapia|fish|seafood|scallop|crab|tuna)\b/.test(t)) return "Seafood";
  if (/\b(chicken|beef|steak|pork|sausage|bacon|turkey|meatball|chuck|roast|salami|pepperoni|ham|pancetta)\b/.test(t)) return "Meat & Poultry";
  if (/\b(potato|potatoes|onion|onions|garlic|bell pepper|jalapeno|tomato|tomatoes|lettuce|romaine|arugula|spinach|kale|broccoli|asparagus|carrot|carrots|celery|avocado|lime|lemon|orange|apple|apples|pear|pears|banana|pomegranate|basil|parsley|cilantro|ginger|cucumber|cucumbers|slaw|cabbage|zucchini|mushroom|mushrooms|corn on|eggplant)\b/.test(t) && !/fried onions/.test(t)) {
    return "Produce";
  }
  if (/\b(plant butter|butter|oat milk|almond milk|coconut milk|milk|buttermilk|cream|creamer|yogurt|cottage cheese|ricotta|eggs?|violife|miyoko|kite hill|dairy-free|mozzarella|cheddar|parmesan|feta|cheese)\b/.test(t) && !/peanut butter|almond butter|cream of mushroom|cream of chicken|ice cream/.test(t)) {
    return "Dairy & Plant Alternatives";
  }
  if (/\b(tamari|soy sauce|sesame oil|salsa|coconut aminos|rice vinegar)\b/.test(t)) return "International & Soy";
  if (/\b(pretzel|pretzels|chip|chips|snack)\b/.test(t)) return "Snacks";
  if (/\b(frozen|pizza dough)\b/.test(t)) return "Frozen";
  return "Pantry & Baking";
}

function splitQuantityAndItem(rawStr) {
  let clean = String(rawStr || "").trim().replace(/^[-•*]\s*/, "");
  if (!clean) return { amount: "1", item: "" };

  // Normalize unicode fractions and ranges like "1/2 - 3/4 tsp"
  const unicodeMap = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };
  clean = clean.replace(/[½⅓⅔¼¾⅛⅜⅝⅞]/g, m => " " + unicodeMap[m]).replace(/\s+/g, " ").trim();

  // Handle package-size patterns first: "1 - 24oz jar marinara", "1 (24 oz) jar marinara", "2 (14.5 oz) cans tomatoes"
  const pkgMatch = clean.match(/^(\d+(?:\.\d+)?)\s*(?:[-–]\s*|\(\s*)?(\d+(?:\.\d+)?\s*(?:oz\.?|ounces?|lb\.?|lbs?\.?|ml|g|kg))\s*\)?\s*(jars?|cans?|boxes?|packs?|packets?|pkg\.?|packages?|bags?|bottles?|cartons?|containers?|tubes?)\b\s*(?:of\s+)?(.+)$/i);
  if (pkgMatch && pkgMatch[4]) {
    const cnt = pkgMatch[1].trim();
    const size = pkgMatch[2].replace(/\s+/g, " ").replace(/(\d)(oz|lb)/i, "$1 $2").trim();
    const unit = pkgMatch[3].trim();
    let rest = pkgMatch[4].trim().replace(/^[.,;:-]+\s*/, "");
    if (rest.length >= 2) {
      rest = rest.charAt(0).toUpperCase() + rest.slice(1);
      return { amount: `${cnt} ${unit} (${size})`, item: rest };
    }
  }

  // Match leading number/fraction/range + optional unit (including c., pkg., dashes, pinches, heads, bags, etc.)
  const qtyRegex = /^((?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)(?:\s*(?:-|to|–)\s*(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?))?\s*(?:lbs?\.?|pounds?|oz\.?|ounces?|cups?|c\.|tbsp\.?|tablespoons?|tbs\.?|tsp\.?|teaspoons?|cans?(?:\s*\([^)]+\))?|cloves?|medium|large|small|slices?|bunche?s?|stalks?|jars?(?:\s*\([^)]+\))?|packs?|packets?|pkg\.?|packages?|boxes?(?:\s*\([^)]+\))?|fillets?(?:\s*\([^)]+\))?|ears?|heads?|bags?(?:\s*\([^)]+\))?|pints?|quarts?|gallons?|pinche?s?|dashe?s?|sprigs?|handfuls?|sticks?|tubes?|containers?|cartons?)?)(?=\s|$)\s*(?:of\s+)?(.+)$/i;

  const m = clean.match(qtyRegex);
  if (m && m[2]) {
    let amt = m[1].trim().replace(/\bc\.$/i, "cup").replace(/\.$/, "");
    let rest = m[2].trim().replace(/^[.,;:-]+\s*/, "");
    if (rest.length >= 2) {
      rest = rest.charAt(0).toUpperCase() + rest.slice(1);
      return { amount: amt, item: rest };
    }
  }
  return { amount: "", item: clean.charAt(0).toUpperCase() + clean.slice(1) };
}

function unswapLegacyIngredientText(itemStr, amountStr) {
  let item = String(itemStr || "").trim();
  let amt = String(amountStr || "").trim();

  // Fix legacy ". Ground Beef" or "C. Unsweetened Plain Oat Milk"
  if (/^\.\s+/.test(item)) {
    item = item.replace(/^\.\s+/, "");
  }
  if (/^c\.\s+/i.test(item)) {
    item = item.replace(/^c\.\s+/i, "");
    if (amt && !/cup/i.test(amt)) amt = `${amt} cup`;
  }
  if (/^\/4\s+tsp\s+/i.test(item) && /-\s*3$/.test(amt)) {
    amt = amt.replace(/-\s*3$/, "- 3/4 tsp");
    item = item.replace(/^\/4\s+tsp\s+/i, "");
  }

  // Reverse previously baked-in swap strings back to their natural original ingredient
  item = item
    .replace(/Grated\s+Violife\/Miyoko's Dairy-Free Shreds \(or Nutritional Yeast\)/gi, "Grated Parmesan or Cheddar Cheese")
    .replace(/Violife\/Miyoko's Dairy-Free Shreds \(or Nutritional Yeast\)/gi, "Shredded Cheddar or Mozzarella Cheese")
    .replace(/Dairy-Free Shredded Cheese \(Violife or Miyoko's — Optional\)/gi, "Shredded Cheese")
    .replace(/Dairy-Free Shredded Cheese \(or skip cheese\)/gi, "Shredded Cheese")
    .replace(/Dairy-Free Mozzarella Shreds \(Violife or Miyoko's\)/gi, "Shredded Mozzarella Cheese")
    .replace(/Dairy-Free\s+(Cheddar|Mozzarella|Parmesan)\s+(?:Shreds|Cheese)/gi, "$1 Cheese")
    .replace(/Plant-Based Butter \(Country Crock Plant Butter( sticks)?\)/gi, "Butter")
    .replace(/Plant-based butter \(Country Crock Plant Butter( sticks)?\)/gi, "Butter")
    .replace(/Country Crock Plant Butter \(or Olive Oil\)/gi, "Butter")
    .replace(/Country Crock Plant Butter(?:\s*\([^)]*\))?/gi, "Butter")
    .replace(/\bMelted dairy[- ]free butter or salted butter\b/gi, "Melted salted butter")
    .replace(/\bDairy[- ]free unsalted butter substitute\b/gi, "Unsalted butter")
    .replace(/\bDairy[- ]free butter substitute\b/gi, "Butter")
    .replace(/\bDairy[- ]free (unsalted |salted )?butter\b/gi, "$1Butter")
    .replace(/\bDairy[- ]free (whole |skim )?milk\b/gi, "$1Milk")
    .replace(/\bDairy[- ]free heavy cream\b/gi, "Heavy cream")
    .replace(/\bPlant[- ]based butter\b/gi, "Butter")
    .replace(/\bPlant butter\b/gi, "Butter")
    .replace(/Unsweetened Plain Oat Milk \+ 1 tsp Cornstarch/gi, "Heavy Cream")
    .replace(/Unsweetened Plain Oat Milk \(or Coconut Milk\)/gi, "Milk or Heavy Cream")
    .replace(/Unsweetened Plain Oat Milk/gi, "Milk")
    .replace(/Savory Broth-Velouté Splash \(Broth \+ 1 tbsp Butter\/Oil \+ splash Oat Milk\)/gi, "Sour Cream or Cream Cheese")
    .replace(/Bob's Red Mill 1-to-1 Gluten-Free Flour/gi, "All-Purpose Flour")
    .replace(/Gluten-Free 1-to-1 Flour \(Bob's Red Mill Blue Bag\)/gi, "All-Purpose Flour")
    .replace(/San-J Gluten-Free Tamari/gi, "Soy Sauce")
    .replace(/Tamari \(GF soy sauce\)/gi, "Soy Sauce")
    .replace(/Jovial Gluten-Free Egg Tagliatelle Noodles/gi, "Wide Egg Noodles")
    .replace(/Gluten-Free Egg Noodles \(Jovial GF Tagliatelle or Barilla GF Rotini\)/gi, "Wide Egg Noodles")
    .replace(/Barilla Gluten-Free Pasta/gi, "Pasta")
    .replace(/Gluten-Free Spaghetti \(Barilla GF\)/gi, "Spaghetti")
    .replace(/4C Gluten-Free Breadcrumbs/gi, "Breadcrumbs")
    .replace(/Gluten-Free Italian Seasoned Breadcrumbs \(4C brand\)/gi, "Italian Seasoned Breadcrumbs")
    .replace(/Gluten-Free Breadcrumbs \(or Almond Flour\)/gi, "Breadcrumbs")
    .replace(/Snyder's Gluten-Free Pretzels/gi, "Pretzels")
    .replace(/Gluten-Free Pretzels \(Snyder's of Hanover GF\)/gi, "Pretzels");

  return { item: item.trim(), amount: amt.trim() };
}

function inferPracticalMeasurement(itemName, recipeTitle = "") {
  const t = `${itemName} ${recipeTitle}`.toLowerCase();
  if (/ground beef|ground turkey|ground chicken|ground pork|ground meat|chuck|sirloin|steak|chicken breast|chicken thigh|chicken|pork|salmon|shrimp|sausage/.test(t)) return "1.5 lbs";
  if (/broth|stock/.test(t)) return "4 cups (1 carton)";
  if (/wild rice|jasmine rice|white rice|brown rice|\brice\b|quinoa|grits/.test(t)) return "1 cup dry";
  if (/pasta|spaghetti|noodle|penne|rotini/.test(t)) return "1 box (12 oz)";
  if (/broccoli|green beans|asparagus|spinach|mixed greens|lettuce|salad|cauliflower|vegetables|veggies/.test(t)) return "4 cups (1 bag)";
  if (/bell pepper|apple|pear|cucumber|zucchini|onion|avocado|potato/.test(t)) return "2 medium";
  if (/beans|corn|diced tomatoes|crushed tomatoes|chickpeas/.test(t)) return "1 can (15 oz)";
  if (/cheese|shreds|feta|parmesan|cheddar|mozzarella/.test(t)) return "1 cup";
  if (/milk|cream/.test(t)) return "1 cup";
  if (/cranberries|pomegranate|walnuts|pecans|almonds|nuts/.test(t)) return "1/2 cup";
  if (/dressing|vinaigrette|marinara|sauce|salsa/.test(t)) return "1/2 cup";
  if (/seasoning|spices|salt|pepper|paprika|cumin|oregano|herbs|garlic/.test(t)) return "1 tbsp";
  if (/butter|olive oil|oil|honey|mayo|mayonnaise|mustard|vinegar/.test(t)) return "2 tbsp";
  return "1 cup";
}

function parseAndConvertIngredientLine(rawLine, recipeTitle = "") {
  const split = splitQuantityAndItem(rawLine);
  let baseItem = split.item;
  let baseAmount = split.amount;

  const cleaned = unswapLegacyIngredientText(baseItem, baseAmount);
  baseItem = cleaned.item;
  baseAmount = cleaned.amount;

  if (!baseAmount || baseAmount === "1") {
    // Re-check if quantity was embedded or missing
    const resplit = splitQuantityAndItem(baseItem);
    if (resplit.amount && resplit.amount !== "1") {
      baseAmount = resplit.amount;
      baseItem = resplit.item;
    } else if (!baseAmount || (baseAmount === "1" && !/\b(whole|head|bag|box|can|jar|pack|bunch|clove|slice|pinch|dash|egg|lemon|lime|onion|potato|avocado|apple|pear|cucumber|pepper|roast|chicken)\b/i.test(baseItem))) {
      baseAmount = inferPracticalMeasurement(baseItem, recipeTitle);
    }
  }

  return applyDietarySwapsToIngredient({
    originalItem: baseItem,
    originalAmount: baseAmount,
    item: baseItem,
    amount: baseAmount
  }, recipeTitle);
}

function applyDietarySwapsToIngredient(ingObj, recipeTitle = "") {
  if (!ingObj || ingObj.isGraceSwap) return ingObj;

  let origItem = ingObj.originalItem;
  let origAmount = ingObj.originalAmount;
  const d = getActiveDietary();
  if (!origItem) {
    const recovered = unswapLegacyIngredientText(ingObj.item, ingObj.amount);
    origItem = recovered.item;
    origAmount = recovered.amount;
  } else {
    // Also clean legacy swaps baked into originalItem during earlier imports when Dairy-Free/Gluten-Free are now OFF
    if (!d.dairyFree && /dairy[- ]free|plant[- ]based butter|plant butter|country crock plant|violife|miyoko|unsweetened plain oat milk/i.test(origItem)) {
      const cleaned = unswapLegacyIngredientText(origItem, origAmount);
      origItem = cleaned.item;
      origAmount = cleaned.amount;
    }
    if (!d.glutenFree && /gluten[- ]free|bob's red mill|barilla gf|jovial gf|san-j|snyder's gluten/i.test(origItem)) {
      const cleaned = unswapLegacyIngredientText(origItem, origAmount);
      origItem = cleaned.item;
      origAmount = cleaned.amount;
    }
  }

  // Repair bare "1" amounts on summary/carousel imports so Dawn always sees real measurements
  if (!origAmount || (origAmount === "1" && !/\b(whole|head|bag|box|can|jar|pack|bunch|clove|slice|pinch|dash|egg|lemon|lime|onion|potato|avocado|apple|pear|cucumber|pepper|roast)\b/i.test(origItem))) {
    const resplit = splitQuantityAndItem(origItem);
    if (resplit.amount && resplit.amount !== "1") {
      origAmount = resplit.amount;
      origItem = resplit.item;
    } else {
      origAmount = inferPracticalMeasurement(origItem, recipeTitle);
    }
  }

  let line = origItem;
  let appliedNotes = [];
  let wasSwapped = false;

  const swapRules = [];
  if (d.dairyFree) {
    swapRules.push(
      { regex: /\b(salted |unsalted )?butter\b/gi, replacement: "Country Crock Plant Butter (or Olive Oil)", note: "Dairy-Free swap" },
      { regex: /\bheavy (whipping )?cream\b|\bwhipping cream\b/gi, replacement: "Unsweetened Plain Oat Milk (or Coconut Milk)", note: "Dairy-Free swap" },
      { regex: /\bhalf[- ]and[- ]half\b|\bwhole milk\b|\bmilk\b/gi, replacement: "Unsweetened Plain Oat Milk", note: "Dairy-Free swap" },
      { regex: /\b(shredded |grated |crumbled )?(cheddar|mozzarella|parmesan|monterey jack|feta)( cheese)?\b|\bcheese\b/gi, replacement: "Dairy-Free Shredded Cheese (or skip cheese)", note: "Dairy-Free swap" }
    );
  }
  if (d.noSourCream) {
    swapRules.push(
      { regex: /\bsour cream\b|\bcream cheese\b/gi, replacement: d.dairyFree ? "Splash of Broth + 1 tbsp Plant Butter (No Sour Cream)" : "Splash of Broth + 1 tbsp Butter (No Sour Cream)", note: "No Sour Cream / Cream Cheese" }
    );
  }
  if (d.glutenFree) {
    swapRules.push(
      { regex: /\ball[- ]purpose flour\b|\bplain flour\b|\bflour\b/gi, replacement: "Gluten-Free 1-to-1 Baking Flour (Bob's Red Mill)", note: "Gluten-Free swap" },
      { regex: /\bsoy sauce\b/gi, replacement: "Gluten-Free Tamari (or Coconut Aminos)", note: "Gluten-Free swap" },
      { regex: /\b(wide )?egg noodles\b/gi, replacement: "Gluten-Free Egg Noodles (Jovial or Barilla GF)", note: "Gluten-Free swap" },
      { regex: /\bspaghetti\b|\bpenne\b|\brotini\b|\bpasta\b/gi, replacement: "Gluten-Free Pasta (Barilla GF)", note: "Gluten-Free swap" },
      { regex: /\b(italian seasoned |seasoned )?breadcrumbs\b|\bpanko\b/gi, replacement: "Gluten-Free Breadcrumbs (4C brand)", note: "Gluten-Free swap" },
      { regex: /\bpretzels\b/gi, replacement: "Gluten-Free Pretzels (Snyder's GF)", note: "Gluten-Free swap" }
    );
  }
  if (d.vegetarian) {
    swapRules.push(
      { regex: /\bground beef\b|\bsirloin\b|\bsteak\b|\bbeef\b/gi, replacement: "Plant-Based Crumbles or Lentils/Mushrooms", note: "Vegetarian swap" },
      { regex: /\bchicken breasts?\b|\bchicken tenders?\b|\bchicken\b/gi, replacement: "Extra-Firm Tofu or Chickpeas", note: "Vegetarian swap" },
      { regex: /\bbeef broth\b|\bchicken broth\b|\bchicken stock\b/gi, replacement: "Vegetable Broth", note: "Vegetarian swap" },
      { regex: /\bbacon\b|\bsausage\b|\bpork\b/gi, replacement: "Plant-Based Sausage", note: "Vegetarian swap" }
    );
  }
  if (d.noSeafood) {
    swapRules.push(
      { regex: /\bsalmon\b|\bshrimp\b|\bcod\b|\btilapia\b|\btuna\b|\bfish\b/gi, replacement: d.vegetarian ? "Crispy Tofu" : "Chicken Breast Tenders or Sirloin Bites", note: "No-Seafood swap" }
    );
  }
  if (d.nutFree) {
    swapRules.push(
      { regex: /\bpeanut butter\b|\balmond butter\b/gi, replacement: "Sunflower Seed Butter (SunButter)", note: "Nut-Free swap" },
      { regex: /\balmond milk\b/gi, replacement: "Oat Milk", note: "Nut-Free swap" },
      { regex: /\balmonds?\b|\bwalnuts?\b|\bpecans?\b|\bcashews?\b|\bpeanuts?\b/gi, replacement: "Roasted Pumpkin Seeds (Pepitas)", note: "Nut-Free swap" }
    );
  }
  if (d.lowCarb) {
    swapRules.push(
      { regex: /\bwhite rice\b|\bbrown rice\b|\brice\b/gi, replacement: "Cauliflower Rice", note: "Low-Carb swap" },
      { regex: /\btortillas?\b/gi, replacement: "Low-Carb Tortillas or Lettuce Wraps", note: "Low-Carb swap" },
      { regex: /\bpotato(es)?\b/gi, replacement: "Roasted Cauliflower or Radishes", note: "Low-Carb swap" }
    );
  }
  if (d.customRules) {
    parseCustomDietaryRules(d.customRules).swaps.forEach(sw => {
      const escapedFrom = sw.from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (escapedFrom) {
        swapRules.push({
          regex: new RegExp(`\\b${escapedFrom}\\b`, "gi"),
          replacement: sw.to,
          note: `Custom swap (${sw.from} → ${sw.to})`
        });
      }
    });
  }

  swapRules.forEach(rule => {
    if (rule.regex.test(line)) {
      line = line.replace(rule.regex, rule.replacement);
      wasSwapped = true;
      if (!appliedNotes.includes(rule.note)) appliedNotes.push(rule.note);
    }
  });

  if (d.dislikes) {
    const dislikeTerms = d.dislikes.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
    dislikeTerms.forEach(term => {
      if (line.toLowerCase().includes(term)) {
        appliedNotes.push(`⚠️ Contains "${term}"`);
      }
    });
  }

  const swappedFrom = (wasSwapped && line.toLowerCase() !== origItem.toLowerCase()) ? origItem : null;
  const noteParts = [];
  if (swappedFrom) {
    noteParts.push(`Original recipe: ${origAmount ? origAmount + " " : ""}${origItem}`);
  }
  if (appliedNotes.length) {
    noteParts.push(appliedNotes.join(" • "));
  } else if (ingObj.note && !/Matches Household Preferences|Original recipe:|Dairy-Free|Gluten-Free|No Sour Cream/i.test(ingObj.note)) {
    noteParts.push(ingObj.note);
  }

  const aisle = classifyGroceryAisle(line);
  return {
    ...ingObj,
    originalItem: origItem,
    originalAmount: origAmount,
    swappedFrom,
    item: line,
    amount: origAmount,
    aisle,
    note: noteParts.join(" • ")
  };
}

function upgradeSparseCookingSteps(recipe) {
  if (!recipe || !Array.isArray(recipe.steps)) return recipe.steps || [];
  const rawSteps = recipe.steps.map(s => String(s || "").trim()).filter(Boolean);
  const joined = rawSteps.join(" ");
  const isPlaceholder = rawSteps.length <= 1 && /Follow recipe preparation|Prepare and cook using|Cook using Dawn/i.test(joined);
  const isBriefCarousel = rawSteps.length <= 3 && joined.length < 185;

  if (!isPlaceholder && !isBriefCarousel) return rawSteps;

  const t = String(recipe.title || "").toLowerCase();
  if (/italian meatloaf/.test(t)) {
    return [
      "Preheat oven to 350°F (175°C) and line a rimmed baking sheet or 9x5-inch loaf pan with foil.",
      "Soak the 6 slices of bread in 1 cup milk (or unsweetened plain oat milk) in a large bowl for 5 minutes until soft, then mash with a fork.",
      "Add 2 lbs ground beef, 1 cup grated cheese (or DF shreds), 4 beaten eggs, 1/3 cup minced parsley, 1 tbsp Italian seasoning, 1 tsp salt, and 1/2 tsp black pepper. Mix gently with your hands just until combined and shape into a firm loaf.",
      "Lay the 12 thin slices of pancetta or bacon across the top of the meatloaf to cover it completely.",
      "In a bowl, whisk together 2 cans drained diced tomatoes (or 1.5 cups marinara), 1/4 cup brown sugar, 1 tsp dry mustard, 1 pinch cayenne pepper, and 5 dashes Worcestershire sauce. Spoon half the sauce over the meatloaf.",
      "Bake at 350°F for 45 minutes, spoon the remaining tomato glaze over the top, and bake for 15-20 minutes more until the center reaches 160°F. Rest 10 minutes before slicing."
    ];
  }
  if (/chicken wild rice soup/.test(t)) {
    return [
      "Heat 2 tbsp butter (or olive oil) in a large Dutch oven or soup pot over medium heat. Add diced onion, carrots, celery, and minced garlic; sauté for 6 minutes until softened.",
      "Stir in 1.5 lbs boneless skinless chicken breasts, 1 cup uncooked wild rice blend, 6 cups chicken broth, 1 tsp dried thyme, 1/2 tsp rosemary, salt, and black pepper.",
      "Bring to a boil, then reduce heat to low, cover tightly, and simmer for 35-40 minutes until the wild rice is tender and chicken reaches 165°F.",
      "Remove chicken to a cutting board, shred into bite-size pieces with two forks, and return to the pot.",
      "Stir in 1 cup milk or cream (or unsweetened plain oat milk mixed with 1 tbsp GF flour for thickness) and simmer 5 minutes until creamy and heated through."
    ];
  }
  if (/broccoli cheddar.*soup/.test(t)) {
    return [
      "Melt 3 tbsp butter (or plant butter) in a large soup pot over medium heat. Add 1 diced onion and 2 cloves minced garlic; cook for 5 minutes until translucent.",
      "Whisk in 3 tbsp flour (or GF 1-to-1 flour) and cook 1 minute, then slowly whisk in 4 cups chicken broth and 1.5 cups milk (or unsweetened plain oat milk).",
      "Add 1.5 lbs bite-size cubed or shredded chicken, 4 cups chopped broccoli florets, 1 cup shredded carrots, 1/2 tsp smoked paprika, salt, and black pepper.",
      "Bring to a gentle simmer and cook for 15-18 minutes until the broccoli is fork-tender and the chicken is cooked through.",
      "Reduce heat to low and gradually stir in 2 cups shredded cheddar cheese (or dairy-free cheddar shreds) until melted and velvety."
    ];
  }
  if (/chicken taco soup/.test(t)) {
    return [
      "Heat 1 tbsp olive oil in a large soup pot over medium-high heat. Add 1 diced onion, 1 diced bell pepper, and 2 tbsp taco seasoning; sauté for 5 minutes.",
      "Add 1.5 lbs chicken breasts (or thighs), 4 cups chicken broth, 1 can (15 oz) black beans (rinsed), 1 can (15 oz) sweet corn, and 1 can (14.5 oz) fire-roasted diced tomatoes.",
      "Bring to a boil, reduce heat to medium-low, cover, and simmer for 20-25 minutes until the chicken is tender and shreds easily.",
      "Shred the chicken with two forks right in the pot, stir in the juice of 1 fresh lime and chopped cilantro, and simmer 5 minutes more. Serve with tortilla strips and diced avocado."
    ];
  }
  if (/stuffed pepper soup/.test(t)) {
    return [
      "In a large Dutch oven or soup pot over medium-high heat, brown 1.5 lbs lean ground beef or turkey with 1 diced onion and 3 cloves minced garlic for 7-8 minutes; drain excess fat.",
      "Stir in 2 diced bell peppers (1 red, 1 green), 1 can (15 oz) diced tomatoes, 2 cups marinara or tomato sauce, 4 cups beef or chicken broth, and 1.5 tsp Italian seasoning.",
      "Add 3/4 cup uncooked long-grain white or jasmine rice, bring to a boil, then lower heat, cover, and simmer for 20-22 minutes until the rice and bell peppers are tender.",
      "Season with salt and black pepper to taste and ladle into warm bowls."
    ];
  }
  if (/cheeseburger soup/.test(t)) {
    return [
      "Brown 1.5 lbs lean ground beef or turkey with 1 diced onion, 2 diced carrots, and 2 diced celery stalks in a large pot over medium-high heat for 8 minutes; drain excess fat.",
      "Add 3 peeled and diced potatoes, 4 cups chicken or beef broth, 1 tsp garlic powder, salt, and black pepper. Bring to a boil, cover, and simmer for 15 minutes until potatoes are fork-tender.",
      "Whisk 3 tbsp flour (or GF 1-to-1 flour) into 1.5 cups milk (or unsweetened plain oat milk), pour into the simmering soup, and stir for 4-5 minutes until thickened.",
      "Turn heat to low and stir in 1.5 cups shredded cheddar cheese (or dairy-free cheddar) until smooth and melted."
    ];
  }

  if (isPlaceholder) {
    const ingSummary = (recipe.ingredients || []).slice(0, 6).map(i => `${i.amount ? i.amount + " " : ""}${i.item}`).join(", ");
    return [
      `Prep and measure all ingredients (${ingSummary || "see ingredient list"}). Preheat oven to 375°F or heat a large skillet/pot over medium-high heat.`,
      "Cook the main protein and aromatics (onion, garlic, herbs) for 6-8 minutes until browned and fragrant.",
      "Add the sauces, broth, or remaining ingredients and bake or simmer for 20-25 minutes until tender and cooked through.",
      "Taste and adjust seasoning before serving warm. (Tip: Tap '✨ Expand Detailed Steps' above to generate full step-by-step chef instructions!)"
    ];
  }

  return rawSteps;
}

function cleanBrokenUnicodeStr(str, fallbackPrefix = "") {
  if (!str) return "";
  let s = String(str);
  if (!s.includes("\uFFFD")) return s;
  // Repair corrupted emoji prefixes like " Imported (...)" or "👩🍳 Title"
  s = s.replace(/^\uFFFD+\s*(?=Imported\b)/i, "🌐 ");
  s = s.replace(/👩\uFFFD+🍳/g, "👩‍🍳");
  s = s.replace(/^\uFFFD+\s*/, fallbackPrefix ? `${fallbackPrefix} ` : "");
  s = s.replace(/\uFFFD+/g, "");
  return s.replace(/\s{2,}/g, " ").trim();
}

function reEvaluateAllRecipeSwaps() {
  if (!state || !Array.isArray(state.recipes)) return;
  state.recipes = state.recipes.map(r => {
    const cleanTitle = cleanBrokenUnicodeStr(r.title, "👩‍🍳");
    const cleanLabel = cleanBrokenUnicodeStr(r.energyLabel, "🌐");
    const cleanNote = cleanBrokenUnicodeStr(r.cookbookNote, "");
    const upgradedSteps = upgradeSparseCookingSteps(r).map(s => cleanBrokenUnicodeStr(s));
    const recoveredUrl = r.sourceUrl && /^https?:\/\//i.test(r.sourceUrl)
      ? r.sourceUrl
      : extractFirstUrlFromText(cleanNote || "");
    if (!Array.isArray(r.ingredients)) {
      return { ...r, title: cleanTitle, energyLabel: cleanLabel, cookbookNote: cleanNote, sourceUrl: recoveredUrl || r.sourceUrl || "", steps: upgradedSteps };
    }
    return {
      ...r,
      title: cleanTitle,
      energyLabel: cleanLabel,
      cookbookNote: cleanNote,
      sourceUrl: recoveredUrl || r.sourceUrl || "",
      steps: upgradedSteps,
      ingredients: r.ingredients.map(ing => applyDietarySwapsToIngredient(ing, cleanTitle))
    };
  });
}

function needsAutoStepEnrichment(recipe) {
  if (!recipe) return false;
  if (recipe.customType === "drinks" || /cocktail|mocktail|margarita|sangria|spritz|martini|mojito|mimosa/i.test(recipe.title || "")) return false;
  if (!Array.isArray(recipe.steps)) return true;
  const steps = recipe.steps.map(s => String(s || "").trim()).filter(Boolean);
  if (steps.length < 4) return true;
  if (steps.join(" ").length < 240) return true;
  const hasTimer = steps.some(s => /\b\d+(?:\s*-\s*\d+)?\s*(?:minutes?|mins?|hours?|hrs?)\b/i.test(s));
  return !hasTimer;
}

let batchEnrichStore = {
  running: false,
  cancelRequested: false,
  doneCount: 0,
  totalCount: 0,
  currentTitle: ""
};

function stopBatchEnrich() {
  if (batchEnrichStore.running) {
    batchEnrichStore.cancelRequested = true;
    showToast("⏹️ Stopping after current recipe finishes...");
    renderModal();
  }
}

async function startBatchEnrichAllBriefRecipes(onlySelected = false) {
  if (batchEnrichStore.running) return;
  const pool = onlySelected
    ? state.recipes.filter(r => managerSelectionStore[r.id])
    : state.recipes.filter(r => needsAutoStepEnrichment(r));

  if (pool.length === 0) {
    showToast("✅ All recipes already have detailed chef steps & timers!");
    return;
  }

  const ok = confirm(
    `Run ✨ Get Detailed Chef Steps & Timers on ${pool.length} recipe(s)?\n\nEach recipe saves automatically to the cloud as it finishes (you can click ⏹️ Stop anytime).`
  );
  if (!ok) return;

  batchEnrichStore.running = true;
  batchEnrichStore.cancelRequested = false;
  batchEnrichStore.doneCount = 0;
  batchEnrichStore.totalCount = pool.length;
  batchEnrichStore.currentTitle = "";
  renderModal();

  let upgraded = 0;
  for (let i = 0; i < pool.length; i++) {
    if (batchEnrichStore.cancelRequested) break;
    const target = pool[i];
    batchEnrichStore.currentTitle = target.title;
    batchEnrichStore.doneCount = i;
    renderModal();

    try {
      await enrichRecipeCookingDetails(target.id, true);
      upgraded++;
    } catch (_) {}

    batchEnrichStore.doneCount = i + 1;
    renderModal();
    if (!batchEnrichStore.cancelRequested && i < pool.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 650));
    }
  }

  const wasCancelled = batchEnrichStore.cancelRequested;
  batchEnrichStore.running = false;
  batchEnrichStore.cancelRequested = false;
  batchEnrichStore.currentTitle = "";
  renderApp();
  renderModal();
  showToast(wasCancelled
    ? `⏹️ Stopped — saved detailed steps & timers for ${upgraded} recipe(s)!`
    : `✨ Finished! Upgraded ${upgraded} recipe(s) with detailed chef steps & Cook Mode timers!`);
}

let isEnrichingRecipeId = null;
async function enrichRecipeCookingDetails(recipeId, isAutoOnImport = false) {
  const r = getRecipeById(recipeId);
  if (!r || isEnrichingRecipeId) return;

  isEnrichingRecipeId = recipeId;
  renderModal();
  if (!isAutoOnImport) {
    showToast(`✨ Gemini is writing full cooking temperatures, times & measurements for "${r.title}"...`);
  }

  try {
    const currentIngs = (r.ingredients || [])
      .filter(i => !i.isGraceSwap)
      .map(i => `${i.originalAmount || i.amount || ""} ${i.originalItem || i.item || ""}`.trim());

    const res = await fetch(`${API_BASE}/api/enrich-recipe-details`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: r.title,
        ingredients: currentIngs,
        steps: r.steps || [],
        dietary: getActiveDietary()
      })
    });
    const data = await res.json();
    if (!data || !data.ok || !Array.isArray(data.steps) || data.steps.length === 0) {
      throw new Error(data?.error || "Could not expand cooking steps right now.");
    }

    const updatedIngs = Array.isArray(data.ingredients) && data.ingredients.length >= 3
      ? data.ingredients.map(line => parseAndConvertIngredientLine(line, r.title))
      : r.ingredients;

    if (r.hasFishSwap && !updatedIngs.some(i => i.isGraceSwap)) {
      updatedIngs.splice(1, 0, {
        item: "Grace's Swap Protein (Chicken Tenders)",
        amount: "1/2 lb",
        aisle: "Meat & Poultry",
        note: "Grace's No-Seafood Swap",
        isGraceSwap: true
      });
    }

    const updated = {
      ...r,
      prepTime: data.prepTime || r.prepTime,
      cookTime: data.cookTime || r.cookTime,
      ingredients: updatedIngs,
      steps: data.steps
    };

    const idx = state.recipes.findIndex(item => item.id === recipeId);
    if (idx >= 0) state.recipes[idx] = updated;
    if (!state.editedRecipes) state.editedRecipes = {};
    state.editedRecipes[recipeId] = updated;

    saveState();
    renderApp();
    showToast(`✅ Updated "${r.title}" with ${data.steps.length} detailed cooking steps!`);
  } catch (err) {
    showToast("⚠️ " + err.message);
  } finally {
    isEnrichingRecipeId = null;
    renderModal();
  }
}

function detectSeafoodInIngredients(ingLines) {
  return ingLines.some(l => /salmon|shrimp|cod|tilapia|fish|seafood|scallop/i.test(l));
}

function detectPotatoInIngredients(ingLines) {
  return ingLines.some(l => /potato/i.test(l));
}

// ============================================================================
// ONLINE CHEF SEARCH, INSTAGRAM / SOCIAL IMPORTER & SHARE TARGET ACTIONS
// ============================================================================
let socialImportState = {
  open: false,
  captionText: "",
  sourceUrl: "",
  imagePreviewUrl: "",
  imageBase64: "",
  imageMimeType: "image/jpeg",
  targetDay: "none",
  batchStoreTag: "",
  isParsing: false,
  errorMsg: "",
  infoBanner: "",
  multiRecipes: [],
  multiChef: ""
};

function extractFirstUrlFromText(text) {
  const m = String(text || "").match(/https?:\/\/[^\s"'<>]+/i);
  return m ? m[0].replace(/[),.;!?]+$/, "") : "";
}

function extractAllUrlsFromText(text) {
  const matches = String(text || "").match(/https?:\/\/[^\s"'<>]+/gi) || [];
  const clean = matches.map(u => u.replace(/[),.;!?]+$/, "")).filter(u => /^https?:\/\//i.test(u));
  return [...new Set(clean)];
}

function toggleSocialCaptionBox(forceOpen = null) {
  socialImportState.open = forceOpen === null ? !socialImportState.open : !!forceOpen;
  socialImportState.errorMsg = "";
  renderApp();
}

function handleSocialScreenshotSelected(inputEl) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  processSocialScreenshotFile(file);
}

function resizeImageForGemini(img) {
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  // Preserve readable text width on tall phone screenshots & long grocery receipts (e.g. Google Pixel)
  const isTallPortrait = h > w * 1.4;
  const maxW = isTallPortrait ? 1080 : 1280;
  const maxH = isTallPortrait ? 2400 : 1280;
  const scale = Math.min(maxW / w, maxH / h, 1);
  w = Math.max(1, Math.round(w * scale));
  h = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.80);
}

function processSocialScreenshotFile(file, autoSubmit = false) {
  if (!file) return Promise.resolve(false);
  socialImportState.errorMsg = "";
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = async () => {
        const dataUrl = resizeImageForGemini(img);
        socialImportState.imagePreviewUrl = dataUrl;
        socialImportState.imageBase64 = dataUrl.split(",")[1] || "";
        socialImportState.imageMimeType = "image/jpeg";
        socialImportState.open = true;
        renderApp();
        if (autoSubmit) {
          await handleParseSocialCaptionOrScreenshot();
        }
        resolve(true);
      };
      img.onerror = () => resolve(false);
      img.src = ev.target.result;
    };
    reader.onerror = () => resolve(false);
    reader.readAsDataURL(file);
  });
}

function clearSocialScreenshot() {
  socialImportState.imagePreviewUrl = "";
  socialImportState.imageBase64 = "";
  renderApp();
}

async function handleParseSocialCaptionOrScreenshot(e) {
  if (e) e.preventDefault();
  const txtEl = document.getElementById("social-caption-input") || document.getElementById("import-url-input");
  const dayEl = document.getElementById("social-caption-day") || document.getElementById("import-url-day");
  if (txtEl) socialImportState.captionText = txtEl.value;
  if (dayEl) socialImportState.targetDay = dayEl.value;

  const captionText = socialImportState.captionText.trim();
  const imageBase64 = socialImportState.imageBase64;
  if (!captionText && !imageBase64) {
    showToast("Paste the Instagram/TikTok caption text or attach a screenshot first!");
    return;
  }

  socialImportState.isParsing = true;
  socialImportState.errorMsg = "";
  renderApp();

  try {
    const res = await fetch(`${API_BASE}/api/parse-social-recipe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        captionText,
        imageBase64,
        mimeType: socialImportState.imageMimeType,
        sourceUrl: socialImportState.sourceUrl
      })
    });
    const data = await res.json();
    if (!data || !data.ok || !data.recipe) {
      socialImportState.errorMsg = (data && data.error) || "Could not extract a recipe from that caption/screenshot.";
      return;
    }

    const chosenDay = socialImportState.targetDay || "none";
    socialImportState.captionText = "";
    socialImportState.sourceUrl = "";
    socialImportState.imagePreviewUrl = "";
    socialImportState.imageBase64 = "";
    socialImportState.infoBanner = "";
    socialImportState.open = false;
    const list = (Array.isArray(data.recipes) && data.recipes.length) ? data.recipes : [data.recipe];
    handleImportedRecipesBatch(list, chosenDay);
  } catch (err) {
    socialImportState.errorMsg = "Network error while parsing social recipe. Please try again.";
  } finally {
    socialImportState.isParsing = false;
    renderApp();
  }
}

function handleImportedRecipesBatch(recipesList, targetDay = "none") {
  if (!Array.isArray(recipesList) || recipesList.length === 0) return;

  if (recipesList.length === 1) {
    socialImportState.multiRecipes = [];
    socialImportState.multiChef = "";
    importStructuredRecipeIntoApp(recipesList[0], targetDay, targetDay !== "none");
    return;
  }

  socialImportState.multiRecipes = recipesList;
  socialImportState.multiChef = recipesList[0].chef || "Carousel Post";
  state.onlineSearchResults = recipesList;
  state.activeTab = "search";
  renderApp();
  showToast(`🎉 Found ${recipesList.length} recipes in that post! Save all ${recipesList.length} or pick individual cards below.`);
}

function removeOnlineSearchResultByIndex(idx) {
  if (!Array.isArray(state.onlineSearchResults) || idx < 0 || idx >= state.onlineSearchResults.length) return;
  const removed = state.onlineSearchResults[idx];
  state.onlineSearchResults = state.onlineSearchResults.filter((_, i) => i !== idx);
  if (Array.isArray(socialImportState.multiRecipes) && socialImportState.multiRecipes.length > 0) {
    socialImportState.multiRecipes = [...state.onlineSearchResults];
  }
  renderApp();
  if (removed && removed.title) {
    showToast(`✕ Skipped "${removed.title}" (${state.onlineSearchResults.length} remaining).`);
  }
}

function saveAllMultiImportedRecipes() {
  const list = (Array.isArray(state.onlineSearchResults) && state.onlineSearchResults.length)
    ? state.onlineSearchResults
    : (socialImportState.multiRecipes || []);
  if (!list.length) return;

  const chosenStore = socialImportState.batchStoreTag || "";
  for (let i = list.length - 1; i >= 0; i--) {
    const rawItem = chosenStore ? { ...list[i], storeTag: chosenStore } : list[i];
    const newObj = buildImportedRecipeObject(rawItem);
    state.recipes.unshift(newObj);
  }
  const count = list.length;
  socialImportState.multiRecipes = [];
  socialImportState.multiChef = "";
  socialImportState.batchStoreTag = "";
  state.onlineSearchResults = [];
  state.activeTab = "converter";
  saveState();
  renderApp();
  showToast(`📚 Saved all ${count} recipes${chosenStore ? ` (tagged 🏪 ${chosenStore})` : ""} to your Recipe Box!`);
}

function dismissMultiImportedBanner() {
  socialImportState.multiRecipes = [];
  socialImportState.multiChef = "";
  state.onlineSearchResults = [];
  renderApp();
}

function clearOnlineSearchResults() {
  state.onlineSearchResults = [];
  socialImportState.multiRecipes = [];
  socialImportState.multiChef = "";
  const input = document.getElementById("online-search-input");
  if (input) input.value = "";
  renderApp();
}

async function importFromUrlDirect(rawInput, targetDay = "none") {
  const allUrls = extractAllUrlsFromText(rawInput);
  const extractedUrl = allUrls[0] || String(rawInput || "").trim();
  if (!extractedUrl || !/^https?:\/\//i.test(extractedUrl)) {
    showToast("Please paste a valid link starting with http:// or https://");
    return false;
  }

  // If the user pasted multiple Reel/recipe links at once, pull all of them!
  if (allUrls.length > 1) {
    showToast(`📱 Pulling ${allUrls.length} shared links & extracting recipes with Gemini...`);
    const collected = [];
    for (const u of allUrls) {
      try {
        const res = await fetch(`${API_BASE}/api/fetch-recipe?url=${encodeURIComponent(u)}`);
        const data = await res.json();
        if (data && data.ok) {
          const batch = (Array.isArray(data.recipes) && data.recipes.length) ? data.recipes : (data.recipe ? [data.recipe] : []);
          collected.push(...batch);
        }
      } catch (_) {}
    }
    if (collected.length > 0) {
      handleImportedRecipesBatch(collected, targetDay);
      return true;
    }
  }

  const isSocial = /instagram\.com|instagr\.am|tiktok\.com|facebook\.com|fb\.watch|youtube\.com\/shorts/i.test(extractedUrl);
  showToast(isSocial
    ? "📱 Pulling social post & extracting recipe(s) with Gemini..."
    : "🌐 Connecting to recipe page and extracting ingredients...");

  try {
    const res = await fetch(`${API_BASE}/api/fetch-recipe?url=${encodeURIComponent(extractedUrl)}`);
    const data = await res.json();
    if (!data.ok || !data.recipe) {
      if (data && data.needsCaptionFallback) {
        socialImportState.open = true;
        socialImportState.sourceUrl = extractedUrl;
        socialImportState.targetDay = targetDay;
        socialImportState.infoBanner = data.error || "Instagram hid the caption behind login — paste the copied caption or upload a screenshot right here!";
        state.activeTab = "search";
        renderApp();
        showToast("📱 Instagram hid the caption — paste the text or screenshot in the box below!");
        return false;
      }
      throw new Error((data && data.error) || "Could not pull structured recipe from that URL.");
    }
    const list = (Array.isArray(data.recipes) && data.recipes.length) ? data.recipes : [data.recipe];
    handleImportedRecipesBatch(list, targetDay);
    return true;
  } catch (err) {
    if (isSocial) {
      socialImportState.open = true;
      socialImportState.sourceUrl = extractedUrl;
      socialImportState.targetDay = targetDay;
      socialImportState.infoBanner = "Instagram blocked direct link access — paste the copied caption or screenshot right below and Gemini will pull the recipe!";
      state.activeTab = "search";
      renderApp();
    }
    showToast("⚠️ " + err.message);
    return false;
  }
}

async function handleIncomingAndroidShareTarget() {
  try {
    const params = new URLSearchParams(window.location.search);
    const sharedUrlParam = (params.get("url") || "").trim();
    const sharedTextParam = (params.get("text") || "").trim();
    const sharedTitleParam = (params.get("title") || "").trim();
    const shareIdParam = (params.get("shareId") || "").trim();
    const hasSharedImage = params.get("sharedImage") === "1";
    const isShareFlag = params.get("share") === "1";

    if (!isShareFlag && !shareIdParam && !hasSharedImage && !sharedUrlParam && !sharedTextParam) return;

    // Clean share params out of address bar so refreshing doesn't re-import
    const cleanParams = new URLSearchParams(window.location.search);
    ["share", "shareId", "sharedImage", "url", "text", "title"].forEach(k => cleanParams.delete(k));
    const cleanSearch = cleanParams.toString();
    const cleanUrl = window.location.pathname + (cleanSearch ? `?${cleanSearch}` : "");
    window.history.replaceState({}, "", cleanUrl);

    // Case 0A: Native Android TWA Share Target (parsed directly by server.js!)
    if (shareIdParam) {
      state.activeTab = "search";
      socialImportState.open = true;
      renderApp();
      try {
        const res = await fetch(`${API_BASE}/api/shared-payload?id=${encodeURIComponent(shareIdParam)}`);
        const data = await res.json();
        if (data && data.ok && data.payload) {
          const p = data.payload;
          const combined = [p.title, p.text, p.url].filter(Boolean).join("\n");
          const urlFromShare = p.url || extractFirstUrlFromText(combined);
          const nonUrl = combined.replace(/https?:\/\/[^\s]+/gi, "").trim();

          if (p.imageBase64) {
            socialImportState.captionText = nonUrl;
            socialImportState.sourceUrl = urlFromShare || "Shared Android Photo";
            showToast("📸 Received shared photo — extracting recipe with Gemini...");
            const fetchRes = await fetch(`data:${p.mimeType || "image/jpeg"};base64,${p.imageBase64}`);
            const blob = await fetchRes.blob();
            await processSocialScreenshotFile(blob, true);
            return;
          }
          if (nonUrl.length > 80) {
            socialImportState.captionText = combined;
            socialImportState.sourceUrl = urlFromShare || "Android Share";
            renderApp();
            await handleParseSocialCaptionOrScreenshot();
            return;
          }
          if (urlFromShare) {
            const urlInput = document.getElementById("import-url-input");
            if (urlInput) urlInput.value = urlFromShare;
            await importFromUrlDirect(urlFromShare, "none");
            return;
          }
        }
      } catch (_) {}
    }

    const combinedText = [sharedTitleParam, sharedTextParam, sharedUrlParam].filter(Boolean).join("\n");
    const detectedUrl = sharedUrlParam || extractFirstUrlFromText(combinedText);
    const nonUrlText = combinedText.replace(/https?:\/\/[^\s]+/gi, "").trim();

    state.activeTab = "search";
    renderApp();

    // Case 0: User shared a photo / screenshot from Google Messages, Photos, Gallery, or iOS Share Sheet!
    if (hasSharedImage && "caches" in window) {
      try {
        const shareCache = await caches.open("family-table-shared-media-v1");
        const imgRes = await shareCache.match("/__shared-recipe-image");
        if (imgRes) {
          const blob = await imgRes.blob();
          await shareCache.delete("/__shared-recipe-image");
          await shareCache.delete("/__shared-recipe-meta");
          if (blob && blob.size > 0) {
            socialImportState.open = true;
            if (nonUrlText) socialImportState.captionText = nonUrlText;
            socialImportState.sourceUrl = detectedUrl || "Shared Photo / Recipe Card";
            showToast("📸 Received shared recipe photo — extracting recipe with Gemini...");
            await processSocialScreenshotFile(blob, true);
            return;
          }
        }
      } catch (_) {}
    }

    // Case 1: User shared a full caption text (e.g. copied/shared text with ingredients)
    if (nonUrlText.length > 80) {
      socialImportState.open = true;
      socialImportState.captionText = combinedText;
      socialImportState.sourceUrl = detectedUrl || "Android Share";
      renderApp();
      await handleParseSocialCaptionOrScreenshot();
      return;
    }

    // Case 2: User shared a link from Instagram, Chrome, Pinterest, TikTok, etc.
    if (detectedUrl) {
      const urlInput = document.getElementById("import-url-input");
      if (urlInput) urlInput.value = detectedUrl;
      await importFromUrlDirect(detectedUrl, "none");
    }
  } catch (_) {}
}

async function handleSearchOnlineChefRecipes(e) {
  if (e) e.preventDefault();
  const input = document.getElementById("online-search-input");
  const query = input ? input.value.trim() : "";
  if (!query) {
    showToast("Type a chef or dish name, or paste a recipe/Instagram link!");
    return;
  }

  // If Dawn pastes an Instagram, Pinterest, or recipe URL into the Search box, route straight to URL importer!
  const pastedUrl = extractFirstUrlFromText(query);
  if (pastedUrl) {
    const ok = await importFromUrlDirect(pastedUrl, "none");
    if (ok && input) input.value = "";
    return;
  }

  state.isSearchingOnline = true;
  renderApp();

  try {
    const res = await fetch(`${API_BASE}/api/search-recipes?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    if (data && data.ok && data.results && data.results.length > 0) {
      state.onlineSearchResults = data.results;
      showToast(`Found ${data.results.length} recipes for "${query}"!`);
    } else {
      throw new Error("No direct server matches, checking built-in catalog");
    }
  } catch (_) {
    // Fallback to client-side filtering of OFFLINE_CHEF_CATALOG + existing recipes
    const qLower = query.toLowerCase();
    const matches = OFFLINE_CHEF_CATALOG.filter(r =>
      r.title.toLowerCase().includes(qLower) ||
      r.chef.toLowerCase().includes(qLower) ||
      r.ingredients.some(i => i.toLowerCase().includes(qLower))
    );
    state.onlineSearchResults = matches.length > 0 ? matches : OFFLINE_CHEF_CATALOG;
    showToast(`Showing matches for "${query}"!`);
  } finally {
    state.isSearchingOnline = false;
    renderApp();
  }
}

async function handleAskGeminiForRecipes(customPrompt = null) {
  const input = document.getElementById("online-search-input");
  const promptQuery = customPrompt !== null ? customPrompt : (input ? input.value.trim() : "");

  // If Dawn pasted a direct URL into the box and clicked Ask Gemini, route to URL importer
  const pastedUrl = extractFirstUrlFromText(promptQuery);
  if (pastedUrl) {
    const ok = await importFromUrlDirect(pastedUrl, "none");
    if (ok && input) input.value = "";
    return;
  }

  const profile = getActiveProfile();
  const dietary = getActiveDietary();
  const graceSwap = getGraceSwapConfig();

      const currentWeekTitles = Object.entries(state.weeklyPlan || {})
    .flatMap(([day, val]) => {
      const ids = Array.isArray(val) ? val : (val ? [val] : []);
      return ids
        .filter(rId => rId && rId !== "leftovers")
        .map(rId => {
          const r = getRecipeById(rId);
          return r ? `${day}: ${r.title}` : null;
        });
    })
    .filter(Boolean);

  const favoriteTitles = (state.recipes || [])
    .filter(r => r.isFamilyRegular || r.isPioneerWoman || r.isHowSweetEats)
    .slice(0, 12)
    .map(r => r.title);

  state.isAskingGemini = true;
  renderApp();
  showToast(promptQuery
    ? `✨ Gemini is crafting recipes for "${promptQuery}" based on ${profile.name}'s plan...`
    : `✨ Gemini is analyzing ${profile.name}'s current week & favorites to suggest 3 new dinners...`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(`${API_BASE}/api/gemini-discover-recipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        promptQuery,
        currentWeekTitles,
        favoriteTitles,
        dietary,
        profileName: profile.name,
        members: profile.members || "Dawn, Husband, Grace & Mom",
        graceSwapLabel: graceSwap.label
      })
    });
    clearTimeout(timeoutId);
    const data = await res.json();
    if (!data || !data.ok || !Array.isArray(data.results) || data.results.length === 0) {
      throw new Error(data?.error || "Gemini could not generate recipes right now.");
    }
    state.onlineSearchResults = data.results;
    showToast(`✨ Gemini created ${data.results.length} tailored recipes for ${profile.name}!`);
  } catch (err) {
    clearTimeout(timeoutId);
    const msg = err.name === "AbortError"
      ? "Gemini took too long to respond—please click ✨ Ask Gemini once more!"
      : err.message;
    showToast("⚠️ " + msg);
  } finally {
    state.isAskingGemini = false;
    renderApp();
  }
}

async function handleImportFromUrl(e) {
  if (e) e.preventDefault();
  const urlInput = document.getElementById("import-url-input");
  const daySelect = document.getElementById("import-url-day");
  const rawVal = urlInput ? urlInput.value.trim() : "";
  const targetDay = daySelect ? daySelect.value : "none";

  // Smart auto-detect: screenshot attached OR pasted recipe text/caption -> Gemini parser
  const isSingleUrl = /^https?:\/\/\S+$/i.test(rawVal) || (/^www\.\S+$/i.test(rawVal));
  if (socialImportState.imageBase64 || (rawVal && !isSingleUrl)) {
    socialImportState.captionText = rawVal;
    socialImportState.targetDay = targetDay;
    await handleParseSocialCaptionOrScreenshot(null);
    return;
  }

  if (!rawVal) {
    showToast("Paste a recipe link, copied text/caption, or attach a screenshot first!");
    return;
  }

  const normalizedUrl = /^https?:\/\//i.test(rawVal) ? rawVal : `https://${rawVal}`;
  const ok = await importFromUrlDirect(normalizedUrl, targetDay);
  if (ok) {
    socialImportState.captionText = "";
    socialImportState.infoBanner = "";
    socialImportState.errorMsg = "";
    if (urlInput) urlInput.value = "";
  }
}

function importCatalogResultByIndex(idx, targetDay = "Friday", goToGrocery = false) {
  const item = state.onlineSearchResults[idx];
  if (!item) return;
  importStructuredRecipeIntoApp(item, targetDay, goToGrocery);
}

function detectStoreTagFromText(text) {
  const t = String(text || "");
  if (/\baldi\b|@kmschiller|@alisonhavens_/i.test(t)) return "Aldi";
  if (/trader\s*joe|@landrayounghughes/i.test(t)) return "Trader Joe's";
  if (/\bcostco\b|\bkirkland\b/i.test(t)) return "Costco";
  if (/\bsam'?s\s*club\b/i.test(t)) return "Sam's Club";
  if (/\bpublix\b/i.test(t)) return "Publix";
  if (/\bwalmart\b/i.test(t)) return "Walmart";
  return "";
}

function getRecipeStoreTag(r) {
  if (!r) return "";
  if (r.storeTag) return String(r.storeTag).trim();
  const hay = `${r.title || ""} ${r.energyLabel || ""} ${r.cookbookNote || ""} ${(r.ingredients || []).map(i => i.item || "").join(" ")}`;
  return detectStoreTagFromText(hay);
}

function getRecipeCreatorSource(r) {
  if (!r) return "";
  if (r.isPioneerWoman) return "🤠 Pioneer Woman";
  if (r.isHowSweetEats) return "✨ How Sweet Eats";
  const label = String(r.energyLabel || "");
  const impMatch = label.match(/Imported\s*\((.+)\)$/i);
  if (impMatch && impMatch[1]) {
    let raw = impMatch[1].trim();
    raw = raw.replace(/\s*\((?:Instagram|TikTok)\)\s*$/i, "").trim();
    if (/pioneer\s*woman|ree\s*drummond/i.test(raw)) return "🤠 Pioneer Woman";
    if (/how\s*sweet\s*eats|jessica\s*merchant/i.test(raw)) return "✨ How Sweet Eats";
    return raw;
  }
  const noteMatch = String(r.cookbookNote || "").match(/Pulled from\s+([^\s(]+(?:\s+[^\s(]+){0,3})\s*\(/i);
  if (noteMatch && noteMatch[1]) {
    return noteMatch[1].replace(/\s*\((?:Instagram|TikTok)\)\s*$/i, "").trim();
  }
  return "";
}

function buildImportedRecipeObject(rawRecipe) {
  const profile = getActiveProfile();
  const d = getActiveDietary();
  const graceEnabled = isGraceSwapEnabled(profile) && (d.seafoodSwapBar || profile.id === "dawn");
  const rawIngList = rawRecipe.ingredients || [];
  const hasSeafood = detectSeafoodInIngredients(rawIngList);
  const hasPotato = detectPotatoInIngredients(rawIngList);

  const parsedIngredients = rawIngList.map(line => parseAndConvertIngredientLine(line));

  if (hasSeafood && graceEnabled) {
    parsedIngredients.splice(1, 0, {
      item: "Grace's Swap Protein (Chicken Tenders)",
      amount: "1/2 lb",
      aisle: "Meat & Poultry",
      note: "Grace's Automatic No-Seafood Swap",
      isGraceSwap: true
    });
  }

  if (hasPotato && profile.id === "dawn" && state.familyPrefs?.enablePotatoSplit) {
    parsedIngredients.push({
      item: "Sweet Potatoes (for Dawn & Mom's Potato Split)",
      amount: "2 medium",
      aisle: "Produce",
      note: "Roast/cook alongside regular potatoes for Husband & Grace"
    });
  }

  const isPW = /pioneer|drummond/i.test(rawRecipe.title + " " + rawRecipe.chef);
  const isHSE = /how sweet|jessica merchant/i.test(rawRecipe.title + " " + rawRecipe.chef);
  const cleanChef = String(rawRecipe.chef || "Chef Recipe").replace(/\s*\((?:Instagram|TikTok)\)\s*$/i, "").trim();
  const detectedStore = rawRecipe.storeTag || detectStoreTagFromText(`${rawRecipe.title || ""} ${rawRecipe.chef || ""} ${(rawRecipe.ingredients || []).join(" ")}`);
  const gfDfSuffix = d.glutenFree && d.dairyFree ? " (GF/DF)" : d.glutenFree ? " (GF)" : d.dairyFree ? " (DF)" : "";
  const cleanBaseTitle = String(rawRecipe.title || "Imported Recipe").replace(/\s*\((?:GF\/DF|GF|DF)\)\s*$/i, "").trim();
  const activeBadge = getActiveDietaryBadgeText();
  const noteSuffix = activeBadge ? ` — Tailored for ${profile.name} (${activeBadge}).` : ` — Saved to ${profile.name}.`;

  return {
    id: `imported-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: `${isPW ? "🤠 " : isHSE ? "✨ " : "👩‍🍳 "}${cleanBaseTitle}${gfDfSuffix}`,
    sourceUrl: rawRecipe.sourceUrl && /^https?:\/\//i.test(rawRecipe.sourceUrl) ? rawRecipe.sourceUrl : "",
    storeTag: detectedStore || "",
    category: isPW ? "Pioneer Woman" : isHSE ? "How Sweet Eats" : "Imported Recipe",
    isFamilyRegular: false,
    isPioneerWoman: isPW,
    isHowSweetEats: isHSE,
    cookbookNote: `Pulled from ${cleanChef} (${rawRecipe.sourceUrl || "Custom"})${noteSuffix}`,
    energy: "medium",
    energyLabel: `🌐 Imported (${cleanChef})`,
    prepTime: rawRecipe.prepTime || "15 min",
    cookTime: rawRecipe.cookTime || "25 min",
    servings: 4,
    macros: rawRecipe.macros || null,
    hasPotatoSplit: hasPotato && profile.id === "dawn" && Boolean(state.familyPrefs?.enablePotatoSplit),
    hasFishSwap: hasSeafood && graceEnabled,
    potatoSwapNote: hasPotato ? "Prepare Sweet Potatoes for Dawn & Mom, and regular potatoes for Husband & Grace." : null,
    fishSwapNote: hasSeafood && graceEnabled ? "Cook Grace's swap protein in a separate pan with the same seasoning so it never touches seafood!" : null,
    optionalSideNote: activeBadge ? `Tailored for ${activeBadge} and sorted by aisle for the Grocery List.` : "Sorted by aisle for the Grocery List.",
    momShoppingTip: "All ingredients from this imported recipe have been sorted by grocery aisle on the Grocery List!",
    helperTasks: [
      { assignee: "Shopper", task: "Pick up the aisle-sorted ingredients on the Grocery List tab." },
      { assignee: "Kitchen Helper", task: "Help chop produce and prep side dishes before cooking starts." }
    ],
    ingredients: parsedIngredients,
    steps: rawRecipe.steps && rawRecipe.steps.length
      ? rawRecipe.steps
      : ["Prepare and cook using the ingredients listed above."]
  };
}

function importStructuredRecipeIntoApp(rawRecipe, targetDay = "none", goToGrocery = false) {
  const newRecipe = buildImportedRecipeObject(rawRecipe);
  const scheduled = Boolean(targetDay && targetDay !== "none");
  state.recipes.unshift(newRecipe);
  if (scheduled) {
    addDayRecipe(targetDay, newRecipe.id, false);
  }
  saveState();

  if (goToGrocery) {
    state.activeTab = "grocery";
    renderApp();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(scheduled
      ? `🛒 Imported "${rawRecipe.title}", added to ${targetDay}, and updated Grocery List!`
      : `🛒 Imported "${rawRecipe.title}" to Recipe Box! (Pick a day on your plan or recipe card to include its groceries)`);
  } else {
    renderApp();
    openRecipeModal(newRecipe.id);
    showToast(scheduled
      ? `✨ Imported "${rawRecipe.title}" and added to ${targetDay}!`
      : `📚 Saved "${rawRecipe.title}" to your Recipe Box!`);
  }

  // Automatically expand detailed chef steps & countdown timers at import time if the source steps were brief or lacked timers!
  if (needsAutoStepEnrichment(newRecipe)) {
    enrichRecipeCookingDetails(newRecipe.id, true);
  }
}

function updateFamilyPref(key, value) {
  state.familyPrefs[key] = value;
  saveState();
  renderApp();
  if (state.activeRecipeModal) renderModal();
  showToast(`Updated ${getActiveProfile().name} settings! Grocery list synced.`);
}

function getGraceSwapConfig() {
  const profile = getActiveProfile();
  if (!isGraceSwapEnabled(profile)) {
    return {
      label: "Disabled",
      groceryItem: null,
      groceryAmount: null,
      aisle: null,
      cookInstruction: ""
    };
  }
  const map = buildGraceSwapOptionsMap(profile);
  const key = state?.familyPrefs?.graceSwapKey || "chicken-tenders";
  if (map[key]) return map[key];
  if (window.GRACE_SWAP_OPTIONS && window.GRACE_SWAP_OPTIONS[key]) return window.GRACE_SWAP_OPTIONS[key];
  const firstKey = Object.keys(map)[0];
  return firstKey ? map[firstKey] : window.GRACE_SWAP_OPTIONS["chicken-tenders"];
}

function getSeafoodSeasoningConfig() {
  return window.SEAFOOD_SEASONING_PROFILES[state.familyPrefs.seafoodSeasoningKey] || window.SEAFOOD_SEASONING_PROFILES["recipe-default"];
}

function getRecipeById(id) {
  return state.recipes.find(r => r.id === id) || null;
}

function switchTab(tab) {
  if (tab !== "fridge" && typeof stopFridgeWebcam === "function" && fridgeState.cameraOpen) {
    stopFridgeWebcam(false);
  }
  if (tab !== "planner") {
    pushOverlayHistoryState();
  }
  state.activeTab = tab;
  saveState();
  renderApp();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

let lastAutoPlanSnapshot = null;

function undoLastAutoPlan() {
  if (!lastAutoPlanSnapshot) {
    showToast("Nothing to undo.");
    return;
  }
  state.weeklyPlan = JSON.parse(JSON.stringify(lastAutoPlanSnapshot));
  lastAutoPlanSnapshot = null;
  saveState();
  renderApp();
  showToast("↩️ Restored your previous weekly meal plan!");
}

function autoPlanWeek(mode = "balanced") {
  lastAutoPlanSnapshot = JSON.parse(JSON.stringify(state.weeklyPlan || {}));
  const lowEnergy = state.recipes.filter(r => r.energy === "low");
  const regulars = state.recipes.filter(r => r.isFamilyRegular);
  const pioneer = state.recipes.filter(r => r.isPioneerWoman);
  const hse = state.recipes.filter(r => r.isHowSweetEats);
  const seafood = state.recipes.filter(r => r.hasFishSwap);
  const all = state.recipes;

  const pickRandom = (arr, usedIds) => {
    const available = arr.filter(r => !usedIds.has(r.id));
    const pool = available.length > 0 ? available : (arr.length > 0 ? arr : all);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    usedIds.add(chosen.id);
    return chosen.id;
  };

  const used = new Set();
  const isDawn = getActiveProfile().id === "dawn";
  const dinnerRegulars = regulars.filter(r => !matchesCategoryFilter(r, "dessert"));
  const regularPool = dinnerRegulars.length > 0 ? dinnerRegulars : (regulars.length > 0 ? regulars : all);
  if (mode === "family-regulars") {
    state.weeklyPlan = {
      Sunday: pickRandom(regularPool, used),
      Monday: pickRandom(regularPool, used),
      Tuesday: pickRandom(regularPool, used),
      Wednesday: pickRandom(regularPool, used),
      Thursday: pickRandom(regularPool, used),
      Friday: pickRandom(regularPool, used),
      Saturday: pickRandom(regularPool, used)
    };
    showToast(isDawn
      ? `❤️ Planned week from Dawn's Regulars (${regularPool.length} favorites)!`
      : `❤️ Planned week from your Favorites (${regularPool.length})!`, "↩️ Undo", undoLastAutoPlan);
  } else if (mode === "exam-week") {
    state.weeklyPlan = {
      Monday: pickRandom(lowEnergy, used),
      Tuesday: pickRandom(seafood, used),
      Wednesday: "leftovers",
      Thursday: pickRandom(lowEnergy, used),
      Friday: pickRandom(pioneer, used),
      Saturday: pickRandom(hse, used),
      Sunday: pickRandom(lowEnergy, used)
    };
    showToast("⚡ Planned an Ultra-Low-Energy Busy Week!", "↩️ Undo", undoLastAutoPlan);
  } else {
    state.weeklyPlan = {
      Monday: pickRandom(pioneer, used),
      Tuesday: pickRandom(seafood, used),
      Wednesday: pickRandom(lowEnergy, used),
      Thursday: pickRandom(seafood, used),
      Friday: pickRandom(pioneer, used),
      Saturday: pickRandom(hse, used),
      Sunday: pickRandom(regulars, used)
    };
    showToast("🤠✨ Planned a balanced week!", "↩️ Undo", undoLastAutoPlan);
  }
  state.checkedGroceries = {};
  state.checkedHelpers = {};
  saveState();
  renderApp();
}

function getDayRecipeIds(day, boardId = state.activePlanBoardId) {
  const planMap = getBoardPlanMap(boardId);
  const val = planMap ? planMap[day] : null;
  if (!val || val === "leftovers") return [];
  const rawList = Array.isArray(val) ? val : [val];
  return rawList.filter(id => id && id !== "leftovers" && getRecipeById(id));
}

function getDayRecipes(day, boardId = state.activePlanBoardId) {
  return getDayRecipeIds(day, boardId).map(id => getRecipeById(id)).filter(Boolean);
}

function isDayLeftovers(day, boardId = state.activePlanBoardId) {
  return getDayRecipeIds(day, boardId).length === 0;
}

function getIsoDatesMappedToBoardSlot(boardId, slotKey) {
  const out = [];
  const thisWeek = getEffectiveWeeklyPlanRange();
  const nextWeekStart = parseIsoDateLocal(thisWeek.from);
  nextWeekStart.setDate(nextWeekStart.getDate() + 7);
  const nextWeek = getWeekRangeForIsoDate(toIsoDateStr(nextWeekStart));
  const checkDates = [
    ...enumerateIsoDatesInRange(thisWeek.from, thisWeek.to),
    ...enumerateIsoDatesInRange(nextWeek.from, nextWeek.to)
  ];
  const yr = parseIsoDateLocal(thisWeek.from).getFullYear();
  [`${yr}-12-23`, `${yr}-12-24`, `${yr}-12-25`, `${yr}-12-26`].forEach(d => {
    if (!checkDates.includes(d)) checkDates.push(d);
  });
  checkDates.forEach(iso => {
    const targets = getSyncedBoardTargetsForIsoDate(iso);
    if (targets.some(t => t.boardId === boardId && t.slotKey === slotKey)) {
      out.push(iso);
    }
  });
  return out;
}

function clearCalendarPlanStaleIdsForBoardSlot(boardId, slotKey, removedIds = null) {
  if (!state.calendarPlan) return;
  const isos = getIsoDatesMappedToBoardSlot(boardId, slotKey);
  isos.forEach(iso => {
    const val = state.calendarPlan[iso];
    if (!val) return;
    if (!removedIds) {
      delete state.calendarPlan[iso];
      return;
    }
    const list = Array.isArray(val) ? val : [val];
    const remaining = list.filter(id => !removedIds.includes(id));
    if (remaining.length === 0) delete state.calendarPlan[iso];
    else state.calendarPlan[iso] = remaining.length === 1 ? remaining[0] : remaining;
  });
}

function addDayRecipe(day, recipeId, notify = true) {
  if (!day || day === "none") return;
  ensurePlanBoardsInitialized();
  let targetBoardId = state.activePlanBoardId || "weekly";
  let targetSlot = day;
  if (String(day).includes("::")) {
    const parts = String(day).split("::");
    targetBoardId = parts[0];
    targetSlot = parts.slice(1).join("::");
  }
  if (targetBoardId === "calendar-range" && !/^\d{4}-\d{2}-\d{2}$/.test(targetSlot)) {
    targetBoardId = "weekly";
  }
  const planMap = getBoardPlanMap(targetBoardId);
  if (!recipeId || recipeId === "leftovers") {
    planMap[targetSlot] = "leftovers";
    saveState();
    renderApp();
    return;
  }
  const existing = getDayRecipeIds(targetSlot, targetBoardId);
  if (!existing.includes(recipeId)) {
    existing.push(recipeId);
  }
  planMap[targetSlot] = existing.length === 1 ? existing[0] : existing;
  saveState();
  renderApp();
  if (state.activeRecipeModal) renderModal();
  if (notify) {
    const r = getRecipeById(recipeId);
    const total = existing.length;
    const boardObj = targetBoardId === "weekly" ? { name: "This Week" } : (state.planBoards[targetBoardId] || { name: "Plan" });
    const boardSuffix = targetBoardId !== state.activePlanBoardId ? ` (${boardObj.name})` : "";
    showToast(total > 1
      ? `➕ Added "${r ? r.title : 'Recipe'}" to ${targetSlot}${boardSuffix} (${total} dishes planned!)`
      : `📅 Put "${r ? r.title : 'Recipe'}" on ${targetSlot}${boardSuffix} & updated Grocery List!`);
  }
}

function removeDayRecipe(day, recipeId = null, boardId = state.activePlanBoardId) {
  if (boardId === "calendar-range" && !/^\d{4}-\d{2}-\d{2}$/.test(day)) boardId = "weekly";
  const planMap = getBoardPlanMap(boardId);
  if (!recipeId) {
    planMap[day] = "leftovers";
    clearCalendarPlanStaleIdsForBoardSlot(boardId, day, null);
  } else {
    const remaining = getDayRecipeIds(day, boardId).filter(id => id !== recipeId);
    planMap[day] = remaining.length === 0 ? "leftovers" : (remaining.length === 1 ? remaining[0] : remaining);
    clearCalendarPlanStaleIdsForBoardSlot(boardId, day, [recipeId]);
  }
  saveState();
  renderApp();
  if (state.activeRecipeModal) renderModal();
}

function replaceDayRecipeAtIndex(day, idx, newRecipeId, boardId = state.activePlanBoardId) {
  if (boardId === "calendar-range" && !/^\d{4}-\d{2}-\d{2}$/.test(day)) boardId = "weekly";
  const planMap = getBoardPlanMap(boardId);
  const prevIds = getDayRecipeIds(day, boardId);
  const replacedId = (idx >= 0 && idx < prevIds.length) ? prevIds[idx] : null;
  if (!newRecipeId || newRecipeId === "leftovers") {
    const current = [...prevIds];
    current.splice(idx, 1);
    planMap[day] = current.length === 0 ? "leftovers" : (current.length === 1 ? current[0] : current);
    if (replacedId) clearCalendarPlanStaleIdsForBoardSlot(boardId, day, [replacedId]);
  } else {
    const current = [...prevIds];
    if (idx >= 0 && idx < current.length) {
      current[idx] = newRecipeId;
    } else if (!current.includes(newRecipeId)) {
      current.push(newRecipeId);
    }
    const deduped = [...new Set(current)];
    planMap[day] = deduped.length === 1 ? deduped[0] : deduped;
    if (replacedId && replacedId !== newRecipeId) {
      clearCalendarPlanStaleIdsForBoardSlot(boardId, day, [replacedId]);
    }
  }
  saveState();
  renderApp();
}

function swapSingleDay(day, idx = 0) {
  const currentIds = getDayRecipeIds(day);
  const otherRecipes = state.recipes.filter(r => !currentIds.includes(r.id));
  const next = otherRecipes[Math.floor(Math.random() * otherRecipes.length)];
  if (next) {
    replaceDayRecipeAtIndex(day, idx, next.id);
    showToast(`Swapped ${day} to ${next.title}`);
  }
}

function setDayRecipe(day, recipeId) {
  const planMap = getBoardPlanMap();
  if (!recipeId || recipeId === "leftovers") {
    planMap[day] = "leftovers";
  } else {
    planMap[day] = recipeId;
  }
  saveState();
  renderApp();
}

function openRecipeModal(recipeId) {
  state.activeRecipeModal = recipeId;
  pushOverlayHistoryState();
  renderModal();
}

function closeRecipeModal() {
  state.activeRecipeModal = null;
  renderModal();
}

let managerSelectionStore = {};

function toggleManagerSelect(recipeId) {
  managerSelectionStore[recipeId] = !managerSelectionStore[recipeId];
  renderModal();
}

function toggleManagerSelectAll() {
  const allSelected = state.recipes.length > 0 && state.recipes.every(r => managerSelectionStore[r.id]);
  if (allSelected) {
    managerSelectionStore = {};
  } else {
    state.recipes.forEach(r => { managerSelectionStore[r.id] = true; });
  }
  renderModal();
}

function bulkSetManagerRegular(makeRegular) {
  const selectedIds = new Set(Object.keys(managerSelectionStore).filter(id => managerSelectionStore[id]));
  if (selectedIds.size === 0) return;
  if (!state.editedRecipes) state.editedRecipes = {};
  state.recipes = state.recipes.map(r => {
    if (!selectedIds.has(r.id)) return r;
    const updated = { ...r, isFamilyRegular: Boolean(makeRegular) };
    state.editedRecipes[r.id] = updated;
    return updated;
  });
  managerSelectionStore = {};
  saveState();
  renderApp();
  renderModal();
  showToast(makeRegular
    ? `❤️ Added ${selectedIds.size} recipe(s) to Regulars & Custom!`
    : `🤍 Removed ${selectedIds.size} recipe(s) from Regulars & Custom.`);
}

function bulkSetManagerHoliday(makeHoliday) {
  const selectedIds = new Set(Object.keys(managerSelectionStore).filter(id => managerSelectionStore[id]));
  if (selectedIds.size === 0) return;
  if (!state.editedRecipes) state.editedRecipes = {};
  state.recipes = state.recipes.map(r => {
    if (!selectedIds.has(r.id)) return r;
    const updated = { ...r, isHoliday: Boolean(makeHoliday) };
    state.editedRecipes[r.id] = updated;
    return updated;
  });
  managerSelectionStore = {};
  saveState();
  renderApp();
  renderModal();
  showToast(makeHoliday
    ? `🎄 Tagged ${selectedIds.size} recipe(s) for Holiday & Christmas Shortlist!`
    : `Removed Holiday tag from ${selectedIds.size} recipe(s).`);
}

function bulkRemoveManagerSelected() {
  const selectedIds = Object.keys(managerSelectionStore).filter(id => managerSelectionStore[id]);
  if (selectedIds.length === 0) return;
  if (!confirm(`Remove ${selectedIds.length} selected recipe(s) from your Recipe Box?\n\n(You can restore any individual recipe later under Recently Removed.)`)) return;
  if (!Array.isArray(state.removedRecipesTrash)) state.removedRecipesTrash = [];
  selectedIds.forEach(id => {
    const found = getRecipeById(id);
    if (found && !state.removedRecipesTrash.some(x => x.id === id)) {
      state.removedRecipesTrash.unshift(found);
    }
    state.recipes = state.recipes.filter(item => item.id !== id);
    if (!state.deletedRecipeIds.includes(id)) state.deletedRecipeIds.push(id);
    Object.keys(state.weeklyPlan).forEach(day => {
      const ids = getDayRecipeIds(day);
      if (ids.includes(id)) {
        const remaining = ids.filter(x => x !== id);
        state.weeklyPlan[day] = remaining.length === 0 ? "leftovers" : (remaining.length === 1 ? remaining[0] : remaining);
      }
    });
  });
  managerSelectionStore = {};
  saveState();
  renderApp();
  renderModal();
  showToast(`🗑️ Removed ${selectedIds.length} recipe(s).`, "↩️ View Removed", () => {
    state.showDropdownManager = true;
    state.showRemovedPicker = true;
    renderModal();
  });
}

function openDropdownManager(openRemoved = false) {
  managerSelectionStore = {};
  state.showDropdownManager = true;
  state.showRemovedPicker = Boolean(openRemoved);
  state.activeRecipeModal = null;
  state.editingRecipeId = null;
  pushOverlayHistoryState();
  renderModal();
}

function closeDropdownManager() {
  state.showDropdownManager = false;
  renderModal();
}

function openEditRecipeModal(recipeId) {
  state.editingRecipeId = recipeId;
  state.activeRecipeModal = null;
  state.showDropdownManager = false;
  pushOverlayHistoryState();
  renderModal();
}

function closeEditRecipeModal() {
  state.editingRecipeId = null;
  renderModal();
}

function toggleFamilyRegular(recipeId) {
  const r = getRecipeById(recipeId);
  if (!r) return;
  const nextVal = !r.isFamilyRegular;
  const updatedRecipe = { ...r, isFamilyRegular: nextVal };
  state.recipes = state.recipes.map(item => item.id === r.id ? updatedRecipe : item);
  if (!state.editedRecipes) state.editedRecipes = {};
  state.editedRecipes[r.id] = updatedRecipe;
  saveState();
  renderApp();
  if (state.showDropdownManager || state.activeRecipeModal || state.editingRecipeId) renderModal();
  const isDawn = getActiveProfile().id === "dawn";
  showToast(nextVal
    ? `❤️ Added "${r.title}" to ${isDawn ? "Dawn's Regular" : "Family Regular"}!`
    : `🤍 Removed "${r.title}" from ${isDawn ? "Dawn's Regular" : "Family Regular"} (stays in All Recipes).`);
}

function toggleHolidayTag(recipeId) {
  const r = getRecipeById(recipeId);
  if (!r) return;
  const nextVal = !r.isHoliday;
  const updatedRecipe = { ...r, isHoliday: nextVal };
  state.recipes = state.recipes.map(item => item.id === r.id ? updatedRecipe : item);
  if (!state.editedRecipes) state.editedRecipes = {};
  state.editedRecipes[r.id] = updatedRecipe;
  saveState();
  renderApp();
  if (state.showDropdownManager || state.activeRecipeModal || state.editingRecipeId) renderModal();
  showToast(nextVal
    ? `🎄 Tagged "${r.title}" as Holiday! Ready in your Christmas Shortlist & Holiday Filter.`
    : `Removed 🎄 Holiday tag from "${r.title}".`);
}

function getCustomCollections() {
  return Array.isArray(state.customCollections) ? state.customCollections : [];
}

function createCustomCollection() {
  const raw = prompt(
    "Name your new Favorite List (e.g., 🥃 Jon's Drinks, 🔥 Grill Favorites, 👧 Grace's Picks):",
    ""
  );
  if (!raw || !raw.trim()) return;
  const name = raw.trim();
  const list = getCustomCollections();
  const existing = list.find(c => String(c.name || "").trim().toLowerCase() === name.toLowerCase());
  if (existing) {
    state.recipeFilter = `col:${existing.id}`;
    state.sourceFilter = "all";
    state.categoryFilter = "all";
    renderApp();
    showToast(`🏷️ "${existing.name}" already exists — switched to it!`);
    return;
  }
  const newCol = { id: "col-" + Date.now().toString(36), name };
  state.customCollections = [...list, newCol];
  saveState();
  renderApp();
  showToast(`✨ Created "${name}" list! Tap "+ ${name}" on any recipe card to add it.`);
}

function deleteCustomCollection(colId) {
  const list = getCustomCollections();
  const col = list.find(c => c.id === colId);
  if (!col) return;
  if (!confirm(`Delete the "${col.name}" list?\n\n(Your recipes will NOT be deleted—only the list tag is removed.)`)) return;
  state.customCollections = list.filter(c => c.id !== colId);
  state.recipes = state.recipes.map(r => {
    if (!Array.isArray(r.collections) || !r.collections.includes(colId)) return r;
    const updated = { ...r, collections: r.collections.filter(id => id !== colId) };
    if (!state.editedRecipes) state.editedRecipes = {};
    state.editedRecipes[r.id] = updated;
    return updated;
  });
  if (state.recipeFilter === `col:${colId}`) state.recipeFilter = "all";
  saveState();
  renderApp();
  showToast(`Deleted "${col.name}" list (all recipes kept).`);
}

function toggleRecipeCollection(recipeId, colId) {
  const r = getRecipeById(recipeId);
  const col = getCustomCollections().find(c => c.id === colId);
  if (!r || !col) return;
  const cur = Array.isArray(r.collections) ? r.collections : [];
  const hasIt = cur.includes(colId);
  const nextCols = hasIt ? cur.filter(id => id !== colId) : [...cur, colId];
  const updatedRecipe = { ...r, collections: nextCols };
  state.recipes = state.recipes.map(item => item.id === r.id ? updatedRecipe : item);
  if (!state.editedRecipes) state.editedRecipes = {};
  state.editedRecipes[r.id] = updatedRecipe;
  saveState();
  renderApp();
  if (state.showDropdownManager || state.activeRecipeModal || state.editingRecipeId) renderModal();
  showToast(hasIt
    ? `Removed "${r.title}" from ${col.name}.`
    : `🏷️ Added "${r.title}" to ${col.name}!`);
}

let isRepullingRecipeId = null;

async function repullRecipeInEditModal(recipeId) {
  const r = getRecipeById(recipeId);
  if (!r) return;
  const urlEl = document.getElementById("edit-recipe-url");
  const targetUrl = (urlEl ? urlEl.value.trim() : "") || r.sourceUrl || extractFirstUrlFromText(r.cookbookNote || "");
  if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
    showToast("Paste a recipe or Instagram URL in the link field above first!");
    if (urlEl) urlEl.focus();
    return;
  }

  const btn = document.getElementById("edit-repull-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "⏳ Re-Pulling...";
  }
  isRepullingRecipeId = recipeId;
  showToast("🔄 Re-pulling fresh ingredients & steps from link...");

  try {
    const cleanTitleForMatch = String(r.title || "").replace(/\(GF\/DF\)|\(100% GF\/DF\)|[^\w\s]/gi, " ").replace(/\s+/g, " ").trim();
    const res = await fetch(`${API_BASE}/api/fetch-recipe?url=${encodeURIComponent(targetUrl)}&targetTitle=${encodeURIComponent(cleanTitleForMatch)}`);
    const data = await res.json();
    if (!data || !data.ok || (!data.recipe && (!data.recipes || !data.recipes.length))) {
      throw new Error((data && data.error) || "Could not re-pull recipe from that link.");
    }

    const candidates = (Array.isArray(data.recipes) && data.recipes.length) ? data.recipes : [data.recipe];
    const stopWords = new Set(["the", "and", "with", "for", "bake", "bowl", "soup", "salad", "pasta", "recipe", "easy", "best", "homemade"]);
    const curWords = cleanTitleForMatch.toLowerCase().split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w));
    let chosen = candidates[0];
    let bestScore = -1;
    candidates.forEach(c => {
      const cTitle = String(c.title || "").toLowerCase();
      const score = curWords.reduce((acc, w) => acc + (cTitle.includes(w) ? 1 : 0), 0);
      if (score > bestScore) {
        bestScore = score;
        chosen = c;
      }
    });

    if (candidates.length > 1 && curWords.length > 0 && bestScore === 0) {
      throw new Error(`Instagram only exposed "${chosen.title}" from that carousel instead of "${cleanTitleForMatch}". Screenshot Slide #11 and paste/upload it in Online Search → Paste Caption / Screenshot, or edit the line directly above!`);
    }

    const ingsEl = document.getElementById("edit-recipe-ings");
    const stepsEl = document.getElementById("edit-recipe-steps");
    const prepEl = document.getElementById("edit-recipe-prep");
    const cookEl = document.getElementById("edit-recipe-cook");

    if (ingsEl && Array.isArray(chosen.ingredients) && chosen.ingredients.length) {
      ingsEl.value = chosen.ingredients.join("\n");
    }
    if (stepsEl && Array.isArray(chosen.steps) && chosen.steps.length) {
      stepsEl.value = chosen.steps.join("\n");
    }
    if (prepEl && chosen.prepTime) prepEl.value = chosen.prepTime;
    if (cookEl && chosen.cookTime) cookEl.value = chosen.cookTime;

    showToast("✅ Re-pulled fresh details into the form! Review above & click 💾 Save Changes.");
  } catch (err) {
    showToast("⚠️ " + (err.message || "Could not re-pull recipe."));
  } finally {
    isRepullingRecipeId = null;
    if (btn) {
      btn.disabled = false;
      btn.textContent = "🔄 Re-Pull Link";
    }
  }
}

function saveEditedRecipe(e) {
  if (e) e.preventDefault();
  const r = getRecipeById(state.editingRecipeId);
  if (!r) return;

  const titleVal = document.getElementById("edit-recipe-title").value.trim();
  const labelVal = document.getElementById("edit-recipe-label").value.trim();
  const prepVal = document.getElementById("edit-recipe-prep").value.trim();
  const cookVal = document.getElementById("edit-recipe-cook").value.trim();
  const tipVal = document.getElementById("edit-recipe-tip").value.trim();
  const urlEl = document.getElementById("edit-recipe-url");
  const urlVal = urlEl ? urlEl.value.trim() : (r.sourceUrl || "");
  const storeTagEl = document.getElementById("edit-recipe-store-tag");
  const storeTagVal = storeTagEl ? storeTagEl.value.trim() : (r.storeTag || "");
  const customTypeEl = document.getElementById("edit-recipe-custom-type");
  const customTypeVal = customTypeEl ? customTypeEl.value.trim() : (r.customType || "");
  const isRegularEl = document.getElementById("edit-recipe-regular");
  const isRegular = isRegularEl ? isRegularEl.checked : Boolean(r.isFamilyRegular);
  const isHolidayEl = document.getElementById("edit-recipe-holiday");
  const isHoliday = isHolidayEl ? isHolidayEl.checked : Boolean(r.isHoliday);
  const hasPotato = document.getElementById("edit-recipe-potato").checked;
  const hasFish = document.getElementById("edit-recipe-fish").checked;
  const rawIngs = document.getElementById("edit-recipe-ings").value.trim();
  const rawSteps = document.getElementById("edit-recipe-steps").value.trim();

  const updatedIngs = rawIngs.split("\n").map(l => l.trim()).filter(Boolean).map(line => {
    // Keep Grace's swap marker if present
    if (/grace.*swap/i.test(line)) {
      return {
        item: "Grace's Swap Protein (Chicken Tenders)",
        amount: "1/2 lb",
        aisle: "Meat & Poultry",
        note: "Grace's No-Seafood Swap",
        isGraceSwap: true
      };
    }
    return parseAndConvertIngredientLine(line);
  });

  if (hasFish && !updatedIngs.some(i => i.isGraceSwap)) {
    updatedIngs.splice(1, 0, {
      item: "Grace's Swap Protein (Chicken Tenders)",
      amount: "1/2 lb",
      aisle: "Meat & Poultry",
      note: "Grace's No-Seafood Swap",
      isGraceSwap: true
    });
  }

  const updatedSteps = rawSteps.split("\n").map(s => s.trim()).filter(Boolean);

  const updatedRecipe = {
    ...r,
    title: titleVal || r.title,
    energyLabel: labelVal || r.energyLabel,
    prepTime: prepVal || r.prepTime,
    cookTime: cookVal || r.cookTime,
    sourceUrl: urlVal,
    storeTag: storeTagVal,
    customType: customTypeVal,
    momShoppingTip: tipVal || r.momShoppingTip,
    isFamilyRegular: isRegular,
    isHoliday: isHoliday,
    hasPotatoSplit: hasPotato,
    hasFishSwap: hasFish,
    potatoSwapNote: hasPotato ? (r.potatoSwapNote || "Prepare Sweet Potatoes for Dawn & Mom, and regular potatoes for Husband & Grace.") : null,
    fishSwapNote: hasFish ? (r.fishSwapNote || "Cook Grace's swap protein in a separate pan with the same seasoning.") : null,
    ingredients: updatedIngs.length ? updatedIngs : r.ingredients,
    steps: updatedSteps.length ? updatedSteps : r.steps
  };

  state.recipes = state.recipes.map(item => item.id === r.id ? updatedRecipe : item);
  state.editedRecipes[r.id] = updatedRecipe;
  state.editingRecipeId = null;
  saveState();
  renderApp();
  renderModal();
  showToast(`✏️ Saved changes to "${updatedRecipe.title}"!`);
}

let lastRemovedRecipeBackup = null;

function getRemovedRecipesList() {
  const activeIds = new Set((state.recipes || []).map(r => r.id));
  const map = new Map();
  if (Array.isArray(state.removedRecipesTrash)) {
    state.removedRecipesTrash.forEach(r => {
      if (r && r.id && !activeIds.has(r.id)) map.set(r.id, r);
    });
  }
  const baseList = getBaseRecipesForProfile(getActiveProfile().id);
  const deletedSet = new Set(state.deletedRecipeIds || []);
  baseList.forEach(r => {
    if (deletedSet.has(r.id) && !activeIds.has(r.id) && !map.has(r.id)) {
      map.set(r.id, state.editedRecipes && state.editedRecipes[r.id] ? { ...r, ...state.editedRecipes[r.id] } : r);
    }
  });
  return Array.from(map.values());
}

function deleteRecipeFromDropdown(recipeId, keepManagerOpen = false) {
  const r = getRecipeById(recipeId);
  if (!r) return;

  if (!confirm(`Remove "${r.title}" from your Recipe Box?\n\n(You can click ↩️ Undo right after, or restore individual recipes anytime.)`)) {
    return;
  }

  lastRemovedRecipeBackup = { recipe: { ...r } };
  if (!Array.isArray(state.removedRecipesTrash)) state.removedRecipesTrash = [];
  state.removedRecipesTrash = [
    { ...r },
    ...state.removedRecipesTrash.filter(item => item && item.id !== recipeId)
  ];

  state.recipes = state.recipes.filter(item => item.id !== recipeId);
  if (!state.deletedRecipeIds.includes(recipeId)) {
    state.deletedRecipeIds.push(recipeId);
  }

  // If this deleted recipe was on any day of the week, remove it from that day
  Object.keys(state.weeklyPlan).forEach(day => {
    const ids = getDayRecipeIds(day);
    if (ids.includes(recipeId)) {
      const remaining = ids.filter(id => id !== recipeId);
      state.weeklyPlan[day] = remaining.length === 0 ? "leftovers" : (remaining.length === 1 ? remaining[0] : remaining);
    }
  });

  if (state.activeRecipeModal === recipeId) {
    state.activeRecipeModal = null;
  }
  if (state.editingRecipeId === recipeId) {
    state.editingRecipeId = null;
  }

  saveState();
  renderApp();
  if (keepManagerOpen) {
    state.showDropdownManager = true;
  }
  renderModal();
  showToast(`🗑️ Removed "${r.title}"`, "↩️ Undo", () => {
    restoreSingleRemovedRecipe(recipeId);
  });
}

function restoreSingleRemovedRecipe(recipeId) {
  const removedList = getRemovedRecipesList();
  const target = removedList.find(r => r.id === recipeId) || (lastRemovedRecipeBackup && lastRemovedRecipeBackup.recipe.id === recipeId ? lastRemovedRecipeBackup.recipe : null);
  if (!target) return;

  state.deletedRecipeIds = (state.deletedRecipeIds || []).filter(id => id !== recipeId);
  if (Array.isArray(state.removedRecipesTrash)) {
    state.removedRecipesTrash = state.removedRecipesTrash.filter(r => r && r.id !== recipeId);
  }
  if (!state.recipes.some(r => r.id === recipeId)) {
    state.recipes.unshift(target);
  }
  saveState();
  renderApp();
  renderModal();
  showToast(`↺ Restored "${target.title}" to your Recipe Box!`);
}

function permanentlyForgetRemovedRecipe(recipeId) {
  if (Array.isArray(state.removedRecipesTrash)) {
    state.removedRecipesTrash = state.removedRecipesTrash.filter(r => r && r.id !== recipeId);
  }
  saveState();
  renderApp();
  renderModal();
}

function restoreDefaultRecipes() {
  const removedList = getRemovedRecipesList();
  if (removedList.length === 0) return;
  if (!confirm(`Restore all ${removedList.length} removed recipe(s) back into your Recipe Box?`)) return;
  state.deletedRecipeIds = [];
  state.removedRecipesTrash = [];
  const existingIds = new Set(state.recipes.map(r => r.id));
  removedList.forEach(r => {
    if (!existingIds.has(r.id)) {
      state.recipes.push(r);
    }
  });
  saveState();
  renderApp();
  renderModal();
  showToast(`↺ Restored all ${removedList.length} recipes to your Recipe Box!`);
}

function toggleGroceryCheck(key) {
  const checkedMap = getActiveCheckedGroceriesMap();
  checkedMap[key] = !checkedMap[key];
  saveState();
  renderApp();
}

function clearCheckedGroceries() {
  const b = getActivePlanBoard();
  if (!state.activePlanBoardId || state.activePlanBoardId === "weekly") {
    state.checkedGroceries = {};
  } else if (state.planBoards && state.planBoards[state.activePlanBoardId]) {
    state.planBoards[state.activePlanBoardId].checkedGroceries = {};
  }
  saveState();
  renderApp();
  showToast(`Cleared grocery checkmarks for ${b.name}`);
}

function addCustomGroceryItem(e) {
  e.preventDefault();
  const itemInput = document.getElementById("custom-grocery-item");
  const amountInput = document.getElementById("custom-grocery-amount");
  const aisleInput = document.getElementById("custom-grocery-aisle");
  if (!itemInput || !itemInput.value.trim()) return;

  state.customGroceries.push({
    id: "custom-" + Date.now(),
    item: itemInput.value.trim(),
    amount: amountInput.value.trim() || "1",
    aisle: aisleInput.value || "Pantry & Baking",
    note: "Added to Grocery List"
  });
  itemInput.value = "";
  amountInput.value = "";
  saveState();
  renderApp();
  showToast("Added item to Grocery List!");
}

function removeCustomGrocery(id) {
  state.customGroceries = state.customGroceries.filter(i => i.id !== id);
  saveState();
  renderApp();
}

function toggleHelperCheck(key) {
  const helpersMap = getActiveCheckedHelpersMap();
  helpersMap[key] = !helpersMap[key];
  saveState();
  renderApp();
}

// Dawn's Custom Recipe Creator -> Auto-Convert & Send to Shopping List
function convertCookbookRecipe(e, goStraightToGrocery = false) {
  if (e) e.preventDefault();
  const titleEl = document.getElementById("conv-title");
  const authorEl = document.getElementById("conv-author");
  const dayEl = document.getElementById("conv-day");
  const ingEl = document.getElementById("conv-ingredients");
  const stepsEl = document.getElementById("conv-steps");
  const hasPotatoEl = document.getElementById("conv-potato");
  const hasFishEl = document.getElementById("conv-fish");

  const author = authorEl ? authorEl.value : "dawn";
  const targetDay = dayEl ? dayEl.value : "Friday";
  const isPW = author === "pioneer";
  const isHSE = author === "hse";
  const isCocktail = author === "cocktail";
  const isDessert = author === "dessert";
  const prefix = isPW ? "🤠 " : isHSE ? "✨ " : isCocktail ? "🍸 " : isDessert ? "🍰 " : "👩‍🍳 ";
  const rawTitle = titleEl.value.trim() || "Dawn's Custom Family Recipe";
  const rawIngs = ingEl.value.trim();
  const rawSteps = stepsEl.value.trim();

  if (!rawIngs) {
    showToast("Please enter or paste the recipe ingredients first!");
    return;
  }

  const ingLines = rawIngs.split("\n").map(l => l.trim()).filter(Boolean);
  const convertedIngredients = ingLines.map(line => parseAndConvertIngredientLine(line));

  if (hasPotatoEl && hasPotatoEl.checked) {
    convertedIngredients.push({
      item: "Sweet Potatoes (for Dawn & Mom)",
      amount: "2 medium",
      aisle: "Produce",
      note: "Dawn & Mom's Sweet Potato Split"
    });
    convertedIngredients.push({
      item: "Regular Russet/Gold Potatoes (for Husband & Grace)",
      amount: "3 medium",
      aisle: "Produce",
      note: "Husband & Grace's Potato Split"
    });
  }

  if (hasFishEl && hasFishEl.checked) {
    convertedIngredients.push({
      item: "Grace's Swap Protein (Chicken Tenders)",
      amount: "1/2 lb",
      aisle: "Meat & Poultry",
      note: "Cook on separate tray/pan with same seasoning for Grace",
      isGraceSwap: true
    });
  }

  const convertedSteps = rawSteps
    ? rawSteps.split("\n").map(s => s.trim()).filter(Boolean)
    : [
        "Prep ingredients using Dawn's 100% Gluten-Free, Dairy-Free, and No-Sour-Cream swaps listed above.",
        "Cook according to directions—plant butter and 1-to-1 GF flour brown and thicken at the exact same temperature!",
        hasPotatoEl && hasPotatoEl.checked
          ? "Roast or mash Sweet Potatoes separately for Dawn & Mom alongside regular potatoes for Husband & Grace."
          : "Serve warm for Dawn, Husband, Grace & Mom!"
      ];

  const newRecipe = {
    id: "custom-" + Date.now(),
    title: prefix + rawTitle,
    category: isCocktail ? "Cocktails & Drinks" : isDessert ? "Desserts" : isPW ? "Pioneer Woman" : isHSE ? "How Sweet Eats" : "Imported Recipe",
    customType: isCocktail ? "drinks" : isDessert ? "dessert" : "",
    isFamilyRegular: false,
    isPioneerWoman: isPW,
    isHowSweetEats: isHSE,
    cookbookNote: author === "dawn"
      ? "Created by Dawn as a custom family recipe—ingredients automatically sorted by aisle for Mom's Shopping List!"
      : isCocktail
      ? "Custom cocktail / drink recipe — bar ingredients automatically sorted into Wine, Beer & Spirits!"
      : `Converted from ${isPW ? "The Pioneer Woman" : isHSE ? "How Sweet Eats" : "Family Recipes"} — tailored to your household dietary rules!`,
    energy: isCocktail ? "low" : "medium",
    energyLabel: isCocktail ? "🍸 Cocktail / Drink" : isDessert ? "🍰 Family Dessert" : author === "dawn" ? "👩‍🍳 Dawn's Custom Recipe" : isPW ? "🤠 Custom Pioneer Woman" : "✨ Custom How Sweet Eats",
    prepTime: "15 min",
    cookTime: "25 min",
    servings: 4,
    hasPotatoSplit: !!(hasPotatoEl && hasPotatoEl.checked),
    hasFishSwap: !!(hasFishEl && hasFishEl.checked),
    potatoSwapNote: hasPotatoEl && hasPotatoEl.checked ? "Prepare sweet potatoes for Dawn & Mom and regular potatoes for Husband & Grace." : null,
    fishSwapNote: hasFishEl && hasFishEl.checked ? "Cook Grace's swap protein on a side tray/pan with the same seasoning." : null,
    optionalSideNote: "All ingredients automatically classified into grocery aisles for Mom's Shopping List.",
    momShoppingTip: "Double-check all broth and sauce labels for Certified GF markings.",
    helperTasks: [
      { assignee: "Mom", task: "Shop the aisle-sorted ingredients on the Grocery List tab." },
      { assignee: "Husband or Grace", task: "Chop vegetables and set up side dishes so cooking is effortless for Dawn." }
    ],
    ingredients: convertedIngredients,
    steps: convertedSteps
  };

  state.recipes.unshift(newRecipe);
  if (targetDay && targetDay !== "none") {
    addDayRecipe(targetDay, newRecipe.id, false);
  }
  saveState();

  if (needsAutoStepEnrichment(newRecipe)) {
    enrichRecipeCookingDetails(newRecipe.id, true);
  }

  if (goStraightToGrocery) {
    state.activeTab = "grocery";
    renderApp();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(`🛒 Saved "${rawTitle}" to ${targetDay} and added all ingredients to Mom's Shopping List!`);
  } else {
    renderApp();
    openRecipeModal(newRecipe.id);
    showToast(`✨ Saved "${rawTitle}" to ${targetDay} & Mom's Shopping List!`);
  }
}

function showToast(msg, actionLabel = null, actionFn = null) {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "bg-[#33415C] text-slate-50 px-4 py-3 rounded-xl shadow-lg border border-[#B85028] text-sm font-medium flex items-center justify-between gap-3";
  const textWrap = document.createElement("div");
  textWrap.className = "flex items-center gap-2";
  textWrap.innerHTML = `<span>✨</span><span>${msg}</span>`;
  el.appendChild(textWrap);

  if (actionLabel && typeof actionFn === "function") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bg-[#B85028] hover:bg-[#9e4320] text-white text-xs font-extrabold px-3 py-1 rounded-lg shrink-0 transition cursor-pointer";
    btn.textContent = actionLabel;
    btn.onclick = () => {
      el.remove();
      actionFn();
    };
    el.appendChild(btn);
  }

  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, actionLabel ? 7000 : 4000);
}

function suggestStoreForItem(itemName, aisle, stores) {
  if (!stores || !stores.length) return "General";
  const t = (itemName || "").toLowerCase();
  const findStore = pattern => stores.find(s => pattern.test(s.toLowerCase()));

  const publix = findStore(/publix|harris teeter|whole foods|fresh market|wegmans/);
  const walmart = findStore(/walmart|target|meijer|kroger|heb/);
  const club = findStore(/costco|sam'?s|bj'?s/);
  const aldi = findStore(/aldi|lidl|trader joe/);

  if (publix && (/salmon|shrimp|cod|tilapia|fish|seafood|scallop|crab|jovial|violife|miyoko|tamari|kite hill|siete/.test(t) || aisle === "Seafood")) {
    return publix;
  }
  if (walmart && /country crock|bob'?s red mill|4c|snyder|gf flour|gluten-free flour/.test(t)) {
    return walmart;
  }
  if (club && (aisle === "Meat & Poultry" || /paper|bulk|pack|lbs|2 lb|3 lb/.test(t))) {
    return club;
  }
  if (aldi) return aldi;
  return stores[0];
}

function getStoreForGroceryItem(itemName, aisle) {
  const stores = getActiveStores();
  const norm = (itemName || "").toLowerCase().trim();
  const override = state.storeOverrides && state.storeOverrides[norm];
  if (override && stores.includes(override)) return override;
  return suggestStoreForItem(itemName, aisle, stores);
}

function setItemStoreOverride(itemName, storeName) {
  if (!state.storeOverrides) state.storeOverrides = {};
  state.storeOverrides[(itemName || "").toLowerCase().trim()] = storeName;
  saveState();
  renderApp();
  showToast(`Moved "${itemName}" to ${storeName} (saved for future lists!)`);
}

function setGroceryViewMode(mode) {
  state.groceryViewMode = mode;
  renderApp();
}

function buildGroceryByStore() {
  const aisleGroups = buildGroceryGroups();
  const storeGroups = {};
  const stores = getActiveStores();
  stores.forEach(s => { storeGroups[s] = []; });

  Object.entries(aisleGroups).forEach(([aisle, items]) => {
    items.forEach(g => {
      const store = getStoreForGroceryItem(g.item, aisle);
      if (!storeGroups[store]) storeGroups[store] = [];
      storeGroups[store].push({ ...g, aisle });
    });
  });

  Object.keys(storeGroups).forEach(s => {
    if (storeGroups[s].length === 0) delete storeGroups[s];
  });
  return storeGroups;
}

function copyStoreListToClipboard(storeName) {
  const storeGroups = buildGroceryByStore();
  const items = storeGroups[storeName] || [];
  const profile = getActiveProfile();
  const activeBoard = getActivePlanBoard();
  const checkedMap = getActiveCheckedGroceriesMap();
  let lines = [`🏪 ${storeName.toUpperCase()} LIST — ${profile.name} (${activeBoard.name})`, "=========================================="];
  items.forEach(g => {
    const check = checkedMap[g.key] ? "[x]" : "[ ]";
    lines.push(`${check} ${g.item} — ${g.amounts.join(" + ")} [${g.aisle}]`);
  });
  navigator.clipboard.writeText(lines.join("\n")).then(() => {
    showToast(`📋 Copied ${storeName} list (${items.length} items)!`);
  });
}

function copyGroceryListToClipboard() {
  const groups = buildGroceryGroups();
  const activeBoard = getActivePlanBoard();
  const checkedMap = getActiveCheckedGroceriesMap();
  const prof = getActiveProfile();
  let lines = [`🛒 ${activeBoard.name.toUpperCase()} GROCERY LIST (${prof.name})`, "=================================================================="];
  Object.keys(groups).sort().forEach(aisle => {
    lines.push(`\n📍 ${aisle.toUpperCase()}`);
    groups[aisle].forEach(g => {
      const check = checkedMap[g.key] ? "[x]" : "[ ]";
      const noteStr = g.notes.length ? ` (${g.notes.join("; ")})` : "";
      lines.push(`${check} ${g.item} — ${g.amounts.join(" + ")}${noteStr}`);
    });
  });
  navigator.clipboard.writeText(lines.join("\n")).then(() => {
    showToast("📋 Copied Grocery List! Ready to text or print.");
  });
}

function normalizeGroceryItemKey(itemName) {
  let s = String(itemName || "").toLowerCase().trim();
  // Strip parenthetical notes like "(for rich golden broth)" or "(Rao's GF/DF)"
  s = s.replace(/\([^)]*\)/g, " ");
  // Strip trailing prep/usage clauses after commas or "plus more..."
  s = s.split(",")[0].replace(/\bplus\s+more\b.*$/i, "").replace(/\bto\s+taste\b.*$/i, "").replace(/\bfor\s+(?:serving|garnish|thinning|drizzling|basting)\b.*$/i, "");
  // Strip common prep adjectives
  s = s.replace(/\b(freshly|finely|thinly|roughly|lightly|generous|heaping|unsalted|salted|melted|softened|chilled|cold|warm|whole|low[- ]fat|part[- ]skim|non[- ]fat|room temperature|divided|minced|diced|chopped|sliced|shredded|grated|crushed|peeled|seeded|halved|cubed|cooked|raw|fresh|frozen|low[- ]sodium|reduced[- ]sodium|certified|gf|gluten[- ]free|boneless|skinless|extra[- ]virgin|iodized|kosher|sea|fine|ground)\b/g, " ");
  s = s.replace(/\s+/g, " ").trim();

  // Canonical groupings for common pantry/dairy/meat staples so duplicates merge cleanly
  if (/\b(country crock|plant[- ]based butter|plant butter|butter)\b/.test(s) && !/peanut|almond|cashew|sunflower|apple|pumpkin|butternut|buttermilk/.test(s)) {
    return "canonical::butter";
  }
  if (/^eggs?$/.test(s)) {
    return "canonical::eggs";
  }
  if (/^milk$/.test(s)) {
    return "canonical::milk";
  }
  if (/\bmozzarella\b/.test(s)) {
    return "canonical::mozzarella";
  }
  if (/\bchicken breasts?\b/.test(s) && !/broth|stock|soup|bouillon|sausage|tender/.test(s)) {
    return "canonical::chicken-breast";
  }
  if (/\bchicken thighs?\b/.test(s) && !/broth|stock/.test(s)) {
    return "canonical::chicken-thigh";
  }
  if (/\bgarlic\b/.test(s) && !/powder|salt|bread|sauce|herb|onion/.test(s)) {
    return "canonical::garlic";
  }
  if (/\bolive oil\b/.test(s)) {
    return "canonical::olive-oil";
  }
  if (/^salt$/.test(s)) {
    return "canonical::salt";
  }
  if (/^(black )?pepper$/.test(s)) {
    return "canonical::black-pepper";
  }
  if (/\byellow onion\b|^onions?$/.test(s) && !/garlic|crispy|fried|powder/.test(s)) {
    return "canonical::yellow-onion";
  }
  if (/\bchicken broth\b|\bchicken stock\b/.test(s)) {
    return "canonical::chicken-broth";
  }
  if (/\bbeef broth\b|\bbeef stock\b/.test(s)) {
    return "canonical::beef-broth";
  }
  if (/\b(all[- ]purpose flour|1[- ]to[- ]1.*flour|flour)\b/.test(s) && !/tortilla|almond|coconut|corn/.test(s)) {
    return "canonical::flour";
  }
  if (/\bgranulated sugar\b|\bwhite sugar\b|^sugar$/.test(s)) {
    return "canonical::sugar";
  }
  return s || String(itemName || "").toLowerCase().trim();
}

function parseLeadingQtyNumber(numStr) {
  const s = String(numStr || "").trim();
  if (!s) return NaN;
  if (s.includes(" ") && s.includes("/")) {
    const [w, f] = s.split(/\s+/);
    const [n, d] = f.split("/");
    return Number(w) + (Number(n) / Number(d));
  }
  if (s.includes("/")) {
    const [n, d] = s.split("/");
    return Number(n) / Number(d);
  }
  return Number(s);
}

function normalizeUnitName(rawUnit) {
  const u = String(rawUnit || "").toLowerCase().replace(/\.$/, "").trim();
  if (!u) return "";
  if (/^(c|cup|cups)$/.test(u)) return "cup";
  if (/^(tbsp|tbs|tablespoon|tablespoons)$/.test(u)) return "tbsp";
  if (/^(tsp|teaspoon|teaspoons)$/.test(u)) return "tsp";
  if (/^(lb|lbs|pound|pounds)$/.test(u)) return "lb";
  if (/^(oz|ounce|ounces)$/.test(u)) return "oz";
  if (/^(clove|cloves)$/.test(u)) return "clove";
  if (/^(can|cans)$/.test(u)) return "can";
  if (/^(jar|jars)$/.test(u)) return "jar";
  if (/^(box|boxes)$/.test(u)) return "box";
  if (/^(pack|packs|pkg|package|packages)$/.test(u)) return "pack";
  if (/^(stalk|stalks)$/.test(u)) return "stalk";
  if (/^(slice|slices)$/.test(u)) return "slice";
  if (/^(head|heads)$/.test(u)) return "head";
  if (/^(bunch|bunches)$/.test(u)) return "bunch";
  if (/^(bag|bags)$/.test(u)) return "bag";
  if (/^(carrot|carrots)$/.test(u)) return "carrot";
  if (/^(onion|onions)$/.test(u)) return "onion";
  return u;
}

function pluralizeUnit(val, unit) {
  if (!unit) return "";
  const isPlural = val > 1.001;
  if (!isPlural) return unit;
  if (unit === "tbsp" || unit === "tsp" || unit === "oz" || unit === "medium" || unit === "large" || unit === "small" || unit === "celery") return unit;
  if (unit === "lb") return "lbs";
  if (unit === "box") return "boxes";
  if (unit === "bunch") return "bunches";
  return unit.endsWith("s") ? unit : unit + "s";
}

function summarizeGroceryAmounts(amounts) {
  if (!Array.isArray(amounts) || amounts.length === 0) return "";

  const volumeTspUnits = { tsp: 1, tbsp: 3, cup: 48 };
  let totalVolumeTsp = 0;
  let hasVolume = false;
  const unitTotals = {}; // unit -> sum
  const unitOrder = [];
  const leftovers = [];

  const pieces = [];
  amounts.forEach(raw => {
    // Remove trailing day tag like "(Sun)", "(Wednesday)", "(Thu, Dec 24)"
    let clean = String(raw || "")
      .replace(/\s*\((?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*(?:,\s*[A-Za-z]+\s+\d+)?\)\s*$/i, "")
      .replace(/\s*\((?:🎄|🕯️|🎁|🍖|🍰|🥂|📋)[^)]*\)\s*$/i, "")
      .trim();
    if (!clean) return;
    clean.split(/\s*\+\s*/).forEach(p => {
      if (p.trim()) pieces.push(p.trim());
    });
  });

  pieces.forEach(piece => {
    // Keep parenthetical size like "(14.5 oz)" attached to unit if present
    const m = piece.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(.*)$/);
    if (!m) {
      leftovers.push(piece);
      return;
    }
    const val = parseLeadingQtyNumber(m[1]);
    if (!isFinite(val) || val <= 0) {
      leftovers.push(piece);
      return;
    }
    let rest = (m[2] || "").trim();
    // Strip non-size parentheticals like "(2 cartons)" when summing cups
    const restNoParens = rest.replace(/\s*\([^)]*\)/g, "").trim();
    const firstWord = restNoParens.split(/\s+/)[0] || "";
    const normUnit = normalizeUnitName(firstWord);

    if (normUnit && volumeTspUnits[normUnit] && restNoParens.split(/\s+/).length <= 1) {
      totalVolumeTsp += val * volumeTspUnits[normUnit];
      hasVolume = true;
    } else {
      const key = normUnit && rest.indexOf("(") === -1 && restNoParens.split(/\s+/).length <= 1
        ? normUnit
        : rest.toLowerCase();
      if (unitTotals[key] === undefined) {
        unitTotals[key] = 0;
        unitOrder.push({ key, displayUnit: normUnit && rest.indexOf("(") === -1 && restNoParens.split(/\s+/).length <= 1 ? normUnit : rest });
      }
      unitTotals[key] += val;
    }
  });

  const out = [];
  if (hasVolume && totalVolumeTsp > 0) {
    if (totalVolumeTsp >= 12) {
      // >= 1/4 cup -> display in cups
      const cups = totalVolumeTsp / 48;
      out.push(`${formatScaledNumber(cups)} ${pluralizeUnit(cups, "cup")}`);
    } else if (totalVolumeTsp >= 3) {
      const tbsps = totalVolumeTsp / 3;
      out.push(`${formatScaledNumber(tbsps)} tbsp`);
    } else {
      out.push(`${formatScaledNumber(totalVolumeTsp)} tsp`);
    }
  }

  unitOrder.forEach(({ key, displayUnit }) => {
    const sum = unitTotals[key];
    const formattedNum = formatScaledNumber(sum);
    if (!displayUnit) {
      out.push(formattedNum);
    } else if (displayUnit === key) {
      out.push(`${formattedNum} ${pluralizeUnit(sum, displayUnit)}`);
    } else {
      out.push(`${formattedNum} ${displayUnit}`);
    }
  });

  leftovers.forEach(l => out.push(l));
  return out.join(" + ");
}

function printGroceryList() {
  const profile = getActiveProfile();
  const activeBoard = getActivePlanBoard();
  const stores = getActiveStores();
  const viewMode = state.groceryViewMode || "aisle";
  const groups = viewMode === "store" ? buildGroceryByStore() : buildGroceryGroups();
  const pantryMap = state.pantryStaples || {};
  const checkedMap = getActiveCheckedGroceriesMap();

  const sections = [];
  let totalItems = 0;
  const rawKeys = viewMode === "store"
    ? stores.filter(s => groups[s] && groups[s].length).concat(Object.keys(groups).filter(k => !stores.includes(k)))
    : Object.keys(groups).sort();

  rawKeys.forEach(groupName => {
    const nonPantryItems = (groups[groupName] || []).filter(g => {
      const pKey = String(g.item || "").toLowerCase().trim();
      return !pantryMap[pKey];
    });
    if (nonPantryItems.length > 0) {
      totalItems += nonPantryItems.length;
      sections.push({ title: viewMode === "store" ? groupName : getDisplayAisleName(groupName), items: nonPantryItems });
    }
  });

  const colCount = totalItems > 22 ? 3 : 2;
  const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const heading = `${profile.name} — ${activeBoard.name} Grocery List (${viewMode === "store" ? "By Store" : "By Aisle"})`;

  const sectionsHtml = sections.map(sec => `
    <div class="sec">
      <div class="sec-title">${escapeHtml(sec.title)} <span class="cnt">(${sec.items.length})</span></div>
      ${sec.items.map(g => {
        const isChecked = !!checkedMap[g.key];
        const cleanName = cleanPrintGroceryName(g.item);
        const qty = summarizeGroceryAmounts(g.amounts) || formatCompactPrintAmounts(g.amounts);
        return `<div class="row${isChecked ? " is-done" : ""}"><span class="box${isChecked ? " is-checked" : ""}">${isChecked ? "✓" : ""}</span><span class="txt"><strong>${escapeHtml(cleanName)}</strong>${qty ? ` <span class="qty">— ${escapeHtml(qty)}</span>` : ""}</span></div>`;
      }).join("")}
    </div>
  `).join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(heading)}</title>
  <style>
    @page { size: letter portrait; margin: 0.3in 0.32in; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      color: #111;
      background: #fff;
      margin: 0;
      padding: 0;
      font-size: 8pt;
      line-height: 1.25;
    }
    .hdr {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      border-bottom: 1.5px solid #111;
      padding-bottom: 3px;
      margin-bottom: 8px;
    }
    .hdr h1 {
      font-size: 11pt;
      margin: 0;
      font-weight: 800;
    }
    .hdr .meta {
      font-size: 7.5pt;
      color: #444;
    }
    .cols {
      column-count: ${colCount};
      column-gap: 14px;
    }
    .sec {
      margin-bottom: 9px;
    }
    .sec-title {
      break-after: avoid;
      page-break-after: avoid;
      font-size: 9.2pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      border-bottom: 1px solid #333;
      padding-bottom: 1.5px;
      margin-bottom: 4px;
      color: #111;
    }
    .sec-title .cnt {
      font-weight: 500;
      color: #555;
      font-size: 7.8pt;
    }
    .row {
      break-inside: avoid;
      page-break-inside: avoid;
      display: flex;
      align-items: flex-start;
      gap: 5px;
      padding: 2px 0;
    }
    .box {
      width: 9.5px;
      height: 9.5px;
      border: 1px solid #333;
      border-radius: 1.5px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 7.5pt;
      font-weight: 900;
      line-height: 1;
      margin-top: 2px;
    }
    .box.is-checked {
      background: #333;
      color: #fff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .row.is-done .txt,
    .row.is-done .qty {
      text-decoration: line-through;
      color: #888;
    }
    .txt {
      white-space: normal;
      overflow-wrap: break-word;
      font-size: 8.6pt;
      line-height: 1.25;
    }
    .qty {
      color: #333;
      font-size: 8pt;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="hdr">
    <h1>${escapeHtml(heading)}</h1>
    <div class="meta">${totalItems} items • ${escapeHtml(dateStr)}</div>
  </div>
  <div class="cols">${sectionsHtml}</div>
</body>
</html>`;

  const oldFrame = document.getElementById("ft-print-frame");
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "ft-print-frame";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (_) {
      window.print();
    }
    setTimeout(() => {
      if (iframe && iframe.parentNode) iframe.remove();
    }, 1500);
  }, 150);
}

function cleanPrintGroceryName(itemName) {
  let s = String(itemName || "").trim();
  s = s.replace(/\s*\((?:for|plus|optional|divided|to taste|if needed)[^)]*\)/gi, "");
  s = s.replace(/,\s*(?:plus more|divided|to taste|for serving|for garnish|optional).*$/i, "");
  return s.trim() || String(itemName || "").trim();
}

function formatCompactPrintAmounts(amounts) {
  return (amounts || []).map(a =>
    String(a || "")
      .replace(/\b(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/g, m => m.slice(0, 3))
      .trim()
  ).join(" + ");
}

function setGroceryListMode(mode) {
  state.groceryListMode = mode === "custom" ? "custom" : "plan";
  saveState();
  renderApp();
}

function buildGroceryGroups() {
  const groups = {};
  const byNormKey = {};
  const graceSwap = getGraceSwapConfig();
  const activeSlots = getActivePlanSlots();
  const isCustomOnly = state.groceryListMode === "custom";

  const findOrAddItem = (aisle, rawItem, amountStr, dayKey, note, isCustom = false, customId = null) => {
    const normKey = normalizeGroceryItemKey(rawItem);
    if (byNormKey[normKey]) {
      const existing = byNormKey[normKey];
      if (amountStr && !existing.amounts.includes(amountStr)) {
        existing.amounts.push(amountStr);
      }
      if (note && !existing.notes.includes(note)) existing.notes.push(note);
      if (dayKey && !existing.days.includes(dayKey)) existing.days.push(dayKey);
      return;
    }
    if (!groups[aisle]) groups[aisle] = [];
    const entry = {
      key: `${aisle}::${normKey}`,
      customId,
      item: rawItem,
      amounts: amountStr ? [amountStr] : [],
      notes: note ? [note] : [],
      days: dayKey ? [dayKey] : [],
      isCustom
    };
    groups[aisle].push(entry);
    byNormKey[normKey] = entry;
  };

  if (!isCustomOnly) {
    activeSlots.forEach(d => {
      const dayRecipes = getDayRecipes(d.key);
      const shortDayLabel = d.displayLabel || d.key.replace(/^[^\w]+/, "").trim().slice(0, 12) || d.key.slice(0, 3);
      dayRecipes.forEach(recipe => {
        recipe.ingredients.forEach(ing => {
          if (ing.isGraceSwap) {
            if (!graceSwap.groceryItem) return;
            const aisle = graceSwap.aisle || "Meat & Poultry";
            findOrAddItem(
              aisle,
              graceSwap.groceryItem,
              `${graceSwap.groceryAmount} (${shortDayLabel})`,
              d.key,
              "Configured for Grace on Salmon/Shrimp nights"
            );
            return;
          }

          const aisle = ing.aisle || classifyGroceryAisle(ing.item);
          findOrAddItem(
            aisle,
            ing.item,
            `${ing.amount} (${shortDayLabel})`,
            d.key,
            ing.note || ""
          );
        });
      });
    });
  }

  const activeDietary = getActiveDietary();
  state.customGroceries.forEach(cg => {
    if (!activeDietary.dairyFree && cg.id === "c1" && /country crock plant|df\/gf staple/i.test(`${cg.item || ""} ${cg.note || ""}`)) {
      return;
    }
    const aisle = cg.aisle || "Pantry & Baking";
    findOrAddItem(
      aisle,
      cg.item,
      cg.amount,
      "Staple",
      cg.note || "",
      true,
      cg.id
    );
  });

  return groups;
}

function renderFamilyConfigBar() {
  const profile = getActiveProfile();
  const d = getActiveDietary();
  const isOpen = !!state.showFamilyRules;
  const graceSwap = getGraceSwapConfig();

  const summaryPills = [];
  summaryPills.push(d.glutenFree ? "🌾 GF: ON" : "🌾 GF: OFF");
  summaryPills.push(d.dairyFree ? "🥛 DF: ON" : "🥛 DF: OFF");
  summaryPills.push(d.noSourCream ? "🚫 No Sour Cream" : "Sour Cream: OK");
  if (isGraceSwapEnabled(profile) && (d.seafoodSwapBar || profile.id === "dawn")) {
    summaryPills.push(`🍗 Grace: ${graceSwap.label.replace(/^[^\w]+/, "").split("(")[0].trim()}`);
  }

  const toggleRowHtml = `
    <div class="mt-3 pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
      <span class="text-[11px] font-bold text-stone-600 uppercase tracking-wider">⚡ Click to Toggle Allergy Swaps vs. Original Ingredients:</span>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" onclick="toggleDietaryRule('glutenFree')" class="text-xs font-extrabold px-3 py-1.5 rounded-xl border transition flex items-center gap-1.5 ${d.glutenFree ? "bg-emerald-600 border-emerald-700 text-white shadow-2xs" : "bg-stone-100 border-stone-300 text-stone-600 hover:bg-stone-200"}">
          <span>${d.glutenFree ? "✓" : "○"}</span> 🌾 Gluten-Free: ${d.glutenFree ? "ON" : "OFF (Original)"}
        </button>
        <button type="button" onclick="toggleDietaryRule('dairyFree')" class="text-xs font-extrabold px-3 py-1.5 rounded-xl border transition flex items-center gap-1.5 ${d.dairyFree ? "bg-emerald-600 border-emerald-700 text-white shadow-2xs" : "bg-stone-100 border-stone-300 text-stone-600 hover:bg-stone-200"}">
          <span>${d.dairyFree ? "✓" : "○"}</span> 🥛 Dairy-Free: ${d.dairyFree ? "ON" : "OFF (Original)"}
        </button>
        <button type="button" onclick="toggleDietaryRule('noSourCream')" class="text-xs font-extrabold px-3 py-1.5 rounded-xl border transition flex items-center gap-1.5 ${d.noSourCream ? "bg-[#33415C] border-slate-700 text-white shadow-2xs" : "bg-stone-100 border-stone-300 text-stone-600 hover:bg-stone-200"}">
          <span>${d.noSourCream ? "✓" : "○"}</span> 🚫 No Sour Cream: ${d.noSourCream ? "ON" : "OFF"}
        </button>
      </div>
    </div>
  `;

  if (!isGraceSwapEnabled(profile) || (!d.seafoodSwapBar && profile.id !== "dawn")) {
    return `
      <div class="bg-white rounded-2xl border border-slate-200 px-4 py-3 mb-4 shadow-2xs">
        <div class="flex flex-wrap items-center justify-between gap-2 cursor-pointer" onclick="state.showFamilyRules = !state.showFamilyRules; renderApp();">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-extrabold text-[#33415C]">⚙️ ${profile.name} Rules & Allergy Swaps</span>
            <span class="text-[11px] font-semibold text-stone-500 bg-stone-100 px-2.5 py-0.5 rounded-full">${summaryPills.join(" • ")}</span>
          </div>
          <button type="button" class="text-xs font-bold bg-slate-50 border border-slate-200 hover:bg-slate-100 text-[#33415C] px-3 py-1 rounded-xl shrink-0">
            ${isOpen ? "Hide Settings ▲" : "Customize Rules ▼"}
          </button>
        </div>
        ${isOpen ? `
          <div class="mt-3 pt-3 border-t border-slate-100">
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs text-stone-600">Toggle active swaps below or edit full profile preferences.</p>
              <button onclick="openProfileManager('${profile.id}')" class="shrink-0 bg-[#fdf4f0] hover:bg-slate-200 text-[#33415C] text-xs font-bold px-3.5 py-1.5 rounded-xl transition">
                ✏️ Edit Profile
              </button>
            </div>
            ${toggleRowHtml}
          </div>
        ` : ""}
      </div>
    `;
  }

  const swapOptionsMap = buildGraceSwapOptionsMap(profile);
  const graceOptionsHtml = Object.entries(swapOptionsMap).map(([k, v]) => `
    <option value="${k}" ${state.familyPrefs.graceSwapKey === k ? "selected" : ""}>${escapeHtml(v.label)}</option>
  `).join("");

  const seasoningOptionsHtml = Object.entries(window.SEAFOOD_SEASONING_PROFILES).map(([k, v]) => `
    <option value="${k}" ${state.familyPrefs.seafoodSeasoningKey === k ? "selected" : ""}>${v.label}</option>
  `).join("");

  return `
    <div class="bg-white rounded-2xl border border-slate-200 px-4 py-3 mb-4 shadow-2xs">
      <div class="flex flex-wrap items-center justify-between gap-2 cursor-pointer" onclick="state.showFamilyRules = !state.showFamilyRules; renderApp();">
        <div class="flex flex-wrap items-center gap-2 min-w-0">
          <span class="text-xs sm:text-sm font-extrabold text-[#33415C]">⚙️ Dawn's Family Rules & Allergy Swaps</span>
          <span class="text-[11px] font-semibold text-stone-600 bg-stone-100 px-2.5 py-0.5 rounded-full truncate">${summaryPills.join(" • ")}</span>
        </div>
        <button type="button" class="text-xs font-bold bg-slate-50 border border-slate-200 hover:bg-slate-100 text-[#33415C] px-3 py-1 rounded-xl shrink-0">
          ${isOpen ? "Hide Rules ▲" : "Customize Rules ▼"}
        </button>
      </div>
      ${isOpen ? `
        <div class="mt-3 pt-3 border-t border-slate-200/80">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="bg-sky-50/80 border border-sky-200 rounded-2xl p-3">
              <div class="flex items-center justify-between gap-2 mb-1">
                <label class="block text-[11px] font-bold text-sky-950 uppercase tracking-wider">
                  🍗 Grace Swap Item:
                </label>
                <button type="button" onclick="openProfileManager('${escapeHtml(profile.id)}')" class="text-[11px] font-bold text-sky-900 hover:underline">✏️ Configure Swap List</button>
              </div>
              <select onchange="updateFamilyPref('graceSwapKey', this.value)" class="w-full text-xs font-semibold rounded-xl border border-sky-300 bg-white px-3 py-2 text-stone-800 focus:outline-none focus:ring-2 focus:ring-sky-600">
                ${graceOptionsHtml}
              </select>
            </div>

            <div class="bg-slate-50/80 border border-slate-200 rounded-2xl p-3">
              <label class="block text-[11px] font-bold text-[#33415C] uppercase tracking-wider mb-1">
                🔥 Dawn's Salmon & Shrimp Seasoning Style:
              </label>
              <select onchange="updateFamilyPref('seafoodSeasoningKey', this.value)" class="w-full text-xs font-semibold rounded-xl border border-slate-300 bg-white px-3 py-2 text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#B85028]">
                ${seasoningOptionsHtml}
              </select>
            </div>
          </div>
          ${toggleRowHtml}
        </div>
      ` : ""}
    </div>
  `;
}

async function buildHolidayGamePlan() {
  ensurePlanBoardsInitialized();
  const activeBoard = getActivePlanBoard();
  const activeSlots = getActivePlanSlots();
  const plannedDishes = [];

  activeSlots.forEach(s => {
    getDayRecipes(s.key).forEach(r => {
      plannedDishes.push({
        slot: s.key,
        title: r.title,
        prepTime: r.prepTime || "15 min",
        cookTime: r.cookTime || "25 min",
        chefAssignee: getDishAssignee(s.key, r.id),
        ingredients: (r.ingredients || []).slice(0, 12).map(i => `${i.amount ? i.amount + " " : ""}${i.item}`),
        steps: (r.steps || []).slice(0, 5)
      });
    });
  });

  if (plannedDishes.length === 0) {
    showToast("Assign at least 1 dish to a slot on this plan first!");
    return;
  }

  state.isBuildingHolidayTimeline = true;
  renderApp();
  showToast(`⏰ Gemini is building your Master Cooking & Oven Game Plan for ${plannedDishes.length} dish(es)...`);

  try {
    const res = await fetch(`${API_BASE}/api/holiday-timeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        boardName: activeBoard.name,
        profileName: getActiveProfile().name,
        dishes: plannedDishes
      })
    });
    const data = await res.json();
    if (!res.ok || !data || !data.ok || !data.timeline) {
      throw new Error((data && data.error) || "Could not generate timeline.");
    }
    if (!state.activePlanBoardId || state.activePlanBoardId === "weekly") {
      state.weeklyTimeline = data.timeline;
    } else if (state.planBoards[state.activePlanBoardId]) {
      state.planBoards[state.activePlanBoardId].timeline = data.timeline;
    }
    saveState();
    showToast("✨ Master Holiday Cooking Timeline & Oven Schedule ready!");
  } catch (err) {
    showToast("⚠️ " + (err.message || "Could not build timeline right now."));
  } finally {
    state.isBuildingHolidayTimeline = false;
    renderApp();
  }
}

function clearHolidayGamePlan() {
  if (!state.activePlanBoardId || state.activePlanBoardId === "weekly") {
    state.weeklyTimeline = null;
  } else if (state.planBoards && state.planBoards[state.activePlanBoardId]) {
    state.planBoards[state.activePlanBoardId].timeline = null;
  }
  saveState();
  renderApp();
}

function printHolidayGamePlan() {
  const profile = getActiveProfile();
  const activeBoard = getActivePlanBoard();
  const timeline = activeBoard && activeBoard.timeline;
  if (!timeline) {
    showToast("Build a Cooking Game Plan first!");
    return;
  }

  const cleanTxt = (v, fb = "") => String(v || fb).replace(/\uFFFD+/g, "").replace(/\s{2,}/g, " ").trim();
  const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const heading = cleanTxt(timeline.title, `${activeBoard.name} — Master Cooking & Oven Game Plan`);

  const phasesHtml = (timeline.phases || []).map(phase => `
    <div class="phase">
      <div class="phase-title">${escapeHtml(cleanTxt(phase.phaseTitle, "Prep Window"))}</div>
      ${(phase.tasks || []).map(t => {
        const whoClean = cleanTxt(t.who);
        return `
        <div class="task">
          <span class="box"></span>
          <div class="task-body">
            <div class="dish">${escapeHtml(cleanTxt(t.dish, "Kitchen Task"))}${whoClean ? ` <span class="who">(${escapeHtml(whoClean)})</span>` : ""}</div>
            <div class="inst">${escapeHtml(cleanTxt(t.instruction))}</div>
          </div>
        </div>
      `;
      }).join("")}
    </div>
  `).join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(heading)}</title>
  <style>
    @page { size: letter portrait; margin: 0.32in 0.38in; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
      color: #111;
      background: #fff;
      margin: 0;
      padding: 0;
      font-size: 8.8pt;
      line-height: 1.3;
    }
    .hdr {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      border-bottom: 1.5px solid #111;
      padding-bottom: 4px;
      margin-bottom: 7px;
    }
    .hdr h1 {
      font-size: 12pt;
      margin: 0;
      font-weight: 800;
    }
    .hdr .meta {
      font-size: 7.8pt;
      color: #444;
    }
    .oven {
      border-left: 3px solid #B85028;
      background: #f8f5f2;
      padding: 5px 8px;
      margin-bottom: 10px;
      font-size: 8.5pt;
      line-height: 1.3;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .cols {
      column-count: 2;
      column-gap: 18px;
    }
    .phase {
      margin-bottom: 11px;
    }
    .phase-title {
      break-after: avoid;
      page-break-after: avoid;
      font-size: 9.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      border-bottom: 1.2px solid #222;
      padding-bottom: 2px;
      margin-bottom: 5px;
      color: #111;
    }
    .task {
      break-inside: avoid;
      page-break-inside: avoid;
      display: flex;
      align-items: flex-start;
      gap: 6px;
      padding: 3.5px 0;
      border-bottom: 0.5px dotted #cbd5e1;
    }
    .task:last-child {
      border-bottom: none;
    }
    .box {
      width: 10px;
      height: 10px;
      border: 1px solid #333;
      border-radius: 1.5px;
      flex-shrink: 0;
      display: inline-block;
      margin-top: 2.5px;
    }
    .task-body {
      flex: 1;
      min-width: 0;
    }
    .dish {
      font-size: 8.8pt;
      font-weight: 800;
      color: #111;
    }
    .who {
      font-weight: 600;
      color: #555;
      font-size: 8pt;
    }
    .inst {
      font-size: 8.4pt;
      color: #222;
      margin-top: 1px;
    }
  </style>
</head>
<body>
  <div class="hdr">
    <h1>${escapeHtml(heading)}</h1>
    <div class="meta">${escapeHtml(profile.name)} • ${escapeHtml(dateStr)}</div>
  </div>
  ${timeline.ovenStrategy ? `<div class="oven"><strong>Oven &amp; Temp Strategy:</strong> ${escapeHtml(timeline.ovenStrategy)}</div>` : ""}
  <div class="cols">${phasesHtml}</div>
</body>
</html>`;

  const oldFrame = document.getElementById("ft-print-frame");
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "ft-print-frame";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (_) {
      window.print();
    }
    setTimeout(() => {
      if (iframe && iframe.parentNode) iframe.remove();
    }, 1500);
  }, 150);
}

function renderCalendarViewInsidePlanner() {
  ensurePlanBoardsInitialized();
  const todayIso = toIsoDateStr(new Date());
  const selectedIso = state.calendarSelectedDate || todayIso;
  const viewYear = Number.isFinite(state.calendarViewYear) ? state.calendarViewYear : parseIsoDateLocal(selectedIso).getFullYear();
  const viewMonth = Number.isFinite(state.calendarViewMonth) ? state.calendarViewMonth : parseIsoDateLocal(selectedIso).getMonth();

  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const monthLabel = firstOfMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const startOffset = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const effectivePlanWeek = getEffectiveWeeklyPlanRange();
  const planWeekLabel = formatShortDateRange(effectivePlanWeek.from, effectivePlanWeek.to);
  const weekRange = getWeekRangeForIsoDate(selectedIso);
  const shopFrom = (state.calendarShopRange && state.calendarShopRange.from) || weekRange.from;
  const shopTo = (state.calendarShopRange && state.calendarShopRange.to) || weekRange.to;

  const holidaySortedRecipes = [...state.recipes].sort((a, b) => (b.isHoliday ? 1 : 0) - (a.isHoliday ? 1 : 0));

  // Build 35 or 42 day cells
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const gridCells = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    const cellDate = new Date(viewYear, viewMonth, dayNum);
    const inMonth = dayNum >= 1 && dayNum <= daysInMonth;
    const iso = toIsoDateStr(cellDate);
    const isToday = iso === todayIso;
    const isSelected = iso === selectedIso;
    const inShopRange = iso >= shopFrom && iso <= shopTo;
    const dishes = getCalendarDateRecipes(iso);

    gridCells.push({
      iso,
      dayNum: cellDate.getDate(),
      inMonth,
      isToday,
      isSelected,
      inShopRange,
      dishes
    });
  }

  // Desktop / Tablet 7-column calendar cells
  const desktopCellsHtml = gridCells.map(c => {
    const dishPills = c.dishes.map(r => `
      <div class="text-[10px] leading-tight font-bold px-1.5 py-0.5 rounded truncate ${r.isHoliday ? "bg-emerald-100 text-emerald-950 border border-emerald-200" : "bg-[#fdf4f0] text-[#33415C] border border-[#B85028]/25"}" title="${escapeHtml(r.title)}">
        ${r.isHoliday ? "🎄 " : ""}${escapeHtml(r.title)}
      </div>
    `).join("");

    return `
      <div onclick="selectCalendarDate('${c.iso}')" class="min-h-[96px] p-1.5 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
        c.isSelected
          ? "bg-slate-50 border-2 border-[#33415C] ring-2 ring-[#33415C]/20 shadow-xs"
          : c.inShopRange
          ? "bg-emerald-50/40 border-emerald-300/80 hover:border-[#B85028]"
          : c.inMonth
          ? "bg-white border-stone-200 hover:border-[#B85028]"
          : "bg-stone-50/60 border-stone-100 opacity-55"
      }">
        <div class="flex items-center justify-between gap-1 mb-1">
          <span class="text-xs font-extrabold w-6 h-6 inline-flex items-center justify-center rounded-full ${
            c.isToday ? "bg-[#B85028] text-white" : c.isSelected ? "bg-[#33415C] text-white" : "text-stone-700"
          }">${c.dayNum}</span>
          ${c.dishes.length > 0 ? `<span class="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1.5 rounded-full">${c.dishes.length}</span>` : ""}
        </div>
        <div class="space-y-1 flex-1">
          ${dishPills}
        </div>
      </div>
    `;
  }).join("");

  // Mobile compact calendar cells (dots for planned dishes, easy tap targets)
  const mobileCellsHtml = gridCells.map(c => `
    <button type="button" onclick="selectCalendarDate('${c.iso}')" class="h-11 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition ${
      c.isSelected
        ? "bg-[#33415C] border-[#33415C] text-white font-extrabold shadow-xs"
        : c.isToday
        ? "bg-[#fdf4f0] border-[#B85028] text-[#B85028] font-extrabold"
        : c.inShopRange
        ? "bg-emerald-50 border-emerald-200 text-stone-900 font-bold"
        : c.inMonth
        ? "bg-white border-stone-200 text-stone-800 font-semibold"
        : "bg-stone-50 border-stone-100 text-stone-400"
    }">
      <span class="text-xs leading-none">${c.dayNum}</span>
      <span class="flex items-center gap-0.5 h-1.5">
        ${c.dishes.slice(0, 5).map(r => `<span class="w-1.5 h-1.5 rounded-full ${c.isSelected ? "bg-amber-300" : r.isHoliday ? "bg-emerald-600" : "bg-[#B85028]"}"></span>`).join("")}
      </span>
    </button>
  `).join("");

  // Selected Date Detail Panel
  const selectedDishes = getCalendarDateRecipes(selectedIso);
  const selectedIds = selectedDishes.map(r => r.id);
  const selectedHeading = formatCalendarDateHeading(selectedIso);

  const selectedDishesHtml = selectedDishes.length === 0 ? `
    <div class="bg-stone-50 border-2 border-dashed border-stone-200 rounded-2xl p-5 text-center text-xs sm:text-sm text-stone-500">
      No dishes planned for <strong>${selectedHeading}</strong> yet. Pick a recipe below to add it!
    </div>
  ` : `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      ${selectedDishes.map(r => {
        const currentChef = getDishAssignee(selectedIso, r.id, "calendar-range");
        return `
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col justify-between gap-2.5">
            <div>
              <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-[#33415C]">${r.energyLabel}</span>
                <select onchange="setDishAssignee('${selectedIso}', '${r.id}', this.value)" class="text-[11px] font-extrabold rounded-full border border-slate-300 bg-slate-50 text-[#33415C] px-2 py-0.5 cursor-pointer">
                  ${getHouseholdChefChoices().map(ch => `<option value="${escapeHtml(ch)}" ${currentChef === ch ? "selected" : ""}>${escapeHtml(ch)}</option>`).join("")}
                </select>
              </div>
              <h4 onclick="openRecipeModal('${r.id}')" class="font-extrabold text-sm sm:text-base text-stone-900 hover:text-[#B85028] cursor-pointer">
                ${r.isHoliday ? "🎄 " : ""}${r.title}
              </h4>
              <div class="text-xs text-stone-500 mt-1">🔪 ${r.prepTime} • 🔥 ${r.cookTime}</div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-100">
              <button type="button" onclick="openCookMode('${r.id}')" class="text-xs font-bold bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 px-3 py-1.5 rounded-xl">👩‍🍳 Cook</button>
              <button type="button" onclick="openRecipeModal('${r.id}')" class="text-xs font-bold bg-[#B85028] hover:bg-[#33415C] text-white px-3 py-1.5 rounded-xl">📖 Recipe</button>
              <button type="button" onclick="removeCalendarDateRecipe('${selectedIso}', '${r.id}')" class="text-xs font-bold bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 px-2.5 py-1.5 rounded-xl ml-auto">✕ Remove</button>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  return `
    <!-- Calendar Month & Date-Range Shopping Toolbar -->
    <div class="bg-white rounded-3xl border border-slate-300 p-4 sm:p-5 mb-4 shadow-sm space-y-4">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-stone-200">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="shiftCalendarMonth(-1)" class="text-xs font-extrabold bg-stone-100 hover:bg-stone-200 text-stone-800 px-3 py-2 rounded-xl">◀ Prev</button>
          <h3 class="text-lg sm:text-xl font-extrabold text-[#33415C] min-w-[170px] text-center">${monthLabel}</h3>
          <button type="button" onclick="shiftCalendarMonth(1)" class="text-xs font-extrabold bg-stone-100 hover:bg-stone-200 text-stone-800 px-3 py-2 rounded-xl">Next ▶</button>
          <button type="button" onclick="jumpCalendarToToday()" class="text-xs font-bold bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 px-3 py-2 rounded-xl transition">Today</button>
          <div class="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#33415C]" title="Which Sunday–Saturday week your 'This Week' board maps to on the calendar">
            <span class="text-[11px] font-extrabold text-slate-600">📅 Plan Week:</span>
            <button type="button" onclick="shiftWeeklyPlanWeekOnCalendar(-1)" class="px-1.5 py-0.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-stone-700 font-extrabold transition" title="Move 'This Week' meals back 1 week">◀</button>
            <span class="font-extrabold text-[#B85028] whitespace-nowrap">${planWeekLabel}</span>
            <button type="button" onclick="shiftWeeklyPlanWeekOnCalendar(1)" class="px-1.5 py-0.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-stone-700 font-extrabold transition" title="Move 'This Week' meals forward 1 week">▶</button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 bg-emerald-50/70 border border-emerald-200 rounded-2xl px-3 py-2">
          <span class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-950">🛒 Shop Dates:</span>
          <input id="cal-shop-from" type="date" value="${shopFrom}" class="text-xs font-bold rounded-lg border border-emerald-300 bg-white px-2 py-1 text-stone-800" />
          <span class="text-xs font-bold text-stone-500">to</span>
          <input id="cal-shop-to" type="date" value="${shopTo}" class="text-xs font-bold rounded-lg border border-emerald-300 bg-white px-2 py-1 text-stone-800" />
          <button type="button" onclick="shopCalendarDateRange(document.getElementById('cal-shop-from').value, document.getElementById('cal-shop-to').value, true)" class="text-xs font-extrabold bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-xl shadow-2xs transition">
            🛒 Send to Grocery List
          </button>
        </div>
      </div>

      <!-- Weekday Headers -->
      <div class="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
        <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div><div>Fri</div><div>Sat</div>
      </div>

      <!-- Desktop/Tablet Full Month Grid -->
      <div class="hidden md:grid grid-cols-7 gap-2">
        ${desktopCellsHtml}
      </div>

      <!-- Mobile Compact Month Grid -->
      <div class="grid md:hidden grid-cols-7 gap-1">
        ${mobileCellsHtml}
      </div>
    </div>

    <!-- Selected Date Detail Panel -->
    <div class="bg-white rounded-3xl border border-slate-300 border-l-4 border-l-[#33415C] p-4 sm:p-6 shadow-sm space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-200">
        <div>
          <span class="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fdf4f0] text-[#B85028]">📆 Selected Date</span>
          <h3 class="text-lg sm:text-xl font-extrabold text-[#33415C] mt-1">${selectedHeading}</h3>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="shopCalendarDateRange('${weekRange.from}', '${weekRange.to}', true)" class="text-xs font-bold bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-950 px-3 py-2 rounded-xl transition">
            🛒 Shop This Week (${formatShortDateLabel(weekRange.from)}–${formatShortDateLabel(weekRange.to)})
          </button>
          <button type="button" onclick="shopCalendarDateRange('${selectedIso}', '${selectedIso}', true)" class="text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-800 px-3 py-2 rounded-xl transition">
            🛒 Shop Just ${formatShortDateLabel(selectedIso)}
          </button>
        </div>
      </div>

      ${selectedDishesHtml}

      <div class="pt-2 border-t border-stone-100">
        <label class="block text-xs font-extrabold text-[#33415C] mb-1.5">➕ Add a Dish to ${formatShortDateLabel(selectedIso)}:</label>
        <button type="button" onclick="openRecipePicker('calendar-add', '${selectedIso}', '${escapeHtml(formatShortDateLabel(selectedIso))}')" class="w-full sm:max-w-md text-left text-xs sm:text-sm font-semibold rounded-xl border border-stone-300 bg-stone-50 hover:border-[#B85028] px-3.5 py-2.5 text-stone-800 flex items-center justify-between gap-2 transition">
          <span class="truncate">🔍 Search &amp; add a recipe to ${escapeHtml(formatShortDateLabel(selectedIso))}...</span>
          <span class="text-xs opacity-60 shrink-0">▾</span>
        </button>
      </div>
    </div>
  `;
}

function renderPlannerView() {
  ensurePlanBoardsInitialized();
  const activeBoard = getActivePlanBoard();
  const activeSlots = getActivePlanSlots();
  const allBoards = getAllPlanBoardsList();
  const isHolidayBoard = Boolean(activeBoard.isHolidayBoard || activeBoard.id === "christmas");

  let plannedCount = 0;
  let potatoSplitCount = 0;
  let fishSwapCount = 0;
  let lowEnergyCount = 0;

  const graceSwap = getGraceSwapConfig();
  const seasoningConfig = getSeafoodSeasoningConfig();

  activeSlots.forEach(d => {
    const dayRecipes = getDayRecipes(d.key);
    dayRecipes.forEach(r => {
      plannedCount++;
      if (r.hasPotatoSplit) potatoSplitCount++;
      if (r.hasFishSwap) fishSwapCount++;
      if (r.energy === "low") lowEnergyCount++;
    });
  });

  const holidayRecipes = state.recipes.filter(r => r.isHoliday);

  const dayCardsHtml = activeSlots.map(d => {
    const dayRecipes = getDayRecipes(d.key);
    const isLeftovers = dayRecipes.length === 0;
    const primaryRecipe = dayRecipes[0] || null;
    const escapedKey = d.key.replace(/'/g, "\\'");

    if (isLeftovers) {
      return `
        <div class="meal-day-card self-start bg-white rounded-2xl border border-dashed ${isHolidayBoard ? "border-emerald-300/80" : "border-stone-300"} px-4 py-3 shadow-2xs flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2 min-w-0">
            <span class="meal-day-pill px-3 py-1 rounded-full ${isHolidayBoard ? "bg-emerald-900 text-white" : "bg-stone-100 text-stone-800"} font-bold text-xs sm:text-sm shrink-0">${d.key}</span>
            <span class="text-xs text-stone-500 truncate">${isHolidayBoard ? (d.note || "No dishes yet") : "🥡 No meal planned"}</span>
          </div>
          <button type="button" onclick="openRecipePicker('add', '${escapedKey}', '${escapedKey}')" class="shrink-0 text-xs font-extrabold bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 px-3 py-1.5 rounded-xl transition">
            ➕ Add Dish
          </button>
        </div>
      `;
    }

    const borderClass = primaryRecipe.isPioneerWoman
      ? "border-[#B85028] ring-1 ring-slate-200"
      : primaryRecipe.isHowSweetEats
      ? "border-rose-300 ring-1 ring-rose-100"
      : "border-stone-200";

    const scheduledBlocksHtml = dayRecipes.map((recipe, idx) => {
      const currentChef = getDishAssignee(d.key, recipe.id);
      return `
      <div class="${idx > 0 ? "mt-4 pt-4 border-t-2 border-dashed border-stone-200" : ""}">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div class="flex flex-wrap items-center gap-1.5">
            ${dayRecipes.length > 1 ? `<span class="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">Dish ${idx + 1} of ${dayRecipes.length}</span>` : ""}
            <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full ${
              recipe.energy === "low" ? "bg-emerald-100 text-emerald-800" :
              recipe.isPioneerWoman ? "bg-[#fdf4f0] text-[#33415C]" :
              recipe.isHowSweetEats ? "bg-rose-100 text-rose-900" : "bg-sky-100 text-sky-800"
            }">${recipe.energyLabel}</span>
            <select onchange="setDishAssignee('${escapedKey}', '${recipe.id}', this.value)" title="Who is making or bringing this dish?" class="text-[11px] font-extrabold rounded-full border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#33415C] px-2.5 py-0.5 cursor-pointer">
              ${getHouseholdChefChoices().map(ch => `<option value="${escapeHtml(ch)}" ${currentChef === ch ? "selected" : ""}>${escapeHtml(ch)}</option>`).join("")}
            </select>
          </div>
          <div class="flex flex-wrap items-center gap-2 mt-1">
            <button onclick="openCookMode('${recipe.id}')" title="Start distraction-free Cook Mode" class="text-xs sm:text-sm bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 font-bold px-3.5 py-2 min-h-[38px] rounded-xl shadow-2xs transition flex items-center gap-1">
              👩‍🍳 Cook
            </button>
            <button onclick="swapSingleDay('${escapedKey}', ${idx})" title="Pick a different random meal" class="text-xs sm:text-sm bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 font-semibold px-3.5 py-2 min-h-[38px] rounded-xl shadow-2xs transition flex items-center gap-1">
              🎲 Random Swap
            </button>
            <button onclick="openRecipeModal('${recipe.id}')" class="text-xs sm:text-sm bg-[#B85028] hover:bg-[#33415C] text-white font-bold px-4 py-2 min-h-[38px] rounded-xl shadow-2xs transition flex items-center gap-1">
              📖 Recipe
            </button>
            ${dayRecipes.length > 1 ? `
              <button onclick="removeDayRecipe('${escapedKey}', '${recipe.id}'); showToast('Removed Dish ${idx + 1} from ${escapedKey} (stays in Recipe Box).')" title="Remove only this dish from ${d.key}" class="text-xs sm:text-sm bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold px-3 py-2 min-h-[38px] rounded-xl transition">
                ✕ Remove
              </button>
            ` : ""}
          </div>
        </div>

        <h3 onclick="openRecipeModal('${recipe.id}')" class="text-lg font-bold text-stone-900 cursor-pointer hover:text-[#B85028] transition leading-snug">
          ${recipe.isHoliday ? "🎄 " : ""}${recipe.title}
        </h3>
        <div class="flex flex-wrap items-center gap-3 text-xs text-stone-500 mt-1 mb-2.5">
          <span>🔪 Prep: <strong class="text-stone-700">${recipe.prepTime}</strong></span>
          <span>🔥 Cook: <strong class="text-stone-700">${recipe.cookTime}</strong></span>
          ${getActiveDietaryBadgeText() ? `<span class="text-emerald-700 font-semibold">✓ ${escapeHtml(getActiveDietaryBadgeText())}</span>` : ""}
        </div>

        <div class="space-y-2 mt-1.5">
          ${recipe.hasFishSwap && isGraceSwapEnabled() ? `
            <div class="bg-sky-50 border border-sky-200 rounded-xl p-2.5 text-xs text-sky-950 flex items-start gap-2">
              <span class="text-base leading-none">🍗</span>
              <div>
                <strong class="font-bold text-sky-900">Grace's No-Seafood Swap (${graceSwap.label}):</strong>
                <p class="mt-0.5">${graceSwap.cookInstruction}</p>
                ${seasoningConfig.boostNote ? `<p class="mt-1 font-semibold text-[#33415C]">🔥 ${seasoningConfig.boostNote}</p>` : ""}
              </div>
            </div>
          ` : ""}

          ${recipe.hasPotatoSplit && state.familyPrefs.enablePotatoSplit ? `
            <div class="bg-orange-50 border border-orange-200 rounded-xl p-2.5 text-xs text-orange-950 flex items-start gap-2">
              <span class="text-base leading-none">🍠</span>
              <div>
                <strong class="font-bold text-orange-900">Potato Split (Dawn & Mom vs. Husband & Grace):</strong>
                <p class="mt-0.5">${recipe.potatoSwapNote}</p>
              </div>
            </div>
          ` : ""}
        </div>

        ${idx === 0 && isFamilyHelperPrepEnabled() && recipe.helperTasks && recipe.helperTasks.length ? `
          <div class="mt-3 pt-2.5 border-t border-stone-100">
            <p class="text-xs font-bold text-stone-600 uppercase tracking-wider mb-1">🤝 Family Helper Prep:</p>
            <ul class="space-y-1">
              ${recipe.helperTasks.map(ht => `
                <li class="text-xs text-stone-700 flex items-start gap-1.5">
                  <span class="inline-block px-1.5 py-0.5 rounded bg-stone-200 text-stone-800 font-semibold text-[11px] shrink-0">${ht.assignee}:</span>
                  <span>${ht.task}</span>
                </li>
              `).join("")}
            </ul>
          </div>
        ` : ""}
      </div>
    `;
    }).join("");

    const currentIds = dayRecipes.map(r => r.id);
    const sortedPool = isHolidayBoard
      ? [...state.recipes].sort((a, b) => (b.isHoliday ? 1 : 0) - (a.isHoliday ? 1 : 0))
      : state.recipes;
    const replaceOptionsHtml = [
      `<option value="leftovers">🥡 Clear ${d.key}</option>`,
      ...sortedPool.map(r => `<option value="${r.id}" ${r.id === primaryRecipe.id ? "selected" : ""}>${r.isHoliday ? "🎄 " : ""}${r.title} (${r.energyLabel})</option>`)
    ].join("");
    const addExtraOptionsHtml = [
      `<option value="" selected>➕ Add Another Dish / Side / Dessert to ${d.key}...</option>`,
      ...sortedPool.filter(r => !currentIds.includes(r.id)).map(r => `<option value="${r.id}">+ ${r.isHoliday ? "🎄 " : ""}${r.title}</option>`)
    ].join("");

    return `
      <div class="meal-day-card bg-white rounded-2xl border ${borderClass} p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between">
        <div>
          <div class="meal-day-header flex items-center justify-between gap-2 mb-3 pb-2 border-b border-stone-100">
            <div class="flex items-center gap-2">
              <span class="meal-day-pill px-3 py-1 rounded-full ${isHolidayBoard ? "bg-emerald-900" : "bg-[#33415C]"} text-slate-50 font-bold text-sm">${d.key}</span>
              ${dayRecipes.length > 1 ? `<span class="text-xs font-extrabold bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-full">🍽️ ${dayRecipes.length} Dishes Planned</span>` : ""}
            </div>
            <button onclick="removeDayRecipe('${escapedKey}'); showToast('Cleared ${escapedKey}.')" class="text-[11px] font-bold text-stone-400 hover:text-red-700">Clear</button>
          </div>
          ${scheduledBlocksHtml}
        </div>

        <div class="mt-4 pt-3 border-t border-stone-100 space-y-2">
          <div>
            <label class="block text-[10px] font-bold text-emerald-800 uppercase tracking-wider mb-1">➕ Make 2+ Dishes on ${d.key} (Combines on Grocery List):</label>
            <button type="button" onclick="openRecipePicker('add', '${escapedKey}', '${escapedKey}')" class="w-full text-left text-xs font-semibold rounded-xl border border-emerald-300 bg-emerald-50/60 hover:border-emerald-500 px-3 py-2 text-emerald-950 flex items-center justify-between gap-2 transition">
              <span class="truncate">🔍 Search &amp; add another dish to ${escapeHtml(d.key)}...</span>
              <span class="text-xs opacity-70 shrink-0">▾</span>
            </button>
          </div>
          <div>
            <label class="block text-[10px] font-semibold text-stone-400 uppercase tracking-wider mb-1">Or Replace First Dish on ${d.key}:</label>
            <button type="button" onclick="openRecipePicker('replace', '${escapedKey}', '${escapedKey}', '${primaryRecipe ? primaryRecipe.id : ""}')" class="w-full text-left text-xs font-semibold rounded-xl border border-stone-200 bg-stone-50 hover:border-[#B85028] px-3 py-2 text-stone-700 flex items-center justify-between gap-2 transition">
              <span class="truncate">🔍 ${primaryRecipe ? escapeHtml(primaryRecipe.title) : `Choose dish for ${escapeHtml(d.key)}`}</span>
              <span class="text-xs opacity-60 shrink-0">▾</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join("");

  const profile = getActiveProfile();
  const d = getActiveDietary();
  const isDawn = profile.id === "dawn";
  const dietLabels = [];
  if (d.glutenFree && d.dairyFree) dietLabels.push("100% GF & DF");
  else {
    if (d.glutenFree) dietLabels.push("Gluten-Free");
    if (d.dairyFree) dietLabels.push("Dairy-Free");
  }
  if (d.noSourCream) dietLabels.push("No Sour Cream");
  if (d.vegetarian) dietLabels.push("Vegetarian");
  if (d.noSeafood) dietLabels.push("No Seafood");
  if (d.nutFree) dietLabels.push("Nut-Free");
  if (d.lowCarb) dietLabels.push("Low-Carb");

  const boardSwitcherPillsHtml = allBoards.map(b => {
    const isActive = b.id === activeBoard.id;
    const isXmas = b.id === "christmas" || b.isHolidayBoard;
    const isCustomBoard = b.id !== "weekly" && b.id !== "christmas" && b.id !== "next-week";
    return `
      <div class="inline-flex items-center rounded-xl border transition ${
        isActive
          ? (isXmas ? "bg-emerald-600 border-emerald-400 text-white shadow-xs" : "bg-white text-[#33415C] border-white shadow-xs")
          : (isXmas ? "bg-emerald-950/60 hover:bg-emerald-800/80 text-emerald-200 border-emerald-500/40" : "bg-white/10 hover:bg-white/20 text-slate-200 border-white/15")
      }">
        <button type="button" onclick="switchPlanBoard('${escapeHtml(b.id)}')" class="text-xs font-extrabold px-3 py-1.5 flex items-center gap-1 cursor-pointer">
          <span>${b.emoji || "📋"}</span>
          <span>${escapeHtml(b.name)}</span>
          ${b.id === "christmas" && holidayRecipes.length > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20">${holidayRecipes.length}</span>` : ""}
        </button>
        ${isCustomBoard ? `
          <button type="button" onclick="event.stopPropagation(); deleteCustomBoardById('${escapeHtml(b.id)}')" title="Delete &quot;${escapeHtml(b.name)}&quot; board" class="text-[11px] font-extrabold pr-2.5 pl-1 py-1.5 opacity-75 hover:opacity-100 hover:text-red-300 transition cursor-pointer">✕</button>
        ` : ""}
      </div>
    `;
  }).join("");

  // Collapsible Holiday Shortlist / Contenders Tray (shown on Holiday Boards or when Christmas Plan is active & recipes are tagged 🎄 Holiday)
  const showShortlistTray = isHolidayBoard || (!isPlanBoardHidden("christmas") && holidayRecipes.length > 0);
  const shortlistTrayHtml = showShortlistTray ? `
    <div class="bg-gradient-to-r from-emerald-950 via-emerald-900 to-[#33415C] text-white rounded-2xl p-4 mb-4 shadow-sm border border-emerald-700/60">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500 text-stone-950">🎄 Holiday Shortlist & Contenders (${holidayRecipes.length})</span>
          <span class="text-xs text-emerald-100">
            ${holidayRecipes.length > 0
              ? "Recipes tagged 🎄 Holiday wait here until you assign your winners to a day/slot below (only assigned dishes go to the Grocery List!)."
              : "Tap 🎄 + Holiday on any recipe in your Recipe Box to collect your Christmas contenders here!"}
          </span>
        </div>
        <div class="flex items-center gap-2">
          ${activeBoard.id !== "christmas" ? `
            <button type="button" onclick="switchPlanBoard('christmas')" class="text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-stone-950 px-3 py-1.5 rounded-xl transition">
              🎄 Open Christmas Plan →
            </button>
          ` : `
            <button type="button" onclick="addCustomSlotToActiveBoard()" class="text-xs font-bold bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 rounded-xl border border-white/20 transition">
              ➕ Add Holiday Slot
            </button>
          `}
          <button type="button" onclick="state.showHolidayShortlist = !state.showHolidayShortlist; renderApp();" class="text-xs font-bold bg-white/10 hover:bg-white/20 text-emerald-100 px-3 py-1.5 rounded-xl border border-white/15">
            ${state.showHolidayShortlist ? "Hide Tray ▲" : "Show Contenders ▼"}
          </button>
        </div>
      </div>

      ${state.showHolidayShortlist ? (
        holidayRecipes.length === 0 ? `
          <div class="mt-3 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
            <span>No recipes tagged 🎄 Holiday yet. Go to <strong>📚 Recipes</strong> and tap <strong>🎄 + Holiday</strong> on any dishes Dawn is considering!</span>
            <button type="button" onclick="switchTab('converter')" class="bg-white text-emerald-950 font-extrabold px-3.5 py-1.5 rounded-xl">📚 Browse Recipe Box →</button>
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-3 pt-3 border-t border-white/15">
            ${holidayRecipes.map(hr => {
              const targetSlots = isHolidayBoard ? activeSlots : (state.planBoards?.christmas?.slots || DEFAULT_CHRISTMAS_SLOTS);
              const targetBoardId = isHolidayBoard ? activeBoard.id : "christmas";
              const assignedOn = targetSlots.filter(s => getDayRecipeIds(s.key, targetBoardId).includes(hr.id)).map(s => s.key);
              return `
                <div class="bg-white/95 text-stone-900 rounded-xl p-3 border border-emerald-200 flex flex-col justify-between gap-2">
                  <div>
                    <div class="flex items-start justify-between gap-2">
                      <button type="button" onclick="openRecipeModal('${hr.id}')" class="text-left font-extrabold text-xs sm:text-sm text-[#33415C] hover:text-[#B85028] leading-snug">${hr.title}</button>
                      <button type="button" onclick="toggleHolidayTag('${hr.id}')" title="Remove from Holiday Shortlist" class="text-[11px] text-stone-400 hover:text-red-600 font-bold px-1">✕</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-stone-500">
                      <span>⏱️ ${hr.prepTime}</span>
                      ${assignedOn.length > 0
                        ? `<span class="bg-emerald-100 text-emerald-900 font-extrabold px-2 py-0.5 rounded-full">✓ On ${assignedOn.join(", ")}</span>`
                        : `<span class="bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-full">📌 Contender (Not in Grocery List yet)</span>`
                      }
                    </div>
                  </div>
                  <div class="flex items-center gap-1.5 pt-1 border-t border-stone-100">
                    <select onchange="if(this.value){ addDayRecipe(this.value, '${hr.id}'); this.value=''; }" class="flex-1 text-xs font-bold rounded-lg border border-emerald-300 bg-emerald-50/70 px-2 py-1.5 text-emerald-950">
                      <option value="">+ Assign to ${isHolidayBoard ? activeBoard.name : "Christmas"} Slot...</option>
                      ${targetSlots.map(s => `<option value="${escapeHtml(targetBoardId + "::" + s.key)}">${escapeHtml(s.key)}${getDayRecipeIds(s.key, targetBoardId).includes(hr.id) ? " (✓ Added)" : ""}</option>`).join("")}
                    </select>
                    <button type="button" onclick="openRecipeModal('${hr.id}')" class="text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 px-2.5 py-1.5 rounded-lg">View</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `
      ) : ""}
    </div>
  ` : "";

  const cleanTimelineTxt = (v, fb = "") => String(v || fb).replace(/\uFFFD+/g, "").replace(/\s{2,}/g, " ").trim();
  const activeTimeline = activeBoard.timeline;
  const timelineCardHtml = activeTimeline ? `
    <div class="bg-white rounded-3xl border-2 border-[#B85028] p-5 mb-5 shadow-md">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-200">
        <div>
          <span class="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fdf4f0] text-[#B85028]">⏰ Master Holiday Cooking & Oven Coordinator</span>
          <h3 class="text-lg sm:text-xl font-extrabold text-[#33415C] mt-1">${escapeHtml(cleanTimelineTxt(activeTimeline.title, `${activeBoard.name} Reverse Countdown Game Plan`))}</h3>
          ${activeTimeline.ovenStrategy ? `<p class="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 mt-1.5">🔥 <strong>Oven & Temp Strategy:</strong> ${escapeHtml(cleanTimelineTxt(activeTimeline.ovenStrategy))}</p>` : ""}
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="printHolidayGamePlan()" class="text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-800 px-3 py-1.5 rounded-xl">🖨️ Print Schedule</button>
          <button type="button" onclick="buildHolidayGamePlan()" class="text-xs font-bold bg-[#fdf4f0] hover:bg-amber-100 text-[#B85028] px-3 py-1.5 rounded-xl">↻ Rebuild</button>
          <button type="button" onclick="clearHolidayGamePlan()" class="text-xs font-bold text-stone-400 hover:text-red-600 px-2 py-1.5">✕ Close</button>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-4">
        ${(activeTimeline.phases || []).map(phase => `
          <div class="bg-slate-50 rounded-2xl border border-slate-200 p-3.5">
            <div class="font-extrabold text-xs sm:text-sm text-[#33415C] pb-2 mb-2 border-b border-slate-200">${escapeHtml(cleanTimelineTxt(phase.phaseTitle, "Prep Window"))}</div>
            <ul class="space-y-2 text-xs text-stone-700">
              ${(phase.tasks || []).map(t => {
                const whoClean = cleanTimelineTxt(t.who);
                return `
                <li class="bg-white rounded-xl p-2.5 border border-stone-200/80 shadow-2xs">
                  <div class="font-bold text-[#B85028]">${escapeHtml(cleanTimelineTxt(t.dish, "Kitchen Task"))}${whoClean ? ` <span class="text-[#33415C]">(${escapeHtml(whoClean)})</span>` : ""}</div>
                  <div class="mt-0.5 leading-relaxed">${escapeHtml(cleanTimelineTxt(t.instruction))}</div>
                </li>
              `;
              }).join("")}
            </ul>
          </div>
        `).join("")}
      </div>
    </div>
  ` : "";

  const viewMode = state.plannerViewMode === "calendar" ? "calendar" : "board";

  return `
    <!-- Minimal Compact Action & Summary Bar with Menu Board & Calendar Switcher -->
    <div class="bg-gradient-to-r from-[#33415C] via-[#2a364d] to-slate-800 text-white rounded-2xl px-4 py-3 mb-4 shadow-sm space-y-2.5">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <h2 class="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap">
            ${viewMode === "calendar" ? "📆 Meal Calendar" : `${activeBoard.emoji || "📅"} ${activeBoard.id === "weekly" ? (isDawn ? "Weekly Dinner Plan" : `${profile.name} Plan`) : escapeHtml(activeBoard.name)}`}
          </h2>
          <div class="inline-flex rounded-xl bg-white/10 p-0.5 border border-white/15">
            <button type="button" onclick="setPlannerViewMode('board')" class="text-xs font-extrabold px-2.5 py-1 rounded-lg transition ${viewMode === 'board' ? 'bg-white text-[#33415C] shadow-xs' : 'text-slate-200 hover:text-white'}">📋 Board View</button>
            <button type="button" onclick="setPlannerViewMode('calendar')" class="text-xs font-extrabold px-2.5 py-1 rounded-lg transition ${viewMode === 'calendar' ? 'bg-white text-[#33415C] shadow-xs' : 'text-slate-200 hover:text-white'}">📆 Calendar</button>
          </div>
          ${viewMode === "board" ? `
            <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span class="bg-white/10 px-2.5 py-0.5 rounded-full"><strong>${plannedCount}</strong> ${plannedCount === 1 ? "Dish" : "Dishes"}</span>
            </div>
          ` : ""}
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          ${viewMode === "board" ? `
            <button type="button" onclick="buildHolidayGamePlan()" ${state.isBuildingHolidayTimeline ? "disabled" : ""} title="Have Gemini coordinate oven temperatures, make-ahead steps, and countdown timing for all dishes on this board!" class="bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-stone-950 font-extrabold text-xs px-3 py-1.5 rounded-xl shadow-xs transition flex items-center gap-1">
              ${state.isBuildingHolidayTimeline ? "⏳ Building Game Plan..." : "⏰ Build Cooking Game Plan"}
            </button>
            ${isBarEnabled() ? `
              <button type="button" onclick="suggestDrinkPairing(null)" ${drinkPairingStore.isLoading && drinkPairingStore.targetKey === "board" ? "disabled" : ""} title="Suggest wine, cocktail & mocktail pairings for this menu" class="bg-rose-700 hover:bg-rose-600 disabled:opacity-60 text-white font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition flex items-center gap-1">
                ${drinkPairingStore.isLoading && drinkPairingStore.targetKey === "board" ? "⏳ Pairing..." : "🍷 Pair Drinks"}
              </button>
            ` : ""}
            ${activeBoard.id === "weekly" || !isHolidayBoard ? `
              ${isAutoPlanButtonsEnabled(profile) ? `
                <button onclick="autoPlanWeek('family-regulars')" class="bg-[#B85028] hover:bg-[#9e4320] text-white font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition flex items-center gap-1">
                  ❤️ ${isDawn ? "Regulars Week" : "Favorites Week"}
                </button>
                <button onclick="autoPlanWeek('exam-week')" class="bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition flex items-center gap-1">
                  ⚡ ${isDawn ? "Busy Week" : "Quick Week"}
                </button>
              ` : ""}
              ${lastAutoPlanSnapshot ? `
                <button type="button" onclick="undoLastAutoPlan()" class="bg-white/20 hover:bg-white/30 text-amber-200 font-extrabold text-xs px-3 py-1.5 rounded-xl border border-amber-300/50 transition flex items-center gap-1">
                  ↩️ Undo Auto-Plan
                </button>
              ` : ""}
            ` : `
              <button onclick="addCustomSlotToActiveBoard()" class="bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition flex items-center gap-1">
                ➕ Add Slot / Day
              </button>
            `}
          ` : ""}
          <button onclick="openDropdownManager()" class="bg-white/15 hover:bg-white/25 text-white font-semibold text-xs px-3 py-1.5 rounded-xl border border-white/20 transition flex items-center gap-1">
            📋 Edit List (${state.recipes.length})
          </button>
        </div>
      </div>

      ${viewMode === "board" ? `
        <!-- Menu Boards Switcher Row (Separate Plans for This Week, Christmas, Next Week, or Custom Events!) -->
        <div class="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-300 mr-1">📋 Menu Boards:</span>
            ${boardSwitcherPillsHtml}
            <button type="button" onclick="createNewPlanBoard()" class="text-xs font-bold px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 border border-amber-300/30 transition">
              + New Event Board
            </button>
          </div>
          <span class="text-[11px] text-slate-300 hidden xl:inline">Switching boards switches your 🛒 Grocery List & 🤝 Prep Tasks automatically!</span>
        </div>
      ` : ""}
    </div>

    ${viewMode === "calendar" ? `
      ${renderCalendarViewInsidePlanner()}
    ` : `
      ${shortlistTrayHtml}
      ${isBarEnabled() && drinkPairingStore.targetKey === "board" && drinkPairingStore.pairing ? renderDrinkPairingCardHtml(drinkPairingStore.pairing) : ""}
      ${timelineCardHtml}
      ${renderFamilyConfigBar()}

      <!-- Plan Slots Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        ${dayCardsHtml}
      </div>
    `}
  `;
}

function renderGroceryView() {
  const profile = getActiveProfile();
  const isDawn = profile.id === "dawn";
  const stores = getActiveStores();
  const viewMode = state.groceryViewMode || "aisle";
  const groups = viewMode === "store" ? buildGroceryByStore() : buildGroceryGroups();
  const pantryMap = state.pantryStaples || {};

  // Separate active shopping items from items marked as "Already in Pantry"
  const activeGroups = {};
  const pantryItems = [];
  Object.entries(groups).forEach(([groupName, items]) => {
    const active = [];
    items.forEach(g => {
      const pKey = String(g.item || "").toLowerCase().trim();
      if (pantryMap[pKey]) {
        pantryItems.push({ ...g, groupName });
      } else {
        active.push(g);
      }
    });
    if (active.length > 0) activeGroups[groupName] = active;
  });

  const groupKeys = viewMode === "store"
    ? stores.filter(s => activeGroups[s] && activeGroups[s].length).concat(Object.keys(activeGroups).filter(k => !stores.includes(k)))
    : Object.keys(activeGroups).sort();

  const activeBoard = getActivePlanBoard();
  const activeSlots = getActivePlanSlots();
  const checkedMap = getActiveCheckedGroceriesMap();
  const safetyTips = [];
  activeSlots.forEach(d => {
    getDayRecipes(d.key).forEach(r => {
      if (r && r.momShoppingTip) {
        safetyTips.push({ day: d.key, title: r.title, tip: r.momShoppingTip });
      }
    });
  });

  const aisleCardsHtml = groupKeys.map(groupName => {
    const items = activeGroups[groupName];
    return `
      <div class="print-grocery-card bg-white rounded-2xl border border-slate-300 border-t-4 border-t-[#B85028] p-5 shadow-sm">
        <div class="print-grocery-card-header flex items-center justify-between gap-2 bg-slate-50/90 -mx-5 -mt-5 px-5 py-3 mb-3 rounded-t-xl border-b border-slate-200">
          <h3 class="font-bold text-[#33415C] text-base flex items-center gap-2">
            <span class="no-print w-2.5 h-2.5 rounded-full bg-[#B85028]"></span>
            ${viewMode === "store" ? `🏪 ${groupName}` : getDisplayAisleName(groupName)}
          </h3>
          <div class="no-print flex items-center gap-1.5">
            ${viewMode === "store" ? `<button onclick="copyStoreListToClipboard('${groupName.replace(/'/g, "\\'")}')" class="text-[11px] font-bold bg-[#fdf4f0] border border-[#B85028]/30 hover:bg-slate-200 text-[#33415C] px-2 py-0.5 rounded-full">📋 Copy</button>` : ""}
            <span class="text-xs font-bold text-[#33415C] bg-white border border-slate-200 px-2.5 py-0.5 rounded-full">${items.length} items</span>
          </div>
        </div>
        <ul class="print-grocery-list space-y-2">
          ${items.map(g => {
            const checked = !!checkedMap[g.key];
            const itemAisle = g.aisle || groupName;
            const assignedStore = getStoreForGroceryItem(g.item, itemAisle);
            const escapedItem = g.item.replace(/'/g, "\\'");
            return `
              <li class="flex items-start justify-between gap-2 p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-slate-50 transition ${checked ? "opacity-50 bg-slate-100" : ""}">
                <label class="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                  <input type="checkbox" ${checked ? "checked" : ""} onchange="toggleGroceryCheck('${g.key.replace(/'/g, "\\'")}')" class="mt-1 w-4 h-4 rounded text-[#B85028] focus:ring-[#B85028]" />
                  <div class="text-sm min-w-0 flex-1">
                    <div class="no-print flex flex-wrap items-baseline gap-1.5 ${checked ? "line-through" : ""}">
                      <span class="inline-block font-extrabold text-[#B85028] bg-[#fdf4f0] border border-[#B85028]/30 px-2 py-0.5 rounded-lg text-xs" title="Breakdown: ${escapeHtml(g.amounts.join(" + "))}">${escapeHtml(summarizeGroceryAmounts(g.amounts) || g.amounts.join(" + "))}</span>
                      <span class="font-bold text-stone-900">${g.item}</span>
                    </div>
                    <div class="hidden print-inline-row ${checked ? "line-through" : ""}">
                      <span class="print-grocery-item-name">${escapeHtml(cleanPrintGroceryName(g.item))}</span>
                      <span class="print-grocery-qty"> — ${escapeHtml(summarizeGroceryAmounts(g.amounts) || formatCompactPrintAmounts(g.amounts))}</span>
                    </div>
                    ${viewMode === "store" ? `<div class="print-grocery-note text-[11px] text-stone-400 mt-0.5">📍 ${itemAisle}</div>` : ""}
                    ${g.notes.length ? `
                      <div class="print-grocery-note inline-block mt-1 px-2 py-0.5 rounded bg-amber-50/90 border border-amber-200 text-[11px] font-semibold text-amber-950">
                        🔄 ${g.notes.join(" • ")}
                      </div>
                    ` : ""}
                  </div>
                </label>
                <div class="no-print flex items-center gap-1 shrink-0">
                  <button onclick="togglePantryStaple('${escapedItem}')" title="Mark as Already in Pantry" class="text-[11px] bg-stone-100 hover:bg-amber-100 text-stone-600 hover:text-amber-900 px-1.5 py-1 rounded-lg transition">🏠</button>
                  <select onchange="setItemStoreOverride('${escapedItem}', this.value)" title="Assign preferred store" class="text-[11px] font-semibold rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#33415C] px-1.5 py-1 cursor-pointer">
                    ${stores.map(s => `<option value="${s}" ${assignedStore === s ? "selected" : ""}>${s}</option>`).join("")}
                  </select>
                  ${g.isCustom ? `
                    <button onclick="removeCustomGrocery('${g.customId}')" class="text-xs text-stone-400 hover:text-red-600 px-1 py-0.5">✕</button>
                  ` : ""}
                </div>
              </li>
            `;
          }).join("")}
        </ul>
      </div>
    `;
  }).join("");

  const pantrySectionHtml = pantryItems.length > 0 ? `
    <div class="no-print mt-6 bg-white rounded-2xl border border-stone-200 p-5 shadow-sm">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h3 class="font-bold text-stone-900 text-sm flex items-center gap-2">
            <span>🏠</span> Already in Pantry / Check Before Buying (${pantryItems.length})
          </h3>
          <p class="text-xs text-stone-500 mt-0.5">Hidden from your active store list so you don't re-buy spices & staples you already own.</p>
        </div>
        <button onclick="state.showPantrySection = !state.showPantrySection; renderApp();" class="text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-1.5 rounded-xl">
          ${state.showPantrySection ? "Hide Pantry Items" : "Show Pantry Items"}
        </button>
      </div>
      ${state.showPantrySection ? `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-4 pt-3 border-t border-stone-100">
          ${pantryItems.map(g => `
            <div class="flex items-center justify-between gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs">
              <div class="min-w-0">
                <div class="font-semibold text-stone-800 truncate">${g.item}</div>
                <div class="text-[11px] text-stone-500">Recipe needs: ${g.amounts.join(" + ")}</div>
              </div>
              <button onclick="togglePantryStaple('${g.item.replace(/'/g, "\\'")}')" class="shrink-0 text-[11px] font-bold bg-white border border-stone-300 hover:bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg">
                + Buy This Week
              </button>
            </div>
          `).join("")}
        </div>
      ` : ""}
    </div>
  ` : "";

  return `
    <div class="no-print bg-gradient-to-r from-[#33415C] via-[#2a364d] to-slate-800 text-white rounded-2xl px-4 py-3 mb-4 shadow-sm">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <h2 class="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap">
            🛒 ${activeBoard.id === "weekly" ? (isDawn ? "Grocery List" : `${profile.name} Grocery List`) : `${activeBoard.emoji || "🎄"} ${activeBoard.name} Grocery List`}
          </h2>
          <select onchange="switchPlanBoard(this.value)" title="Switch which Menu Board's Grocery List you are viewing" class="text-xs font-extrabold rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 px-2.5 py-1 cursor-pointer">
            ${getAllPlanBoardsList().map(b => `<option value="${escapeHtml(b.id)}" class="text-stone-900" ${b.id === activeBoard.id ? "selected" : ""}>${escapeHtml(b.emoji || "📋")} ${escapeHtml(b.name)}</option>`).join("")}
          </select>
          <span class="bg-white/10 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-200">🏪 ${stores.join(", ")}</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <div class="inline-flex rounded-xl bg-white/10 p-0.5 border border-white/15" title="Switch between Full Meal Plan groceries and Quick Custom List only">
            <button type="button" onclick="setGroceryListMode('plan')" class="text-xs font-bold px-2.5 py-1 rounded-lg transition ${state.groceryListMode !== 'custom' ? 'bg-white text-[#33415C] shadow-xs' : 'text-slate-200 hover:text-white'}">📋 Plan + Custom</button>
            <button type="button" onclick="setGroceryListMode('custom')" class="text-xs font-bold px-2.5 py-1 rounded-lg transition ${state.groceryListMode === 'custom' ? 'bg-white text-[#33415C] shadow-xs' : 'text-slate-200 hover:text-white'}">📝 Quick List Only</button>
          </div>
          <div class="inline-flex rounded-xl bg-white/10 p-0.5 border border-white/15">
            <button onclick="setGroceryViewMode('aisle')" class="text-xs font-bold px-2.5 py-1 rounded-lg transition ${viewMode === 'aisle' ? 'bg-white text-[#33415C] shadow-xs' : 'text-slate-200 hover:text-white'}">📍 By Aisle</button>
            <button onclick="setGroceryViewMode('store')" class="text-xs font-bold px-2.5 py-1 rounded-lg transition ${viewMode === 'store' ? 'bg-white text-[#33415C] shadow-xs' : 'text-slate-200 hover:text-white'}">🏪 By Store</button>
          </div>
          <button onclick="toggleWakeLock()" title="Keep phone screen lit while shopping" class="text-xs font-bold px-2.5 py-1.5 rounded-xl border transition ${wakeLockState.active ? 'bg-amber-300 border-amber-400 text-stone-950' : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'}">
            ${wakeLockState.active ? "☀️ Awake: ON" : "☀️ Keep Awake"}
          </button>
          <button onclick="copyGroceryListToClipboard()" class="bg-[#B85028] hover:bg-[#9e4320] text-white font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition">
            📋 Copy
          </button>
          <button onclick="printGroceryList()" class="bg-white/15 hover:bg-white/25 text-white font-semibold text-xs px-3 py-1.5 rounded-xl border border-white/20 transition">
            🖨️ Print
          </button>
          <button onclick="clearCheckedGroceries()" class="bg-white/10 hover:bg-white/20 text-slate-200 font-semibold text-xs px-2.5 py-1.5 rounded-xl border border-white/15 transition">
            Reset
          </button>
          <button type="button" onclick="state.showGroceryTools = !state.showGroceryTools; renderApp();" class="text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/20 text-white px-3 py-1.5 rounded-xl transition">
            ${state.showGroceryTools ? "▲ Hide Tools" : "➕ Add Item / Swaps ▼"}
          </button>
        </div>
      </div>
    </div>

    ${state.showGroceryTools || state.groceryListMode === "custom" ? `
      <div class="no-print bg-white rounded-2xl border border-slate-300 border-l-4 border-l-[#33415C] px-4 py-3.5 mb-4 shadow-sm space-y-3">
          ${state.groceryListMode !== "custom" ? `
          <!-- Quick Allergy & Swap Toggle Bar on Grocery List -->
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-bold text-stone-600">🔄 Dietary Swaps (click to switch between Swaps & Original Ingredients):</span>
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="toggleDietaryRule('glutenFree')" class="text-xs font-extrabold px-3 py-1.5 rounded-xl border transition ${getActiveDietary().glutenFree ? 'bg-emerald-600 border-emerald-700 text-white' : 'bg-stone-100 border-stone-300 text-stone-700 hover:bg-stone-200'}">
                🌾 Gluten-Free: ${getActiveDietary().glutenFree ? "ON" : "OFF (Original)"}
              </button>
              <button type="button" onclick="toggleDietaryRule('dairyFree')" class="text-xs font-extrabold px-3 py-1.5 rounded-xl border transition ${getActiveDietary().dairyFree ? 'bg-emerald-600 border-emerald-700 text-white' : 'bg-stone-100 border-stone-300 text-stone-700 hover:bg-stone-200'}">
                🥛 Dairy-Free: ${getActiveDietary().dairyFree ? "ON" : "OFF (Original)"}
              </button>
              <button type="button" onclick="toggleDietaryRule('noSourCream')" class="text-xs font-extrabold px-3 py-1.5 rounded-xl border transition ${getActiveDietary().noSourCream ? 'bg-[#33415C] border-slate-700 text-white' : 'bg-stone-100 border-stone-300 text-stone-700 hover:bg-stone-200'}">
                🚫 No Sour Cream: ${getActiveDietary().noSourCream ? "ON" : "OFF"}
              </button>
            </div>
          </div>
          ` : `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-[#33415C]">📝 Quick Custom Grocery List <span class="font-normal text-stone-500">— Showing only your custom items (automated meal-plan groceries are hidden)</span></span>
          </div>
          `}

          <!-- Add Extra Item Form -->
          <form onsubmit="addCustomGroceryItem(event)" class="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input id="custom-grocery-item" type="text" placeholder="Add extra item (e.g. Unsweetened oat milk, GF pretzels, Fruit)..." class="sm:col-span-2 text-sm rounded-xl border border-stone-300 px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#B85028]" />
            <input id="custom-grocery-amount" type="text" placeholder="Qty (e.g. 2 packs)" class="text-sm rounded-xl border border-stone-300 px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#B85028]" />
            <div class="flex gap-2">
              <select id="custom-grocery-aisle" class="flex-1 text-sm rounded-xl border border-stone-300 px-2.5 py-2 bg-stone-50">
                <option value="Produce">Produce</option>
                <option value="Meat & Poultry">Meat & Poultry</option>
                <option value="Seafood">Seafood</option>
                <option value="Dairy & Plant Alternatives">${getDisplayAisleName("Dairy & Plant Alternatives")}</option>
                <option value="Pantry & Baking">Pantry & Baking</option>
                <option value="Grains & Pasta">Grains & Pasta</option>
                <option value="Canned Goods">Canned Goods</option>
                <option value="Snacks">Snacks</option>
                ${isBarEnabled() ? `<option value="🍷 Wine, Beer & Spirits">🍷 Wine, Beer & Spirits</option>` : ""}
              </select>
              <button type="submit" class="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm px-4 py-2 rounded-xl shrink-0">+ Add</button>
            </div>
          </form>
        </div>
      ` : ""}

    <!-- Collapsible Label-Checking Cheat Sheet (Collapsed by default so Shopping List is immediate!) -->
    ${state.groceryListMode !== "custom" && safetyTips.length > 0 ? `
      <div class="no-print bg-[#fdf4f0] border border-[#e6bfb0] border-l-4 border-l-[#B85028] rounded-2xl px-4 py-3 mb-5 shadow-2xs">
        <div class="flex items-center justify-between gap-3 cursor-pointer" onclick="state.showLabelGuide = !state.showLabelGuide; renderApp();">
          <h3 class="font-bold text-[#33415C] text-xs sm:text-sm flex items-center gap-2">
            <span>🛡️</span> ${isDawn ? "Hidden Gluten & Dairy Label Guide for This Week's Meals" : "Ingredient & Swap Notes for This Week's Meals"} (${safetyTips.length})
          </h3>
          <button type="button" class="text-xs font-bold bg-white border border-slate-200 hover:bg-slate-100 text-[#33415C] px-3 py-1 rounded-xl shrink-0">
            ${state.showLabelGuide ? "Hide Guide ▲" : "Show Guide ▼"}
          </button>
        </div>
        ${state.showLabelGuide ? `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-200/80">
            ${safetyTips.map(st => `
              <div class="bg-white/90 rounded-xl p-3 border border-slate-200/80 text-xs">
                <span class="font-bold text-[#33415C]">${st.day} (${st.title}):</span>
                <p class="text-stone-700 mt-0.5">${st.tip}</p>
              </div>
            `).join("")}
          </div>
        ` : ""}
      </div>
    ` : ""}

    <!-- Aisles Grid -->
    ${groupKeys.length === 0 ? `
      <div class="bg-white rounded-2xl border-2 border-dashed border-stone-300 p-8 text-center">
        <div class="text-3xl mb-2">📝</div>
        <h3 class="text-base font-extrabold text-stone-800">${state.groceryListMode === "custom" ? "Your Quick List is Empty" : "No Grocery Items Yet"}</h3>
        <p class="text-xs sm:text-sm text-stone-500 mt-1 max-w-md mx-auto">
          ${state.groceryListMode === "custom"
            ? "Add items above for a fast grocery run—your planned meals are safely tucked away under <strong>📋 Plan + Custom</strong> whenever you need them."
            : "Add meals to your Weekly Plan or add custom items above to start your list!"}
        </p>
      </div>
    ` : `
      <div class="print-grocery-grid grid grid-cols-1 min-[600px]:grid-cols-3 gap-3 md:gap-5">
        ${aisleCardsHtml}
      </div>
    `}
    ${pantrySectionHtml}
  `;
}

function renderHelpersView() {
  const activeBoard = getActivePlanBoard();
  const activeSlots = getActivePlanSlots();
  const helpersMap = getActiveCheckedHelpersMap();
  const rowsHtml = activeSlots.map(d => {
    const dayRecipes = getDayRecipes(d.key);
    if (dayRecipes.length === 0) {
      return `
        <div class="bg-white rounded-2xl border border-stone-200 p-4 flex items-center justify-between">
          <div>
            <span class="font-bold text-stone-800">${d.key}:</span>
            <span class="text-sm text-stone-500 ml-2">🥡 No dishes scheduled — No prep needed!</span>
          </div>
        </div>
      `;
    }

    return dayRecipes.map((r, rIdx) => {
      const dishChef = getDishAssignee(d.key, r.id);
      return `
      <div class="bg-white rounded-2xl border border-slate-300 border-l-4 border-l-[#33415C] p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-stone-100">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-1 rounded-full bg-[#33415C] text-white text-xs font-bold">${d.key}${dayRecipes.length > 1 ? ` (#${rIdx + 1})` : ""}</span>
            <strong class="text-stone-900 text-base">${r.title}</strong>
            <span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950">Chef: ${escapeHtml(dishChef)}</span>
          </div>
          <span class="text-xs font-semibold text-stone-500">${r.energyLabel}</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${(r.helperTasks || []).map((ht, idx) => {
            const checkKey = `${d.key}::${r.id}::${idx}`;
            const isDone = !!(helpersMap[checkKey] || helpersMap[`${d.key}::${idx}`]);
            const escapedCheckKey = checkKey.replace(/'/g, "\\'");
            return `
              <label class="flex items-start gap-3 p-3 rounded-xl border ${isDone ? "bg-emerald-50/50 border-emerald-200 opacity-60" : "bg-stone-50 border-stone-200"} cursor-pointer hover:border-[#B85028] transition">
                <input type="checkbox" ${isDone ? "checked" : ""} onchange="toggleHelperCheck('${escapedCheckKey}')" class="mt-1 w-4 h-4 rounded text-emerald-700" />
                <div class="text-xs">
                  <span class="inline-block font-bold px-2 py-0.5 rounded bg-[#fdf4f0] text-[#33415C] mb-1">👤 ${ht.assignee}</span>
                  <p class="text-stone-800 text-sm font-medium ${isDone ? "line-through" : ""}">${ht.task}</p>
                </div>
              </label>
            `;
          }).join("")}
        </div>
      </div>
    `;
    }).join("");
  }).join("");

  return `
    <div class="no-print bg-gradient-to-r from-[#33415C] via-[#2a364d] to-slate-800 text-white rounded-2xl px-4 py-3 mb-4 shadow-sm">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <h2 class="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap">🤝 Family Prep Tasks (${escapeHtml(activeBoard.name)})</h2>
          <select onchange="switchPlanBoard(this.value)" class="text-xs font-extrabold rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 px-2.5 py-1 cursor-pointer">
            ${getAllPlanBoardsList().map(b => `<option value="${escapeHtml(b.id)}" class="text-stone-900" ${b.id === activeBoard.id ? "selected" : ""}>${escapeHtml(b.emoji || "📋")} ${escapeHtml(b.name)}</option>`).join("")}
          </select>
          <span class="bg-white/10 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">⚡ 10-Min Early Prep</span>
        </div>
        <p class="text-xs text-slate-200">
          Quick daytime prep steps so meals practically cook themselves.
        </p>
      </div>
    </div>

    <div class="space-y-4">
      ${rowsHtml}
    </div>
  `;
}

function matchesCategoryFilter(r, cat) {
  if (!cat || cat === "all") return true;
  if (r && r.customType) {
    return r.customType === cat;
  }
  const titleCat = `${r.title || ""} ${r.category || ""} ${r.energyLabel || ""}`.toLowerCase();
  const text = `${titleCat} ${(r.ingredients || []).map(i => i.item || "").join(" ")}`.toLowerCase();
  if (cat === "drinks") {
    if (/\b(salad|cake|bundt|pie|cookie|brownie|soup|chili|pasta|chicken|beef|steak|pork|sausage|meatloaf|sub|sandwich|bowl|casserole|taco|burger|salmon|shrimp|dip|glaze|sauce|marinade)\b/.test(titleCat)) return false;
    if (/\b(cocktail|mocktail|margarita|sangria|punch|spritz|martini|mojito|mimosa|bellini|eggnog|toddy|mulled|paloma|negroni|old fashioned|manhattan|daiquiri|cosmo|cosmopolitan|aperol|prosecco|champagne|bourbon|whiskey|whisky|vodka|tequila|gin|rum|mule|fizz|sour|smash|colada|mai tai|white russian|wassail|coquito|cider|lemonade|refresher|jingle juice|spiked|boozy|drink|beverage|cooler|julep|highball|bloody mary|lemon drop|irish coffee|hot chocolate)\b/.test(titleCat)) return true;
    // Also detect cocktails with festive/creative names by checking for spirits/liqueurs in ingredients (excluding vinegars)
    return (r.ingredients || []).some(i => {
      const it = String(i.item || "").toLowerCase();
      if (/vinegar/.test(it)) return false;
      return /\b(vodka|tequila|mezcal|gin|bourbon|whiskey|whisky|scotch|dark rum|white rum|spiced rum|\brum\b|prosecco|champagne|sparkling wine|red wine|white wine|ros[eé]|liqueur|triple sec|cointreau|kahlua|baileys|amaretto|aperol|campari|vermouth|bitters|schnapps|grenadine|margarita mix)\b/.test(it);
    });
  }
  if (cat === "chicken") return /\bchicken\b/.test(text);
  if (cat === "beef") return /\b(beef|steak|sirloin|chuck|meatball|meatloaf|brisket|roast|burger|burgers)\b/.test(text);
  if (cat === "pork") return /\b(pork|sausage|bacon|ham|pepperoni|salami)\b/.test(text);
  if (cat === "seafood") return /\b(salmon|shrimp|fish|cod|tilapia|tuna|crab|scallop|seafood)\b/.test(text);
  if (cat === "pasta") return /\b(pasta|spaghetti|penne|rotini|noodle|tagliatelle|lasagna|alfredo|orzo|macaroni)\b/.test(text);
  if (cat === "soup") return /\b(soup|chili|stew|chowder|gumbo)\b/.test(text);
  if (cat === "salad") return /\b(salad|bowl|taco|slaw)\b/.test(text);
  if (cat === "dessert") return /\b(dessert|cake|bundt|cookie|brownie|pie|tart|cobbler|crisp|pudding|fudge|frosting|icing|cupcake|muffin|sweet treat|chocolate|cinnamon roll)\b/.test(text);
  if (cat === "vegetarian") return !/\b(chicken|beef|steak|sirloin|chuck|pork|sausage|bacon|ham|turkey|salmon|shrimp|fish|cod|tilapia|tuna|crab|scallop|meatball|meatloaf|pepperoni|salami)\b/.test(text);
  if (String(cat).startsWith("custom:")) {
    const slug = String(cat).slice(7);
    const words = slug.split("-").filter(Boolean);
    if (/breakfast|brunch/.test(slug)) return /\b(breakfast|brunch|pancake|waffle|egg|omelet|frittata|bacon|hashbrown|oatmeal|muffin|french toast|sausage gravy|biscuit)\b/.test(text);
    if (/mexican|tex-mex|taco/.test(slug)) return /\b(mexican|taco|enchilada|fajita|quesadilla|burrito|salsa|guacamole|carnitas|cilantro|jalapeno|nachos|tamale)\b/.test(text);
    if (/pizza|flatbread/.test(slug)) return /\b(pizza|flatbread|calzone|stromboli|margherita|pepperoni)\b/.test(text);
    if (/burger|sandwich|sub|wrap/.test(slug)) return /\b(burger|sandwich|sub|panini|wrap|slider|hoagie|melt|club|blt)\b/.test(text);
    if (/appetizer|starter|dip|snack/.test(slug)) return /\b(appetizer|starter|dip|wing|nachos|bruschetta|crostini|meatball|skewer|charcuterie|snack|bite)\b/.test(text);
    if (/bbq|grill|smok/.test(slug)) return /\b(bbq|barbecue|grill|grilled|smoked|brisket|ribs|pulled pork|kebab|skewer)\b/.test(text);
    if (/asian|chinese|thai|japanese|stir/.test(slug)) return /\b(asian|stir[- ]fry|teriyaki|sesame|soy|tamari|ginger|fried rice|ramen|lo mein|pad thai|curry|dumpling)\b/.test(text);
    if (/italian/.test(slug)) return /\b(italian|marinara|parmesan|alfredo|pesto|lasagna|risotto|gnocchi|bolognese|piccata|marsala|caprese)\b/.test(text);
    if (/side/.test(slug)) return /\b(side|mashed|roasted|potato|asparagus|broccoli|green bean|cornbread|roll|biscuit|rice|mac and cheese|coleslaw)\b/.test(text);
    return words.some(w => w.length >= 2 && text.includes(w));
  }
  return true;
}

function updateRecipeSearchQuery(val) {
  state.searchQuery = val;
  if (String(val || "").trim()) {
    state.recipeFilter = "all";
    state.categoryFilter = "all";
    state.sourceFilter = "all";
  }
  renderApp();
  const input = document.getElementById("recipe-box-search");
  if (input) {
    input.focus();
    const len = input.value.length;
    input.setSelectionRange(len, len);
  }
}

function renderOnlineSearchView() {
  const profile = getActiveProfile();
  const todayDayKey = DAYS_OF_WEEK[new Date().getDay()]?.key || "Sunday";
  const dayOptionsHtml = buildPlanTargetSelectOptionsHtml(true);

  const searchResultsHtml = state.onlineSearchResults.map((res, idx) => `
    <div class="bg-white rounded-2xl p-4 border border-stone-300/90 shadow-xs hover:shadow-md hover:border-[#B85028] transition flex flex-col justify-between">
      <div>
        <div class="flex flex-wrap items-center justify-between gap-1.5">
          <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#fdf4f0] text-[#33415C]">${escapeHtml(res.chef || "Chef Recipe")}</span>
          <div class="flex items-center gap-1.5">
            ${res.macros && (res.macros.proteinGrams || res.macros.calories) ? `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">💪 ${res.macros.proteinGrams ? res.macros.proteinGrams + "g P" : ""}${res.macros.proteinGrams && res.macros.calories ? " • " : ""}${res.macros.calories ? res.macros.calories + " cal" : ""}</span>` : ""}
            <span class="text-xs font-semibold text-stone-500">⏱️ ${escapeHtml(res.cookTime || "25 min")}</span>
            <button type="button" onclick="removeOnlineSearchResultByIndex(${idx})" title="Remove this recipe from the batch" class="text-xs font-extrabold bg-red-50 hover:bg-red-100 text-red-700 px-2 py-0.5 rounded-lg transition">✕</button>
          </div>
        </div>
        <h4 class="font-bold text-stone-900 text-sm mt-1.5">${escapeHtml(res.title)}</h4>
        ${res.whyItFits ? `<p class="text-[11px] font-semibold text-[#B85028] bg-[#fdf4f0] border border-[#B85028]/25 rounded-lg px-2 py-1 mt-1">💡 ${escapeHtml(res.whyItFits)}</p>` : ""}
        <p class="text-xs text-stone-600 mt-1 line-clamp-2">
          <strong>Ingredients (${res.ingredients.length}):</strong> ${escapeHtml(res.ingredients.slice(0, 5).join(", "))}${res.ingredients.length > 5 ? "..." : ""}
        </p>
      </div>
      <div class="mt-3 pt-2.5 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <span class="text-[11px] font-semibold text-stone-500">Day:</span>
          <select id="search-day-${idx}" class="text-xs rounded-lg border border-stone-300 bg-stone-50 px-2 py-1 font-semibold">
            <option value="none" selected>📚 Box Only</option>
            ${dayOptionsHtml}
          </select>
        </div>
        <div class="flex gap-1.5">
          <button onclick="importCatalogResultByIndex(${idx}, document.getElementById('search-day-${idx}').value, false)" class="text-xs bg-stone-800 hover:bg-stone-900 text-white font-bold px-2.5 py-1.5 rounded-lg transition">
            + Pull & View
          </button>
          <button onclick="importCatalogResultByIndex(${idx}, document.getElementById('search-day-${idx}').value, true)" class="text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-2.5 py-1.5 rounded-lg transition">
            🛒 Pull & Shop
          </button>
        </div>
      </div>
    </div>
  `).join("");

  return `
    <!-- Uniform Dark Slate Header Bar -->
    <div class="bg-gradient-to-r from-[#33415C] via-[#2a364d] to-slate-800 text-white rounded-2xl px-4 py-3 mb-4 shadow-sm">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <h2 class="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap">🌐 Online Search & Importer</h2>
          <span class="bg-white/10 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-emerald-200">✓ Auto-Converts for ${profile.name}</span>
          <span class="text-[11px] text-slate-200 hidden sm:inline">Instagram Reels, TikTok, Pinterest, Blogs, or Ask ✨ Gemini</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button type="button" onclick="switchTab('converter')" class="bg-[#B85028] hover:bg-[#9e4320] text-white font-bold text-xs px-3.5 py-1.5 rounded-xl shadow-xs transition">
            📚 View Saved Recipes (${state.recipes.length}) →
          </button>
        </div>
      </div>
    </div>

    <div class="bg-white rounded-3xl border border-slate-300 border-l-4 border-l-[#33415C] p-5 sm:p-6 shadow-sm">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <!-- Option 1: Unified Smart Importer (URL, Pasted Caption/Text, or Screenshot) -->
        <form onsubmit="handleImportFromUrl(event)" class="min-w-0 overflow-hidden bg-white rounded-2xl border border-slate-300 border-t-4 border-t-[#B85028] p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div class="bg-slate-50/90 -mx-4 -mt-4 px-4 py-2.5 mb-3 rounded-t-xl border-b border-slate-200 flex items-center justify-between gap-2">
              <label class="block text-xs font-extrabold text-[#33415C] uppercase tracking-wider">
                🔗 Option 1: Import from Link, Text, or Screenshot
              </label>
            </div>
            <div class="space-y-2.5">
              <textarea id="import-url-input" rows="2" oninput="socialImportState.captionText = this.value" placeholder="Paste any website, Pinterest, IG/TikTok link — OR paste copied recipe text / attach a screenshot..." class="w-full min-w-0 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#B85028]">${escapeHtml(socialImportState.captionText || "")}</textarea>

              ${socialImportState.infoBanner ? `
                <div class="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl px-3 py-2 text-xs font-semibold flex items-start justify-between gap-2">
                  <span>💡 ${escapeHtml(socialImportState.infoBanner)}</span>
                  <button type="button" onclick="socialImportState.infoBanner=''; renderApp();" class="text-xs font-bold opacity-60 hover:opacity-100 shrink-0">✕</button>
                </div>
              ` : ""}

              ${socialImportState.imagePreviewUrl ? `
                <div class="flex items-center gap-3 bg-slate-50 rounded-xl p-2 border border-slate-200">
                  <img src="${socialImportState.imagePreviewUrl}" alt="Recipe screenshot" class="h-12 w-12 object-cover rounded-lg border border-stone-200 shrink-0" />
                  <div class="text-xs font-semibold text-stone-700 flex-1 min-w-0 truncate">📸 Screenshot attached &amp; ready</div>
                  <button type="button" onclick="clearSocialScreenshot()" class="text-xs font-bold text-red-700 hover:underline px-2 shrink-0">Remove</button>
                </div>
              ` : ""}

              ${socialImportState.errorMsg ? `
                <div class="bg-red-50 border border-red-200 text-red-800 rounded-xl px-3 py-2 text-xs">
                  ⚠️ ${escapeHtml(socialImportState.errorMsg)}
                </div>
              ` : ""}

              <div class="flex flex-wrap items-center gap-2">
                <label class="cursor-pointer bg-[#fdf4f0] hover:bg-amber-100 border border-[#B85028]/40 text-[#B85028] text-xs font-extrabold px-3 py-2 rounded-xl transition shrink-0" title="Snap a photo of a plated dish or recipe card with your camera">
                  📷 Take Photo
                  <input type="file" accept="image/*" capture="environment" onchange="handleSocialScreenshotSelected(this)" class="hidden" />
                </label>
                <label class="cursor-pointer bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[#33415C] text-xs font-extrabold px-3 py-2 rounded-xl transition shrink-0" title="Choose a screenshot or saved photo from your gallery">
                  🖼️ Screenshot / Gallery
                  <input type="file" accept="image/*" onchange="handleSocialScreenshotSelected(this)" class="hidden" />
                </label>
                <select id="import-url-day" onchange="socialImportState.targetDay = this.value" class="flex-1 min-w-[150px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-stone-800">
                  <option value="none" ${socialImportState.targetDay === "none" ? "selected" : ""}>📚 Recipe Box Only (No Day)</option>
                  ${dayOptionsHtml}
                </select>
                <button type="submit" ${socialImportState.isParsing ? "disabled" : ""} class="bg-[#B85028] hover:bg-[#33415C] disabled:opacity-60 text-white font-extrabold text-xs px-4 py-2 rounded-xl shadow-xs shrink-0 transition">
                  ${socialImportState.isParsing ? "⏳ Extracting..." : "🌐 Pull Recipe"}
                </button>
              </div>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-200/80">
            <p class="text-[11px] text-[#33415C]/75">
              Auto-detects links, pasted captions, or screenshots (even Ctrl+V!) &amp; applies ${profile.name} rules automatically.
            </p>
          </div>
        </form>

        <!-- Option 2: Search Any Chef / Dish OR Ask Gemini Based on Dawn's Plan -->
        <form onsubmit="handleSearchOnlineChefRecipes(event)" class="min-w-0 overflow-hidden bg-white rounded-2xl border border-slate-300 border-t-4 border-t-[#33415C] p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div class="bg-slate-50/90 -mx-4 -mt-4 px-4 py-2.5 mb-3 rounded-t-xl border-b border-slate-200 flex items-center justify-between gap-2">
              <label class="block text-xs font-extrabold text-[#33415C] uppercase tracking-wider">
                🔍 Option 2: Search by Chef / Craving — or ✨ Ask Gemini
              </label>
            </div>
            <div class="space-y-2">
              <input id="online-search-input" type="text" placeholder="Type a craving/chef (or leave blank & click Ask Gemini)..." class="w-full min-w-0 rounded-xl border border-slate-300 bg-slate-50/50 focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#33415C]" />
              <div class="flex flex-wrap items-center gap-2">
                <button type="submit" ${state.isSearchingOnline || state.isAskingGemini ? "disabled" : ""} title="Search real published recipes on the web for an exact match to what you typed" class="bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white font-bold text-xs px-4 py-2 rounded-xl shrink-0 transition">
                  ${state.isSearchingOnline ? "Searching..." : "🔍 Search"}
                </button>
                <button type="button" onclick="handleAskGeminiForRecipes()" ${state.isAskingGemini || state.isSearchingOnline ? "disabled" : ""} title="Have Gemini design custom recipes based on your craving + current weekly selections!" class="bg-gradient-to-r from-[#33415C] to-[#B85028] hover:opacity-95 disabled:opacity-60 text-white font-extrabold text-xs px-4 py-2 rounded-xl shadow-xs shrink-0 transition flex items-center gap-1">
                  ${state.isAskingGemini ? "⏳ Thinking..." : "✨ Ask Gemini"}
                </button>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mt-3 pt-2.5 border-t border-slate-200/80">
            <button type="button" onclick="handleAskGeminiForRecipes('')" ${state.isAskingGemini ? "disabled" : ""} class="text-[11px] bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/40 px-2.5 py-1 rounded-full font-extrabold transition">
              ✨ Suggest Based on Current Plan
            </button>
            ${isBarEnabled() ? `
              <button type="button" onclick="const bp=(getActiveProfile().barPrefs||''); const q=/no\s+mocktails?/i.test(bp)?'crowd-pleasing craft cocktails':'crowd-pleasing cocktails and drinks'; handleAskGeminiForRecipes(q + (bp ? ' (' + bp + ')' : ''));" ${state.isAskingGemini ? "disabled" : ""} class="text-[11px] bg-rose-900 hover:bg-rose-800 text-white border border-rose-500/40 px-2.5 py-1 rounded-full font-extrabold transition">
                ✨🥃 The Gemini Bar
              </button>
            ` : ""}
            <span class="text-[11px] text-stone-400">•</span>
            ${getActiveQuickSearches().map((tag, idx) => `
              <button type="button" onclick="runQuickSearchByIndex(${idx})" class="text-[11px] bg-slate-50 hover:bg-[#fdf4f0] border border-slate-200 text-stone-700 px-2 py-0.5 rounded-full font-semibold transition">${escapeHtml(tag)}</button>
            `).join("")}
            <button type="button" onclick="openProfileManager('${escapeHtml(profile.id)}')" title="Customize Quick Search buttons for ${escapeHtml(profile.name)}" class="text-[11px] text-[#33415C]/75 hover:text-[#33415C] hover:underline px-1.5 py-0.5 font-bold">✏️ Edit</button>
          </div>
        </form>
      </div>

        ${state.onlineSearchResults && state.onlineSearchResults.length > 0 ? `
          <div class="bg-stone-100/80 border border-stone-200/90 rounded-2xl p-4 space-y-3 mt-2">
            ${socialImportState.multiRecipes && socialImportState.multiRecipes.length > 1 ? `
              <div class="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <div class="text-xs sm:text-sm font-extrabold text-emerald-950">
                    🎉 Found ${socialImportState.multiRecipes.length} Recipes in That Carousel (${escapeHtml(socialImportState.multiChef)})!
                  </div>
                  <p class="text-[11px] text-emerald-800 mt-0.5">
                    Save all ${socialImportState.multiRecipes.length} at once, or click <strong>+ Pull & View</strong> on just the ones you want below.
                  </p>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                  <select onchange="socialImportState.batchStoreTag = this.value" class="rounded-xl border border-emerald-300 bg-white px-2.5 py-2 text-xs font-bold text-stone-800">
                    <option value="" ${!socialImportState.batchStoreTag ? "selected" : ""}>🏪 Tag Store (Auto / Optional)</option>
                    <option value="Aldi" ${socialImportState.batchStoreTag === "Aldi" ? "selected" : ""}>🏪 Aldi</option>
                    <option value="Trader Joe's" ${socialImportState.batchStoreTag === "Trader Joe's" ? "selected" : ""}>🏪 Trader Joe's</option>
                    <option value="Costco" ${socialImportState.batchStoreTag === "Costco" ? "selected" : ""}>🏪 Costco</option>
                    <option value="Publix" ${socialImportState.batchStoreTag === "Publix" ? "selected" : ""}>🏪 Publix</option>
                    <option value="Walmart" ${socialImportState.batchStoreTag === "Walmart" ? "selected" : ""}>🏪 Walmart</option>
                  </select>
                  <button type="button" onclick="saveAllMultiImportedRecipes()" class="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold px-4 py-2 rounded-xl shadow-xs transition">
                    ✨ Save All ${socialImportState.multiRecipes.length} to Recipe Box
                  </button>
                  <button type="button" onclick="dismissMultiImportedBanner()" class="text-xs font-bold text-emerald-900/70 hover:text-emerald-950 px-2">✕ Clear</button>
                </div>
              </div>
            ` : `
              <div class="flex items-center justify-between px-1">
                <span class="text-xs font-extrabold uppercase tracking-wider text-stone-600">🔍 Search Results (${state.onlineSearchResults.length})</span>
                <div class="flex items-center gap-2">
                  ${state.onlineSearchResults.length > 1 ? `<button type="button" onclick="saveAllMultiImportedRecipes()" class="text-xs font-extrabold bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1 rounded-lg transition">✨ Save All ${state.onlineSearchResults.length} to Recipe Box</button>` : ""}
                  <button type="button" onclick="clearOnlineSearchResults()" class="text-xs font-bold text-stone-600 hover:text-red-700 bg-white border border-stone-300 px-3 py-1 rounded-lg transition">✕ Clear Results</button>
                </div>
              </div>
            `}
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              ${searchResultsHtml}
            </div>
          </div>
        ` : ""}
      </div>
    </div>
  `;
}

function renderConverterAndLibraryView() {
  const profile = getActiveProfile();
  const d = getActiveDietary();
  const isDawn = profile.id === "dawn";
  const currentSourceFilter = state.sourceFilter || "all";

  // Build dynamic Store counts & Creator/Source counts across all recipes
  const storeOptions = ["Aldi", "Trader Joe's", "Costco", "Publix", "Walmart", "Sam's Club"];
  const storeCounts = {};
  storeOptions.forEach(s => { storeCounts[s] = 0; });
  const creatorCounts = {};
  let allImportedCount = 0;

  state.recipes.forEach(r => {
    const st = getRecipeStoreTag(r);
    if (st && storeCounts[st] !== undefined) storeCounts[st]++;
    const cr = getRecipeCreatorSource(r);
    if (cr) {
      creatorCounts[cr] = (creatorCounts[cr] || 0) + 1;
      if (/^@|Imported/i.test(cr) || /Imported/i.test(r.energyLabel || "")) allImportedCount++;
    }
  });

  const sortedCreators = Object.entries(creatorCounts).sort((a, b) => b[1] - a[1]);

  const configuredPills = getActiveRecipeFilterPills();
  const customCollections = getCustomCollections();
  if (
    state.recipeFilter !== "all" &&
    state.recipeFilter !== "regulars" &&
    state.recipeFilter !== "holiday" &&
    !String(state.recipeFilter || "").startsWith("pill:") &&
    !String(state.recipeFilter || "").startsWith("col:")
  ) {
    state.recipeFilter = "all";
  }

  const filtered = state.recipes.filter(r => {
    if (state.recipeFilter === "regulars" && !r.isFamilyRegular) return false;
    if (state.recipeFilter === "holiday" && !r.isHoliday) return false;
    if (state.recipeFilter && state.recipeFilter.startsWith("col:")) {
      const colId = state.recipeFilter.slice(4);
      if (!Array.isArray(r.collections) || !r.collections.includes(colId)) return false;
    }
    if (state.recipeFilter && state.recipeFilter.startsWith("pill:")) {
      const idx = parseInt(state.recipeFilter.slice(5), 10);
      const pillLabel = configuredPills[idx];
      if (pillLabel && !matchesCustomFilterPill(r, pillLabel)) return false;
    }
    if (!matchesCategoryFilter(r, state.categoryFilter)) return false;
    if (currentSourceFilter && currentSourceFilter !== "all") {
      if (currentSourceFilter === "imported:all") {
        if (!/Imported/i.test(r.energyLabel || "") && !String(r.id || "").startsWith("imported-")) return false;
      } else if (currentSourceFilter.startsWith("store:")) {
        const targetStore = currentSourceFilter.slice(6);
        if (getRecipeStoreTag(r).toLowerCase() !== targetStore.toLowerCase()) return false;
      } else if (currentSourceFilter.startsWith("creator:")) {
        const targetCreator = currentSourceFilter.slice(8);
        if (getRecipeCreatorSource(r).toLowerCase() !== targetCreator.toLowerCase()) return false;
      }
    }
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.chef || "").toLowerCase().includes(q) ||
        (getRecipeStoreTag(r) || "").toLowerCase().includes(q) ||
        (getRecipeCreatorSource(r) || "").toLowerCase().includes(q) ||
        r.ingredients.some(i => i.item.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const todayDayKey = DAYS_OF_WEEK[new Date().getDay()]?.key || "Sunday";
  const dayOptionsHtml = buildPlanTargetSelectOptionsHtml(true);
  const holidayCount = state.recipes.filter(r => r.isHoliday).length;

  const recipeCardsHtml = filtered.map(r => {
    const plannedOnDays = getPlannedLocationsForRecipe(r.id);
    return `
    <div class="bg-white rounded-2xl border border-slate-300 border-t-4 ${r.isHoliday ? "border-t-emerald-700" : r.isPioneerWoman ? "border-t-[#B85028]" : r.isHowSweetEats ? "border-t-rose-500" : "border-t-[#33415C]"} p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between">
      <div>
        <div class="flex items-center justify-between gap-2 bg-slate-50/90 -mx-5 -mt-5 px-5 py-3 mb-3 rounded-t-xl border-b border-slate-200">
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full border ${
            r.isPioneerWoman ? "bg-[#fdf4f0] border-[#B85028]/30 text-[#33415C]" :
            r.isHowSweetEats ? "bg-rose-100 border-rose-200 text-rose-900" : "bg-white border-slate-200 text-[#33415C]"
          }">${r.energyLabel}</span>
          <div class="flex flex-wrap items-center gap-1">
            <button type="button" onclick="toggleFamilyRegular('${r.id}')" title="${r.isFamilyRegular ? `In ${isDawn ? "Dawn's Regular" : "Regulars"} (Click to remove)` : `Click to add to ${isDawn ? "Dawn's Regular" : "Regulars"}`}" class="text-[11px] font-bold px-2 py-0.5 rounded-full border transition ${r.isFamilyRegular ? "bg-red-50 border-red-200 text-red-800 hover:bg-red-100" : "bg-white border-slate-200 text-stone-600 hover:bg-stone-100"}">
              ${r.isFamilyRegular ? "❤️ Regular" : "🤍 + Regular"}
            </button>
            <button type="button" onclick="toggleHolidayTag('${r.id}')" title="${r.isHoliday ? "Tagged for Holiday / Christmas Shortlist (Click to remove)" : "Tag for Christmas / Holiday Shortlist"}" class="text-[11px] font-bold px-2 py-0.5 rounded-full border transition ${r.isHoliday ? "bg-emerald-700 border-emerald-800 text-white hover:bg-emerald-800" : "bg-white border-slate-200 text-emerald-800 hover:bg-emerald-50"}">
              ${r.isHoliday ? "🎄 Holiday" : "🎄 + Holiday"}
            </button>
            ${customCollections.map(col => {
              const inCol = Array.isArray(r.collections) && r.collections.includes(col.id);
              return `
                <button type="button" onclick="toggleRecipeCollection('${r.id}', '${col.id}')" title="${inCol ? `Remove from ${escapeHtml(col.name)}` : `Add to ${escapeHtml(col.name)}`}" class="text-[11px] font-bold px-2 py-0.5 rounded-full border transition ${inCol ? "bg-amber-600 border-amber-700 text-white hover:bg-amber-700" : "bg-white border-slate-200 text-[#33415C] hover:bg-amber-50"}">
                  ${inCol ? `${escapeHtml(col.name)} ✓` : `+ ${escapeHtml(col.name)}`}
                </button>
              `;
            }).join("")}
            <span class="text-xs font-medium text-stone-500">⏱️ ${r.prepTime}</span>
          </div>
        </div>
        <h3 class="text-base font-bold text-[#33415C]">${r.isHoliday ? "🎄 " : ""}${r.title}</h3>
        <div class="flex flex-wrap gap-1.5 mt-2">
          ${r.isHoliday ? `<button type="button" onclick="switchPlanBoard('christmas'); switchTab('planner');" class="text-[11px] bg-emerald-100 hover:bg-emerald-200 text-emerald-950 border border-emerald-300 px-2 py-0.5 rounded-full font-extrabold transition">🎄 In Christmas Shortlist →</button>` : ""}
          ${getRecipeStoreTag(r) ? `<button type="button" onclick="state.sourceFilter='store:${getRecipeStoreTag(r).replace(/'/g, "\\'")}'; renderApp();" title="Filter by ${getRecipeStoreTag(r)} recipes" class="text-[11px] bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 px-2 py-0.5 rounded-full font-extrabold transition">🏪 ${getRecipeStoreTag(r)}</button>` : ""}
          ${plannedOnDays.length > 0 ? `<span class="text-[11px] bg-emerald-100 text-emerald-950 border border-emerald-300 px-2 py-0.5 rounded-full font-extrabold">📅 On ${plannedOnDays.join(", ")}</span>` : ""}
          ${r.hasFishSwap ? `<span class="text-[11px] bg-sky-100 text-sky-900 px-2 py-0.5 rounded-full font-bold">🍗 Grace Swap</span>` : ""}
          ${r.hasPotatoSplit ? `<span class="text-[11px] bg-orange-100 text-orange-900 px-2 py-0.5 rounded-full font-medium">🍠 Sweet Potato Split</span>` : ""}
          <span class="text-[11px] bg-emerald-50 border border-emerald-200/70 text-emerald-800 px-2 py-0.5 rounded-full font-medium">🚫 No Sour Cream</span>
        </div>
      </div>
      <div class="mt-4 pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
        <div class="flex flex-wrap items-center gap-2">
          <button onclick="openRecipeModal('${r.id}')" class="text-xs sm:text-sm font-bold bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 px-3 py-1.5 rounded-xl transition">📖 View</button>
          <button onclick="openEditRecipeModal('${r.id}')" class="text-xs sm:text-sm font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200 px-3 py-1.5 rounded-xl transition">✏️ Edit</button>
          <button type="button" onclick="openFamilyCookbookModal('${r.id}')" title="Share to Family Cookbook" class="text-xs sm:text-sm font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-xl transition">📤 Share</button>
          <button onclick="deleteRecipeFromDropdown('${r.id}', false)" class="text-xs sm:text-sm font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-3 py-1.5 rounded-xl transition">🗑️ Remove</button>
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="addDayRecipe('weekly::${todayDayKey}', '${r.id}')" title="Add to ${todayDayKey} (Tonight) & Grocery List" class="text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg transition">
            + Tonight (${todayDayKey.slice(0, 3)})
          </button>
          <select onchange="if(this.value){ addDayRecipe(this.value, '${r.id}'); this.value=''; }" class="text-xs rounded-lg border border-stone-300 bg-stone-50 px-2 py-1.5 font-semibold text-stone-700 max-w-[155px]">
            <option value="">+ Add to Plan...</option>
            ${dayOptionsHtml}
          </select>
        </div>
      </div>
    </div>
  `;
  }).join("");

  if (state.recipeFilter === "pioneer" || state.recipeFilter === "hse") {
    state.recipeFilter = "all";
  }

  return `
    <!-- Uniform Dark Slate Header Bar -->
    <div class="bg-gradient-to-r from-[#33415C] via-[#2a364d] to-slate-800 text-white rounded-2xl px-4 py-3 mb-4 shadow-sm">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <h2 class="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap">
            📚 ${isDawn ? "Dawn's Saved Recipe Box" : `${profile.name} Recipe Box`}
          </h2>
          <span class="bg-white/10 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">🍽️ <strong>${filtered.length}</strong> Shown</span>
          <span class="text-[11px] text-slate-200 hidden sm:inline">Tap <strong>+ Tonight (${todayDayKey.slice(0, 3)})</strong> to add to tonight's plan</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <button type="button" onclick="openFamilyCookbookModal()" class="bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs px-3 py-1.5 rounded-xl shadow-xs transition">
            📖 Family Cookbook${cookbookStore.cookbooks.reduce((sum, c) => sum + ((c.recipes || []).length), 0) > 0 ? ` (${cookbookStore.cookbooks.reduce((sum, c) => sum + ((c.recipes || []).length), 0)})` : ""}
          </button>
          <button onclick="openDropdownManager()" class="bg-white/15 hover:bg-white/25 text-white font-semibold text-xs px-3 py-1.5 rounded-xl border border-white/20 transition">
            📋 Manage List (${state.recipes.length})
          </button>
          ${getRemovedRecipesList().length > 0 ? `
            <button onclick="openDropdownManager(true)" class="bg-[#B85028] hover:bg-[#9e4320] text-white font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition">
              ↺ Restore (${getRemovedRecipesList().length})
            </button>
          ` : ""}
          <button type="button" onclick="openProfileManager('${escapeHtml(profile.id)}')" class="bg-white/10 hover:bg-white/20 text-white font-semibold text-xs px-3 py-1.5 rounded-xl border border-white/15 transition">
            ✏️ Customize Filters
          </button>
        </div>
      </div>
    </div>

    <!-- Dedicated Saved Recipe Library -->
    <div class="bg-white rounded-3xl border border-slate-300 border-l-4 border-l-[#33415C] p-5 sm:p-6 shadow-sm">
      <div class="flex flex-col gap-3 mb-5">
        <div class="flex flex-wrap items-center gap-1.5">
          <button onclick="state.recipeFilter='all'; state.sourceFilter='all'; state.categoryFilter='all'; renderApp();" class="text-xs font-bold px-2.5 py-1 rounded-full ${state.recipeFilter === 'all' && currentSourceFilter === 'all' ? 'bg-[#33415C] text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}">All (${state.recipes.length})</button>
          <button onclick="state.recipeFilter='regulars'; state.sourceFilter='all'; state.categoryFilter='all'; renderApp();" class="text-xs font-bold px-2.5 py-1 rounded-full ${state.recipeFilter === 'regulars' ? 'bg-red-800 text-white' : 'bg-red-100 text-red-900 hover:bg-red-200'}">❤️ ${isDawn ? "Dawn's Regular" : "Regular"} (${state.recipes.filter(r => r.isFamilyRegular).length})</button>
          <button onclick="state.recipeFilter='holiday'; state.sourceFilter='all'; state.categoryFilter='all'; renderApp();" class="text-xs font-bold px-2.5 py-1 rounded-full transition ${state.recipeFilter === 'holiday' ? 'bg-emerald-800 text-white shadow-xs' : 'bg-emerald-100 text-emerald-950 hover:bg-emerald-200'}">🎄 Holiday (${holidayCount})</button>
          ${customCollections.map(col => {
            const colKey = `col:${col.id}`;
            const isActive = state.recipeFilter === colKey;
            const colCount = state.recipes.filter(r => Array.isArray(r.collections) && r.collections.includes(col.id)).length;
            return `
              <div class="inline-flex items-center rounded-full border transition ${isActive ? 'bg-amber-600 border-amber-700 text-white shadow-xs' : 'bg-amber-50 border-amber-200 text-amber-950 hover:bg-amber-100'}">
                <button type="button" onclick="state.recipeFilter='${colKey}'; state.sourceFilter='all'; state.categoryFilter='all'; renderApp();" class="text-xs font-bold pl-2.5 pr-1.5 py-1">${escapeHtml(col.name)} (${colCount})</button>
                <button type="button" onclick="event.stopPropagation(); deleteCustomCollection('${col.id}')" title="Delete '${escapeHtml(col.name)}' list (keeps all recipes)" class="text-[11px] font-bold pr-2 pl-0.5 py-1 opacity-65 hover:opacity-100">✕</button>
              </div>
            `;
          }).join("")}
          <button type="button" onclick="createCustomCollection()" title="Create a custom favorite list (e.g., Jon's Drinks, Grill Favorites)" class="text-xs font-bold px-2.5 py-1 rounded-full border border-dashed border-stone-300 bg-stone-50 hover:bg-stone-200 text-stone-700 transition">+ New List</button>
          ${configuredPills.map((pill, idx) => {
            const pKey = `pill:${idx}`;
            const isActive = state.recipeFilter === pKey;
            return `<button onclick="state.recipeFilter='${pKey}'; state.sourceFilter='all'; state.categoryFilter='all'; renderApp();" class="text-xs font-bold px-2.5 py-1 rounded-full transition ${isActive ? 'bg-[#33415C] text-white' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}">${escapeHtml(pill)}</button>`;
          }).join("")}
          ${!isPlanBoardHidden("christmas") && holidayCount > 0 ? `<button type="button" onclick="switchPlanBoard('christmas'); switchTab('planner');" class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 transition">📋 Open Christmas Plan →</button>` : ""}
        </div>

        <div class="w-full pt-3 border-t border-stone-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <div class="relative w-full sm:w-64">
              <input
                id="recipe-box-search"
                type="text"
                value="${(state.searchQuery || "").replace(/"/g, "&quot;")}"
                oninput="updateRecipeSearchQuery(this.value)"
                placeholder="🔍 Search recipes or ingredients..."
                class="w-full text-xs sm:text-sm rounded-xl border border-stone-300 bg-stone-50 focus:bg-white pl-3.5 pr-14 py-2 text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#B85028]"
              />
              ${state.searchQuery ? `<button onclick="updateRecipeSearchQuery('')" class="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-stone-500 hover:text-stone-800 bg-stone-200/80 px-2 py-0.5 rounded-lg">Clear</button>` : ""}
            </div>
            <div class="flex items-center gap-1.5">
              <select
                onchange="state.sourceFilter = this.value; state.recipeFilter = 'all'; renderApp();"
                class="w-full sm:w-auto text-xs sm:text-sm font-bold rounded-xl border ${currentSourceFilter !== 'all' ? 'border-[#B85028] bg-[#fdf4f0] text-[#33415C]' : 'border-stone-300 bg-stone-50 text-stone-800'} px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#B85028] cursor-pointer"
              >
                <option value="all" ${currentSourceFilter === "all" ? "selected" : ""}>🏪 All Stores & Reel Sources (${state.recipes.length})</option>
                <optgroup label="── 🏪 Store Meal Reels (Aldi, Trader Joe's, etc.) ──">
                  ${storeOptions.map(s => `<option value="store:${escapeHtml(s)}" ${currentSourceFilter === `store:${s}` ? "selected" : ""}>🏪 ${escapeHtml(s)} Meals (${storeCounts[s] || 0})</option>`).join("")}
                </optgroup>
                <optgroup label="── 📱 Reel Creators & Recipe Sources ──">
                  <option value="imported:all" ${currentSourceFilter === "imported:all" ? "selected" : ""}>📱 All Imported Reels & Links (${allImportedCount})</option>
                  ${sortedCreators.map(([cr, cnt]) => `<option value="creator:${escapeHtml(cr)}" ${currentSourceFilter === `creator:${cr}` ? "selected" : ""}>${cr.startsWith("@") ? "📱 " : ""}${escapeHtml(cr)} (${cnt})</option>`).join("")}
                </optgroup>
              </select>
              ${currentSourceFilter !== "all" ? `<button type="button" onclick="state.sourceFilter='all'; renderApp();" class="text-xs font-bold text-[#B85028] hover:underline px-1.5 shrink-0">Reset</button>` : ""}
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[11px] font-bold uppercase tracking-wider text-stone-400 mr-1">Type:</span>
            ${[
              ["all", "All Types"],
              ["chicken", "🍗 Chicken"],
              ["beef", "🥩 Beef / Steak"],
              ["pork", "🥓 Pork"],
              ["seafood", "🐟 Seafood"],
              ["pasta", "🍝 Pasta"],
              ["soup", "🍲 Soup / Chili"],
              ["salad", "🥗 Salads / Bowls"],
              ["dessert", "🍰 Desserts"],
              ...(isBarEnabled() ? [["drinks", "🍸 Cocktails & Drinks"]] : []),
              ["vegetarian", "🥬 Vegetarian"],
              ...getProfileCustomFoodTypes().map(label => [getCustomFoodTypeKey(label), escapeHtml(label)])
            ].map(([key, label]) => `
              <button onclick="state.categoryFilter='${key}'; state.recipeFilter='all'; renderApp();" class="text-xs font-bold px-2.5 py-1 rounded-full transition ${state.categoryFilter === key ? 'bg-stone-900 text-white' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}">${label}</button>
            `).join("")}
          </div>
        </div>
      </div>

      ${state.categoryFilter === "drinks" && filtered.length > 0 ? `
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2 bg-rose-50/70 border border-rose-200 rounded-2xl px-4 py-2.5">
          <span class="text-xs font-bold text-rose-950">🍸 Showing ${filtered.length} saved drink${filtered.length === 1 ? "" : "s"} &amp; cocktail${filtered.length === 1 ? "" : "s"}</span>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="switchTab('search'); setTimeout(() => handleAskGeminiForRecipes('crowd-pleasing cocktails and mocktails' + (getActiveProfile().barPrefs ? ' (' + getActiveProfile().barPrefs + ')' : '')), 80);" class="bg-[#B85028] hover:bg-[#9e4320] text-white text-xs font-extrabold px-3 py-1.5 rounded-xl transition">✨ Ask Gemini for Cocktail Ideas</button>
            <button type="button" onclick="switchTab('create')" class="bg-[#33415C] hover:bg-slate-800 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition">🍸 Create a Drink</button>
          </div>
        </div>
      ` : ""}

      ${filtered.length === 0 && state.categoryFilter === "drinks" ? `
        <div class="bg-stone-50 border-2 border-dashed border-stone-300 rounded-2xl p-8 text-center space-y-3">
          <div class="text-3xl">🍸</div>
          <h3 class="text-base sm:text-lg font-extrabold text-[#33415C]">No Cocktails or Drinks Saved Yet</h3>
          <p class="text-xs sm:text-sm text-stone-600 max-w-md mx-auto">Save any cocktail or mocktail directly from <strong>🍷 Pair Drinks</strong>, import a drink Reel/link in <strong>🌐 Online Search</strong>, or create your own!</p>
          <div class="flex flex-wrap justify-center gap-2 pt-1">
            <button type="button" onclick="switchTab('search'); setTimeout(() => handleAskGeminiForRecipes('festive holiday cocktails and mocktails'), 80);" class="bg-[#B85028] hover:bg-[#9e4320] text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition">✨ Ask Gemini for Cocktail Ideas</button>
            <button type="button" onclick="switchTab('create')" class="bg-[#33415C] hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition">🍸 Create a Drink Recipe</button>
          </div>
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${recipeCardsHtml}
        </div>
      `}
    </div>
  `;
}

function renderCustomRecipeStudioView() {
  const profile = getActiveProfile();
  const d = getActiveDietary();
  const isDawn = profile.id === "dawn";
  const dayOptionsHtml = buildPlanTargetSelectOptionsHtml(false);

  return `
    <div class="max-w-3xl mx-auto">
      <div class="bg-gradient-to-br from-[#33415C] via-[#2a364d] to-slate-900 text-slate-50 rounded-3xl p-6 sm:p-8 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#B85028] text-[#fdf4f0]">
            👩‍🍳 ${isDawn ? "Dawn's Custom Recipe Studio" : `${profile.name} Custom Recipe Studio`}
          </span>
          <button onclick="switchTab('converter')" class="text-xs font-bold text-slate-200 hover:text-white underline">
            📚 View Saved Recipe Box →
          </button>
        </div>
        <h2 class="text-2xl font-extrabold mt-3">
          ${isDawn ? "Create Dawn's Own Recipe → Shopping List" : `Create ${profile.name} Recipe → Shopping List`}
        </h2>
        <p class="text-xs sm:text-sm text-slate-200/90 mt-1 mb-6">
          ${isDawn
            ? `Enter your own family creation or type a recipe from a cookbook. Every ingredient is automatically converted to GF/DF (with zero sour cream/cream cheese), sorted into store aisles, and added to your <strong>Grocery List</strong>!`
            : `Enter your own family recipe or paste ingredients from a cookbook. Every ingredient is automatically checked against <strong>${profile.name}</strong>'s dietary rules, sorted into store aisles, and added to your <strong>Grocery List</strong>!`
          }
        </p>

        <form id="custom-recipe-form" onsubmit="convertCookbookRecipe(event, false)" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold text-slate-200 mb-1">Recipe Name</label>
            <input id="conv-title" type="text" required placeholder="${isDawn ? "e.g., Dawn's Garlic-Herb Chicken or Ree's Goulash" : "e.g., Garlic-Herb Chicken or Classic Chili"}" class="w-full rounded-xl bg-white/10 border border-[#B85028] px-3.5 py-2.5 text-sm text-white placeholder-slate-300/50 focus:outline-none focus:ring-2 focus:ring-[#B85028]" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-200 mb-1">Collection Tag</label>
              <select id="conv-author" class="w-full rounded-xl bg-[#33415C] border border-[#B85028] px-3 py-2.5 text-xs font-bold text-white">
                <option value="dawn">👩‍🍳 ${isDawn ? "Dawn's Custom Recipe" : "Family Custom Recipe"}</option>
                <option value="dessert">🍰 Family Dessert / Baking</option>
                ${isBarEnabled() ? `<option value="cocktail">🍸 Cocktail / Drink / Mocktail</option>` : ""}
                <option value="pioneer">🤠 Pioneer Woman</option>
                <option value="hse">✨ How Sweet Eats</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-200 mb-1">Put on Which Day?</label>
              <select id="conv-day" class="w-full rounded-xl bg-[#33415C] border border-[#B85028] px-3 py-2.5 text-xs font-bold text-white">
                <option value="none" selected>📚 Recipe Box Only (No Day)</option>
                ${dayOptionsHtml}
              </select>
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-200 mb-1">Ingredients (one per line with quantities — auto-sorts by aisle!)</label>
            <textarea id="conv-ingredients" rows="7" required placeholder="2 lbs chicken thighs&#10;3 tbsp butter&#10;1 jar marinara sauce&#10;1 bunch fresh asparagus&#10;3 cloves garlic" class="w-full rounded-xl bg-white/10 border border-[#B85028] px-3.5 py-2.5 text-sm text-white placeholder-slate-300/50 focus:outline-none focus:ring-2 focus:ring-[#B85028]"></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-200 mb-1">Cooking Steps / Notes for Family Helpers (Optional)</label>
            <textarea id="conv-steps" rows="3" placeholder="Season and bake at 400°F for 25 mins..." class="w-full rounded-xl bg-white/10 border border-[#B85028] px-3.5 py-2.5 text-sm text-white placeholder-slate-300/50 focus:outline-none focus:ring-2 focus:ring-[#B85028]"></textarea>
          </div>
          <div class="flex flex-col gap-2 pt-1 text-xs text-[#fdf4f0] ${isDawn || d.seafoodSwapBar ? "" : "hidden"}">
            <label class="flex items-center gap-2 cursor-pointer">
              <input id="conv-potato" type="checkbox" ${isDawn ? "checked" : ""} class="rounded text-rose-500" />
              <span>🍠 Add Sweet Potato Split (2 Sweet Potatoes for Dawn & Mom + 3 Regular for Husband & Grace)</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input id="conv-fish" type="checkbox" class="rounded text-rose-500" />
              <span>🍗 This has Salmon/Shrimp — Automatically add Grace's Swap Protein to Shopping List!</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button type="submit" class="w-full bg-[#B85028] hover:bg-[#9e4320] text-white font-extrabold text-sm py-3 px-4 rounded-xl shadow transition">
              ✨ ${isDawn ? "Save to Dawn's Recipes" : "Save to My Recipes"}
            </button>
            <button type="button" onclick="convertCookbookRecipe(null, true)" class="w-full bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-sm py-3 px-4 rounded-xl shadow transition">
              🛒 ${isDawn ? "Save & Open Mom's Shopping List" : "Save & Open Grocery List"}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

// ============================================================================
// FRIDGE-TO-MEAL PLANNER (PHOTO / RECEIPT -> MACRO MEALS + MISSING GROCERIES)
// ============================================================================
let fridgeWebcamStream = null;

let fridgeState = {
  serverConfigured: null,
  statusChecked: false,
  sourceType: "auto", // auto | fridge | receipt
  imagePreviewUrl: "",
  imageBase64: "",
  imageMimeType: "image/jpeg",
  cameraOpen: false,
  cameraFacingMode: "environment", // environment | user
  videoDevices: [],
  selectedDeviceId: "",
  isDragOver: false,
  isScanning: false,
  scanError: "",
  scanSummary: "",
  detectedItems: [],
  manualItemInput: "",
  extraNotes: "",
  goalMode: "glp1", // glp1 | high-protein | balanced
  servings: 4,
  mealCount: 3,
  isGenerating: false,
  generateError: "",
  generatedMeals: [],
  savedMealIndices: {},
  combinedMissingList: []
};

function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function checkFridgeServerStatus() {
  if (fridgeState.statusChecked) return;
  fridgeState.statusChecked = true;
  try {
    const res = await fetch(`${API_BASE}/api/fridge/status`);
    if (res.ok) {
      const data = await res.json();
      fridgeState.serverConfigured = !!data.configured;
      if (state.activeTab === "fridge") renderApp();
    }
  } catch (_) {
    // Ignore transient offline check
  }
}

function setFridgeSourceType(type) {
  fridgeState.sourceType = type;
  renderApp();
}

function setFridgeGoalMode(mode) {
  fridgeState.goalMode = mode;
  renderApp();
}

function setFridgeServings(val) {
  fridgeState.servings = Number(val) || 4;
}

function setFridgeMealCount(val) {
  fridgeState.mealCount = Number(val) || 3;
}

function clearFridgeSession() {
  stopFridgeWebcam(false);
  fridgeState.imagePreviewUrl = "";
  fridgeState.imageBase64 = "";
  fridgeState.scanError = "";
  fridgeState.scanSummary = "";
  fridgeState.detectedItems = [];
  fridgeState.extraNotes = "";
  fridgeState.generateError = "";
  fridgeState.generatedMeals = [];
  fridgeState.savedMealIndices = {};
  fridgeState.combinedMissingList = [];
  renderApp();
}

function isMobileOrTabletDevice() {
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return true;
  return false;
}

function attachFridgeWebcamToVideoEl() {
  if (!fridgeWebcamStream || !fridgeState.cameraOpen) return;
  requestAnimationFrame(() => {
    const videoEl = document.getElementById("fridge-webcam-video");
    if (videoEl && videoEl.srcObject !== fridgeWebcamStream) {
      videoEl.srcObject = fridgeWebcamStream;
      videoEl.play().catch(() => {});
    }
  });
}

function stopFridgeWebcam(shouldRender = true) {
  if (fridgeWebcamStream) {
    fridgeWebcamStream.getTracks().forEach(t => t.stop());
    fridgeWebcamStream = null;
  }
  fridgeState.cameraOpen = false;
  if (shouldRender) renderApp();
}

async function openFridgeWebcam(preferredDeviceId = "") {
  fridgeState.scanError = "";

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const fallbackInput = document.getElementById("fridge-native-camera-input");
    if (fallbackInput) fallbackInput.click();
    else fridgeState.scanError = "Camera access requires HTTPS or localhost in a modern browser.";
    renderApp();
    return;
  }

  stopFridgeWebcam(false);

  try {
    const videoConstraints = preferredDeviceId
      ? { deviceId: { exact: preferredDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
      : { facingMode: { ideal: fridgeState.cameraFacingMode }, width: { ideal: 1280 }, height: { ideal: 720 } };

    const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
    fridgeWebcamStream = stream;
    fridgeState.cameraOpen = true;

    const activeTrack = stream.getVideoTracks()[0];
    const activeSettings = (activeTrack && activeTrack.getSettings && activeTrack.getSettings()) || {};
    if (activeSettings.deviceId) {
      fridgeState.selectedDeviceId = activeSettings.deviceId;
    }

    if (navigator.mediaDevices.enumerateDevices) {
      const devices = await navigator.mediaDevices.enumerateDevices();
      fridgeState.videoDevices = devices.filter(d => d.kind === "videoinput");
    }

    renderApp();
    attachFridgeWebcamToVideoEl();
  } catch (err) {
    stopFridgeWebcam(false);
    fridgeState.scanError = "Could not access camera (" + (err.name === "NotAllowedError" ? "permission denied in browser" : (err.message || "no camera found")) + "). You can also click Upload Image or paste a screenshot (Ctrl+V / Cmd+V).";
    renderApp();
  }
}

function handleSnapPhotoClick() {
  // Phones & tablets get their crisp native rear camera app; Windows/Mac laptops open the live webcam viewfinder
  if (isMobileOrTabletDevice()) {
    const nativeInput = document.getElementById("fridge-native-camera-input");
    if (nativeInput) {
      nativeInput.click();
      return;
    }
  }
  openFridgeWebcam(fridgeState.selectedDeviceId || "");
}

function switchFridgeCameraDevice(deviceId) {
  fridgeState.selectedDeviceId = deviceId;
  openFridgeWebcam(deviceId);
}

function captureFridgeWebcamFrame() {
  const videoEl = document.getElementById("fridge-webcam-video");
  if (!videoEl || !videoEl.videoWidth) {
    showToast("Camera is still warming up — wait a second and try again!");
    return;
  }
  const maxDim = 1280;
  let w = videoEl.videoWidth;
  let h = videoEl.videoHeight;
  if (w > maxDim || h > maxDim) {
    const scale = Math.min(maxDim / w, maxDim / h);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(videoEl, 0, 0, w, h);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

  stopFridgeWebcam(false);
  fridgeState.imagePreviewUrl = dataUrl;
  fridgeState.imageBase64 = dataUrl.split(",")[1] || "";
  fridgeState.imageMimeType = "image/jpeg";
  renderApp();
  scanFridgePhoto();
}

function processFridgeImageFile(file) {
  if (!file) return;
  stopFridgeWebcam(false);
  fridgeState.scanError = "";
  fridgeState.generateError = "";

  const reader = new FileReader();
  reader.onerror = () => {
    fridgeState.scanError = "Could not read that image file. Please try another photo.";
    renderApp();
  };
  reader.onload = ev => {
    const img = new Image();
    img.onerror = () => {
      fridgeState.scanError = "Unsupported image format in this browser. Try JPG or PNG.";
      renderApp();
    };
    img.onload = () => {
      const dataUrl = resizeImageForGemini(img);
      fridgeState.imagePreviewUrl = dataUrl;
      fridgeState.imageBase64 = dataUrl.split(",")[1] || "";
      fridgeState.imageMimeType = "image/jpeg";
      renderApp();
      scanFridgePhoto();
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function handleFridgePhotoSelected(inputEl) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  processFridgeImageFile(file);
}

function handleFridgeDragOver(e) {
  e.preventDefault();
  if (!fridgeState.isDragOver) {
    fridgeState.isDragOver = true;
    const zone = document.getElementById("fridge-drop-zone");
    if (zone) zone.classList.add("ring-2", "ring-emerald-400");
  }
}

function handleFridgeDragLeave(e) {
  e.preventDefault();
  fridgeState.isDragOver = false;
  const zone = document.getElementById("fridge-drop-zone");
  if (zone) zone.classList.remove("ring-2", "ring-emerald-400");
}

function handleFridgeDrop(e) {
  e.preventDefault();
  fridgeState.isDragOver = false;
  const files = e.dataTransfer && e.dataTransfer.files;
  if (files && files.length > 0) {
    const imgFile = Array.from(files).find(f => f.type && f.type.startsWith("image/")) || files[0];
    processFridgeImageFile(imgFile);
  }
}

async function scanFridgePhoto() {
  if (!fridgeState.imageBase64) {
    showToast("Snap or upload a photo first!");
    return;
  }
  fridgeState.isScanning = true;
  fridgeState.scanError = "";
  renderApp();

  try {
    const res = await fetch(`${API_BASE}/api/fridge/scan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageBase64: fridgeState.imageBase64,
        mimeType: fridgeState.imageMimeType,
        sourceType: fridgeState.sourceType
      })
    });
    const data = await res.json();
    if (!data || !data.ok) {
      if (data && data.missingKey) fridgeState.serverConfigured = false;
      fridgeState.scanError = (data && data.error) || "Could not scan photo.";
      return;
    }
    fridgeState.serverConfigured = true;
    fridgeState.scanSummary = data.summary || "";
    fridgeState.detectedItems = (data.items || []).map((it, idx) => ({
      id: `fi-${Date.now()}-${idx}`,
      name: it.name,
      quantity: it.quantity || "1",
      category: it.category || classifyGroceryAisle(it.name),
      selected: true
    }));
    showToast(`📸 Spotted ${fridgeState.detectedItems.length} food item(s)!`);
  } catch (err) {
    fridgeState.scanError = "Network error while scanning photo. Check your connection and try again.";
  } finally {
    fridgeState.isScanning = false;
    renderApp();
  }
}

function toggleFridgeItemSelected(id) {
  const item = fridgeState.detectedItems.find(i => i.id === id);
  if (item) {
    item.selected = !item.selected;
    renderApp();
  }
}

function updateFridgeItemField(id, field, value) {
  const item = fridgeState.detectedItems.find(i => i.id === id);
  if (item) {
    item[field] = value;
  }
}

function removeFridgeDetectedItem(id) {
  fridgeState.detectedItems = fridgeState.detectedItems.filter(i => i.id !== id);
  renderApp();
}

function addManualFridgeItem(e) {
  if (e) e.preventDefault();
  const input = document.getElementById("fridge-manual-item");
  const qtyInput = document.getElementById("fridge-manual-qty");
  const name = input ? input.value.trim() : "";
  if (!name) return;
  const qty = qtyInput && qtyInput.value.trim() ? qtyInput.value.trim() : "1";

  fridgeState.detectedItems.push({
    id: `fi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    quantity: qty,
    category: classifyGroceryAisle(name),
    selected: true
  });
  if (input) input.value = "";
  if (qtyInput) qtyInput.value = "";
  renderApp();
}

async function generateMealsFromFridge() {
  const selectedItems = fridgeState.detectedItems.filter(i => i.selected && i.name.trim());
  if (!selectedItems.length && !fridgeState.extraNotes.trim()) {
    showToast("Scan a photo or add at least 1 ingredient first!");
    return;
  }

  fridgeState.isGenerating = true;
  fridgeState.generateError = "";
  fridgeState.savedMealIndices = {};
  renderApp();

  try {
    const profile = getActiveProfile();
    const res = await fetch(`${API_BASE}/api/fridge/generate-meals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        detectedItems: selectedItems.map(i => ({ name: i.name.trim(), quantity: i.quantity.trim() })),
        extraNotes: fridgeState.extraNotes.trim(),
        goalMode: fridgeState.goalMode,
        servings: fridgeState.servings,
        mealCount: fridgeState.mealCount,
        dietary: getActiveDietary(),
        profileName: profile.name
      })
    });
    const data = await res.json();
    if (!data || !data.ok) {
      if (data && data.missingKey) fridgeState.serverConfigured = false;
      fridgeState.generateError = (data && data.error) || "Could not generate meals.";
      return;
    }

    fridgeState.serverConfigured = true;
    fridgeState.generatedMeals = data.meals || [];
    fridgeState.combinedMissingList = (data.combinedMissingList || []).map((ci, idx) => ({
      id: `cm-${Date.now()}-${idx}`,
      item: ci.item,
      amount: ci.amount || "1",
      aisle: ci.aisle || classifyGroceryAisle(ci.item),
      forMeals: ci.forMeals || [],
      selected: true,
      added: false
    }));
    showToast(`✨ Built ${fridgeState.generatedMeals.length} macro-balanced meal ideas!`);
  } catch (err) {
    fridgeState.generateError = "Network error while generating meal ideas. Please try again.";
  } finally {
    fridgeState.isGenerating = false;
    renderApp();
  }
}

function buildRecipeObjectFromFridgeMeal(meal) {
  const profile = getActiveProfile();
  const isDawn = profile.id === "dawn";
  const rawIngredients = (meal.allIngredients && meal.allIngredients.length)
    ? meal.allIngredients
    : [
        ...(meal.ingredientsUsingFridge || []).map(x => ({ item: x, amount: "from fridge", aisle: classifyGroceryAisle(x), note: "Already on hand" })),
        ...(meal.missingIngredients || []).map(x => ({ item: x.item, amount: x.amount || "1", aisle: x.aisle || classifyGroceryAisle(x.item), note: "Missing item" }))
      ];

  const convertedIngredients = rawIngredients.map(ing => {
    const lineText = `${ing.amount && ing.amount !== "1" ? ing.amount + " " : ""}${ing.item}`;
    const parsed = parseAndConvertIngredientLine(lineText);
    return {
      item: parsed.item,
      amount: ing.amount || parsed.amount || "1",
      aisle: ing.aisle || parsed.aisle || classifyGroceryAisle(ing.item),
      note: ing.note || parsed.note || ""
    };
  });

  const combinedText = `${meal.title} ${convertedIngredients.map(i => i.item).join(" ")}`.toLowerCase();
  const hasSeafood = /\b(salmon|shrimp|cod|tilapia|fish|seafood)\b/.test(combinedText);
  const macros = meal.macros || {};

  return {
    id: `fridge-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: `📸 ${meal.title}`,
    category: "Fridge Planner",
    isFamilyRegular: false,
    isPioneerWoman: false,
    isHowSweetEats: false,
    energy: "low",
    energyLabel: fridgeState.goalMode === "glp1" ? "💪 GLP-1 Macro-Balanced" : "📸 Fridge-to-Meal",
    prepTime: meal.prepTime || "15 min",
    cookTime: meal.cookTime || "20 min",
    servings: meal.servings || fridgeState.servings || 4,
    macros,
    glp1Tip: meal.glp1Tip || "",
    cookbookNote: meal.summary || "Generated from your fridge/receipt scan with macro balance and household dietary rules applied.",
    hasPotatoSplit: false,
    hasFishSwap: hasSeafood,
    potatoSwapNote: null,
    fishSwapNote: hasSeafood ? "Cook Grace's swap protein on a side pan with the same seasoning." : null,
    optionalSideNote: meal.glp1Tip || "Macro-balanced from your scanned ingredients.",
    momShoppingTip: isDawn
      ? "Check sauces & broths for Certified GF and Dairy-Free labels."
      : "Verify ingredient labels match your household dietary settings.",
    helperTasks: (meal.helperTasks && meal.helperTasks.length)
      ? meal.helperTasks
      : [{ assignee: "Helper", task: "Pull scanned ingredients from the fridge and prep veggies/protein ahead of time." }],
    ingredients: convertedIngredients,
    steps: (meal.steps && meal.steps.length) ? meal.steps : ["Combine ingredients and cook until done."]
  };
}

function saveFridgeMealToRecipeBox(mealIdx, targetDay = "") {
  const meal = fridgeState.generatedMeals[mealIdx];
  if (!meal) return null;

  let savedId = fridgeState.savedMealIndices[mealIdx];
  if (!savedId || !getRecipeById(savedId)) {
    const newRecipe = buildRecipeObjectFromFridgeMeal(meal);
    state.recipes.unshift(newRecipe);
    savedId = newRecipe.id;
    fridgeState.savedMealIndices[mealIdx] = savedId;
  }

  if (targetDay && targetDay !== "none") {
    addDayRecipe(targetDay, savedId);
  } else {
    saveState();
    renderApp();
    openRecipeModal(savedId);
    showToast(`📚 Saved "${meal.title}" to your Recipe Box!`);
  }
  return savedId;
}

function appendMissingItemsToGroceryList(itemsList) {
  const existingSet = new Set(
    (state.customGroceries || []).map(g => String(g.item || "").trim().toLowerCase())
  );
  let addedCount = 0;

  for (const mi of itemsList) {
    const cleanName = String(mi.item || "").trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (existingSet.has(key)) continue;

    const converted = parseAndConvertIngredientLine(`${mi.amount ? mi.amount + " " : ""}${cleanName}`);
    state.customGroceries.push({
      id: `fridge-g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      item: converted.item || cleanName,
      amount: mi.amount || "1",
      aisle: mi.aisle || converted.aisle || classifyGroceryAisle(cleanName),
      note: mi.forMeals && mi.forMeals.length
        ? `Fridge Planner (${mi.forMeals.join(", ")})`
        : "Missing item from Fridge Planner"
    });
    existingSet.add(key);
    addedCount++;
  }

  if (addedCount > 0) {
    saveState();
  }
  return addedCount;
}

function addSingleMealMissingToGrocery(mealIdx) {
  const meal = fridgeState.generatedMeals[mealIdx];
  if (!meal || !meal.missingIngredients || !meal.missingIngredients.length) {
    showToast("You already have everything for this meal!");
    return;
  }
  const items = meal.missingIngredients.map(mi => ({
    ...mi,
    forMeals: [meal.title]
  }));
  const count = appendMissingItemsToGroceryList(items);
  renderApp();
  showToast(count > 0
    ? `🛒 Added ${count} missing item(s) to your Grocery List!`
    : "Those missing items are already on your Grocery List!");
}

function toggleCombinedMissingItem(id) {
  const entry = fridgeState.combinedMissingList.find(c => c.id === id);
  if (entry) {
    entry.selected = !entry.selected;
    renderApp();
  }
}

function addSelectedCombinedMissingToGrocery() {
  const selected = fridgeState.combinedMissingList.filter(c => c.selected);
  if (!selected.length) {
    showToast("Select at least one missing item first!");
    return;
  }
  const count = appendMissingItemsToGroceryList(selected);
  selected.forEach(c => { c.added = true; });
  renderApp();
  showToast(count > 0
    ? `🛒 Added ${count} missing item(s) to Grocery List!`
    : "All selected items are already on your Grocery List!");
}

function renderFridgeToMealView() {
  checkFridgeServerStatus();
  const profile = getActiveProfile();
  const d = getActiveDietary();
  const isDawn = profile.id === "dawn";

  const activeRuleTags = [
    d.glutenFree ? "100% Gluten-Free" : null,
    d.dairyFree ? "100% Dairy-Free" : null,
    d.noSourCream ? "No Sour Cream / Cream Cheese" : null,
    d.noSeafood ? "No Seafood" : null,
    d.vegetarian ? "Vegetarian" : null,
    d.nutFree ? "Nut-Free" : null,
    d.lowCarb ? "Low-Carb" : null
  ].filter(Boolean);

  const selectedCount = fridgeState.detectedItems.filter(i => i.selected).length;

  const detectedItemsHtml = fridgeState.detectedItems.length
    ? fridgeState.detectedItems.map(item => `
        <div class="flex items-center gap-2 p-2.5 rounded-xl border ${item.selected ? "bg-emerald-50/60 border-emerald-200" : "bg-stone-50 border-stone-200 opacity-60"}">
          <input type="checkbox" ${item.selected ? "checked" : ""} onchange="toggleFridgeItemSelected('${item.id}')" class="w-4 h-4 rounded text-emerald-700 shrink-0" />
          <input type="text" value="${escapeHtml(item.name)}" onchange="updateFridgeItemField('${item.id}', 'name', this.value)" class="flex-1 min-w-0 bg-white/90 border border-stone-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-stone-900" />
          <input type="text" value="${escapeHtml(item.quantity)}" onchange="updateFridgeItemField('${item.id}', 'quantity', this.value)" placeholder="Qty" class="w-24 bg-white/90 border border-stone-200 rounded-lg px-2 py-1 text-xs text-stone-700" />
          <span class="hidden sm:inline text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 shrink-0">${escapeHtml(item.category)}</span>
          <button type="button" onclick="removeFridgeDetectedItem('${item.id}')" title="Remove item" class="text-stone-400 hover:text-red-600 text-sm font-bold px-1.5">✕</button>
        </div>
      `).join("")
    : `<p class="text-xs text-stone-500 italic py-2">No items scanned yet. Snap a fridge/receipt photo above or type ingredients you already have below.</p>`;

  const mealCardsHtml = fridgeState.generatedMeals.map((meal, idx) => {
    const m = meal.macros || {};
    const savedId = fridgeState.savedMealIndices[idx];
    const isSaved = !!(savedId && getRecipeById(savedId));
    const dayOptions = buildPlanTargetSelectOptionsHtml(false);

    return `
      <div class="bg-white rounded-3xl border border-stone-200 shadow-sm p-5 flex flex-col justify-between gap-4">
        <div class="space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span class="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#fdf4f0] text-[#B85028]">
                ${fridgeState.goalMode === "glp1" ? "💪 GLP-1 Friendly" : fridgeState.goalMode === "high-protein" ? "🥩 High Protein" : "🍽️ Balanced Dinner"}
              </span>
              <h3 class="text-lg font-extrabold text-stone-900 mt-2">${escapeHtml(meal.title)}</h3>
              <p class="text-xs text-stone-500 mt-0.5">
                Prep <strong>${escapeHtml(meal.prepTime)}</strong> • Cook <strong>${escapeHtml(meal.cookTime)}</strong> • Serves <strong>${meal.servings}</strong>
              </p>
            </div>
          </div>

          ${meal.summary ? `<p class="text-xs text-stone-700 leading-relaxed">${escapeHtml(meal.summary)}</p>` : ""}

          <!-- Macros per Serving -->
          <div class="grid grid-cols-5 gap-1.5 bg-slate-50 border border-slate-200 rounded-2xl p-2.5 text-center">
            <div>
              <div class="text-xs font-extrabold text-stone-900">${m.calories || 0}</div>
              <div class="text-[10px] font-semibold text-stone-500">Cal</div>
            </div>
            <div>
              <div class="text-xs font-extrabold text-emerald-700">${m.proteinGrams || 0}g</div>
              <div class="text-[10px] font-semibold text-stone-500">Protein</div>
            </div>
            <div>
              <div class="text-xs font-extrabold text-sky-700">${m.fiberGrams || 0}g</div>
              <div class="text-[10px] font-semibold text-stone-500">Fiber</div>
            </div>
            <div>
              <div class="text-xs font-extrabold text-amber-700">${m.carbsGrams || 0}g</div>
              <div class="text-[10px] font-semibold text-stone-500">Carbs</div>
            </div>
            <div>
              <div class="text-xs font-extrabold text-stone-700">${m.fatGrams || 0}g</div>
              <div class="text-[10px] font-semibold text-stone-500">Fat</div>
            </div>
          </div>

          ${meal.glp1Tip ? `
            <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-xs text-emerald-950">
              <strong>✨ Smart Portion / GLP-1 Tip:</strong> ${escapeHtml(meal.glp1Tip)}
            </div>
          ` : ""}

          ${meal.ingredientsUsingFridge && meal.ingredientsUsingFridge.length ? `
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-800 mb-1">✅ Uses From Your Fridge / Receipt</div>
              <div class="flex flex-wrap gap-1">
                ${meal.ingredientsUsingFridge.map(x => `<span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">${escapeHtml(x)}</span>`).join("")}
              </div>
            </div>
          ` : ""}

          <div>
            <div class="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1">
              🛒 Missing Items Needed (${(meal.missingIngredients || []).length})
            </div>
            ${(meal.missingIngredients && meal.missingIngredients.length)
              ? `<ul class="space-y-1 text-xs text-stone-700">
                  ${meal.missingIngredients.map(mi => `
                    <li class="flex items-center justify-between gap-2 bg-amber-50/70 border border-amber-200/80 rounded-lg px-2.5 py-1">
                      <span class="font-semibold">${escapeHtml(mi.item)}</span>
                      <span class="text-amber-900 font-bold shrink-0">${escapeHtml(mi.amount)}</span>
                    </li>
                  `).join("")}
                </ul>`
              : `<p class="text-xs font-semibold text-emerald-700">🎉 Zero extra shopping needed — you have everything!</p>`
            }
          </div>

          ${meal.steps && meal.steps.length ? `
            <details class="text-xs text-stone-700 bg-stone-50 rounded-xl p-2.5 border border-stone-200">
              <summary class="font-bold text-stone-800 cursor-pointer">👩‍🍳 View Quick Cooking Steps (${meal.steps.length})</summary>
              <ol class="mt-2 space-y-1.5 list-decimal list-inside">
                ${meal.steps.map(s => `<li>${escapeHtml(s)}</li>`).join("")}
              </ol>
            </details>
          ` : ""}
        </div>

        <div class="pt-3 border-t border-stone-100 space-y-2">
          <div class="flex flex-wrap gap-2">
            <button onclick="saveFridgeMealToRecipeBox(${idx})" class="flex-1 ${isSaved ? "bg-emerald-700 hover:bg-emerald-800" : "bg-[#33415C] hover:bg-[#B85028]"} text-white text-xs font-bold py-2 px-3 rounded-xl transition">
              ${isSaved ? "✅ Open Saved Recipe" : "📚 Save to Recipe Box"}
            </button>
            ${meal.missingIngredients && meal.missingIngredients.length ? `
              <button onclick="addSingleMealMissingToGrocery(${idx})" class="bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold py-2 px-3 rounded-xl transition">
                🛒 + Missing
              </button>
            ` : ""}
          </div>
          <select onchange="if(this.value){ saveFridgeMealToRecipeBox(${idx}, this.value); }" class="w-full text-xs rounded-xl border border-stone-300 px-3 py-2 bg-stone-50 font-semibold text-stone-700">
            <option value="">📅 Save & Assign to Weekly Plan Day...</option>
            ${dayOptions}
          </select>
        </div>
      </div>
    `;
  }).join("");

  const combinedMissingHtml = fridgeState.combinedMissingList.length
    ? `
      <div class="bg-white rounded-3xl border border-amber-200 shadow-sm p-6 mt-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
          <div>
            <span class="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">🛒 Smart Missing-Item Shopping List</span>
            <h3 class="text-lg font-extrabold text-stone-900 mt-1.5">Only What You Don't Already Have</h3>
            <p class="text-xs text-stone-500">Uncheck anything you already have in the pantry, then push the rest straight to your Grocery List.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button onclick="addSelectedCombinedMissingToGrocery()" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold px-4 py-2.5 rounded-xl shadow-xs transition">
              🛒 Add Selected to Grocery List
            </button>
            <button onclick="switchTab('grocery')" class="bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold px-3.5 py-2.5 rounded-xl transition">
              Open List →
            </button>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-4">
          ${fridgeState.combinedMissingList.map(ci => `
            <label class="flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${ci.selected ? "bg-amber-50/50 border-amber-200" : "bg-stone-50 border-stone-200 opacity-60"}">
              <input type="checkbox" ${ci.selected ? "checked" : ""} onchange="toggleCombinedMissingItem('${ci.id}')" class="mt-0.5 w-4 h-4 rounded text-emerald-700" />
              <div class="min-w-0 flex-1 text-xs">
                <div class="font-bold text-stone-900">${escapeHtml(ci.item)} <span class="text-[#B85028]">(${escapeHtml(ci.amount)})</span></div>
                <div class="text-[11px] text-stone-500">${escapeHtml(ci.aisle)}${ci.forMeals && ci.forMeals.length ? ` • For: ${escapeHtml(ci.forMeals.join(", "))}` : ""}</div>
              </div>
              ${ci.added ? `<span class="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Added</span>` : ""}
            </label>
          `).join("")}
        </div>
      </div>
    `
    : "";

  return `
    <div class="max-w-6xl mx-auto space-y-6">
      <!-- Hero / Upload Card -->
      <div class="bg-gradient-to-br from-[#33415C] via-[#2a364d] to-slate-900 text-slate-50 rounded-3xl p-6 sm:p-8 shadow-md">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-500 text-stone-950">
            📸 Fridge-to-Meal Planner • GLP-1 & Busy Parent Mode
          </span>
          ${(fridgeState.imagePreviewUrl || fridgeState.detectedItems.length || fridgeState.generatedMeals.length) ? `
            <button onclick="clearFridgeSession()" class="text-xs font-bold text-slate-200 hover:text-white underline">
              🔄 Start Fresh
            </button>
          ` : ""}
        </div>

        <h2 class="text-2xl sm:text-3xl font-extrabold mt-3">Snap Your Fridge or Receipt → Macro-Balanced Dinners</h2>
        <p class="text-xs sm:text-sm text-slate-200/90 mt-1 max-w-3xl">
          Take a quick photo of an open fridge shelf or grocery receipt. We'll extract what you already have, build high-protein/high-fiber meals tailored to <strong>${escapeHtml(profile.name)}</strong>, and generate a <strong>missing-item only</strong> shopping list.
        </p>

        ${activeRuleTags.length ? `
          <div class="flex flex-wrap items-center gap-1.5 mt-3">
            <span class="text-[11px] font-bold text-slate-300 mr-1">Auto-Enforced Rules:</span>
            ${activeRuleTags.map(t => `<span class="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-white/15 text-emerald-200">✓ ${escapeHtml(t)}</span>`).join("")}
          </div>
        ` : ""}

        ${fridgeState.serverConfigured === false ? `
          <div class="mt-4 bg-amber-500/20 border border-amber-300/60 text-amber-100 rounded-2xl p-3.5 text-xs">
            <strong>🔑 Server Setup Needed:</strong> <code>GEMINI_API_KEY</code> is not detected on the server yet. Add <code>GEMINI_API_KEY</code> in Railway Variables (or local <code>.env</code>) and redeploy to activate AI photo scanning.
          </div>
        ` : ""}

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-6">
          <!-- Left: Photo Capture / Upload -->
          <div id="fridge-drop-zone" ondragover="handleFridgeDragOver(event)" ondragleave="handleFridgeDragLeave(event)" ondrop="handleFridgeDrop(event)" class="lg:col-span-5 bg-white/10 border border-white/15 rounded-2xl p-4 space-y-3 transition">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-100">1. Photo Type</span>
              <div class="inline-flex rounded-xl bg-slate-900/50 p-1 text-[11px] font-bold">
                <button type="button" onclick="setFridgeSourceType('auto')" class="px-2.5 py-1 rounded-lg ${fridgeState.sourceType === 'auto' ? 'bg-[#B85028] text-white' : 'text-slate-300 hover:text-white'}">Auto</button>
                <button type="button" onclick="setFridgeSourceType('fridge')" class="px-2.5 py-1 rounded-lg ${fridgeState.sourceType === 'fridge' ? 'bg-[#B85028] text-white' : 'text-slate-300 hover:text-white'}">🧊 Fridge</button>
                <button type="button" onclick="setFridgeSourceType('receipt')" class="px-2.5 py-1 rounded-lg ${fridgeState.sourceType === 'receipt' ? 'bg-[#B85028] text-white' : 'text-slate-300 hover:text-white'}">🧾 Receipt</button>
              </div>
            </div>

            ${fridgeState.cameraOpen ? `
              <div class="rounded-xl overflow-hidden border border-emerald-400/60 bg-black space-y-2 p-2">
                <video id="fridge-webcam-video" autoplay playsinline muted class="w-full max-h-60 rounded-lg object-contain mx-auto bg-black"></video>
                ${fridgeState.videoDevices.length > 1 ? `
                  <select onchange="switchFridgeCameraDevice(this.value)" class="w-full text-[11px] font-semibold rounded-lg bg-slate-900 text-slate-100 border border-slate-700 px-2 py-1.5">
                    ${fridgeState.videoDevices.map((d, i) => `<option value="${escapeHtml(d.deviceId)}" ${d.deviceId === fridgeState.selectedDeviceId ? "selected" : ""}>🎥 ${escapeHtml(d.label || ("Camera " + (i + 1)))}</option>`).join("")}
                  </select>
                ` : ""}
                <div class="grid grid-cols-2 gap-2">
                  <button type="button" onclick="captureFridgeWebcamFrame()" class="bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-extrabold py-2 px-3 rounded-lg transition">
                    📸 Capture Now
                  </button>
                  <button type="button" onclick="stopFridgeWebcam()" class="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold py-2 px-3 rounded-lg transition">
                    ✕ Cancel
                  </button>
                </div>
              </div>
            ` : fridgeState.imagePreviewUrl ? `
              <div class="relative rounded-xl overflow-hidden border border-white/20 bg-slate-950/40">
                <img src="${fridgeState.imagePreviewUrl}" alt="Scanned fridge or receipt" class="w-full max-h-56 object-contain mx-auto" />
              </div>
            ` : `
              <div class="rounded-xl border-2 border-dashed border-white/25 bg-slate-950/20 p-6 text-center text-xs text-slate-200/80">
                <div class="text-3xl mb-1.5">📸</div>
                <div>Snap with phone/webcam, drag & drop an image, or press <strong>Ctrl+V / ⌘+V</strong> to paste a screenshot.</div>
              </div>
            `}

            <!-- Hidden native camera input for mobile devices & fallback -->
            <input id="fridge-native-camera-input" type="file" accept="image/*" capture="environment" onchange="handleFridgePhotoSelected(this)" class="hidden" />

            <div class="grid grid-cols-2 gap-2">
              <button type="button" onclick="handleSnapPhotoClick()" class="cursor-pointer bg-[#B85028] hover:bg-[#9e4320] text-white text-xs font-extrabold py-2.5 px-3 rounded-xl text-center shadow transition">
                📷 Snap Photo
              </button>
              <label class="cursor-pointer bg-white/15 hover:bg-white/25 text-white text-xs font-bold py-2.5 px-3 rounded-xl text-center border border-white/20 transition">
                🖼️ Upload Image
                <input type="file" accept="image/*" onchange="handleFridgePhotoSelected(this)" class="hidden" />
              </label>
            </div>

            ${fridgeState.imageBase64 ? `
              <button type="button" onclick="scanFridgePhoto()" ${fridgeState.isScanning ? "disabled" : ""} class="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-stone-950 text-xs font-extrabold py-2.5 px-3 rounded-xl transition">
                ${fridgeState.isScanning ? "⏳ Reading photo with Gemini..." : "🔍 Re-Scan Photo"}
              </button>
            ` : ""}

            ${fridgeState.scanError ? `
              <div class="bg-red-500/20 border border-red-300/60 text-red-100 rounded-xl p-2.5 text-xs">
                ⚠️ ${escapeHtml(fridgeState.scanError)}
              </div>
            ` : ""}
          </div>

          <!-- Right: Goal + Scanned Pantry Checklist -->
          <div class="lg:col-span-7 bg-white text-stone-900 rounded-2xl p-4 sm:p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="font-extrabold text-sm sm:text-base text-stone-900">2. What You Have (${selectedCount} selected)</h3>
                ${fridgeState.scanSummary ? `<p class="text-xs text-emerald-700 font-medium">${escapeHtml(fridgeState.scanSummary)}</p>` : ""}
              </div>
            </div>

            <div class="max-h-56 overflow-y-auto space-y-2 pr-1">
              ${detectedItemsHtml}
            </div>

            <!-- Manual Add / Edit -->
            <form onsubmit="addManualFridgeItem(event)" class="flex flex-col sm:flex-row gap-2 pt-2 border-t border-stone-100">
              <input id="fridge-manual-item" type="text" placeholder="+ Add ingredient on hand (e.g. Salmon fillets, Spinach, Eggs)..." class="flex-1 text-xs rounded-xl border border-stone-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#B85028]" />
              <input id="fridge-manual-qty" type="text" placeholder="Qty (e.g. 1 lb)" class="sm:w-28 text-xs rounded-xl border border-stone-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#B85028]" />
              <button type="submit" class="bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl shrink-0">+ Add</button>
            </form>

            <!-- Meal Goal & Servings -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-stone-100">
              <div class="sm:col-span-2">
                <label class="block text-[11px] font-bold text-stone-600 mb-1">Nutrition & Macro Focus</label>
                <select onchange="setFridgeGoalMode(this.value)" class="w-full text-xs font-bold rounded-xl border border-stone-300 px-3 py-2 bg-stone-50 text-stone-900">
                  <option value="glp1" ${fridgeState.goalMode === "glp1" ? "selected" : ""}>💪 GLP-1 Friendly (High Protein + Fiber, Lighter Portions)</option>
                  <option value="high-protein" ${fridgeState.goalMode === "high-protein" ? "selected" : ""}>🥩 High-Protein / Lower-Carb</option>
                  <option value="balanced" ${fridgeState.goalMode === "balanced" ? "selected" : ""}>🍽️ Balanced Busy-Parent Weeknight Dinner</option>
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-stone-600 mb-1">Servings</label>
                <select onchange="setFridgeServings(this.value)" class="w-full text-xs font-bold rounded-xl border border-stone-300 px-3 py-2 bg-stone-50 text-stone-900">
                  <option value="2" ${fridgeState.servings === 2 ? "selected" : ""}>2 Servings</option>
                  <option value="4" ${fridgeState.servings === 4 ? "selected" : ""}>4 Servings (Family)</option>
                  <option value="6" ${fridgeState.servings === 6 ? "selected" : ""}>6 Servings (+ Leftovers)</option>
                </select>
              </div>
            </div>

            <div>
              <input type="text" value="${escapeHtml(fridgeState.extraNotes)}" oninput="fridgeState.extraNotes = this.value" placeholder="Optional preferences (e.g. 'under 25 mins', 'use air fryer', 'make soup')..." class="w-full text-xs rounded-xl border border-stone-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#B85028]" />
            </div>

            <button type="button" onclick="generateMealsFromFridge()" ${fridgeState.isGenerating ? "disabled" : ""} class="w-full bg-[#B85028] hover:bg-[#9e4320] disabled:opacity-60 text-white font-extrabold text-sm py-3 px-4 rounded-xl shadow transition">
              ${fridgeState.isGenerating ? "⏳ Generating Macro-Balanced Meals & Missing List..." : "✨ Generate Macro-Balanced Meals & Missing List"}
            </button>

            ${fridgeState.generateError ? `
              <div class="bg-red-50 border border-red-200 text-red-800 rounded-xl p-2.5 text-xs">
                ⚠️ ${escapeHtml(fridgeState.generateError)}
              </div>
            ` : ""}
          </div>
        </div>
      </div>

      ${fridgeState.generatedMeals.length ? `
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 class="text-xl font-extrabold text-stone-900">3. Macro-Balanced Meal Ideas (${fridgeState.generatedMeals.length})</h3>
            <span class="text-xs font-semibold text-stone-500">Macros shown are estimates per serving</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            ${mealCardsHtml}
          </div>
          ${combinedMissingHtml}
        </div>
      ` : ""}
    </div>
  `;
}

function isImageAvatar(val) {
  const s = String(val || "").trim();
  return s.startsWith("/") || s.startsWith("http://") || s.startsWith("https://") || s.startsWith("data:image/");
}

function getProfileAvatarUrl(profile) {
  if (!profile) return null;
  if (isImageAvatar(profile.emoji)) return profile.emoji.trim();
  if (profile.id === "dawn" && (!profile.emoji || profile.emoji === "🤠")) return "/dawn-avatar.png";
  return null;
}

function renderProfileBadgeHtml(profile, sizeClasses = "w-7 h-7 text-base") {
  const imgUrl = getProfileAvatarUrl(profile);
  if (imgUrl) {
    return `<span class="${sizeClasses} inline-flex items-center justify-center rounded-xl bg-stone-900 overflow-hidden shrink-0"><img src="${imgUrl}" alt="${(profile.name || "").replace(/"/g, "&quot;")}" class="w-full h-full object-cover" /></span>`;
  }
  return `<span class="text-xl">${profile?.emoji || "🍽️"}</span>`;
}

function handleProfileEmojiPaste(e) {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type && item.type.startsWith("image/")) {
      e.preventDefault();
      const file = item.getAsFile();
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const size = 128;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, size, size);
          const dataUrl = canvas.toDataURL("image/png");
          const input = e.target;
          if (input) input.value = dataUrl;
          showToast("🖼️ Pasted custom image avatar! Click Save Profile.");
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
      return;
    }
  }
}

function renderProfileManagerModal() {
  const active = getActiveProfile();
  const isNew = profileStore.editingProfileId === "__new__";
  const editing = isNew
    ? {
        id: "",
        name: "",
        emoji: "🍽️",
        members: "",
        subtitle: "",
        dietary: {
          glutenFree: false,
          dairyFree: false,
          noSourCream: false,
          noSeafood: false,
          vegetarian: false,
          nutFree: false,
          lowCarb: false,
          seafoodSwapBar: false,
          dislikes: ""
        }
      }
    : profileStore.profiles.find(p => p.id === profileStore.editingProfileId);

  const profilesListHtml = profileStore.profiles.map(p => {
    const isCurrent = p.id === active.id;
    const d = p.dietary || {};
    const tags = [
      d.glutenFree ? "GF" : null,
      d.dairyFree ? "DF" : null,
      d.vegetarian ? "Veg" : null,
      d.noSeafood ? "No Seafood" : null,
      d.nutFree ? "Nut-Free" : null,
      d.lowCarb ? "Low-Carb" : null
    ].filter(Boolean);

    return `
      <div class="p-4 rounded-2xl border ${isCurrent ? "border-[#B85028] bg-slate-50" : "border-stone-200 bg-white"} flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-start sm:items-center gap-3 min-w-0">
          <div class="shrink-0 mt-0.5 sm:mt-0">${renderProfileBadgeHtml(p, "w-10 h-10")}</div>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <h4 class="font-extrabold text-stone-900 text-sm">${p.name}</h4>
              ${isCurrent ? `<span class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#33415C] text-white">Active</span>` : ""}
              ${tags.map(t => `<span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900">${t}</span>`).join("")}
            </div>
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 mt-1">
              ${p.members ? `<span>Household: ${p.members}</span><span class="opacity-40">•</span>` : ""}
              <span class="inline-flex items-center gap-1">Invite Code: <code class="bg-[#fdf4f0] text-[#B85028] font-extrabold px-1.5 py-0.5 rounded select-all">${p.inviteCode || "DAWN01"}</code></span>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          ${!isCurrent ? `<button onclick="switchProfile('${p.id}')" class="bg-[#33415C] hover:bg-[#B85028] text-white text-xs font-bold px-3 py-1.5 rounded-xl">Open</button>` : ""}
          <button onclick="copyInviteCode('${p.inviteCode || "DAWN01"}')" class="bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#B85028] text-xs font-bold px-2.5 py-1.5 rounded-xl">🎟️ Invite</button>
          <button onclick="copyProfileLink('${p.id}')" class="bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 text-xs font-bold px-2.5 py-1.5 rounded-xl">🔗 Link</button>
          <button onclick="openProfileManager('${p.id}')" class="bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 text-xs font-bold px-2.5 py-1.5 rounded-xl">✏️ Edit</button>
          ${p.id !== "dawn" ? `<button onclick="deleteProfileById('${p.id}')" class="bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold px-2.5 py-1.5 rounded-xl">🗑️</button>` : ""}
        </div>
      </div>
    `;
  }).join("");

  const formHtml = editing ? `
    <form onsubmit="saveProfileFromForm(event)" class="space-y-4 mt-4 bg-stone-50 border border-stone-200 rounded-2xl p-4">
      <div class="flex items-center justify-between">
        <h4 class="font-extrabold text-stone-900 text-sm">${isNew ? "✨ Create New Household Profile" : `✏️ Editing "${editing.name}"`}</h4>
        <button type="button" onclick="openProfileManager(null)" class="text-xs font-bold text-stone-500 hover:text-stone-800">Cancel Edit</button>
      </div>
      <input type="hidden" name="profileId" value="${editing.id || ""}" />
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="sm:col-span-2">
          <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">Profile / Kitchen Name *</label>
          <input name="profileName" required value="${(editing.name || "").replace(/"/g, "&quot;")}" placeholder="e.g. Grace's Table" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
        </div>
        <div>
          <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">Emoji or Paste Image (Ctrl+V)</label>
          <input name="profileEmoji" onpaste="handleProfileEmojiPaste(event)" value="${(editing.id === "dawn" && (!editing.emoji || editing.emoji === "🤠") ? "/dawn-avatar.png" : (editing.emoji || "🍽️")).replace(/"/g, "&quot;")}" placeholder="🍽️ or paste image" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">Household Members</label>
          <input name="profileMembers" value="${(editing.members || "").replace(/"/g, "&quot;")}" placeholder="e.g. Grace & Friends" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
        </div>
        <div>
          <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">Header Subtitle (Optional)</label>
          <input name="profileSubtitle" value="${(editing.subtitle || "").replace(/"/g, "&quot;")}" placeholder="Custom subtitle under title" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
        </div>
      </div>
      <div>
        <label class="block text-[11px] font-bold uppercase text-stone-600 mb-2">Dietary Preferences & Auto-Swaps</label>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold text-stone-800">
          <label class="flex items-center gap-2 bg-white p-2 rounded-xl border border-stone-200 cursor-pointer"><input type="checkbox" name="dietGlutenFree" ${editing.dietary?.glutenFree ? "checked" : ""} /> Gluten-Free</label>
          <label class="flex items-center gap-2 bg-white p-2 rounded-xl border border-stone-200 cursor-pointer"><input type="checkbox" name="dietDairyFree" ${editing.dietary?.dairyFree ? "checked" : ""} /> Dairy-Free</label>
          <label class="flex items-center gap-2 bg-white p-2 rounded-xl border border-stone-200 cursor-pointer"><input type="checkbox" name="dietNoSourCream" ${editing.dietary?.noSourCream ? "checked" : ""} /> No Sour Cream</label>
          <label class="flex items-center gap-2 bg-white p-2 rounded-xl border border-stone-200 cursor-pointer"><input type="checkbox" name="dietVegetarian" ${editing.dietary?.vegetarian ? "checked" : ""} /> Vegetarian</label>
          <label class="flex items-center gap-2 bg-white p-2 rounded-xl border border-stone-200 cursor-pointer"><input type="checkbox" name="dietNoSeafood" ${editing.dietary?.noSeafood ? "checked" : ""} /> No Seafood</label>
          <label class="flex items-center gap-2 bg-white p-2 rounded-xl border border-stone-200 cursor-pointer"><input type="checkbox" name="dietNutFree" ${editing.dietary?.nutFree ? "checked" : ""} /> Nut-Free</label>
          <label class="flex items-center gap-2 bg-white p-2 rounded-xl border border-stone-200 cursor-pointer"><input type="checkbox" name="dietLowCarb" ${editing.dietary?.lowCarb ? "checked" : ""} /> Low-Carb / Keto</label>
          <label class="flex items-center gap-2 bg-white p-2 rounded-xl border border-stone-200 cursor-pointer"><input type="checkbox" name="dietSeafoodSwapBar" ${editing.dietary?.seafoodSwapBar ? "checked" : ""} /> Seafood Swap Bar</label>
        </div>
        <div class="mt-2.5">
          <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">➕ Additional Dietary Rules &amp; Custom Auto-Swaps (comma-separated)</label>
          <input name="dietCustomRules" value="${(editing.dietary?.customRules || "").replace(/"/g, "&quot;")}" placeholder="e.g. Low Sodium, Soy-Free, Egg-Free, mayo -> Greek yogurt, white rice -> brown rice" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
          <p class="text-[11px] text-stone-500 mt-1">Use <code>item -&gt; swap</code> to auto-replace ingredients on recipes &amp; Grocery Lists (e.g. <code>mayo -&gt; Greek yogurt</code>), or plain labels like <code>Low Sodium</code> for AI &amp; badges.</p>
        </div>
        <div class="mt-2.5 space-y-2">
          <label class="flex items-center gap-2.5 bg-white p-2.5 rounded-xl border border-stone-200 cursor-pointer text-xs font-bold text-stone-800">
            <input type="checkbox" name="profileEnableFamilyHelperPrep" ${editing.enableFamilyHelperPrep ? "checked" : ""} />
            <span>🤝 Show Family Helper Prep on Meal Plan Cards <span class="font-normal text-stone-500">(Keep unchecked for cleaner meal cards — tasks are always available in the Prep Tasks tab)</span></span>
          </label>
          <label class="flex items-center gap-2.5 bg-white p-2.5 rounded-xl border border-stone-200 cursor-pointer text-xs font-bold text-stone-800">
            <input type="checkbox" name="profileEnableAutoPlanButtons" ${editing.enableAutoPlanButtons ? "checked" : ""} />
            <span>🎲 Show Auto-Plan Buttons (Regulars Week &amp; Busy Week) <span class="font-normal text-stone-500">(Optional 1-tap weekly randomizer buttons on the Plan bar, with Undo)</span></span>
          </label>
          <label class="flex items-center gap-2.5 bg-rose-50/70 p-2.5 rounded-xl border border-rose-200 cursor-pointer text-xs font-bold text-rose-950">
            <input type="checkbox" name="profileEnableBar" ${editing.enableBar ? "checked" : ""} />
            <span>🍷 Enable Wine, Beer & Cocktail Bar <span class="font-normal text-stone-600">(Optional — adds Drinks category, Bar grocery aisle & Drink Pairings for this household only)</span></span>
          </label>
          <div>
            <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">🍺 Drink & Bar Preferences (Optional — used by Pair Drinks)</label>
            <input name="profileBarPrefs" value="${(editing.barPrefs || "").replace(/"/g, "&quot;")}" placeholder="e.g. Love crisp lagers & pilsners, NO IPAs; prefer dry red wine & bourbon" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
          </div>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">Dislikes / Ingredients to Flag (comma-separated)</label>
          <input name="dietDislikes" value="${(editing.dietary?.dislikes || "").replace(/"/g, "&quot;")}" placeholder="e.g. mushrooms, olives, cilantro" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
        </div>
        <div>
          <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">Preferred Grocery Stores (comma-separated)</label>
          <input name="profileStores" value="${((editing.stores && editing.stores.length ? editing.stores : ["Aldi", "Publix", "Walmart", "Food Lion"]).join(", ")).replace(/"/g, "&quot;")}" placeholder="e.g. Costco, Sam's Club, Trader Joe's, Publix" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
        </div>
      </div>
      <div>
        <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">🍽️ Additional Food Types (comma-separated — adds extra Type pills on Recipes &amp; Edit modal)</label>
        <input name="profileCustomFoodTypes" value="${(getProfileCustomFoodTypes(editing).join(", ")).replace(/"/g, "&quot;")}" placeholder="e.g. 🍳 Breakfast, 🌮 Mexican, 🍕 Pizza, 🥐 Appetizers, 🔥 BBQ / Grill, 🥖 Sides" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div class="flex items-center justify-between gap-2 mb-1">
            <label class="block text-[11px] font-bold uppercase text-stone-600">📚 Recipe Box Filter Buttons (comma-separated)</label>
            <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-600 cursor-pointer shrink-0">
              <input type="checkbox" name="profileEnableRecipeFilterPills" ${editing.enableRecipeFilterPills !== false ? "checked" : ""} onchange="const inp=this.closest('div').nextElementSibling; if(inp) inp.classList.toggle('opacity-50', !this.checked);" />
              <span>Enabled</span>
            </label>
          </div>
          <input name="profileRecipeFilterPills" value="${(getProfileRecipeFilterPills(editing.id ? editing : { id: "new", recipeFilterPills: editing.recipeFilterPills }).join(", ")).replace(/"/g, "&quot;")}" placeholder="e.g. 🍗 Grace Swap, ⚡ Slow Cooker, 🍠 Sweet Potato Split" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white transition ${editing.enableRecipeFilterPills === false ? "opacity-50" : ""}" />
        </div>
        <div>
          <div class="flex items-center justify-between gap-2 mb-1">
            <label class="block text-[11px] font-bold uppercase text-stone-600">🔍 Online Quick Search Buttons (comma-separated)</label>
            <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-600 cursor-pointer shrink-0">
              <input type="checkbox" name="profileEnableQuickSearches" ${editing.enableQuickSearches !== false ? "checked" : ""} onchange="const inp=this.closest('div').nextElementSibling; if(inp) inp.classList.toggle('opacity-50', !this.checked);" />
              <span>Enabled</span>
            </label>
          </div>
          <input name="profileQuickSearches" value="${(getProfileQuickSearches(editing.id ? editing : { id: "new", quickSearches: editing.quickSearches }).join(", ")).replace(/"/g, "&quot;")}" placeholder="e.g. 🤠 Pioneer Woman, ✨ How Sweet Eats, 🐟 Salmon" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white transition ${editing.enableQuickSearches === false ? "opacity-50" : ""}" />
        </div>
      </div>
      <div>
        <div class="flex items-center justify-between gap-2 mb-1">
          <label class="block text-[11px] font-bold uppercase text-stone-600">🍗 Grace Swap Options (comma-separated — put grocery quantity in parentheses)</label>
          <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-stone-600 cursor-pointer shrink-0">
            <input type="checkbox" name="profileEnableGraceSwap" ${editing.enableGraceSwap !== false ? "checked" : ""} onchange="const inp=this.closest('div').nextElementSibling; if(inp) inp.classList.toggle('opacity-50', !this.checked);" />
            <span>Enabled</span>
          </label>
        </div>
        <input name="profileGraceSwapItems" value="${(getProfileGraceSwapList(editing.id ? editing : { id: "new", graceSwapItems: editing.graceSwapItems }).join(", ")).replace(/"/g, "&quot;")}" placeholder="e.g. 🍗 Chicken Breast Tenders (1/2 lb), 🥩 Sirloin Steak Bites (1/2 lb), 🍗 Rotisserie Chicken (2 cups), 🥡 Makes Own / Leftovers" class="w-full text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white transition ${editing.enableGraceSwap === false ? "opacity-50" : ""}" />
      </div>
      ${(() => {
        const seasonalBoards = (!isNew && editing.id === active.id)
          ? Object.values(state.planBoards || {}).filter(b => b && b.id !== "next-week")
          : [{ id: "christmas", name: "Christmas Plan", emoji: "🎄" }];
        const hiddenIds = new Set(Array.isArray(editing.hiddenPlanBoards) ? editing.hiddenPlanBoards : []);
        if (!seasonalBoards.length) return "";
        return `
          <div>
            <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1.5">📋 Active Seasonal &amp; Event Menu Boards <span class="font-normal normal-case text-stone-500">(Uncheck to hide off-season boards without deleting saved dishes)</span></label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-semibold text-stone-800">
              ${seasonalBoards.map(b => `
                <label class="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-stone-200 cursor-pointer">
                  <input type="checkbox" name="profileSeasonalBoard" value="${escapeHtml(b.id)}" ${!hiddenIds.has(b.id) ? "checked" : ""} />
                  <span class="truncate">${escapeHtml(b.emoji || "🎉")} ${escapeHtml(b.name)}</span>
                </label>
              `).join("")}
            </div>
          </div>
        `;
      })()}
      ${profileStore.hasPin && !authStore.user && !profileStore.isAdminUnlocked ? `
        <div>
          <label class="block text-[11px] font-bold uppercase text-stone-600 mb-1">Admin PIN (required to save)</label>
          <input type="password" name="adminPin" value="${profileStore.adminPin}" placeholder="Enter Admin PIN" class="w-full sm:w-48 text-sm rounded-xl border border-stone-300 px-3 py-2 bg-white" />
        </div>
      ` : ""}
      <div class="flex justify-end gap-2">
        <button type="submit" class="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-5 py-2.5 rounded-xl">💾 Save Profile</button>
      </div>
    </form>
  ` : "";

  const isLocked = profileStore.hasPin && !profileStore.isAdminUnlocked && !authStore.user;
  const isMemberView = Boolean(authStore.user && !profileStore.isAdminUnlocked);

  return `
    <div class="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" onclick="if(event.target === this) closeProfileManager()">
      <div class="bg-white rounded-3xl max-w-3xl w-full p-6 md:p-8 shadow-2xl border border-stone-200 max-h-[90vh] flex flex-col">
        <div class="flex items-start justify-between gap-4 pb-4 border-b border-stone-200">
          <div>
            <span class="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#fdf4f0] text-[#33415C]">
              ${isLocked ? "🔒 Admin Access" : isMemberView ? "🏠 My Household Settings" : "👨‍👩‍👧‍👦 Household Profiles & Admin"}
            </span>
            <h2 class="text-2xl font-extrabold text-stone-900 mt-2">
              ${isLocked ? "Enter Admin PIN" : isMemberView ? "Your Household & Dietary Rules" : "Family Profiles & Dietary Rules"}
            </h2>
            <p class="text-xs text-stone-500 mt-1">
              ${isLocked
                ? "Other family profiles are private. Sign in to your own account or enter the Admin PIN."
                : isMemberView
                ? "Customize your household members, dietary auto-swaps, preferred grocery stores, and invite code."
                : "Each profile has its own meal plan, grocery list, dietary auto-swaps, and personal share link."
              }
            </p>
          </div>
          <button onclick="closeProfileManager()" class="text-stone-400 hover:text-stone-700 text-2xl font-bold leading-none px-2">✕</button>
        </div>

        ${isLocked ? `
          <form onsubmit="unlockAdminMode(event)" class="py-6 space-y-4">
            <div class="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input type="password" name="adminUnlockPin" autofocus required placeholder="Enter Admin PIN..." class="flex-1 text-sm rounded-xl border border-slate-300 px-3.5 py-2.5 bg-white" />
              <button type="submit" class="bg-[#33415C] hover:bg-[#B85028] text-white text-xs font-bold px-5 py-2.5 rounded-xl transition">
                🔓 Unlock Admin & Switcher
              </button>
            </div>
          </form>
        ` : `
          <div class="overflow-y-auto flex-1 py-4 space-y-3 pr-1">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-xs font-extrabold uppercase tracking-wider text-stone-500">${isMemberView ? `Your Linked Households (${profileStore.profiles.length})` : `Saved Households (${profileStore.profiles.length})`}</h3>
              ${!isMemberView ? `
                <div class="flex items-center gap-2">
                  ${profileStore.hasPin ? `<button onclick="lockAdminMode()" class="bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold px-3 py-2 rounded-xl">🔒 Lock View</button>` : ""}
                  <button onclick="openProfileManager('__new__')" class="bg-[#33415C] hover:bg-[#B85028] text-white text-xs font-bold px-3.5 py-2 rounded-xl">+ New Profile</button>
                </div>
              ` : ""}
            </div>
            ${profilesListHtml}
            ${formHtml}

            ${!isMemberView ? `
              <form onsubmit="saveAdminPinSetting(event)" class="mt-4 pt-4 border-t border-stone-200 flex flex-wrap items-end gap-2">
                <div>
                  <label class="block text-[10px] font-bold uppercase text-stone-500 mb-1">
                    ${profileStore.hasPin ? "🔒 Change or Clear Admin PIN" : "🔓 Optional Admin PIN (hides switcher & locks profile edits)"}
                  </label>
                  <div class="flex flex-wrap gap-2">
                    ${profileStore.hasPin ? `<input type="password" name="currentPin" value="${profileStore.adminPin}" placeholder="Current PIN" class="text-xs rounded-xl border border-stone-300 px-3 py-1.5 bg-white w-32" />` : ""}
                    <input type="password" name="newPin" placeholder="${profileStore.hasPin ? "New PIN (blank to clear)" : "Set Admin PIN"}" class="text-xs rounded-xl border border-stone-300 px-3 py-1.5 bg-white w-44" />
                    <button type="submit" class="bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-xl">Save PIN</button>
                  </div>
                </div>
              </form>

              <div class="mt-4 pt-4 border-t border-stone-200">
                <div class="flex items-center justify-between mb-2">
                  <h3 class="text-xs font-extrabold uppercase tracking-wider text-stone-500">👥 Registered User Accounts (${authStore.adminUsers.length})</h3>
                  <button type="button" onclick="loadAdminUsers()" class="text-[11px] font-bold text-[#33415C] hover:underline">↻ Refresh Accounts</button>
                </div>
                ${!authStore.adminUsersLoaded ? `
                  <button type="button" onclick="loadAdminUsers()" class="text-xs bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold px-3 py-2 rounded-xl">Load Registered Accounts</button>
                ` : authStore.adminUsers.length === 0 ? `
                  <p class="text-xs text-stone-400">No user accounts registered yet.</p>
                ` : `
                  <div class="space-y-2">
                    ${authStore.adminUsers.map(au => `
                      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-stone-50 border border-stone-200 rounded-xl p-2.5 text-xs">
                        <div>
                          <div class="font-bold text-stone-900">${au.name} <span class="font-normal text-stone-500">(${au.email})</span></div>
                          <div class="text-[11px] text-stone-500">Households: ${au.households.length ? au.households.join(", ") : "None"}</div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button type="button" onclick="adminResetUserPassword('${au.id}', '${au.email.replace(/'/g, "\\'")}')" class="bg-amber-50 hover:bg-amber-100 text-[#B85028] font-bold px-2.5 py-1 rounded-lg">🔑 Reset PW</button>
                          <button type="button" onclick="adminDeleteUser('${au.id}', '${au.email.replace(/'/g, "\\'")}')" class="bg-red-50 hover:bg-red-100 text-red-700 font-bold px-2.5 py-1 rounded-lg">🗑️</button>
                        </div>
                      </div>
                    `).join("")}
                  </div>
                `}
              </div>
            ` : `
              <details class="mt-4 pt-3 border-t border-stone-200 text-xs text-stone-500">
                <summary class="cursor-pointer font-bold hover:text-stone-700">🔒 App Administrator Unlock</summary>
                <form onsubmit="unlockAdminMode(event)" class="mt-2 flex gap-2">
                  <input type="password" name="adminUnlockPin" required placeholder="Admin PIN" class="text-xs rounded-xl border border-stone-300 px-3 py-1.5 bg-white w-40" />
                  <button type="submit" class="bg-stone-800 text-white text-xs font-bold px-3 py-1.5 rounded-xl">Unlock All Profiles</button>
                </form>
              </details>
            `}
          </div>
        `}
      </div>
    </div>
  `;
}

function renderAuthModal() {
  const activeProfile = getActiveProfile();
  const u = authStore.user;

  if (u) {
    const joinedHtml = (authStore.households.length ? authStore.households : [activeProfile]).map(h => `
      <div class="flex items-center justify-between gap-2 bg-stone-50 border border-stone-200 rounded-xl p-3">
        <div>
          <div class="font-bold text-sm text-stone-900">${h.emoji || "🍽️"} ${h.name}</div>
          <div class="text-xs text-stone-500">Invite Code: <code class="font-extrabold text-[#B85028]">${h.inviteCode || "DAWN01"}</code></div>
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="copyInviteCode('${h.inviteCode || "DAWN01"}')" class="text-xs bg-white border border-stone-300 hover:bg-stone-100 font-bold px-2.5 py-1.5 rounded-lg">🎟️ Copy Code</button>
          ${h.id !== activeProfile.id ? `<button type="button" onclick="switchProfile('${h.id}'); closeAuthModal();" class="text-xs bg-[#33415C] text-white font-bold px-2.5 py-1.5 rounded-lg">Open</button>` : ""}
        </div>
      </div>
    `).join("");

    return `
      <div class="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" onclick="if(event.target === this) closeAuthModal()">
        <div class="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200">
          <div class="flex items-start justify-between gap-3 pb-4 border-b border-stone-200">
            <div>
              <span class="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">✓ Signed In</span>
              <h2 class="text-xl font-extrabold text-stone-900 mt-1.5">${u.name}</h2>
              <p class="text-xs text-stone-500">${u.email}</p>
            </div>
            <button onclick="closeAuthModal()" class="text-stone-400 hover:text-stone-700 text-2xl font-bold leading-none px-1">✕</button>
          </div>

          <div class="py-4 space-y-3">
            ${authStore.errorMsg ? `<div class="bg-red-50 border border-red-200 text-red-800 text-xs font-semibold p-3 rounded-xl">${authStore.errorMsg}</div>` : ""}
            <div>
              <h3 class="text-xs font-extrabold uppercase tracking-wider text-stone-500 mb-2">Your Linked Households</h3>
              <div class="space-y-2">${joinedHtml}</div>
            </div>

            <form onsubmit="submitJoinHouseholdForm(event)" class="pt-3 border-t border-stone-100">
              <label class="block text-xs font-bold text-stone-700 mb-1">Join Another Household via 6-Char Invite Code</label>
              <div class="flex gap-2">
                <input name="joinCode" required maxlength="8" placeholder="e.g. DAWN01" class="flex-1 text-sm uppercase font-bold tracking-wider rounded-xl border border-stone-300 px-3 py-2" />
                <button type="submit" class="bg-[#33415C] hover:bg-[#B85028] text-white text-xs font-bold px-4 py-2 rounded-xl">Join</button>
              </div>
            </form>

            <form onsubmit="submitUpdateAccountForm(event)" class="pt-3 border-t border-stone-100 space-y-2">
              <label class="block text-xs font-bold text-stone-700">✏️ Edit My Name / Change Password</label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input type="text" name="accountName" required value="${(u.name || "").replace(/"/g, "&quot;")}" placeholder="Display Name" class="text-xs rounded-xl border border-stone-300 px-3 py-2" />
                <input type="password" name="newPassword" minlength="6" placeholder="New password (optional)" class="text-xs rounded-xl border border-stone-300 px-3 py-2" />
              </div>
              <button type="submit" class="bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold px-4 py-2 rounded-xl">Save Account Changes</button>
            </form>
          </div>

          <div class="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-3">
              <a href="/privacy" target="_blank" class="text-xs text-stone-500 hover:underline">Privacy Policy</a>
              <button type="button" onclick="deleteOwnAccount()" class="text-xs text-red-600 hover:text-red-800 hover:underline font-semibold">Delete My Account</button>
            </div>
            <button onclick="logoutAccount()" class="text-xs bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold px-4 py-2 rounded-xl">Sign Out</button>
          </div>
        </div>
      </div>
    `;
  }

  const isLogin = authStore.authTab === "login";
  const isJoin = authStore.registerMode === "join";
  const isRequired = Boolean(authStore.requireOnboarding && !authStore.user);

  return `
    <div class="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" onclick="if(!${isRequired} && event.target === this) closeAuthModal()">
      <div class="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200">
        <div class="flex items-start justify-between gap-3 pb-4 border-b border-stone-200">
          <div>
            <span class="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fdf4f0] text-[#33415C]">🍽️ Family Table</span>
            <h2 class="text-xl font-extrabold text-stone-900 mt-1.5">${isLogin ? "Sign In to Your Household" : "Create Your Household Profile"}</h2>
            <p class="text-xs text-stone-500 mt-0.5">${isLogin ? "Sign in to load your private weekly meal plan & grocery list." : "Start your own private family meal planner with 6 starter recipes, or join with an Invite Code."}</p>
          </div>
          ${!isRequired ? `<button onclick="closeAuthModal()" class="text-stone-400 hover:text-stone-700 text-2xl font-bold leading-none px-1">✕</button>` : ""}
        </div>

        <div class="grid grid-cols-2 gap-2 mt-4 bg-stone-100 p-1 rounded-xl">
          <button type="button" onclick="authStore.authTab='login'; authStore.errorMsg=''; renderModal();" class="py-2 rounded-lg text-xs font-bold transition ${isLogin ? "bg-white text-stone-900 shadow-xs" : "text-stone-600"}">Sign In</button>
          <button type="button" onclick="authStore.authTab='register'; authStore.errorMsg=''; renderModal();" class="py-2 rounded-lg text-xs font-bold transition ${!isLogin ? "bg-white text-stone-900 shadow-xs" : "text-stone-600"}">Create New Profile</button>
        </div>

        ${authStore.errorMsg ? `<div class="mt-3 bg-red-50 border border-red-200 text-red-800 text-xs font-semibold p-3 rounded-xl">${authStore.errorMsg}</div>` : ""}

        ${isLogin ? `
          <form onsubmit="submitLoginForm(event)" class="space-y-3 mt-4">
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">Email</label>
              <input type="email" name="email" required placeholder="you@example.com" class="w-full text-sm rounded-xl border border-stone-300 px-3.5 py-2" />
            </div>
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">Password</label>
              <input type="password" name="password" required placeholder="••••••••" class="w-full text-sm rounded-xl border border-stone-300 px-3.5 py-2" />
            </div>
            <button type="submit" class="w-full bg-[#33415C] hover:bg-[#B85028] text-white text-sm font-bold py-2.5 rounded-xl transition">Sign In</button>
          </form>
        ` : `
          <form onsubmit="submitRegisterForm(event)" class="space-y-3 mt-4">
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">Your Name</label>
              <input type="text" name="name" required placeholder="e.g. Sarah" class="w-full text-sm rounded-xl border border-stone-300 px-3.5 py-2" />
            </div>
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">Email</label>
              <input type="email" name="email" required placeholder="you@example.com" class="w-full text-sm rounded-xl border border-stone-300 px-3.5 py-2" />
            </div>
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">Password (min 6 characters)</label>
              <input type="password" name="password" required minlength="6" placeholder="••••••••" class="w-full text-sm rounded-xl border border-stone-300 px-3.5 py-2" />
            </div>

            <div class="pt-1">
              <label class="block text-xs font-bold text-stone-700 mb-1.5">Household Setup</label>
              <div class="grid grid-cols-2 gap-2 text-xs font-bold">
                <button type="button" onclick="authStore.registerMode='create'; renderModal();" class="p-2 rounded-xl border transition ${!isJoin ? "border-[#B85028] bg-[#fdf4f0] text-[#33415C]" : "border-stone-200 text-stone-600"}">✨ New Household</button>
                <button type="button" onclick="authStore.registerMode='join'; renderModal();" class="p-2 rounded-xl border transition ${isJoin ? "border-[#B85028] bg-[#fdf4f0] text-[#33415C]" : "border-stone-200 text-stone-600"}">🎟️ Join via Invite Code</button>
              </div>
            </div>

            ${isJoin ? `
              <div>
                <label class="block text-xs font-bold text-stone-700 mb-1">6-Character Household Invite Code</label>
                <input type="text" name="inviteCode" required maxlength="8" placeholder="e.g. DAWN01" class="w-full text-sm uppercase font-bold tracking-wider rounded-xl border border-stone-300 px-3.5 py-2" />
              </div>
            ` : `
              <div>
                <label class="block text-xs font-bold text-stone-700 mb-1">Household / Kitchen Name</label>
                <input type="text" name="householdName" required placeholder="e.g. Smith Family Table" class="w-full text-sm rounded-xl border border-stone-300 px-3.5 py-2" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-stone-600 mb-1">Optional Dietary Preferences (can change anytime)</label>
                <div class="grid grid-cols-2 gap-1.5 text-xs font-semibold text-stone-700">
                  <label class="flex items-center gap-1.5 bg-stone-50 px-2.5 py-1.5 rounded-lg border border-stone-200 cursor-pointer"><input type="checkbox" name="regGlutenFree" /> 🌾 Gluten-Free</label>
                  <label class="flex items-center gap-1.5 bg-stone-50 px-2.5 py-1.5 rounded-lg border border-stone-200 cursor-pointer"><input type="checkbox" name="regDairyFree" /> 🥛 Dairy-Free</label>
                  <label class="flex items-center gap-1.5 bg-stone-50 px-2.5 py-1.5 rounded-lg border border-stone-200 cursor-pointer"><input type="checkbox" name="regVegetarian" /> 🥬 Vegetarian</label>
                  <label class="flex items-center gap-1.5 bg-stone-50 px-2.5 py-1.5 rounded-lg border border-stone-200 cursor-pointer"><input type="checkbox" name="regLowCarb" /> 🥑 Low-Carb</label>
                </div>
              </div>
            `}

            <button type="submit" class="w-full bg-[#B85028] hover:bg-[#33415C] text-white text-sm font-bold py-2.5 rounded-xl transition">
              ${isJoin ? "Create Account & Join Household" : "Create Account & Start My Profile"}
            </button>
          </form>
        `}

        <div class="mt-4 pt-3 border-t border-stone-100 text-center">
          <a href="/privacy" target="_blank" class="text-xs text-stone-400 hover:text-stone-600 hover:underline">Privacy Policy</a>
        </div>
      </div>
    </div>
  `;
}

function renderCookModeModal() {
  const r = getRecipeById(cookModeStore.recipeId);
  if (!r) return "";

  const baseServings = getRecipeBaseServings(r);
  const activeServings = getActiveServingsForRecipe(r);
  const scaleFactor = activeServings / baseServings;
  const servingChoices = [2, 4, 6, 8];
  const mediaInfo = getRecipeVideoAndSourceInfo(r);

  const graceSwap = getGraceSwapConfig();
  const ingRowsHtml = r.ingredients.map((i, idx) => {
    const done = !!cookModeStore.checkedIngs[idx];
    if (i.isGraceSwap && !graceSwap.groceryItem) return "";
    const rawQty = i.isGraceSwap ? graceSwap.groceryAmount : (i.amount || "1");
    const qtyBadge = scaleAmountString(rawQty, scaleFactor);
    const itemLabel = i.isGraceSwap ? `🍗 ${graceSwap.groceryItem}` : i.item;
    const origSubtext = (!i.isGraceSwap && i.swappedFrom) ? `Original recipe called for: ${i.originalAmount ? scaleAmountString(i.originalAmount, scaleFactor) + " " : ""}${i.swappedFrom}` : "";
    return `
      <button type="button" onclick="toggleCookIng(${idx})" class="w-full text-left flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition ${done ? "bg-emerald-50/70 border-emerald-300 opacity-65" : "bg-white border-stone-200 hover:border-[#B85028]"}">
        <span class="w-5 h-5 mt-0.5 rounded-md shrink-0 flex items-center justify-center border-2 text-xs font-extrabold transition ${done ? "bg-emerald-700 border-emerald-700 text-white" : "bg-white border-stone-300 text-transparent"}">✓</span>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-baseline gap-1.5 ${done ? "line-through" : ""}">
            <span class="inline-block font-extrabold text-[#B85028] bg-[#fdf4f0] border border-[#B85028]/30 px-2 py-0.5 rounded-lg text-xs">${qtyBadge}</span>
            <span class="text-sm font-bold text-stone-900">${itemLabel}</span>
          </div>
          ${origSubtext ? `<div class="text-[11px] font-semibold text-amber-900 mt-1">🔄 ${origSubtext}</div>` : ""}
        </div>
      </button>
    `;
  }).join("");

  const activeIdx = cookModeStore.activeStepIdx || 0;
  const stepRowsHtml = (r.steps || []).map((step, idx) => {
    const done = !!cookModeStore.doneSteps[idx];
    const isActiveStep = idx === activeIdx;
    const timerInfo = extractStepTimer(step);
    const timerKey = `step-${idx}`;
    const activeTimer = cookModeStore.timers[timerKey];

    let timerBtnHtml = "";
    if (timerInfo) {
      const display = activeTimer
        ? (activeTimer.running
            ? `⏸️ ${formatTimerSeconds(activeTimer.remainingSec)}`
            : activeTimer.remainingSec === 0
            ? "✅ Done! (Restart)"
            : `▶️ Resume ${formatTimerSeconds(activeTimer.remainingSec)}`)
        : `⏱️ Start ${timerInfo.label} Timer`;
      timerBtnHtml = `
        <button type="button" onclick="event.stopPropagation(); startOrToggleStepTimer('${timerKey}', ${timerInfo.seconds}, '${timerInfo.label}')" class="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-xl transition ${activeTimer?.running ? "bg-[#B85028] text-white animate-pulse" : "bg-amber-100 hover:bg-amber-200 text-amber-950"}">
          ${display}
        </button>
      `;
    }

    return `
      <div onclick="cookModeStore.activeStepIdx=${idx}; toggleCookStep(${idx})" class="p-4 rounded-2xl border-2 cursor-pointer transition ${done ? "bg-emerald-50/60 border-emerald-200 opacity-60" : isActiveStep ? "bg-white border-[#B85028] shadow-sm" : "bg-white border-stone-200 hover:border-[#33415C]"}">
        <div class="flex items-start gap-3">
          <span class="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-extrabold ${done ? "bg-emerald-700 text-white" : isActiveStep ? "bg-[#B85028] text-white" : "bg-[#33415C] text-white"}">
            ${done ? "✓" : idx + 1}
          </span>
          <div class="flex-1">
            <p class="text-base leading-relaxed font-medium text-stone-900 ${done ? "line-through" : ""}">${step}</p>
            <div class="mt-2 flex flex-wrap items-center gap-2">
              ${timerBtnHtml}
              <button type="button" onclick="event.stopPropagation(); ${cookModeStore.isSpeaking && isActiveStep ? 'stopCookSpeech(); renderModal();' : `speakCookStep(${idx})`}" class="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl transition ${cookModeStore.isSpeaking && isActiveStep ? 'bg-[#B85028] text-white' : 'bg-slate-100 hover:bg-slate-200 text-[#33415C]'}">
                ${cookModeStore.isSpeaking && isActiveStep ? "⏹️ Stop" : "🔊 Read"}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join("");

  return `
    <div class="fixed inset-0 z-50 bg-stone-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overscroll-contain" onclick="if(event.target === this) closeCookMode()">
      <div class="bg-[#f8fafc] rounded-3xl max-w-4xl w-full p-4 sm:p-7 shadow-2xl border border-stone-200 max-h-[92vh] flex flex-col">
        <div class="shrink-0 flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-stone-200">
          <div class="min-w-0 flex-1">
            <span class="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900">👩‍🍳 Cook Mode</span>
            <h2 class="text-lg sm:text-2xl font-extrabold text-stone-900 mt-1.5 leading-snug">${r.title}</h2>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            ${mediaInfo ? (mediaInfo.embedUrl ? `
              <button type="button" onclick="toggleCookModeVideo()" class="text-xs font-extrabold px-3 py-2 rounded-xl border transition flex items-center gap-1.5 ${cookModeStore.showVideo ? 'bg-[#B85028] border-[#B85028] text-white shadow-xs' : 'bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border-[#B85028]/40'}">
                ${cookModeStore.showVideo ? "▲ Hide Video" : mediaInfo.buttonLabel}
              </button>
            ` : `
              <a href="${escapeHtml(mediaInfo.url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-extrabold px-3 py-2 rounded-xl border bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border-[#B85028]/40 transition flex items-center gap-1.5">
                ${mediaInfo.buttonLabel} ↗
              </a>
            `) : ""}
            <div class="inline-flex items-center gap-1 bg-white border border-stone-300 rounded-xl px-2 py-1">
              <span class="text-[10px] font-extrabold uppercase text-stone-500 mr-0.5">Serves:</span>
              ${servingChoices.map(sv => `
                <button type="button" onclick="setActiveServingsForRecipe('${r.id}', ${sv})" class="text-xs font-extrabold px-2 py-0.5 rounded-lg transition ${activeServings === sv ? 'bg-[#33415C] text-white' : 'text-stone-700 hover:bg-stone-100'}">${sv}</button>
              `).join("")}
            </div>
            ${isVoiceRecognitionSupported() ? `
              <button type="button" onclick="toggleCookVoiceControl()" title="Hands-free voice commands: Next, Back, Read, Timer" class="text-xs font-bold px-3 py-2 rounded-xl border transition ${cookModeStore.voiceActive ? 'bg-[#B85028] border-[#B85028] text-white animate-pulse' : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-50'}">
                ${cookModeStore.voiceActive ? "🎙️ Voice: ON" : "🎙️ Voice"}
              </button>
            ` : ""}
            <button type="button" onclick="toggleCookReadCurrentStep()" title="${cookModeStore.isSpeaking ? 'Stop reading aloud' : 'Read current step aloud'}" class="text-xs font-bold px-3 py-2 rounded-xl border transition ${cookModeStore.isSpeaking ? 'bg-[#B85028] border-[#B85028] text-white' : 'bg-white border-stone-300 text-[#33415C] hover:bg-slate-50'}">
              ${cookModeStore.isSpeaking ? "⏹️ Stop Reading" : "🔊 Read Step"}
            </button>
            <button type="button" onclick="toggleWakeLock()" class="text-xs font-bold px-3 py-2 rounded-xl border transition ${wakeLockState.active ? 'bg-amber-100 border-amber-300 text-amber-950' : 'bg-white border-stone-300 text-stone-700'}">
              ${wakeLockState.active ? "☀️ Awake: ON" : "☀️ Keep Awake"}
            </button>
            <button type="button" onclick="closeCookMode()" class="bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-xs">✕ Exit</button>
          </div>
        </div>

        ${cookModeStore.voiceActive ? `
          <div class="shrink-0 mt-2.5 bg-[#fdf4f0] border border-[#B85028]/35 rounded-xl px-3.5 py-2 text-xs text-[#33415C] flex flex-wrap items-center justify-between gap-2">
            <span>🎙️ <strong>Listening hands-free:</strong> Say <strong>"Next"</strong>, <strong>"Back"</strong>, <strong>"Read"</strong>, <strong>"Timer"</strong>, or <strong>"Stop"</strong></span>
            ${cookModeStore.lastVoiceHeard ? `<span class="text-[11px] text-[#B85028] font-bold">Heard: "${escapeHtml(cookModeStore.lastVoiceHeard)}"</span>` : ""}
          </div>
        ` : ""}

        ${mediaInfo && mediaInfo.embedUrl && cookModeStore.showVideo ? `
          <div class="shrink-0 my-3 bg-stone-900 rounded-2xl p-3 text-white flex flex-col sm:flex-row items-center gap-4">
            <div class="w-full sm:w-80 h-64 sm:h-72 rounded-xl overflow-hidden bg-black shrink-0 border border-stone-700">
              <iframe src="${escapeHtml(mediaInfo.embedUrl)}" class="w-full h-full border-0" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen></iframe>
            </div>
            <div class="flex-1 text-xs space-y-2">
              <div class="font-extrabold text-sm text-amber-300">🎬 ${escapeHtml(mediaInfo.platform)} Reference Player</div>
              <p class="text-stone-300 leading-relaxed">Watch the creator's step-by-step technique right alongside your ingredients and timers—or tap below to open it directly in the Instagram/video app.</p>
              <div class="flex flex-wrap gap-2 pt-1">
                <a href="${escapeHtml(mediaInfo.url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 bg-[#B85028] hover:bg-[#9e4320] text-white font-extrabold px-3.5 py-2 rounded-xl transition">
                  📱 Open Directly in App / Browser ↗
                </a>
                <button type="button" onclick="toggleCookModeVideo()" class="bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold px-3 py-2 rounded-xl transition">
                  Hide Video Player
                </button>
              </div>
            </div>
          </div>
        ` : ""}

        <div id="cook-mode-scroll" class="grid grid-cols-1 md:grid-cols-12 gap-5 overflow-y-auto overscroll-contain py-4 pr-1 flex-1">
          <div class="md:col-span-5 space-y-2">
            <h3 class="text-xs font-extrabold uppercase tracking-wider text-stone-500 mb-2">🥕 Tap Ingredients as You Add Them</h3>
            ${ingRowsHtml}
          </div>
          <div class="md:col-span-7 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 class="text-xs font-extrabold uppercase tracking-wider text-stone-500">🔥 Tap Steps to Mark Complete</h3>
              <button type="button" onclick="enrichRecipeCookingDetails('${r.id}')" ${isEnrichingRecipeId === r.id ? "disabled" : ""} class="text-[11px] font-extrabold bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 px-2.5 py-1 rounded-xl transition">
                ${isEnrichingRecipeId === r.id ? "⏳ Writing Detailed Steps..." : "✨ Get Detailed Chef Steps & Timers"}
              </button>
            </div>
            ${stepRowsHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

let tourStore = {
  open: false,
  slide: 0
};

function getTourStorageKey() {
  return `recipe_app_tour_seen_${getActiveProfile().id || "dawn"}`;
}

function openOnboardingTour(startSlide = 0) {
  tourStore.open = true;
  tourStore.slide = startSlide;
  pushOverlayHistoryState();
  renderModal();
}

function closeOnboardingTour(markSeen = true) {
  tourStore.open = false;
  if (markSeen) {
    try { localStorage.setItem(getTourStorageKey(), "1"); } catch (_) {}
  }
  renderModal();
}

function setTourSlide(idx) {
  tourStore.slide = Math.max(0, Math.min(5, idx));
  renderModal();
}

function jumpFromTour(action) {
  closeOnboardingTour(true);
  if (action === "household") {
    const pid = getActiveProfile().id;
    openProfileManager(authStore.user || !profileStore.hasPin || profileStore.isAdminUnlocked ? pid : null);
    return;
  }
  switchTab(action);
}

function maybeAutoOpenOnboardingTour() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("share") || params.has("shareId") || params.has("sharedImage")) return;
    if (localStorage.getItem(getTourStorageKey())) return;
    if (authStore.showModal || profileStore.showModal || cookModeStore.recipeId) return;
    tourStore.open = true;
    tourStore.slide = 0;
    renderModal();
  } catch (_) {}
}

function renderOnboardingTourModal() {
  const profile = getActiveProfile();
  const stores = getActiveStores();
  const slides = [
    {
      badge: "👋 Welcome",
      title: `Welcome to ${profile.name}!`,
      subtitle: "Your all-in-one weekly meal planner, recipe box, and smart grocery list.",
      highlights: [
        ["📅 Plan Your Week", "Assign dinners to Monday–Sunday, swap meals with 1 tap, or auto-fill an entire week."],
        ["🔄 Auto Dietary Swaps", "Every recipe you import or create automatically adapts to your household's dietary rules."],
        ["📱 Synced Everywhere", "Changes save automatically so everyone in your household stays on the same page."]
      ],
      jumpLabel: null,
      jumpAction: null
    },
    {
      badge: "📅 Tab 1 • Plan",
      title: "Plan Your Week in Seconds",
      subtitle: "Click any day to pick a dinner, add sides/desserts, or take a night off.",
      highlights: [
        ["❤️ Regulars & ⚡ Busy Week", "Use the top buttons to fill all 7 nights in 1 click based on your schedule."],
        ["🎲 Swap & ✕ Remove", "Roll a random new idea for any day, or clear a day without deleting the recipe."],
        ["➕ Multiple Items per Day", "Add a main dish plus a side or dessert on the same night—everything flows to your Grocery List."]
      ],
      jumpLabel: "Go to Weekly Plan →",
      jumpAction: "planner"
    },
    {
      badge: "📚 Tab 2 & 3 • Recipes & Search",
      title: "Save Recipes from Anywhere",
      subtitle: "Browse your Recipe Box, paste links, or ask Gemini for fresh ideas.",
      highlights: [
        ["🔍 Filter Your Recipe Box", "Search by ingredient or filter by Chicken, Beef, Pork, Seafood, Pasta, Soup, or Dessert."],
        ["🌐 Paste Links & Reels", "Pull recipes from websites, Pinterest, Instagram, or TikTok—even via caption or screenshot."],
        ["✨ Ask Gemini & 📸 Fridge to Meals", "Generate custom recipes from a craving or snap a photo of your fridge!"]
      ],
      jumpLabel: "Explore Online Search →",
      jumpAction: "search"
    },
    {
      badge: "🛒 Tab 6 • Smart Grocery List",
      title: "Shop Smarter by Aisle or by Store",
      subtitle: `Automatically combines your week's ingredients across ${stores.join(", ")}.`,
      highlights: [
        ["📍 By Aisle / 🏪 By Store", "Toggle between store aisles or your preferred stores, and copy a single store's list in 1 tap."],
        ["🏠 Already in Pantry", "Tap 🏠 on staples/spices you already own so they stay hidden from your active shopping list."],
        ["➕ Custom Items & Swaps", "Add extra household items or toggle dietary swaps on/off anytime."]
      ],
      jumpLabel: "Open Grocery List →",
      jumpAction: "grocery"
    },
    {
      badge: "👩‍🍳 Cook Mode & 🤝 Prep Tasks",
      title: "Hands-Free Kitchen & Early Prep",
      subtitle: "Built for real cooking—even when your hands are busy.",
      highlights: [
        ["👩‍🍳 Cook Mode & ⏱️ Timers", "Tap ingredients as you add them, start built-in step timers, and scale servings (2, 4, 6, 8)."],
        ["🔊 Read Step & 🎙️ Voice", "Tap 🔊 Read Step on any device, or turn on 🎙️ Voice (Chrome/Edge) for Next, Back, Read & Timer."],
        ["🤝 Family Prep Tasks", "10-minute daytime prep steps so family helpers can chop or prep before dinner time."]
      ],
      jumpLabel: "View Prep Tasks →",
      jumpAction: "helpers"
    },
    {
      badge: "🏠 My Household Settings",
      title: "Customize Your Household Profile",
      subtitle: "Tap ⚙️ My Household (top-right) anytime to tailor the app to your family.",
      highlights: [
        ["🥗 Dietary Rules & Dislikes", "Toggle Gluten-Free, Dairy-Free, Vegetarian, No Seafood, Nut-Free, Low-Carb, or ingredients to avoid."],
        ["🏪 Preferred Grocery Stores", "Set your own stores (e.g. Aldi, Publix, Walmart, Costco, Sam's) for smart grocery routing."],
        ["🔗 Quick Filters & Share Link", "Customize your quick-search tags and copy your household's personal link."]
      ],
      jumpLabel: "Open My Household Settings →",
      jumpAction: "household"
    }
  ];

  const idx = Math.max(0, Math.min(tourStore.slide || 0, slides.length - 1));
  const s = slides[idx];
  const isLast = idx === slides.length - 1;

  return `
    <div class="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto" onclick="if(event.target === this) closeOnboardingTour(true)">
      <div class="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-300 overflow-hidden flex flex-col">
        <div class="bg-gradient-to-r from-[#33415C] via-[#2a364d] to-slate-800 text-white px-6 py-5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#B85028] text-white">${s.badge}</span>
            <div class="flex items-center gap-3">
              <span class="text-xs font-semibold text-slate-300">Step ${idx + 1} of ${slides.length}</span>
              <button type="button" onclick="closeOnboardingTour(true)" class="text-slate-300 hover:text-white text-lg font-bold leading-none">✕</button>
            </div>
          </div>
          <h2 class="text-xl sm:text-2xl font-extrabold mt-2.5">${s.title}</h2>
          <p class="text-xs sm:text-sm text-slate-200 mt-1">${s.subtitle}</p>
        </div>

        <div class="p-5 sm:p-6 space-y-3 bg-[#f8fafc]">
          ${s.highlights.map(([head, body]) => `
            <div class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
              <div class="font-extrabold text-sm text-[#33415C]">${head}</div>
              <p class="text-xs text-stone-600 mt-0.5 leading-relaxed">${body}</p>
            </div>
          `).join("")}

          ${s.jumpLabel ? `
            <div class="pt-1">
              <button type="button" onclick="jumpFromTour('${s.jumpAction}')" class="w-full text-xs font-extrabold text-[#B85028] bg-[#fdf4f0] hover:bg-[#B85028] hover:text-white border border-[#B85028]/35 py-2.5 rounded-xl transition">
                ${s.jumpLabel}
              </button>
            </div>
          ` : ""}
        </div>

        <div class="px-5 sm:px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-1.5">
            ${slides.map((_, dotIdx) => `
              <button type="button" onclick="setTourSlide(${dotIdx})" aria-label="Slide ${dotIdx + 1}" class="h-2.5 rounded-full transition-all ${dotIdx === idx ? "w-6 bg-[#B85028]" : "w-2.5 bg-slate-300 hover:bg-slate-400"}"></button>
            `).join("")}
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="closeOnboardingTour(true)" class="text-xs font-bold text-stone-500 hover:text-stone-800 px-2.5 py-2">
              Skip
            </button>
            ${idx > 0 ? `
              <button type="button" onclick="setTourSlide(${idx - 1})" class="text-xs font-bold bg-slate-100 hover:bg-slate-200 text-[#33415C] px-3.5 py-2 rounded-xl transition">
                ← Back
              </button>
            ` : ""}
            <button type="button" onclick="${isLast ? "closeOnboardingTour(true)" : `setTourSlide(${idx + 1})`}" class="text-xs font-extrabold bg-[#33415C] hover:bg-[#B85028] text-white px-4 py-2 rounded-xl shadow-xs transition">
              ${isLast ? "Get Started! ✓" : "Next →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

let recipePickerStore = {
  open: false,
  mode: "replace", // replace | add | calendar-add
  targetKey: "",
  label: "",
  currentId: "",
  query: "",
  filter: "all"
};

function openRecipePicker(mode, targetKey, label, currentId = "") {
  recipePickerStore = {
    open: true,
    mode,
    targetKey,
    label: label || targetKey,
    currentId: currentId || "",
    query: "",
    filter: "all"
  };
  renderModal();
  setTimeout(() => {
    const inp = document.getElementById("recipe-picker-search");
    if (inp) inp.focus();
  }, 40);
}

function closeRecipePicker() {
  recipePickerStore.open = false;
  renderModal();
}

function getFilteredPickerRecipes() {
  const q = (recipePickerStore.query || "").trim().toLowerCase();
  const f = recipePickerStore.filter || "all";
  let list = [...state.recipes];
  if (f === "regulars") list = list.filter(r => r.isFamilyRegular);
  else if (f === "holiday") list = list.filter(r => r.isHoliday);
  else if (f.startsWith("col:")) {
    const colId = f.slice(4);
    list = list.filter(r => Array.isArray(r.collections) && r.collections.includes(colId));
  }
  else if (f !== "all") list = list.filter(r => matchesCategoryFilter(r, f));

  if (q) {
    list = list.filter(r => {
      const hay = `${r.title || ""} ${r.energyLabel || ""} ${getRecipeStoreTag(r) || ""} ${(r.ingredients || []).map(i => i.item || "").join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }
  return list;
}

function buildRecipePickerListHtml() {
  const list = getFilteredPickerRecipes();
  const currentId = recipePickerStore.currentId;
  if (list.length === 0) {
    return `<div class="p-8 text-center text-sm text-stone-500">No recipes match "<strong>${escapeHtml(recipePickerStore.query)}</strong>". Try a different word or switch filter to <strong>All</strong>.</div>`;
  }
  return list.map(r => {
    const isCurrent = currentId && r.id === currentId;
    return `
      <button type="button" onclick="selectRecipeFromPicker('${r.id}')" class="w-full text-left px-3.5 py-2.5 rounded-xl border transition flex items-center justify-between gap-3 ${isCurrent ? "bg-emerald-50 border-emerald-400" : "bg-white hover:bg-slate-50 border-stone-200 hover:border-[#B85028]"}">
        <div class="min-w-0">
          <div class="font-bold text-sm text-stone-900 truncate">${r.isHoliday ? "🎄 " : ""}${r.isFamilyRegular ? "❤️ " : ""}${escapeHtml(r.title)}</div>
          <div class="text-[11px] text-stone-500 truncate mt-0.5">${escapeHtml(r.energyLabel || "")} • 🔪 ${escapeHtml(r.prepTime || "15 min")} • 🔥 ${escapeHtml(r.cookTime || "20 min")}</div>
        </div>
        <div class="shrink-0">
          ${isCurrent ? `<span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-700 text-white">Current</span>` : `<span class="text-xs font-extrabold text-[#B85028]">Select →</span>`}
        </div>
      </button>
    `;
  }).join("");
}

function updateRecipePickerQuery(val) {
  recipePickerStore.query = val;
  const listEl = document.getElementById("recipe-picker-list");
  const countEl = document.getElementById("recipe-picker-count");
  if (listEl) listEl.innerHTML = buildRecipePickerListHtml();
  if (countEl) countEl.textContent = `${getFilteredPickerRecipes().length} of ${state.recipes.length} recipes`;
}

function setRecipePickerFilter(f) {
  recipePickerStore.filter = f;
  renderModal();
  setTimeout(() => {
    const inp = document.getElementById("recipe-picker-search");
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  }, 20);
}

function selectRecipeFromPicker(recipeId) {
  const { mode, targetKey } = recipePickerStore;
  recipePickerStore.open = false;
  if (mode === "replace") {
    replaceDayRecipeAtIndex(targetKey, 0, recipeId);
  } else if (mode === "add") {
    addDayRecipe(targetKey, recipeId);
  } else if (mode === "calendar-add") {
    addCalendarDateRecipe(targetKey, recipeId);
  }
  renderModal();
}

function renderRecipePickerModal() {
  const { mode, label, query, filter } = recipePickerStore;
  const heading = mode === "replace"
    ? `🔄 Replace First Dish on ${label}`
    : `➕ Add Dish to ${label}`;
  const pills = [
    { id: "all", label: "All" },
    { id: "regulars", label: "❤️ Regulars" },
    { id: "holiday", label: "🎄 Holiday" },
    { id: "chicken", label: "🍗 Chicken" },
    { id: "beef", label: "🥩 Beef" },
    { id: "pork", label: "🥓 Pork" },
    { id: "pasta", label: "🍝 Pasta" },
    { id: "soup", label: "🍲 Soup / Chili" },
    { id: "salad", label: "🥗 Salad" },
    { id: "dessert", label: "🍰 Dessert" }
  ];
  if (isBarEnabled()) pills.push({ id: "drinks", label: "🍸 Drinks" });
  getProfileCustomFoodTypes().forEach(label => {
    pills.push({ id: getCustomFoodTypeKey(label), label });
  });
  getCustomCollections().forEach(col => {
    pills.push({ id: `col:${col.id}`, label: col.name });
  });

  return `
    <div class="fixed inset-0 z-50 bg-stone-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4" onclick="if(event.target === this) closeRecipePicker()">
      <div class="bg-white rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl border border-stone-200 max-h-[88vh] flex flex-col">
        <div class="flex items-center justify-between gap-3 pb-3 border-b border-stone-200">
          <div>
            <h2 class="text-lg sm:text-xl font-extrabold text-stone-900">${escapeHtml(heading)}</h2>
            <p id="recipe-picker-count" class="text-xs text-stone-500 mt-0.5">${getFilteredPickerRecipes().length} of ${state.recipes.length} recipes</p>
          </div>
          <button type="button" onclick="closeRecipePicker()" class="text-stone-400 hover:text-stone-700 text-2xl font-bold leading-none px-2">✕</button>
        </div>

        <div class="mt-3 space-y-2.5">
          <div class="relative">
            <input
              id="recipe-picker-search"
              type="text"
              value="${escapeHtml(query)}"
              oninput="updateRecipePickerQuery(this.value)"
              placeholder="🔍 Type to search recipes by name, ingredient, or source..."
              class="w-full rounded-xl border-2 border-[#33415C]/40 focus:border-[#B85028] bg-stone-50 px-3.5 py-2.5 pr-9 text-sm font-semibold text-stone-900 focus:outline-none"
            />
            ${query ? `<button type="button" onclick="document.getElementById('recipe-picker-search').value=''; updateRecipePickerQuery(''); document.getElementById('recipe-picker-search').focus();" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400 hover:text-stone-700 px-1">✕</button>` : ""}
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            ${pills.map(p => `
              <button type="button" onclick="setRecipePickerFilter('${p.id}')" class="text-[11px] font-bold px-2.5 py-1 rounded-full border transition ${filter === p.id ? "bg-[#33415C] border-[#33415C] text-white" : "bg-stone-100 hover:bg-stone-200 border-stone-200 text-stone-700"}">
                ${p.label}
              </button>
            `).join("")}
          </div>

          ${mode === "replace" ? `
            <button type="button" onclick="selectRecipeFromPicker('leftovers')" class="w-full text-left px-3.5 py-2 rounded-xl border border-dashed border-stone-300 bg-stone-50 hover:border-[#B85028] text-xs font-bold text-stone-700 transition">
              🥡 Switch ${escapeHtml(label)} to Leftovers / Take-a-Break Night (No Cooking)
            </button>
          ` : ""}
        </div>

        <div id="recipe-picker-list" class="overflow-y-auto mt-3 pr-1 space-y-2 flex-1">
          ${buildRecipePickerListHtml()}
        </div>
      </div>
    </div>
  `;
}

function renderModal() {
  const modalRoot = document.getElementById("recipe-modal-root");
  if (!modalRoot) return;

  if (cookbookStore.open) {
    modalRoot.innerHTML = renderFamilyCookbookModal();
    return;
  }

  if (recipePickerStore.open) {
    modalRoot.innerHTML = renderRecipePickerModal();
    return;
  }

  if (cookModeStore.recipeId) {
    const prevScrollEl = document.getElementById("cook-mode-scroll");
    const prevScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;
    modalRoot.innerHTML = renderCookModeModal();
    const nextScrollEl = document.getElementById("cook-mode-scroll");
    if (nextScrollEl && prevScrollTop) nextScrollEl.scrollTop = prevScrollTop;
    return;
  }

  if (tourStore.open) {
    modalRoot.innerHTML = renderOnboardingTourModal();
    return;
  }

  if (authStore.showModal) {
    modalRoot.innerHTML = renderAuthModal();
    return;
  }

  if (profileStore.showModal) {
    modalRoot.innerHTML = renderProfileManagerModal();
    return;
  }

  // 1. Dropdown List Manager Modal
  if (state.showDropdownManager) {
    const prevListEl = document.getElementById("dropdown-manager-scroll");
    const prevScrollTop = prevListEl ? prevListEl.scrollTop : 0;
    const selectedCount = state.recipes.filter(r => managerSelectionStore[r.id]).length;
    const allChecked = state.recipes.length > 0 && selectedCount === state.recipes.length;

    modalRoot.innerHTML = `
      <div class="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" onclick="if(event.target === this) closeDropdownManager()">
        <div class="bg-white rounded-3xl max-w-3xl w-full p-6 md:p-8 shadow-2xl border border-stone-200 max-h-[90vh] flex flex-col">
          <div class="flex items-start justify-between gap-4 pb-3 border-b border-stone-200">
            <div>
              <span class="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#fdf4f0] text-[#33415C]">📋 Dropdown List Manager</span>
              <h2 class="text-2xl font-extrabold text-stone-900 mt-2">View, Edit & Remove Dropdown Recipes (${state.recipes.length})</h2>
              <p class="text-xs text-stone-500 mt-1">Tap any heart or check multiple items to bulk-update Regulars or remove recipes—your scroll position stays right where you are.</p>
            </div>
            <button onclick="closeDropdownManager()" class="text-stone-400 hover:text-stone-700 text-2xl font-bold leading-none px-2">✕</button>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 py-2.5 px-2 bg-stone-50 border-b border-stone-200 rounded-xl mt-2">
            <label class="flex items-center gap-2 text-xs font-bold text-stone-700 cursor-pointer">
              <input type="checkbox" ${allChecked ? "checked" : ""} onchange="toggleManagerSelectAll()" class="w-4 h-4 rounded text-[#33415C]" />
              <span>${selectedCount > 0 ? `${selectedCount} Selected` : "Select Recipes for Bulk Action"}</span>
            </label>
            ${selectedCount > 0 ? `
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="bulkSetManagerRegular(true)" class="text-xs font-bold bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 px-2.5 py-1 rounded-lg">❤️ + Regular (${selectedCount})</button>
                <button type="button" onclick="bulkSetManagerRegular(false)" class="text-xs font-bold bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 px-2.5 py-1 rounded-lg">🤍 - Regular</button>
                <button type="button" onclick="bulkSetManagerHoliday(true)" class="text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-1 rounded-lg">🎄 + Holiday (${selectedCount})</button>
                <button type="button" onclick="bulkSetManagerHoliday(false)" class="text-xs font-bold bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 px-2.5 py-1 rounded-lg">- Holiday</button>
                <button type="button" onclick="bulkRemoveManagerSelected()" class="text-xs font-bold bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 rounded-lg">🗑️ Delete (${selectedCount})</button>
              </div>
            ` : `
              <span class="text-[11px] text-stone-400">❤️ Regulars: ${state.recipes.filter(r => r.isFamilyRegular).length} • 🎄 Holiday: ${state.recipes.filter(r => r.isHoliday).length}</span>
            `}
          </div>

          <div id="dropdown-manager-scroll" class="overflow-y-auto flex-1 divide-y divide-stone-100 my-2 pr-1">
            ${state.recipes.map((r, idx) => `
              <div class="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50 px-2 rounded-xl ${managerSelectionStore[r.id] ? 'bg-amber-50/50' : ''}">
                <div class="flex items-start gap-2.5 flex-1">
                  <input type="checkbox" ${managerSelectionStore[r.id] ? "checked" : ""} onchange="toggleManagerSelect('${r.id}')" class="mt-1 w-4 h-4 rounded text-[#33415C] cursor-pointer shrink-0" />
                  <div class="flex-1">
                    <div class="flex items-center gap-2">
                      <span class="text-xs font-bold text-stone-400">#${idx + 1}</span>
                      <span class="font-bold text-stone-900 text-sm">${r.title}</span>
                    </div>
                    <div class="text-xs text-stone-500 mt-0.5 flex flex-wrap gap-2">
                      <span>${r.energyLabel}</span>
                      <span>• Prep: ${r.prepTime}</span>
                      ${r.hasPotatoSplit ? `<span class="text-orange-800 font-semibold">• 🍠 Potato Split</span>` : ""}
                      ${r.hasFishSwap ? `<span class="text-sky-800 font-semibold">• 🍗 Grace Swap</span>` : ""}
                    </div>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button onclick="toggleFamilyRegular('${r.id}')" class="text-xs font-bold px-2.5 py-1.5 rounded-lg border ${r.isFamilyRegular ? 'bg-red-50 border-red-200 text-red-800' : 'bg-stone-50 border-stone-200 text-stone-500'}">
                    ${r.isFamilyRegular ? "❤️ Regular" : "🤍 + Regular"}
                  </button>
                  <button onclick="toggleHolidayTag('${r.id}')" class="text-xs font-bold px-2.5 py-1.5 rounded-lg border ${r.isHoliday ? 'bg-emerald-700 border-emerald-800 text-white' : 'bg-stone-50 border-stone-200 text-emerald-800'}">
                    ${r.isHoliday ? "🎄 Holiday" : "🎄 + Holiday"}
                  </button>
                  <button onclick="openRecipeModal('${r.id}')" class="text-xs bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold px-3 py-1.5 rounded-lg">
                    📖 View
                  </button>
                  <button onclick="openEditRecipeModal('${r.id}')" class="text-xs bg-[#fdf4f0] hover:bg-slate-200 text-[#33415C] font-bold px-3 py-1.5 rounded-lg">
                    ✏️ Edit
                  </button>
                  <button onclick="deleteRecipeFromDropdown('${r.id}', true)" class="text-xs bg-red-50 hover:bg-red-100 text-red-700 font-bold px-3 py-1.5 rounded-lg">
                    🗑️ Remove
                  </button>
                </div>
              </div>
            `).join("")}
          </div>

          ${(() => {
            const removedRecipes = getRemovedRecipesList();
            if (!removedRecipes.length) return "";
            return `
              <div class="border-t border-stone-200 pt-3 mt-1">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <button type="button" onclick="state.showRemovedPicker = !state.showRemovedPicker; renderModal();" class="text-xs font-extrabold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-3 py-1.5 rounded-xl">
                    ${state.showRemovedPicker ? "▼ Hide Removed Recipes" : `↺ View / Restore Individual Removed Recipes (${removedRecipes.length})`}
                  </button>
                  ${state.showRemovedPicker && removedRecipes.length > 1 ? `
                    <button type="button" onclick="restoreDefaultRecipes()" class="text-[11px] font-bold text-stone-500 hover:text-stone-800 underline">
                      Restore All (${removedRecipes.length})
                    </button>
                  ` : ""}
                </div>
                ${state.showRemovedPicker ? `
                  <div class="mt-2.5 max-h-44 overflow-y-auto divide-y divide-amber-100 bg-amber-50/40 border border-amber-200 rounded-2xl p-2.5">
                    ${removedRecipes.map(rem => `
                      <div class="py-2 px-2 flex items-center justify-between gap-2 text-xs">
                        <div class="min-w-0 flex-1">
                          <div class="font-bold text-stone-800 truncate">${rem.title}</div>
                          <div class="text-[11px] text-stone-500">${rem.energyLabel || "Removed Recipe"}</div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button type="button" onclick="restoreSingleRemovedRecipe('${rem.id}')" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1 rounded-lg">
                            ↺ Restore
                          </button>
                        </div>
                      </div>
                    `).join("")}
                  </div>
                ` : ""}
              </div>
            `;
          })()}

          <div class="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2">
              <button onclick="closeDropdownManager(); switchTab('search');" class="bg-[#B85028] hover:bg-[#33415C] text-white text-xs font-bold px-4 py-2.5 rounded-xl">
                🌐 Find / Import Online Recipe
              </button>
              ${batchEnrichStore.running ? `
                <div class="flex items-center gap-2 bg-amber-50 border border-amber-300 rounded-xl px-3 py-1.5 text-xs">
                  <span class="font-extrabold text-amber-950">⏳ Upgrading ${batchEnrichStore.doneCount}/${batchEnrichStore.totalCount}: <span class="font-semibold">${escapeHtml((batchEnrichStore.currentTitle || "").slice(0, 28))}...</span></span>
                  <button type="button" onclick="stopBatchEnrich()" class="bg-red-600 hover:bg-red-700 text-white font-bold px-2.5 py-1 rounded-lg">⏹️ Stop</button>
                </div>
              ` : (() => {
                const briefCount = state.recipes.filter(r => needsAutoStepEnrichment(r)).length;
                if (selectedCount > 0) {
                  return `<button type="button" onclick="startBatchEnrichAllBriefRecipes(true)" class="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold px-3.5 py-2.5 rounded-xl shadow-xs transition">✨ Upgrade Selected Steps &amp; Timers (${selectedCount})</button>`;
                }
                return briefCount > 0
                  ? `<button type="button" onclick="startBatchEnrichAllBriefRecipes(false)" title="Automatically run Get Detailed Chef Steps & Timers on every recipe that still has brief steps or missing timers" class="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold px-3.5 py-2.5 rounded-xl shadow-xs transition">✨ Upgrade All Brief Recipes (${briefCount})</button>`
                  : `<span class="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">✅ All Recipes Have Detailed Steps &amp; Timers!</span>`;
              })()}
            </div>
            <button onclick="closeDropdownManager()" class="bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold px-6 py-2.5 rounded-xl">Done</button>
          </div>
        </div>
      </div>
    `;
    const nextListEl = document.getElementById("dropdown-manager-scroll");
    if (nextListEl && prevScrollTop) nextListEl.scrollTop = prevScrollTop;
    return;
  }

  // 2. Edit Recipe Modal
  if (state.editingRecipeId) {
    const r = getRecipeById(state.editingRecipeId);
    if (!r) {
      state.editingRecipeId = null;
      modalRoot.innerHTML = "";
      return;
    }
    const ingLines = r.ingredients.map(i => `${i.amount && i.amount !== "1" && i.amount !== "As needed" ? i.amount + " " : ""}${i.item}`).join("\n");
    const stepLines = (r.steps || []).join("\n");

    modalRoot.innerHTML = `
      <div class="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" onclick="if(event.target === this) closeEditRecipeModal()">
        <div class="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto">
          <div class="flex items-start justify-between gap-4 pb-4 border-b border-stone-200">
            <div>
              <span class="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#fdf4f0] text-[#33415C]">✏️ Edit Recipe</span>
              <h2 class="text-xl font-extrabold text-stone-900 mt-2">Customize "${r.title}"</h2>
            </div>
            <button onclick="closeEditRecipeModal()" class="text-stone-400 hover:text-stone-700 text-2xl font-bold leading-none px-2">✕</button>
          </div>

          <form onsubmit="saveEditedRecipe(event)" class="space-y-3.5 mt-4">
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">Recipe Title (Shown in Dropdown List)</label>
              <input id="edit-recipe-title" type="text" required value="${r.title.replace(/"/g, '&quot;')}" class="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-900" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <div>
                <label class="block text-xs font-bold text-stone-700 mb-1">Badge / Label</label>
                <input id="edit-recipe-label" type="text" value="${(r.energyLabel || '').replace(/"/g, '&quot;')}" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs text-stone-800" />
              </div>
              <div>
                <label class="block text-xs font-bold text-stone-700 mb-1">🍽️ Recipe Type</label>
                <select id="edit-recipe-custom-type" class="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-xs font-bold text-stone-800 bg-white">
                  <option value="" ${!r.customType ? "selected" : ""}>Auto-Detect</option>
                  <option value="chicken" ${r.customType === "chicken" ? "selected" : ""}>🍗 Chicken</option>
                  <option value="beef" ${r.customType === "beef" ? "selected" : ""}>🥩 Beef / Steak</option>
                  <option value="pork" ${r.customType === "pork" ? "selected" : ""}>🥓 Pork</option>
                  <option value="seafood" ${r.customType === "seafood" ? "selected" : ""}>🐟 Seafood</option>
                  <option value="pasta" ${r.customType === "pasta" ? "selected" : ""}>🍝 Pasta</option>
                  <option value="soup" ${r.customType === "soup" ? "selected" : ""}>🍲 Soup / Chili</option>
                  <option value="salad" ${r.customType === "salad" ? "selected" : ""}>🥗 Salads / Bowls</option>
                  <option value="dessert" ${r.customType === "dessert" ? "selected" : ""}>🍰 Desserts</option>
                  ${isBarEnabled() ? `<option value="drinks" ${r.customType === "drinks" ? "selected" : ""}>🍸 Cocktails & Drinks</option>` : ""}
                  <option value="vegetarian" ${r.customType === "vegetarian" ? "selected" : ""}>🥬 Vegetarian</option>
                  ${getProfileCustomFoodTypes().map(label => {
                    const key = getCustomFoodTypeKey(label);
                    return `<option value="${escapeHtml(key)}" ${r.customType === key ? "selected" : ""}>${escapeHtml(label)}</option>`;
                  }).join("")}
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-stone-700 mb-1">🏪 Store / Reel Collection</label>
                <select id="edit-recipe-store-tag" class="w-full rounded-xl border border-stone-300 px-2.5 py-2 text-xs font-bold text-stone-800 bg-white">
                  <option value="" ${!getRecipeStoreTag(r) ? "selected" : ""}>None / General</option>
                  <option value="Aldi" ${getRecipeStoreTag(r) === "Aldi" ? "selected" : ""}>🏪 Aldi</option>
                  <option value="Trader Joe's" ${getRecipeStoreTag(r) === "Trader Joe's" ? "selected" : ""}>🏪 Trader Joe's</option>
                  <option value="Costco" ${getRecipeStoreTag(r) === "Costco" ? "selected" : ""}>🏪 Costco</option>
                  <option value="Sam's Club" ${getRecipeStoreTag(r) === "Sam's Club" ? "selected" : ""}>🏪 Sam's Club</option>
                  <option value="Publix" ${getRecipeStoreTag(r) === "Publix" ? "selected" : ""}>🏪 Publix</option>
                  <option value="Walmart" ${getRecipeStoreTag(r) === "Walmart" ? "selected" : ""}>🏪 Walmart</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-stone-700 mb-1">Prep Time</label>
                <input id="edit-recipe-prep" type="text" value="${(r.prepTime || '').replace(/"/g, '&quot;')}" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs text-stone-800" />
              </div>
              <div>
                <label class="block text-xs font-bold text-stone-700 mb-1">Cook Time</label>
                <input id="edit-recipe-cook" type="text" value="${(r.cookTime || '').replace(/"/g, '&quot;')}" class="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs text-stone-800" />
              </div>
            </div>
            <div class="flex flex-wrap gap-4 py-1 text-xs font-semibold text-stone-800">
              <label class="flex items-center gap-2 cursor-pointer">
                <input id="edit-recipe-regular" type="checkbox" ${r.isFamilyRegular ? "checked" : ""} class="rounded text-[#B85028]" />
                <span>❤️ Include in ${getActiveProfile().id === "dawn" ? "Dawn's Regular" : "Regulars / Favorites"}</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input id="edit-recipe-holiday" type="checkbox" ${r.isHoliday ? "checked" : ""} class="rounded text-emerald-700" />
                <span>🎄 Tag for Holiday / Christmas Shortlist</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer ${getActiveProfile().id === "dawn" ? "" : "hidden"}">
                <input id="edit-recipe-potato" type="checkbox" ${r.hasPotatoSplit ? "checked" : ""} class="rounded text-[#B85028]" />
                <span>🍠 Include Sweet Potato Split (Dawn & Mom)</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer ${getActiveProfile().id === "dawn" || getActiveDietary().seafoodSwapBar ? "" : "hidden"}">
                <input id="edit-recipe-fish" type="checkbox" ${r.hasFishSwap ? "checked" : ""} class="rounded text-[#B85028]" />
                <span>🍗 Include No-Seafood Swap</span>
              </label>
            </div>
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">Ingredients (one per line — automatically updates your Grocery List)</label>
              <textarea id="edit-recipe-ings" rows="6" class="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-mono text-stone-800">${ingLines}</textarea>
            </div>
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">Cooking Steps (one step per line)</label>
              <textarea id="edit-recipe-steps" rows="4" class="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-xs text-stone-800">${stepLines}</textarea>
            </div>
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">${getActiveProfile().id === "dawn" ? "Mom's Shopping Tip" : "Shopping Tip"}</label>
              <input id="edit-recipe-tip" type="text" value="${(r.momShoppingTip || '').replace(/"/g, '&quot;')}" class="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-xs text-stone-800" />
            </div>
            <div>
              <label class="block text-xs font-bold text-stone-700 mb-1">🎬 Video / Source Recipe Link (Instagram Reel, YouTube, TikTok, or Blog URL — shows in Cook Mode!)</label>
              <input id="edit-recipe-url" type="url" value="${(r.sourceUrl || extractFirstUrlFromText(r.cookbookNote || '') || '').replace(/"/g, '&quot;')}" placeholder="https://www.instagram.com/reel/... or https://..." class="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-xs text-stone-800" />
            </div>

            <div class="pt-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="deleteRecipeFromDropdown('${r.id}', false)" class="text-xs bg-red-50 hover:bg-red-100 text-red-700 font-bold px-3.5 py-2.5 rounded-xl">
                  🗑️ Remove Recipe
                </button>
                <button id="edit-repull-btn" type="button" onclick="repullRecipeInEditModal('${r.id}')" ${isRepullingRecipeId === r.id ? "disabled" : ""} title="Re-fetch fresh ingredients & cooking steps from the Source Link above" class="text-xs bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-bold px-3 py-2.5 rounded-xl transition disabled:opacity-60">
                  ${isRepullingRecipeId === r.id ? "⏳ Re-Pulling..." : "🔄 Re-Pull Link"}
                </button>
              </div>
              <div class="flex gap-2">
                <button type="button" onclick="closeEditRecipeModal()" class="bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold px-4 py-2.5 rounded-xl">Cancel</button>
                <button type="submit" class="bg-[#B85028] hover:bg-[#33415C] text-white text-xs font-extrabold px-5 py-2.5 rounded-xl shadow">💾 Save Changes</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
    return;
  }

  if (!state.activeRecipeModal) {
    modalRoot.innerHTML = "";
    return;
  }
  const r = getRecipeById(state.activeRecipeModal);
  if (!r) {
    modalRoot.innerHTML = "";
    return;
  }

  const profile = getActiveProfile();
  const d = getActiveDietary();
  const isDawn = profile.id === "dawn";
  const graceSwap = getGraceSwapConfig();
  const seasoningConfig = getSeafoodSeasoningConfig();
  const baseServings = getRecipeBaseServings(r);
  const activeServings = getActiveServingsForRecipe(r);
  const scaleFactor = activeServings / baseServings;
  const servingChoices = [2, 4, 6, 8];
  const recipeMediaInfo = getRecipeVideoAndSourceInfo(r);

  modalRoot.innerHTML = `
    <div class="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto" onclick="if(event.target === this) closeRecipeModal()">
      <div class="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto">
        <div class="flex items-start justify-between gap-4 pb-4 border-b border-stone-100">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-xs font-bold px-2.5 py-1 rounded-full bg-[#fdf4f0] text-[#33415C]">${r.energyLabel}</span>
              <button type="button" onclick="toggleHolidayTag('${r.id}')" class="text-xs font-bold px-2.5 py-1 rounded-full border transition ${r.isHoliday ? "bg-emerald-700 border-emerald-800 text-white" : "bg-white border-stone-300 text-emerald-800 hover:bg-emerald-50"}">
                ${r.isHoliday ? "🎄 Holiday Shortlist ✓" : "🎄 + Tag for Holiday"}
              </button>
              ${recipeMediaInfo ? `<a href="${escapeHtml(recipeMediaInfo.url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-amber-100 hover:bg-[#B85028] text-amber-950 hover:text-white transition inline-flex items-center gap-1">${recipeMediaInfo.buttonLabel} ↗</a>` : ""}
            </div>
            <h2 class="text-2xl font-extrabold text-stone-900 mt-2">${r.title}</h2>
            <div class="flex flex-wrap items-center gap-3 text-xs text-stone-500 mt-1.5">
              <span>Prep: <strong>${r.prepTime}</strong> • Cook: <strong>${r.cookTime}</strong></span>
              <div class="inline-flex items-center gap-1 bg-stone-100 border border-stone-200 rounded-xl px-2 py-0.5">
                <span class="text-[10px] font-extrabold uppercase text-stone-600">Servings:</span>
                ${servingChoices.map(sv => `
                  <button type="button" onclick="setActiveServingsForRecipe('${r.id}', ${sv})" class="text-xs font-extrabold px-2 py-0.5 rounded-lg transition ${activeServings === sv ? 'bg-[#33415C] text-white' : 'text-stone-700 hover:bg-white'}">${sv}</button>
                `).join("")}
              </div>
            </div>
          </div>
          <button onclick="closeRecipeModal()" class="text-stone-400 hover:text-stone-700 text-2xl font-bold leading-none px-2">✕</button>
        </div>

        <div class="space-y-3 my-4">
          ${r.macros && (r.macros.calories || r.macros.proteinGrams) ? `
            <div class="grid grid-cols-5 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
              <div><div class="text-xs font-extrabold text-stone-900">${r.macros.calories || 0}</div><div class="text-[10px] text-stone-500">Cal/srv</div></div>
              <div><div class="text-xs font-extrabold text-emerald-700">${r.macros.proteinGrams || 0}g</div><div class="text-[10px] text-stone-500">Protein</div></div>
              <div><div class="text-xs font-extrabold text-sky-700">${r.macros.fiberGrams || 0}g</div><div class="text-[10px] text-stone-500">Fiber</div></div>
              <div><div class="text-xs font-extrabold text-amber-700">${r.macros.carbsGrams || 0}g</div><div class="text-[10px] text-stone-500">Carbs</div></div>
              <div><div class="text-xs font-extrabold text-stone-700">${r.macros.fatGrams || 0}g</div><div class="text-[10px] text-stone-500">Fat</div></div>
            </div>
          ` : ""}
          ${r.glp1Tip ? `
            <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950">
              <strong>💪 Smart Portion / GLP-1 Tip:</strong> ${escapeHtml(r.glp1Tip)}
            </div>
          ` : ""}
          ${r.cookbookNote ? `
            <div class="${r.isHowSweetEats ? 'bg-rose-50 border-rose-200 text-rose-950' : 'bg-slate-50 border-slate-200 text-[#33415C]'} border rounded-xl p-3 text-xs">
              <strong>Note:</strong> ${r.cookbookNote}
            </div>
          ` : ""}
          ${isGraceSwapEnabled() && (isDawn || d.seafoodSwapBar) && r.hasFishSwap ? `
            <div class="bg-sky-50 border border-sky-200 rounded-xl p-3 text-xs text-sky-950 space-y-2">
              <div>
                <strong>🍗 Grace's Configured Swap (${graceSwap.label}):</strong> ${graceSwap.cookInstruction}
              </div>
              ${seasoningConfig.boostNote ? `<div class="p-2 rounded-lg bg-[#fdf4f0]/80 text-[#33415C] font-semibold">🔥 ${seasoningConfig.boostNote}</div>` : ""}
            </div>
          ` : ""}
          ${isDawn && r.hasPotatoSplit ? `
            <div class="bg-orange-50 border border-orange-200 rounded-xl p-3 text-xs text-orange-950">
              <strong>🍠 Sweet Potato Split (Dawn & Mom vs. Husband & Grace):</strong> ${r.potatoSwapNote}
            </div>
          ` : ""}
          <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950">
            <strong>🛒 ${isDawn ? "Mom's Shopping Tip" : "Shopping Tip"}:</strong> ${r.momShoppingTip}
          </div>
          ${isBarEnabled() && drinkPairingStore.targetKey === r.id && drinkPairingStore.pairing ? renderDrinkPairingCardHtml(drinkPairingStore.pairing) : ""}
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-5">
          <div>
            <h3 class="font-bold text-stone-900 text-sm uppercase tracking-wider mb-2.5">🥕 Ingredients${getActiveDietary().glutenFree || getActiveDietary().dairyFree ? ` (${[getActiveDietary().glutenFree ? "GF" : "", getActiveDietary().dairyFree ? "DF" : ""].filter(Boolean).join("/")})` : ""}</h3>
            <ul class="space-y-2 text-sm">
              ${r.ingredients.map(i => {
                if (i.isGraceSwap) {
                  if (!graceSwap.groceryItem) return "";
                  return `
                    <li class="border-b border-sky-100 bg-sky-50/60 p-1.5 rounded-lg">
                      <div class="font-bold text-sky-950">🍗 ${graceSwap.groceryItem} <span class="text-sky-800 font-bold">(${scaleAmountString(graceSwap.groceryAmount, scaleFactor)})</span></div>
                      <div class="text-xs text-sky-700">Grace's configured No-Seafood Swap</div>
                    </li>
                  `;
                }
                return `
                  <li class="border-b border-stone-100 pb-2">
                    <div class="flex flex-wrap items-baseline gap-1.5">
                      <span class="inline-block font-extrabold text-[#B85028] bg-[#fdf4f0] border border-[#B85028]/30 px-2 py-0.5 rounded-lg text-xs">${scaleAmountString(i.amount, scaleFactor)}</span>
                      <span class="font-bold text-stone-900">${i.item}</span>
                    </div>
                    ${i.swappedFrom ? `<div class="text-[11px] font-semibold text-amber-900 mt-0.5">🔄 Original recipe: ${i.originalAmount ? scaleAmountString(i.originalAmount, scaleFactor) + " " : ""}${i.swappedFrom}</div>` : ""}
                    <div class="text-[11px] text-stone-400 mt-0.5">Aisle: ${i.aisle || "Pantry"}${i.note && !i.swappedFrom ? ` • ${i.note}` : ""}</div>
                  </li>
                `;
              }).join("")}
            </ul>
          </div>
          <div>
            <h3 class="font-bold text-stone-900 text-sm uppercase tracking-wider mb-2.5">🤝 Helper Early Prep</h3>
            <ul class="space-y-2 mb-5">
              ${r.helperTasks.map(ht => `
                <li class="bg-stone-50 rounded-xl p-2.5 text-xs border border-stone-200">
                  <strong class="text-[#33415C]">${ht.assignee}:</strong> ${ht.task}
                </li>
              `).join("")}
            </ul>

            <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 class="font-bold text-stone-900 text-sm uppercase tracking-wider">👩‍🍳 Detailed Cooking Steps</h3>
              <button type="button" onclick="enrichRecipeCookingDetails('${r.id}')" ${isEnrichingRecipeId === r.id ? "disabled" : ""} class="text-[11px] font-extrabold bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 px-2.5 py-1 rounded-xl transition">
                ${isEnrichingRecipeId === r.id ? "⏳ Expanding..." : "✨ Expand Detailed Steps"}
              </button>
            </div>
            <ol class="space-y-2.5 text-sm text-stone-700 list-decimal list-inside">
              ${r.steps.map(s => `<li class="leading-relaxed">${s}</li>`).join("")}
            </ol>
          </div>
        </div>

        <div class="mt-6 pt-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-stone-600">+ Add to Plan & Grocery List:</span>
            <select onchange="if(this.value){ addDayRecipe(this.value, '${r.id}'); this.value=''; }" class="text-xs rounded-xl border border-stone-300 px-3 py-2 bg-stone-50 font-semibold">
              <option value="">Select Day or Holiday Slot...</option>
              ${buildPlanTargetSelectOptionsHtml(false)}
            </select>
          </div>
          <div class="flex flex-wrap gap-2">
            <button onclick="openCookMode('${r.id}')" class="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl">👩‍🍳 Start Cook Mode</button>
            ${isBarEnabled() ? `
              <button type="button" onclick="suggestDrinkPairing('${r.id}')" ${drinkPairingStore.isLoading && drinkPairingStore.targetKey === r.id ? "disabled" : ""} class="bg-rose-800 hover:bg-rose-900 disabled:opacity-60 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl">
                ${drinkPairingStore.isLoading && drinkPairingStore.targetKey === r.id ? "⏳ Pairing..." : "🍷 Pair a Drink"}
              </button>
            ` : ""}
            <button onclick="openEditRecipeModal('${r.id}')" class="bg-[#fdf4f0] hover:bg-slate-200 text-[#33415C] text-xs font-bold px-4 py-2.5 rounded-xl">✏️ Edit Recipe</button>
            <button onclick="deleteRecipeFromDropdown('${r.id}', false)" class="bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold px-3.5 py-2.5 rounded-xl">🗑️ Remove</button>
            <button onclick="closeRecipeModal(); switchTab('grocery');" class="bg-[#33415C] hover:bg-[#B85028] text-white text-xs font-bold px-4 py-2.5 rounded-xl">🛒 Grocery List</button>
            <button onclick="closeRecipeModal()" class="bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold px-5 py-2.5 rounded-xl">Done</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function isDarkMode() {
  return document.documentElement.classList.contains("dark");
}

function toggleDarkMode() {
  const nextDark = !isDarkMode();
  document.documentElement.classList.toggle("dark", nextDark);
  try {
    localStorage.setItem("ft_dark_mode", nextDark ? "1" : "0");
  } catch (_) {}
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", nextDark ? "#0b1120" : "#33415C");
  renderHeaderForProfile();
  showToast(nextDark ? "🌙 Dark Mode enabled" : "☀️ Light Mode enabled");
}

function renderHeaderForProfile() {
  const profile = getActiveProfile();
  const d = profile.dietary || {};
  const isDawn = profile.id === "dawn";

  document.title = `${profile.name} — Meal Planner & Grocery Hub`;

  const emojiEl = document.getElementById("header-emoji");
  if (emojiEl) {
    const avatarUrl = getProfileAvatarUrl(profile);
    if (avatarUrl) {
      emojiEl.innerHTML = `<img src="${avatarUrl}" alt="${(profile.name || "Avatar").replace(/"/g, "&quot;")}" class="w-full h-full object-cover" />`;
    } else {
      emojiEl.textContent = profile.emoji || "🍽️";
    }
  }

  const titleEl = document.getElementById("header-title");
  if (titleEl) titleEl.textContent = profile.name;

  const badgesEl = document.getElementById("header-badges");
  if (badgesEl) {
    const badges = [];
    if (d.glutenFree && d.dairyFree) {
      badges.push(`<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">100% GF & DF</span>`);
    } else {
      if (d.glutenFree) badges.push(`<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">Gluten-Free</span>`);
      if (d.dairyFree) badges.push(`<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900">Dairy-Free</span>`);
    }
    if (d.noSourCream) badges.push(`<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#fdf4f0] text-[#33415C]">🚫 No Sour Cream / Cream Cheese</span>`);
    if (d.vegetarian) badges.push(`<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-lime-100 text-lime-900">🥬 Vegetarian</span>`);
    if (d.noSeafood) badges.push(`<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900">🚫 No Seafood</span>`);
    if (d.nutFree) badges.push(`<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-900">🥜 Nut-Free</span>`);
    if (d.lowCarb) badges.push(`<span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-900">🥑 Low-Carb</span>`);
    badgesEl.innerHTML = badges.join("");
  }

  const subtitleEl = document.getElementById("header-subtitle");
  if (subtitleEl) {
    if (profile.subtitle) {
      subtitleEl.textContent = profile.subtitle;
    } else if (isDawn) {
      subtitleEl.innerHTML = `<strong>❤️ Dawn, Husband, Grace & Mom</strong> • <strong>🐟 Seasoned Salmon/Shrimp + Grace's Swap</strong> • <strong>🍠 Sweet Potato Split</strong>`;
    } else {
      const parts = [];
      if (profile.members) parts.push(`❤️ ${profile.members}`);
      if (d.dislikes) parts.push(`🚫 Avoid: ${d.dislikes}`);
      subtitleEl.textContent = parts.join(" • ") || "Personalized Weekly Meal Plan & Grocery List";
    }
  }

  const controlsEl = document.getElementById("header-profile-controls");
  if (controlsEl) {
    const userInitials = (() => {
      const raw = String(authStore.user?.name || "").trim();
      if (!raw) return "ME";
      const parts = raw.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      return raw.slice(0, 2).toUpperCase();
    })();
    const authBtn = authStore.user
      ? `<button onclick="openAuthModal()" title="Account & Household Invites (${escapeHtml(authStore.user.name)})" class="text-[11px] font-bold px-2 sm:px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 transition whitespace-nowrap">👤 <span class="sm:hidden">${escapeHtml(userInitials)}</span><span class="hidden sm:inline">${escapeHtml(authStore.user.name)}</span></button>`
      : `<button onclick="openAuthModal('login')" title="Sign In or Join with Invite Code" class="text-[11px] font-bold px-2 sm:px-2.5 py-1 rounded-full bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 transition whitespace-nowrap">👤 <span class="hidden sm:inline">Sign In</span></button>`;

    const darkBtn = `<button type="button" onclick="toggleDarkMode()" title="${isDarkMode() ? "Switch to Light Mode" : "Switch to Dark Mode"}" class="text-[11px] font-bold px-2 sm:px-2.5 py-1 rounded-full border transition whitespace-nowrap ${isDarkMode() ? "bg-amber-400/20 border-amber-400/50 text-amber-200 hover:bg-amber-400/30" : "bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-300"}">${isDarkMode() ? `☀️<span class="hidden sm:inline"> Light</span>` : `🌙<span class="hidden sm:inline"> Dark</span>`}</button>`;

    if (profileStore.hasPin && !profileStore.isAdminUnlocked) {
      const hasMultiHouseholds = profileStore.profiles.length > 1;
      const switcherHtml = hasMultiHouseholds
        ? `<select onchange="switchProfile(this.value)" title="Switch Household" class="text-xs font-bold rounded-full border border-stone-300 bg-stone-50 hover:bg-stone-100 px-2 sm:px-2.5 py-1 text-stone-700 cursor-pointer max-w-[110px] sm:max-w-none">${profileStore.profiles.map(p => `<option value="${p.id}" ${p.id === profile.id ? "selected" : ""}>${isImageAvatar(p.emoji) || p.id === "dawn" ? "👩🏻‍🦱" : (p.emoji || "🍽️")} ${p.name}</option>`).join("")}</select>`
        : "";
      controlsEl.innerHTML = `
        ${switcherHtml}
        ${authBtn}
        ${darkBtn}
        <button onclick="openOnboardingTour(0)" title="Quick App Tour & Feature Guide" class="text-[11px] font-bold px-2 sm:px-2.5 py-1 rounded-full bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 transition whitespace-nowrap">
          ❓<span class="hidden sm:inline"> Guide</span>
        </button>
        <button onclick="openProfileManager(${authStore.user ? `'${profile.id}'` : ""})" title="${authStore.user ? "Household Settings & Dietary Rules" : "Admin Login"}" class="text-[11px] font-bold px-2 sm:px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[#33415C] border border-slate-300 transition whitespace-nowrap">
          ${authStore.user ? `⚙️<span class="hidden sm:inline"> My Household</span>` : `🔒<span class="hidden sm:inline"> Admin</span>`}
        </button>
      `;
    } else {
      const optionsHtml = profileStore.profiles.map(p =>
        `<option value="${p.id}" ${p.id === profile.id ? "selected" : ""}>${isImageAvatar(p.emoji) || p.id === "dawn" ? "👩🏻‍🦱" : (p.emoji || "🍽️")} ${p.name}</option>`
      ).join("");
      controlsEl.innerHTML = `
        <select onchange="switchProfile(this.value)" title="Switch Household Profile" class="text-xs font-bold rounded-full border border-stone-300 bg-stone-50 hover:bg-stone-100 px-2 sm:px-2.5 py-1 text-stone-700 cursor-pointer max-w-[110px] sm:max-w-none">
          ${optionsHtml}
        </select>
        ${authBtn}
        ${darkBtn}
        <button onclick="openOnboardingTour(0)" title="Quick App Tour & Feature Guide" class="text-[11px] font-bold px-2 sm:px-2.5 py-1 rounded-full bg-[#fdf4f0] hover:bg-[#B85028] text-[#B85028] hover:text-white border border-[#B85028]/35 transition whitespace-nowrap">
          ❓<span class="hidden sm:inline"> Guide</span>
        </button>
        <button onclick="openProfileManager()" title="Manage Profiles & Dietary Rules" class="text-[11px] font-bold px-2 sm:px-2.5 py-1 rounded-full bg-[#33415C] hover:bg-[#B85028] text-white transition whitespace-nowrap">
          ⚙️<span class="hidden sm:inline"> Profiles</span>
        </button>
      `;
    }
  }
}

function renderApp() {
  renderHeaderForProfile();
  const isDawn = getActiveProfile().id === "dawn";
  const navTabs = [
    { id: "planner", label: isDawn ? "📅 Dawn's Plan" : "📅 Weekly Plan" },
    { id: "converter", label: "📚 Recipes" },
    { id: "search", label: "🌐 Online Search" },
    { id: "create", label: "✨ Create Recipe" },
    { id: "fridge", label: "📸 Fridge to Meals" },
    { id: "grocery", label: "🛒 Grocery List" },
    { id: "helpers", label: "🤝 Prep Tasks" }
  ];

  const navEl = document.getElementById("nav-tabs");
  if (navEl) {
    navEl.innerHTML = navTabs.map(t => `
      <button onclick="switchTab('${t.id}')" class="px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm transition whitespace-nowrap ${
        state.activeTab === t.id
          ? "bg-[#33415C] text-white shadow-sm"
          : "bg-stone-50 text-stone-700 hover:bg-stone-100 border border-stone-200"
      }">
        ${t.label}
      </button>
    `).join("");
  }

  const mainEl = document.getElementById("app-main");
  if (!mainEl) return;

  if (authStore.requireOnboarding && !authStore.user) {
    mainEl.innerHTML = `
      <div class="max-w-xl mx-auto my-12 bg-white rounded-3xl border border-stone-200 p-8 text-center shadow-sm">
        <div class="text-4xl mb-3">🍽️</div>
        <h2 class="text-2xl font-extrabold text-stone-900">Welcome to Family Table</h2>
        <p class="text-sm text-stone-600 mt-2">Create your own private Household Profile (complete with 6 starter recipes, AI recipe importer, and smart aisle-grouped grocery list) or sign in to an existing household.</p>
        <div class="mt-5 flex flex-wrap justify-center gap-3">
          <button onclick="openAuthModal('register')" class="bg-[#B85028] hover:bg-[#33415C] text-white font-bold text-sm px-5 py-2.5 rounded-xl transition">✨ Create Household Profile</button>
          <button onclick="openAuthModal('login')" class="bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-sm px-5 py-2.5 rounded-xl transition">🔑 Sign In</button>
        </div>
      </div>
    `;
    return;
  }

  if (state.activeTab === "planner") {
    mainEl.innerHTML = renderPlannerView();
  } else if (state.activeTab === "search") {
    mainEl.innerHTML = renderOnlineSearchView();
  } else if (state.activeTab === "grocery") {
    mainEl.innerHTML = renderGroceryView();
  } else if (state.activeTab === "helpers") {
    mainEl.innerHTML = renderHelpersView();
  } else if (state.activeTab === "create") {
    mainEl.innerHTML = renderCustomRecipeStudioView();
  } else if (state.activeTab === "fridge") {
    mainEl.innerHTML = renderFridgeToMealView();
    if (fridgeState.cameraOpen) attachFridgeWebcamToVideoEl();
  } else {
    mainEl.innerHTML = renderConverterAndLibraryView();
  }
}

window.addEventListener("DOMContentLoaded", async () => {
  await loadCurrentUser();
  if (authStore.user) {
    try { localStorage.setItem("ft_household_claimed", "1"); } catch (_) {}
    if (authStore.households.length > 0 && !authStore.households.some(h => h.id === profileStore.activeProfileId)) {
      profileStore.activeProfileId = authStore.households[0].id;
      try { localStorage.setItem("recipe_app_active_profile", profileStore.activeProfileId); } catch (_) {}
    }
  } else if (!hasExistingDeviceHousehold()) {
    authStore.requireOnboarding = true;
    authStore.showModal = true;
    authStore.authTab = "register";
  }
  await loadState();
  renderApp();
  renderModal();
  maybeAutoOpenOnboardingTour();
  handleIncomingAndroidShareTarget();
  setInterval(syncFromServerSilently, 20000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncFromServerSilently();
  });
  document.addEventListener("paste", e => {
    if (profileStore.showModal || authStore.showModal) return;
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          if (state.activeTab === "fridge") {
            e.preventDefault();
            showToast("📋 Pasted screenshot — scanning with Gemini...");
            processFridgeImageFile(file);
            return;
          }
          if (state.activeTab === "search" || state.activeTab === "converter") {
            e.preventDefault();
            state.activeTab = "search";
            showToast("📋 Attached screenshot to Social Recipe Importer!");
            processSocialScreenshotFile(file);
            return;
          }
        }
      }
    }
  });
  window.addEventListener("popstate", () => {
    if (fridgeState.cameraOpen) {
      stopFridgeWebcam();
    } else if (cookModeStore.recipeId) {
      closeCookMode();
    } else if (tourStore.open) {
      closeOnboardingTour(true);
    } else if (authStore.showModal) {
      closeAuthModal();
    } else if (profileStore.showModal) {
      closeProfileManager();
    } else if (state.showDropdownManager) {
      closeDropdownManager();
    } else if (state.editingRecipeId) {
      closeEditRecipeModal();
    } else if (state.activeRecipeModal) {
      closeRecipeModal();
    } else if (state.activeTab !== "planner") {
      state.activeTab = "planner";
      renderApp();
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (fridgeState.cameraOpen) stopFridgeWebcam();
      else if (cookModeStore.recipeId) closeCookMode();
      else if (tourStore.open) closeOnboardingTour(true);
      else if (authStore.showModal) closeAuthModal();
      else if (profileStore.showModal) closeProfileManager();
      else if (state.showDropdownManager) closeDropdownManager();
      else if (state.editingRecipeId) closeEditRecipeModal();
      else if (state.activeRecipeModal) closeRecipeModal();
    }
  });
});
