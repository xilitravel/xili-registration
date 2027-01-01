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
// 儲存成功後先立即更新列表；GitHub Pages JSON 部署期間保留本次資料，避免列表空等。
let optimisticSavedTrips = [];

let boardingData = [];
let boardingAliases = {};

let registrationData = [];

let paymentData = [];
let adminToken = "";
let dashboardReminderCache = {};
let dashboardReminderEditorState = { tripId: "", editId: "", content: "" };


// =====================================================
// API 呼叫
// =====================================================

async function apiGet(action) {

  const url =
    API_URL +
    "?action=" +
    encodeURIComponent(action) +
    "&_=" + Date.now();

  const response = await fetch(url, { cache: "no-store" });

  const result = await response.json();

  if (!result.success) {

    throw new Error(
      result.message || "API 讀取失敗"
    );

  }

  return result.data;

}


async function apiPost(payload) {
  let response;
  try {
    response = await fetch(API_URL, {
      method: "POST",
      mode: "cors",
      redirect: "follow",
      cache: "no-store",
      headers: { "Content-Type": "text/plain;charset=utf-8", "Accept": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch (networkError) {
    throw new Error("連線 Apps Script 失敗：" + (networkError?.message || "網路或部署權限異常") + "。請確認 Web App 已部署為任何知道連結的人可存取，且前端 API 網址是最新部署網址。");
  }

  const raw = await response.text();
  let result;
  try { result = JSON.parse(raw); }
  catch (_) {
    const hint = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220);
    throw new Error("Apps Script 回傳的不是 JSON（HTTP " + response.status + "）。可能是部署權限、登入頁或舊版部署；回應摘要：" + (hint || "空白回應"));
  }
  if (!response.ok || !result.success) {
    throw new Error(result.message || ("API 儲存失敗（HTTP " + response.status + "）"));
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
// 後台輸入欄位：避免瀏覽器記住表單內容並顯示歷史建議
// =====================================================
function disableAdminFormAutofill(root = document) {
  const forms = [];
  if (root.matches?.("form")) forms.push(root);
  root.querySelectorAll?.("form").forEach(form => forms.push(form));
  forms.forEach(form => form.setAttribute("autocomplete", "off"));

  const controls = [];
  if (root.matches?.("input,select,textarea")) controls.push(root);
  root.querySelectorAll?.("input,select,textarea").forEach(control => controls.push(control));
  controls.forEach(control => {
    control.setAttribute("autocomplete", "off");
    control.setAttribute("autocorrect", "off");
    control.setAttribute("autocapitalize", "off");
    control.setAttribute("spellcheck", "false");
    control.setAttribute("data-lpignore", "true");
    control.setAttribute("data-1p-ignore", "true");
    control.setAttribute("data-bwignore", "true");
  });
}

disableAdminFormAutofill();
const adminAutofillObserver = new MutationObserver(records => {
  records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType === 1) disableAdminFormAutofill(node);
  }));
});
adminAutofillObserver.observe(document.documentElement, { childList: true, subtree: true });

// 行程名稱欄位特別防止 Chrome 顯示先前輸入過的文字清單。
const tripTitleInput = document.getElementById("tripTitle");
if (tripTitleInput) {
  tripTitleInput.setAttribute("readonly", "readonly");
  const unlockTripTitle = () => tripTitleInput.removeAttribute("readonly");
  // 保持 readonly 到使用者真的開始輸入，避免欄位聚焦時跳出舊輸入清單。
  tripTitleInput.addEventListener("keydown", unlockTripTitle, { once: true });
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

// 管理總覽「查看全部」：切換至既有的行程管理頁面
function openAdminSection(sectionId) {
  const targetButton = document.querySelector(
    `.admin-nav-btn[data-section="${sectionId}"]`
  );
  if (targetButton) {
    targetButton.click();
  } else {
    document.querySelectorAll(".admin-nav-btn").forEach(btn => btn.classList.remove("active"));
    document.querySelectorAll(".admin-section").forEach(section => section.classList.remove("active"));
    document.getElementById(sectionId)?.classList.add("active");
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-jump-section]").forEach(button => {
  button.addEventListener("click", () => {
    const sectionId = button.dataset.jumpSection;
    if (sectionId) openAdminSection(sectionId);
  });
});


// =====================================================
// 載入全部資料
// =====================================================

// 共用後台資料更新時間：六個頁面的標題欄都同步顯示實際載入狀態。
const ADMIN_REFRESH_TIMESTAMP_IDS = [
  "refreshTimestamp-dashboard",
  "refreshTimestamp-trips",
  "refreshTimestamp-registrations",
  "refreshTimestamp-payments",
  "refreshTimestamp-boarding",
  "refreshTimestamp-settings"
];

function updateAllAdminRefreshTimestamps(status = "success", error = null) {
  const stamp = new Date().toLocaleString("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false
  });
  ADMIN_REFRESH_TIMESTAMP_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("is-error");
    if (status === "loading") {
      el.textContent = "更新中…";
      el.removeAttribute("title");
    } else if (status === "error") {
      const detail = error && error.message ? error.message : "後台資料載入失敗";
      el.textContent = "更新失敗：" + detail;
      el.classList.add("is-error");
      el.title = detail;
    } else {
      el.textContent = "更新於 " + stamp;
      el.title = "後台資料已成功載入";
    }
  });
}


let dashboardLoadInProgress = false;

async function loadAllData() {
  if (dashboardLoadInProgress) return;
  dashboardLoadInProgress = true;

  const updatedEl = document.getElementById("refreshTimestamp-dashboard");
  const refreshBtn = document.getElementById("dashboardRefreshBtn");
  const originalButtonText = refreshBtn ? refreshBtn.innerHTML : "";

  updateAllAdminRefreshTimestamps("loading");
  if (refreshBtn) {
    refreshBtn.disabled = true;
    refreshBtn.classList.add("is-loading");
  }

  let timeoutId;
  try {
    // 四組資料獨立讀取；即使其中一項失敗，其餘資料仍可更新，並列出確切失敗項目。
    const tasks = [
      ["行程資料", loadTrips],
      ["上車地點", loadBoardingLocations],
      ["報名資料", loadRegistrations],
      ["繳費資料", loadPayments]
    ];
    const loadingTask = (async () => {
      const results = await Promise.allSettled(tasks.map(([, loader]) => loader()));
      const failures = results
        .map((result, index) => ({ result, name: tasks[index][0] }))
        .filter(item => item.result.status === "rejected")
        .map(item => item.name + "：「" + (item.result.reason?.message || String(item.result.reason || "未知錯誤")) + "」");
      // 只有行程載入成功後才更新依賴行程資料的下拉與人數統計。
      if (results[0].status === "fulfilled") {
        renderBoardingTripOptions(true);
        try { await refreshTripRegistrationCountsInBackground(true); }
        catch (error) { failures.push("報名人數統計：「" + (error?.message || error) + "」"); }
      }
      updateDashboard();
      populateTripFilters();
      if (failures.length) throw new Error(failures.join("；"));
    })();

    // 避免 API 或網路沒有回應時，畫面永遠停留在載入中。
    await Promise.race([
      loadingTask,
      new Promise((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error("資料載入逾時，請確認網路或 Google Apps Script 部署狀態後再重新整理。")),
          25000
        );
      })
    ]);

    updateAllAdminRefreshTimestamps("success");
  } catch (error) {
    console.error("管理總覽資料載入失敗：", error);
    updateAllAdminRefreshTimestamps("error", error);
    const tripList = document.getElementById("dashboardTripList");
    if (tripList && (!Array.isArray(tripsData) || !tripsData.length)) {
      tripList.innerHTML = '<div class="dashboard-trip-empty">行程資料載入失敗，請按右上角「重新整理」再試一次</div>';
    }
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    dashboardLoadInProgress = false;
    if (refreshBtn) {
      refreshBtn.disabled = false;
      refreshBtn.classList.remove("is-loading");
      if (originalButtonText) refreshBtn.innerHTML = originalButtonText;
    }
  }
}

// 管理總覽的重新整理按鈕：重新讀取行程、上車地點、報名及繳費資料。
document.getElementById("dashboardRefreshBtn")?.addEventListener("click", () => {
  loadAllData();
});




// V54：各管理頁的即時更新按鈕。V53 只統一時間顯示，這四顆按鈕原本缺少 click 綁定。
async function runSectionRefresh(button, loader, label) {
  if (!button || button.disabled) return;
  const originalHTML = button.innerHTML;
  button.disabled = true;
  button.classList.add("is-loading");
  button.innerHTML = '<span aria-hidden="true">↻</span> 更新中…';
  updateAllAdminRefreshTimestamps("loading");
  try {
    await loader();
    updateDashboard();
    updateAllAdminRefreshTimestamps("success");
  } catch (error) {
    console.error(label + "即時更新失敗：", error);
    updateAllAdminRefreshTimestamps("error", error);
    alert(label + "更新失敗，請稍後再試。\\n\\n" + (error?.message || "未知錯誤"));
  } finally {
    button.disabled = false;
    button.classList.remove("is-loading");
    button.innerHTML = originalHTML;
  }
}

document.getElementById("refreshDataBtn-registrations")?.addEventListener("click", event => {
  // 報名頁的更新按鈕只重讀報名資料；不再重複載入行程 JSON，
  // 避免一次點擊連續等待兩個互不依賴的資料來源。
  runSectionRefresh(event.currentTarget, loadRegistrations, "報名資料");
});

document.getElementById("refreshDataBtn-payments")?.addEventListener("click", event => {
  runSectionRefresh(event.currentTarget, async () => {
    await loadPayments();
    await loadTrips();
  }, "繳費資料");
});

document.getElementById("refreshDataBtn-boarding")?.addEventListener("click", event => {
  runSectionRefresh(event.currentTarget, loadBoardingLocations, "上車地點資料");
});

document.getElementById("refreshDataBtn-settings")?.addEventListener("click", event => {
  runSectionRefresh(event.currentTarget, loadAllData, "後台資料");
});

// =====================================================
// 行程管理
// =====================================================

function updateTripLastUpdated(status = "success", error = null) {
  const el = document.getElementById("refreshTimestamp-trips")
    || document.getElementById("tripLastUpdated");
  if (!el) return;
  el.classList.remove("is-error");
  if (status === "loading") {
    el.textContent = "更新中…";
    el.removeAttribute("title");
    return;
  }
  if (status === "error") {
    el.textContent = "更新失敗，請重新整理";
    el.classList.add("is-error");
    el.title = error && error.message ? error.message : "行程資料載入失敗";
    return;
  }
  const stamp = new Date().toLocaleString("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false
  });
  el.textContent = "更新於 " + stamp;
  el.title = "行程資料已成功載入";
}

async function loadTrips() {
  updateTripLastUpdated("loading");
  try {
  // 行程已由新增／編輯行程流程直接發布到 GitHub；讀取時不再重跑遷移 API。
  const response = await fetch(TRIPS_JSON_URL + "?t=" + Date.now(), { cache: "no-store" });
  if (!response.ok) throw new Error("讀取 trips.json 失敗（HTTP " + response.status + "）");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("trips.json 格式錯誤");
  const now = Date.now();
  optimisticSavedTrips = optimisticSavedTrips.filter(item => item.expiresAt > now);
  tripsData = data.slice();
  // Pages JSON 可能仍是上一版：同 ID 不代表已同步，必須比對實際欄位。
  // 若伺服器回傳舊內容，保留本次最新編輯覆蓋它，直到公開 JSON 確實一致。
  const tripSyncKeys = [
    "name", "title", "date", "type", "price", "maxPeople", "deadline",
    "formationConfirmDate", "confirmationDate", "status", "departure",
    "description", "days", "lodging", "roomTypes", "meals", "highlights",
    "boardingPoints", "notes", "image", "staffSeatIds"
  ];
  const sameTripContent = (serverTrip, pendingTrip) =>
    tripSyncKeys.every(key =>
      JSON.stringify(serverTrip?.[key] ?? null) === JSON.stringify(pendingTrip?.[key] ?? null)
    );
  optimisticSavedTrips = optimisticSavedTrips.filter(item => {
    const pending = item.trip;
    const pendingId = String(pending.tripId || pending.id || "");
    const serverIndex = tripsData.findIndex(serverTrip =>
      pendingId && String(serverTrip.tripId || serverTrip.id || "") === pendingId
    );
    if (serverIndex < 0) {
      tripsData.push(pending);
      return true;
    }
    if (!sameTripContent(tripsData[serverIndex], pending)) {
      tripsData[serverIndex] = { ...tripsData[serverIndex], ...pending };
      return true;
    }
    return false;
  });
  renderTrips();
  renderBoardingTripOptions(true);
  // 行程資料先到就先顯示左側清單，不必等報名／繳費 API 全部完成。
  renderDashboardTripList();
  renderDashboardRecentTrips();
  updateTripLastUpdated();
  refreshTripRegistrationCountsInBackground();

  } catch (error) {
    updateTripLastUpdated("error", error);
    throw error;
  }
}

// 行程管理頁專用重新整理：不必切回管理總覽。
// 同步更新報名人數與繳費資料，避免只更新行程名稱、日期卻留下舊人數。
document.getElementById("tripsRefreshBtn")?.addEventListener("click", async () => {
  const button = document.getElementById("tripsRefreshBtn");
  if (!button || button.disabled) return;
  const originalHTML = button.innerHTML;
  button.disabled = true;
  button.classList.add("is-loading");
  button.innerHTML = '<span aria-hidden="true">↻</span> 更新中…';
  try {
    // 只讀取各行程工作表的「姓名」欄計數，不下載完整名單與身分證等個資。
    await refreshTripRegistrationCountsInBackground(true);
  } catch (error) {
    console.error("報名資料即時更新失敗：", error);
    alert("報名資料更新失敗，請稍後再試。\\n\\n" + (error?.message || "未知錯誤"));
  } finally {
    button.disabled = false;
    button.classList.remove("is-loading");
    button.innerHTML = originalHTML;
  }
});



// =====================================================
// 管理總覽｜近期出團行程（最近 5 筆）
// =====================================================

function formatDashboardTripDate(value) {
  if (!value) return "日期未設定";
  const raw = String(value).trim();

  // 日期欄位通常是 YYYY-MM-DD；直接拆字串避免時區造成日期前移。
  const match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    return `${match[1]}/${String(match[2]).padStart(2, "0")}/${String(match[3]).padStart(2, "0")}`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString("zh-TW", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
}

function renderDashboardRecentTrips() {
  const tbody = document.getElementById("dashboardRecentTrips");
  if (!tbody) return;

  if (!Array.isArray(tripsData) || tripsData.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-data">目前尚無出團行程</td></tr>`;
    return;
  }

  const getTripDate = trip => String(trip.date || trip.departureDate || trip.tripDate || "").trim();
  const getTripName = trip => trip.name || trip.title || trip.tripName || "未命名行程";
  const getTripId = trip => String(trip.tripId || trip.id || "");

  const sortedTrips = tripsData
    .filter(trip => !["已取消", "已下架", "取消"].includes(String(trip.status || "").trim()))
    .map((trip, index) => {
      const dateText = getTripDate(trip);
      const parsedDate = dateText ? new Date(`${dateText.slice(0, 10)}T00:00:00`) : null;
      const timestamp = parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.getTime()
        : Number.MAX_SAFE_INTEGER;
      return { trip, index, timestamp, dateText };
    })
    .sort((a, b) => {
      // 有日期的行程依日期排序；日期相同或未設定時保留原始順序。
      if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
      return a.index - b.index;
    });

  if (!sortedTrips.length) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-data">目前沒有可顯示的出團行程</td></tr>`;
    return;
  }

  const registrations = Array.isArray(registrationData) ? registrationData : [];
  const orders = Array.isArray(paymentData) ? paymentData : [];

  tbody.innerHTML = sortedTrips.map(({ trip, dateText }) => {
    const tripId = getTripId(trip);
    const tripName = getTripName(trip);

    const tripRegistrations = registrations.filter(item =>
      (tripId && String(item.tripId || "") === tripId) ||
      (!tripId && String(item.tripName || "").trim() === String(tripName).trim()) ||
      (tripId && !item.tripId && String(item.tripName || "").trim() === String(tripName).trim())
    );

    const tripOrders = orders.filter(item =>
      (tripId && String(item.tripId || "") === tripId) ||
      (!tripId && String(item.tripName || "").trim() === String(tripName).trim()) ||
      (tripId && !item.tripId && String(item.tripName || "").trim() === String(tripName).trim())
    );

    const registeredCount = tripRegistrations.length;
    const capacity = Number(trip.maxPeople || trip.capacity || 0);
    const registrationText = capacity > 0
      ? `${registeredCount} / ${capacity} 人`
      : `${registeredCount} 人`;

    let paymentText = "尚無繳費資料";
    if (tripOrders.length) {
      const paidCount = tripOrders.filter(item =>
        ["已結清", "已付款", "已繳費"].includes(String(item.paymentStatus || item.status || "").trim())
      ).length;
      const unpaidCount = tripOrders.filter(item =>
        !["已結清", "已付款", "已繳費", "已取消"].includes(String(item.paymentStatus || item.status || "").trim())
      ).length;
      paymentText = unpaidCount > 0
        ? `待繳 ${unpaidCount} 筆`
        : (paidCount > 0 ? `已結清 ${paidCount} 筆` : `${tripOrders.length} 筆訂單`);
    }

    return `<tr>
      <td>${escapeHTML(formatDashboardTripDate(dateText))}</td>
      <td>${escapeHTML(tripName)}</td>
      <td>${escapeHTML(registrationText)}</td>
      <td>${escapeHTML(paymentText)}</td>
    </tr>`;
  }).join("");
}

function getTaipeiTodayDateString() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}


function getTripFormationConfirmDate(trip) {
  const candidates = [
    trip && trip.formationConfirmDate,
    trip && trip.confirmationDate,
    trip && trip.formationDate,
    trip && trip.teamConfirmDate,
    trip && trip.confirmDate,
    trip && trip.confirmedDate,
    // Backward compatibility: the previous form saved this date as deadline.
    trip && trip.deadline,
    trip && trip.registrationDeadline
  ];
  for (const candidate of candidates) {
    const value = String(candidate || "").trim().slice(0, 10);
    const match = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (match) {
      return `${match[1]}-${String(match[2]).padStart(2, "0")}-${String(match[3]).padStart(2, "0")}`;
    }
  }
  return "";
}

function getDaysUntilNearestDeadline() {
  const todayText = getTaipeiTodayDateString();
  const [year, month, day] = todayText.split("-").map(Number);
  const today = Date.UTC(year, month - 1, day);

  const deadlines = (Array.isArray(tripsData) ? tripsData : [])
    .filter(trip => !["已取消", "已下架", "已截止", "取消"].includes(String(trip.status || "").trim()))
    .map(trip => getTripFormationConfirmDate(trip))
    .filter(value => /^\d{4}-\d{2}-\d{2}$/.test(value))
    .map(value => {
      const [y, m, d] = value.split("-").map(Number);
      return Math.round((Date.UTC(y, m - 1, d) - today) / 86400000);
    })
    .filter(days => days >= 0)
    .sort((a, b) => a - b);

  return deadlines.length ? deadlines[0] : null;
}

function getDashboardTripMatch(item, tripId, tripName) {
  const ids = [item.tripId, item.trip_id, item.id, item.tripID, item.tripKey]
    .filter(value => value !== undefined && value !== null && String(value).trim() !== "")
    .map(String);
  const names = [item.tripName, item.tripTitle, item.sheetName, item.trip, item["行程名稱"], item.name]
    .filter(value => value !== undefined && value !== null && String(value).trim() !== "")
    .map(value => String(value).trim());
  return (tripId && ids.includes(String(tripId))) ||
    (tripName && names.includes(String(tripName).trim()));
}

function getDashboardTripStats(trip) {
  const tripId = String(trip.tripId || trip.id || "");
  const tripName = trip.name || trip.title || trip.tripName || "未命名行程";
  const registrations = Array.isArray(registrationData) ? registrationData : [];
  const orders = Array.isArray(paymentData) ? paymentData : [];
  const tripRegistrations = registrations.filter(item => getDashboardTripMatch(item, tripId, tripName));
  const tripOrders = orders.filter(item => getDashboardTripMatch(item, tripId, tripName));
  const pendingCount = tripOrders.filter(item => {
    const status = String(item.paymentStatus || item.status || "").trim();
    return status && !["已結清", "已付款", "已繳費", "已取消"].includes(status);
  }).length;

  const deadline = getTripFormationConfirmDate(trip);
  let deadlineText = "未設定";
  if (/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
    const [dy, dm, dd] = deadline.split("-").map(Number);
    const [yy, mm, today] = getTaipeiTodayDateString().split("-").map(Number);
    const days = Math.round((Date.UTC(dy, dm - 1, dd) - Date.UTC(yy, mm - 1, today)) / 86400000);
    deadlineText = days < 0 ? "已過成團日" : days === 0 ? "今天成團" : `${days} 天`;
  }

  return {
    registeredCount: tripRegistrations.length,
    pendingCount,
    deadlineText
  };
}


function dashboardCountBy(rows, getter) {
  const counts = new Map();
  rows.forEach(row => {
    const value = String(getter(row) || "").trim();
    if (!value || ["不需要", "無", "未選擇", "未設定"].includes(value)) return;
    counts.set(value, (counts.get(value) || 0) + 1);
  });
  return [...counts.entries()].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0], "zh-TW"));
}

