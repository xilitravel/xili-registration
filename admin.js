// =====================================================
// 囍莉旅遊｜管理後台
// Google Apps Script API 版本
// =====================================================


// =====================================================
// API 設定
// =====================================================

const API_URL =
  "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
const TRIPS_JSON_URL = "https://xilitravel.github.io/xili-registration/trips.json";


// =====================================================
// 系統資料
// =====================================================

let tripsData = [];

let boardingData = [];

let registrationData = [];

let paymentData = [];
let adminToken = "";


// =====================================================
// API 呼叫
// =====================================================

async function apiGet(action) {

  const url =
    API_URL +
    "?action=" +
    encodeURIComponent(action);

  const response = await fetch(url);

  const result = await response.json();

  if (!result.success) {

    throw new Error(
      result.message || "API 讀取失敗"
    );

  }

  return result.data;

}


async function apiPost(payload) {

  const response = await fetch(API_URL, {

    method: "POST",

    headers: {
      "Content-Type": "text/plain;charset=utf-8"
    },

    body: JSON.stringify(payload)

  });

  const result = await response.json();

  if (!result.success) {

    throw new Error(
      result.message || "API 儲存失敗"
    );

  }

  return result.data;

}


async function adminLogin(password) {
  const result = await apiPost({ action: "adminLogin", password });
  adminToken = result.token;
  return adminToken;
}

async function adminGetRegistrations() {
  if (!adminToken) await adminLogin();
  try {
    return await apiPost({ action: "adminGetRegistrations", token: adminToken });
  } catch (error) {
    adminToken = "";
    throw error;
  }
}

// =====================================================
// HTML 安全處理
// =====================================================

