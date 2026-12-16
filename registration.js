/* =====================================================
   囍莉旅遊｜報名系統
===================================================== */

const registrationParams = new URLSearchParams(window.location.search);
const selectedTripId = registrationParams.get("trip");
let selectedTrip = null;
let selectedSeatIds = [];
let lastSeatStatus = [];
let seatMutationQueue = Promise.resolve();
let seatSelectionRevision = 0;
const SEAT_IDS = [
  "1-1","1-2","1-3","1-4","2-1","2-2","2-3","2-4","3-1","3-2","3-3","3-4","4-1","4-2","4-3","4-4","5-1","5-2","5-3","5-4","6-1","6-2","7-1","7-2","8-1","8-2","9-1","9-2","9-3","9-4","10-1","10-2","10-3","10-4","11-1","11-2","11-3","11-4","12-1","12-2","12-3","12-4","12-5"
];
function renderSeatMap(occupied) {
  const root = document.getElementById("seatMap");
  if (!root) return;
  const normalizedStatus = x => String(x?.status || "").trim().toLowerCase();
  const fleet = Array.isArray(selectedTrip?.vehicleConfigs) ? selectedTrip.vehicleConfigs : [];
  if (fleet.length) {
    const statuses = new Map((occupied || []).map(x=>[String(x.seatId),x]));
    root.innerHTML = fleet.map((vehicle,index)=>{
      const name=String(vehicle.name||`第${index+1}車`);
      // 每台車固定顯示完整 43 格座位圖；乘客人數只限制可選數量，不縮小座位圖。
      const visualCount=SEAT_IDS.length;
      const cells=SEAT_IDS.slice(0,visualCount).map((displayId,n)=>{
        const id=`V${index+1}-${n+1}`;const status=statuses.get(id);const st=normalizedStatus(status);
        const staff=st==="staff"||st==="staff-only";const confirmed=["confirmed","paid","已付款","已結清"].includes(st);
        const pending=["pending","held","reserved","unpaid","待付款","保留中"].includes(st);
        const ownPending=pending&&status?.mine;const chosen=selectedSeatIds.includes(id)&&!(hasSubmittedOrder&&ownPending);
        const disabled=!selectedTrip||staff||((confirmed||pending)&&!status?.mine);
        const cls=["fleet-seat","seat-layout-button",staff?"staff-only":"",confirmed?"taken":"",pending&&!chosen?"pending":"",chosen?"selected":""].filter(Boolean).join(" ");
        const label=staff?"工作人員位":confirmed?"已付款":pending?"保留中":displayId;
        const [rowText,colText]=displayId.split("-");const row=Number(rowText),col=Number(colText);
        let gridCol=col<=2?col:col===5?3:col===3?4:5;
        let gridRow=col<=2?(row<=7?row:row+1):row+2;
        if(displayId==="12-5"){gridCol=3;gridRow=14;}
        return `<button type="button" data-seat="${id}" class="${cls}" style="grid-column:${gridCol};grid-row:${gridRow}" ${disabled?"disabled":""} title="${label}">${displayId}</button>`;
      }).join("");
      const doors='<div class="door front" style="grid-column:4 / span 2;grid-row:1 / span 2">前門</div><div class="door safety" style="grid-column:1 / span 2;grid-row:10 / span 2">安全門</div><div class="door middle" style="grid-column:4 / span 2;grid-row:8 / span 3">中門</div><div class="aisle" style="grid-column:3;grid-row:1 / span 13">走道</div>';
      return `<section class="registration-fleet"><h4>${name} <small>${visualCount} 個座位</small></h4><div class="registration-fleet-grid seat-layout-grid">${doors}${cells}</div></section>`;
    }).join("");
    root.querySelectorAll('button[data-seat]').forEach(btn=>btn.addEventListener('click',()=>{
      const id=btn.dataset.seat;if(btn.disabled)return;
      if(selectedSeatIds.includes(id))selectedSeatIds=selectedSeatIds.filter(x=>x!==id);
      else if(selectedSeatIds.length<Number(peopleCountSelect.value||1))selectedSeatIds=[...selectedSeatIds,id];
      else selectedSeatIds=[...selectedSeatIds.slice(0,-1),id];
      renderSeatMap(lastSeatStatus);saveRegistrationDraft();refreshSeatSelection();
    }));
    refreshSeatSelection();return;
  }
  const visibleOccupied = (occupied || []).filter(x => {
    const ownPending = x?.mine && ["pending", "held", "reserved", "unpaid", "待付款", "保留中"].includes(normalizedStatus(x));
    return !ownPending || hasSubmittedOrder || selectedSeatIds.includes(String(x.seatId));
  });
  const isPendingStatus = x => ["pending", "held", "reserved", "unpaid", "待付款", "保留中"].includes(normalizedStatus(x));
  const isConfirmedStatus = x => ["confirmed", "paid", "已付款", "已結清"].includes(normalizedStatus(x));
  const isStaffStatus = x => ["staff", "staff-only", "工作人員專用"].includes(normalizedStatus(x));
  const unavailable = new Set(visibleOccupied.filter(x => (isPendingStatus(x) || isConfirmedStatus(x)) && !x.mine).map(x => String(x.seatId)));
  const pendingSeats = new Set(visibleOccupied.filter(isPendingStatus).map(x => String(x.seatId)));
  const confirmedSeats = new Set(visibleOccupied.filter(isConfirmedStatus).map(x => String(x.seatId)));
  const apiStaffSeats = visibleOccupied.filter(isStaffStatus).map(x => String(x.seatId));
  const staffSeats = new Set(apiStaffSeats);
  const cells = [];
  const add = (id, col, row) => {
    const staff = staffSeats.has(id);
    const taken = unavailable.has(id);
    const pending = pendingSeats.has(id);
    const confirmed = confirmedSeats.has(id);
    const ownPending = pending && visibleOccupied.some(x => String(x.seatId) === id && x.mine);
    const chosen = selectedSeatIds.includes(id) && !(hasSubmittedOrder && ownPending);
    // 座位表先立即顯示；行程設定尚未載入前暫時不能點選，
    // 避免 2-1／2-2 等工作人員座位在設定讀取前被誤選。
    const tripReady = !!selectedTrip;
    const disabled = !tripReady || staff || (taken && !ownPending);
    const cls = [staff ? 'staff-only' : '', confirmed ? 'taken' : '', pending && !chosen ? 'pending' : '', chosen ? 'selected' : '', !tripReady ? 'seat-loading' : ''].filter(Boolean).join(' ');
    const title = !tripReady ? '行程資料載入中' : staff ? '工作人員專用' : confirmed ? '已結清' : pending ? '已送出報名／待付款' : id;
    cells.push(`<button type="button" data-seat="${id}" class="${cls}" ${disabled ? 'disabled' : ''} title="${title}" style="grid-column:${col};grid-row:${row}">${id}</button>`);
  };
  const door = (label, cls, col, row, rowSpan = 1) =>
    `<div class="door ${cls}" style="grid-column:${col};grid-row:${row} / span ${rowSpan}">${label}</div>`;

  // 依原始座位表：左側 1–7 排、雙格安全門、8–12 排；右側前門、1–5 排、雙格中門、9–12 排；走道底端為 12-5。
  let html = door('前門', 'front', '4 / span 2', 1, 2)
    + door('安全門', 'safety', '1 / span 2', 8, 2)
    + door('中門', 'middle', '4 / span 2', 8, 3)
    + '<div class="aisle" style="grid-column:3;grid-row:1 / span 13">走道</div>';

  for (let r = 1; r <= 7; r++) { add(`${r}-1`, 1, r); add(`${r}-2`, 2, r); }
  for (let r = 8; r <= 12; r++) { add(`${r}-1`, 1, r + 2); add(`${r}-2`, 2, r + 2); }
  for (let r = 1; r <= 5; r++) { add(`${r}-3`, 4, r + 2); add(`${r}-4`, 5, r + 2); }
  for (let r = 9; r <= 12; r++) { add(`${r}-3`, 4, r + 2); add(`${r}-4`, 5, r + 2); }
  add('12-5', 3, 14);

  root.innerHTML = html + cells.join('');
  root.querySelectorAll('button[data-seat]').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.seat;
    if (btn.disabled) return;
    const wasSelected = selectedSeatIds.includes(id);
    if (wasSelected) {
      selectedSeatIds = selectedSeatIds.filter(x => x !== id);
    } else if (selectedSeatIds.length < Number(peopleCountSelect.value || 1)) {
      selectedSeatIds = [...selectedSeatIds, id];
    } else {
      selectedSeatIds = [...selectedSeatIds.slice(0, -1), id];
    }
    // 不在點選時先占位；伺服器只在成功送出報名時，以 ScriptLock 決定先後。
    renderSeatMap(lastSeatStatus);
    saveRegistrationDraft();
    refreshSeatSelection();
  }));
  refreshSeatSelection();
}