function renderDashboardDetailStats(trip) {
  const root = document.getElementById("dashboardTripStatsContent");
  const title = document.getElementById("dashboardStatsTripName");
  if (!root) return;
  if (!trip) {
    if (title) title.textContent = "請選擇左側行程";
    root.innerHTML = '<div class="dashboard-stats-placeholder">請選擇左側行程</div>';
    return;
  }
  const tripId = String(trip.tripId || trip.id || "");
  const tripName = trip.name || trip.title || trip.tripName || "未命名行程";
  if (title) title.textContent = tripName;

  const matches = item => getDashboardTripMatch(item, tripId, tripName) ||
    (item && String(item.tripId || item.trip_id || "") === tripId);
  const rawOrders = Array.isArray(paymentData) ? paymentData : (paymentData?.orders || paymentData?.data || []);
  const rawRegistrations = Array.isArray(registrationData) ? registrationData : (registrationData?.registrations || registrationData?.data || []);
  const allOrders = rawOrders.filter(matches);
  const cancelledIds = new Set(allOrders.filter(o => ["已取消","取消"].includes(String(o.paymentStatus || o.status || "").trim())).map(o => String(o.orderId || "")));
  const orders = allOrders.filter(o => !["已取消","取消"].includes(String(o.paymentStatus || o.status || "").trim()));
  const registrations = rawRegistrations.filter(item =>
    matches(item) && (!item.orderId || !cancelledIds.has(String(item.orderId)))
  );

  const boardingRows = [];
  registrations.forEach(r => {
    [r.boarding1, r.boarding2, r.boardingPoint, r.boarding, r["上車點1"], r["上車點2"], r["上車地點"], r["上車地點1"], r["上車地點2"]].forEach(v => {
      if (v && !["不需要","無","未選擇"].includes(String(v).trim())) boardingRows.push({v:String(v).trim()});
    });
  });
  const boarding = dashboardCountBy(boardingRows, x => x.v);
  const boardingTotal = boarding.reduce((n,x)=>n+x[1],0);

  const rooms = dashboardCountBy(registrations, r => r.room || r.roomType || r.roomName || r["房型"] || r["住宿房型"]);
  const roomTotalPeople = rooms.reduce((n,x)=>n+x[1],0);
  const roomCount = ([...rooms].reduce((n,[type,people]) => {
    const match=type.match(/(\d+)\s*人/);
    const capacity=match?Number(match[1]):(type.includes("雙")?2:type.includes("三")?3:type.includes("四")?4:1);
    return n+Math.ceil(people/Math.max(1,capacity));
  },0));

  let meat=0, vegetarian=0, mealOther=0;
  registrations.forEach(r => {
    const raw=String(r.meals || r.meal || r.food || r.diet || r["餐食需求"] || r["餐食"] || "").trim();
    if (!raw) { mealOther++; return; }
    const veg=(raw.match(/素食/g)||[]).length;
    const meatHits=(raw.match(/葷食|葷|一般餐/g)||[]).length;
    if (veg>0 && meatHits===0) vegetarian++;
    else if (meatHits>0) meat++;
    else mealOther++;
  });

  const payGroups = new Map();
  orders.forEach(o => {
    const method=String(o.paymentMethod || o.payMethod || o.paymentType || "未填付款方式").trim() || "未填付款方式";
    const people=Math.max(1,Number(o.travelerCount || o.peopleCount || 1));
    payGroups.set(method,(payGroups.get(method)||0)+people);
  });
  const payTotal=[...payGroups.values()].reduce((a,b)=>a+b,0);
  const notes=Array.isArray(trip.notes)?trip.notes.map(x=>typeof x==="string"?x:(x?.text||x?.content||"")).filter(Boolean):String(trip.notes||"").split(/\n/).map(x=>x.trim()).filter(Boolean);

  // 房型卡片：只有行程確實需要住宿，且後台有勾選房型時才顯示。
  // 未設定住宿或房型選項時，整張卡片移除，其他卡片自然補位。
  // 房型卡依實際勾選的房型判斷，不依 lodging 開關的回傳型別。
  // 舊行程/API 可能把住宿欄位回傳成不同格式；只要有房型設定就顯示，避免誤藏。
  const rawRoomTypes = trip.roomTypes ?? trip.roomTypeOptions ?? trip.rooms ?? [];
  const configuredRoomTypes = (Array.isArray(rawRoomTypes)
    ? rawRoomTypes
    : (typeof rawRoomTypes === "string" ? rawRoomTypes.split(/[，,、|]/) : []))
    .map(value => typeof value === "object" && value !== null
      ? (value.value || value.name || value.label || value.type || "")
      : value)
    .map(value => String(value || "").trim())
    .filter(value => value && !["自理", "無", "無住宿", "不需要"].includes(value));
  // 房型統計依行程「是否住宿」設定顯示；兼容布林值與字串 true。
  const lodgingEnabled = trip.lodging === true || String(trip.lodging).toLowerCase() === "true";
  // 依行程已儲存的房型清單判斷；舊行程 lodging 欄位缺漏／格式不同時，
  // 只要有房型設定就必須顯示，不可因 lodging 布林值誤判而把卡片藏掉。
  // 房型設定清單可能尚未同步進 trips.json；若行程有住宿且報名資料已有房型，
  // 以報名資料中的房型補顯示。無住宿、也無房型設定的行程仍隱藏卡片。
  const showRoomStatsCard = configuredRoomTypes.length > 0 || (lodgingEnabled && rooms.length > 0);
  const configuredRoomNames = [...new Set([
    ...configuredRoomTypes,
    ...(lodgingEnabled && configuredRoomTypes.length === 0 ? rooms.map(([name]) => name) : [])
  ])];
  const roomsForDisplay = configuredRoomNames.map(name => [
    name,
    rooms.find(([registeredName]) => registeredName === name)?.[1] || 0
  ]).concat(rooms.filter(([registeredName]) => !configuredRoomNames.includes(registeredName)));

  // 餐食統計只在行程至少有一餐設定為提供時顯示；自理／未設定則整張卡隱藏。
  const configuredMeals = Array.isArray(trip.meals) ? trip.meals : [];
  const showMealStatsCard = configuredMeals.some(meal =>
    meal && (
      (meal.provided === true || String(meal.provided).toLowerCase() === "true") ||
      (Array.isArray(meal.provided) && meal.provided.length > 0)
    )
  );


  const barRows = (items,total) => items.length ? items.map(([name,count]) =>
    `<div class="dashboard-stat-bar-row"><span>${escapeHTML(name)}</span><span class="dashboard-stat-bar"><i style="width:${Math.max(3,Math.round(count/Math.max(1,total)*100))}%"></i></span><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${count} 人</strong></div>`
  ).join("") : '<div class="dashboard-stat-empty">目前沒有統計資料</div>';

  root.innerHTML = `
    <div class="dashboard-detail-grid">
      <article class="dashboard-detail-card boarding-detail"><h4 class="dashboard-detail-heading-art"><img src="01_boarding-point.webp?v=20270101-v41" alt="上車地點" draggable="false"></h4>
        ${barRows(boarding,boardingTotal)}
        ${boarding.length?`<div class="dashboard-detail-total"><b>合計</b><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${boardingTotal} 人次</strong></div>`:""}
      </article>
${showRoomStatsCard ? `      <article class="dashboard-detail-card"><h4 class="dashboard-detail-heading-art"><img src="02_room-type.webp?v=20270101-v41" alt="房型" draggable="false"></h4>
        ${roomsForDisplay.length?`<div class="dashboard-room-head"><span>房型</span><span>房間數*</span><span>入住人數</span></div>${roomsForDisplay.map(([name,count])=>{const m=name.match(/(\d+)\s*人/);const cap=m?Number(m[1]):(name.includes("雙")?2:name.includes("三")?3:name.includes("四")?4:1);return `<div class="dashboard-room-row"><span>${escapeHTML(name)}</span><b>${Math.ceil(count/Math.max(1,cap))} 間</b><b>${count} 人</b></div>`}).join("")}<div class="dashboard-detail-total"><b>合計</b><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${roomCount} 間　${roomTotalPeople} 人</strong></div><small class="dashboard-stat-footnote">* 房間數依房型人數估算</small>`:'<div class="dashboard-stat-empty">此行程尚無房型／住宿資料</div>'}
      </article>` : ""}
${showMealStatsCard ? `      <article class="dashboard-detail-card"><h4 class="dashboard-detail-heading-art"><img src="03_meal.webp?v=20270101-v41" alt="餐食" draggable="false"></h4>
        <div class="dashboard-meal-row"><span>葷食</span><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${meat} 人</strong></div>
        <div class="dashboard-meal-row"><span>素食</span><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${vegetarian} 人</strong></div>
        ${mealOther?`<div class="dashboard-meal-row muted"><span>未填／其他</span><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${mealOther} 人</strong></div>`:""}
        <div class="dashboard-detail-total"><b>合計</b><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${meat+vegetarian+mealOther} 人</strong></div>
      </article>` : ""}
      <article class="dashboard-detail-card"><h4 class="dashboard-detail-heading-art"><img src="04_payment-method.webp?v=20270101-v41" alt="付款方式" draggable="false"></h4>
        ${payGroups.size?[...payGroups.entries()].map(([name,count])=>`<div class="dashboard-meal-row"><span>${escapeHTML(name)}</span><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${count} 人</strong></div>`).join(""):'<div class="dashboard-stat-empty">目前沒有付款資料</div>'}
        ${payGroups.size?`<div class="dashboard-detail-total"><b>合計</b><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${payTotal} 人</strong></div>`:""}
      </article>
    </div>
    <article class="dashboard-detail-card dashboard-reminder-card">
      <div class="dashboard-reminder-heading-row" style="display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:14px!important;flex-wrap:nowrap!important;width:100%;min-width:0">
        <h4 class="dashboard-detail-heading-art" style="margin:0!important;flex:0 0 auto!important;width:auto!important"><img src="05_important-reminder.webp?v=20270101-v41" alt="重點提醒" draggable="false"></h4>
        <button type="button" class="dashboard-reminder-add-btn" data-reminder-add="${escapeHTML(tripId)}" style="flex:0 0 auto;border:1px solid #d99ab0;background:#fff0f5;color:#9c3f63;border-radius:18px;padding:7px 13px;font-weight:700;cursor:pointer;white-space:nowrap">＋ 新增提醒</button>
      </div>
      <div class="dashboard-reminder-list" data-reminder-list="${escapeHTML(tripId)}">${(dashboardReminderCache[String(tripId)]||[]).length?(dashboardReminderCache[String(tripId)]||[]).map(item=>`<div class="dashboard-reminder-item" style="display:flex;align-items:center;gap:10px;padding:9px 12px;margin:7px 0;background:#fff7fa;border:1px solid #f0d4df;border-radius:12px"><span style="flex:1;white-space:pre-wrap;overflow-wrap:anywhere">${escapeHTML(item.content)}</span><button type="button" data-reminder-edit="${escapeHTML(item.id)}" data-trip-id="${escapeHTML(tripId)}" style="border:0;background:#f6e3ec;color:#91415f;border-radius:12px;padding:5px 9px;cursor:pointer">編輯</button><button type="button" data-reminder-delete="${escapeHTML(item.id)}" data-trip-id="${escapeHTML(tripId)}" style="border:0;background:#fbe3e5;color:#a43e50;border-radius:12px;padding:5px 9px;cursor:pointer">刪除</button></div>`).join(""):'<div class="dashboard-stat-empty">此行程尚未新增管理員提醒</div>'}</div>
      <div class="dashboard-reminder-editor" data-reminder-editor="${escapeHTML(tripId)}" data-edit-id="${String(dashboardReminderEditorState.tripId) === String(tripId) ? escapeHTML(dashboardReminderEditorState.editId || "") : ""}" ${String(dashboardReminderEditorState.tripId) === String(tripId) ? "" : "hidden"} style="margin-top:10px;padding:10px;background:#fff8fb;border:1px solid #efd3df;border-radius:12px;display:${String(dashboardReminderEditorState.tripId) === String(tripId) ? "block" : "none"}">
        <textarea data-reminder-input="${escapeHTML(tripId)}" maxlength="1000" rows="3" placeholder="輸入提醒內容（僅後台可見）" style="display:block;width:100%;box-sizing:border-box;border:1px solid #dfb9ca;border-radius:10px;padding:10px;font:inherit;resize:vertical">${String(dashboardReminderEditorState.tripId) === String(tripId) ? escapeHTML(dashboardReminderEditorState.content || "") : ""}</textarea>
        <div style="display:flex;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap">
          <button type="button" data-reminder-save="${escapeHTML(tripId)}" style="border:0;background:#d96d8d;color:#fff;border-radius:16px;padding:7px 14px;font-weight:700;cursor:pointer">儲存</button>
          <button type="button" data-reminder-cancel="${escapeHTML(tripId)}" style="border:1px solid #dfb9ca;background:#fff;color:#8c5268;border-radius:16px;padding:7px 14px;cursor:pointer">取消</button>
          <span data-reminder-feedback="${escapeHTML(tripId)}" style="font-size:13px;color:#8c5268"></span>
        </div>
      </div>
    </article>`;
}

async function loadDashboardTripReminders(tripId) {
  if (!tripId || !adminToken) return;
  try {
    const rows = await apiPost({ action: "adminGetTripReminders", token: adminToken, tripId });
    dashboardReminderCache[String(tripId)] = Array.isArray(rows) ? rows : [];
    const selected = document.querySelector("#dashboardTripList .dashboard-trip-item.is-selected")?.dataset.tripId;
    if (String(selected || "") === String(tripId)) {
      const trip = tripsData.find(item => String(item.tripId || item.id || "") === String(tripId));
      if (trip) renderDashboardDetailStats(trip);
    }
  } catch (error) {
    console.error("載入管理員提醒失敗", error);
    dashboardReminderCache[String(tripId)] = [];
    const list = document.querySelector(`[data-reminder-list="${CSS.escape(String(tripId))}"]`);
    if (list) list.innerHTML = '<div class="dashboard-stat-empty">提醒讀取失敗，請重新整理</div>';
  }
}

async function saveDashboardTripReminder(tripId, reminderId, content) {
  if (!adminToken) throw new Error("管理員登入狀態已失效，請重新登入");
  return await apiPost({ action: "adminSaveTripReminder", token: adminToken, tripId, reminderId: reminderId || "", content });
}

// 提醒卡片內直接編輯；先更新畫面，再背景儲存，避免 prompt 及儲存後額外重讀造成等待。
document.addEventListener("click", async event => {
  const add = event.target.closest("[data-reminder-add]");
  const edit = event.target.closest("[data-reminder-edit]");
  const del = event.target.closest("[data-reminder-delete]");
  const cancel = event.target.closest("[data-reminder-cancel]");
  const save = event.target.closest("[data-reminder-save]");
  const locate = (selector, tripId) => document.querySelector(`${selector}[data-${selector.slice(1)}="${CSS.escape(String(tripId))}"]`);
  try {
    if (add || edit) {
      const tripId = add ? add.dataset.reminderAdd : edit.dataset.tripId;
      const editor = document.querySelector(`[data-reminder-editor="${CSS.escape(String(tripId))}"]`);
      const input = document.querySelector(`[data-reminder-input="${CSS.escape(String(tripId))}"]`);
      const feedback = document.querySelector(`[data-reminder-feedback="${CSS.escape(String(tripId))}"]`);
      if (!editor || !input) return;
      editor.hidden = false;
      editor.style.display = "block";
      editor.dataset.editId = edit ? String(edit.dataset.reminderEdit || "") : "";
      const current = edit ? (dashboardReminderCache[String(tripId)] || []).find(row => String(row.id) === String(edit.dataset.reminderEdit)) : null;
      if (edit && !current) {
        if (feedback) feedback.textContent = "這筆提醒資料已更新，請重新整理提醒清單後再編輯。";
        loadDashboardTripReminders(tripId);
        return;
      }
      dashboardReminderEditorState = {
        tripId: String(tripId),
        editId: edit ? String(edit.dataset.reminderEdit || "") : "",
        content: current ? String(current.content || "") : ""
      };
      input.value = dashboardReminderEditorState.content;
      if (feedback) feedback.textContent = "";
      // 新增／編輯第一次點擊就直接進入輸入狀態，且不讓焦點造成頁面跳位。
      try { input.focus({ preventScroll: true }); } catch (_) {}
      return;
    }
    if (cancel) {
      const tripId = cancel.dataset.reminderCancel;
      const editor = document.querySelector(`[data-reminder-editor="${CSS.escape(String(tripId))}"]`);
      if (editor) { editor.hidden = true; editor.style.display = "none"; editor.dataset.editId = ""; }
      if (String(dashboardReminderEditorState.tripId) === String(tripId)) {
        dashboardReminderEditorState = { tripId: "", editId: "", content: "" };
      }
      return;
    }
    if (save) {
      const tripId = String(save.dataset.reminderSave || "");
      const key = tripId;
      const editor = document.querySelector(`[data-reminder-editor="${CSS.escape(key)}"]`);
      const input = document.querySelector(`[data-reminder-input="${CSS.escape(key)}"]`);
      const content = String(input?.value || "").trim();
      const feedback = document.querySelector(`[data-reminder-feedback="${CSS.escape(key)}"]`);
      if (!content) {
        const msg = document.querySelector(`[data-reminder-feedback="${CSS.escape(key)}"]`);
        if (msg) msg.textContent = "請輸入提醒內容";
        input?.focus();
        return;
      }
      if (content.length > 1000) {
        if (feedback) feedback.textContent = "提醒最多 1000 字";
        return;
      }

      const reminderId = String(editor?.dataset.editId || "");
      const previous = (dashboardReminderCache[key] || []).slice();
      const tempId = reminderId || ("pending-" + Date.now());
      dashboardReminderCache[key] = reminderId
        ? previous.map(row => String(row.id) === reminderId ? {...row, content} : row)
        : [...previous, {id: tempId, tripId: key, content}];

      // 先關閉編輯器並重繪本機資料，儲存請求在背景執行，避免等待 GAS 回應才收起輸入框。
      if (String(dashboardReminderEditorState.tripId) === key) {
        dashboardReminderEditorState = { tripId: "", editId: "", content: "" };
      }
      const trip = tripsData.find(row => String(row.tripId || row.id || "") === key);
      if (trip) renderDashboardDetailStats(trip);
      save.disabled = true;
      save.setAttribute("aria-busy", "true");

      saveDashboardTripReminder(tripId, reminderId, content)
        .then(result => {
          const savedId = result && result.id ? String(result.id) : reminderId;
          if (!reminderId && savedId) {
            dashboardReminderCache[key] = (dashboardReminderCache[key] || []).map(row =>
              String(row.id) === tempId ? {...row, id: savedId} : row
            );
          }
          // 更新伺服器回傳的正式 ID，重繪提醒項目；編輯器保持關閉。
          if (trip) renderDashboardDetailStats(trip);
        })
        .catch(err => {
          // 失敗時保留文字並重新打開編輯器，讓管理員可直接重試，不會遺失輸入。
          dashboardReminderCache[key] = previous;
          dashboardReminderEditorState = {tripId: key, editId: reminderId, content};
          if (trip) renderDashboardDetailStats(trip);
          const restoredInput = document.querySelector(`[data-reminder-input="${CSS.escape(key)}"]`);
          const restoredEditor = document.querySelector(`[data-reminder-editor="${CSS.escape(key)}"]`);
          const restoredFeedback = document.querySelector(`[data-reminder-feedback="${CSS.escape(key)}"]`);
          if (restoredEditor) { restoredEditor.hidden = false; restoredEditor.style.display = "block"; }
          if (restoredInput) restoredInput.value = content;
          if (restoredFeedback) restoredFeedback.textContent = "儲存失敗，內容已保留：" + (err.message || err);
        })
        .finally(() => {
          // 按鈕在重繪後可能已替換；無論如何解除原按鈕狀態。
          save.disabled = false;
          save.removeAttribute("aria-busy");
        });
      return;
    }
    if (del) {
      const tripId = String(del.dataset.tripId || ""), key = tripId, reminderId = String(del.dataset.reminderDelete || "");
      const previous = (dashboardReminderCache[key] || []).slice();
      dashboardReminderCache[key] = previous.filter(row => String(row.id) !== reminderId);
      const trip = tripsData.find(row => String(row.tripId || row.id || "") === key);
      if (trip) renderDashboardDetailStats(trip);
      del.disabled = true;
      try {
        await apiPost({ action: "adminDeleteTripReminder", token: adminToken, tripId, reminderId });
      } catch (err) {
        const message = String(err && err.message || err || "");
        // 已不存在／已刪除的提醒視為刪除完成，不跳出干擾視窗，也不把項目加回列表。
        if (/提醒不存在|已被刪除|not found|does not exist/i.test(message)) {
          dashboardReminderCache[key] = (dashboardReminderCache[key] || []).filter(row => String(row.id) !== reminderId);
          if (trip) renderDashboardDetailStats(trip);
        } else {
          // 其他真正的連線或伺服器錯誤，回復清單但不使用瀏覽器 alert。
          dashboardReminderCache[key] = previous;
          if (trip) renderDashboardDetailStats(trip);
          const feedback = document.querySelector(`[data-reminder-feedback="${CSS.escape(key)}"]`);
          if (feedback) feedback.textContent = "刪除未完成，請稍後再試";
          console.warn("管理員提醒刪除未完成", err);
        }
      } finally { del.disabled = false; }
    }
  } catch (error) {
    alert("提醒操作失敗：" + (error.message || error));
  }
});

// Preserve in-progress reminder text if an async dashboard refresh redraws the detail panel.
document.addEventListener("input", event => {
  const input = event.target.closest("[data-reminder-input]");
  if (!input) return;
  const tripId = String(input.dataset.reminderInput || "");
  if (String(dashboardReminderEditorState.tripId) === tripId) {
    dashboardReminderEditorState.content = input.value;
  }
});

function renderSelectedDashboardTripStats(tripId) {
  if (dashboardReminderEditorState.tripId && String(dashboardReminderEditorState.tripId) !== String(tripId)) {
    dashboardReminderEditorState = { tripId: "", editId: "", content: "" };
  }
  const trip = (Array.isArray(tripsData) ? tripsData : []).find(item =>
    String(item.tripId || item.id || "") === String(tripId)
  );
  const registrationsEl = document.getElementById("totalRegistrations");
  const pendingEl = document.getElementById("pendingPayments");
  const deadlineEl = document.getElementById("deadlineDays");

  if (!trip) {
    if (registrationsEl) registrationsEl.textContent = "0";
    if (pendingEl) pendingEl.textContent = "0";
    if (deadlineEl) deadlineEl.textContent = "—";
    renderDashboardDetailStats(null);
    return;
  }

  const stats = getDashboardTripStats(trip);
  if (registrationsEl) registrationsEl.textContent = String(stats.registeredCount);
  if (pendingEl) pendingEl.textContent = String(stats.pendingCount);
  if (deadlineEl) deadlineEl.textContent = stats.deadlineText;
  renderDashboardDetailStats(trip);
  loadDashboardTripReminders(String(trip.tripId || trip.id || ""));
}

function formatDashboardTripDateWithWeekday(value) {
  const base = formatDashboardTripDate(value);
  const match = String(value || "").trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!match) return base;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
  return `${base}（${weekdays[date.getUTCDay()]}）`;
}

function renderDashboardTripList() {
  const root = document.getElementById("dashboardTripList");
  if (!root) return;
  if (!Array.isArray(tripsData) || tripsData.length === 0) {
    root.innerHTML = '<div class="dashboard-trip-empty">目前尚無出團行程</div>';
    renderSelectedDashboardTripStats("");
    return;
  }
  const getDate = trip => String(trip.date || trip.departureDate || trip.tripDate || "").trim();
  const getName = trip => trip.name || trip.title || trip.tripName || "未命名行程";
  const todayText = getTaipeiTodayDateString();
  const [yy, mm, dd] = todayText.split("-").map(Number);
  const todayUTC = Date.UTC(yy, mm - 1, dd);
  const activeTrips = tripsData
    .filter(trip => !["已取消", "已下架", "取消"].includes(String(trip.status || "").trim()))
    .map((trip, index) => {
      const rawDate = getDate(trip);
      const parsed = rawDate ? new Date(`${rawDate.slice(0, 10)}T00:00:00`) : null;
      const stamp = parsed && !Number.isNaN(parsed.getTime()) ? parsed.getTime() : Number.MAX_SAFE_INTEGER;
      return { trip, index, rawDate, stamp };
    })
    .sort((a, b) => a.stamp - b.stamp || a.index - b.index);
  if (!activeTrips.length) {
    root.innerHTML = '<div class="dashboard-trip-empty">目前沒有可顯示的出團行程</div>';
    renderSelectedDashboardTripStats("");
    return;
  }

  let currentSelected = root.querySelector(".dashboard-trip-item.is-selected")?.dataset.tripId || "";
  if (!activeTrips.some(({trip}) => String(trip.tripId || trip.id || "") === currentSelected)) {
    currentSelected = String(activeTrips[0].trip.tripId || activeTrips[0].trip.id || "");
  }

  root.innerHTML = activeTrips.map(({ trip, rawDate }) => {
    const tripId = String(trip.tripId || trip.id || "");
    const tripName = getName(trip);
    const dateText = formatDashboardTripDateWithWeekday(rawDate);
    const selected = currentSelected === tripId ? " is-selected" : "";
    return `<button type="button" class="dashboard-trip-item${selected}" data-trip-id="${escapeHTML(tripId)}" aria-pressed="${selected ? "true" : "false"}" title="${escapeHTML(tripName)}">
      <span class="dashboard-trip-item-date"><img class="dashboard-trip-calendar" src="trip-row-calendar.png" alt="" aria-hidden="true" draggable="false"><span>${escapeHTML(dateText)}</span></span>
      <span class="dashboard-trip-item-name">${escapeHTML(tripName)}</span>
      <span class="dashboard-trip-item-arrow" aria-hidden="true"><img src="trip-chevron.png" alt="" draggable="false"></span>
    </button>`;
  }).join("");

  renderSelectedDashboardTripStats(currentSelected);
}