function escapeHTML(value) {

  return String(value ?? "")

    .replace(/&/g, "&amp;")

    .replace(/</g, "&lt;")

    .replace(/>/g, "&gt;")

    .replace(/"/g, "&quot;")

    .replace(/'/g, "&#039;");

}


// =====================================================
// 頁面切換
// =====================================================

const navButtons =
  document.querySelectorAll(".admin-nav-btn");

const adminSections =
  document.querySelectorAll(".admin-section");


navButtons.forEach(button => {

  button.addEventListener("click", () => {

    const sectionId =
      button.dataset.section;

    navButtons.forEach(btn => {

      btn.classList.remove("active");

    });

    adminSections.forEach(section => {

      section.classList.remove("active");

    });

    button.classList.add("active");

    const targetSection =
      document.getElementById(sectionId);

    if (targetSection) {

      targetSection.classList.add("active");

    }

  });

});


// =====================================================
// 載入全部資料
// =====================================================

async function loadAllData() {

  try {

    await loadTrips();

    await loadBoardingLocations();

    await loadRegistrations();

    await loadPayments();

    updateDashboard();

    populateTripFilters();

  } catch (error) {

    console.error(error);

    alert(
      "資料載入失敗：\n\n" +
      error.message
    );

  }

}


// =====================================================
// 行程管理
// =====================================================

async function loadTrips() {
  // 登入後先執行一次舊行程遷移；之後只會讀取 GitHub 靜態 JSON。
  await apiPost({ action: "migrateTrips", token: adminToken });
  const response = await fetch(TRIPS_JSON_URL + "?t=" + Date.now(), { cache: "no-store" });
  if (!response.ok) throw new Error("讀取 trips.json 失敗（HTTP " + response.status + "）");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("trips.json 格式錯誤");
  tripsData = data;
  renderTrips();
  renderDashboardTripList();
}


let dashboardSelectedTripId = "";

function setDashboardText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function getTripRegistrations(trip) {
  const tripId = String(trip.tripId || trip.id || "");
  const tripName = String(trip.name || trip.title || "");
  return (Array.isArray(registrationData) ? registrationData : []).filter(item =>
    (tripId && String(item.tripId || "") === tripId) ||
    (!item.tripId && String(item.tripName || "") === tripName) ||
    String(item.tripName || "") === tripName
  );
}

function renderDashboardTripList() {
  const list = document.getElementById("dashboardTripList");
  if (!list) return;

  if (!Array.isArray(tripsData) || tripsData.length === 0) {
    list.innerHTML = '<div class="dashboard-trip-empty">目前尚無行程資料</div>';
    const statsName = document.getElementById("dashboardStatsTripName");
    if (statsName) statsName.textContent = "目前尚無行程";
    const statsContent = document.getElementById("dashboardTripStatsContent");
    if (statsContent) statsContent.innerHTML = '<div class="dashboard-stats-placeholder">新增行程後，這裡會顯示報名與行程統計</div>';
    return;
  }

  if (!tripsData.some(t => String(t.tripId || t.id || "") === String(dashboardSelectedTripId))) {
    dashboardSelectedTripId = String(tripsData[0].tripId || tripsData[0].id || "");
  }

  list.innerHTML = tripsData.map(trip => {
    const id = String(trip.tripId || trip.id || "");
    const title = trip.name || trip.title || "未命名行程";
    const date = trip.date || trip.dateText || "日期未設定";
    const count = getTripRegistrations(trip).length;
    const selected = id === dashboardSelectedTripId;
    return `<button type="button" class="dashboard-trip-item${selected ? " active selected" : ""}" data-dashboard-trip="${escapeHTML(id)}" aria-pressed="${selected}">
      <span class="dashboard-trip-item-date">${escapeHTML(date)}</span>
      <strong class="dashboard-trip-item-name">${escapeHTML(title)}</strong>
      <span class="dashboard-trip-item-count">報名 ${count} 人／${Number(trip.maxPeople || 0) || "不限"} 人</span>
    </button>`;
  }).join("");

  renderDashboardTripStats();
}

function renderDashboardTripStats() {
  const heading = document.getElementById("dashboardStatsTripName");
  const content = document.getElementById("dashboardTripStatsContent");
  if (!content) return;

  const trip = (tripsData || []).find(t => String(t.tripId || t.id || "") === String(dashboardSelectedTripId));
  if (!trip) {
    if (heading) heading.textContent = "請選擇左側行程";
    content.innerHTML = '<div class="dashboard-stats-placeholder">請選擇左側行程</div>';
    return;
  }

  const tripName = trip.name || trip.title || "未命名行程";
  if (heading) heading.textContent = tripName;
  const registrations = getTripRegistrations(trip);
  const orders = (Array.isArray(paymentData) ? paymentData : []).filter(order =>
    String(order.tripId || "") === String(trip.tripId || trip.id || "") ||
    String(order.tripName || "") === String(tripName)
  );

  const boarding = {};
  registrations.forEach(item => {
    [item.boarding1, item.boarding2].filter(Boolean).forEach(name => {
      boarding[name] = (boarding[name] || 0) + 1;
    });
  });

  const rooms = {};
  registrations.forEach(item => {
    const room = String(item.room || item.roomType || "").trim();
    if (room) rooms[room] = (rooms[room] || 0) + 1;
  });

  const countList = obj => Object.keys(obj).length
    ? Object.entries(obj).map(([name, count]) => `<li>${escapeHTML(name)}：${count} 人</li>`).join("")
    : "<li>目前沒有資料</li>";

  const headerImage = (file, alt, title) =>
    `<img class="dashboard-info-title-image" src="${file}" alt="${alt}" title="${title}" loading="eager" draggable="false">`;

  const boardingSection = `
    <section class="dashboard-info-section">
      ${headerImage("dashboard-boarding-point.webp", "上車地點", "上車地點")}
      <ul>${countList(boarding)}</ul>
    </section>`;

  const lodgingEnabled = trip.lodging === true || String(trip.lodging).toLowerCase() === "true";
  const roomOptions = Array.isArray(trip.roomTypes) ? trip.roomTypes.filter(Boolean) : [];
  const hasRoomSetting = lodgingEnabled && roomOptions.length > 0;
  const roomSection = hasRoomSetting ? `
    <section class="dashboard-info-section">
      ${headerImage("dashboard-room-type.webp", "房型", "房型")}
      <ul>${countList(rooms)}</ul>
    </section>` : "";

  const meals = Array.isArray(trip.meals) ? trip.meals.filter(item => item && item.provided === true) : [];
  const mealSection = meals.length ? `
    <section class="dashboard-info-section">
      ${headerImage("dashboard-meal.webp", "餐食", "餐食")}
      <ul>${meals.map(item => `<li>${escapeHTML(String(item.key || "").replace(/^day(\d+)_/, "第 $1 天 "))}：有提供</li>`).join("")}</ul>
    </section>` : "";

  const methodCounts = {};
  orders.forEach(order => {
    const method = String(order.paymentMethod || "").trim();
    if (method) methodCounts[method] = (methodCounts[method] || 0) + 1;
  });
  const paymentSection = `
    <section class="dashboard-info-section">
      ${headerImage("dashboard-payment-method.webp", "付款方式", "付款方式")}
      <ul>${countList(methodCounts)}</ul>
    </section>`;

  const reminderValues = []
    .concat(Array.isArray(trip.notes) ? trip.notes : [])
    .concat(Array.isArray(trip.reminders) ? trip.reminders : [])
    .concat(trip.importantReminder ? [trip.importantReminder] : []);
  const reminderText = [...new Set(reminderValues.map(x => String(x || "").trim()).filter(Boolean))];
  const reminderSection = `
    <section class="dashboard-info-section dashboard-info-reminder">
      ${headerImage("dashboard-important-reminder.webp", "重點提醒", "重點提醒")}
      <ul>${reminderText.length ? reminderText.map(note => `<li>${escapeHTML(note)}</li>`).join("") : "<li>目前沒有提醒</li>"}</ul>
    </section>`;

  const paid = orders.filter(order => ["已結清", "已付款", "已核帳"].includes(String(order.paymentStatus || order.status || "")))
    .reduce((sum, order) => sum + (Number(order.travelerCount) || 1), 0);

  content.innerHTML = `
    <div class="dashboard-trip-overview">
      <div class="dashboard-trip-overview-item"><span>出發日期</span><strong>${escapeHTML(trip.date || trip.dateText || "—")}</strong></div>
      <div class="dashboard-trip-overview-item"><span>成團確定日</span><strong>${escapeHTML(trip.deadline || "—")}</strong></div>
      <div class="dashboard-trip-overview-item"><span>報名人數</span><strong>${registrations.length}／${Number(trip.maxPeople || 0) || "不限"}</strong></div>
      <div class="dashboard-trip-overview-item"><span>行程狀態</span><strong>${escapeHTML(trip.status || "—")}</strong></div>
      <div class="dashboard-trip-overview-item"><span>繳費訂單</span><strong>${orders.length} 筆</strong><small>已結清旅客數：${paid}</small></div>
    </div>
    <div class="dashboard-info-sections">
      ${boardingSection}
      ${roomSection}
      ${mealSection}
      ${paymentSection}
      ${reminderSection}
    </div>`;
}

document.getElementById("dashboardTripList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-dashboard-trip]");
  if (!button) return;
  dashboardSelectedTripId = button.dataset.dashboardTrip || "";
  renderDashboardTripList();
});