function refreshSeatSelection(){
  document.querySelectorAll('#seatMap button[data-seat]').forEach(b=>b.classList.toggle('selected',selectedSeatIds.includes(b.dataset.seat)));
  const el=document.getElementById('seatSelectionText');if(el)el.textContent=selectedSeatIds.length?`已選座位：${selectedSeatIds.join('、')}`:'尚未選擇座位';
}

async function postSeatAction(action, seatId, extra = {}) {
    const response = await fetch(SUBMIT_API_URL, {
        method: "POST",
        headers: {"Content-Type":"text/plain;charset=utf-8"},
        body: JSON.stringify({action, tripId:selectedTrip.id, seatId, sessionId:seatSessionId, orderId:currentOrderId || "", ...extra})
    });
    const result = await response.json();
    if (!result || result.success !== true) throw new Error(result?.message || "座位同步失敗");
    return result.data;
}

let seatStatusRequestRevision = 0;
async function loadSeatStatus(){
  if(!selectedTrip?.id) return;
  const requestRevision = ++seatStatusRequestRevision;
  try {
    const response = await fetch(SUBMIT_API_URL, {
      method: "POST",
      cache: "no-store",
      headers: {"Content-Type":"text/plain;charset=utf-8"},
      body: JSON.stringify({
        action: "seatStatus",
        tripId: selectedTrip.id,
        sessionId: seatSessionId,
        orderId: currentOrderId || "",
        requestId: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random())
      })
    });
    const result = await response.json();
    if (!result || result.success !== true) throw new Error(result?.message || "座位狀態讀取失敗");
    // 只採用最後發出的查詢結果，較早的快取／輪詢回應不可蓋掉最新換位結果。
    if (requestRevision !== seatStatusRequestRevision) return;
    const status = Array.isArray(result.data) ? result.data : [];
    lastSeatStatus = status;
    selectedTrip.staffSeatIds = status.filter(x => ["staff", "staff-only", "工作人員專用"].includes(String(x.status || "").trim().toLowerCase())).map(x => String(x.seatId));
    renderSeatMap(status);
  } catch (error) {
    if (requestRevision !== seatStatusRequestRevision) return;
    console.warn("座位狀態同步失敗：", error);
    if (selectedTrip) renderSeatMap(lastSeatStatus);
  }
}

const TRIPS_JSON_URL = "https://xilitravel.github.io/xili-registration/trips.json";

const BOARDING_API_URL = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec?action=boardingPoints";

const SUBMIT_API_URL = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";

let boardingPointsList = [];

const registrationForm = document.getElementById("registrationForm");
const selectedTripContainer = document.getElementById("selectedTrip");
const peopleCountSelect = document.getElementById("peopleCount");
const travelerContainer = document.getElementById("travelerContainer");
const boardingContainer = document.getElementById("boardingContainer");
const submitButton = document.getElementById("submitButton");

// 全表單防止瀏覽器帶出舊輸入紀錄；動態欄位也會套用。
registrationForm.setAttribute("autocomplete", "off");
function hardenRegistrationAutofill(root = registrationForm) {
    const controls = [];
    if (root.matches?.("input,select,textarea")) controls.push(root);
    root.querySelectorAll?.("input,select,textarea").forEach(field => controls.push(field));
    controls.forEach(field => {
        const isTextEntry = field.matches('input[type="text"],input[type="tel"],input[type="email"],input:not([type])');
        field.setAttribute("autocomplete", isTextEntry ? "new-password" : "off");
        field.setAttribute("data-lpignore", "true");
        field.setAttribute("data-form-type", "other");
        field.setAttribute("data-1p-ignore", "true");
        field.setAttribute("data-bwignore", "true");
        field.setAttribute("autocorrect", "off");
        field.setAttribute("autocapitalize", "off");
        field.setAttribute("spellcheck", "false");
        if (isTextEntry) {
            // 欄位先保持 readonly，避免 Chrome 在載入時直接彈出舊資料；
            // 使用者點入後才開放輸入。收集資料是依 id，不依 name。
            if (!field.dataset.autofillReady) {
                field.dataset.autofillReady = "1";
                field.setAttribute("readonly", "readonly");
                field.addEventListener("pointerdown", () => {
                    window.setTimeout(() => field.removeAttribute("readonly"), 80);
                }, { once: true });
                field.addEventListener("keydown", () => field.removeAttribute("readonly"), { once: true });
            }
            if (field.id) field.name = "xili_input_" + field.id + "_" + Math.random().toString(36).slice(2, 8);
        }
    });
}
hardenRegistrationAutofill();
const registrationAutofillObserver = new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType === 1) hardenRegistrationAutofill(node);
    }));
});
registrationAutofillObserver.observe(registrationForm, { childList: true, subtree: true });

// 報名資料不寫入 localStorage / sessionStorage，也不在重新進頁時還原。
// 僅保留座位流程必要的 sessionId（不含旅客姓名、身分證、電話等個資）。
const REG_DRAFT_KEY = "xili_registration_draft_v2";
const SEAT_SESSION_KEY = "xili_seat_session_v1";
let currentOrderId = "";
let hasSubmittedOrder = false;
let registrationFinalized = false;
let seatSessionId = sessionStorage.getItem(SEAT_SESSION_KEY);
if (!seatSessionId) {
    seatSessionId = (crypto.randomUUID ? crypto.randomUUID() : "s" + Date.now() + Math.random().toString(16).slice(2));
    sessionStorage.setItem(SEAT_SESSION_KEY, seatSessionId);
}
let seatHeldByThisTab = new Set();
let boardingPointsReady = false;

// 清除舊版曾儲存的整份報名草稿，避免舊個資繼續留在瀏覽器。
try { sessionStorage.removeItem(REG_DRAFT_KEY); } catch (_) {}

function saveRegistrationDraft() {
    // 保留舊函式名稱供既有座位流程呼叫，但不再儲存任何表單欄位。
    return;
}

function restoreRegistrationDraft() {
    // 不還原任何旅客輸入資料或舊訂單資料。
    return;
}


/* =====================================================
   個資告知書視窗：明確綁定事件，避免按鈕點擊無反應
===================================================== */
function openPrivacyModal() {
    const modal = document.getElementById("privacyModal");
    if (!modal) {
        console.error("找不到個資視窗：#privacyModal");
        return;
    }
    modal.classList.add("open");
    modal.style.display = "block";
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
}

function closePrivacyModal() {
    const modal = document.getElementById("privacyModal");
    if (!modal) return;
    modal.classList.remove("open");
    modal.style.display = "none";
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
}

// 同時提供全域函式，讓舊版 HTML inline onclick 也能正常使用。
window.openPrivacyModal = openPrivacyModal;
window.closePrivacyModal = closePrivacyModal;

function bindPrivacyModalEvents() {
    const openButton = document.getElementById("openPrivacyModal");
    const closeButton = document.getElementById("closePrivacyModal");
    const closeBottomButton = document.getElementById("closePrivacyModalBottom");
    const backdrop = document.getElementById("privacyModalBackdrop");

    if (openButton) openButton.addEventListener("click", openPrivacyModal);
    if (closeButton) closeButton.addEventListener("click", closePrivacyModal);
    if (closeBottomButton) closeBottomButton.addEventListener("click", closePrivacyModal);
    if (backdrop) backdrop.addEventListener("click", closePrivacyModal);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindPrivacyModalEvents, { once: true });
} else {
    bindPrivacyModalEvents();
}

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") closePrivacyModal();
});


/* =====================================================
   1. 載入行程資料
===================================================== */

const TRIPS_CACHE_KEY = "xili_trips_cache_v1";
const SELECTED_TRIP_CACHE_KEY = "xili_selected_trip_v1";

function normalizeSelectedTrip(apiTrip) {
    return {
        id: apiTrip.id || apiTrip.tripId,
        sheetName: apiTrip.sheetName || apiTrip.worksheetName || apiTrip.title || apiTrip.name || "",
        title: apiTrip.title || apiTrip.name || "未命名行程",
        date: apiTrip.date || "",
        dateText: apiTrip.dateText || apiTrip.date || "待設定",
        price: apiTrip.price || 0,
        priceText: apiTrip.priceText || (apiTrip.price != null ? "$" + Number(apiTrip.price).toLocaleString() : "待設定"),
        status: apiTrip.status || "",
        maxPeople: apiTrip.maxPeople || 0,
        registeredPeople: apiTrip.registeredPeople || 0,
        deadline: apiTrip.deadline || "",
        departure: apiTrip.departure || "台南",
        boardingPoints: apiTrip.boardingPoints || [],
        description: apiTrip.description || "",
        tripDays: Number(apiTrip.tripDays || apiTrip.days || 1),
        lodging: apiTrip.lodging === true || apiTrip.tripLodging === "true" || apiTrip.hasLodging === true,
        roomTypes: apiTrip.roomTypes || apiTrip.rooms || [],
        meals: apiTrip.meals || apiTrip.mealSettings || [],
        image: apiTrip.image || "",
        staffSeatIds: Array.isArray(apiTrip.staffSeatIds) ? apiTrip.staffSeatIds.map(String) : [],
        vehicleConfigs: Array.isArray(apiTrip.vehicleConfigs) ? apiTrip.vehicleConfigs : []
    };
}