// 點選左側行程後，上方卡片同步切換成該行程的報名、待付款及截止日資料。
document.addEventListener("click", event => {
  const item = event.target.closest("#dashboardTripList .dashboard-trip-item");
  if (!item) return;
  document.querySelectorAll("#dashboardTripList .dashboard-trip-item").forEach(card => {
    const active = card === item;
    card.classList.toggle("is-selected", active);
    card.setAttribute("aria-pressed", active ? "true" : "false");
  });
  renderSelectedDashboardTripStats(item.dataset.tripId);
});

function updateDashboard() {
  renderDashboardTripList();
  renderDashboardRecentTrips();

  const totalTripsEl = document.getElementById("totalTrips");
  if (totalTripsEl) totalTripsEl.textContent = String(tripsData.length);
}


// =====================================================
// 彈性行程服務設定：天數、住宿、房型、餐食
// =====================================================

function getTripMealDayRows_(days, savedMeals = []) {
  const count = Math.max(1, Math.min(30, Number(days || 1)));
  const rawDate = String(document.getElementById("tripDate")?.value || "");
  const start = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    ? new Date(Date.UTC(Number(rawDate.slice(0,4)), Number(rawDate.slice(5,7))-1, Number(rawDate.slice(8,10))))
    : null;
  const saved = Array.isArray(savedMeals) ? savedMeals : [];
  const schedules = saved.filter(x => x && x.kind === "schedule");
  const defaults = saved.find(x => x && x.kind === "defaults") || {};
  const legacy = saved.filter(x => x && x.provided).map(x => {
    const raw = String(x.key || x.label || x.name || "");
    return raw.match(/早餐|午餐|晚餐/)?.[0] || "";
  });
  const fallback = Array.isArray(defaults.provided) ? defaults.provided : legacy;
  return Array.from({length:count}, (_,i) => {
    const d = start ? new Date(start.getTime() + i*86400000) : null;
    const iso = d ? `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}` : `day${i+1}`;
    const savedDay = schedules.find(x => String(x.date || "") === iso || Number(x.day) === i+1);
    const provided = savedDay
      ? (Array.isArray(savedDay.provided) ? savedDay.provided : [])
      : fallback;
    return {day:i+1,date:iso,label:d ? `第${i+1}天（${iso}）` : `第${i+1}天`,provided};
  });
}
function renderTripMealsConfig(days, savedMeals = null) {
  const container = document.getElementById("tripMealsConfig");
  if (!container) return;
  const previous = savedMeals === null ? collectTripMealsConfig() : savedMeals;
  const rows = getTripMealDayRows_(days, previous);
  const offered = ["早餐", "午餐", "晚餐"];
  container.innerHTML = `
    <div class="meal-global-default">
      <strong>每日供餐設定</strong>
      <div class="meal-day-schedule">
        ${rows.map(row => `
          <div class="meal-day-row" data-meal-day="${row.day}" data-meal-date="${row.date}">
            <strong>${row.label}</strong>
            <div class="meal-global-offered">
              ${offered.map(m => `<label><input type="checkbox" class="meal-day-provided" value="${m}" ${row.provided.includes(m) ? "checked" : ""}>${m}</label>`).join("")}
            </div>
          </div>`).join("")}
      </div>
      <p class="admin-help">此處設定每天實際提供的餐次；旅客報名時只會在飲食例外清單看到有供餐的日期與餐次。</p>
    </div>`;
}
function collectTripMealsConfig() {
  const rows = Array.from(document.querySelectorAll("#tripMealsConfig .meal-day-row"));
  if (rows.length) return rows.map(row => ({
    kind:"schedule",
    day:Number(row.dataset.mealDay || 0),
    date:String(row.dataset.mealDate || ""),
    provided:Array.from(row.querySelectorAll(".meal-day-provided:checked")).map(x=>x.value)
  }));
  const provided = Array.from(document.querySelectorAll(".meal-default-provided:checked")).map(x => x.value);
  return [{kind:"defaults", provided}];
}

function updateLodgingSettings() {
  const isLodging = document.getElementById("tripLodging")?.value === "true";
  const group = document.getElementById("roomTypesGroup");
  if (group) group.style.display = isLodging ? "block" : "none";
  if (!isLodging) document.querySelectorAll(".room-type").forEach(cb => cb.checked = false);
}

document.getElementById("tripDays")?.addEventListener("input", event => {
  const current = collectTripMealsConfig();
  renderTripMealsConfig(event.target.value, current);
});
document.getElementById("tripDate")?.addEventListener("change", () => {
  const current = collectTripMealsConfig();
  renderTripMealsConfig(document.getElementById("tripDays")?.value || 1, current);
});
document.getElementById("tripLodging")?.addEventListener("change", updateLodgingSettings);
renderTripMealsConfig(1);
updateLodgingSettings();

// 每團工作人員專用座位設定（不影響其他行程）
const ADMIN_SEAT_IDS = ["1-1","1-2","1-3","1-4","2-1","2-2","2-3","2-4","3-1","3-2","3-3","3-4","4-1","4-2","4-3","4-4","5-1","5-2","5-3","5-4","6-1","6-2","7-1","7-2","8-1","8-2","9-1","9-2","9-3","9-4","10-1","10-2","10-3","10-4","11-1","11-2","11-3","11-4","12-1","12-2","12-3","12-4","12-5"];
let tripEditorSeatStatusTimer = null;
let tripEditorSeatStatusTripId = "";
let tripEditorSeatStatusMap = new Map();
// 新增行程尚未取得正式 ID 時，先將預設座位狀態保存在表單記憶體；儲存行程時再由後端套用。
let tripEditorDraftSeatPresets = new Map();
let tripEditorSeatStatusLoading = false;
let tripSeatMutationInFlight = false;
let adminSeatEditSourceId = "";
let adminSelectedSeatIds = new Set();

function renderStaffSeatOptions(selected = [], occupancy = tripEditorSeatStatusMap) {
  const root = document.getElementById("tripStaffSeats");
  if (!root) return;
  const configured = new Set((selected || []).map(String));
  const statusMap = occupancy instanceof Map ? occupancy : new Map();
  const currentTrip = tripsData.find(t=>String(t.id||t.tripId)===String(document.getElementById("tripId")?.value||tripEditorSeatStatusTripId));
  const fleet = Array.isArray(currentTrip?.vehicleConfigs) ? currentTrip.vehicleConfigs : [];
  if (fleet.length) {
    root.classList.add("admin-seat-map","admin-fleet-seat-map");
    const allIds = fleet.flatMap((v,i)=>Array.from({length:Math.max(1,Number(v.seats)||45)},(_,n)=>`V${i+1}-${n+1}`));
    root.innerHTML = fleet.map((v,i)=>`<section class="admin-fleet-block"><h4>${escapeHTML(v.name||`第${i+1}車`)}・${Number(v.seats)||45} 位</h4><div class="admin-fleet-grid">${Array.from({length:Math.max(1,Number(v.seats)||45)},(_,n)=>{const id=`V${i+1}-${n+1}`;const status=statusMap.get(id);const isPassenger=!!status&&status.status!=="staff";const isStaff=status?.status==="staff"||configured.has(id);const checked=adminSelectedSeatIds.has(id);const label=isPassenger?(status.status==="confirmed"?"客人已付款":"客人保留中"):(isStaff?"工作人員位":"");const cls=["admin-seat-option",isPassenger?(status.status==="confirmed"?"seat-occupied-confirmed":"seat-occupied-pending"):"",isStaff?"seat-staff-selected":"",checked?"admin-seat-checked":""].filter(Boolean).join(" ");return `<div class="${cls}" data-seat-id="${id}"><label class="admin-seat-name"><input type="checkbox" class="staff-seat-option admin-seat-select" value="${id}" ${checked?"checked":""}><b>${id}</b></label>${label?`<small class="admin-seat-occupancy">${label}</small>`:""}</div>`}).join("")}</div></section>`).join("");
    return;
  }
  root.classList.remove("admin-fleet-seat-map");
  root.classList.add("admin-seat-map");
  const positions = {};
  for (let row = 1; row <= 7; row++) { positions[`${row}-1`] = [1,row]; positions[`${row}-2`] = [2,row]; }
  for (let row = 1; row <= 5; row++) { positions[`${row}-3`] = [4,row+2]; positions[`${row}-4`] = [5,row+2]; }
  for (let row = 8; row <= 12; row++) { positions[`${row}-1`] = [1,row+1]; positions[`${row}-2`] = [2,row+1]; }
  for (let row = 9; row <= 11; row++) { positions[`${row}-3`] = [4,row+1]; positions[`${row}-4`] = [5,row+1]; }
  positions["12-3"]=[4,13]; positions["12-4"]=[5,13]; positions["12-5"]=[3,13];
  const doors=`<div class="admin-seat-door front">前門</div><div class="admin-seat-door safety">安全門</div><div class="admin-seat-door middle">中門</div><div class="admin-seat-aisle">走道</div>`;
  const seats=ADMIN_SEAT_IDS.map(id=>{
    const [column,row]=positions[id]||[1,1]; const status=statusMap.get(String(id));
    const isPassenger=!!status && status.status!=="staff";
    const isStaff=(status?.status==="staff")||configured.has(id);
    const isSelected=adminSelectedSeatIds.has(id);
    const orderId=String(status?.orderId||"");
    const isManualReservation=orderId.startsWith("ADMIN:") || status?.manual===true;
    const isGuestSelection=isPassenger && !isManualReservation;
    const statusLabel=isPassenger?(isGuestSelection?(status.status==="confirmed"?"客人已選・已付款":(orderId.startsWith("TEMP:")?"客人暫選":"客人已選・保留中")):(status.status==="confirmed"?"管理員已鎖定":"管理員保留中")): (isStaff?"工作人員位":"");
    const classes=["admin-seat-option",isPassenger?(status.status==="confirmed"?"seat-occupied-confirmed":"seat-occupied-pending"):"",isStaff?"seat-staff-selected":"",isSelected?"admin-seat-checked":"",adminSeatEditSourceId===id?"seat-admin-edit-source":""].filter(Boolean).join(" ");
    return `<div class="${classes}" data-seat-id="${id}" data-passenger-seat="${isPassenger}" style="grid-column:${column};grid-row:${row}" title="${escapeHTML(statusLabel?`${id}｜${statusLabel}`:id)}"><label class="admin-seat-name"><input type="checkbox" class="staff-seat-option admin-seat-select" value="${id}" ${isSelected?"checked":""}><b>${id}</b></label>${statusLabel?`<small class="admin-seat-occupancy">${statusLabel}</small>`:""}</div>`;
  }).join("");
  root.innerHTML=doors+seats;
}

async function refreshTripEditorSeatOccupancy(tripId) {
  if (!tripId || !adminToken || tripEditorSeatStatusLoading || tripSeatMutationInFlight) return;
  tripEditorSeatStatusLoading = true;
  try {
    const result = await apiPost({action:"adminGetTripSeatStatus", token:adminToken, tripId:String(tripId)});
    if (String(tripEditorSeatStatusTripId) !== String(tripId)) return;
    const map = new Map((Array.isArray(result) ? result : []).map(item => [String(item.seatId), item]));
    tripEditorSeatStatusMap = map;
    const configured = getStaffSeatIds();
    renderStaffSeatOptions(configured, map);
  } catch (error) {
    console.warn("讀取行程座位即時狀況失敗", error);
  } finally { tripEditorSeatStatusLoading = false; }
}

function startTripEditorSeatSync(tripId) {
  if (tripEditorSeatStatusTimer) clearInterval(tripEditorSeatStatusTimer);
  // 以正在編輯的行程表單 ID 為唯一來源；同步保存到狀態區使用的變數。
  const canonicalTripId = String(tripId || document.getElementById("tripId")?.value || "").trim();
  const tripIdInput = document.getElementById("tripId");
  if (tripIdInput && canonicalTripId) tripIdInput.value = canonicalTripId;
  tripEditorSeatStatusTripId = canonicalTripId;
  tripEditorSeatStatusMap = new Map();
  if (!tripEditorSeatStatusTripId) return;
  refreshTripEditorSeatOccupancy(tripEditorSeatStatusTripId);
  tripEditorSeatStatusTimer = setInterval(() => {
    if (document.getElementById("tripFormCard")?.style.display === "none") return;
    refreshTripEditorSeatOccupancy(tripEditorSeatStatusTripId);
  }, 800);
}
function getStaffSeatIds() {
  return Array.from(tripEditorSeatStatusMap.entries())
    .filter(([, item]) => item && item.status === "staff")
    .map(([seatId]) => String(seatId));
}
function renderTripSeatActionBar(seatId="") {
  const bar=document.getElementById("tripSeatActionBar"); if(!bar)return;
  const ids=seatId?[String(seatId)]:Array.from(adminSelectedSeatIds);
  if(!ids.length){bar.hidden=true;bar.innerHTML="";return;}
  bar.hidden=false; bar.dataset.seatIds=JSON.stringify(ids);
  bar.innerHTML=`<strong>已勾選 ${ids.length} 個座位：${ids.map(escapeHTML).join("、")}</strong><span>選擇要套用的座位狀態：</span><button type="button" class="primary" data-seat-action="confirmed">已鎖定（繳費完成）</button><button type="button" data-seat-action="pending">保留中（24 小時）</button><button type="button" data-seat-action="staff">工作人員位</button><button type="button" class="danger" data-seat-action="clear">取消／釋出</button><button type="button" data-seat-action="move" ${ids.length!==1?"disabled":""}>更動位置</button><button type="button" data-seat-action="close">取消勾選</button>`;
}

renderStaffSeatOptions();

// 座位管理：先勾選座位，再選擇已鎖定、工作人員位、保留中或取消。
document.getElementById("tripStaffSeats")?.addEventListener("click", event => {
  const card=event.target.closest(".admin-seat-option[data-seat-id]"); if(!card)return;
  const seatId=String(card.dataset.seatId||"");
  if(event.target.closest("input.admin-seat-select")){
    // 移位模式：勾選新空位即完成移位。
    if(adminSeatEditSourceId && seatId !== adminSeatEditSourceId && event.target.checked){
      const fromSeatId=adminSeatEditSourceId;
      if(tripEditorSeatStatusMap.has(seatId)){event.target.checked=false;alert("新位置必須是空位，請重新選擇。");return;}
      const previous=new Map(tripEditorSeatStatusMap);
      const source=previous.get(fromSeatId);
      const tripId=String(document.getElementById("tripId")?.value||tripEditorSeatStatusTripId||"");
      if(!source || !tripId){event.target.checked=false;alert("讀取原座位資料中，請稍後再試。");return;}
      tripSeatMutationInFlight=true;
      tripEditorSeatStatusMap.delete(fromSeatId);
      tripEditorSeatStatusMap.set(seatId,{...source,seatId});
      adminSeatEditSourceId="";adminSelectedSeatIds.clear();
      renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap);renderTripSeatActionBar("");
      (async()=>{
        try{
          await apiPost({action:"adminMoveTripSeat",token:adminToken,tripId,fromSeatId,toSeatId:seatId});
          tripSeatMutationInFlight=false;
          // 移位成功後同步重讀座位、報名及繳費資料，三個畫面共用同一筆最新座位。
          try{
            await Promise.all([refreshTripEditorSeatOccupancy(tripId),loadRegistrations(),loadPayments()]);
          }catch(refreshError){
            console.warn("座位已更動，但部分管理列表刷新失敗",refreshError);
            alert("座位已成功更動；部分列表未能即時刷新，請按該頁的即時更新按鈕。");
          }
        }catch(error){
          tripEditorSeatStatusMap=previous;
          renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap);
          alert("更動座位失敗："+(error?.message||"請稍後再試"));
        }finally{tripSeatMutationInFlight=false;}
      })();
      return;
    }
    if(event.target.checked) adminSelectedSeatIds.add(seatId); else adminSelectedSeatIds.delete(seatId);
    renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap); renderTripSeatActionBar();
    return;
  }
  // 點座位本體也可快速勾選，避免小螢幕難以點中核取方框。
  const checkbox=card.querySelector("input.admin-seat-select");
  if(checkbox){checkbox.checked=!checkbox.checked;if(checkbox.checked)adminSelectedSeatIds.add(seatId);else adminSelectedSeatIds.delete(seatId);renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap);renderTripSeatActionBar();}
});
document.getElementById("tripSeatActionBar")?.addEventListener("click",async event=>{
  const button=event.target.closest("button[data-seat-action]");if(!button)return;
  const action=button.dataset.seatAction;
  // 表單隱藏欄位偶爾會在重繪後變空；以編輯行程時保存的 ID 補位，並同步回欄位。
  const tripId=String(tripEditorSeatStatusTripId||document.getElementById("tripId")?.value||"").trim();
  const tripIdInput=document.getElementById("tripId");
  if(tripIdInput && tripId) tripIdInput.value=tripId;
  if(action==="close"){adminSelectedSeatIds.clear();adminSeatEditSourceId="";renderTripSeatActionBar("");renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap);return;}
  let ids=[];
  try { ids=JSON.parse(event.currentTarget.dataset.seatIds||"[]"); } catch (_) { ids=[]; }
  if(!ids.length)return;
  if(!tripId){
    // 新增中的行程尚無正式 ID：允許先設定預設座位，避免要求先上架才能安排工作人員／預先鎖位。
    if(action==="move") { alert("新行程尚未儲存，請先儲存行程後再使用更動位置。"); return; }
    ids.forEach(seatId=>{
      if(action==="clear") { tripEditorDraftSeatPresets.delete(String(seatId)); tripEditorSeatStatusMap.delete(String(seatId)); }
      else {
        const status=action==="staff"?"staff":(action==="confirmed"?"confirmed":"held");
        const item={seatId:String(seatId),status,manual:true,orderId:"ADMIN:"+action};
        tripEditorDraftSeatPresets.set(String(seatId),item);
        tripEditorSeatStatusMap.set(String(seatId),item);
      }
    });
    adminSelectedSeatIds.clear();
    renderTripSeatActionBar("");
    renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap);
    return;
  }
  if(action==="move"){
    if(ids.length!==1)return; adminSeatEditSourceId=String(ids[0]); adminSelectedSeatIds.clear();
    renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap);
    const bar=document.getElementById("tripSeatActionBar");if(bar){bar.hidden=false;bar.dataset.seatIds="[]";bar.innerHTML=`<strong>正在移動座位 ${escapeHTML(adminSeatEditSourceId)}</strong><span>請直接勾選一個空位，系統會立即完成移位。</span><button type="button" data-seat-action="close">取消移位</button>`;}return;
  }
  const previous=new Map(tripEditorSeatStatusMap); button.disabled=true;
  try{
    await apiPost({action:"adminBatchSeatAction",token:adminToken,tripId,seatIds:ids,seatAction:action});
    ids.forEach(seatId=>{
      if(action==="clear") tripEditorSeatStatusMap.delete(seatId);
      else if(action==="staff") tripEditorSeatStatusMap.set(seatId,{seatId,status:"staff"});
      else tripEditorSeatStatusMap.set(seatId,{seatId,status:action==="confirmed"?"confirmed":"pending",manual:true});
    });
    adminSelectedSeatIds.clear();adminSeatEditSourceId="";renderTripSeatActionBar("");renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap);
    await refreshTripEditorSeatOccupancy(tripId);
  }catch(error){tripEditorSeatStatusMap=previous;renderStaffSeatOptions(getStaffSeatIds(),tripEditorSeatStatusMap);alert("座位狀態更新失敗："+(error?.message||"請稍後再試"));}
  finally{button.disabled=false;}
});
// =====================================================
// 新增行程
// =====================================================

const tripForm = document.getElementById("tripForm");
const tripFormCard = document.getElementById("tripFormCard");

// 行程編輯視窗移到 body 最外層，避開後台 section 的 overflow:hidden / transform 裁切。
// 原位置保留註記；關閉時精確放回，不改變行程列表的版面與捲動位置。
let tripFormPortal = null;
let tripFormAnchor = null;
let tripFormScrollSnapshot = null;

function openTripFormEditor() {
  if (!tripFormPortal) {
    const parent = tripFormCard.parentNode;
    tripFormAnchor = document.createComment("xili-trip-form-original-position");
    parent.insertBefore(tripFormAnchor, tripFormCard);

    const adminMain = document.querySelector(".admin-main");
    const tripsSection = document.getElementById("trips");
    tripFormScrollSnapshot = {
      windowY: window.scrollY || 0,
      mainY: adminMain?.scrollTop || 0,
      sectionY: tripsSection?.scrollTop || 0
    };

    tripFormPortal = document.createElement("div");
    tripFormPortal.id = "tripFormPortal";
    tripFormPortal.className = "trip-form-editor-overlay";
    tripFormPortal.setAttribute("role", "presentation");
    document.body.appendChild(tripFormPortal);
    tripFormPortal.appendChild(tripFormCard);
  }

  document.body.classList.add("trip-form-editor-active");
  tripFormCard.classList.add("is-trip-form-open");
  tripFormCard.setAttribute("role", "dialog");
  tripFormCard.setAttribute("aria-modal", "true");
  tripFormCard.setAttribute("aria-labelledby", "tripFormTitle");
  tripFormCard.style.display = "flex";
  requestAnimationFrame(() => {
    if (tripForm) tripForm.scrollTop = 0;
  });
}

function closeTripFormEditor() {
  document.body.classList.remove("trip-form-editor-active");
  tripFormCard.classList.remove("is-trip-form-open");
  tripFormCard.removeAttribute("role");
  tripFormCard.removeAttribute("aria-modal");
  tripFormCard.removeAttribute("aria-labelledby");

  if (tripFormPortal) {
    if (tripFormAnchor?.parentNode) {
      tripFormAnchor.parentNode.insertBefore(tripFormCard, tripFormAnchor);
      tripFormAnchor.remove();
    }
    tripFormPortal.remove();
    tripFormPortal = null;
    tripFormAnchor = null;
  }
  tripFormCard.style.display = "none";

  // 關閉後將列表所在的捲動位置還原，避免畫面突然往上跳。
  const snapshot = tripFormScrollSnapshot;
  tripFormScrollSnapshot = null;
  if (snapshot) requestAnimationFrame(() => {
    const adminMain = document.querySelector(".admin-main");
    const tripsSection = document.getElementById("trips");
    if (adminMain) adminMain.scrollTop = snapshot.mainY;
    if (tripsSection) tripsSection.scrollTop = snapshot.sectionY;
    if (snapshot.windowY) window.scrollTo(0, snapshot.windowY);
  });
}