function updateDashboard() {
  const registrations = Array.isArray(registrationData) ? registrationData : [];
  const payments = Array.isArray(paymentData) ? paymentData : [];
  setDashboardText("totalTrips", Array.isArray(tripsData) ? tripsData.length : 0);
  setDashboardText("totalRegistrations", registrations.length);
  // 舊版曾有 pendingRegistrations 卡片；目前 HTML 已移除，安全更新避免 null.textContent 中斷。
  setDashboardText("pendingRegistrations", registrations.filter(item => item.status === "待確認").length);
  setDashboardText("pendingPayments", payments.filter(item => !["已結清", "已付款", "已核帳", "已取消"].includes(String(item.paymentStatus || item.status || ""))).length);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadlineList = (tripsData || []).map(t => t.deadline).filter(Boolean)
    .map(value => {
      const d = new Date(value + "T00:00:00");
      return Number.isNaN(d.getTime()) ? null : Math.ceil((d - today) / 86400000);
    }).filter(days => days !== null && days >= 0);
  setDashboardText("deadlineDays", deadlineList.length ? Math.min(...deadlineList) + " 天" : "—");
  renderDashboardTripList();
}

// =====================================================
// 彈性行程服務設定：天數、住宿、房型、餐食
// =====================================================

function renderTripMealsConfig(days, savedMeals = []) {
  const container = document.getElementById("tripMealsConfig");
  if (!container) return;
  const mealNames = ["早餐", "午餐", "晚餐"];
  const saved = Array.isArray(savedMeals) ? savedMeals : [];
  const safeDays = Math.max(1, Math.min(30, Number(days) || 1));
  container.innerHTML = Array.from({ length: safeDays }, (_, index) => {
    const day = index + 1;
    return `<div class="meal-day-config" style="border:1px solid #f2c6dc;border-radius:12px;padding:12px;margin:10px 0;background:#fff9fc">
      <strong>第 ${day} 天</strong>
      <div style="display:flex;flex-wrap:wrap;gap:14px;margin-top:8px">
        ${mealNames.map(meal => {
          const key = `day${day}_${meal}`;
          const item = saved.find(x => x.key === key) || {};
          return `<label style="display:inline-flex;align-items:center;gap:6px">
            <input type="checkbox" class="meal-provided" data-key="${key}" ${item.provided ? "checked" : ""}> ${meal}
          </label>`;
        }).join("")}
      </div>
    </div>`;
  }).join("");
}

function collectTripMealsConfig() {
  return Array.from(document.querySelectorAll(".meal-provided"))
    .map(input => ({ key: input.dataset.key, provided: input.checked }));
}

function updateLodgingSettings() {
  const isLodging = document.getElementById("tripLodging")?.value === "true";
  const group = document.getElementById("roomTypesGroup");
  if (group) group.style.display = isLodging ? "block" : "none";
  if (!isLodging) document.querySelectorAll(".room-type").forEach(cb => cb.checked = false);
}

document.getElementById("tripDays")?.addEventListener("input", event => {
  renderTripMealsConfig(event.target.value);
});
document.getElementById("tripLodging")?.addEventListener("change", updateLodgingSettings);
renderTripMealsConfig(1);
updateLodgingSettings();

// 每團工作人員專用座位設定（不影響其他行程）
const ADMIN_SEAT_IDS = ["1-1","1-2","1-3","1-4","2-1","2-2","2-3","2-4","3-1","3-2","3-3","3-4","4-1","4-2","4-3","4-4","5-1","5-2","5-3","5-4","6-1","6-2","7-1","7-2","8-1","8-2","9-1","9-2","9-3","9-4","10-1","10-2","10-3","10-4","11-1","11-2","11-3","11-4","12-1","12-2","12-3","12-4","12-5"];
function renderStaffSeatOptions(selected = []) {
  const root = document.getElementById("tripStaffSeats");
  if (!root) return;

  const chosen = new Set((selected || []).map(String));
  root.classList.add("admin-seat-map");

  // 欄位：左側 1、2｜走道 3｜右側 3、4
  // 位置依前台遊覽車座位表排列；2-1、2-2 仍可依每團勾選／取消。
  const positions = {};
  for (let row = 1; row <= 7; row++) {
    positions[`${row}-1`] = [1, row];
    positions[`${row}-2`] = [2, row];
  }
  for (let row = 1; row <= 5; row++) {
    // 前門佔兩列，因此右側前半段座位從第 3 列開始。
    positions[`${row}-3`] = [4, row + 2];
    positions[`${row}-4`] = [5, row + 2];
  }
  for (let row = 8; row <= 12; row++) {
    positions[`${row}-1`] = [1, row + 1];
    positions[`${row}-2`] = [2, row + 1];
  }
  for (let row = 9; row <= 11; row++) {
    // 中門佔第 8、9 列，後半段座位從第 10 列開始。
    positions[`${row}-3`] = [4, row + 1];
    positions[`${row}-4`] = [5, row + 1];
  }
  // 最後一排右側 12-3、12-4 必須與左側 12-1、12-2 及中央 12-5 同列。
  positions["12-3"] = [4, 13];
  positions["12-4"] = [5, 13];
  positions["12-5"] = [3, 13];

  const doors = `
    <div class="admin-seat-door front">前門</div>
    <div class="admin-seat-door safety">安全門</div>
    <div class="admin-seat-door middle">中門</div>
    <div class="admin-seat-aisle">走道</div>
  `;

  const seats = ADMIN_SEAT_IDS.map(id => {
    const [column, row] = positions[id] || [1, 1];
    return `<label class="admin-seat-option" style="grid-column:${column};grid-row:${row}" title="${id}">
      <input type="checkbox" class="staff-seat-option" value="${id}" ${chosen.has(id) ? "checked" : ""}>
      <span>${id}</span>
    </label>`;
  }).join("");

  root.innerHTML = doors + seats;
}
function getStaffSeatIds() {
  return Array.from(document.querySelectorAll(".staff-seat-option:checked")).map(x => x.value);
}
renderStaffSeatOptions();