function showSelectedTrip(apiTrip) {
    if (!apiTrip) return false;
    selectedTrip = normalizeSelectedTrip(apiTrip);
    registrationForm.style.display = "";
    renderSelectedTrip();
    // 行程已載入即先開放可選座位；座位狀態 API 若暫時失敗，
    // 不可讓初始 renderSeatMap([]) 留下整張 disabled 的座位表。
    renderSeatMap(lastSeatStatus);
    return true;
}

async function loadBoardingPointsInBackground() {
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const url = new URL(BOARDING_API_URL);
            url.searchParams.set("_refresh", String(Date.now() + attempt));
            const response = await fetch(url.toString(), { cache: "no-store" });
            if (!response.ok) throw new Error("HTTP " + response.status);
            const result = await response.json();
            const raw = Array.isArray(result?.data) ? result.data :
                (Array.isArray(result?.boardingPoints) ? result.boardingPoints : null);
            if (!result?.success || !raw) throw new Error(result?.message || "上車地點資料格式錯誤");
            boardingPointsList = [...new Set(raw.map(x => String(typeof x === "object" ? (x.name || x.id || "") : x).replace(/\\s+/g, " ").trim()).filter(Boolean))];
            if (!boardingPointsList.length) throw new Error("目前沒有可用的上車地點");
            lastError = null;
            break;
        } catch (error) {
            lastError = error;
            await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
        }
    }
    if (lastError) {
        console.warn("上車地點 API 暫時無法讀取，改用行程內已設定的地點：", lastError);
        const tripPoints = Array.isArray(selectedTrip?.boardingPoints) ? selectedTrip.boardingPoints : [];
        boardingPointsList = [...new Set(tripPoints.map(x => String(x).trim()).filter(Boolean))];
    }
    boardingPointsReady = true;
    if (Number(peopleCountSelect?.value || 0) > 0 && selectedTrip) renderTravelers();
    restoreRegistrationDraft();
}

function loadRegistrationTripsJsonp() {
    return new Promise((resolve, reject) => {
        const callbackName = "__xiliRegistrationTrips_" +
            Date.now() + "_" + Math.random().toString(36).slice(2, 8);
        const script = document.createElement("script");
        const url = new URL(SUBMIT_API_URL);
        let finished = false;
        let timeoutId;

        const cleanup = () => {
            if (finished) return;
            finished = true;
            clearTimeout(timeoutId);
            script.remove();
            try { delete window[callbackName]; }
            catch (_) { window[callbackName] = undefined; }
        };

        timeoutId = setTimeout(() => {
            cleanup();
            reject(new Error("即時行程資料載入逾時"));
        }, 18000);

        window[callbackName] = payload => {
            cleanup();
            resolve(payload);
        };

        url.searchParams.set("action", "trips");
        url.searchParams.set("callback", callbackName);
        url.searchParams.set("_refresh", String(Date.now()));

        script.async = true;
        script.src = url.toString();
        script.onerror = () => {
            cleanup();
            reject(new Error("即時行程資料載入失敗"));
        };
        document.head.appendChild(script);
    });
}

async function loadSelectedTrip() {
    let renderedFromCache = false;

    // 先顯示由上一頁交接的行程，避免客人進頁後看到空白。
    try {
        const handedOffTrip = JSON.parse(localStorage.getItem(SELECTED_TRIP_CACHE_KEY) || "null");
        if (handedOffTrip && String(handedOffTrip.id || handedOffTrip.tripId) === String(selectedTripId)) {
            renderedFromCache = showSelectedTrip(handedOffTrip);
            if (renderedFromCache) loadSeatStatus();
        }
    } catch (error) {
        console.warn("讀取選取行程快取失敗：", error);
    }

    // 若沒有單筆交接資料，再讀取已快取的行程清單。
    try {
        const cached = JSON.parse(localStorage.getItem(TRIPS_CACHE_KEY) || "null");
        if (Array.isArray(cached)) {
            const cachedTrip = cached.find(trip => String(trip.id || trip.tripId) === String(selectedTripId));
            if (cachedTrip && !renderedFromCache) {
                renderedFromCache = showSelectedTrip(cachedTrip);
                if (renderedFromCache) loadSeatStatus();
            }
        }
    } catch (error) {
        console.warn("行程快取讀取失敗：", error);
    }

    // 上車地點與座位狀態在背景載入，不阻擋行程先顯示。
    loadBoardingPointsInBackground();

    try {
        // 報名頁與行程列表頁統一使用 Apps Script 即時 API，
        // 不再讀取可能尚未更新的 GitHub trips.json。
        const payload = await loadRegistrationTripsJsonp();
        if (!payload || payload.success !== true || !Array.isArray(payload.data)) {
            throw new Error(payload && payload.message ? payload.message : "即時行程 API 格式錯誤");
        }

        const trips = payload.data;
        try {
            localStorage.setItem(TRIPS_CACHE_KEY, JSON.stringify(trips));
        } catch (error) {
            console.warn("無法保存行程快取：", error);
        }

        const apiTrip = trips.find(trip => String(trip.id || trip.tripId) === String(selectedTripId));
        if (!apiTrip) {
            // API 暫時沒有回傳該筆時，不可把已顯示的有效快取清掉。
            if (renderedFromCache) {
                const note = document.createElement("small");
                note.textContent = "行程資料正在同步，暫時保留已載入的內容。";
                note.style.color = "#9b456f";
                selectedTripContainer.appendChild(note);
                return;
            }

            selectedTripContainer.innerHTML = `
                <div class="empty-trip">
                    <h3>⚠️ 找不到旅遊行程</h3>
                    <p>此行程可能已取消或尚未發布，請返回行程列表重新選擇。</p>
                    <a href="trips.html">返回旅遊行程</a>
                </div>`;
            registrationForm.style.display = "none";
            return;
        }

        // 最新 API 資料覆蓋快取；同時更新單筆交接資料。
        showSelectedTrip(apiTrip);
        try {
            localStorage.setItem(SELECTED_TRIP_CACHE_KEY, JSON.stringify(apiTrip));
        } catch (error) {
            console.warn("無法更新單筆行程快取：", error);
        }
        restoreRegistrationDraft();
        loadSeatStatus();
    } catch (error) {
        console.error("載入報名行程即時資料失敗：", error);
        // 即時 API 失敗時保持已顯示快取，不再用舊的 trips.json 把畫面覆蓋。
        if (!renderedFromCache) {
            selectedTripContainer.innerHTML = `
                <div class="empty-trip">
                    <h3>⚠️ 行程資料載入中</h3>
                    <p>目前正在同步最新行程，請稍候或重新整理。</p>
                </div>`;
            registrationForm.style.display = "none";
        } else {
            const note = document.createElement("small");
            note.textContent = "目前先顯示快取行程，最新資料正在同步。";
            note.style.color = "#9b456f";
            selectedTripContainer.appendChild(note);
        }
    }
}

/* =====================================================
   2. 顯示選擇的行程
===================================================== */

function renderSelectedTrip() {

    if (!selectedTrip) return;

    selectedTripContainer.innerHTML = `
        <div class="selected-trip-card">

            ${selectedTrip.image ? `<img class="selected-trip-poster" src="${selectedTrip.image}" alt="${selectedTrip.title} 行程海報">` : ""}
            <h3>🌸 ${selectedTrip.title}</h3>

            <p>
                📅 <strong>出團日期：</strong>
                ${selectedTrip.dateText || "待設定"}
            </p>

            <p>
                💰 <strong>團費：</strong>
                ${selectedTrip.priceText || "待設定"}
            </p>

            <p>
                👥 <strong>報名人數：</strong>
                ${selectedTrip.registeredPeople || 0}
                /
                ${selectedTrip.maxPeople || "不限"}
            </p>

            <p>
                ⏰ <strong>報名截止：</strong>
                ${selectedTrip.deadline || "待設定"}
            </p>

            <p>
                📍 <strong>出發地：</strong>
                ${selectedTrip.departure || "台南"}
            </p>

        </div>
    `;

}


/* =====================================================
   3. 建立旅客資料欄位
===================================================== */