// 新增行程：先打開表單，再執行座位／餐食重繪，避免其中任何一項失敗時整個按鈕像沒反應。
function xiliOpenNewTripForm() {
  if (!tripForm || !tripFormCard) throw new Error("找不到行程表單，請重新整理後台頁面。");

  tripForm.reset();
  if (tripEditorSeatStatusTimer) clearInterval(tripEditorSeatStatusTimer);
  tripEditorSeatStatusTimer = null;
  tripEditorSeatStatusTripId = "";
  tripEditorSeatStatusMap = new Map();
  tripEditorDraftSeatPresets = new Map();
  adminSeatEditSourceId = "";
  adminSelectedSeatIds.clear();

  const setValue = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.value = value;
  };
  setValue("tripDays", "1");
  setValue("tripId", "");
  setValue("tripPosterFile", "");
  setValue("tripPosterUrl", "");
  const preview = document.getElementById("tripPosterPreview");
  if (preview) preview.hidden = true;
  const title = document.getElementById("tripFormTitle");
  if (title) title.textContent = "新增行程";

  // 不讓次要初始化動作擋住主要表單視窗。
  openTripFormEditor();

  try { renderStaffSeatOptions([], new Map()); }
  catch (error) { console.warn("新增行程：座位區初始化失敗，表單仍可繼續使用。", error); }
  try { renderTripMealsConfig(1); }
  catch (error) { console.warn("新增行程：餐食設定初始化失敗。", error); }
  try { updateLodgingSettings(); }
  catch (error) { console.warn("新增行程：住宿設定初始化失敗。", error); }

  requestAnimationFrame(() => {
    const first = document.getElementById("tripTitle");
    if (first) first.focus({preventScroll:true});
    if (tripForm) tripForm.scrollTop = 0;
  });
}
window.xiliOpenNewTripForm = xiliOpenNewTripForm;

// v47: explicitly bind the visible button to the existing form opener.
// The previous build exposed the function but had no click listener, so the button appeared inert.
document.getElementById("addTripBtn")?.addEventListener("click", () => {
  try { window.xiliOpenNewTripForm(); }
  catch (error) {
    console.error("開啟新增行程表單失敗：", error);
    alert("無法開啟新增行程表單：" + (error?.message || "請重新整理後台再試。"));
  }
});

// Legacy status values are normalized into the three statuses now offered by the editor.
function normalizeTripStatusForAdmin(value) {
  const status = String(value || "").trim();
  if (["已成團尚可報名", "已成團", "即將成團"].includes(status)) return "已成團尚可報名";
  if (["已額滿", "額滿", "已截止", "已取消", "取消"].includes(status)) return "已額滿";
  return "報名中";
}

// v13 binding note: the explicit binding above is kept here so cached page bootstraps cannot leave the button inactive.


// =====================================================
// 取消行程編輯
// =====================================================

function cancelTripEditing() {
  tripForm.reset();
  document.getElementById("tripId").value = "";
  closeTripFormEditor();
}

document.getElementById("cancelTripBtn")
  .addEventListener("click", cancelTripEditing);

document.getElementById("cancelTripTopBtn")
  ?.addEventListener("click", cancelTripEditing);

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && tripFormCard.classList.contains("is-trip-form-open")) {
    const saving = tripForm.querySelector('button[type="submit"]')?.disabled;
    if (!saving) cancelTripEditing();
  }
});


// =====================================================
// 儲存行程
// =====================================================

const tripPosterFile = document.getElementById("tripPosterFile");
tripPosterFile?.addEventListener("change", () => {
  const file = tripPosterFile.files?.[0];
  const preview = document.getElementById("tripPosterPreview");
  if (!file || !preview) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8 * 1024 * 1024) {
    alert("請選擇 JPG、PNG 或 WebP，且檔案不可超過 8MB。"); tripPosterFile.value = ""; return;
  }
  const url = URL.createObjectURL(file);
  preview.hidden = false; preview.innerHTML = `<img src="${url}" alt="行程海報預覽"><span>${escapeHTML(file.name)}</span>`;
});
async function uploadTripPosterIfSelected() {
  const file = tripPosterFile?.files?.[0];
  if (!file) return document.getElementById("tripPosterUrl")?.value || "";
  const dataUrl = await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(file);});
  const result = await apiPost({action:"adminUploadTripPoster",token:adminToken,fileName:file.name,mimeType:file.type,data:dataUrl.split(",")[1]});
  document.getElementById("tripPosterUrl").value = result.url;
  return result.url;
}

tripForm.addEventListener("submit", async event => {

  event.preventDefault();

  const tripId =
    document.getElementById("tripId").value;

  let posterUrl = "";
  try { posterUrl = await uploadTripPosterIfSelected(); } catch (error) { alert("海報上傳失敗：" + error.message); return; }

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

    // 成團確定日是獨立欄位；deadline 僅作舊版 trips.json 相容別名。
    formationConfirmDate:
      document.getElementById("tripDeadline").value,

    confirmationDate:
      document.getElementById("tripDeadline").value,

    formationDate:
      document.getElementById("tripDeadline").value,

    deadline:
      document.getElementById("tripDeadline").value,

    status:
      normalizeTripStatusForAdmin(document.getElementById("tripStatus").value),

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

    // 每團獨立設定；欄位留白代表清空本團上車地點，不沿用舊資料或其他團資料。
    boardingPoints:
      (document.getElementById("tripBoardingPoints")?.value || "").split("\n").map(item => item.trim()).filter(Boolean),

    notes:
      document.getElementById("tripNotes")
        .value
        .split("\n")
        .map(item => item.trim())
        .filter(Boolean),

    image: posterUrl || document.getElementById("tripPosterUrl")?.value || (tripsData.find(item => String(item.tripId || item.id || "") === String(tripId))?.image || tripsData.find(item => String(item.tripId || item.id || "") === String(tripId))?.posterUrl || ""),
    posterUrl: posterUrl || document.getElementById("tripPosterUrl")?.value || (tripsData.find(item => String(item.tripId || item.id || "") === String(tripId))?.image || tripsData.find(item => String(item.tripId || item.id || "") === String(tripId))?.posterUrl || ""),
    staffSeatIds: getStaffSeatIds(),
    seatStatusPresets: Array.from(tripEditorDraftSeatPresets.values()).map(item => ({seatId:String(item.seatId),status:String(item.status)})),
    vehicleConfigs: (document.getElementById("tripVehicleSeats")?.value || "").split(",").map((v,i)=>{const parts=v.trim().split(":");return {name:`第${i+1}車`,seats:Number(parts[0]),price:Math.max(0,Number(parts[1])||0)}}).filter(v=>Number.isFinite(v.seats)&&v.seats>0)

  };


  // 先把新內容立即套用到後台本機資料，避免等待 Apps Script／GitHub 發布才更新列表。
  const previousTrips = tripsData.slice();
  let existingIndex = tripId
    ? tripsData.findIndex(item => String(item.tripId || item.id || "") === String(tripId))
    : -1;
  if (existingIndex < 0 && !tripId) {
    existingIndex = tripsData.findIndex(item =>
      String(item.name || item.title || "").trim() === String(trip.name || "").trim()
    );
  }
  const previousTripId = existingIndex >= 0
    ? String(tripsData[existingIndex].tripId || tripsData[existingIndex].id || "")
    : "";
  const localTripId = tripId || previousTripId || `local-${Date.now()}`;
  const optimisticTrip = { ...trip, tripId: localTripId, id: trip.id || localTripId };
  if (existingIndex >= 0) tripsData[existingIndex] = optimisticTrip;
  else tripsData.unshift(optimisticTrip);

  optimisticSavedTrips.push({
    trip: optimisticTrip,
    expiresAt: Date.now() + 900000
  });

  renderTrips();
  updateDashboard();
  populateTripFilters();
  closeTripFormEditor();

  const submitButton = tripForm.querySelector('button[type="submit"]');
  const originalButtonText = submitButton ? submitButton.textContent : "";
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "同步發布中…";
  }

  // 使用頁面內提示，不跳出成功 alert；使用者可繼續操作其他頁面。
  let saveNotice = document.getElementById("tripSaveInstantNotice");
  if (!saveNotice) {
    saveNotice = document.createElement("div");
    saveNotice.id = "tripSaveInstantNotice";
    saveNotice.setAttribute("role", "status");
    saveNotice.style.cssText = "position:fixed;right:22px;bottom:22px;z-index:99999;padding:12px 18px;border:1px solid #dca2b6;border-radius:16px;background:#fff8fb;color:#8b4265;box-shadow:0 5px 20px #8b426522;font-weight:600;max-width:min(420px,90vw)";
    document.body.appendChild(saveNotice);
  }
  saveNotice.textContent = "行程已立即更新列表，正在同步發布到網站…";

  try {
    const savedResult = await apiPost({
      action: "saveTrip",
      token: adminToken,
      trip: trip
    });

    const returnedTrip = savedResult && typeof savedResult === "object"
      ? (savedResult.trip && typeof savedResult.trip === "object" ? savedResult.trip : savedResult)
      : {};
    const returnedId = String(returnedTrip.tripId || returnedTrip.id || tripId || localTripId);
    const committedTrip = {
      ...optimisticTrip,
      ...returnedTrip,
      ...trip,
      ...returnedTrip,
      tripId: returnedId,
      id: returnedTrip.id || returnedId,
      formationConfirmDate: returnedTrip.formationConfirmDate
        || returnedTrip.confirmationDate
        || trip.formationConfirmDate,
      confirmationDate: returnedTrip.confirmationDate
        || returnedTrip.formationConfirmDate
        || trip.formationConfirmDate
    };

    const committedIndex = tripsData.findIndex(item =>
      String(item.tripId || item.id || "") === String(localTripId)
      || String(item.tripId || item.id || "") === String(returnedId)
    );
    if (committedIndex >= 0) tripsData[committedIndex] = committedTrip;
    else tripsData.unshift(committedTrip);

    optimisticSavedTrips = optimisticSavedTrips.filter(item =>
      String(item.trip.tripId || item.trip.id || "") !== String(localTripId)
    );
    optimisticSavedTrips.push({
      trip: committedTrip,
      expiresAt: Date.now() + 900000
    });
    renderTrips();
    updateDashboard();
    populateTripFilters();

    // API 成功代表後端已完成儲存／發布；再背景拉取公開 JSON，確認前台資料一致。
    Promise.all([loadTrips(), loadRegistrations()])
      .then(() => {
        renderTrips();
        renderRegistrations();
        updateDashboard();
        populateTripFilters();
        saveNotice.textContent = "行程已同步發布；行程管理與報名列表已更新。";
      })
      .catch(error => {
        console.warn("行程已由後端儲存，公開 JSON 背景確認稍後重試：", error);
        saveNotice.textContent = "行程已儲存，網站資料正在背景同步。";
      });

    // 提醒訊息保留一會兒，不用成功彈窗阻斷操作。
    setTimeout(() => {
      if (saveNotice && saveNotice.isConnected) saveNotice.remove();
    }, 4500);
  } catch (error) {
    console.error(error);
    tripsData = previousTrips;
    renderTrips();
    updateDashboard();
    populateTripFilters();
    openTripFormEditor();
    saveNotice.textContent = "同步失敗，已還原列表；表單內容仍保留，請再儲存一次。";
    alert("儲存／發布行程失敗：\n\n" + (error?.message || "未知錯誤"));
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = originalButtonText || "儲存行程";
    }
  }

});


// =====================================================
// 顯示行程列表
// =====================================================

// 快速更新專用：只更新每個行程的報名人數，不必重新下載整份旅客個資。
let tripRegistrationCountOverrides = null;
let lastTripCountRefreshAt = 0;
let tripCountRefreshPromise = null;

function refreshTripRegistrationCountsInBackground(force = false) {
  if (!adminToken || !Array.isArray(tripsData) || !tripsData.length) return;
  const now = Date.now();
  if (tripCountRefreshPromise) return tripCountRefreshPromise;
  if (!force && now - lastTripCountRefreshAt < 12000) return;
  lastTripCountRefreshAt = now;
  const descriptors = tripsData.map(trip => ({
    id:String(trip.tripId || trip.id || ""),
    name:String(trip.name || trip.title || ""),
    date:String(trip.date || ""),
    sheetName:String(trip.sheetName || "")
  }));
  tripCountRefreshPromise = apiPost({action:"adminGetTripRegistrationCounts", token:adminToken, trips:descriptors})
    .then(counts => {
      tripRegistrationCountOverrides = counts || {};
      renderTrips();
    })
    .catch(error => console.warn("背景更新行程報名人數失敗：", error))
    .finally(() => { tripCountRefreshPromise = null; });
  return tripCountRefreshPromise;
}

function getTripDuplicateKey(trip) {
  const clean = value => String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  return [
    clean(trip?.name || trip?.title),
    clean(trip?.date),
    clean(trip?.departure || "台南"),
    clean(trip?.type),
    clean(trip?.sheetName)
  ].join("|");
}

function getTripDuplicateGroup(trip) {
  const key = getTripDuplicateKey(trip);
  return (Array.isArray(tripsData) ? tripsData : []).filter(item => getTripDuplicateKey(item) === key);
}

function getTripRegisteredCount(trip) {
  const group = getTripDuplicateGroup(trip);
  const ids = new Set(group.map(item => String(item.tripId || item.id || "")).filter(Boolean));
  const name = String(trip.name || trip.title || "未命名行程").trim();

  if (tripRegistrationCountOverrides) {
    const overrideKeys = [...ids].filter(id => Object.prototype.hasOwnProperty.call(tripRegistrationCountOverrides, id));
    if (overrideKeys.length) return overrideKeys.reduce((sum, id) => sum + (Number(tripRegistrationCountOverrides[id]) || 0), 0);
    if (Object.prototype.hasOwnProperty.call(tripRegistrationCountOverrides, name)) {
      return Number(tripRegistrationCountOverrides[name]) || 0;
    }
  }

  const registrations = Array.isArray(registrationData) ? registrationData : [];
  return registrations.filter(item =>
    (item.tripId && ids.has(String(item.tripId))) ||
    (!item.tripId && String(item.tripName || "").trim() === name)
  ).length;
}

function renderTrips() {
  const tbody = document.getElementById("tripsTableBody");
  if (!tbody) return;

  const tripListScrollTop = tbody.parentElement?.scrollTop || 0;


  const search = (document.getElementById("tripSearch")?.value || "").trim().toLowerCase();
  const typeFilter = document.getElementById("tripTypeFilter")?.value || "";
  const peopleFilter = document.getElementById("tripPeopleFilter")?.value || "";
  const monthFilter = document.getElementById("tripMonthFilter")?.value || "";
  const sortMode = document.getElementById("tripSort")?.value || "asc";

  const sourceTrips = Array.isArray(tripsData) ? tripsData : [];
  const filtered = sourceTrips.filter(trip => {
    const name = String(trip.name || trip.title || "");
    const id = String(trip.tripId || trip.id || "");
    const date = String(trip.date || "");
    const type = String(trip.type || "");
    const people = getTripRegisteredCount(trip);
    const peopleMatches =
      !peopleFilter ||
      (peopleFilter === "0-19" && people >= 0 && people <= 19) ||
      (peopleFilter === "20-29" && people >= 20 && people <= 29) ||
      (peopleFilter === "30-39" && people >= 30 && people <= 39) ||
      (peopleFilter === "40" && people >= 40);
    return (!search || name.toLowerCase().includes(search) || id.toLowerCase().includes(search))
      && (!typeFilter || type === typeFilter)
      && peopleMatches
      && (!monthFilter || date.slice(5, 7) === monthFilter);
  });
  // 同一團若因舊資料重複建立不同 ID，只顯示一列；底層兩個 ID 暫時保留，
  // 避免既有報名資料因直接刪除其中一筆而失去對應。
  const uniqueFiltered = [];
  const seenTripKeys = new Set();
  filtered.forEach(trip => {
    const key = getTripDuplicateKey(trip);
    if (seenTripKeys.has(key)) return;
    seenTripKeys.add(key);
    uniqueFiltered.push(trip);
  });
  filtered.splice(0, filtered.length, ...uniqueFiltered);


  filtered.sort((a, b) => {
    const da = String(a.date || "9999-99-99");
    const db = String(b.date || "9999-99-99");
    if (sortMode === "name") return String(a.name || a.title || "").localeCompare(String(b.name || b.title || ""), "zh-Hant");
    if (sortMode === "formationAsc" || sortMode === "formationDesc") {
      // 依「成團確認日」日期排序；未設定日期的行程固定排在最後。
      // 這個日期與報名截止日不同，不會因排序而改變報名規則。
      // Reuse the same validated date normalizer used by the table display.
      // The previous patch double-escaped the regex, so valid dates did not match.
      const getFormationDate = trip => {
        const value = String(getTripFormationConfirmDate(trip) || "").trim().slice(0, 10);
        return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
      };
      const ca = getFormationDate(a);
      const cb = getFormationDate(b);
      if (!ca && cb) return 1;
      if (ca && !cb) return -1;
      if (ca && cb && ca !== cb) {
        return sortMode === "formationDesc" ? cb.localeCompare(ca) : ca.localeCompare(cb);
      }
      return da.localeCompare(db);
    }
    return sortMode === "desc" ? db.localeCompare(da) : da.localeCompare(db);
  });

  const countLabel = document.getElementById("tripListCount");
  if (countLabel) countLabel.textContent = `（共 ${filtered.length} 筆）`;

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-data">${sourceTrips.length ? "找不到符合條件的行程" : "目前尚無行程資料"}</td></tr>`;
    return;
  }

  const registrations = Array.isArray(registrationData) ? registrationData : [];
  tbody.innerHTML = filtered.map(trip => {
    const id = String(trip.tripId || trip.id || "");
    const name = String(trip.name || trip.title || "未命名行程");
    const date = String(trip.date || "");
    const type = String(trip.type || "");
    const departure = String(trip.departure || "台南");
    const status = String(trip.status || "");
    const formationDate = getTripFormationConfirmDate(trip);
    const formationDateParts = formationDate.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    const formationDateDisplay = formationDateParts
      ? `${formationDateParts[1]}-${String(formationDateParts[2]).padStart(2, "0")}-${String(formationDateParts[3]).padStart(2, "0")}`
      : "未設定";
    const capacity = Number(trip.maxPeople || trip.capacity || 0);
    const tripId = String(trip.tripId || trip.id || "");
    const people = getTripRegisteredCount(trip);
    const countClass = people >= 40 ? "count-purple" : people >= 30 ? "count-blue" : people >= 20 ? "count-green" : "count-red";
    const countText = capacity > 0 ? `${people} / ${capacity} 人` : `${people} 人`;
    const registrationStatusText =
      status === "已額滿" || (capacity > 0 && people >= capacity) ? "已額滿" :
      status === "已成團尚可報名" || status === "已成團" ? "已成團尚可報名" :
      "報名中";
    const dateParts = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const dateDisplay = dateParts ? `${dateParts[2]}/${dateParts[3]}` : date;
    const safeId = escapeHTML(id);
    return `
      <tr class="trip-list-row">
        <td><strong class="trip-name-text" style="color:#B96F8C!important;-webkit-text-fill-color:#B96F8C!important;background:#FEEBF1!important;background-color:#FEEBF1!important;background-image:none!important;border:0!important;border-color:transparent!important;opacity:1!important;filter:none!important;">${escapeHTML(name)}</strong></td>
        <td><span class="trip-formation-chip" style="color:#638B70!important;-webkit-text-fill-color:#638B70!important;background:#F1F7F2!important;background-color:#F1F7F2!important;background-image:none!important;border:0!important;border-color:transparent!important;opacity:1!important;filter:none!important;">${escapeHTML(formationDateDisplay)}</span></td>
        <td><span class="trip-date-chip" style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:#F2F6FC!important;background-color:#F2F6FC!important;background-image:none!important;border:0!important;border-color:transparent!important;opacity:1!important;filter:none!important;"><small style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${dateParts ? `${dateParts[1]} 年` : "出發日期"}</small><strong style="color:#6689AC!important;-webkit-text-fill-color:#6689AC!important;background:transparent!important;background-color:transparent!important;">${escapeHTML(dateDisplay)}</strong></span></td>
        <td><span class="trip-type-chip" style="color:#8C70AD!important;-webkit-text-fill-color:#8C70AD!important;background:#F8F0F9!important;background-color:#F8F0F9!important;background-image:none!important;border:0!important;border-color:transparent!important;opacity:1!important;filter:none!important;">${escapeHTML(type || "未設定")}</span></td>
        <td><span class="trip-departure-text" style="color:#A88A32!important;-webkit-text-fill-color:#A88A32!important;background:#FEF6E1!important;background-color:#FEF6E1!important;background-image:none!important;border:0!important;border-color:transparent!important;opacity:1!important;filter:none!important;">${escapeHTML(departure)}</span></td>
        <td><span class="trip-people-chip ${countClass}"><span class="trip-people-icon" aria-hidden="true">♟</span>${escapeHTML(countText)}</span></td>
        <td><span class="trip-status-chip" style="color:#A87550!important;-webkit-text-fill-color:#A87550!important;background:#FBF2E7!important;background-color:#FBF2E7!important;background-image:none!important;border:0!important;border-color:transparent!important;opacity:1!important;filter:none!important;">${escapeHTML(registrationStatusText)}</span></td>
        <td class="trip-actions-cell">
          <button type="button" class="admin-btn admin-btn-light" onclick="editTrip('${safeId}')">編輯</button>
          <button type="button" class="admin-btn admin-btn-danger" onclick="deleteTrip('${safeId}')">刪除</button>
        </td>
      </tr>`;
  }).join("");
  if (tbody.parentElement) tbody.parentElement.scrollTop = tripListScrollTop;
}

// 行程列表篩選條件即時更新，不需重新讀取伺服器資料。
["tripSearch", "tripTypeFilter", "tripPeopleFilter", "tripMonthFilter", "tripSort"].forEach(id => {
  const control = document.getElementById(id);
  if (!control) return;
  control.addEventListener(id === "tripSearch" ? "input" : "change", renderTrips);
});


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


  const canonicalTripId = String(trip.tripId || trip.id || id || "").trim();
  document.getElementById("tripId").value = canonicalTripId;
  tripEditorSeatStatusTripId = canonicalTripId;
  tripEditorDraftSeatPresets = new Map();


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
  document.getElementById("tripPosterFile").value = "";
  document.getElementById("tripPosterUrl").value = trip.image || "";
  const posterPreview = document.getElementById("tripPosterPreview");
  if (posterPreview) { posterPreview.hidden = !trip.image; posterPreview.innerHTML = trip.image ? `<img src="${escapeHTML(trip.image)}" alt="目前行程海報"><span>目前使用的海報</span>` : ""; }
  updateLodgingSettings();

  document.getElementById("tripDate")
    .value = trip.date || "";
  renderTripMealsConfig(document.getElementById("tripDays").value, trip.meals || []);


  document.getElementById("tripPrice")
    .value = trip.price || 0;


  document.getElementById("tripMaxPeople")
    .value = trip.maxPeople || "";
  const vehicleConfigs = Array.isArray(trip.vehicleConfigs) ? trip.vehicleConfigs : [];
  const vehicleInput = document.getElementById("tripVehicleSeats");
  if (vehicleInput) vehicleInput.value = vehicleConfigs.map(v=>`${Number(v.seats)||45}${Number(v.price)>0?":"+Number(v.price):""}`).join(", ");


  document.getElementById("tripDeadline")
    .value = getTripFormationConfirmDate(trip);


  const statusValue = trip.status || "報名中";
  document.getElementById("tripStatus").value = normalizeTripStatusForAdmin(statusValue);


  document.getElementById("tripDeparture")
    .value = trip.departure || "台南";


  document.getElementById("tripDescription")
    .value = trip.description || "";


  document.getElementById("tripHighlights")
    .value = (trip.highlights || [])
      .join("\n");


  if (document.getElementById("tripBoardingPoints")) document.getElementById("tripBoardingPoints").value = (Array.isArray(trip.boardingPoints) ? trip.boardingPoints : []).join("\n");


  document.getElementById("tripNotes")
    .value = (trip.notes || [])
      .join("\n");


  adminSeatEditSourceId = "";
  renderTripSeatActionBar("");
  renderStaffSeatOptions(trip.staffSeatIds || [], new Map());
  startTripEditorSeatSync(canonicalTripId);

  document.getElementById("tripFormTitle")
    .textContent = "修改行程";


  openTripFormEditor();

}