// =====================================================
// 新增行程
// =====================================================

const tripForm =
  document.getElementById("tripForm");

const tripFormCard =
  document.getElementById("tripFormCard");


document.getElementById("addTripBtn")
  .addEventListener("click", () => {

    tripForm.reset();
    renderStaffSeatOptions([]);

    document.getElementById("tripDays").value = 1;
    renderTripMealsConfig(1);
    updateLodgingSettings();

    document.getElementById("tripId").value = "";

    document.getElementById("tripFormTitle")
      .textContent = "新增行程";

    tripFormCard.style.display = "block";

    tripFormCard.scrollIntoView({

      behavior: "smooth"

    });

  });


// =====================================================
// 取消行程編輯
// =====================================================

document.getElementById("cancelTripBtn")
  .addEventListener("click", () => {

    tripForm.reset();

    document.getElementById("tripId").value = "";

    tripFormCard.style.display = "none";

  });


// =====================================================
// 儲存行程
// =====================================================

tripForm.addEventListener("submit", async event => {

  event.preventDefault();

  const tripId =
    document.getElementById("tripId").value;

  const trip = {

    tripId:
      tripId || "",

    name:
      document.getElementById("tripTitle")
        .value.trim(),

    type:
      document.getElementById("tripType")
        .value,

    days:
      Number(document.getElementById("tripDays").value || 1),

    lodging:
      document.getElementById("tripLodging").value === "true",

    roomTypes:
      Array.from(document.querySelectorAll(".room-type:checked")).map(cb => cb.value),

    meals:
      collectTripMealsConfig(),

    date:
      document.getElementById("tripDate")
        .value,

    price:
      Number(
        document.getElementById("tripPrice")
          .value || 0
      ),

    maxPeople:
      Number(
        document.getElementById("tripMaxPeople")
          .value || 0
      ),

    deadline:
      document.getElementById("tripDeadline")
        .value,

    status:
      document.getElementById("tripStatus")
        .value,

    departure:
      document.getElementById("tripDeparture")
        .value.trim(),

    description:
      document.getElementById("tripDescription")
        .value.trim(),

    highlights:
      document.getElementById("tripHighlights")
        .value
        .split("\n")
        .map(item => item.trim())
        .filter(Boolean),

    boardingPoints:
      document.getElementById("tripBoardingPoints")
        .value
        .split("\n")
        .map(item => item.trim())
        .filter(Boolean),

    notes:
      document.getElementById("tripNotes")
        .value
        .split("\n")
        .map(item => item.trim())
        .filter(Boolean),

    staffSeatIds: getStaffSeatIds()

  };


  try {

    await apiPost({

      action: "saveTrip",

      token: adminToken,

      trip: trip

    });


    alert(
      "行程已成功發布！\n\n網站行程資料已更新，不會寫入行程管理工作表。\nGitHub Pages 可能需要約 1～2 分鐘部署更新。"
    );


    tripForm.reset();

    document.getElementById("tripId").value = "";

    tripFormCard.style.display = "none";


    await loadTrips();

    updateDashboard();

    populateTripFilters();


  } catch (error) {

    console.error(error);

    alert(
      "儲存行程失敗：\n\n" +
      error.message
    );

  }

});


// =====================================================
// 顯示行程列表
// =====================================================

function renderTrips() {

  const tbody =
    document.getElementById("tripsTableBody");


  if (!tripsData || tripsData.length === 0) {

    tbody.innerHTML = `

      <tr>

        <td colspan="6" class="empty-data">

          目前尚無行程資料

        </td>

      </tr>

    `;

    return;

  }


  tbody.innerHTML = tripsData.map(trip => {

    const id =
      trip.tripId || trip.id || "";

    const name =
      trip.name || trip.title || "";

    const date =
      trip.date || "";

    const type =
      trip.type || "";

    const price =
      Number(trip.price || 0);

    const status =
      trip.status || "";


    return `

      <tr>

        <td>
          ${escapeHTML(name)}
        </td>

        <td>
          ${escapeHTML(date)}
        </td>

        <td>
          ${escapeHTML(type)}
        </td>

        <td>
          $${price.toLocaleString()}
        </td>

        <td>
          ${escapeHTML(status)}
        </td>

        <td>

          <button

            class="admin-btn admin-btn-light"

            onclick="editTrip('${escapeHTML(id)}')"

          >

            編輯

          </button>


          <button

            class="admin-btn admin-btn-danger"

            onclick="deleteTrip('${escapeHTML(id)}')"

          >

            刪除

          </button>

        </td>

      </tr>

    `;

  }).join("");

}


// =====================================================
// 編輯行程
// =====================================================