function getTripMealDates_() {
    const days = Math.max(1, Math.min(30, Number(selectedTrip?.tripDays || selectedTrip?.days || 1)));
    const raw = String(selectedTrip?.date || "");
    const match = raw.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/);
    const schedule = Array.isArray(selectedTrip?.meals) ? selectedTrip.meals : [];
    const dayRows = schedule.filter(x => x && x.kind === "schedule");
    const start = match ? new Date(Date.UTC(Number(match[1]), Number(match[2])-1, Number(match[3]))) : null;
    const result = [];
    for (let i=0; i<days; i++) {
        const d = start ? new Date(start.getTime()+i*86400000) : null;
        const iso = d ? `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,"0")}-${String(d.getUTCDate()).padStart(2,"0")}` : `day${i+1}`;
        const saved = dayRows.find(x => String(x.date || "") === iso || Number(x.day) === i+1);
        const provided = Array.isArray(saved?.provided) ? saved.provided.filter(x=>["早餐","午餐","晚餐"].includes(x)) : [];
        result.push({date:iso, label:d?`第${i+1}天（${iso}）`:`第${i+1}天`, meals:provided});
    }
    // 舊行程相容：舊版 defaults.provided 視為每天都有提供該餐次。
    if (!dayRows.length) {
        const defaults = schedule.find(x=>x && x.kind==="defaults");
        const legacy = schedule.filter(x=>x && x.provided).map(x=>{
            const rawKey=String(x.key||x.label||x.name||"");
            return rawKey.match(/早餐|午餐|晚餐/)?.[0] || "";
        });
        const fallback = Array.isArray(defaults?.provided) ? defaults.provided : legacy;
        result.forEach(x=>x.meals=[...new Set(fallback.filter(m=>["早餐","午餐","晚餐"].includes(m)))]);
    }
    return result;
}
function getTripProvidedMeals_() {
    return [...new Set(getTripMealDates_().flatMap(x=>x.meals))];
}
function mealExceptionRowHTML_(index, dateOptions) {
    const first = dateOptions[0];
    if (!first) return "";
    return `<div class="traveler-meal-exception-row" data-exception-row>
      <select class="traveler-meal-exception-date" aria-label="例外日期">${dateOptions.map(x=>`<option value="${x.date}">${x.label}</option>`).join("")}</select>
      <select class="traveler-meal-exception-meal" aria-label="例外餐次">${first.meals.map(x=>`<option value="${x}">${x}</option>`).join("")}</select>
      <select class="traveler-meal-exception-diet" aria-label="例外飲食"><option value="葷食">改為葷食</option><option value="素食">改為素食</option></select>
      <button type="button" class="traveler-meal-exception-remove" aria-label="移除例外">移除</button>
    </div>`;
}
function renderTravelers() {

    const peopleCount = Number(peopleCountSelect.value);

    travelerContainer.innerHTML = "";

    boardingContainer.innerHTML = "";


    if (!peopleCount) {

        travelerContainer.innerHTML = `
            <div class="empty-category">
                請先選擇報名人數。
            </div>
        `;

        boardingContainer.innerHTML = "";

        return;

    }


    /* 使用已載入的上車地點 */

    const boardingPoints = boardingPointsList.length
        ? boardingPointsList
        : (Array.isArray(selectedTrip?.boardingPoints) ? selectedTrip.boardingPoints : []);


    /* =================================================
       建立每位旅客資料
    ================================================= */

    for (let i = 1; i <= peopleCount; i++) {

        /* =============================================
           旅客資料卡
        ============================================= */

        const travelerCard = document.createElement("div");

        travelerCard.className = "traveler-card";


        const isMainContact = i === 1;


        /* 房型選項 */

        const roomOptions =
            Array.isArray(selectedTrip.roomTypes) &&
            selectedTrip.roomTypes.length
                ? selectedTrip.roomTypes
                : [
                    "單人房",
                    "雙人房（一大床）",
                    "雙人房（兩小床）",
                    "三人房",
                    "四人房"
                ];


        /* 餐食：旅客選擇葷食／素食；例外僅列出行程實際提供的日期與餐次。 */
        const mealDates = getTripMealDates_().filter(day => day.meals.length);
        const mealFieldsHTML = mealDates.length ? `
          <div class="form-group traveler-meal-preference">
            <label for="travelerMeal${i}_whole_trip">飲食需求 <span class="required">*</span></label>
            <div class="xili-choice-group xili-diet-choice meal-choice-buttons" data-select-id="travelerMeal${i}_whole_trip" role="group" aria-label="飲食需求">
              <button type="button" class="xili-choice-btn meal-choice-btn is-selected is-active" data-meal-choice="葷食" aria-pressed="true">🍖 葷食</button>
              <button type="button" class="xili-choice-btn meal-choice-btn" data-meal-choice="素食" aria-pressed="false">🥬 素食</button>
            </div>
            <select id="travelerMeal${i}_whole_trip" name="travelerMeal${i}_whole_trip" required hidden aria-hidden="true" tabindex="-1"><option value="葷食" selected>葷食</option><option value="素食">素食</option></select>
            <p class="meal-exception-help">若只有特定日期或餐次不同，請新增例外。</p>
            <div class="traveler-meal-exception-head">
              <strong>飲食例外（選填）</strong>
              <button type="button" class="btn-outline traveler-meal-exception-add">＋新增例外日期／餐次</button>
            </div>
            <div class="traveler-meal-exception-list"></div>
          </div>` : "";

        /* 住宿房型欄位 */

        const roomFieldHTML = selectedTrip.lodging
            ? `
                <div class="form-group">

                    <label for="travelerRoom${i}">

                        房型

                        <span class="required">*</span>

                    </label>

                    <select
                        id="travelerRoom${i}"
                        name="travelerRoom${i}"
                        class="xili-choice-source"
                        aria-hidden="true"
                        tabindex="-1"
                    >
                        <option value="">請選擇房型</option>
                        ${roomOptions.map(function(room) {
                            return `<option value="${room}">${room}</option>`;
                        }).join("")}
                    </select>
                    <div class="xili-choice-group xili-room-choice" data-choice-group="room" data-select-id="travelerRoom${i}">
                        ${roomOptions.map(room => `<button type="button" class="xili-choice-btn" data-choice-value="${String(room).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;")}">${String(room).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}</button>`).join("")}
                    </div>

                </div>
            `
            : "";


        /* 旅客基本資料 */

        travelerCard.innerHTML = `

            <h3>
                👤 旅客資料 ${i}

                ${isMainContact
                    ? '<span class="main-contact-label">（主要聯絡人）</span>'
                    : ''
                }

            </h3>


            <div class="form-group">

                <label for="travelerName${i}">

                    姓名

                    <span class="required">*</span>

                </label>

                <input
                    type="text"
                    id="travelerName${i}"
                    name="travelerName${i}"
                    required
                    placeholder="請輸入旅客姓名"
                >

            </div>


            <div class="form-group">

                <label for="travelerBirth${i}">

                    出生年月日

                    <span class="required">*</span>

                </label>

                <div class="birth-date-input-wrap" style="display:flex; flex-direction:column; gap:8px; align-items:flex-start;">

                    <input
                        type="text"
                        id="travelerBirth${i}"
                        name="xili_birth_${i}_${Date.now()}_${Math.random().toString(36).slice(2,7)}"
                        autocomplete="off"
                        aria-autocomplete="none"
                        data-lpignore="true"
                        required
                        maxlength="14"
                        placeholder="民國 84/06/24"
                        inputmode="numeric"
                        autocomplete="off"
                        aria-autocomplete="none"
                        data-lpignore="true"
                        data-form-type="other"
                        readonly
                        onpointerdown="window.setTimeout(()=>this.removeAttribute('readonly'),120)"
                        onblur="normalizeRocBirthDate(${i})"
                        style="width:100%; max-width:310px;"
                    >

                    <button
                        type="button"
                        onclick="toggleBirthCalendar(${i})"
                        style="display:inline-flex; align-items:center; gap:8px; padding:9px 13px; border:1px solid #e7a1bd; border-radius:9px; background:#fff0f6; color:#b51d63; font-weight:600; cursor:pointer;"
                    >📅 選擇日期</button>

                    <div
                        id="travelerBirthCalendar${i}"
                        style="display:none; width:100%; max-width:320px; box-sizing:border-box; padding:12px; border:1px solid #efb5cc; border-radius:12px; background:#fff; box-shadow:0 4px 14px rgba(181,29,99,.10);"
                    ></div>

                </div>



            </div>


            <div class="form-group">

                <label for="travelerDocType${i}">
                    證件類型 <span class="required">*</span>
                </label>
                <select id="travelerDocType${i}" name="travelerDocType${i}" required>
                    <option value="">請選擇證件類型</option>
                    <option value="national_id">台灣身分證</option>
                    <option value="passport">護照</option>
                </select>
                <label for="travelerID${i}" style="margin-top:8px">
                    證件號碼 <span class="required">*</span>
                </label>
                <input
                    type="text"
                    id="travelerID${i}"
                    name="travelerID${i}"
                    required
                    autocomplete="off"
                    autocapitalize="characters"
                    placeholder=""
                >
                <small id="travelerIDHint${i}" class="document-validation-hint" aria-live="polite" hidden></small>

            </div>


            <div class="form-group">

                <label for="travelerPhone${i}">

                    聯絡電話

                    ${isMainContact
                        ? '<span class="required">*</span>'
                        : '<span>（選填）</span>'
                    }

                </label>

                <input
                    type="tel"
                    id="travelerPhone${i}"
                    name="travelerPhone${i}"
                    ${isMainContact ? 'required' : ''}
                    placeholder="請輸入聯絡電話"
                >

            </div>


            ${roomFieldHTML}

            ${mealFieldsHTML}

        `;


        const mealSelectForButtons = travelerCard.querySelector("select[id^=\"travelerMeal\"][id$=\"_whole_trip\"]");
        travelerCard.querySelectorAll(".meal-choice-btn").forEach(button => button.addEventListener("click", () => {
          if (!mealSelectForButtons) return;
          mealSelectForButtons.value = button.dataset.mealChoice || "葷食";
          travelerCard.querySelectorAll(".meal-choice-btn").forEach(item => {
            const active = item === button;
            item.classList.toggle("is-active", active);
            item.classList.toggle("is-selected", active);
            item.setAttribute("aria-pressed", active ? "true" : "false");
          });
          mealSelectForButtons.dispatchEvent(new Event("change", {bubbles:true}));
        }));
        const mealExceptionList = travelerCard.querySelector(".traveler-meal-exception-list");
        const mealExceptionAdd = travelerCard.querySelector(".traveler-meal-exception-add");
        if (mealExceptionList && mealExceptionAdd) {
            mealExceptionAdd.addEventListener("click", () => {
                const idx = mealExceptionList.querySelectorAll("[data-exception-row]").length;
                mealExceptionList.insertAdjacentHTML("beforeend", mealExceptionRowHTML_(idx, mealDates));
            });
            mealExceptionList.addEventListener("change", event => {
                if (!event.target.matches(".traveler-meal-exception-date")) return;
                const row = event.target.closest("[data-exception-row]");
                const day = mealDates.find(x => x.date === event.target.value);
                const mealSelect = row?.querySelector(".traveler-meal-exception-meal");
                if (!mealSelect || !day) return;
                const previous = mealSelect.value;
                mealSelect.innerHTML = day.meals.map(x=>`<option value="${x}">${x}</option>`).join("");
                if (day.meals.includes(previous)) mealSelect.value = previous;
            });
            mealExceptionList.addEventListener("click", event => {
                if (event.target.closest(".traveler-meal-exception-remove")) {
                    event.target.closest("[data-exception-row]")?.remove();
                }
            });
        }

        const docType = travelerCard.querySelector(`#travelerDocType${i}`);
        const docNumber = travelerCard.querySelector(`#travelerID${i}`);
        const docHint = travelerCard.querySelector(`#travelerIDHint${i}`);
        const updateDocumentHint = (show) => {
            const type = docType.value;
            const value = docNumber.value.trim().toUpperCase();
            const invalidId = type === "national_id" && value && !/^[A-Z][0-9]{9}$/.test(value);
            if (docHint) {
                docHint.hidden = !(show && invalidId);
                docHint.textContent = invalidId ? "身分證格式錯誤，請輸入 1 個英文字母＋9 個數字。" : "";
            }
            docNumber.setCustomValidity("");
            return !invalidId;
        };
        docType.addEventListener("change", () => {
            // 切換證件類型時清空舊號碼，避免不同證件資料混用。
            docNumber.value = "";
            docNumber.disabled = !docType.value;
            docNumber.maxLength = docType.value === "national_id" ? 10 : 32;
            docNumber.setAttribute("placeholder", "");
            docNumber.removeAttribute("title");
            docNumber.setCustomValidity("");
            if (docHint) { docHint.hidden = true; docHint.textContent = ""; }
        });
        docNumber.addEventListener("input", () => {
            const value = docNumber.value.trim().toUpperCase();
            docNumber.value = value;
            // 輸入途中不一直跳錯誤；完整輸入 10 碼或離開欄位時才檢查。
            if (docType.value === "national_id" && value.length >= 10) {
                updateDocumentHint(true);
            } else if (docHint) {
                docHint.hidden = true;
                docHint.textContent = "";
            }
        });
        docNumber.addEventListener("blur", () => {
            if (docNumber.value.trim()) updateDocumentHint(true);
        });

        // 避免瀏覽器記住旅客輸入資料或顯示舊資料建議清單。
        travelerCard.querySelectorAll("input, select, textarea").forEach(function(field) {
            field.setAttribute("autocomplete", field.tagName === "SELECT" ? "off" : "new-password");
            field.setAttribute("autocorrect", "off");
            field.setAttribute("autocapitalize", "off");
            field.setAttribute("spellcheck", "false");
        });

        travelerContainer.appendChild(travelerCard);
               /* =============================================
           上車地點卡
        ============================================= */

        const boardingCard = document.createElement("div");

        boardingCard.className = "boarding-card";


        /* 第一上車地點選項 */

        let firstOptionsHTML = `

            <option value="">
                請選擇第一上車地點
            </option>

        `;


        boardingPoints.forEach(function(point) {

            firstOptionsHTML += `

                <option value="${point}">
                    ${point}
                </option>

            `;

        });


        firstOptionsHTML += `

            <option value="custom">
                ✏️ 自行輸入上車地點
            </option>

        `;


        /* 第二上車地點選項 */

        let secondOptionsHTML = `

            <option value="">
                不需要第二上車地點
            </option>

        `;


        boardingPoints.forEach(function(point) {

            secondOptionsHTML += `

                <option value="${point}">
                    ${point}
                </option>

            `;

        });


        secondOptionsHTML += `

            <option value="custom">
                ✏️ 自行輸入上車地點
            </option>

        `;


        boardingCard.innerHTML = `

            <h3>
                🚌 旅客 ${i} 上車地點
            </h3>


            <!-- 第一上車地點 -->

            <div class="form-group">

                <label for="boardingFirst${i}">

                    第一上車地點
                    <span class="required">*</span>

                </label>


                <select
                    id="boardingFirst${i}"
                    name="boardingFirst${i}"
                    class="xili-choice-source"
                    aria-hidden="true"
                    tabindex="-1"
                >

                    ${firstOptionsHTML}

                </select>
                <div class="xili-choice-group xili-boarding-choice" data-choice-group="boarding" data-select-id="boardingFirst${i}">
                    ${boardingPoints.map(point => `<button type="button" class="xili-choice-btn" data-choice-value="${String(point).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;")}">${String(point).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}</button>`).join("")}
                    <button type="button" class="xili-choice-btn" data-choice-value="custom">自行輸入</button>
                </div>

                <input
                    type="text"
                    id="boardingFirstCustom${i}"
                    name="boardingFirstCustom${i}"
                    placeholder="請輸入第一上車地點"
                    style="display:none;"
                >

            </div>


            <!-- 第二上車地點 -->

            <div class="form-group">

                <label for="boardingSecond${i}">

                    第二上車地點

                    <span>
                        （選填）
                    </span>
                    <small class="boarding-second-hint">如不需要第二上車地點，請留空即可。</small>

                </label>


                <select
                    id="boardingSecond${i}"
                    name="boardingSecond${i}"
                    class="xili-choice-source"
                    aria-hidden="true"
                    tabindex="-1"
                >

                    ${secondOptionsHTML}

                </select>
                <div class="xili-choice-group xili-boarding-choice" data-choice-group="boarding" data-select-id="boardingSecond${i}">
                    ${boardingPoints.map(point => `<button type="button" class="xili-choice-btn" data-choice-value="${String(point).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;")}">${String(point).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}</button>`).join("")}
                    <button type="button" class="xili-choice-btn" data-choice-value="custom">自行輸入</button>
                </div>

                <input
                    type="text"
                    id="boardingSecondCustom${i}"
                    name="boardingSecondCustom${i}"
                    placeholder="請輸入第二上車地點"
                    style="display:none;"
                >

            </div>


        `;


        boardingCard.querySelectorAll("input, select, textarea").forEach(function(field) {
            field.setAttribute("autocomplete", field.tagName === "SELECT" ? "off" : "new-password");
            field.setAttribute("autocorrect", "off");
            field.setAttribute("autocapitalize", "off");
            field.setAttribute("spellcheck", "false");
        });

        boardingContainer.appendChild(boardingCard);


        /* =============================================
           第一上車地點自行輸入
        ============================================= */

        const firstSelect = document.getElementById(
            "boardingFirst" + i
        );

        const firstCustomInput = document.getElementById(
            "boardingFirstCustom" + i
        );


        firstSelect.addEventListener("change", function() {

            if (this.value === "custom") {

                firstCustomInput.style.display = "block";

                firstCustomInput.required = true;

            } else {

                firstCustomInput.style.display = "none";

                firstCustomInput.required = false;

                firstCustomInput.value = "";

            }

        });


        /* =============================================
           第二上車地點自行輸入
        ============================================= */

        const secondSelect = document.getElementById(
            "boardingSecond" + i
        );

        const secondCustomInput = document.getElementById(
            "boardingSecondCustom" + i
        );


        secondSelect.addEventListener("change", function() {

            if (this.value === "custom") {

                secondCustomInput.style.display = "block";

            } else {

                secondCustomInput.style.display = "none";

                secondCustomInput.value = "";

            }

        });


        /* =============================================
           第一及第二上車地點不能相同
        ============================================= */

        firstSelect.addEventListener("change", function() {

            checkBoardingLocations(i);

        });


        secondSelect.addEventListener("change", function() {

            checkBoardingLocations(i);

        });


    }


    /* =================================================
       多人報名時，代理填寫確認
    ================================================= */

    const proxyConsent = document.getElementById(
        "proxyConsent"
    );


    if (peopleCount > 1) {

        proxyConsent.required = true;

    } else {

        proxyConsent.required = false;

    }


}
/* =====================================================
   6. 檢查上車地點是否重複
===================================================== */

function checkBoardingLocations(travelerNumber) {


    const firstSelect = document.getElementById(
        "boardingFirst" + travelerNumber
    );


    const secondSelect = document.getElementById(
        "boardingSecond" + travelerNumber
    );


    const firstCustomInput = document.getElementById(
        "boardingFirstCustom" + travelerNumber
    );


    const secondCustomInput = document.getElementById(
        "boardingSecondCustom" + travelerNumber
    );


    let firstValue = firstSelect.value;


    let secondValue = secondSelect.value;


    /* 自行輸入時使用輸入內容 */

    if (firstValue === "custom") {

        firstValue = firstCustomInput.value.trim();

    }


    if (secondValue === "custom") {

        secondValue = secondCustomInput.value.trim();

    }


    if (
        firstValue &&
        secondValue &&
        firstValue === secondValue
    ) {

        alert(
            "第一及第二上車地點不能相同，請重新選擇。"
        );

        secondSelect.value = "";

        secondCustomInput.value = "";

        secondCustomInput.style.display = "none";

    }

}


/* =====================================================
   7. 報名人數變更
===================================================== */

peopleCountSelect.addEventListener(
    "change",
    renderTravelers
);


/* =====================================================
   8. 收集旅客資料
===================================================== */

/* =========================
   出生年月日：手動輸入 / 快速日曆
   西元年份可直接輸入；轉存格式為民國年，不補前導 0
   例如 1995/06/24 -> 84/06/24
========================= */

window.birthCalendarState = window.birthCalendarState || {};

function normalizeRocBirthDate(index) {
    const input = document.getElementById("travelerBirth" + index);
    if (!input) return;
    const match = input.value.trim().match(/^(?:民國\s*)?0*(\d{1,4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (!match) return;
    let year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (year > 1911) year -= 1911;
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return;
    const check = new Date(year + 1911, month - 1, day);
    if (check.getFullYear() !== year + 1911 || check.getMonth() !== month - 1 || check.getDate() !== day) return;
    input.value = "民國 " + String(year) + "/" + String(month).padStart(2, "0") + "/" + String(day).padStart(2, "0");
}

function toggleBirthCalendar(index) {
    const panel = document.getElementById("travelerBirthCalendar" + index);
    if (!panel) return;

    const isOpen = panel.style.display !== "none";
    if (isOpen) {
        panel.style.display = "none";
        return;
    }

    const textInput = document.getElementById("travelerBirth" + index);
    const match = textInput && textInput.value.match(/^(?:民國\s*)?(\d{1,4})\/(\d{1,2})\/(\d{1,2})$/);
    let year, month;

    if (match) {
        year = Number(match[1]);
        if (year <= 1911) year += 1911;
        month = Number(match[2]);
    } else {
        const now = new Date();
        year = now.getFullYear() - 30;
        month = now.getMonth() + 1;
    }

    window.birthCalendarState[index] = { year, month, era: "gregorian" };
    panel.style.display = "block";
    renderBirthCalendar(index);
}

function renderBirthCalendar(index) {
    const panel = document.getElementById("travelerBirthCalendar" + index);
    const state = window.birthCalendarState[index];
    if (!panel || !state) return;

    const year = Number(state.year);
    const month = Number(state.month);
    const era = state.era === "roc" ? "roc" : "gregorian";
    const shownYear = era === "roc" ? year - 1911 : year;
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const today = new Date();
    const maxDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const weekdays = ["日", "一", "二", "三", "四", "五", "六"];

    let dayCells = weekdays.map(d =>
        `<div style="text-align:center;padding:6px 0;color:#98627b;font-size:13px;">${d}</div>`
    ).join("");

    for (let blank = 0; blank < firstDay; blank++) {
        dayCells += `<div></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const candidate = new Date(year, month - 1, day);
        const disabled = candidate > maxDate;
        dayCells += `
            <button type="button"
                ${disabled ? "disabled" : ""}
                onclick="selectBirthCalendarDate(${index},${year},${month},${day})"
                style="min-height:34px;border:0;border-radius:7px;background:${disabled ? "#f4f0f2" : "#fff"};color:${disabled ? "#c9c0c5" : "#71334f"};cursor:${disabled ? "not-allowed" : "pointer"};font:inherit;">
                ${day}
            </button>`;
    }

    panel.innerHTML = `
        <div style="display:flex;align-items:center;gap:7px;margin-bottom:10px;flex-wrap:wrap;">
            <div class="birth-calendar-era-switch" role="group" aria-label="選擇年份格式">
              <button type="button" class="birth-era-btn ${era==="gregorian"?"is-active":""}" aria-pressed="${era==="gregorian"}" onclick="changeBirthCalendarEra(${index},'gregorian')">西元</button>
              <button type="button" class="birth-era-btn ${era==="roc"?"is-active":""}" aria-pressed="${era==="roc"}" onclick="changeBirthCalendarEra(${index},'roc')">民國</button>
            </div>
            <input type="number" min="${era==="roc"?1:1912}" max="${era==="roc"?today.getFullYear()-1911:today.getFullYear()}" step="1"
                value="${shownYear}" aria-label="輸入${era==="roc"?"民國":"西元"}年份"
                onchange="changeBirthCalendarYear(${index},this.value)"
                onkeydown="if(event.key==='Enter'){changeBirthCalendarYear(${index},this.value)}"
                style="width:105px;min-height:36px;padding:5px 7px;border:1px solid #e7a1bd;border-radius:7px;">
            <label style="font-size:13px;color:#71334f;">月份</label>
            <select aria-label="選擇月份"
                onchange="changeBirthCalendarMonth(${index},this.value)"
                style="flex:1;min-height:36px;padding:5px;border:1px solid #e7a1bd;border-radius:7px;background:#fff;">
                ${Array.from({length:12},(_,n)=>`<option value="${n+1}" ${month===n+1?"selected":""}>${n+1} 月</option>`).join("")}
            </select>
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;">
            ${dayCells}
        </div>
        <div style="margin-top:9px;text-align:right;">
            <button type="button" onclick="document.getElementById('travelerBirthCalendar${index}').style.display='none'"
                style="padding:6px 12px;border:1px solid #e7a1bd;border-radius:7px;background:#fff0f6;color:#b51d63;cursor:pointer;">關閉</button>
        </div>`;
}