// =====================================================
// 刪除行程
// =====================================================

async function deleteTrip(id) {
  if (!confirm("確定要刪除此行程嗎？")) return;

  const targetId = String(id);
  const previousTrips = tripsData.slice();
  const previousCount = tripsData.length;

  // Optimistic UI: remove the trip from the local list immediately,
  // before waiting for Apps Script / GitHub publishing.
  tripsData = tripsData.filter(item =>
    String(item.tripId || item.id || "") !== targetId
  );

  renderTrips();
  updateDashboard();
  populateTripFilters();

  const deleteButtons = document.querySelectorAll(
    `.trip-actions-cell button[onclick*="${CSS.escape(targetId)}"]`
  );
  deleteButtons.forEach(button => {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
  });

  try {
    const deleteResult = await apiPost({
      action: "deleteTrip",
      token: adminToken,
      tripId: id
    });

    // 後端回傳清理明細；只有確認刪除成功後才刷新前後台列表。
    if (deleteResult && deleteResult.tripId && String(deleteResult.tripId) !== targetId) {
      throw new Error("後端回傳的行程編號不一致，請勿重複刪除。");
    }
    try {
      await loadTrips();
      // GitHub Pages／CDN 可能短暫回傳舊 JSON；刪除 API 已成功時，刷新結果仍強制排除該 ID。
      tripsData = tripsData.filter(item =>
        String(item.tripId || item.id || "") !== targetId
      );
      renderTrips();
      updateDashboard();
      populateTripFilters();
    } catch (refreshError) {
      console.warn("行程已刪除，列表背景刷新稍後重試", refreshError);
    }
    const cleanupMessage = deleteResult?.message || "行程已刪除並同步清理。";
    console.info(cleanupMessage, deleteResult || {});
  } catch (error) {
    // Revert only on a definite backend failure.
    tripsData = previousTrips;
    renderTrips();
    updateDashboard();
    populateTripFilters();
    console.error(error);
    alert("刪除行程失敗：\n\n" + (error.message || error));
  }
}

// =====================================================
// 上車地點管理
// =====================================================

async function loadBoardingLocations() {
  // 正式地點與歷史別名一起讀取，避免舊報名資料把舊名稱重新加回篩選選單。
  const [loaded, aliases] = await Promise.all([
    apiGet("boardingPointDetails"),
    apiGet("boardingPointAliases").catch(() => ({}))
  ]);
  boardingAliases = aliases && typeof aliases === "object" ? aliases : {};
  const canonical = value => {
    let name = String(value ?? "").replace(/\s+/g, " ").trim();
    const seen = new Set();
    while (boardingAliases[name] && !seen.has(name)) {
      seen.add(name);
      name = String(boardingAliases[name]).replace(/\s+/g, " ").trim();
    }
    return name;
  };
  const unique = new Map();
  (Array.isArray(loaded) ? loaded : []).forEach(item => {
    const name = canonical(item?.name || item?.id || "");
    if (!name) return;
    if (!unique.has(name)) unique.set(name, {...item, id:name, name});
  });
  boardingData = Array.from(unique.values());
  if (Array.isArray(registrationData)) {
    registrationData.forEach(item => {
      item.boarding1 = canonical(item.boarding1);
      item.boarding2 = canonical(item.boarding2);
      item.boardingPoint = canonical(item.boardingPoint);
      item.boarding = canonical(item.boarding);
    });
  }
  renderBoardingLocations();
  if (Array.isArray(registrationData) && registrationData.length) {
    syncRegistrationFilterOptions();
    renderRegistrations();
  }
}

// =====================================================
// 新增／編輯上車地點
// =====================================================
const boardingForm = document.getElementById("boardingForm");
const boardingTripSelect = document.getElementById("boardingTripSelect");
const boardingScopeSelect = document.getElementById("boardingScopeSelect");
const boardingOriginalName = document.getElementById("boardingOriginalName");
const boardingFormTitle = document.getElementById("boardingFormTitle");
const boardingEditorHint = document.getElementById("boardingEditorHint");
const boardingSubmitBtn = document.getElementById("boardingSubmitBtn");
const boardingCancelEditBtn = document.getElementById("boardingCancelEditBtn");
let editingTripBoardingPoint = "";