function editTrip(id) {

  const trip = tripsData.find(item => {

    return String(item.tripId || item.id) === String(id);

  });


  if (!trip) {

    alert("找不到行程資料");

    return;

  }


  document.getElementById("tripId")
    .value = trip.tripId || trip.id || "";


  document.getElementById("tripTitle")
    .value = trip.name || trip.title || "";


  document.getElementById("tripType")
    .value = trip.type || "";

  document.getElementById("tripDays")
    .value = trip.days || (trip.type === "一日遊" ? 1 : 2);

  document.getElementById("tripLodging")
    .value = trip.lodging ? "true" : "false";

  document.querySelectorAll(".room-type").forEach(cb => {
    cb.checked = (trip.roomTypes || []).includes(cb.value);
  });

  renderTripMealsConfig(document.getElementById("tripDays").value, trip.meals || []);
  updateLodgingSettings();

  document.getElementById("tripDate")
    .value = trip.date || "";


  document.getElementById("tripPrice")
    .value = trip.price || 0;


  document.getElementById("tripMaxPeople")
    .value = trip.maxPeople || "";


  document.getElementById("tripDeadline")
    .value = trip.deadline || "";


  document.getElementById("tripStatus")
    .value = trip.status || "報名中";


  document.getElementById("tripDeparture")
    .value = trip.departure || "台南";


  document.getElementById("tripDescription")
    .value = trip.description || "";


  document.getElementById("tripHighlights")
    .value = (trip.highlights || [])
      .join("\n");


  document.getElementById("tripBoardingPoints")
    .value = (trip.boardingPoints || [])
      .join("\n");


  document.getElementById("tripNotes")
    .value = (trip.notes || [])
      .join("\n");


  renderStaffSeatOptions(trip.staffSeatIds || []);

  document.getElementById("tripFormTitle")
    .textContent = "修改行程";


  tripFormCard.style.display = "block";


  tripFormCard.scrollIntoView({

    behavior: "smooth"

  });

}


// =====================================================
// 刪除行程
// =====================================================

async function deleteTrip(id) {

  if (!confirm("確定要刪除此行程嗎？")) {

    return;

  }


  try {

    await apiPost({

      action: "deleteTrip",

      token: adminToken,

      tripId: id

    });


    alert(
      "行程已從網站下架！\nGitHub Pages 可能需要約 1～2 分鐘部署更新。"
    );


    await loadTrips();

    updateDashboard();

    populateTripFilters();


  } catch (error) {

    console.error(error);

    alert(
      "刪除行程失敗：\n\n" +
      error.message
    );

  }

}


// =====================================================
// 上車地點管理
// =====================================================

async function loadBoardingLocations() {

  boardingData = await apiGet("boardingPoints");

  renderBoardingLocations();

}


// =====================================================
// 新增上車地點
// =====================================================

const boardingForm =
  document.getElementById("boardingForm");


boardingForm.addEventListener("submit", async event => {

  event.preventDefault();


  const location = {

    name:
      document.getElementById("boardingName")
        .value.trim(),

    address:
      document.getElementById("boardingAddress")
        .value.trim(),

    description:
      document.getElementById("boardingDescription")
        .value.trim()

  };


  try {

    await apiPost({

      action: "addBoardingPoint",

      boardingPoint: location

    });


    alert(
      "上車地點已成功新增！"
    );


    boardingForm.reset();


    await loadBoardingLocations();

    populateTripFilters();


  } catch (error) {

    console.error(error);

    alert(
      "新增上車地點失敗：\n\n" +
      error.message
    );

  }

});


// =====================================================
// 顯示上車地點
// =====================================================

function renderBoardingLocations() {

  const tbody =
    document.getElementById("boardingTableBody");


  if (!boardingData || boardingData.length === 0) {

    tbody.innerHTML = `

      <tr>

        <td colspan="4" class="empty-data">

          尚無上車地點資料

        </td>

      </tr>

    `;

    return;

  }


  tbody.innerHTML = boardingData.map(location => {

    const name =
      typeof location === "string"
        ? location
        : location.name || location.location || "";


    const address =
      typeof location === "string"
        ? ""
        : location.address || "";


    const description =
      typeof location === "string"
        ? ""
        : location.description || "";


    const id =
      typeof location === "string"
        ? location
        : location.id || name;


    return `

      <tr>

        <td>
          ${escapeHTML(name)}
        </td>

        <td>
          ${escapeHTML(address)}
        </td>

        <td>
          ${escapeHTML(description)}
        </td>

        <td>

          <button

            class="admin-btn admin-btn-danger"

            onclick="deleteBoardingLocation('${escapeHTML(id)}')"

          >

            刪除

          </button>

        </td>

      </tr>

    `;

  }).join("");

}


// =====================================================
// 刪除上車地點
// =====================================================

async function deleteBoardingLocation(id) {

  if (!confirm("確定要刪除此上車地點嗎？")) {

    return;

  }


  try {

    await apiPost({

      action: "deleteBoardingPoint",

      boardingPointId: id

    });


    alert(
      "上車地點已刪除！"
    );


    await loadBoardingLocations();

    populateTripFilters();


  } catch (error) {

    console.error(error);

    alert(
      "刪除上車地點失敗：\n\n" +
      error.message
    );

  }

}


// =====================================================
// 報名管理
// =====================================================

async function loadRegistrations() {
  registrationData = await adminGetRegistrations();
  renderRegistrations();
  renderDashboardTripList();
}

function maskIdNumber(value) {
  const id = String(value || "");
  if (id.length <= 4) return id ? "＊".repeat(id.length) : "";
  return id.slice(0, 3) + "＊".repeat(Math.max(0, id.length - 5)) + id.slice(-2);
}

function renderRegistrations() {
  const tbody = document.getElementById("registrationsTableBody");
  if (!tbody) return;

  // 將原本的報名團體表格改為旅客個人資料表格
  const table = tbody.closest("table");
  if (table) {
    const thead = table.querySelector("thead");
    if (thead) {
      thead.innerHTML = `<tr>
        <th>行程</th><th>姓名</th><th>出生年月日</th><th>身分證字號</th>
        <th>電話</th><th>上車點1</th><th>上車點2</th><th>同意人鏡</th><th>房型</th>
      </tr>`;
    }
  }

  const filter = document.getElementById("registrationTripFilter");
  const selectedTrip = filter ? filter.value : "";
  const rows = registrationData.filter(item => !selectedTrip || String(item.tripId) === String(selectedTrip) || item.tripName === selectedTrip);

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="empty-data">目前沒有報名資料</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(item => `
    <tr>
      <td>${escapeHTML(item.tripName)}</td>
      <td>${escapeHTML(item.name)}</td>
      <td>${escapeHTML(item.birthDate)}</td>
      <td><span class="id-mask" data-full-id="${escapeHTML(item.idNumber)}">${escapeHTML(maskIdNumber(item.idNumber))}</span> <button type="button" class="admin-btn admin-btn-light reveal-id-btn">查看</button></td>
      <td>${escapeHTML(item.phone)}</td>
      <td>${escapeHTML(item.boarding1)}</td>
      <td>${escapeHTML(item.boarding2)}</td>
      <td>${escapeHTML(item.photoConsent)}</td>
      <td>${escapeHTML(item.room)}</td>
    </tr>
  `).join("");
}