function changeBirthCalendarEra(index, era) {
    if (!window.birthCalendarState[index]) return;
    window.birthCalendarState[index].era = era === "roc" ? "roc" : "gregorian";
    renderBirthCalendar(index);
}

function changeBirthCalendarYear(index, value) {
    const state = window.birthCalendarState[index];
    if (!state) return;
    let year = Number(value);
    const currentYear = new Date().getFullYear();
    if (state.era === "roc") year += 1911;
    if (!Number.isInteger(year) || year < 1912 || year > currentYear) {
        alert(state.era === "roc"
            ? "請輸入有效民國年份（1 到 " + (currentYear - 1911) + "）。"
            : "請輸入 1912 到 " + currentYear + " 之間的西元年份。");
        renderBirthCalendar(index);
        return;
    }
    state.year = year;
    renderBirthCalendar(index);
}

function changeBirthCalendarMonth(index, value) {
    const month = Number(value);
    if (month < 1 || month > 12) return;
    window.birthCalendarState[index].month = month;
    renderBirthCalendar(index);
}

function selectBirthCalendarDate(index, year, month, day) {
    const textInput = document.getElementById("travelerBirth" + index);
    const panel = document.getElementById("travelerBirthCalendar" + index);
    const rocYear = year - 1911;

    if (!textInput || rocYear <= 0) return;

    textInput.value =
        "民國 " + String(rocYear) + "/" +
        String(month).padStart(2, "0") + "/" +
        String(day).padStart(2, "0");

    textInput.dispatchEvent(new Event("input", { bubbles: true }));
    textInput.dispatchEvent(new Event("change", { bubbles: true }));

    if (panel) panel.style.display = "none";
}