function getUniqueBoardingTrips() {
  // 行程名稱／日期可重複或修改；特殊上車點必須以穩定行程 ID 對應。
  const seen = new Set();
  return (Array.isArray(tripsData) ? tripsData : []).filter(trip => {
    const key = String(trip.tripId || trip.id || "").trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function getSelectedBoardingTrip() {
  const id = String(boardingTripSelect?.value || "");
  if (!id) return null;
  return (Array.isArray(tripsData) ? tripsData : []).find(trip =>
    String(trip.tripId || trip.id || "") === id
  ) || null;
}
function renderBoardingTripOptions(keepSelection = true) {
  if (!boardingTripSelect) return;
  const previous = keepSelection ? boardingTripSelect.value : "";
  const uniqueTrips = getUniqueBoardingTrips();
  boardingTripSelect.innerHTML = '<option value="">請選擇需要新增特殊地點的行程</option>' + uniqueTrips.map(trip => {
    const id = String(trip.tripId || trip.id || "");
    const name = String(trip.name || trip.title || "未命名行程");
    const date = String(trip.date || "日期未設定");
    return `<option value="${escapeHTML(id)}">${escapeHTML(name)}｜${escapeHTML(date)}</option>`;
  }).join("");
  if (previous && uniqueTrips.some(trip => String(trip.tripId || trip.id || "") === previous)) {
    boardingTripSelect.value = previous;
  }
  renderBoardingLocations();
}
function showBoardingUpdateNotice(message) {
  let notice = document.getElementById("xiliBoardingSaveNotice");
  if (!notice) {
    notice = document.createElement("div");
    notice.id = "xiliBoardingSaveNotice";
    notice.setAttribute("role", "status");
    notice.style.cssText = "position:fixed;right:22px;bottom:22px;z-index:99999;padding:11px 17px;border:1px solid #d9a5b8;border-radius:14px;background:#fff8fb;color:#8b4265;box-shadow:0 5px 18px rgba(120,65,85,.16);font-weight:700;max-width:min(420px,90vw)";
    document.body.appendChild(notice);
  }
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(notice._xiliHideTimer);
  notice._xiliHideTimer = setTimeout(() => { notice.hidden = true; }, 3200);
}

function refreshBoardingViewsInBackground({refreshTrips = true, refreshRegistrations = false} = {}) {
  const tasks = [loadBoardingLocations()];
  if (refreshTrips) tasks.push(loadTrips());
  if (refreshRegistrations) tasks.push(loadRegistrations());
  Promise.all(tasks).then(() => {
    populateTripFilters();
    syncRegistrationFilterOptions();
    renderTrips();
    renderBoardingTripOptions(true);
    renderBoardingLocations();
    if (refreshRegistrations) renderRegistrations();
  }).catch(error => {
    console.warn("上車地點已即時更新；背景資料確認稍後再完成：", error);
  });
}

function currentBoardingScope() {
  return boardingScopeSelect?.value === "special" ? "special" : "shared";
}
function resetBoardingEditor() {
  editingTripBoardingPoint = "";
  boardingForm?.reset();
  if (boardingOriginalName) boardingOriginalName.value = "";
  if (boardingScopeSelect) boardingScopeSelect.value = "shared";
  if (boardingTripSelect) boardingTripSelect.value = "";
  updateBoardingScopeUI();
  if (boardingFormTitle) boardingFormTitle.textContent = "新增固定上車地點";
  if (boardingEditorHint) boardingEditorHint.textContent = "所有行程固定提供";
  if (boardingSubmitBtn) boardingSubmitBtn.textContent = "新增固定地點";
  if (boardingCancelEditBtn) boardingCancelEditBtn.hidden = true;
}
function updateBoardingScopeUI() {
  const special = currentBoardingScope() === "special";
  const setGroupVisible = (element, visible) => {
    if (!element) return;
    element.hidden = !visible;
    element.setAttribute("aria-hidden", String(!visible));
    if (visible) element.style.removeProperty("display");
    else element.style.setProperty("display", "none", "important");
  };
  const group = document.getElementById("boardingTripSelectGroup");
  const addressGroup = document.getElementById("boardingAddressGroup");
  const descriptionGroup = document.getElementById("boardingDescriptionGroup");

  // 固定地點模式不顯示行程下拉；特殊地點模式才顯示並要求選團。
  setGroupVisible(group, special);
  setGroupVisible(addressGroup, !special);
  setGroupVisible(descriptionGroup, !special);
  if (boardingTripSelect) boardingTripSelect.required = special;

  if (!boardingOriginalName?.value) {
    if (boardingFormTitle) boardingFormTitle.textContent = special ? "新增單團特殊上車地點" : "新增固定上車地點";
    if (boardingEditorHint) boardingEditorHint.textContent = special ? "僅指定行程使用" : "所有行程固定提供";
    if (boardingSubmitBtn) boardingSubmitBtn.textContent = special ? "新增特殊地點" : "新增固定地點";
  }
  renderBoardingLocations();
}
function renderBoardingLocations() {
  const tbody = document.getElementById("boardingTableBody");
  const count = document.getElementById("boardingLocationCount");
  const title = document.getElementById("boardingListTitle");
  if (!tbody) return;
  const scope = currentBoardingScope();
  const shared = Array.isArray(boardingData) ? boardingData : [];
  if (scope === "shared") {
    if (count) count.textContent = `${shared.length} 個共用地點`;
    if (title) title.textContent = "固定上車地點";
    if (!shared.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty-data">目前沒有共用地點，請從左側新增；新增後所有行程都能使用。</td></tr>';
      return;
    }
    tbody.innerHTML = shared.map(location => {
      const name = String(location.name || location.location || location.id || "");
      const index = boardingData.indexOf(location);
      const boardingPointKey = String(location.id || location.name || location.location || name);
      return `<tr>
        <td><strong>${escapeHTML(name)}</strong></td>
        <td>${escapeHTML(location.address || "—")}</td>
        <td>${escapeHTML(location.description || "—")}</td>
        <td class="boarding-row-actions">
          <span class="boarding-source-badge is-shared">所有行程固定提供</span>
          <button type="button" class="admin-btn admin-btn-light" data-boarding-edit-index="${index}">編輯</button>
          <button type="button" class="admin-btn admin-btn-danger" data-boarding-delete="${escapeHTML(boardingPointKey)}">刪除</button>
        </td></tr>`;
    }).join("");
    return;
  }

  const trip = getSelectedBoardingTrip();
  if (!trip) {
    if (count) count.textContent = `${shared.length} 個共用地點`;
    if (title) title.textContent = "共用地點＋單團特殊地點";
    const rows = shared.map(location => `<tr>
      <td><strong>${escapeHTML(location.name || location.location || location.id || "")}</strong></td>
      <td>${escapeHTML(location.address || "—")}</td>
      <td>${escapeHTML(location.description || "—")}</td>
      <td><span class="boarding-source-badge is-shared">所有行程固定提供</span></td></tr>`).join("");
    tbody.innerHTML = rows || '<tr><td colspan="4" class="empty-data">請選擇行程，查看該團可用的共用地點與特殊地點。</td></tr>';
    return;
  }
  const custom = Array.isArray(trip.boardingPoints) ? trip.boardingPoints : [];
  const sharedNames = new Set(shared.map(p => String(p.name || p.location || p.id || "").trim()).filter(Boolean));
  const customOnly = custom.filter(point => !sharedNames.has(String(point).trim()));
  if (count) count.textContent = `${shared.length + customOnly.length} 個可用地點`;
  if (title) title.textContent = `${trip.name || trip.title || "未命名行程"}｜可用上車地點`;
  const sharedRows = shared.map(location => `<tr>
    <td><strong>${escapeHTML(location.name || location.location || location.id || "")}</strong></td>
    <td>${escapeHTML(location.address || "—")}</td>
    <td>${escapeHTML(location.description || "—")}</td>
    <td><span class="boarding-source-badge is-shared">所有行程固定提供</span></td></tr>`).join("");
  const customRows = customOnly.map(point => {
    const index = custom.findIndex(item => String(item).trim() === String(point).trim());
    return `<tr>
      <td><strong>${escapeHTML(point)}</strong></td><td>—</td><td>—</td>
      <td class="boarding-row-actions"><span class="boarding-source-badge is-custom">僅此行程</span>
        <button type="button" class="admin-btn admin-btn-light" data-trip-boarding-edit="${index}">編輯</button>
        <button type="button" class="admin-btn admin-btn-danger" data-trip-boarding-delete="${index}">刪除</button>
      </td></tr>`;
  }).join("");
  tbody.innerHTML = sharedRows + customRows || '<tr><td colspan="4" class="empty-data">目前沒有可用上車地點；可先切回固定上車地點新增常用地點。</td></tr>';
}
async function persistSelectedTripBoardingPoints(nextPoints) {
  const selected = getSelectedBoardingTrip();
  if (!selected) throw new Error("請先選擇需要新增特殊上車點的行程");
  if (!adminToken) throw new Error("管理員登入狀態已失效，請重新登入後再修改。");

  const tripId = String(selected.tripId || selected.id || "").trim();
  if (!tripId) throw new Error("這筆行程缺少行程 ID，無法安全儲存特殊上車點。");

  const previousTrip = { ...selected };
  const previousPoints = Array.isArray(selected.boardingPoints)
    ? selected.boardingPoints.map(point => String(point).trim()).filter(Boolean)
    : [];
  const points = [...new Set((Array.isArray(nextPoints) ? nextPoints : [])
    .map(point => String(point ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean))];

  const updatedTrip = { ...selected, boardingPoints: points };
  const savedTrip = {
    ...selected,
    ...updatedTrip,
    tripId,
    id: String(updatedTrip.id || selected.id || tripId),
    boardingPoints: points
  };

  // 先做樂觀更新：按下新增／刪除後畫面立即反映，不必等 Apps Script 網路往返。
  const oldSnapshot = tripsData.slice();
  const oldOptimistic = optimisticSavedTrips.slice();
  const savedIndex = tripsData.findIndex(item =>
    String(item.tripId || item.id || "") === tripId
  );
  if (savedIndex >= 0) tripsData[savedIndex] = savedTrip;
  else tripsData.push(savedTrip);

  optimisticSavedTrips = optimisticSavedTrips.filter(item =>
    String(item.trip?.tripId || item.trip?.id || "") !== tripId
  );
  optimisticSavedTrips.push({
    trip: savedTrip,
    expiresAt: Date.now() + 30 * 60 * 1000
  });

  const redraw = () => {
    if (boardingScopeSelect) boardingScopeSelect.value = "special";
    renderTrips();
    updateDashboard();
    populateTripFilters();
    renderBoardingTripOptions(true);
    if (boardingTripSelect) boardingTripSelect.value = tripId;
    updateBoardingScopeUI();
    renderBoardingLocations();
  };

  const operation = points.length > previousPoints.length
    ? "新增"
    : points.length < previousPoints.length ? "刪除" : "修改";

  redraw();
  showBoardingUpdateNotice(`特殊上車地點${operation}中，畫面已先更新…`);

  try {
    // 後端仍須完成正式儲存；若失敗會還原畫面，不會假裝已成功。
    const result = await apiPost({
      action: "saveTrip",
      token: adminToken,
      trip: updatedTrip
    });

    const returnedTrip = result && typeof result === "object"
      ? (result.trip && typeof result.trip === "object" ? result.trip : result)
      : {};
    const confirmedTrip = {
      ...savedTrip,
      ...returnedTrip,
      ...updatedTrip,
      tripId,
      boardingPoints: points
    };

    const currentIndex = tripsData.findIndex(item =>
      String(item.tripId || item.id || "") === tripId
    );
    if (currentIndex >= 0) tripsData[currentIndex] = confirmedTrip;
    else tripsData.push(confirmedTrip);

    optimisticSavedTrips = optimisticSavedTrips.filter(item =>
      String(item.trip?.tripId || item.trip?.id || "") !== tripId
    );
    optimisticSavedTrips.push({
      trip: confirmedTrip,
      expiresAt: Date.now() + 30 * 60 * 1000
    });

    redraw();
    showBoardingUpdateNotice(`單團特殊上車地點已${operation}並儲存完成。`);

    // 公開 JSON 在背景追上；optimisticSavedTrips 會保護新內容，不會被舊快取蓋回。
    loadTrips().then(() => {
      if (boardingScopeSelect) boardingScopeSelect.value = "special";
      renderBoardingTripOptions(true);
      if (boardingTripSelect) boardingTripSelect.value = tripId;
      updateBoardingScopeUI();
      renderBoardingLocations();
    }).catch(error => {
      console.warn("特殊上車地點已儲存；公開行程 JSON 尚在同步：", error);
    });

    return confirmedTrip;
  } catch (error) {
    // API 寫入失敗就還原本頁資料與暫存，並讓呼叫端顯示具體錯誤。
    tripsData = oldSnapshot;
    optimisticSavedTrips = oldOptimistic;
    const restoreIndex = tripsData.findIndex(item =>
      String(item.tripId || item.id || "") === tripId
    );
    if (restoreIndex >= 0) tripsData[restoreIndex] = previousTrip;
    redraw();
    showBoardingUpdateNotice("特殊上車地點尚未儲存成功，已還原畫面。");
    throw error;
  }
}
function editSharedBoardingLocation(idOrLocation) {
  const key = String(typeof idOrLocation === "object" ? (idOrLocation?.id || idOrLocation?.name || idOrLocation?.location || "") : (idOrLocation || "")).replace(/\s+/g, " ").trim();
  const location = typeof idOrLocation === "object" && idOrLocation ? idOrLocation : boardingData.find(item => [item.id, item.name, item.location].some(value => String(value || "").replace(/\s+/g, " ").trim() === key));
  if (!location) { alert("找不到這筆上車地點資料，請重新整理上車地點列表。"); return; }
  boardingScopeSelect.value = "shared";
  updateBoardingScopeUI();
  document.getElementById("boardingName").value = location.name || "";
  document.getElementById("boardingAddress").value = location.address || "";
  document.getElementById("boardingDescription").value = location.description || "";
  boardingOriginalName.value = location.name || "";
  boardingFormTitle.textContent = "編輯固定上車地點";
  boardingEditorHint.textContent = "修改後同步更新既有使用資料";
  boardingSubmitBtn.textContent = "儲存共用地點";
  boardingCancelEditBtn.hidden = false;
  document.getElementById("boardingName")?.focus();
}
function editTripBoardingLocation(index) {
  const trip = getSelectedBoardingTrip();
  const points = Array.isArray(trip?.boardingPoints) ? trip.boardingPoints : [];
  if (!trip || !Number.isInteger(index) || points[index] === undefined) return;
  boardingScopeSelect.value = "special";
  updateBoardingScopeUI();
  editingTripBoardingPoint = String(index);
  document.getElementById("boardingName").value = points[index];
  boardingFormTitle.textContent = "修改單團特殊上車地點";
  boardingEditorHint.textContent = "僅此行程使用";
  boardingSubmitBtn.textContent = "儲存特殊地點";
  boardingCancelEditBtn.hidden = false;
  document.getElementById("boardingName")?.focus();
}
boardingScopeSelect?.addEventListener("change", () => {
  const nextScope = boardingScopeSelect.value === "special" ? "special" : "shared";
  editingTripBoardingPoint = "";
  boardingOriginalName.value = "";
  boardingForm.reset();
  boardingScopeSelect.value = nextScope;
  updateBoardingScopeUI();
});
boardingTripSelect?.addEventListener("change", () => {
  const selectedId = boardingTripSelect.value;
  editingTripBoardingPoint = "";
  boardingOriginalName.value = "";
  boardingForm.reset();
  boardingScopeSelect.value = "special";
  boardingTripSelect.value = selectedId;
  updateBoardingScopeUI();
});
document.addEventListener("click", event => {
  const button = event.target.closest('.admin-nav-btn[data-section="boarding"]');
  if (button) Promise.resolve().then(() => { renderBoardingTripOptions(true); renderBoardingLocations(); });
});
boardingCancelEditBtn?.addEventListener("click", resetBoardingEditor);
boardingForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const name = document.getElementById("boardingName").value.replace(/\s+/g, " ").trim();
  if (!name) { alert("請輸入上車地點名稱"); return; }
  boardingSubmitBtn.disabled = true;
  try {
    if (currentBoardingScope() === "shared") {
      const location = {
        name,
        address: document.getElementById("boardingAddress").value.trim(),
        description: document.getElementById("boardingDescription").value.trim()
      };
      const oldName = boardingOriginalName?.value.trim() || "";
      if (oldName) {
        const result = await apiPost({ action: "updateBoardingPoint", originalName: oldName, boardingPoint: location });
        boardingData = boardingData.map(item =>
          String(item.name || item.id || item.location || "").trim() === oldName
            ? { ...item, ...location, id: location.name, name: location.name }
            : item
        );
        renderBoardingLocations();
        populateTripFilters();
        resetBoardingEditor();
        showBoardingUpdateNotice(`固定上車地點「${oldName}」已更新；既有旅客資料同步 ${Number(result?.updatedTravelerRows || 0)} 筆。`);
        refreshBoardingViewsInBackground({ refreshTrips: true, refreshRegistrations: true });
      } else {
        if (boardingData.some(item => String(item.name || item.id || "").trim() === name)) {
          alert("這個共用上車地點已存在。"); return;
        }
        const addResult = await apiPost({ action: "addBoardingPoint", boardingPoint: location });
        if (addResult?.success === false) throw new Error(addResult.message || "新增共用上車地點失敗");
        const createdLocation = { ...location, id: String(addResult?.id || addResult?.name || location.name), name: location.name };
        boardingData = [
          ...boardingData.filter(item => String(item.name || item.id || "").trim() !== name),
          createdLocation
        ];
        renderBoardingLocations();
        populateTripFilters();
        resetBoardingEditor();
        showBoardingUpdateNotice(`固定上車地點「${name}」已新增，所有行程立即可見。`);
        refreshBoardingViewsInBackground({ refreshTrips: true });
      }
      populateTripFilters();
    } else {
      const trip = getSelectedBoardingTrip();
      if (!trip) { alert("請先選擇需要新增特殊地點的行程"); return; }
      const oldIndex = editingTripBoardingPoint === "" ? -1 : Number(editingTripBoardingPoint);
      const points = Array.isArray(trip.boardingPoints) ? [...trip.boardingPoints] : [];
      if (points.some((point, index) => index !== oldIndex && String(point).trim() === name)) {
        alert("這個特殊上車地點已存在於本團。"); return;
      }
      if (boardingData.some(point => String(point.name || point.id || "").trim() === name)) {
        alert("這個地點已經是固定上車點，不需要再新增一次。"); return;
      }
      if (oldIndex >= 0) points[oldIndex] = name; else points.push(name);
      const keepTripId = String(boardingTripSelect?.value || trip.tripId || trip.id || '');
      await persistSelectedTripBoardingPoints(points);
      // 新增／修改後留在「單團特殊地點」及原行程，直接顯示更新結果。
      resetBoardingEditor();
      if (boardingScopeSelect) boardingScopeSelect.value = "special";
      if (boardingTripSelect) boardingTripSelect.value = keepTripId;
      updateBoardingScopeUI();
    }
  } catch (error) {
    console.error(error);
    alert("上車地點儲存失敗：\n\n" + (error?.message || error));
  } finally {
    boardingSubmitBtn.disabled = false;
  }
});
// 使用 document capture 階段接收表格操作，避免表格捲動容器或其他區塊攔截點擊。
document.addEventListener("click", async event => {
  const target = event.target instanceof Element ? event.target : event.target?.parentElement;
  if (!target) return;
  const sharedEdit = target.closest("#boarding [data-boarding-edit-index]");
  const sharedDelete = target.closest("#boarding [data-boarding-delete]");
  const specialEdit = target.closest("#boarding [data-trip-boarding-edit]");
  const specialDelete = target.closest("#boarding [data-trip-boarding-delete]");
  if (!sharedEdit && !sharedDelete && !specialEdit && !specialDelete) return;
  event.preventDefault();
  event.stopPropagation();
  if (sharedEdit) {
    const index = Number(sharedEdit.dataset.boardingEditIndex);
    const location = Number.isInteger(index) ? boardingData[index] : null;
    if (!location) { alert("找不到這筆上車地點資料，請先按即時更新再試一次。"); return; }
    editSharedBoardingLocation(location);
    return;
  }
  if (sharedDelete) {
    const key = String(sharedDelete.dataset.boardingDelete || "").replace(/\s+/g, " ").trim();
    const location = boardingData.find(item => [item.id, item.name, item.location].some(value => String(value || "").replace(/\s+/g, " ").trim() === key));
    const name = location?.name || key;
    if (!confirm(`確定刪除固定上車地點「${name}」？\n這會影響所有行程的可選地點，既有報名資料仍會保留。`)) return;
    try {
      const deleteResult = await apiPost({ action: "deleteBoardingPoint", boardingPointId: name });
      if (deleteResult?.success === false) throw new Error(deleteResult.message || "刪除共用上車地點失敗");
      boardingData = boardingData.filter(item =>
        ![item.id, item.name, item.location].some(value =>
          String(value || "").replace(/\\s+/g, " ").trim() === name
        )
      );
      renderBoardingLocations();
      renderBoardingTripOptions(true);
      populateTripFilters();
      resetBoardingEditor();
      showBoardingUpdateNotice(`固定上車地點「${name}」已刪除，列表立即更新。`);
      refreshBoardingViewsInBackground({ refreshTrips: true, refreshRegistrations: true });
    } catch (error) {
      console.error(error);
      alert("刪除共用上車地點失敗：\n\n" + (error?.message || error));
    }
    return;
  }
  if (specialEdit) { editTripBoardingLocation(Number(specialEdit.dataset.tripBoardingEdit)); return; }
  if (specialDelete) {
    const index = Number(specialDelete.dataset.tripBoardingDelete);
    const trip = getSelectedBoardingTrip();
    const points = Array.isArray(trip?.boardingPoints) ? [...trip.boardingPoints] : [];
    const name = points[index];
    if (!trip || name === undefined) return;
    if (!confirm(`確定從「${trip.name || trip.title}」移除特殊上車地點「${name}」嗎？\n其他行程不會受到影響。`)) return;
    try {
      const keepTripId = String(boardingTripSelect?.value || trip?.tripId || trip?.id || '');
      await persistSelectedTripBoardingPoints(points.filter((_, i) => i !== index));
      // 刪除後不切回固定地點，表格立即保留顯示該團剩餘特殊地點。
      resetBoardingEditor();
      if (boardingScopeSelect) boardingScopeSelect.value = "special";
      if (boardingTripSelect) boardingTripSelect.value = keepTripId;
      updateBoardingScopeUI();
    } catch (error) {
      console.error(error);
      alert("刪除特殊上車地點失敗：\n\n" + (error?.message || error));
    }
  }
}, true);
updateBoardingScopeUI();

// =====================================================
// 報名管理
// =====================================================

async function loadRegistrations() {
  registrationData = await adminGetRegistrations();
  const canonical = value => {
    let name = String(value ?? "").replace(/\s+/g, " ").trim();
    const seen = new Set();
    while (boardingAliases[name] && !seen.has(name)) {
      seen.add(name);
      name = String(boardingAliases[name]).replace(/\s+/g, " ").trim();
    }
    return name;
  };
  (Array.isArray(registrationData) ? registrationData : []).forEach(item => {
    item.boarding1 = canonical(item.boarding1);
    item.boarding2 = canonical(item.boarding2);
  });
  renderRegistrations();
  // 新報名資料到達後立即更新行程列表人數，不必等待手動刷新。
  refreshTripRegistrationCountsInBackground(true);
  renderDashboardTripList();
  renderDashboardRecentTrips();
}

function getRegistrationIdNumber(item) {
  // 完整字號只存在已驗證管理員頁面的 JS 記憶體；表格仍只輸出遮蔽符號。
  return String(item?.idNumber ?? "").trim();
}

function maskIdNumber(value) {
  return String(value ?? "").trim() ? "＊" : "";
}

function syncRegistrationFilterOptions() {
  const safeText = value => String(value ?? "").trim();
  const canonicalBoarding = value => {
    let name = safeText(value).replace(/\s+/g, " ");
    const seen = new Set();
    while (boardingAliases[name] && !seen.has(name)) {
      seen.add(name);
      name = safeText(boardingAliases[name]).replace(/\s+/g, " ");
    }
    return name;
  };
  const getRoom = item => safeText(item.room ?? item.roomType ?? item.roomName ?? item["房型"]);
  const getMeal = item => {
    const raw = item.meals ?? item.meal ?? item.food ?? item.diet ?? item["餐食需求"] ?? item["餐食"] ?? "";
    return safeText(Array.isArray(raw) ? raw.map(v => typeof v === "object" ? (v.name ?? v.type ?? v.meal ?? "") : v).join("、") : raw);
  };
  const boardingValues = [];
  (Array.isArray(boardingData) ? boardingData : []).forEach(point => {
    const name = typeof point === "string" ? point : (point?.name ?? point?.location ?? point?.boardingName ?? "");
    if (canonicalBoarding(name)) boardingValues.push(canonicalBoarding(name));
  });
  (Array.isArray(registrationData) ? registrationData : []).forEach(item => {
    [item.boarding1,item.boarding2,item.boardingPoint,item.boarding].forEach(v => { if(canonicalBoarding(v)) boardingValues.push(canonicalBoarding(v)); });
  });
  const fill = (id, defaultLabel, values) => {
    const select=document.getElementById(id);
    if(!select) return;
    const current=select.value;
    const unique=[...new Set(values.filter(Boolean))];
    const roomOrder=["單人房","雙人房（一大床）","雙人房（兩小床）","三人房","四人房"];
    if(id==="registrationStatusFilter"){
      unique.sort((a,b)=>{
        const ai=roomOrder.indexOf(a), bi=roomOrder.indexOf(b);
        if(ai>=0 && bi>=0) return ai-bi;
        if(ai>=0) return -1;
        if(bi>=0) return 1;
        return a.localeCompare(b,"zh-Hant");
      });
    } else {
      unique.sort((a,b)=>a.localeCompare(b,"zh-Hant"));
    }
    select.replaceChildren(new Option(defaultLabel,""));
    unique.forEach(value=>select.add(new Option(value,value)));
    if(unique.includes(current)) select.value=current;
  };
  fill("registrationBoardingFilter","全部",boardingValues);
  fill("registrationStatusFilter","全部",[
    "單人房","雙人房（一大床）","雙人房（兩小床）","三人房","四人房",
    ...(Array.isArray(registrationData)?registrationData:[]).map(getRoom)
  ]);
}

function formatRegistrationMealText(rawMeal) {
  let raw = Array.isArray(rawMeal)
    ? rawMeal.map(x => typeof x === "object" ? (x.name ?? x.type ?? x.meal ?? "") : x).join("；")
    : String(rawMeal ?? "");
  raw = raw.trim();
  if (!raw) return "";

  const cleanLine = value => String(value || "")
    .replace(/^飲食需求\s*[:：]\s*/, "")
    .replace(/^全程飲食\s*[:：]\s*/, "")
    .replace(/^whole_trip\s*[:：]\s*/i, "")
    .replace(/^例外飲食\s*[:：]\s*/, "")
    .replace(/^exception_\d+\s*[:：]\s*/i, "")
    .replace(/\s*例外\s*[:：]\s*/g, " ")
    .trim();

  // 新格式：全程飲食 + 旅客自行新增的日期／餐次例外。
  if (raw.startsWith("{")) {
    try {
      const data = JSON.parse(raw);
      if (data && typeof data === "object" && data.whole_trip) {
        const lines = [cleanLine(data.whole_trip)];
        (Array.isArray(data.exceptions) ? data.exceptions : []).forEach(item => {
          if (!item || !item.date || !item.meal || !item.diet) return;
          const dateText = /^day\d+$/.test(String(item.date))
            ? `第${String(item.date).replace("day","")}天`
            : String(item.date);
          lines.push(cleanLine(`${dateText} ${item.meal} ${item.diet}`));
        });
        return lines.filter(Boolean).join("\n");
      }
    } catch (_) {}
  }

  const sourceLines = raw.split(/[;；,，\n]+/).map(x => x.trim()).filter(Boolean);
  const output = [];
  const legacy = [];
  sourceLines.forEach(line => {
    const match = line.match(/^day(\d+)_(早餐|午餐|晚餐)\s*[:：]\s*(.+)$/i);
    if (match) legacy.push({ day: Number(match[1]), meal: match[2], diet: match[3].trim() });
    else output.push(cleanLine(line));
  });
  if (legacy.length) {
    const counts = new Map();
    legacy.forEach(x => counts.set(x.diet, (counts.get(x.diet) || 0) + 1));
    const baseDiet = [...counts.entries()].sort((a,b) => b[1]-a[1])[0][0];
    if (!output.length) output.push(cleanLine(baseDiet));
    legacy.filter(x => x.diet !== baseDiet).forEach(x => {
      output.push(`第${x.day}天 ${x.meal} ${x.diet}`);
    });
  }
  return output.filter(Boolean).join("\n");
}

function renderRegistrations() {
  syncRegistrationFilterOptions();
  const tbody = document.getElementById("registrationsTableBody");
  if (!tbody) return;
  window.xiliRegistrationDetailsByGroup = new Map();

  // 一個行程只顯示一列摘要；旅客明細預設收合，按鈕點開才展開。
  const table = tbody.closest("table");
  if (table) {
    const thead = table.querySelector("thead");
    if (thead) thead.innerHTML = `<tr><th>行程／名單</th><th>報名人數</th><th>繳費狀態</th><th>操作</th></tr>`;
  }

  const tripFilter = document.getElementById("registrationTripFilter")?.value || "";
  const tripMonthFilter = document.getElementById("registrationTripMonthFilter")?.value || "";
  const boardingFilter = document.getElementById("registrationBoardingFilter")?.value || "";
  const consentFilter = document.getElementById("registrationTripStateFilter")?.value || "";
  const roomFilter = document.getElementById("registrationStatusFilter")?.value || "";
  const birthdayFilter = document.getElementById("registrationBirthdayFilter")?.value || "";
  const mealFilter = document.getElementById("registrationMealFilter")?.value || "";
  const search = (document.getElementById("registrationSearch")?.value || "").trim().toLowerCase();

  const filtered = registrationData.filter(item => {
    const tripId = String(item.tripId ?? item.tripName ?? "");
    const tripName = String(item.tripName ?? item.tripId ?? "未命名行程");
    const boarding = [item.boarding1, item.boarding2, item.boardingPoint, item.boarding].filter(Boolean).join(" ");
    const status = String(item.paymentStatus ?? item.paymentState ?? item.status ?? "");
    const linkedTrip = (Array.isArray(tripsData) ? tripsData : []).find(trip =>
      String(trip.id ?? trip.tripId ?? "") === tripId ||
      String(trip.name ?? trip.title ?? "").trim() === tripName.trim()
    );
    const consent = String(item.photoConsent ?? item.cameraConsent ?? item["同意人鏡"] ?? "").trim();
    const room = String(item.room ?? item.roomType ?? item.roomName ?? item["房型"] ?? "").trim();
    const mealRaw = item.meals ?? item.meal ?? item.food ?? item.diet ?? item["餐食需求"] ?? item["餐食"] ?? "";
    const mealText = (Array.isArray(mealRaw) ? mealRaw.map(x => typeof x === "object" ? (x.name ?? x.type ?? x.meal ?? "") : x).join(" ") : String(mealRaw)).trim();
    const normalizedMeal = mealText.replace(/\s/g,"");
    const consentMatches = !consentFilter || consent === consentFilter ||
      (consentFilter === "不同意" && /(不同意|不允許|否)/.test(consent));
    const roomMatches = !roomFilter || room === roomFilter || room.includes(roomFilter);
    const mealMatches = !mealFilter ||
      (mealFilter === "vegetarian" && /素食/.test(normalizedMeal) && !/(葷食|葷|一般餐)/.test(normalizedMeal)) ||
      (mealFilter === "meat" && /(葷食|葷|一般餐)/.test(normalizedMeal) && !/素食/.test(normalizedMeal));
    const getMonth = value => {
      const text = String(value ?? "").trim();
      let match = text.match(/^\d{4}[-/年](\d{1,2})/);
      if (match) return Number(match[1]);
      match = text.match(/^\d{1,3}[/.-](\d{1,2})[/.-]\d{1,2}/);
      if (match) return Number(match[1]);
      match = text.match(/^(\d{1,2})[/.-]\d{1,2}/);
      return match ? Number(match[1]) : 0;
    };
    const tripMonth = getMonth(linkedTrip?.date ?? linkedTrip?.departureDate ?? linkedTrip?.tripDate ?? linkedTrip?.startDate);
    const tripMonthMatches = !tripMonthFilter || tripMonth === Number(tripMonthFilter);
    const birthMonth = getMonth(item.birthDate ?? item.birthday ?? item.dateOfBirth);
    const birthdayMatches = birthdayFilter !== "birthday-month" || (tripMonth > 0 && birthMonth === tripMonth);
    const searchText = [tripName,item.name,item.phone,item.orderId,item.registrationId,item.boarding1,item.boarding2].join(" ").toLowerCase();
    return (!tripFilter || tripId === String(tripFilter) || tripName === String(tripFilter))
      && (!boardingFilter || boarding.includes(boardingFilter))
      && tripMonthMatches
      && consentMatches
      && roomMatches
      && mealMatches
      && birthdayMatches
      && (!search || searchText.includes(search));
  });

  const groups = new Map();
  // 無旅客條件篩選時，先放入全部行程，讓剛新增、尚未有人報名的行程也出現在報名列表。
  const hasRegistrantFilters = !!(boardingFilter || consentFilter || roomFilter || birthdayFilter || mealFilter || search || tripMonthFilter);
  if (!hasRegistrantFilters) (Array.isArray(tripsData) ? tripsData : []).forEach(trip => {
    const key = String(trip.tripId || trip.id || trip.name || trip.title || "");
    const name = String(trip.name || trip.title || "未命名行程");
    if (key && (!tripFilter || key === String(tripFilter) || name === String(tripFilter))) {
      groups.set(key, { key, name, items: [] });
    }
  });
  filtered
    // 管理員重點提醒是後台提醒項目，不列入一般旅遊行程報名列表。
    .filter(item => String(item.tripName ?? "").trim() !== "管理員重點提醒")
    .forEach(item => {
      const key = String(item.tripId ?? item.tripName ?? "未命名行程");
      if (!groups.has(key)) groups.set(key, { key, name: String(item.tripName ?? item.tripId ?? "未命名行程"), items: [] });
      groups.get(key).items.push(item);
    });

  if (!groups.size) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-data">目前沒有符合條件的行程／報名資料</td></tr>`;
    return;
  }

  tbody.innerHTML = Array.from(groups.values()).map((group, index) => {
    const id = `reg-group-${index}`;
    const people = group.items.length;
    const paymentOrders = (Array.isArray(paymentData) ? paymentData : []).filter(order =>
      String(order.tripId ?? "") === String(group.key) ||
      (String(order.tripName ?? "").trim() && String(order.tripName).trim() === String(group.name).trim())
    );
    const paidStatuses = new Set(["已結清","已付款","付款完成","paid","completed"]);
    const pendingStatuses = new Set(["待付款","部分付款","待核帳","未付款","pending","unpaid"]);
    const normalizePaymentStatus = value => String(value ?? "").trim().toLowerCase();
    const paidPeople = paymentOrders.filter(order => paidStatuses.has(normalizePaymentStatus(order.paymentStatus ?? order.paymentState ?? order.status)))
      .reduce((sum,order)=>sum+(Number(order.travelerCount)||1),0);
    const pendingPeople = paymentOrders.filter(order => pendingStatuses.has(normalizePaymentStatus(order.paymentStatus ?? order.paymentState ?? order.status)))
      .reduce((sum,order)=>sum+(Number(order.travelerCount)||1),0);
    const hasOrderStatus = paymentOrders.length > 0;
    const fallbackPaid = group.items.filter(item => paidStatuses.has(normalizePaymentStatus(item.paymentStatus ?? item.paymentState))).length;
    const fallbackPending = group.items.filter(item => pendingStatuses.has(normalizePaymentStatus(item.paymentStatus ?? item.paymentState))).length;
    const paid = hasOrderStatus ? paidPeople : fallbackPaid;
    const pending = hasOrderStatus ? pendingPeople : fallbackPending;
    const paySummary = paid || pending || hasOrderStatus
      ? `已付款 ${paid} 人${pending ? `／待處理 ${pending} 人` : ""}`
      : "尚無繳費狀態";
    const details = group.items.map(item => `
      <tr>
        <td><span class="reg-field-pill reg-name-pill">${escapeHTML(item.name)}</span></td>
        <td><span class="reg-field-pill reg-birthday-pill">${escapeHTML(item.birthDate)}</span></td>
        <td><span class="reg-field-pill reg-id-pill" style="color:#648F91!important;-webkit-text-fill-color:#648F91!important;background:#EAF2F1!important;background-color:#EAF2F1!important;border-color:#D6E6E4!important"><span class="id-mask" style="color:#648F91!important;-webkit-text-fill-color:#648F91!important;background:transparent!important">${escapeHTML(maskIdNumber(getRegistrationIdNumber(item)))}</span></span> <button type="button" class="admin-btn admin-btn-light reveal-id-btn" data-registration-id="${escapeHTML(item.registrationId || "")}" data-revealed="false">查看</button></td>
        <td><span class="reg-field-pill reg-phone-pill">${escapeHTML(item.phone)}</span></td>
        <td><span class="reg-field-pill reg-boarding1-pill">${escapeHTML(item.boarding1)}</span></td>
        <td><span class="reg-field-pill reg-boarding2-pill">${escapeHTML(item.boarding2)}</span></td>
        <td><span class="reg-field-pill reg-consent-pill">${escapeHTML(item.photoConsent)}</span></td>
        <td><span class="reg-field-pill reg-room-pill">${escapeHTML(item.room)}</span></td>
        <td class="registration-meal-cell"><span class="reg-field-pill reg-meal-pill">${escapeHTML(formatRegistrationMealText(item.meals || item.meal || "").replace(/\s*\n\s*/g, "；"))}</span></td>
      </tr>`).join("");
    if (!window.xiliRegistrationDetailsByGroup) window.xiliRegistrationDetailsByGroup = new Map();
    window.xiliRegistrationDetailsByGroup.set(id, {
      name: group.name,
      tableHtml: `<table class="registration-detail-table"><thead><tr><th>姓名</th><th>出生年月日</th><th>身分證字號</th><th>電話</th><th>上車點1</th><th>上車點2</th><th>入鏡</th><th>房型</th><th>餐食</th></tr></thead><tbody>${details || '<tr><td colspan="9" class="empty-data">此行程尚無報名名單</td></tr>'}</tbody></table>`
    });
    return `
      <tr class="registration-trip-summary">
        <td><div class="registration-trip-main"><span class="registration-trip-name">${escapeHTML(group.name)}</span></div></td>
        <td><span class="registration-count-pill">${people} 人</span></td>
        <td><span class="registration-status-pill">${escapeHTML(paySummary)}</span></td>
        <td><div class="registration-group-actions"><button type="button" class="registration-expand-btn" data-reg-open="${id}" aria-haspopup="dialog" aria-controls="registrationListModal">＋ 查看名單</button></div></td>
      </tr>`;
  }).join("");
}

function closeRegistrationListModal() {
  const overlay = document.getElementById("registrationListModal");
  if (!overlay) return;
  overlay.remove();
  document.body.classList.remove("registration-list-modal-open");
  const opener = window.__xiliRegistrationModalOpener;
  window.__xiliRegistrationModalOpener = null;
  if (opener && opener.isConnected) opener.focus({ preventScroll: true });
}

function openRegistrationListModal(groupId, opener) {
  const group = window.xiliRegistrationDetailsByGroup?.get(String(groupId));
  if (!group) {
    alert("目前找不到這個行程的報名名單，請先按「即時更新報名資料」。");
    return;
  }
  closeRegistrationListModal();
  const overlay = document.createElement("div");
  overlay.id = "registrationListModal";
  overlay.className = "registration-list-modal-overlay";
  overlay.setAttribute("role", "presentation");
  overlay.innerHTML = `
    <section class="registration-list-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="registrationListModalTitle" tabindex="-1">
      <header class="registration-list-modal-header">
        <div class="registration-list-modal-heading">
          <h2 id="registrationListModalTitle">報名名單</h2>
          <p>${escapeHTML(group.name)}</p>
        </div>
        <button type="button" class="registration-list-modal-close" data-reg-modal-close aria-label="關閉名單">×</button>
      </header>
      <div class="registration-list-modal-body">
        <div class="registration-list-modal-table-wrap">${group.tableHtml}</div>
      </div>
    </section>`;
  overlay.addEventListener("click", event => {
    if (event.target === overlay || event.target.closest("[data-reg-modal-close]")) closeRegistrationListModal();
  });
  document.body.appendChild(overlay);
  document.body.classList.add("registration-list-modal-open");
  window.__xiliRegistrationModalOpener = opener || null;
  requestAnimationFrame(() => overlay.querySelector(".registration-list-modal-close")?.focus({ preventScroll: true }));
}
window.xiliOpenRegistrationListModal = openRegistrationListModal;

function toggleRegistrationIdReveal(button) {
  const span = button.closest("td")?.querySelector(".id-mask");
  if (!span) return;
  if (button.dataset.revealed === "true") {
    span.textContent = "＊";
    button.textContent = "查看";
    button.dataset.revealed = "false";
    return;
  }
  const registrationId = button.dataset.registrationId || "";
  const record = registrationData.find(item => String(item.registrationId || "") === registrationId);
  const fullId = String(record?.idNumber || "").trim();
  if (!fullId) {
    span.textContent = "";
    button.textContent = "查看";
    button.dataset.revealed = "false";
    return;
  }
  span.textContent = fullId;
  button.textContent = "遮蔽";
  button.dataset.revealed = "true";
}

// 名單摘要按鈕開啟獨立彈出視窗；明細不再插入原本的報名表格。
document.addEventListener("click", event => {
  const openButton = event.target.closest("[data-reg-open]");
  if (openButton) {
    event.preventDefault();
    event.stopPropagation();
    openRegistrationListModal(openButton.dataset.regOpen, openButton);
    return;
  }
  const revealButton = event.target.closest(".reveal-id-btn");
  if (revealButton) {
    event.preventDefault();
    toggleRegistrationIdReveal(revealButton);
    return;
  }
  if (event.target.id === "registrationListModal") closeRegistrationListModal();
}, true);

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && document.getElementById("registrationListModal")) closeRegistrationListModal();
});