document.getElementById("registrationsTableBody")?.addEventListener("click", event => {
  const button = event.target.closest(".reveal-id-btn");
  if (!button) return;
  const span = button.previousElementSibling;
  if (!span) return;
  const isRevealed = button.dataset.revealed === "true";
  span.textContent = isRevealed ? maskIdNumber(span.dataset.fullId) : span.dataset.fullId;
  button.textContent = isRevealed ? "查看" : "遮蔽";
  button.dataset.revealed = isRevealed ? "false" : "true";
});

// =====================================================
// 繳費管理
// =====================================================

async function loadPayments() {
  paymentData = await apiPost({ action: "adminGetOrders", token: adminToken });
  renderPayments();
  renderDashboardTripStats();
}

function renderPayments() {
  const tbody = document.getElementById("paymentsTableBody");
  if (!tbody) return;
  const tripFilter = document.getElementById("paymentTripFilter")?.value || "";
  const statusFilter = document.getElementById("paymentStatusFilter")?.value || "";
  const rows = paymentData.filter(x => (!tripFilter || String(x.tripId)===String(tripFilter)) && (!statusFilter || x.paymentStatus===statusFilter));
  if (!rows.length) { tbody.innerHTML = `<tr><td colspan="7" class="empty-data">目前沒有報名／繳費資料</td></tr>`; return; }
  tbody.innerHTML = rows.map(x => `
    <tr>
      <td>${escapeHTML(x.orderId)}</td><td>${escapeHTML(x.tripName)}</td><td>${escapeHTML(x.mainName)}（${Number(x.travelerCount)||0}人）<br><small>${escapeHTML(x.paymentMethod)}｜座位：${escapeHTML(x.seatIds||"未選")}</small></td>
      <td>應繳 $${Number(x.amountDue||0).toLocaleString()}<br>實收 $${Number(x.amountPaid||0).toLocaleString()}</td>
      <td>${escapeHTML(x.paymentStatus)}<br><small>保留至：${escapeHTML(formatAdminDate(x.holdUntil))}</small></td>
      <td>${escapeHTML(formatAdminDate(x.paidAt))}</td>
      <td>
        ${x.paymentStatus!=="已結清" && x.paymentStatus!=="已取消" ? `<button class="admin-btn admin-btn-primary" data-pay="${escapeHTML(x.orderId)}">標記已結清</button><button class="admin-btn admin-btn-light" data-extend="${escapeHTML(x.orderId)}">延長24小時</button>` : ""}
        ${x.paymentStatus!=="已取消" ? `<button class="admin-btn admin-btn-light" data-cancel="${escapeHTML(x.orderId)}">取消</button>` : ""}
      </td>
    </tr>`).join("");
}
function formatAdminDate(value) { if(!value)return "—"; const d=new Date(value); return isNaN(d)?String(value):d.toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}); }
document.getElementById("paymentsTableBody")?.addEventListener("click", async event => {
  const b=event.target.closest("button"); if(!b)return;
  try {
    if(b.dataset.pay){ const order=paymentData.find(x=>x.orderId===b.dataset.pay); await apiPost({action:"adminUpdatePayment",token:adminToken,orderId:b.dataset.pay,amountPaid:order.amountDue,status:"已結清"}); alert("已更新為已結清"); }
    if(b.dataset.extend){ await apiPost({action:"adminExtendHold",token:adminToken,orderId:b.dataset.extend,hours:24}); alert("已延長保留 24 小時"); }
    if(b.dataset.cancel){ const reason=prompt("請輸入取消原因（必填）"); if(reason===null)return; const unexcused=confirm("是否屬於無故取消？按「確定」會累計一次，達兩次列入黑名單。"); await apiPost({action:"adminCancelRegistration",token:adminToken,orderId:b.dataset.cancel,reason,unexcused}); alert("報名已取消，座位已釋出"); }
    await loadPayments();
  } catch(error){alert("操作失敗："+error.message);}
});
document.getElementById("paymentTripFilter")?.addEventListener("change",renderPayments);
document.getElementById("paymentStatusFilter")?.addEventListener("change",renderPayments);


// =====================================================
// 行程下拉選單
// =====================================================

function populateTripFilters() {

  const filters = [

    document.getElementById("registrationTripFilter"),

    document.getElementById("paymentTripFilter")

  ];


  filters.forEach(select => {

    if (!select) return;


    const currentValue =
      select.value;


    select.innerHTML = `

      <option value="">
        所有行程
      </option>

    `;


    tripsData.forEach(trip => {

      const id =
        trip.tripId || trip.id || "";

      const name =
        trip.name || trip.title || "";


      const option =
        document.createElement("option");


      option.value = id;

      option.textContent = name;


      select.appendChild(option);

    });


    select.value = currentValue;

  });

}


document.getElementById("registrationTripFilter")?.addEventListener("change", renderRegistrations);


// =====================================================
// 報名資料匯出
// =====================================================