function collectTravelerData() {

    const peopleCount = Number(
        peopleCountSelect.value
    );


    const travelers = [];


    for (let i = 1; i <= peopleCount; i++) {


        /* =========================
           旅客基本資料
        ========================= */

        const travelerName = document.getElementById(
            "travelerName" + i
        ).value.trim();


        const travelerDocType = document.getElementById("travelerDocType" + i).value;
        const travelerID = document.getElementById("travelerID" + i).value.trim().toUpperCase();
        const docHint = document.getElementById("travelerIDHint" + i);
        if (!travelerDocType) throw new Error(`第 ${i} 位旅客尚未選擇證件類型。`);
        if (!travelerID) throw new Error(`第 ${i} 位旅客尚未填寫證件號碼。`);
        if (travelerDocType === "national_id" && !/^[A-Z][0-9]{9}$/.test(travelerID)) {
            if (docHint) { docHint.hidden = false; docHint.textContent = "身分證格式錯誤，請輸入 1 個英文字母＋9 個數字。"; }
            document.getElementById("travelerID" + i).focus();
            throw new Error(`第 ${i} 位旅客身分證格式錯誤，請依欄位旁提醒修正。`);
        }
        if (docHint) { docHint.hidden = true; docHint.textContent = ""; }


        normalizeRocBirthDate(i);
        const travelerBirth = document.getElementById(
            "travelerBirth" + i
        ).value;


        const travelerPhone = document.getElementById(
            "travelerPhone" + i
        ).value.trim();


        /* =========================
           第一上車地點
        ========================= */

        let boardingFirst = document.getElementById(
            "boardingFirst" + i
        ).value;


        const boardingFirstCustom = document.getElementById(
            "boardingFirstCustom" + i
        ).value.trim();


        if (boardingFirst === "custom") {
            boardingFirst = boardingFirstCustom;
        }
        if (!boardingFirst) throw new Error(`第 ${i} 位旅客尚未選擇第一上車地點。`);
        if (document.getElementById("boardingFirst" + i).value === "custom" && !boardingFirstCustom) {
            throw new Error(`第 ${i} 位旅客請填寫自行輸入的第一上車地點。`);
        }


        /* =========================
           第二上車地點
        ========================= */

        let boardingSecond = document.getElementById(
            "boardingSecond" + i
        ).value;


        const boardingSecondCustom = document.getElementById(
            "boardingSecondCustom" + i
        ).value.trim();


        if (boardingSecond === "custom") {
            boardingSecond = boardingSecondCustom;
        }
        if (document.getElementById("boardingSecond" + i).value === "custom" && !boardingSecondCustom) {
            throw new Error(`第 ${i} 位旅客請填寫自行輸入的第二上車地點。`);
        }


        /* =========================
           房型
        ========================= */

        const roomElement = document.getElementById(
            "travelerRoom" + i
        );

        const roomType = roomElement
            ? roomElement.value
            : "";
        if (roomElement && !roomType) throw new Error(`第 ${i} 位旅客尚未選擇房型。`);


        /* =========================
           餐食
        ========================= */

        const mealSelect = document.getElementById(`travelerMeal${i}_whole_trip`);
        const meals = mealSelect ? {
            whole_trip: mealSelect.value,
            exceptions: Array.from(document.querySelectorAll(`#travelerContainer .traveler-meal-exception-list`)[i-1]?.querySelectorAll("[data-exception-row]") || [])
                .map(row => ({
                    date: row.querySelector(".traveler-meal-exception-date")?.value || "",
                    meal: row.querySelector(".traveler-meal-exception-meal")?.value || "",
                    diet: row.querySelector(".traveler-meal-exception-diet")?.value || ""
                }))
                .filter(item => item.date && item.meal && item.diet)
        } : {};


        /* =========================
           建立旅客資料
        ========================= */

        travelers.push({

            travelerNumber: i,

            isMainContact: i === 1,

            name: travelerName,

            idNumber: travelerID,
            documentType: travelerDocType,

            birthday: travelerBirth,

            phone: travelerPhone,

            boardingFirst: boardingFirst,

            boardingSecond: boardingSecond,

            roomType: roomType,

            meals: meals

        });


    }


    return travelers;

}