// =====================================================
// 繳費管理
// =====================================================

async function loadPayments() {
  paymentData = await apiPost({ action: "adminGetOrders", token: adminToken });
  renderPayments();
  if (Array.isArray(registrationData) && registrationData.length) renderRegistrations();
  renderDashboardTripList();
  renderDashboardRecentTrips();
}

const expandedPaymentTrips = new Set();
function renderPayments() {
  const root = document.getElementById("paymentsTableBody");
  if (!root) return;
  const tripFilter = document.getElementById("paymentTripFilter")?.value || "";
  const statusFilter = document.getElementById("paymentStatusFilter")?.value || "";
  const displayPaymentStatus = value => String(value || "").trim() === "部分付款" ? "待核帳" : String(value || "未設定");
  const rankByOrderId = new Map();
  const allGroups = new Map();
  (Array.isArray(paymentData) ? paymentData : []).forEach(item => {
    const key = String(item.tripId || item.tripName || "未指定行程");
    if (!allGroups.has(key)) allGroups.set(key, []);
    allGroups.get(key).push(item);
  });
  allGroups.forEach(group => {
    group.sort((a,b) => (Number(a.registrationNo)||Number.MAX_SAFE_INTEGER) - (Number(b.registrationNo)||Number.MAX_SAFE_INTEGER) || new Date(a.createdAt||0)-new Date(b.createdAt||0) || String(a.orderId||"").localeCompare(String(b.orderId||"")));
    group.forEach((item,index) => { const raw=Number(item.registrationNo); rankByOrderId.set(String(item.orderId), Number.isFinite(raw)&&raw>0?raw:index+1); });
  });
  const visibleGroups = [...allGroups.entries()].filter(([key,items]) => (!tripFilter || key===String(tripFilter)) && items.some(x => !statusFilter || displayPaymentStatus(x.paymentStatus)===statusFilter));
  if (!visibleGroups.length) { root.innerHTML = '<div class="admin-card empty-data">目前沒有符合條件的繳費資料</div>'; return; }
  root.innerHTML = visibleGroups.map(([key,items]) => {
    const visible = items.filter(x => !statusFilter || displayPaymentStatus(x.paymentStatus)===statusFilter);
    if (!visible.length) return "";
    const tripName = visible[0].tripName || items[0].tripName || "未命名行程";
    const pending = visible.filter(x => !["已結清","已取消"].includes(displayPaymentStatus(x.paymentStatus))).length;
    const paid = visible.filter(x => String(x.paymentStatus||"")==="已結清").length;
    const isOpen = expandedPaymentTrips.has(key);
    const rows = visible.map(x => `<tr>
      <td><strong class="payment-rank">第 ${rankByOrderId.get(String(x.orderId))||"—"} 順位</strong><br><small>${escapeHTML(x.orderId)}</small><br><small>報名：${escapeHTML(formatAdminDate(x.createdAt))}</small></td>
      <td>${escapeHTML(x.mainName)}（${Number(x.travelerCount)||0}人）<br><small>${escapeHTML(x.registrationStatus||"正取")}<br>${escapeHTML(x.paymentMethod||"未填付款方式")}｜座位：${escapeHTML(x.seatIds||"未選")}<br>${x.couponCode?`優惠券：${escapeHTML(x.couponCode)}`:"優惠券：未使用"}</small></td>
      <td>應繳 $${Number(x.amountDue||0).toLocaleString()}<br>實收 $${Number(x.amountPaid||0).toLocaleString()}</td>
      <td>${escapeHTML(displayPaymentStatus(x.paymentStatus))}<br><small>${escapeHTML(x.registrationStatus||"正取")}｜保留至：${escapeHTML(formatAdminDate(x.holdUntil))}</small></td>
      <td>${escapeHTML(formatAdminDate(x.paidAt))}</td>
      <td class="payment-actions">${x.paymentStatus!=="已結清"&&x.paymentStatus!=="已取消"?`<button class="admin-btn admin-btn-primary" data-pay="${escapeHTML(x.orderId)}">標記已結清</button><button class="admin-btn admin-btn-light" data-extend="${escapeHTML(x.orderId)}">延長24小時</button>`:""}${x.paymentStatus!=="已取消"?`<button class="admin-btn admin-btn-light" data-cancel="${escapeHTML(x.orderId)}">取消</button>`:""}</td></tr>`).join("");
    return `<article class="payment-trip-card ${isOpen?"is-expanded":""}" data-payment-trip="${escapeHTML(key)}">
      <button type="button" class="payment-trip-toggle" data-payment-toggle="${escapeHTML(key)}" aria-expanded="${isOpen}">
        <span class="payment-trip-name"><span class="payment-trip-chevron">${isOpen?"▾":"▸"}</span>${escapeHTML(tripName)}</span>
        <span class="payment-trip-meta"><span>共 ${visible.length} 筆報名</span><span class="payment-paid-count">已結清 ${paid}</span><span class="payment-pending-count">待處理 ${pending}</span></span>
      </button>
      ${isOpen?`<div class="payment-trip-content"><div class="admin-table-wrapper payment-table-wrapper"><table class="admin-table payment-detail-table"><thead><tr><th>報名順位／單號／報名時間</th><th>旅客姓名</th><th>應繳金額</th><th>繳費狀態</th><th>繳費日期</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div></div>`:""}
    </article>`;
  }).join("");
}
function formatAdminDate(value) { if(!value)return "—"; const d=new Date(value); return isNaN(d)?String(value):d.toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false}); }
document.getElementById("paymentsTableBody")?.addEventListener("click", async event => {
  const toggle = event.target.closest("[data-payment-toggle]");
  if (toggle) {
    const key = toggle.dataset.paymentToggle;
    if (expandedPaymentTrips.has(key)) expandedPaymentTrips.delete(key);
    else expandedPaymentTrips.add(key);
    renderPayments();
    return;
  }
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
        全部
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

document.getElementById("registrationSearch")?.addEventListener("change", renderRegistrations);
document.getElementById("registrationBoardingFilter")?.addEventListener("change", renderRegistrations);
document.getElementById("registrationTripStateFilter")?.addEventListener("change", renderRegistrations);
document.getElementById("registrationStatusFilter")?.addEventListener("change", renderRegistrations);
document.getElementById("registrationBirthdayFilter")?.addEventListener("change", renderRegistrations);
document.getElementById("registrationTripMonthFilter")?.addEventListener("change", renderRegistrations);
document.getElementById("registrationMealFilter")?.addEventListener("change", renderRegistrations);
document.getElementById("registrationSearch")?.addEventListener("input", renderRegistrations);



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
    const csvRows = [headers, ...rows.map(item => [item.tripName, item.name, item.birthDate, maskIdNumber(getRegistrationIdNumber(item)), item.phone, item.boarding1, item.boarding2, item.photoConsent, item.room])];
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
// =====================================================
// 前台文字設定（關於我們／報名須知）
// =====================================================
const DEFAULT_SITE_CONTENT_FOR_FORM = {
  about:{
    title:"🌸 關於囍莉旅遊",
    subtitle:"以喜悅為名，分享每一段值得收藏的旅程。",
    body:`# 囍莉旅遊
囍莉旅遊以「囍悅」為初衷，從台南出發，規劃輕鬆自在的旅程，陪伴旅客收藏沿途風景與相聚時光。

# 我們想帶給您的旅行
我們重視每一趟旅程的安全，也在乎您在這趟旅程的感受。希望共同創造出一段值得您回味的時光。

## 一個人出發，也能自在成行
希望您不要因為「找不到旅伴」而放棄旅行。一個人來，也不會尷尬；不用刻意融入，也能好好享受這趟旅程。一起看風景、一起聊天、一起笑，讓彼此成為旅途中美好的相遇。

## 少一點趕路，多一點旅行
不過度追求一天要走多少景點，我們更在意您有沒有真正享受這趟旅程。讓我們放慢腳步，看風景、享受美食，感受當地的人文風情。

## 不閉關，把旅遊的時間還給您
出來旅行，我們希望大家是真的來玩。不會塞滿一堆購物行程，不去教室「上課」；每個景點提早結束，就提早出發前往下一站。

## 團費清楚，讓旅途中少一份擔心
我們希望您報名之前就先知道：「這趟旅程，到底要花多少？」行程所需費用清楚說明，不用出門才在想：「會不會有其他隱藏費用要收？」費用透明，讓您安心出門、放心享受。

## 該退的，囍莉主動算、車上退
旅途中如果產生可退還的費用，如門票差額，囍莉旅遊會主動核算，確認後直接車上退現。

## 不只是帶您到景點，而是帶您真正認識它
大部分景點，都有冷冷親自帶隊、專業導覽。不是走馬看花，而是真正陪您走進去，看風景、聽故事，認識這個有意思的地方。讓您不只是「來過」，而是真的「感受過」。

## 替您留下當下
旅途中，囍莉旅遊會沿途幫大家拍照、製作影片，希望讓您留下的，不只是照片，而是那次旅程裡的笑容與回憶。

## 五年內新車為主
車輛以五年內新車為主，以每個座位都能充電為目標。讓您放心一路拍、盡情記錄，再也不怕玩到一半手機沒電。※短程接駁及旅遊旺季等遇車輛預約限制，車齡可能有所調整。

# 期待與您一起出發
囍莉旅遊｜LINE 諮詢：0909686339`
  },
  notice:{
    title:"報名須知",
    subtitle:"出發前先掌握付款、取消與旅遊提醒，讓每一趟旅程更安心。",
    body:`# 報名流程
四個步驟完成報名，記得在保留時間內完成繳費。

## 挑選喜歡的行程
確認行程內容、出發日期、價格及注意事項，再選擇適合自己的旅程。

## 填寫報名資料
依照報名表填寫每位旅客的資料，送出前請再次確認內容正確。

## 完成繳費
依行程公告的方式完成付款，以利保留報名名額。

## 加入右上角 LINE 確認資訊
加入 LINE，確認報名資料是否正確，以及是否已收到資料與繳費資訊。

# 繳費規定
請依各行程公告選擇付款方式。

# 取消與退費
報名前請先了解取消規則。

- 根據國內外定型化契約辦理。
- 出發當天取消訂單、集合逾時、因個人因素私自脫隊，及未通知不參加者，恕不退費。
- 取消達三次，將列入黑名單，不再受理報名。

# 旅遊期間須知
一起維護舒適、安全的旅遊品質。

- 為維護旅遊期間品質，請勿在活動中飲酒。
- 請遵守上車時間，請勿遲到，逾時不候。
- 請衡量自身狀況再進行報名。

# 第一次報名要知道
報名截止後與出發前，請留意以下時間安排。

- 活動截止日隔天會拉【臨時活動群】。
- 活動前兩天會發布當天資訊，如上車點及時間。
- 活動結束後可自行退出【臨時活動群】。`
  },
  faq:[],
  boarding:{title:"補充上車地點說明",subtitle:"各團集合安排請以行程公告為準。",body:""},
  tripNoticeItems:[
    {id:"trip-notice-1",text:"請確認出團日期及行程內容。",order:1},
    {id:"trip-notice-2",text:"報名資料請務必填寫正確。",order:2},
    {id:"trip-notice-3",text:"報名完成後，請加入 LINE 確認報名資料。",order:3},
    {id:"trip-notice-4",text:"如有任何疑問，歡迎透過 LINE 聯繫專人服務。",order:4}
  ]
};
let siteTripNoticeItems = [];
let siteFaqItems = [];
const SITE_FAQ_CATEGORIES = [
  ["signup", "報名相關"], ["payment", "繳費相關"], ["seating", "座位安排"],
  ["boarding", "上車地點"], ["trip", "行程與出團"], ["cancel", "取消與退費"]
];
function renderSiteTripNoticeItemsEditor() {
  const root = document.getElementById("siteTripNoticeItemsEditor");
  if (!root) return;
  if (!siteTripNoticeItems.length) {
    root.innerHTML = '<div class="site-faq-empty">目前沒有提醒項目。按「新增提醒項目」即可建立第一筆。</div>';
    return;
  }
  root.innerHTML = siteTripNoticeItems.map((item, index) => `
    <article class="site-trip-notice-row" data-site-trip-notice-row="${index}">
      <div class="site-trip-notice-row-index">${String(index + 1).padStart(2, "0")}</div>
      <label class="site-trip-notice-row-copy">提醒內容
        <input type="text" maxlength="300" data-site-trip-notice-text="${index}" value="${escapeHTML(item.text || "")}" placeholder="輸入要顯示在行程選擇區上方的提醒">
      </label>
      <div class="site-trip-notice-row-actions">
        <button type="button" class="site-trip-notice-move" data-site-trip-notice-up="${index}" ${index === 0 ? "disabled" : ""} aria-label="上移">↑</button>
        <button type="button" class="site-trip-notice-move" data-site-trip-notice-down="${index}" ${index === siteTripNoticeItems.length - 1 ? "disabled" : ""} aria-label="下移">↓</button>
        <button type="button" class="site-trip-notice-delete" data-site-trip-notice-delete="${index}">刪除</button>
      </div>
    </article>`).join("");
}
function addSiteTripNoticeItem() {
  siteTripNoticeItems.push({id:"trip-notice-" + Date.now() + "-" + Math.random().toString(36).slice(2,6), text:"", order:siteTripNoticeItems.length + 1});
  renderSiteTripNoticeItemsEditor();
  const inputs = document.querySelectorAll("#siteTripNoticeItemsEditor [data-site-trip-notice-text]");
  inputs[inputs.length - 1]?.focus();
}
document.getElementById("addSiteTripNoticeItemBtn")?.addEventListener("click", addSiteTripNoticeItem);
document.getElementById("siteTripNoticeItemsEditor")?.addEventListener("input", event => {
  const input = event.target.closest("[data-site-trip-notice-text]");
  if (!input) return;
  const index = Number(input.dataset.siteTripNoticeText);
  if (Number.isInteger(index) && siteTripNoticeItems[index]) siteTripNoticeItems[index].text = input.value;
});
document.getElementById("siteTripNoticeItemsEditor")?.addEventListener("click", event => {
  const del = event.target.closest("[data-site-trip-notice-delete]");
  const up = event.target.closest("[data-site-trip-notice-up]");
  const down = event.target.closest("[data-site-trip-notice-down]");
  if (del) {
    siteTripNoticeItems.splice(Number(del.dataset.siteTripNoticeDelete), 1);
  } else if (up) {
    const index = Number(up.dataset.siteTripNoticeUp);
    if (index > 0) [siteTripNoticeItems[index - 1], siteTripNoticeItems[index]] = [siteTripNoticeItems[index], siteTripNoticeItems[index - 1]];
  } else if (down) {
    const index = Number(down.dataset.siteTripNoticeDown);
    if (index >= 0 && index < siteTripNoticeItems.length - 1) [siteTripNoticeItems[index + 1], siteTripNoticeItems[index]] = [siteTripNoticeItems[index], siteTripNoticeItems[index + 1]];
  } else return;
  renderSiteTripNoticeItemsEditor();
});

function renderSiteFaqEditor() {
  const root = document.getElementById("siteFaqEditor");
  if (!root) return;
  if (!siteFaqItems.length) {
    root.innerHTML = '<div class="site-faq-empty">目前沒有新增問題。按「新增常見問題」即可建立第一筆。</div>';
    return;
  }
  root.innerHTML = siteFaqItems.map((item, index) => `
    <article class="site-faq-row" data-site-faq-row="${index}">
      <div class="site-faq-row-head"><strong>新增問題 ${index + 1}</strong><button type="button" class="site-faq-delete" data-site-faq-delete="${index}">刪除</button></div>
      <div class="site-faq-fields">
        <label>分類<select data-site-faq-category="${index}">${SITE_FAQ_CATEGORIES.map(([value,label]) => `<option value="${value}" ${item.category===value?"selected":""}>${label}</option>`).join("")}</select></label>
        <label class="site-faq-question">問題<input type="text" maxlength="240" data-site-faq-question="${index}" value="${escapeHTML(item.question||"")}" placeholder="輸入旅客常見問題"></label>
        <label class="site-faq-answer">答案<textarea rows="3" maxlength="5000" data-site-faq-answer="${index}" placeholder="輸入答案，可用空白行分段">${escapeHTML(item.answer||"")}</textarea></label>
      </div>
    </article>`).join("");
}
function fillSiteContentForm(data) {
  const about = data && data.about ? data.about : {};
  const notice = data && data.notice ? data.notice : {};
  const boarding = data && data.boarding ? data.boarding : {};
  const set = (id, value) => { const el = document.getElementById(id); if (el) el.value = value || ""; };
  set("siteAboutTitle", about.title);
  set("siteAboutSubtitle", about.subtitle);
  set("siteAboutBody", about.body);
  set("siteNoticeTitle", notice.title);
  set("siteNoticeSubtitle", notice.subtitle);
  set("siteNoticeBody", notice.body);
  set("siteBoardingTitle", boarding.title);
  set("siteBoardingSubtitle", boarding.subtitle);
  set("siteBoardingBody", boarding.body);
  const noticeItems = Array.isArray(data && data.tripNoticeItems) ? data.tripNoticeItems : DEFAULT_SITE_CONTENT_FOR_FORM.tripNoticeItems;
  siteTripNoticeItems = noticeItems.map((item,index)=>({
    id:String(item && item.id || `trip-notice-${index+1}`),
    text:String(typeof item === "string" ? item : (item && item.text) || ""),
    order:Number(item && item.order || index+1)
  }));
  renderSiteTripNoticeItemsEditor();
  siteFaqItems = Array.isArray(data && data.faq) ? data.faq.map((item,index)=>({
    id:String(item.id || `faq-${index+1}`),
    category:String(item.category || "signup"),
    question:String(item.question || ""),
    answer:String(item.answer || ""),
    order:Number(item.order || index+1)
  })) : [];
  renderSiteFaqEditor();
}
document.getElementById("addSiteFaqItemBtn")?.addEventListener("click", () => {
  siteFaqItems.push({id:"faq-" + Date.now() + "-" + Math.random().toString(36).slice(2,6), category:"signup", question:"", answer:"", order:siteFaqItems.length+1});
  renderSiteFaqEditor();
  const last = document.querySelector('#siteFaqEditor [data-site-faq-question]:last-of-type');
  last?.focus();
});
document.getElementById("siteFaqEditor")?.addEventListener("click", event => {
  const button = event.target.closest("[data-site-faq-delete]");
  if (!button) return;
  siteFaqItems.splice(Number(button.dataset.siteFaqDelete), 1);
  renderSiteFaqEditor();
});
document.getElementById("siteFaqEditor")?.addEventListener("input", event => {
  const target = event.target;
  const index = Number(target.dataset.siteFaqQuestion ?? target.dataset.siteFaqAnswer ?? target.dataset.siteFaqCategory);
  if (!Number.isInteger(index) || !siteFaqItems[index]) return;
  if (target.matches("[data-site-faq-question]")) siteFaqItems[index].question = target.value;
  if (target.matches("[data-site-faq-answer]")) siteFaqItems[index].answer = target.value;
  if (target.matches("[data-site-faq-category]")) siteFaqItems[index].category = target.value;
});
document.getElementById("siteFaqEditor")?.addEventListener("change", event => {
  const target = event.target;
  if (!target.matches("[data-site-faq-category]")) return;
  const index = Number(target.dataset.siteFaqCategory);
  if (siteFaqItems[index]) siteFaqItems[index].category = target.value;
});
async function loadSiteContentForm() {
  const status = document.getElementById("siteContentStatus");
  try {
    const data = await apiGet("siteContent");
    const value = data && data.configured ? data : DEFAULT_SITE_CONTENT_FOR_FORM;
    fillSiteContentForm(value);
    if (status) status.textContent = data && data.configured
      ? "已載入已儲存的前台文字設定。"
      : "目前尚未建立自訂文字；已帶入現有頁面內容作為初始稿，修改後按儲存即可啟用後台編輯。";
  } catch (error) {
    if (status) status.textContent = "讀取失敗：" + (error?.message || "請稍後重試");
  }
}
document.getElementById("saveSiteContentBtn")?.addEventListener("click", async event => {
  const button = event.currentTarget;
  const status = document.getElementById("siteContentStatus");
  if (button.disabled) return;
  button.disabled = true;
  if (status) status.textContent = "正在儲存至 GitHub…";
  try {
    const payload = {
      action:"adminSaveSiteContent", token:adminToken,
      about:{
        title:document.getElementById("siteAboutTitle")?.value || "",
        subtitle:document.getElementById("siteAboutSubtitle")?.value || "",
        body:document.getElementById("siteAboutBody")?.value || ""
      },
      notice:{
        title:document.getElementById("siteNoticeTitle")?.value || "",
        subtitle:document.getElementById("siteNoticeSubtitle")?.value || "",
        body:document.getElementById("siteNoticeBody")?.value || ""
      },
      faq:siteFaqItems.map((item,index)=>({id:item.id,category:item.category,question:item.question,answer:item.answer,order:index+1})),
      tripNoticeItems:siteTripNoticeItems.map((item,index)=>({id:item.id,text:item.text,order:index+1})).filter(item=>item.text.trim()),
      boarding:{
        title:document.getElementById("siteBoardingTitle")?.value || "",
        subtitle:document.getElementById("siteBoardingSubtitle")?.value || "",
        body:document.getElementById("siteBoardingBody")?.value || ""
      }
    };
    const saved = await apiPost(payload);
    fillSiteContentForm(saved.data || payload);
    if (status) status.textContent = "已儲存；前台重新整理後會顯示新內容。";
  } catch (error) {
    if (status) status.textContent = "儲存失敗：" + (error?.message || "請稍後再試");
  } finally { button.disabled = false; }
});
loadSiteContentForm();


// =====================================================
// 旅遊相簿管理：先列相簿，點選後管理照片／影片
// =====================================================
let homePhotoItems = [];
let activeHomeAlbumName = "";
let homeAlbumModal = null;

function homeAlbumKey(value) {
  return String(value || "未分類回憶").trim().toLocaleLowerCase();
}
function getHomeAlbums() {
  const groups = new Map();
  homePhotoItems.forEach((item, index) => {
    const name = String(item.albumName || "未分類回憶").trim() || "未分類回憶";
    const key = homeAlbumKey(name);
    if (!groups.has(key)) groups.set(key, {key, name, items:[]});
    groups.get(key).items.push({...item, _index:index});
  });
  return [...groups.values()].sort((a,b) => a.name.localeCompare(b.name, "zh-Hant"));
}
function renderHomePhotoPreview() {
  const root = document.getElementById("homePhotoPreview");
  if (!root) return;
  const albums = getHomeAlbums();
  const photoCount = homePhotoItems.filter(x => x.type !== "video").length;
  const videoCount = homePhotoItems.filter(x => x.type === "video").length;
  const featuredCount = homePhotoItems.filter(x => x.featured === true).length;
  const heading = `<div class="home-album-summary"><strong>${albums.length} 本相簿</strong><span>${photoCount} 張照片</span><span>${videoCount} 部影片</span><span>首頁精選 ${featuredCount}／6</span></div>`;
  const cards = albums.map(album => {
    const coverItem = album.items.find(x => x.albumCover === true) || album.items[0];
    let cover = "";
    if (coverItem && coverItem.type === "video") {
      cover = coverItem.poster
        ? `<img src="${escapeHTML(coverItem.poster)}" alt="" loading="lazy">`
        : `<div class="home-album-video-cover"><span>▶</span><small>影片相簿</small></div>`;
    } else if (coverItem) {
      cover = `<img src="${escapeHTML(coverItem.url)}" alt="${escapeHTML(album.name)}" loading="lazy">`;
    } else {
      cover = `<div class="home-album-empty-cover">✿</div>`;
    }
    return `<button type="button" class="home-album-card" data-open-home-album="${escapeHTML(album.name)}">
      <span class="home-album-cover">${cover}<span class="home-album-cover-count">${album.items.length} 項媒體</span></span>
      <strong>${escapeHTML(album.name)}</strong>
      <small>${album.items.filter(x=>x.type!=="video").length} 張照片・${album.items.filter(x=>x.type==="video").length} 部影片</small>
      <span class="home-album-open">管理相簿　›</span>
    </button>`;
  }).join("");
  root.innerHTML = heading + (cards || '<div class="home-album-empty-state">目前尚無相簿，請先新增照片或影片。</div>');
  root.querySelectorAll("img").forEach(img => img.addEventListener("error", () => {
    img.replaceWith(Object.assign(document.createElement("span"), {className:"home-album-empty-cover", textContent:"✿"}));
  }));
}
async function loadHomePhotos() {
  try {
    const data = await apiGet("homePhotos");
    const raw = Array.isArray(data) ? data : [];
    const hasSavedFeatured = raw.some(x => Object.prototype.hasOwnProperty.call(x, "featured"));
    homePhotoItems = raw.map((x,i) => ({
      ...x,
      type: x.type === "video" ? "video" : "image",
      name: x.name || x.alt || "",
      albumName: String(x.albumName || x.album || "未分類回憶"),
      featured: hasSavedFeatured ? x.featured === true : i < 6,
      albumCover: x.albumCover === true
    }));
    // 相容舊相簿：每本相簿若尚未指定封面，預設使用第一項。
    getHomeAlbums().forEach(album => {
      if (!album.items.some(x => x.albumCover)) {
        const first = homePhotoItems.find(x => homeAlbumKey(x.albumName) === album.key);
        if (first) first.albumCover = true;
      }
    });
    renderHomePhotoPreview();
  } catch (error) {
    const root = document.getElementById("homePhotoPreview");
    if (root) root.innerHTML = `<div class="home-album-empty-state">讀取相簿失敗：${escapeHTML(error?.message || "請重新整理")}</div>`;
  }
}
async function saveHomePhotoManifest(statusText) {
  const status = document.getElementById("homePhotoStatus");
  const payload = homePhotoItems.map(item => ({
    ...item,
    name:String(item.name || item.alt || "").trim(),
    albumName:String(item.albumName || "未分類回憶").trim() || "未分類回憶"
  }));
  const saved = await apiPost({action:"adminSaveHomePhotos", token:adminToken, photos:payload});
  homePhotoItems = payload;
  renderHomePhotoPreview();
  if (status) status.textContent = statusText || `已儲存 ${saved?.count ?? homePhotoItems.length} 項媒體。`;
  return saved;
}
function closeHomeAlbumModal() {
  if (homeAlbumModal) homeAlbumModal.remove();
  homeAlbumModal = null;
}
function renderHomeAlbumModal(albumName) {
  closeHomeAlbumModal();
  activeHomeAlbumName = albumName;
  const group = getHomeAlbums().find(x => x.key === homeAlbumKey(albumName));
  if (!group) return;
  const modal = document.createElement("div");
  modal.className = "home-album-modal";
  modal.innerHTML = `
    <div class="home-album-dialog" role="dialog" aria-modal="true" aria-label="${escapeHTML(group.name)}相簿管理">
      <header class="home-album-dialog-head">
        <div><small>ALBUM MANAGEMENT</small><h3>${escapeHTML(group.name)}</h3><p>${group.items.length} 項照片／影片</p></div>
        <button type="button" class="home-album-close" data-close-home-album aria-label="關閉">×</button>
      </header>
      <div class="home-album-rename-row">
        <label>相簿名稱</label><input type="text" id="homeAlbumRenameInput" maxlength="60" value="${escapeHTML(group.name)}">
        <button type="button" class="admin-btn admin-btn-light" data-save-home-album-name>儲存名稱</button>
      </div>
      <div class="home-album-media-grid">
        ${group.items.map(item => `
          <article class="home-album-media-card" data-home-media-url="${escapeHTML(item.url)}">
            <div class="home-album-media-thumb">
              ${item.type === "video"
                ? (item.poster ? `<img src="${escapeHTML(item.poster)}" alt="" loading="lazy">` : `<video src="${escapeHTML(item.url)}" muted playsinline preload="metadata"></video>`)
                : `<img src="${escapeHTML(item.url)}" alt="" loading="lazy">`}
              ${item.albumCover ? '<span class="home-media-cover-badge">相簿封面</span>' : ""}
              ${item.featured ? '<span class="home-media-featured-badge">首頁精選</span>' : ""}
            </div>
            <label>顯示名稱<input type="text" maxlength="60" data-home-media-name value="${escapeHTML(item.name || "")}"></label>
            <div class="home-album-media-actions">
              <button type="button" data-set-home-cover="${escapeHTML(item.url)}">設為封面</button>
              <label class="home-media-featured-label"><input type="checkbox" data-home-featured-url="${escapeHTML(item.url)}" ${item.featured ? "checked" : ""}>首頁精選</label>
              <button type="button" class="danger" data-delete-home-media="${escapeHTML(item.url)}">刪除媒體</button>
            </div>
          </article>`).join("")}
      </div>
      <footer class="home-album-dialog-footer">
        <button type="button" class="admin-btn admin-btn-primary" data-save-home-album-items>儲存相簿內容</button>
        <span id="homeAlbumModalStatus" role="status"></span>
      </footer>
    </div>`;
  modal.addEventListener("click", event => {
    if (event.target === modal || event.target.closest("[data-close-home-album]")) closeHomeAlbumModal();
  });
  document.body.appendChild(modal);
  homeAlbumModal = modal;
  modal.querySelectorAll(".home-album-media-thumb img").forEach(img => {
    img.addEventListener("error", () => img.replaceWith(Object.assign(document.createElement("span"), {className:"home-album-empty-cover", textContent:"✿"})));
  });
}
async function deleteHomeMediaByUrl(url, label) {
  const status = document.getElementById("homePhotoStatus");
  const item = homePhotoItems.find(x => x.url === url);
  if (!item) return;
  const name = label || item.name || (item.type === "video" ? "這支影片" : "這張照片");
  if (!confirm(`確定刪除「${name}」？\n這會同步從 GitHub assets/home/ 與所有相簿清單移除，無法復原。`)) return;
  if (status) status.textContent = "正在從 GitHub 刪除媒體…";
  try {
    const result = await apiPost({action:"adminDeleteHomeMedia", token:adminToken, url:url});
    homePhotoItems = homePhotoItems.filter(x => x.url !== url);
    renderHomePhotoPreview();
    if (homeAlbumModal) renderHomeAlbumModal(activeHomeAlbumName);
    if (status) status.textContent = result.fileDeleted
      ? "媒體及 GitHub 實體檔案已刪除。"
      : "已從相簿清單移除；外部影片網址不會刪除來源網站檔案。";
  } catch (error) {
    if (status) status.textContent = "刪除失敗，原檔案已保留：" + (error?.message || "請稍後重試");
  }
}

document.getElementById("homePhotoPreview")?.addEventListener("click", event => {
  const card = event.target.closest("[data-open-home-album]");
  if (card) renderHomeAlbumModal(card.dataset.openHomeAlbum);
});
document.addEventListener("click", async event => {
  if (event.target.closest("[data-close-home-album]")) { closeHomeAlbumModal(); return; }
  const coverBtn = event.target.closest("[data-set-home-cover]");
  if (coverBtn) {
    const url = coverBtn.dataset.setHomeCover;
    const item = homePhotoItems.find(x => x.url === url);
    if (!item) return;
    homePhotoItems.forEach(x => { if (homeAlbumKey(x.albumName) === homeAlbumKey(item.albumName)) x.albumCover = x.url === url; });
    try {
      await saveHomePhotoManifest("已更新相簿封面。");
      renderHomeAlbumModal(item.albumName);
    } catch (error) {
      const status = document.getElementById("homeAlbumModalStatus");
      if (status) status.textContent = "封面儲存失敗：" + (error?.message || "請重試");
    }
    return;
  }
  const delBtn = event.target.closest("[data-delete-home-media]");
  if (delBtn) { await deleteHomeMediaByUrl(delBtn.dataset.deleteHomeMedia); return; }

  const saveNameBtn = event.target.closest("[data-save-home-album-name]");
  if (saveNameBtn) {
    const newName = String(document.getElementById("homeAlbumRenameInput")?.value || "").trim();
    if (!newName) { alert("相簿名稱不可空白"); return; }
    const oldKey = homeAlbumKey(activeHomeAlbumName);
    homePhotoItems.forEach(item => { if (homeAlbumKey(item.albumName) === oldKey) item.albumName = newName; });
    activeHomeAlbumName = newName;
    try {
      await saveHomePhotoManifest("已更新相簿名稱。");
      renderHomeAlbumModal(newName);
    } catch (error) { alert("相簿名稱儲存失敗：" + (error?.message || "請重試")); }
    return;
  }

  const saveItemsBtn = event.target.closest("[data-save-home-album-items]");
  if (saveItemsBtn) {
    const modal = homeAlbumModal;
    if (!modal) return;
    modal.querySelectorAll("[data-home-media-name]").forEach(input => {
      const url = input.closest("[data-home-media-url]")?.dataset.homeMediaUrl;
      const item = homePhotoItems.find(x => x.url === url);
      if (item) item.name = input.value;
    });
    try {
      await saveHomePhotoManifest("已儲存相簿媒體名稱。");
      renderHomeAlbumModal(activeHomeAlbumName);
    } catch (error) {
      const status = document.getElementById("homeAlbumModalStatus");
      if (status) status.textContent = "儲存失敗：" + (error?.message || "請重試");
    }
  }
});
document.addEventListener("change", async event => {
  const checkbox = event.target.closest("[data-home-featured-url]");
  if (!checkbox) return;
  const url = checkbox.dataset.homeFeaturedUrl;
  const item = homePhotoItems.find(x => x.url === url);
  if (!item) return;
  if (checkbox.checked) {
    const count = homePhotoItems.filter(x => x.featured).length;
    if (count >= 6) {
      checkbox.checked = false;
      alert("首頁展示固定六格，最多只能選 6 項。");
      return;
    }
    item.featured = true;
    try {
      await saveHomePhotoManifest("已加入首頁精選。");
      renderHomeAlbumModal(activeHomeAlbumName);
    } catch (error) {
      item.featured = false;
      checkbox.checked = false;
      const status = document.getElementById("homeAlbumModalStatus");
      if (status) status.textContent = "設定首頁精選失敗：" + (error?.message || "請重試");
    }
  } else {
    // 使用者取消首頁精選即依需求刪除該媒體，避免 GitHub assets 持續累積。
    await deleteHomeMediaByUrl(url, "已取消首頁精選的媒體");
    if (homeAlbumModal) renderHomeAlbumModal(activeHomeAlbumName);
  }
});

document.getElementById("addHomeVideoBtn")?.addEventListener("click", () => {
  const input = document.getElementById("homeVideoUrl");
  const nameInput = document.getElementById("homeVideoName");
  const url = String(input?.value || "").trim();
  if (!/^https:\/\//i.test(url) || !(/\.(mp4|webm|ogg)(?:[?#].*)?$/i.test(url) || /(youtube\.com|youtu\.be|vimeo\.com)/i.test(url))) {
    alert("請輸入支援的 HTTPS MP4／WebM／Ogg／YouTube／Vimeo 影片網址");
    return;
  }
  const name = String(nameInput?.value || "").trim() || "旅途短影片";
  const albumName = String(document.getElementById("homeAlbumName")?.value || "").trim() || "未分類回憶";
  homePhotoItems.push({type:"video", url:url, name:name, alt:name, albumName:albumName, featured:false, albumCover:!homePhotoItems.some(x=>homeAlbumKey(x.albumName)===homeAlbumKey(albumName))});
  if (input) input.value = "";
  if (nameInput) nameInput.value = "";
  renderHomePhotoPreview();
});

document.getElementById("saveHomePhotosBtn")?.addEventListener("click", async event => {
  const button = event.currentTarget;
  const status = document.getElementById("homePhotoStatus");
  const photoInput = document.getElementById("homePhotoFiles");
  const videoInput = document.getElementById("homeVideoFiles");
  const files = [...(photoInput?.files || [])];
  const videoFiles = [...(videoInput?.files || [])];
  const uploadAlbumName = String(document.getElementById("homeAlbumName")?.value || "").trim() || "未分類回憶";
  button.disabled = true;
  if (status) status.textContent = "正在上傳照片／影片…";
  const uploadedUrls = [];
  try {
    for (const file of files) {
      if (!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("照片僅支援 JPG、PNG、WebP");
      if (file.size > 30 * 1024 * 1024) throw new Error("單張照片不可超過 30MB");
      const dataUrl = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(file); });
      const uploaded = await apiPost({action:"adminUploadHomePhoto", token:adminToken, fileName:file.name, mimeType:file.type, data:String(dataUrl).split(",")[1]});
      const name = file.name.replace(/\.[^.]+$/, "");
      uploadedUrls.push(uploaded.url);
      const firstInAlbum = !homePhotoItems.some(x => homeAlbumKey(x.albumName) === homeAlbumKey(uploadAlbumName));
      homePhotoItems.push({type:"image", url:uploaded.url, name:name, alt:name, albumName:uploadAlbumName, featured:false, albumCover:firstInAlbum});
    }
    for (const file of videoFiles) {
      if (!["video/mp4","video/webm","video/ogg","application/ogg"].includes(file.type)) throw new Error("短影片僅支援 MP4、WebM、Ogg");
      if (file.size > 30 * 1024 * 1024) throw new Error("單支影片不可超過 30MB");
      const dataUrl = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(file); });
      const uploaded = await apiPost({action:"adminUploadHomeVideo", token:adminToken, fileName:file.name, mimeType:file.type, data:String(dataUrl).split(",")[1]});
      const name = file.name.replace(/\.[^.]+$/, "");
      uploadedUrls.push(uploaded.url);
      const firstInAlbum = !homePhotoItems.some(x => homeAlbumKey(x.albumName) === homeAlbumKey(uploadAlbumName));
      homePhotoItems.push({type:"video", url:uploaded.url, name:name, alt:name, albumName:uploadAlbumName, featured:false, albumCover:firstInAlbum});
    }
    await saveHomePhotoManifest(`已上傳並儲存 ${files.length} 張照片、${videoFiles.length} 部影片。`);
    if (photoInput) photoInput.value = "";
    if (videoInput) videoInput.value = "";
  } catch (error) {
    // 若批次中途失敗，清理剛上傳但尚未寫入清單的檔案，避免孤兒檔留在 assets。
    for (const url of uploadedUrls) {
      try { await apiPost({action:"adminDeleteHomeMedia", token:adminToken, url:url}); } catch (_) {}
    }
    homePhotoItems = homePhotoItems.filter(x => !uploadedUrls.includes(x.url));
    if (status) status.textContent = "上傳／儲存失敗：" + (error?.message || "請稍後重試");
  } finally {
    button.disabled = false;
    renderHomePhotoPreview();
  }
});