document.getElementById("exportRegistrationBtn")
  .addEventListener("click", () => {
    const filter = document.getElementById("registrationTripFilter");
    const selectedTrip = filter ? filter.value : "";
    const rows = registrationData.filter(item => !selectedTrip || String(item.tripId) === String(selectedTrip) || item.tripName === selectedTrip);
    if (!rows.length) {
      alert("目前沒有可匯出的報名資料。");
      return;
    }
    const headers = ["行程", "姓名", "出生年月日", "身分證字號", "電話", "上車點1", "上車點2", "同意人鏡", "房型"];
    const csvRows = [headers, ...rows.map(item => [item.tripName, item.name, item.birthDate, maskIdNumber(item.idNumber), item.phone, item.boarding1, item.boarding2, item.photoConsent, item.room])];
    const csv = "\uFEFF" + csvRows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "囍莉旅遊_報名資料.csv";
    link.click();
    URL.revokeObjectURL(url);
  });


// =====================================================
// 系統設定
// =====================================================

document.getElementById("settingsForm")
  .addEventListener("submit", event => {

    event.preventDefault();


    alert(
      "系統設定 API 尚未完成。\n\n" +
      "下一階段將連接 Google Sheets，" +
      "讓網站名稱、標語、聯絡資訊及注意事項可以真正儲存。"
    );

  });


// =====================================================
// 登出
// =====================================================

document.getElementById("logoutBtn")
  .addEventListener("click", () => {
    adminToken = "";
    registrationData = [];
    lockAdminPage();
  });



// =====================================================
// 囍莉旅遊｜粉色工作人員登入頁
// =====================================================

let adminPageLocked = true;
let originalBodyChildren = [];
let loginOverlay = null;

function lockAdminPage() {
  adminPageLocked = true;

  // 隱藏整個後台頁面內容
  originalBodyChildren = Array.from(document.body.children)
    .filter(element => element !== loginOverlay);

  originalBodyChildren.forEach(element => {
    element.dataset.adminOriginalDisplay = element.style.display || "";
    element.style.display = "none";
  });

  if (loginOverlay) {
    loginOverlay.style.display = "flex";
  }
}

function unlockAdminPage() {
  adminPageLocked = false;

  originalBodyChildren.forEach(element => {
    element.style.display = element.dataset.adminOriginalDisplay || "";
    delete element.dataset.adminOriginalDisplay;
  });

  if (loginOverlay) {
    loginOverlay.remove();
  }
  loginOverlay = null;
}