/* =====================================================
   9. 送出報名資料
===================================================== */

registrationForm.addEventListener(
    "submit",
    async function(event) {

        event.preventDefault();

        if (!selectedTrip) {
            alert("找不到報名行程，請重新選擇行程。");
            return;
        }

        if (!registrationForm.checkValidity()) {
            registrationForm.reportValidity();
            return;
        }

        const peopleCount = Number(peopleCountSelect.value);
        if (selectedSeatIds.length !== peopleCount) {
            alert(`請為 ${peopleCount} 位旅客各選擇一個座位。`);
            document.getElementById("seatMap")?.scrollIntoView({behavior:"smooth",block:"center"});
            return;
        }
        let travelers;
        try { travelers = collectTravelerData(); }
        catch (validationError) { alert(validationError.message); return; }
        const privacyConsent = document.getElementById("privacyConsent").checked;
        const photoConsentElement = document.querySelector('input[name="photoConsent"]:checked');
        const photoConsent = photoConsentElement ? photoConsentElement.value : "";
        const proxyConsent = document.getElementById("proxyConsent").checked;
        const confirmData = document.getElementById("confirmData").checked;

        // 將目前表單資料轉成 Code.gs submitRegistration 所需格式
        const selectedPaymentMethod = document.getElementById("paymentMethod")?.value || "";
        if (!selectedPaymentMethod) {
            alert("請先選擇繳費方式，再送出報名資料。");
            document.getElementById("paymentMethod")?.scrollIntoView({behavior:"smooth",block:"center"});
            return;
        }

        const payload = {
            action: hasSubmittedOrder && currentOrderId ? "updateRegistration" : "submitRegistration",
            orderId: hasSubmittedOrder ? currentOrderId : "",
            seatSessionId: seatSessionId,
            tripId: selectedTrip.id,
            tripName: selectedTrip.sheetName || selectedTrip.title,
            seatIds: selectedSeatIds,
            paymentMethod: selectedPaymentMethod,
            couponCode: (document.getElementById("couponCode")?.value || "").trim().toUpperCase(),
            peopleCount: peopleCount,
            travelers: travelers.map(function(traveler) {
                return {
                    name: traveler.name,
                    birthDate: traveler.birthday,
                    idNumber: traveler.idNumber,
                    documentType: traveler.documentType,
                    phone: traveler.phone,
                    boardingFirst: traveler.boardingFirst,
                    boardingSecond: traveler.boardingSecond,
                    photoConsent: photoConsent,
                    roomType: traveler.roomType,
                    meals: traveler.meals
                };
            }),
            privacyConsent: privacyConsent,
            privacyUseConsent: document.getElementById("privacyUseConsent").checked,
            photoConsent: photoConsent,
            proxyConsent: proxyConsent,
            confirmData: confirmData,
            submittedAt: new Date().toISOString()
        };

        const originalButtonText = submitButton ? submitButton.textContent : "";
        const submitStatus = document.getElementById("submitStatus");
        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "資料送出中…";
            submitButton.setAttribute("aria-busy", "true");
        }
        if (submitStatus) submitStatus.textContent = "正在安全寫入報名資料，請先不要關閉或重新整理頁面…";

        try {
            const controller = new AbortController();
            const submitTimeout = setTimeout(() => controller.abort(), 60000);
            let response;
            try {
                response = await fetch(SUBMIT_API_URL, {
                    method: "POST",
                    headers: {"Content-Type": "text/plain;charset=utf-8"},
                    body: JSON.stringify(payload),
                    signal: controller.signal
                });
            } finally { clearTimeout(submitTimeout); }
            if (!response.ok) throw new Error(`伺服器回應異常（HTTP ${response.status}），請稍後再試。`);

            const result = await response.json();

            if (!result || result.success !== true) {
                throw new Error(result && result.message ? result.message : "報名資料送出失敗");
            }

            currentOrderId = (result.data && result.data.orderId) || currentOrderId;
            hasSubmittedOrder = !!currentOrderId;
            seatHeldByThisTab.clear();
            saveRegistrationDraft();
            // 報名成功後不等待第二次座位查詢，先顯示已成功儲存的結果，再背景更新座位圖。
            loadSeatStatus().catch(error => console.warn("背景更新座位狀態失敗：", error));

            const registrationData = {
                trip: {
                    id: selectedTrip.id,
                    title: selectedTrip.title,
                    date: selectedTrip.dateText,
                    price: selectedTrip.priceText
                },
                mainRegistrant: travelers[0] || {},
                peopleCount: peopleCount,
                travelers: travelers,
                seatIds: [...selectedSeatIds],
                privacyConsent: privacyConsent,
                photoConsent: photoConsent,
                proxyConsent: proxyConsent,
                confirmData: confirmData,
                submittedAt: new Date().toISOString(),
                saved: true,
                orderId: result.data && result.data.orderId,
                amountDue: result.data && result.data.amountDue,
                holdUntil: result.data && result.data.holdUntil,
                serverMessage: result.message || (result.data && result.data.message) || "報名資料已成功送出"
            };

            if (submitStatus) submitStatus.textContent = "報名資料已成功儲存。";
            showRegistrationConfirmation(registrationData);

        } catch (error) {
            if (submitStatus) submitStatus.textContent = error?.name === "AbortError" ? "送出逾時，尚未收到伺服器確認；請先聯絡阿冷確認是否已建立報名，避免重複送出。" : "送出未完成，請確認網路後再試一次。";
            console.error("報名送出錯誤：", error);
            alert("報名資料送出失敗：\n" + (error?.name === "AbortError" ? "伺服器處理超過 60 秒，請先聯絡阿冷確認是否已收到報名，避免重複送出。" : (error.message || "請稍後再試，或聯絡阿冷確認。")));
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.removeAttribute("aria-busy");
                submitButton.textContent = originalButtonText || "送出報名";
            }
        }

    }
);