loadHomePhotos();


// =====================================================
// 社群聯絡服務管理：可新增多筆 LINE／FB／IG／Threads
// =====================================================
const XILI_SOCIAL_TYPES = ["line","facebook","instagram","threads"];
const XILI_SOCIAL_TYPE_LABELS = {line:"LINE", facebook:"Facebook", instagram:"Instagram", threads:"Threads"};
let socialContactItems = [];

function socialQrPreviewMarkup(url) {
  return url ? `<img src="${escapeHTML(url)}" alt="QR Code 預覽" loading="lazy">` : "尚未設定 QR Code";
}
function renderSocialContacts() {
  const root = document.getElementById("socialContactsEditor");
  if (!root) return;
  if (!socialContactItems.length) {
    root.innerHTML = '<div class="social-contact-empty">目前尚未新增社群聯絡服務。</div>';
    return;
  }
  root.innerHTML = socialContactItems.map((item,index) => `
    <article class="social-contact-row" data-social-row="${index}">
      <div class="social-contact-row-head">
        <strong>聯絡服務 ${index+1}</strong>
        <div class="social-contact-row-actions">
          <button type="button" data-social-move="-1" data-social-index="${index}" ${index===0?"disabled":""}>↑</button>
          <button type="button" data-social-move="1" data-social-index="${index}" ${index===socialContactItems.length-1?"disabled":""}>↓</button>
          <button type="button" class="danger" data-social-remove="${index}">刪除</button>
        </div>
      </div>
      <div class="social-contact-fields">
        <label>平台圖示<select data-social-platform="${index}">
          ${XILI_SOCIAL_TYPES.map(type=>`<option value="${type}" ${item.platform===type?"selected":""}>${XILI_SOCIAL_TYPE_LABELS[type]}</option>`).join("")}
        </select></label>
        <label>顯示名稱<input type="text" maxlength="40" data-social-label="${index}" value="${escapeHTML(item.label||"")}"></label>
        <label class="wide">聯絡連結<input type="url" data-social-url="${index}" value="${escapeHTML(item.url||"")}" placeholder="https://..."></label>
        <label class="wide">QR Code 圖片（JPG／PNG／WebP，5MB 內）<input type="file" accept="image/jpeg,image/png,image/webp" data-social-qr-file="${index}"></label>
      </div>
      <div class="social-contact-qr" data-social-qr-preview="${index}">${socialQrPreviewMarkup(item.qrUrl)}</div>
    </article>`).join("");
}
async function loadSocialSettings() {
  const status = document.getElementById("socialSettingsStatus");
  try {
    const data = await apiGet("siteSocials");
    socialContactItems = Array.isArray(data?.items) ? data.items.map((x,i)=>({
      id:String(x.id || `social-${i+1}`), platform:String(x.platform||"line"),
      label:String(x.label || XILI_SOCIAL_TYPE_LABELS[x.platform] || "LINE"),
      url:String(x.url||""), qrUrl:String(x.qrUrl||""), enabled:x.enabled !== false
    })) : XILI_SOCIAL_TYPES.map(type => data?.[type] && (data[type].url || data[type].qrUrl)
      ? ({id:type+"-legacy",platform:type,label:XILI_SOCIAL_TYPE_LABELS[type],url:data[type].url||"",qrUrl:data[type].qrUrl||"",enabled:true}) : null).filter(Boolean);
    renderSocialContacts();
    if (status) status.textContent = `已載入 ${socialContactItems.length} 筆聯絡服務。`;
  } catch (error) {
    if (status) status.textContent = "讀取社群設定失敗：" + (error?.message || "請重新整理後再試");
    renderSocialContacts();
  }
}
document.getElementById("addSocialContactBtn")?.addEventListener("click", () => {
  const count = socialContactItems.filter(x => x.platform === "line").length;
  socialContactItems.push({
    id:"social-" + Date.now() + "-" + Math.random().toString(36).slice(2,7),
    platform:"line", label:`LINE 聯繫服務${count ? " " + (count+1) : ""}`,
    url:"", qrUrl:"", enabled:true
  });
  renderSocialContacts();
});
document.getElementById("socialContactsEditor")?.addEventListener("click", event => {
  const remove = event.target.closest("[data-social-remove]");
  if (remove) {
    socialContactItems.splice(Number(remove.dataset.socialRemove),1);
    renderSocialContacts();
    return;
  }
  const move = event.target.closest("[data-social-move]");
  if (move) {
    const index = Number(move.dataset.socialIndex), next = index + Number(move.dataset.socialMove);
    if (next < 0 || next >= socialContactItems.length) return;
    const [item] = socialContactItems.splice(index,1);
    socialContactItems.splice(next,0,item);
    renderSocialContacts();
  }
});
document.getElementById("socialContactsEditor")?.addEventListener("input", event => {
  const platform = event.target.closest("[data-social-platform]");
  const label = event.target.closest("[data-social-label]");
  const url = event.target.closest("[data-social-url]");
  if (platform) socialContactItems[Number(platform.dataset.socialPlatform)].platform = platform.value;
  if (label) socialContactItems[Number(label.dataset.socialLabel)].label = label.value;
  if (url) socialContactItems[Number(url.dataset.socialUrl)].url = url.value;
});
document.getElementById("saveSocialSettingsBtn")?.addEventListener("click", async event => {
  const button = event.currentTarget, status = document.getElementById("socialSettingsStatus");
  if (button.disabled) return;
  button.disabled = true;
  if (status) status.textContent = "正在上傳 QR Code 並儲存聯絡服務…";
  try {
    const rows = [...document.querySelectorAll("#socialContactsEditor .social-contact-row")];
    for (const row of rows) {
      const index = Number(row.dataset.socialRow);
      const platform = row.querySelector("[data-social-platform]")?.value || socialContactItems[index].platform;
      const file = row.querySelector("[data-social-qr-file]")?.files?.[0];
      if (file) {
        if (!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("QR Code 僅支援 JPG、PNG、WebP");
        if (file.size > 5*1024*1024) throw new Error("QR Code 圖片不可超過 5MB");
        const dataUrl = await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
        const uploaded = await apiPost({action:"adminUploadSocialQr",token:adminToken,platform:platform,fileName:file.name,mimeType:file.type,data:String(dataUrl).split(",")[1]});
        socialContactItems[index].qrUrl = String(uploaded.url || "");
      }
    }
    socialContactItems = socialContactItems.map((item,index)=>({
      ...item,
      platform:String(document.querySelector(`[data-social-platform="${index}"]`)?.value || item.platform),
      label:String(document.querySelector(`[data-social-label="${index}"]`)?.value || item.label).trim(),
      url:String(document.querySelector(`[data-social-url="${index}"]`)?.value || "").trim(),
      order:index, enabled:true
    }));
    const saved = await apiPost({action:"adminSaveSocialSettings",token:adminToken,items:socialContactItems});
    socialContactItems = Array.isArray(saved.items) ? saved.items : socialContactItems;
    renderSocialContacts();
    if (status) status.textContent = saved.warnings?.length ? "已儲存；" + saved.warnings.join("；") : `已儲存 ${socialContactItems.length} 筆聯絡服務，前台重新整理後套用。`;
  } catch (error) {
    if (status) status.textContent = "儲存失敗：" + (error?.message || "請稍後重試");
  } finally { button.disabled = false; }
});
loadSocialSettings();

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
      <img class="login-artwork" src="login-cover.png?v=20261126-user-login-cover-final" alt="囍莉旅遊旅遊報名系統工作人員登入" draggable="false">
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
}

// =====================================================
// 初始化
// =====================================================

closeTripFormEditor();

// 登入前不載入任何後台資料
initializeAdminLock();

// 行程人數自動同步：管理後台開啟時每 15 秒更新一次，不需手動按即時更新。
setInterval(() => {
  if (document.visibilityState === "visible") refreshTripRegistrationCountsInBackground(true);
}, 2000);
window.addEventListener("focus", () => refreshTripRegistrationCountsInBackground(true));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshTripRegistrationCountsInBackground(true); });

;