function initializeAdminLock() {
  loginOverlay = document.createElement("div");
  loginOverlay.id = "adminLoginOverlay";
  loginOverlay.innerHTML = `
    <div class="login-stage">
      <img class="login-artwork" src="assets/login-cover.png" alt="囍莉旅遊旅遊報名系統工作人員登入" draggable="false">
      <form id="adminLoginForm" class="login-hotspots" aria-label="工作人員登入">
        <input id="adminLoginPassword" type="password" autocomplete="current-password"
          placeholder="輸入工作人員 PIN" aria-label="工作人員 PIN" required>
        <button type="submit" id="adminLoginSubmit" aria-label="進入後台" title="進入後台">進入後台</button>
        <div id="adminLoginError" role="alert" aria-live="polite"></div>
      </form>
    </div>
    <form id="adminLoginFormMobile" class="login-mobile-form" aria-label="工作人員登入">
      <h2>🔐 工作人員登入</h2>
      <label for="adminLoginPasswordMobile">工作人員 PIN</label>
      <input id="adminLoginPasswordMobile" type="password" autocomplete="current-password"
        placeholder="輸入 PIN" required>
      <button type="submit" id="adminLoginSubmitMobile">🌸 進入後台</button>
      <div id="adminLoginErrorMobile" role="alert" aria-live="polite"></div>
    </form>
  `;

  document.body.appendChild(loginOverlay);

  // 若登入背景圖遺失，切換成可操作的標準登入卡片，避免透明熱區變成整片空白。
  const loginArtwork = loginOverlay.querySelector(".login-artwork");
  const showLoginFallback = () => {
    if (loginOverlay.dataset.loginFallbackShown === "1") return;
    loginOverlay.dataset.loginFallbackShown = "1";

    const stage = loginOverlay.querySelector(".login-stage");
    const desktopForm = loginOverlay.querySelector("#adminLoginForm");
    const mobileForm = loginOverlay.querySelector("#adminLoginFormMobile");

    loginOverlay.style.setProperty("position", "fixed", "important");
    loginOverlay.style.setProperty("inset", "0", "important");
    loginOverlay.style.setProperty("z-index", "999999", "important");
    loginOverlay.style.setProperty("display", "flex", "important");
    loginOverlay.style.setProperty("align-items", "center", "important");
    loginOverlay.style.setProperty("justify-content", "center", "important");
    loginOverlay.style.setProperty("padding", "24px", "important");
    loginOverlay.style.setProperty("background", "linear-gradient(135deg,#eef7fa,#fff1f7)", "important");

    loginArtwork.style.setProperty("display", "none", "important");
    mobileForm.style.setProperty("display", "none", "important");

    stage.style.setProperty("width", "min(420px, 92vw)", "important");
    stage.style.setProperty("height", "auto", "important");
    stage.style.setProperty("min-height", "0", "important");
    stage.style.setProperty("padding", "32px", "important");
    stage.style.setProperty("box-sizing", "border-box", "important");
    stage.style.setProperty("background", "#fff", "important");
    stage.style.setProperty("border", "1px solid #f0c8d8", "important");
    stage.style.setProperty("border-radius", "24px", "important");
    stage.style.setProperty("box-shadow", "0 18px 55px rgba(125,65,90,.18)", "important");
    stage.style.setProperty("display", "block", "important");

    desktopForm.style.setProperty("position", "static", "important");
    desktopForm.style.setProperty("inset", "auto", "important");
    desktopForm.style.setProperty("width", "100%", "important");
    desktopForm.style.setProperty("height", "auto", "important");
    desktopForm.style.setProperty("display", "flex", "important");
    desktopForm.style.setProperty("flex-direction", "column", "important");
    desktopForm.style.setProperty("gap", "16px", "important");
    desktopForm.style.setProperty("align-items", "stretch", "important");
    desktopForm.style.setProperty("padding", "0", "important");
    desktopForm.style.setProperty("background", "transparent", "important");

    const heading = document.createElement("h2");
    heading.textContent = "囍莉旅遊｜工作人員登入";
    heading.style.cssText = "margin:0 0 8px;text-align:center;color:#8b4265;font-size:24px;font-weight:700;";
    desktopForm.prepend(heading);

    const pinInput = desktopForm.querySelector("#adminLoginPassword");
    pinInput.style.setProperty("position", "static", "important");
    pinInput.style.setProperty("display", "block", "important");
    pinInput.style.setProperty("width", "100%", "important");
    pinInput.style.setProperty("height", "48px", "important");
    pinInput.style.setProperty("opacity", "1", "important");
    pinInput.style.setProperty("visibility", "visible", "important");
    pinInput.style.setProperty("pointer-events", "auto", "important");
    pinInput.style.setProperty("border", "1px solid #e4b7ca", "important");
    pinInput.style.setProperty("outline", "none", "important");
    pinInput.style.setProperty("background", "#fff", "important");
    pinInput.style.setProperty("border-radius", "12px", "important");
    pinInput.style.setProperty("padding", "0 14px", "important");
    pinInput.style.setProperty("box-sizing", "border-box", "important");
    pinInput.style.setProperty("font-size", "16px", "important");

    const loginButton = desktopForm.querySelector("#adminLoginSubmit");
    loginButton.style.setProperty("position", "static", "important");
    loginButton.style.setProperty("display", "block", "important");
    loginButton.style.setProperty("width", "100%", "important");
    loginButton.style.setProperty("height", "48px", "important");
    loginButton.style.setProperty("opacity", "1", "important");
    loginButton.style.setProperty("visibility", "visible", "important");
    loginButton.style.setProperty("pointer-events", "auto", "important");
    loginButton.style.setProperty("border", "0", "important");
    loginButton.style.setProperty("border-radius", "24px", "important");
    loginButton.style.setProperty("background", "#df7895", "important");
    loginButton.style.setProperty("color", "#fff", "important");
    loginButton.style.setProperty("font-size", "17px", "important");
    loginButton.style.setProperty("font-weight", "700", "important");
    loginButton.style.setProperty("cursor", "pointer", "important");

    const errorBox = desktopForm.querySelector("#adminLoginError");
    errorBox.style.setProperty("color", "#b34463", "important");
    errorBox.style.setProperty("text-align", "center", "important");
    console.warn("登入背景圖 assets/login-cover.png 載入失敗，已切換標準登入介面。");
  };
  loginArtwork.addEventListener("error", showLoginFallback);

  // 設計稿本身已包含 PIN 外框；輸入欄只負責接收文字，不再繪製第二層框線。
  const desktopPinInput = document.getElementById("adminLoginPassword");
  ["border", "outline", "box-shadow", "background", "border-radius", "appearance"].forEach(prop => {
    desktopPinInput.style.setProperty(prop, prop === "background" ? "transparent" : "none", "important");
  });

  lockAdminPage();

  const bindLoginForm = (formId, inputId, buttonId, errorId) => {
    document.getElementById(formId).addEventListener("submit", async event => {
      event.preventDefault();
      const passwordInput = document.getElementById(inputId);
      const submitButton = document.getElementById(buttonId);
      const errorBox = document.getElementById(errorId);
      const password = passwordInput.value;

      submitButton.disabled = true;
      if (buttonId === "adminLoginSubmitMobile") submitButton.textContent = "驗證中...";
      errorBox.textContent = "";

      try {
        await adminLogin(password);
        unlockAdminPage();
        await loadAllData();
      } catch (error) {
        adminToken = "";
        errorBox.textContent = "PIN 錯誤或登入失敗，請重新輸入。";
        passwordInput.value = "";
        passwordInput.focus();
      } finally {
        if (loginOverlay) {
          submitButton.disabled = false;
          if (buttonId === "adminLoginSubmitMobile") submitButton.textContent = "🌸 進入後台";
        }
      }
    });
  };

  bindLoginForm("adminLoginForm", "adminLoginPassword", "adminLoginSubmit", "adminLoginError");
  bindLoginForm("adminLoginFormMobile", "adminLoginPasswordMobile", "adminLoginSubmitMobile", "adminLoginErrorMobile");

  const desktopInput = document.getElementById("adminLoginPassword");
  if (window.matchMedia("(min-width: 701px)").matches) desktopInput.focus();
  else document.getElementById("adminLoginPasswordMobile").focus();

  // error 事件可能在監聽器掛上前就已發生（快取／快速失敗），因此再檢查圖片狀態。
  const checkLoginArtwork = () => {
    if (loginArtwork.complete && loginArtwork.naturalWidth === 0) {
      showLoginFallback();
    }
  };
  checkLoginArtwork();
  window.setTimeout(checkLoginArtwork, 250);
  window.setTimeout(checkLoginArtwork, 1200);
}

// =====================================================
// 初始化
// =====================================================

tripFormCard.style.display = "none";

// 登入前不載入任何後台資料
initializeAdminLock();