/* =====================================================
   10. 顯示報名確認
===================================================== */

function maskNationalId(value) {
    return String(value || "").trim() ? "*" : "未提供";
}

function showRegistrationConfirmation(data) {


    /* =========================
       整理旅客資料
    ========================= */

    let travelerHTML = "";


    data.travelers.forEach(function(traveler) {


        travelerHTML += `

            <div class="confirmation-traveler">

                <h4>
                    👤 旅客 ${traveler.travelerNumber}
                </h4>


                <p>

                    <strong>姓名：</strong>

                    ${traveler.name}

                </p>


                <p>

                    <strong>身分證字號：</strong>

                    ${maskNationalId(traveler.idNumber)}

                </p>


                <p>

                    <strong>出生日期：</strong>

                    ${traveler.birthday}

                </p>


                <p>

                    <strong>聯絡電話：</strong>

                    ${traveler.phone || "未填寫"}

                </p>


                <p>

                    <strong>第一上車地點：</strong>

                    ${traveler.boardingFirst}

                </p>


                <p>

                    <strong>第二上車地點：</strong>

                    ${traveler.boardingSecond || "未選擇"}

                </p>


                ${traveler.roomType
                    ? `<p><strong>房型：</strong>${traveler.roomType}</p>`
                    : ""
                }


                ${Object.entries(traveler.meals || {})
                    .map(function([meal, choice]) {

                        return `
                            <p>
                                <strong>${meal}：</strong>
                                ${choice || "未選擇"}
                            </p>
                        `;

                    })
                    .join("")
                }

            </div>

        `;


    });


    /* =========================
       建立確認畫面
    ========================= */

    const confirmation = document.createElement("section");


    confirmation.className = "card confirmation-card";


    confirmation.innerHTML = `

        <h2>
            🎉 報名資料確認
        </h2>


        <p>

            請確認以下報名資料。

        </p>


        <div class="confirmation-section">


            <h3>
                🌸 報名行程
            </h3>


            <p>

                <strong>行程名稱：</strong>

                ${data.trip.title}

            </p>


            <p>

                <strong>出團日期：</strong>

                ${data.trip.date}

            </p>


            <p>

                <strong>團費：</strong>

                ${data.trip.price}

            </p>


            <p>

                <strong>報名人數：</strong>

                ${data.peopleCount} 人

            </p>


        </div>


        <div class="confirmation-section">


            <h3>
                👥 旅客資料
            </h3>


            ${travelerHTML}


        </div>


        <div class="confirmation-section">

            <h3>
                🚌 遊覽車座位
            </h3>

            <p>
                <strong>已選座位：</strong>
                ${(Array.isArray(data.seatIds) && data.seatIds.length) ? data.seatIds.join("、") : "未選擇座位"}
            </p>

        </div>


        <div class="confirmation-section">


            <h3>
                📋 同意事項
            </h3>


            <p>

                <strong>個資同意：</strong>

                ${data.privacyConsent ? "已同意" : "未同意"}

            </p>


            <p>

                <strong>照片／影片：</strong>

                ${data.photoConsent}

            </p>


            <p>

                <strong>代理填寫：</strong>

                ${data.proxyConsent ? "已確認" : "未勾選"}

            </p>


        </div>


        <div class="confirmation-notice">


            <h3>
                📢 下一步
            </h3>


            <p>

                報名資料已送出並寫入報名名單。
                請保留此確認畫面，並依旅行社通知完成後續付款。

            </p>


            <p>

                送出後請加入 LINE 聯絡阿冷，
                確認報名資料及報名成功。

            </p>


            <p>

                LINE：

                <strong>0909686339</strong>

            </p>


            <p>

                聯絡人：

                <strong>陳莉瀅（阿冷）－悅揚旅行社</strong>

            </p>


        </div>


        <button
            type="button"
            onclick="window.print()"
        >

            🖨️ 列印報名資料

        </button>


        <button
            type="button"
            id="returnToEditRegistration"
        >

            ↩️ 返回修改資料

        </button>

        <button
            type="button"
            id="finalConfirmRegistration"
            class="primary-button"
        >

            ✓ 確認無誤，完成報名

        </button>


    `;


    /* =========================
       隱藏原本表單
    ========================= */

    registrationForm.style.display = "none";


    /* =========================
       顯示確認資料
    ========================= */

    registrationForm.parentElement.appendChild(
        confirmation
    );

    const returnButton = confirmation.querySelector("#returnToEditRegistration");
    if (returnButton) returnButton.addEventListener("click", function() {
        confirmation.remove();
        registrationForm.style.display = "";
        registrationForm.scrollIntoView({behavior:"smooth",block:"start"});
        saveRegistrationDraft();
    });

    // 最終確認：保留後端已建立的正式報名單與座位，不再把它當成可編輯草稿。
    // 清除本瀏覽器的訂單關聯，下一次重新整理／重新填寫會建立全新報名單。
    const finalConfirmButton = confirmation.querySelector("#finalConfirmRegistration");
    if (finalConfirmButton) finalConfirmButton.addEventListener("click", function() {
        if (!window.confirm("確認資料無誤並完成本次報名嗎？完成後若要更改，請聯絡阿冷。")) return;
        registrationFinalized = true;
        try { sessionStorage.removeItem(REG_DRAFT_KEY); } catch (_) {}
        currentOrderId = "";
        hasSubmittedOrder = false;
        selectedSeatIds = [];
        seatHeldByThisTab.clear();
        confirmation.innerHTML = `
            <h2>🎉 本次報名已完成最終確認</h2>
            <p>報名資料已保留，座位仍依付款狀態顯示。若需要修改，請聯絡阿冷。</p>
            <p>下一次重新整理此頁或重新開啟報名頁，將會開始一筆全新的報名。</p>
        `;
        confirmation.scrollIntoView({behavior:"smooth",block:"start"});
    });


    /* =========================
       捲動到確認畫面
    ========================= */

    confirmation.scrollIntoView({

        behavior: "smooth",

        block: "start"

    });


}


/* =====================================================
   11. 初始化
===================================================== */

// 不等待 trips.json 或 Apps Script：先把固定座位表畫面立即顯示。
// 此時座位按鈕暫時 disabled；取得行程設定與座位狀態後再開放可選座位。
renderSeatMap([]);

loadSelectedTrip();


/* =====================================================
   12. 預設顯示提示
===================================================== */
// 人數變更時同步限制選位數量
peopleCountSelect?.addEventListener("change", function(){
  if(selectedSeatIds.length>Number(this.value||1)){selectedSeatIds=selectedSeatIds.slice(0,Number(this.value||1));refreshSeatSelection();}
});

// 座位狀態近即時同步：頁面開啟時每 3 秒更新；切到背景分頁時降低頻率。
let seatSyncTimer = null;
function startSeatStatusSync(){
  if(seatSyncTimer) clearInterval(seatSyncTimer);
  seatSyncTimer = setInterval(() => {
    if(document.visibilityState === "visible") loadSeatStatus();
  }, 3500);
}
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "visible") loadSeatStatus();
});
startSeatStatusSync();

// 囍莉旅遊：按鈕式選項。保留原 select 作為資料來源，按鈕只負責選取。
document.addEventListener("click", function(event) {
    const button = event.target.closest(".xili-choice-btn");
    if (!button) return;
    const group = button.closest(".xili-choice-group");
    if (!group) return;
    const select = document.getElementById(group.dataset.selectId || "");
    if (!select) return;
    select.value = button.dataset.choiceValue ?? "";
    select.dispatchEvent(new Event("change", {bubbles:true}));
    group.querySelectorAll(".xili-choice-btn").forEach(item => {
        item.classList.toggle("is-selected", item === button);
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
    });
});
document.addEventListener("change", function(event) {
    const select = event.target;
    if (!select || !select.id) return;
    const group = document.querySelector(`.xili-choice-group[data-select-id="${CSS.escape(select.id)}"]`);
    if (!group) return;
    group.querySelectorAll(".xili-choice-btn").forEach(button => {
        const selected = (button.dataset.choiceValue ?? "") === select.value;
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
});
