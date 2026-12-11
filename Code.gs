/**************************************************
 * 囍莉旅遊｜網站報名系統資料庫
 * Google Sheets + Google Apps Script
 *
 * 資料配置：
 * 1. 行程設定：GitHub trips.json（靜態網站直接讀取）
 * 2. 上車地點：Google Sheets
 * 3. 每個行程一張旅客名單（第一筆報名時才建立）
 *
 * 旅客欄位：
 * 編號｜團名｜姓名｜出生年月日｜身分證字號｜
 * 電話｜上車點1｜上車點2｜同意人鏡｜房型｜餐食需求
 **************************************************/


/**************************************************
 * 系統設定
 **************************************************/

const CONFIG = {

  TRIP_MANAGEMENT_SHEET: "行程管理",

  BOARDING_SHEET: "上車地點",

  TRIP_HEADERS: [
    "行程編號",
    "團名",
    "日期",
    "類型",
    "價格",
    "報名截止",
    "人數上限",
    "狀態",
    "工作表名稱",
    "出發地",
    "行程天數",
    "是否住宿",
    "房型選項",
    "餐食設定"
  ],

  TRAVELER_HEADERS: [
    "編號",
    "團名",
    "姓名",
    "出生年月日",
    "身分證字號",
    "電話",
    "上車點1",
    "上車點2",
    "同意人鏡",
    "房型",
    "餐食需求"
  ],

  BOARDING_POINTS: [
    "虎尾寮",
    "永康",
    "新營",
    "歸仁",
    "關廟",
    "佳里",
    "學甲",
    "西港"
  ],

  PHOTO_OPTIONS: [
    "同意",
    "不同意"
  ],

  MAX_ROWS: 1000

};


// GitHub Pages 靜態行程資料設定
// Apps Script「專案設定 > 指令碼屬性」需新增：
// GITHUB_TOKEN = 有 Contents: Read and write 權限的 GitHub fine-grained token
// GITHUB_REPO = xilitravel/xili-registration
// GITHUB_BRANCH = main
// GITHUB_TRIPS_PATH = trips.json
const GITHUB_TRIPS_CONFIG = {
  REPO_PROPERTY: "GITHUB_REPO",
  BRANCH_PROPERTY: "GITHUB_BRANCH",
  TOKEN_PROPERTY: "GITHUB_TOKEN",
  PATH_PROPERTY: "GITHUB_TRIPS_PATH",
  DEFAULT_REPO: "xilitravel/xili-registration",
  DEFAULT_BRANCH: "main",
  DEFAULT_PATH: "trips.json"
};


/**************************************************
 * 初始化資料庫
 **************************************************/

function initializeDatabase() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  createTripManagementSheet(ss);

  createBoardingSheet(ss);

  createAllTripSheets();

  installSeatCleanupTrigger_();
  installEditTrigger();

  setBirthDateInputFormat();

  refreshAllDropdowns();

  Logger.log(
    "初始化完成！\n\n" +
    "✓ 行程管理\n" +
    "✓ 上車地點\n" +
    "✓ 行程旅客工作表\n" +
    "✓ 出生日期文字格式\n" +
    "✓ 上車地點下拉選單\n" +
    "✓ 同意人鏡下拉選單"
  );

}


/**************************************************
 * 建立／檢查行程管理工作表
 **************************************************/

function createTripManagementSheet(ss) {

  let sheet = ss.getSheetByName(
    CONFIG.TRIP_MANAGEMENT_SHEET
  );

  if (!sheet) {

    sheet = ss.insertSheet(
      CONFIG.TRIP_MANAGEMENT_SHEET
    );

  }

  const requiredHeaders = CONFIG.TRIP_HEADERS;

  const currentLastColumn = Math.max(
    sheet.getLastColumn(),
    1
  );

  const currentHeaders = sheet.getRange(
    1,
    1,
    1,
    currentLastColumn
  ).getValues()[0];

  requiredHeaders.forEach((header, index) => {

    if (!currentHeaders[index]) {

      sheet.getRange(
        1,
        index + 1
      ).setValue(header);

    }

  });

  sheet.getRange(
    1,
    1,
    1,
    requiredHeaders.length
  )
    .setFontWeight("bold")
    .setBackground("#F4B6D2");

  sheet.setFrozenRows(1);

}


/**************************************************
 * 建立／檢查上車地點工作表
 **************************************************/

function createBoardingSheet(ss) {

  let sheet = ss.getSheetByName(
    CONFIG.BOARDING_SHEET
  );

  if (!sheet) {

    sheet = ss.insertSheet(
      CONFIG.BOARDING_SHEET
    );

  }

  if (sheet.getLastRow() === 0) {

    sheet.getRange("A1:B1").setValues([
      ["上車地點", "啟用"]
    ]);

  }

  const header = sheet.getRange(
    1,
    1,
    1,
    2
  ).getValues()[0];

  if (
    header[0] !== "上車地點" ||
    header[1] !== "啟用"
  ) {

    sheet.getRange("A1:B1").setValues([
      ["上車地點", "啟用"]
    ]);

  }

  const lastRow = sheet.getLastRow();

  let existingPoints = [];

  if (lastRow >= 2) {

    existingPoints = sheet.getRange(
      2,
      1,
      lastRow - 1,
      1
    ).getValues()
      .flat()
      .filter(Boolean)
      .map(value => String(value).trim());

  }

  const newPoints = CONFIG.BOARDING_POINTS.filter(
    point => !existingPoints.includes(point)
  );

  if (newPoints.length > 0) {

    const data = newPoints.map(point => [
      point,
      true
    ]);

    sheet.getRange(
      sheet.getLastRow() + 1,
      1,
      data.length,
      2
    ).setValues(data);

  }

  sheet.getRange("A1:B1")
    .setFontWeight("bold")
    .setBackground("#F4B6D2");

  sheet.setFrozenRows(1);

  sheet.setColumnWidth(1, 180);

  sheet.setColumnWidth(2, 100);

  if (sheet.getLastRow() >= 2) {

    sheet.getRange(
      2,
      2,
      sheet.getLastRow() - 1,
      1
    ).insertCheckboxes();

  }

}


/**************************************************
 * 取得啟用中的上車地點
 **************************************************/

function getBoardingPoints() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sheet = ss.getSheetByName(
    CONFIG.BOARDING_SHEET
  );

  if (!sheet || sheet.getLastRow() < 2) {

    return CONFIG.BOARDING_POINTS;

  }

  const data = sheet.getRange(
    2,
    1,
    sheet.getLastRow() - 1,
    2
  ).getValues();

  const points = data
    .filter(row => {

      const name = row[0];

      const enabled = row[1];

      return name && (
        enabled === true ||
        enabled === "TRUE" ||
        enabled === "啟用"
      );

    })
    .map(row => String(row[0]).trim());

  return points.length
    ? points
    : CONFIG.BOARDING_POINTS;

}


/**************************************************
 * 上車點下拉選單
 **************************************************/

function setBoardingValidation(sheet) {

  if (!sheet) return;

  const rule = SpreadsheetApp
    .newDataValidation()
    .requireValueInList(
      getBoardingPoints(),
      true
    )
    .setAllowInvalid(true)
    .setHelpText(
      "請選擇上車地點，也可以自行輸入特殊上車地點。"
    )
    .build();

  sheet.getRange(
    "G2:H1000"
  ).setDataValidation(rule);

}


/**************************************************
 * 同意人鏡下拉選單
 **************************************************/

function setPhotoConsentValidation(sheet) {

  if (!sheet) return;

  const rule = SpreadsheetApp
    .newDataValidation()
    .requireValueInList(
      CONFIG.PHOTO_OPTIONS,
      true
    )
    .setAllowInvalid(false)
    .setHelpText(
      "請選擇是否同意人鏡。"
    )
    .build();

  sheet.getRange(
    "I2:I1000"
  ).setDataValidation(rule);

}


/**************************************************
 * 更新所有行程工作表下拉選單
 **************************************************/

function refreshBoardingDropdowns() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  ss.getSheets().forEach(sheet => {

    const name = sheet.getName();

    if (
      name === CONFIG.TRIP_MANAGEMENT_SHEET ||
      name === CONFIG.BOARDING_SHEET
    ) {

      return;

    }

    setBoardingValidation(sheet);

  });

}


function refreshPhotoConsentDropdowns() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  ss.getSheets().forEach(sheet => {

    const name = sheet.getName();

    if (
      name === CONFIG.TRIP_MANAGEMENT_SHEET ||
      name === CONFIG.BOARDING_SHEET
    ) {

      return;

    }

    setPhotoConsentValidation(sheet);

  });

}


function refreshAllDropdowns() {

  refreshBoardingDropdowns();

  refreshPhotoConsentDropdowns();

}


/**************************************************
 * 出生日期欄位設定為文字
 **************************************************/

function setBirthDateInputFormat() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  ss.getSheets().forEach(sheet => {

    const name = sheet.getName();

    if (
      name === CONFIG.TRIP_MANAGEMENT_SHEET ||
      name === CONFIG.BOARDING_SHEET
    ) {

      return;

    }

    sheet.getRange(
      "D2:D1000"
    ).setNumberFormat("@");

    removeAgeFormulas(sheet);

  });

}


/**************************************************
 * 移除年紀公式
 **************************************************/

function removeAgeFormulas(sheet) {
  // 新版旅客表已移除「年紀」欄，不再清除任何欄位內容。
  return;
}

/**************************************************
 * 建立行程工作表
 **************************************************/

function createTripSheet(tripName) {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sheetName = sanitizeSheetName(
    tripName
  );

  let sheet = ss.getSheetByName(
    sheetName
  );

  if (!sheet) {

    sheet = ss.insertSheet(
      sheetName
    );

    sheet.getRange(
      1,
      1,
      1,
      CONFIG.TRAVELER_HEADERS.length
    ).setValues([
      CONFIG.TRAVELER_HEADERS
    ]);

    sheet.getRange("A1:K1")
      .setFontWeight("bold")
      .setBackground("#F4B6D2");

    sheet.setFrozenRows(1);

    sheet.setColumnWidth(1, 80);
    sheet.setColumnWidth(2, 150);
    sheet.setColumnWidth(3, 180);
    sheet.setColumnWidth(4, 150);
    sheet.setColumnWidth(5, 180);
    sheet.setColumnWidth(6, 140);
    sheet.setColumnWidth(7, 150);
    sheet.setColumnWidth(8, 150);
    sheet.setColumnWidth(9, 120);
    sheet.setColumnWidth(10, 140);
    sheet.setColumnWidth(11, 220);

  }

  sheet.getRange(
    "D2:D1000"
  ).setNumberFormat("@");

  removeAgeFormulas(sheet);

  setBoardingValidation(sheet);

  setPhotoConsentValidation(sheet);

  return sheet;

}


/**************************************************
 * 工作表名稱處理
 **************************************************/

function sanitizeSheetName(name) {

  let result = String(name)
    .trim()
    .replace(/[\\\/\?\*\[\]:]/g, "")
    .substring(0, 100);

  return result || "未命名行程";

}


/**************************************************
 * 建立所有行程工作表
 **************************************************/

function createAllTripSheets() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sheet = ss.getSheetByName(
    CONFIG.TRIP_MANAGEMENT_SHEET
  );

  if (!sheet || sheet.getLastRow() < 2) return;

  const data = sheet.getRange(
    2,
    1,
    sheet.getLastRow() - 1,
    CONFIG.TRIP_HEADERS.length
  ).getValues();

  data.forEach((row, index) => {

    const tripName = row[1];

    if (!tripName) return;

    const tripSheet = createTripSheet(
      tripName
    );

    sheet.getRange(
      index + 2,
      9
    ).setValue(
      tripSheet.getName()
    );

  });

}


/**************************************************
 * 安裝編輯觸發器
 **************************************************/

function installEditTrigger() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  ScriptApp.getProjectTriggers().forEach(trigger => {

    if (["onEdit", "handleSpreadsheetEdit_"].includes(trigger.getHandlerFunction())) {

      ScriptApp.deleteTrigger(trigger);

    }

  });

  ScriptApp.newTrigger("handleSpreadsheetEdit_")
    .forSpreadsheet(ss)
    .onEdit()
    .create();

}


/**************************************************
 * onEdit
 **************************************************/

function handleSpreadsheetEdit_(e) {

  if (!e || !e.range) return;

  const sheet = e.range.getSheet();

  const name = sheet.getName();

  const row = e.range.getRow();

  const column = e.range.getColumn();

  if (
    name === CONFIG.TRIP_MANAGEMENT_SHEET &&
    row >= 2 &&
    column === 2
  ) {

    const tripName = sheet.getRange(
      row,
      2
    ).getValue();

    if (!tripName) return;

    const tripSheet = createTripSheet(
      tripName
    );

    sheet.getRange(
      row,
      9
    ).setValue(
      tripSheet.getName()
    );

    return;

  }

  if (
    name === CONFIG.BOARDING_SHEET
  ) {
    return;
  }

  // 旅客名單 O 欄「座位」由管理員在 Google Sheets 手動修改時，
  // 同步回 RegistrationOrders 與 SeatReservations；前台每 2 秒讀取 SeatReservations。
  if (row >= 2 && column === 15) {
    syncSeatReservationFromTravelerEdit_(sheet, row);
    return;
  }

  // 出生日期與年紀維持人工輸入
}


function syncSeatReservationFromTravelerEdit_(travelerSheet, editedRow) {
  const rowValues = travelerSheet.getRange(editedRow, 1, 1, 16).getValues()[0];
  const orderId = String(rowValues[11] || "").trim();
  const tripId = String(rowValues[12] || "").trim();
  if (!orderId || !tripId) return; // 舊版／非系統報名資料不猜測訂單歸屬。
  const newSeat = normalizeSeatId_(rowValues[14]);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const orderSheet = ensureSystemSheet_("RegistrationOrders", ORDER_HEADERS_);
    const orderRows = orderSheet.getLastRow() < 2 ? [] : orderSheet.getRange(2,1,orderSheet.getLastRow()-1,ORDER_HEADERS_.length).getValues();
    const orderIndex = orderRows.findIndex(r => String(r[0]) === orderId);
    if (orderIndex < 0) throw new Error("找不到對應報名單：" + orderId);
    const orderRow = orderIndex + 2;
    const travelerLast = travelerSheet.getLastRow();
    const all = travelerSheet.getRange(2,1,Math.max(0,travelerLast-1),16).getValues();
    const orderSeats = [...new Set(all.filter(r => String(r[11]) === orderId).map(r => normalizeSeatId_(r[14])).filter(Boolean))];
    const reservation = ensureSystemSheet_("SeatReservations", SEAT_HEADERS_);
    const last = reservation.getLastRow();
    const values = last < 2 ? [] : reservation.getRange(2,1,last-1,SEAT_HEADERS_.length).getValues();
    const now = new Date();
    const status = String(orderRows[orderIndex][8] || "") === "已結清" ? "confirmed" : "held";
    const holdUntil = status === "confirmed" ? "" : (orderRows[orderIndex][10] || new Date(Date.now()+24*60*60*1000));
    const seatRows = values.map(r => {
      if (String(r[0]) === tripId && String(r[2]) === orderId) return [r[0],r[1],r[2],"released",r[4],now];
      return r;
    });
    orderSeats.forEach(function (seat) {
      const duplicate = values.some(r => String(r[0]) === tripId && normalizeSeatId_(r[1]) === seat &&
        String(r[2]) !== orderId && (String(r[3]) === "confirmed" || (String(r[3]) === "held" && r[4] && new Date(r[4]).getTime() > Date.now())));
      if (duplicate) throw new Error("座位 " + seat + " 已被其他報名單占用，請先確認後再修改。");
      seatRows.push([tripId,seat,orderId,status,holdUntil,now]);
    });
    if (seatRows.length) reservation.getRange(2,1,seatRows.length,SEAT_HEADERS_.length).setValues(seatRows);
    orderSheet.getRange(orderRow,5).setValue(orderSeats.join(","));
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function parseJSONSafe(value, fallback) {
  try {
    if (value === null || value === undefined || value === "") return fallback;
    return JSON.parse(String(value));
  } catch (error) {
    return fallback;
  }
}

/**************************************************
 * 取得行程資料
 **************************************************/

function getTrips() {
  const cache = CacheService.getScriptCache();
  const cacheKey = "XILI_TRIPS_JSON_V1";
  const cached = cache.get(cacheKey);
  if (cached) {
    try { return JSON.parse(cached); } catch (_) {}
  }

  try {
    const trips = readGitHubTrips_();
    // 短暫快取只用於 Apps Script 內部查詢；行程發布成功時會立即清除。
    try { cache.put(cacheKey, JSON.stringify(trips), 10); } catch (_) {}
    return trips;
  } catch (error) {
    // 尚未建立 trips.json 時，僅為舊資料遷移而讀取舊行程管理表。
    const legacyTrips = getTripsFromSheetLegacy_();
    if (legacyTrips.length) return legacyTrips;
    throw error;
  }
}

function getTripsFromSheetLegacy_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.TRIP_MANAGEMENT_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, CONFIG.TRIP_HEADERS.length).getValues();
  const props = PropertiesService.getScriptProperties();
  return data.filter(row => row[1]).map(row => {
    const tripId = String(row[0] || "");
    const meta = parseJSONSafe(props.getProperty("TRIP_META_" + tripId), {});
    const name = String(row[1] || "");
    return {
      tripId: tripId, id: tripId, name: name, title: name,
      date: formatDate(row[2]), type: row[3], price: Number(row[4] || 0),
      deadline: formatDate(row[5]), maxPeople: Number(row[6] || 0),
      status: row[7] || "報名中", sheetName: row[8] || sanitizeSheetName(name),
      departure: row[9] || "台南", description: meta.description || "",
      highlights: Array.isArray(meta.highlights) ? meta.highlights : [],
      boardingPoints: Array.isArray(meta.boardingPoints) ? meta.boardingPoints : [],
      notes: Array.isArray(meta.notes) ? meta.notes : [], image: meta.image || "",
      days: Number(row[10] || (row[3] === "一日遊" ? 1 : 2)),
      lodging: String(row[11] || "否") === "是", roomTypes: splitLines(row[12]),
      meals: parseJSONSafe(row[13], []), dateText: formatDateText(row[2]),
      priceText: row[4] ? "$" + Number(row[4]).toLocaleString() : "待設定"
    };
  });
}

function githubTripsSettings_() {
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty(GITHUB_TRIPS_CONFIG.TOKEN_PROPERTY);
  if (!token) throw new Error("尚未設定 GITHUB_TOKEN。請在 Apps Script 專案設定 > 指令碼屬性新增 GitHub Token。");
  return {
    token: token,
    repo: p.getProperty(GITHUB_TRIPS_CONFIG.REPO_PROPERTY) || GITHUB_TRIPS_CONFIG.DEFAULT_REPO,
    branch: p.getProperty(GITHUB_TRIPS_CONFIG.BRANCH_PROPERTY) || GITHUB_TRIPS_CONFIG.DEFAULT_BRANCH,
    path: p.getProperty(GITHUB_TRIPS_CONFIG.PATH_PROPERTY) || GITHUB_TRIPS_CONFIG.DEFAULT_PATH
  };
}

function githubTripsRequest_(method, url, token, payload) {
  const options = {
    method: method,
    muteHttpExceptions: true,
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    }
  };
  if (payload) {
    options.contentType = "application/json; charset=utf-8";
    options.payload = JSON.stringify(payload);
  }
  const response = UrlFetchApp.fetch(url, options);
  const status = response.getResponseCode();
  const body = response.getContentText();
  if (status < 200 || status >= 300) {
    throw new Error("GitHub 儲存失敗（HTTP " + status + "）：" + body.slice(0, 500));
  }
  return body ? JSON.parse(body) : {};
}

// 一次取得 trips.json 的內容與 SHA，確保內容和版本來自同一次 GitHub 回應。
function readGitHubTripsSnapshot_(forceRefresh) {
  const cache = CacheService.getScriptCache();
  const cacheKey = "XILI_GITHUB_TRIPS_SNAPSHOT_V2";
  if (!forceRefresh) {
    const cached = cache.get(cacheKey);
    if (cached) {
      try {
        const snapshot = JSON.parse(cached);
        if (Array.isArray(snapshot.trips) && snapshot.sha) return snapshot;
      } catch (_) {}
    }
  }

  const s = githubTripsSettings_();
  const fileUrl = "https://api.github.com/repos/" + s.repo + "/contents/" +
    encodeURIComponent(s.path).replace(/%2F/g, "/") +
    "?ref=" + encodeURIComponent(s.branch);
  const response = UrlFetchApp.fetch(fileUrl, {
    method: "get",
    muteHttpExceptions: true,
    headers: {
      Authorization: "Bearer " + s.token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    }
  });
  const status = response.getResponseCode();
  if (status === 404) return { trips: [], sha: null, exists: false };
  if (status < 200 || status >= 300) {
    throw new Error("讀取 GitHub 行程檔失敗（HTTP " + status + "）：" +
      response.getContentText().slice(0, 400));
  }

  const file = JSON.parse(response.getContentText());
  const content = Utilities.newBlob(
    Utilities.base64Decode(String(file.content || "").replace(/\\s/g, ""))
  ).getDataAsString("UTF-8");
  const trips = JSON.parse(content || "[]");
  if (!Array.isArray(trips)) throw new Error("trips.json 格式必須是陣列");
  const snapshot = { trips: trips, sha: file.sha || null, exists: true };
  try { cache.put(cacheKey, JSON.stringify(snapshot), 45); } catch (_) {}
  return snapshot;
}

function readGitHubTrips_() {
  return readGitHubTripsSnapshot_().trips;
}

function putGitHubTripsSnapshot_(trips, message, snapshot) {
  const s = githubTripsSettings_();
  const url = "https://api.github.com/repos/" + s.repo + "/contents/" +
    encodeURIComponent(s.path).replace(/%2F/g, "/");
  const json = JSON.stringify(trips, null, 2) + "\n";
  const payload = {
    message: message || "Update trips.json from 囍莉旅遊 admin",
    content: Utilities.base64Encode(
      Utilities.newBlob(json, "application/json", s.path).getBytes()
    ),
    branch: s.branch
  };
  if (snapshot.sha) payload.sha = snapshot.sha;

  const response = UrlFetchApp.fetch(url, {
    method: "put",
    muteHttpExceptions: true,
    contentType: "application/json; charset=utf-8",
    headers: {
      Authorization: "Bearer " + s.token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    },
    payload: JSON.stringify(payload)
  });
  return {
    status: response.getResponseCode(),
    body: response.getContentText()
  };
}

// 固定內容寫入（例如初次遷移）；遇到 SHA 衝突時重新取得版本再試。
function writeGitHubTrips_(trips, message) {
  let lastError = "";
  for (let attempt = 1; attempt <= 4; attempt++) {
    const snapshot = readGitHubTripsSnapshot_();
    const result = putGitHubTripsSnapshot_(trips, message, snapshot);
    if (result.status >= 200 && result.status < 300) {
      CacheService.getScriptCache().remove("XILI_TRIPS_JSON_V1");
      CacheService.getScriptCache().remove("XILI_GITHUB_TRIPS_SNAPSHOT_V2");
      return true;
    }

    lastError = result.body || "";
    if ((result.status === 409 || result.status === 422) && attempt < 4) {
      Utilities.sleep(300 * attempt);
      continue;
    }
    throw new Error("GitHub 儲存失敗（HTTP " + result.status + "）：" +
      lastError.slice(0, 500));
  }
  throw new Error("GitHub 行程檔版本持續衝突，請稍後再試：" + lastError.slice(0, 300));
}

// 以最新 GitHub 內容為基礎執行新增／修改／刪除，衝突重試時重新合併，避免覆蓋其他人的更新。
function mutateGitHubTrips_(mutator, message) {
  let lastError = "";
  for (let attempt = 1; attempt <= 5; attempt++) {
    const snapshot = readGitHubTripsSnapshot_(attempt > 1);
    const latestTrips = snapshot.trips.slice();
    const nextTrips = mutator(latestTrips) || latestTrips;
    if (!Array.isArray(nextTrips)) throw new Error("行程更新結果格式錯誤，必須是陣列");

    const result = putGitHubTripsSnapshot_(nextTrips, message, snapshot);
    if (result.status >= 200 && result.status < 300) {
      const cache = CacheService.getScriptCache();
      const cacheKey = "XILI_GITHUB_TRIPS_SNAPSHOT_V2";
      let newSha = null;
      try {
        const body = JSON.parse(result.body || "{}");
        newSha = body.content && body.content.sha ? body.content.sha : null;
      } catch (_) {}
      try {
        if (newSha) cache.put(cacheKey, JSON.stringify({
          trips: nextTrips, sha: newSha, exists: true
        }), 45);
        else cache.remove(cacheKey);
        cache.remove("XILI_TRIPS_JSON_V1");
      } catch (_) {}
      return nextTrips;
    }

    lastError = result.body || "";
    if ((result.status === 409 || result.status === 422) && attempt < 5) {
      Utilities.sleep(250 * attempt);
      continue;
    }
    throw new Error("GitHub 儲存失敗（HTTP " + result.status + "）：" +
      lastError.slice(0, 500));
  }
  throw new Error("GitHub 行程檔持續有其他更新，已重試 5 次仍無法儲存。請稍後再試，原有資料未被本次操作覆蓋。");
}

function normalizeTripForPublish_(trip) {
  const name = String(trip.name || trip.title || "").trim();
  if (!name) throw new Error("行程名稱不可空白");
  const id = String(trip.tripId || trip.id || Utilities.getUuid());
  const date = String(trip.date || "");
  const price = Number(trip.price || 0);
  return {
    tripId: id, id: id, name: name, title: name,
    date: date, dateText: date, type: trip.type || "一日遊", price: price,
    priceText: price ? "$" + price.toLocaleString() : "待設定",
    deadline: String(trip.deadline || ""), maxPeople: Number(trip.maxPeople || 0),
    status: trip.status || "報名中",
    // Google Sheets 旅客工作頁以「出團日期 + 團名」命名，便於後台辨識。
    sheetName: sanitizeSheetName((date ? date + " " : "") + name),
    departure: trip.departure || "台南", description: trip.description || "",
    highlights: Array.isArray(trip.highlights) ? trip.highlights : splitLines(trip.highlights),
    boardingPoints: Array.isArray(trip.boardingPoints) ? trip.boardingPoints : splitLines(trip.boardingPoints),
    notes: Array.isArray(trip.notes) ? trip.notes : splitLines(trip.notes),
    image: trip.image || "", days: Number(trip.days || (trip.type === "一日遊" ? 1 : 2)),
    lodging: trip.lodging === true, roomTypes: Array.isArray(trip.roomTypes) ? trip.roomTypes : splitLines(trip.roomTypes),
    meals: Array.isArray(trip.meals) ? trip.meals : [], registeredPeople: Number(trip.registeredPeople || 0),
    staffSeatIds: Array.isArray(trip.staffSeatIds) ? [...new Set(trip.staffSeatIds.map(String))] : []
  };
}

function migrateTripsToGitHub() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("TRIPS_GITHUB_MIGRATED") === "1") {
    return { migrated: false, message: "行程資料已完成遷移", count: readGitHubTrips_().length };
  }
  const existing = readGitHubTrips_();
  if (existing.length) {
    props.setProperty("TRIPS_GITHUB_MIGRATED", "1");
    return { migrated: false, message: "GitHub 已有行程資料，不需遷移", count: existing.length };
  }
  const legacy = getTripsFromSheetLegacy_();
  writeGitHubTrips_(legacy, "Migrate existing trips from Google Sheets to trips.json");
  props.setProperty("TRIPS_GITHUB_MIGRATED", "1");
  return { migrated: legacy.length > 0, message: "舊行程資料遷移完成", count: legacy.length };
}

/**************************************************
 * 日期格式
 **************************************************/

function formatDate(value) {

  if (!value) return "";

  if (value instanceof Date) {

    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      "yyyy-MM-dd"
    );

  }

  return String(value);

}


function formatDateText(value) {

  if (!value) return "";

  if (value instanceof Date) {

    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      "M/d（E）"
    );

  }

  return String(value);

}


function splitLines(value) {

  if (!value) return [];

  return String(value)
    .split(/\r?\n/)
    .map(item => item.trim())
    .filter(Boolean);

}


/**************************************************
 * 新增／修改行程
 **************************************************/

function saveTrip(trip) {
  if (!trip) throw new Error("缺少行程資料");
  const normalized = normalizeTripForPublish_(trip);
  const props = PropertiesService.getScriptProperties();
  let usedLegacy = false;

  mutateGitHubTrips_(function (latestTrips) {
    let trips = latestTrips;
    if (!trips.length && props.getProperty("TRIPS_GITHUB_MIGRATED") !== "1") {
      const legacy = getTripsFromSheetLegacy_();
      if (legacy.length) {
        trips = legacy;
        usedLegacy = true;
      }
    }

    const index = trips.findIndex(function (item) {
      return String(item.id || item.tripId) === normalized.id;
    });
    if (index >= 0) trips[index] = normalized;
    else trips.push(normalized);

    trips.sort(function (a, b) {
      return String(a.date || "").localeCompare(String(b.date || ""));
    });
    return trips;
  }, "Publish trip: " + normalized.name);

  if (usedLegacy || props.getProperty("TRIPS_GITHUB_MIGRATED") !== "1") {
    props.setProperty("TRIPS_GITHUB_MIGRATED", "1");
  }

  // 新增／修改行程成功後，同步建立 Google Sheets 對應工作頁。
  // 工作頁名稱由 normalizeTripForPublish_ 設為「日期 團名」。
  const travelerSheet = ensureTripTravelerSheet_(normalized);
  SpreadsheetApp.flush();

  return {
    tripId: normalized.id,
    name: normalized.name,
    sheetName: travelerSheet.getName(),
    message: "行程已儲存，Google Sheets 旅客工作頁已同步建立／更新"
  };
}


/**
 * 依完整 tripId 清除系統表中的相關資料列。
 * RegistrationOrders：B 欄為 tripId（A=orderId）。
 * SeatReservations：A 欄為 tripId。
 * 由底往上刪除，避免列號位移；不依付款或座位狀態篩選。
 */
function purgeDeletedTripSystemRows_(tripId) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const key = String(tripId || "").trim();
  if (!key) throw new Error("清理資料時缺少 tripId");

  const specs = [
    { name: "RegistrationOrders", tripIdColumn: 2 },
    { name: "SeatReservations", tripIdColumn: 1 }
  ];
  const counts = { deletedOrders: 0, deletedSeatReservations: 0 };

  specs.forEach(function (spec) {
    const sh = ss.getSheetByName(spec.name);
    if (!sh || sh.getLastRow() < 2) return;
    const lastRow = sh.getLastRow();
    const lastColumn = Math.max(sh.getLastColumn(), spec.tripIdColumn);
    const data = sh.getRange(2, 1, lastRow - 1, lastColumn).getValues();
    const kept = [];
    let removed = 0;

    // 先在記憶體中篩選，再用一次 setValues + 一次 clearContent 寫回。
    // 不逐筆 deleteRow，避免大量逐列呼叫 Sheets 造成刪除卡頓。
    data.forEach(function (row) {
      if (String(row[spec.tripIdColumn - 1] || "").trim() === key) {
        removed++;
      } else {
        kept.push(row);
      }
    });

    if (removed) {
      if (kept.length) {
        sh.getRange(2, 1, kept.length, lastColumn).setValues(kept);
      }
      const firstClearRow = 2 + kept.length;
      const clearCount = lastRow - firstClearRow + 1;
      if (clearCount > 0) {
        sh.getRange(firstClearRow, 1, clearCount, lastColumn).clearContent();
      }
    }

    if (spec.name === "RegistrationOrders") counts.deletedOrders = removed;
    if (spec.name === "SeatReservations") counts.deletedSeatReservations = removed;
  });

  return counts;
}

/** 一次性清理已刪除行程殘留的繳費訂單與座位紀錄。 */
function cleanupOrphanTripSystemRowsById() {
  const ui = SpreadsheetApp.getUi();
  const answer = ui.prompt(
    "清理已刪行程的訂單／座位殘留",
    "輸入已刪除行程的完整 tripId（可從 RegistrationOrders B 欄或 SeatReservations A 欄複製）：",
    ui.ButtonSet.OK_CANCEL
  );
  if (answer.getSelectedButton() !== ui.Button.OK) return;

  const tripId = String(answer.getResponseText() || "").trim();
  if (!tripId) {
    ui.alert("未輸入 tripId，沒有刪除任何資料。");
    return;
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let result;
  try {
    result = purgeDeletedTripSystemRows_(tripId);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  ui.alert(
    "清理完成\\n行程 ID：" + tripId +
    "\\n繳費／報名訂單：" + result.deletedOrders + " 筆" +
    "\\n座位保留紀錄：" + result.deletedSeatReservations + " 筆"
  );
}

function deleteTrip(tripId) {
  const id = String(tripId || "").trim();
  if (!id) throw new Error("缺少行程編號");

  let deletedTrip = null;

  // 先從最新 trips.json 找到完整行程資訊，取得對應的旅客工作表名稱。
  // mutateGitHubTrips_ 成功寫入 GitHub 後才會繼續刪除 Google Sheets 工作頁。
  const remainingTrips = mutateGitHubTrips_(function (latestTrips) {
    const nextTrips = latestTrips.filter(function (item) {
      const matches = String(item.id || item.tripId || "") === id;
      if (matches) deletedTrip = item;
      return !matches;
    });
    return nextTrips;
  }, "Delete trip: " + id);

  if (!deletedTrip) throw new Error("找不到指定行程");

  // 行程已成功從 trips.json 移除；同步清除訂單與座位保留紀錄。
  // 清除時鎖住系統表，避免與同時送出的報名資料交錯。
  const cleanupLock = LockService.getScriptLock();
  cleanupLock.waitLock(30000);
  let linkedDataCleanup = { deletedOrders: 0, deletedSeatReservations: 0 };
  try {
    linkedDataCleanup = purgeDeletedTripSystemRows_(id);
  } finally {
    cleanupLock.releaseLock();
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const deletedSheets = [];

  // 本版工作頁名稱為「日期 團名」；同時相容舊版「團名」及「團名_ID」工作頁。
  const candidateNames = [
    tripSheetName_(deletedTrip),
    sanitizeSheetName(deletedTrip.sheetName || deletedTrip.title || deletedTrip.name || ""),
    (sanitizeSheetName(deletedTrip.title || deletedTrip.name || "").substring(0, 75) +
      "_" + id.replace(/-/g, "").substring(0, 8)).substring(0, 99)
  ];
  const reservedNames = [CONFIG.TRIP_MANAGEMENT_SHEET, CONFIG.BOARDING_SHEET,
    "RegistrationOrders", "SeatReservations", "Blacklist",
    "CancellationHistory", "管理員重點提醒"];
  candidateNames.filter(Boolean).forEach(function (candidateName) {
    if (reservedNames.includes(candidateName) || deletedSheets.includes(candidateName)) return;
    // 如果其他行程也指向相同工作頁名稱，保留該工作頁，避免誤刪共用資料。
    const shared = remainingTrips.some(function (item) {
      const otherId = String(item.id || item.tripId || "");
      if (otherId === id) return false;
      return tripSheetName_(item) === candidateName ||
        sanitizeSheetName(item.sheetName || item.title || item.name || "") === candidateName;
    });
    if (shared) return;
    const sheet = ss.getSheetByName(candidateName);
    if (sheet) {
      ss.deleteSheet(sheet);
      deletedSheets.push(candidateName);
    }
  });

  SpreadsheetApp.flush();
  return {
    tripId: id,
    deletedSheets: deletedSheets,
    deletedOrders: linkedDataCleanup.deletedOrders,
    deletedSeatReservations: linkedDataCleanup.deletedSeatReservations,
    message: "行程已刪除；已清除繳費／報名訂單 " +
      linkedDataCleanup.deletedOrders + " 筆、座位保留 " +
      linkedDataCleanup.deletedSeatReservations + " 筆" +
      (deletedSheets.length ? "，並刪除對應旅客工作頁" : "；未找到對應旅客工作頁")
  };
}


/**************************************************
 * 新增上車地點
 **************************************************/

function addBoardingPoint(point) {

  const name = typeof point === "string"
    ? point
    : point.name;

  const locationName = String(
    name || ""
  ).trim();

  if (!locationName) {

    throw new Error("上車地點名稱不可空白");

  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sheet = ss.getSheetByName(
    CONFIG.BOARDING_SHEET
  );

  if (!sheet) {

    throw new Error(
      "找不到上車地點工作表"
    );

  }

  const existing = getAllBoardingPoints();

  if (
    existing.some(
      item => item.name === locationName
    )
  ) {

    throw new Error("此上車地點已存在");

  }

  sheet.appendRow([
    locationName,
    true
  ]);

  sheet.getRange(
    sheet.getLastRow(),
    2
  ).insertCheckboxes();

  refreshBoardingDropdowns();

  return {

    name: locationName,

    message: "上車地點已新增"

  };

}


/**************************************************
 * 取得全部上車地點
 **************************************************/

function getAllBoardingPoints() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sheet = ss.getSheetByName(
    CONFIG.BOARDING_SHEET
  );

  if (!sheet || sheet.getLastRow() < 2) {

    return [];

  }

  return sheet.getRange(
    2,
    1,
    sheet.getLastRow() - 1,
    2
  ).getValues()
    .filter(row => row[0])
    .map(row => ({

      name: String(row[0]).trim(),

      enabled: row[1] === true ||
        row[1] === "TRUE" ||
        row[1] === "啟用"

    }));

}


/**************************************************
 * 刪除上車地點
 **************************************************/

function deleteBoardingPoint(pointId) {

  const name = String(
    pointId || ""
  ).trim();

  if (!name) {

    throw new Error("缺少上車地點名稱");

  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sheet = ss.getSheetByName(
    CONFIG.BOARDING_SHEET
  );

  if (!sheet || sheet.getLastRow() < 2) {

    throw new Error("找不到上車地點資料");

  }

  const names = sheet.getRange(
    2,
    1,
    sheet.getLastRow() - 1,
    1
  ).getValues().flat();

  const index = names.findIndex(
    item => String(item).trim() === name
  );

  if (index < 0) {

    throw new Error("找不到指定上車地點");

  }

  sheet.deleteRow(index + 2);

  refreshBoardingDropdowns();

  return {

    name: name,

    message: "上車地點已刪除"

  };

}


/**************************************************
 * 取得所有行程的報名資料
 **************************************************/

function getRegistrations() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const trips = getTrips();
  const tripById = {};
  const legacyNameCounts = {};
  const uniqueLegacyTripBySheet = {};

  trips.forEach(function (trip) {
    const tripId = String(trip.id || trip.tripId || "");
    const tripName = String(trip.name || trip.title || trip.sheetName || "");
    const legacySheetName = String(trip.sheetName || sanitizeSheetName(tripName));
    const dedicatedSheetName = tripSheetName_(trip);

    if (tripId) tripById[tripId] = { tripId: tripId, tripName: tripName };
    legacyNameCounts[legacySheetName] = (legacyNameCounts[legacySheetName] || 0) + 1;
    uniqueLegacyTripBySheet[legacySheetName] = { tripId: tripId, tripName: tripName };
    uniqueLegacyTripBySheet[dedicatedSheetName] = { tripId: tripId, tripName: tripName };
  });

  // 系統工作表及備份表不屬於旅客名單，不必讀取。
  const excluded = new Set([
    CONFIG.TRIP_MANAGEMENT_SHEET, CONFIG.BOARDING_SHEET,
    "RegistrationOrders", "SeatReservations", "Blacklist",
    "CancellationHistory", "管理員重點提醒"
  ]);
  const registrations = [];
  // 旅客名單實際使用 A:O；固定讀取 15 欄，避免 getDataRange 因格式或多餘欄位擴大讀取量。
  const DATA_COLUMNS = 16;

  ss.getSheets().forEach(function (sheet) {
    const sheetName = sheet.getName();
    if (excluded.has(sheetName) || /^SeatReservations_backup_/i.test(sheetName)) return;

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return;

    // 只讀旅客名單所需的 A:O，不讀取工作表中可能存在的其他欄位。
    const sheetValues = sheet.getRange(1, 1, lastRow, DATA_COLUMNS).getDisplayValues();
    if (!sheetValues || sheetValues.length < 2) return;

    const headers = (sheetValues[0] || [])
      .map(function (header) { return String(header || "").trim(); });
    const headerMap = {};
    headers.forEach(function (header, index) {
      if (header) headerMap[header] = index;
    });

    const mappedTrip = uniqueLegacyTripBySheet[sheetName] || null;
    // 跳過非旅客工作表；舊版行程表仍可透過已知行程工作表名稱相容。
    const hasTravelerHeaders = headerMap["姓名"] !== undefined ||
      (mappedTrip && (headers[0] === "編號" || headers[2] === "姓名"));
    if (!hasTravelerHeaders) return;

    const col = function (name, fallback) {
      return headerMap[name] !== undefined ? headerMap[name] : fallback;
    };
    const hasTripIdColumn = headerMap["行程ID"] !== undefined;
    const isAmbiguousLegacySheet = legacyNameCounts[sheetName] > 1 &&
      !hasTripIdColumn && !/_([0-9a-f]{8})$/i.test(sheetName);

    for (let index = 1; index < sheetValues.length; index++) {
      const row = sheetValues[index];
      const name = row[col("姓名", 0)];
      if (!name || !String(name).trim()) continue;

      const rowTripId = hasTripIdColumn
        ? String(row[col("行程ID", -1)] || "").trim()
        : "";
      let tripInfo = rowTripId ? tripById[rowTripId] : null;
      if (!tripInfo && mappedTrip && !isAmbiguousLegacySheet) tripInfo = mappedTrip;

      const unresolvedLegacy = !tripInfo && isAmbiguousLegacySheet;
      const idNumber = String(row[col("身分證字號", 2)] || "").trim();
      registrations.push({
        registrationId: sheetName + "_" + (index + 1),
        tripId: tripInfo ? tripInfo.tripId : "",
        tripName: tripInfo ? tripInfo.tripName :
          (unresolvedLegacy ? sheetName + "（舊資料，行程歸屬待確認）" : sheetName),
        sheetName: sheetName,
        rowNumber: index + 1,
        name: name,
        birthDate: row[col("出生年月日", 1)] || "",
        // 完整字號只回傳給已通過管理員 token 驗證的後台。
        idNumber: idNumber,
        idMasked: idNumber ? "＊" : "",
        phone: row[col("電話", 3)] || "",
        boarding1: row[col("上車點1", 6)] || "",
        boarding2: row[col("上車點2", 7)] || "",
        photoConsent: row[col("同意人鏡", 8)] || "",
        room: row[col("房型", 9)] || "",
        meals: row[col("餐食需求", 10)] || "",
        orderId: row[col("報名單號", -1)] || "",
        documentType: row[col("證件類型", 15)] || "national_id"
      });
    }
  });

  return registrations;
}


/**************************************************
 * 管理員驗證（報名個資 API）
 * Script Properties 需設定 ADMIN_PASSWORD
 **************************************************/
/**
 * 快速取得各行程報名人數。
 * 只讀取工作表標題列與姓名欄，不讀取生日、身分證、電話、上車點等個資欄位。
 * trips 由已登入的後台傳入，避免此快速 API 再次向 GitHub 讀取 trips.json。
 */
function getTripRegistrationCounts_(tripDescriptors) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const descriptors = Array.isArray(tripDescriptors) ? tripDescriptors : [];
  const result = {};

  // 依行程日期＋名稱直接定位工作表，不再掃描整本試算表或讀取旅客個資。
  descriptors.forEach(function (trip) {
    const id = String(trip.id || trip.tripId || "").trim();
    const name = String(trip.name || trip.title || "").trim();
    const date = String(trip.date || "").trim();
    if (!id || !name) return;

    const sheetName = sanitizeSheetName((date ? date + " " : "") + name).substring(0, 99);
    const sheet = ss.getSheetByName(sheetName);

    // 每位旅客各佔一列，第 1 列為表頭；只取最後資料列位置。
    result[id] = sheet ? Math.max(0, sheet.getLastRow() - 1) : 0;
  });

  return result;
}

function adminLogin(password) {
  const props = PropertiesService.getScriptProperties();
  const savedPassword = props.getProperty("ADMIN_PASSWORD");
  if (!savedPassword) throw new Error("尚未設定管理員密碼，請先到 Apps Script 專案設定新增 ADMIN_PASSWORD。 ");
  if (String(password || "") !== savedPassword) throw new Error("管理員密碼錯誤。 ");
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put("ADMIN_TOKEN_" + token, "1", 1800);
  return { token: token, expiresIn: 1800 };
}

function requireAdminToken(token) {
  if (!token || CacheService.getScriptCache().get("ADMIN_TOKEN_" + token) !== "1") {
    throw new Error("管理員登入已失效，請重新登入。 ");
  }
  return true;
}

// 僅在管理員按下「查看」時，單筆讀取身分證字號；不隨整批名單傳送。
function adminRevealRegistrationId_(payload) {
  const sheetName = String(payload.sheetName || "").trim();
  const rowNumber = Number(payload.rowNumber);
  if (!sheetName || !Number.isInteger(rowNumber) || rowNumber < 2) {
    throw new Error("報名資料定位資訊不正確。");
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sheet || rowNumber > sheet.getLastRow()) {
    throw new Error("找不到這筆報名資料，請重新整理名單。");
  }

  const values = sheet.getDataRange().getDisplayValues();
  const headers = (values[0] || []).map(value => String(value || "").trim());
  let idColumn = headers.indexOf("身分證字號");
  if (idColumn < 0) idColumn = headers.indexOf("身分證");
  if (idColumn < 0) throw new Error("找不到身分證字號欄位。");

  return { idNumber: String(values[rowNumber - 1]?.[idColumn] || "").trim() };
}

/**************************************************
 * 管理員重點提醒（獨立資料表；與旅客注意事項 trip.notes 分開）
 **************************************************/
const ADMIN_REMINDERS_SHEET = "管理員重點提醒";

function getAdminRemindersSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(ADMIN_REMINDERS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(ADMIN_REMINDERS_SHEET);
    sheet.appendRow(["提醒編號", "行程編號", "行程名稱", "提醒內容", "建立時間", "更新時間"]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function adminGetTripReminders_(tripId) {
  const sheet = getAdminRemindersSheet_();
  const values = sheet.getDataRange().getValues();
  const key = String(tripId || "").trim();
  return values.slice(1).filter(row => String(row[1] || "").trim() === key && String(row[3] || "").trim())
    .map(row => ({ id: String(row[0] || ""), tripId: String(row[1] || ""), tripName: String(row[2] || ""), content: String(row[3] || ""), updatedAt: row[5] ? new Date(row[5]).toISOString() : "" }));
}

function adminSaveTripReminder_(payload) {
  const tripId = String(payload.tripId || "").trim();
  const content = String(payload.content || "").trim();
  const reminderId = String(payload.reminderId || "").trim();
  if (!tripId) throw new Error("請先選擇行程");
  if (!content) throw new Error("提醒內容不可空白");
  if (content.length > 1000) throw new Error("提醒內容最多 1000 字");
  const trip = getTrips().find(item => String(item.tripId || item.id || "") === tripId) || {};
  const tripName = String(trip.name || trip.title || trip.tripName || tripId);
  const sheet = getAdminRemindersSheet_();
  const now = new Date();
  const values = sheet.getDataRange().getValues();
  if (reminderId) {
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === reminderId && String(values[i][1]) === tripId) {
        sheet.getRange(i + 1, 3, 1, 2).setValues([[tripName, content]]);
        sheet.getRange(i + 1, 6).setValue(now);
        return { id: reminderId, tripId, tripName, content };
      }
    }
    throw new Error("提醒不存在或已被刪除");
  }
  const id = Utilities.getUuid();
  sheet.appendRow([id, tripId, tripName, content, now, now]);
  return { id, tripId, tripName, content };
}

function adminDeleteTripReminder_(payload) {
  const tripId = String(payload.tripId || "").trim();
  const reminderId = String(payload.reminderId || "").trim();
  if (!tripId || !reminderId) throw new Error("提醒資料不完整");
  const sheet = getAdminRemindersSheet_();
  const values = sheet.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    if (String(values[i][0]) === reminderId && String(values[i][1]) === tripId) {
      sheet.deleteRow(i + 1);
      return { deleted: true };
    }
  }
  throw new Error("提醒不存在或已被刪除");
}

/**************************************************
 * API：GET
 **************************************************/

function doGet(e) {

  const action = e &&
    e.parameter &&
    e.parameter.action
      ? e.parameter.action
      : "test";

  try {

    switch (action) {

      case "trips": {
        const tripsPayload = { success: true, data: getTrips() };
        const callback = String(e.parameter.callback || "");
        if (callback && /^[A-Za-z_$][A-Za-z0-9_$]{0,80}$/.test(callback)) {
          return ContentService
            .createTextOutput(callback + "(" + JSON.stringify(tripsPayload) + ");")
            .setMimeType(ContentService.MimeType.JAVASCRIPT);
        }
        return outputResponse(tripsPayload);
      }
case "seatStatus":
        return outputResponse({ success: true, data: getSeatStatus_(
          e.parameter.tripId || "",
          e.parameter.sessionId || "",
          e.parameter.orderId || ""
        ) });

      case "boardingPoints":

        return outputResponse({

          success: true,

          data: getBoardingPoints()

        });


      case "test":

        return outputResponse({

          success: true,

          message: "囍莉旅遊 API 正常",

          trips: getTrips().length,

          boardingPoints: getBoardingPoints()

        });


      default:

        return outputResponse({

          success: false,

          message: "未知的 API action"

        });

    }

  } catch (error) {

    return outputResponse({

      success: false,

      message: error.message

    });

  }

}


/**************************************************
 * API：POST
 **************************************************/

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error("沒有收到 POST 資料");
    }

    const payload = JSON.parse(e.postData.contents);
    const action = String(payload.action || "submitRegistration").trim();

    Logger.log("收到 POST action：" + action);
    Logger.log("收到 POST action：" + action);

    let result;

    switch (action) {
      case "seatStatus":
        result = getSeatStatus_(payload.tripId || "", payload.sessionId || "", payload.orderId || "");
        break;

      case "adminLogin":
        result = adminLogin(payload.password);
        break;

      case "adminGetRegistrations":
        requireAdminToken(payload.token);
        result = getRegistrations();
        break;

      case "adminGetTripRegistrationCounts":
        requireAdminToken(payload.token);
        result = getTripRegistrationCounts_(payload.trips || []);
        break;
      case "adminRevealRegistrationId":
        requireAdminToken(payload.token);
        result = adminRevealRegistrationId_(payload);
        break;

      case "adminGetTripReminders":
        requireAdminToken(payload.token);
        result = adminGetTripReminders_(payload.tripId);
        break;

      case "adminSaveTripReminder":
        requireAdminToken(payload.token);
        result = adminSaveTripReminder_(payload);
        break;

      case "adminDeleteTripReminder":
        requireAdminToken(payload.token);
        result = adminDeleteTripReminder_(payload);
        break;

      case "adminGetOrders":
        requireAdminToken(payload.token);
        result = adminGetOrders_();
        break;

      case "adminUpdatePayment":
        requireAdminToken(payload.token);
        result = adminUpdatePayment_(payload);
        break;

      case "adminExtendHold":
        requireAdminToken(payload.token);
        result = adminExtendHold_(payload.orderId, payload.hours || 24);
        break;

      case "adminCancelRegistration":
        requireAdminToken(payload.token);
        result = adminCancelRegistration_(payload);
        break;

      case "adminGetBlacklist":
        requireAdminToken(payload.token);
        result = adminGetBlacklist_();
        break;

      case "submitRegistration":
        result = submitRegistration(payload);
        break;

      case "updateRegistration":
        result = updateRegistration_(payload);
        break;

      case "selectSeat":
        result = holdSeatSelection_(payload.tripId, payload.seatId, payload.sessionId, true, payload.orderId);
        break;

      case "releaseSeatSelection":
        result = holdSeatSelection_(payload.tripId, payload.seatId, payload.sessionId, false, payload.orderId);
        break;

      case "migrateTrips":
        requireAdminToken(payload.token);
        result = migrateTripsToGitHub();
        break;

      case "saveTrip":
      case "save_trip":
        requireAdminToken(payload.token);
        if (!payload.trip) throw new Error("沒有收到行程資料 (payload.trip)");
        result = saveTrip(payload.trip);
        break;

      case "deleteTrip":
      case "delete_trip":
        requireAdminToken(payload.token);
        result = deleteTrip(payload.tripId || payload.id);
        break;

      case "addBoardingPoint":
      case "add_boarding_point":
        result = addBoardingPoint(payload.boardingPoint || payload.point || payload.name);
        break;

      case "deleteBoardingPoint":
      case "delete_boarding_point":
        result = deleteBoardingPoint(
          payload.boardingPointId || payload.boardingPoint || payload.point || payload.name
        );
        break;

      default:
        throw new Error("未知的 API action：" + action + "。收到的 payload：" + JSON.stringify(payload));
    }

    return outputResponse({
      success: true,
      data: result,
      message: "操作成功"
    });

  } catch (error) {
    Logger.log("POST API 錯誤：" + error.message);
    Logger.log(error.stack || "");

    return outputResponse({
      success: false,
      message: error.message,
      error: error.stack || ""
    });
  }
}


/**************************************************
 * 提交報名資料
 **************************************************/

function ensureSystemSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  let created = false;
  if (!sh) { sh = ss.insertSheet(name); created = true; }
  const existing = sh.getRange(1, 1, 1, headers.length).getValues()[0];
  let changed = false;
  const merged = headers.map((header, index) => {
    if (!existing[index]) { changed = true; return header; }
    return existing[index];
  });
  if (changed) sh.getRange(1, 1, 1, headers.length).setValues([merged]);
  if (created) sh.setFrozenRows(1);
  return sh;
}

const ORDER_HEADERS_ = ["orderId","tripId","tripName","travelerCount","seatIds","paymentMethod","amountDue","amountPaid","paymentStatus","createdAt","holdUntil","paidAt","cancelledAt","cancelReason","unexcusedCancel","mainName","mainPhone","identityKey"];
const SEAT_HEADERS_ = ["tripId","seatId","orderId","status","holdUntil","updatedAt"];
const BLACKLIST_HEADERS_ = ["identityKey","name","phone","unexcusedCount","reason","createdAt"];


/**
 * 座位編號固定以文字處理，避免 Google Sheets 將 1-3 誤判成日期。
 * 舊資料若已被轉成 Date，依試算表時區還原為 M-d（例如 1-3）。
 */
function normalizeSeatId_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, "Asia/Taipei", "M-d");
  }
  return String(value == null ? "" : value).trim();
}

/** 新增座位紀錄：先將 B 欄設為純文字，再寫入資料。 */
function appendSeatReservation_(sh, tripId, seatId, orderId, status, holdUntil, updatedAt) {
  const row = sh.getLastRow() + 1;
  sh.getRange(row, 2).setNumberFormat("@");
  sh.getRange(row, 1, 1, SEAT_HEADERS_.length).setValues([[
    tripId, String(seatId), orderId, status, holdUntil || "", updatedAt || new Date()
  ]]);
  return row;
}

/**
 * 一次性修復舊 SeatReservations 的日期型 seatId。
 * 執行前會先複製整張工作表作備份；若遇到無法安全還原的日期，會停止且不修改資料。
 * 請人工確認備份工作表建立後，再執行本函式。
 */
function repairSeatReservationSeatIds() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName("SeatReservations");
    if (!sh) throw new Error("找不到 SeatReservations 工作表");
    const lastRow = sh.getLastRow();
    if (lastRow < 2) return {success:true, message:"沒有座位資料需要修復", repaired:0};

    const range = sh.getRange(2, 2, lastRow - 1, 1);
    const values = range.getValues();
    const converted = [];
    let repaired = 0;
    values.forEach((row, i) => {
      const value = row[0];
      if (value instanceof Date && !isNaN(value.getTime())) {
        const seatId = Utilities.formatDate(value, "Asia/Taipei", "M-d");
        const match = /^(1[0-2]|[1-9])-([1-5])$/.exec(seatId);
        if (!match) throw new Error("第 " + (i + 2) + " 列 B 欄日期無法安全還原：" + value.toISOString() + "。未修改任何資料。");
        converted.push([seatId]);
        repaired++;
      } else {
        const seatId = String(value == null ? "" : value).trim();
        if (seatId && !/^(1[0-2]|[1-9])-([1-5])$/.test(seatId)) {
          throw new Error("第 " + (i + 2) + " 列 B 欄不是有效座位編號：" + seatId + "。未修改任何資料。");
        }
        converted.push([seatId]);
      }
    });

    const stamp = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyyMMdd_HHmmss");
    const backupName = ("SeatReservations_backup_" + stamp).substring(0, 99);
    sh.copyTo(ss).setName(backupName);
    range.setNumberFormat("@");
    range.setValues(converted);
    SpreadsheetApp.flush();
    return {success:true, backupSheet:backupName, repaired:repaired, checked:converted.length};
  } finally {
    lock.releaseLock();
  }
}

function getTripById_(tripId) {
  const trip = getTrips().find(t => String(t.id || t.tripId) === String(tripId));
  if (!trip) throw new Error("找不到這筆行程，請重新整理頁面後再報名");
  return trip;
}
function tripSheetName_(trip) {
  const name = String(trip.name || trip.title || "行程").trim();
  const date = String(trip.date || "").trim();
  const base = sanitizeSheetName((date ? date + " " : "") + name);
  return base.substring(0, 99);
}
function ensureTripTravelerSheet_(trip) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = tripSheetName_(trip);
  let sh = ss.getSheetByName(name);
  const headers = CONFIG.TRAVELER_HEADERS.concat(["報名單號","行程ID","付款方式","座位","證件類型"]);
  if (!sh) sh = ss.insertSheet(name);
  const current = sh.getRange(1, 1, 1, headers.length).getValues()[0];
  let changed = false;
  const merged = headers.map((header, index) => {
    if (!current[index]) { changed = true; return header; }
    return current[index];
  });
  if (changed) sh.getRange(1, 1, 1, headers.length).setValues([merged]);
  return sh;
}


/**************************************************
 * 一次性補建／同步所有 GitHub 行程的 Google Sheets 工作頁
 * 安裝新版後，可在 Apps Script 手動執行此函式一次，補回之前未建立的工作頁。
 **************************************************/
function syncTripSheetsFromGitHub() {
  const trips = readGitHubTrips_();
  const results = [];
  trips.forEach(function (trip) {
    const normalized = normalizeTripForPublish_(trip);
    const sheet = ensureTripTravelerSheet_(normalized);
    results.push({ tripId: normalized.id, name: normalized.name, sheetName: sheet.getName() });
  });
  SpreadsheetApp.flush();
  return {
    totalTrips: trips.length,
    syncedSheets: results.length,
    sheets: results,
    message: "已同步建立／更新 GitHub 行程對應的 Google Sheets 工作頁"
  };
}

function cleanExpiredSeats_(tripId) {
  const sh = ensureSystemSheet_("SeatReservations", SEAT_HEADERS_);
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return;
  const rows = sh.getRange(2,1,lastRow-1,SEAT_HEADERS_.length).getValues();
  const now = Date.now();
  let changed = false;
  const statusAndUpdated = rows.map(r => {
    let status = r[3], updated = r[5];
    if (String(r[0]) === String(tripId) && status === "held" && r[4] && new Date(r[4]).getTime() <= now) {
      status = "released";
      updated = new Date();
      changed = true;
    }
    return [status, r[4], updated];
  });
  // 一次批次寫回 D:F，避免逐格 setValue 拖慢座位操作。
  if (changed) sh.getRange(2,4,rows.length,3).setValues(statusAndUpdated);
}

function getSeatStatus_(tripId, sessionId, orderId) {
  if (!tripId) throw new Error("缺少行程 ID");
  // 狀態查詢只讀取資料，不必搶全域 ScriptLock，也不在每次輪詢時清理整張表。
  const sh = ensureSystemSheet_("SeatReservations", SEAT_HEADERS_);
  const now = Date.now();
  const rows = sh.getLastRow() < 2 ? [] : sh.getRange(2,1,sh.getLastRow()-1,SEAT_HEADERS_.length).getValues();
  const result = rows
    .filter(r => {
      if (String(r[0]) !== String(tripId)) return false;
      const status = String(r[3]);
      if (status === "confirmed") return true;
      return status === "held" && r[4] && new Date(r[4]).getTime() > now;
    })
    .map(r => ({
      seatId: normalizeSeatId_(r[1]),
      status: String(r[3]) === "confirmed" ? "confirmed" : "pending",
      holdUntil: r[4] ? new Date(r[4]).toISOString() : "",
      mine: (!!(orderId && String(r[2]) === String(orderId))) ||
            (!!(sessionId && String(r[2]) === "TEMP:" + String(sessionId)))
    }));
  const trip = getTripById_(tripId);
  (Array.isArray(trip.staffSeatIds) ? trip.staffSeatIds : []).forEach(seatId => {
    if (!result.some(x => x.seatId === String(seatId))) result.push({seatId:String(seatId),status:"staff",holdUntil:""});
  });
  return result;
}

/**
 * 客人點選座位時建立短暫保留，讓其他開啟中的報名頁在下一次輪詢時看到。
 * 暫選保留 5 分鐘；成功送出報名後轉成正式 24 小時保留。
 */
function holdSeatSelection_(tripId, seatId, sessionId, selected, orderId) {
  if (!tripId || !seatId || !sessionId) throw new Error("座位資料不完整");
  const valid = new Set(["1-1","1-2","1-3","1-4","2-1","2-2","2-3","2-4","3-1","3-2","3-3","3-4","4-1","4-2","4-3","4-4","5-1","5-2","5-3","5-4","6-1","6-2","7-1","7-2","8-1","8-2","9-1","9-2","9-3","9-4","10-1","10-2","10-3","10-4","11-1","11-2","11-3","11-4","12-1","12-2","12-3","12-4","12-5"]);
  if (!valid.has(String(seatId))) throw new Error("座位編號無效");
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const trip = getTripById_(tripId);
    const staff = new Set(Array.isArray(trip.staffSeatIds) ? trip.staffSeatIds.map(String) : []);
    if (staff.has(String(seatId))) throw new Error("此座位為工作人員專用");
    const sh = ensureSystemSheet_("SeatReservations", SEAT_HEADERS_);
    const lastRow = sh.getLastRow();
    const values = lastRow < 2 ? [] : sh.getRange(2,1,lastRow-1,SEAT_HEADERS_.length).getValues();
    const tempId = "TEMP:" + String(sessionId);
    const owners = new Set([tempId]);
    if (orderId) owners.add(String(orderId));
    const now = Date.now();
    const ownRows = [];
    let occupied = false;
    values.forEach((r,i) => {
      if (String(r[0]) !== String(tripId) || normalizeSeatId_(r[1]) !== String(seatId)) return;
      const status = String(r[3]);
      const active = status === "confirmed" || (status === "held" && r[4] && new Date(r[4]).getTime() > now);
      if (!active) return;
      if (owners.has(String(r[2]))) ownRows.push(i + 2);
      else occupied = true;
    });

    // 取消時優先釋放此使用者／此報名單持有的座位；D:F 一次批次寫入。
    if (!selected) {
      if (ownRows.length) {
        const updates = values.map(r => [r[3], r[4], r[5]]);
        ownRows.forEach(row => { updates[row-2][0] = "released"; updates[row-2][2] = new Date(); });
        sh.getRange(2,4,updates.length,3).setValues(updates);
      }
      return {tripId,seatId,status:"released"};
    }
    if (occupied) throw new Error("座位 " + seatId + " 剛被其他旅客選走，請改選其他座位");
    const until = new Date(Date.now() + 5 * 60 * 1000);
    if (ownRows.length) {
      sh.getRange(ownRows[0],4,1,3).setValues([["held",until,new Date()]]);
    } else {
      appendSeatReservation_(sh, tripId, seatId, tempId, "held", until, new Date());
    }
    return {tripId,seatId,status:"held",holdUntil:until.toISOString()};
  } finally { lock.releaseLock(); }
}

function cleanupExpiredSeatHolds() {
  const sh = ensureSystemSheet_("SeatReservations", SEAT_HEADERS_);
  if (sh.getLastRow() < 2) return;
  const rows = sh.getRange(2,1,sh.getLastRow()-1,SEAT_HEADERS_.length).getValues();
  const now = Date.now();
  rows.forEach((r,i)=>{
    if (r[3] === "held" && r[4] && new Date(r[4]).getTime() <= now) {
      sh.getRange(i+2,4).setValue("released");
      sh.getRange(i+2,6).setValue(new Date());
    }
  });
}
function installSeatCleanupTrigger_() {
  const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "cleanupExpiredSeatHolds");
  if (!exists) ScriptApp.newTrigger("cleanupExpiredSeatHolds").timeBased().everyHours(1).create();
}

function identityKey_(id) {
  const raw = String(id || "").trim().toUpperCase();
  if (!raw) return "";
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return bytes.map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2,"0")).join("");
}
function checkBlacklist_(travelers) {
  const sh = ensureSystemSheet_("Blacklist", BLACKLIST_HEADERS_);
  if (sh.getLastRow() < 2) return;
  const keys = new Set(sh.getRange(2,1,sh.getLastRow()-1,1).getValues().flat().filter(String));
  const hit = travelers.find(t => keys.has(identityKey_(t.idNumber || t.id)));
  if (hit) throw new Error("此報名資料已列入黑名單，暫不受理報名。請聯絡阿冷確認。");
}
function validateTravelerDocuments_(travelers) {
  travelers.forEach(function (traveler, index) {
    const type = String(traveler.documentType || "").trim();
    const number = String(traveler.idNumber || traveler.id || "").trim().toUpperCase();
    if (!type) throw new Error("第 " + (index + 1) + " 位旅客尚未選擇證件類型");
    if (!number) throw new Error("第 " + (index + 1) + " 位旅客尚未填寫證件號碼");
    if (type === "national_id" && !/^[A-Z][0-9]{9}$/.test(number)) {
      throw new Error("第 " + (index + 1) + " 位旅客身分證格式錯誤，請輸入 1 個英文字母＋9 個數字");
    }
    if (type !== "national_id" && type !== "passport") {
      throw new Error("第 " + (index + 1) + " 位旅客證件類型無效");
    }
    traveler.idNumber = number;
    traveler.documentType = type;
  });
}

function submitRegistration(payload) {
  const travelers = payload.travelers;
  if (!Array.isArray(travelers) || !travelers.length) throw new Error("沒有旅客資料");
  validateTravelerDocuments_(travelers);
  const trip = getTripById_(payload.tripId);
  const tripName = String(trip.title || trip.sheetName || "");
  const paymentMethod = String(payload.paymentMethod || "");
  if (!["銀行轉帳","面交繳費","LINE Pay"].includes(paymentMethod)) throw new Error("請選擇繳費方式");
  if (!payload.privacyConsent || !payload.privacyUseConsent || !payload.confirmData) throw new Error("請完成必要的個資及資料確認");
  const requestedSeats = Array.isArray(payload.seatIds) ? [...new Set(payload.seatIds.map(String))] : [];
  if (requestedSeats.length && requestedSeats.length > travelers.length) throw new Error("選擇座位數不可超過旅客人數");
  const validSeatIds = new Set(["1-1","1-2","1-3","1-4","2-1","2-2","2-3","2-4","3-1","3-2","3-3","3-4","4-1","4-2","4-3","4-4","5-1","5-2","5-3","5-4","6-1","6-2","7-1","7-2","8-1","8-2","9-1","9-2","9-3","9-4","10-1","10-2","10-3","10-4","11-1","11-2","11-3","11-4","12-1","12-2","12-3","12-4","12-5"]);
  const invalidSeat = requestedSeats.find(seat => !validSeatIds.has(seat));
  if (invalidSeat) throw new Error("座位編號無效：" + invalidSeat);
  const staffSeats = new Set(Array.isArray(trip.staffSeatIds) ? trip.staffSeatIds.map(String) : []);
  const blockedStaffSeat = requestedSeats.find(seat => staffSeats.has(seat));
  if (blockedStaffSeat) throw new Error("座位 " + blockedStaffSeat + " 為本團工作人員專用，請重新選位");
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    checkBlacklist_(travelers);
    // 一次讀取座位表即可完成占位檢查與暫選座位釋放；過期 held 不視為占用。
    // 過期紀錄由每小時清理觸發器整理，避免每筆報名都先掃描並回寫整張座位表。
    const seatSheet = ensureSystemSheet_("SeatReservations", SEAT_HEADERS_);
    const seatLastRow = seatSheet.getLastRow();
    const active = seatLastRow < 2 ? [] : seatSheet.getRange(2,1,seatLastRow-1,SEAT_HEADERS_.length).getValues();
    const ownTempId = payload.seatSessionId ? "TEMP:" + String(payload.seatSessionId) : "";
    const now = new Date();
    const nowMs = now.getTime();
    requestedSeats.forEach(seat => {
      const occupied = active.some(r => {
        const status = String(r[3]);
        const stillActive = status === "confirmed" || (status === "held" && r[4] && new Date(r[4]).getTime() > nowMs);
        return String(r[0])===String(trip.id) &&
          normalizeSeatId_(r[1])===seat &&
          stillActive &&
          String(r[2]) !== ownTempId;
      });
      if (occupied) throw new Error("座位 " + seat + " 已被其他旅客選走，請重新選位");
    });
    const orderId = "XL" + Utilities.formatDate(now, "Asia/Taipei", "yyyyMMddHHmmss") + Math.floor(1000 + Math.random()*9000);
    const holdUntil = new Date(now.getTime() + 24*60*60*1000);
    const price = Number(trip.price || 0); const amountDue = price * travelers.length;
    const orderSheet = ensureSystemSheet_("RegistrationOrders", ORDER_HEADERS_);
    const main = travelers[0] || {};
    const idKey = identityKey_(main.idNumber || main.id);
    orderSheet.appendRow([orderId,trip.id,tripName,travelers.length,requestedSeats.join(","),paymentMethod,amountDue,0,"待付款",now,holdUntil,"","","",false,main.name||"",main.phone||"",idKey]);

    // 暫選座位釋放合併成一次 D:F 批次寫入，不逐列呼叫 setValue。
    if (ownTempId && active.length && requestedSeats.length) {
      let releasedAny = false;
      const seatStatusUpdates = active.map(r => {
        let status = r[3], updatedAt = r[5];
        if (String(r[2]) === ownTempId && String(r[0]) === String(trip.id) && requestedSeats.includes(normalizeSeatId_(r[1]))) {
          status = "released";
          updatedAt = now;
          releasedAny = true;
        }
        return [status, r[4], updatedAt];
      });
      if (releasedAny) seatSheet.getRange(2,4,seatStatusUpdates.length,3).setValues(seatStatusUpdates);
    }

    // 正式座位一次批次新增，避免每個座位各自寫入一次。
    if (requestedSeats.length) {
      const startRow = seatSheet.getLastRow() + 1;
      seatSheet.getRange(startRow,2,requestedSeats.length,1).setNumberFormat("@");
      const newSeatRows = requestedSeats.map(seat => [trip.id,String(seat),orderId,"held",holdUntil,now]);
      seatSheet.getRange(startRow,1,newSeatRows.length,SEAT_HEADERS_.length).setValues(newSeatRows);
    }
    const travelerSheet = ensureTripTravelerSheet_(trip);
    const rows = travelers.map((t,i)=>[
      i+1,tripName,t.name||"",String(t.birthDate||t.birthday||""),t.idNumber||t.id||"",t.phone||"",
      t.boardingFirst||"",t.boardingSecond||"",t.photoConsent||payload.photoConsent||"",t.roomType||"",
      t.meals && typeof t.meals === "object" ? Object.entries(t.meals).map(([k,v])=>k+"："+v).filter(Boolean).join("；") : String(t.meals||""),orderId,trip.id,paymentMethod,requestedSeats[i]||"",t.documentType||"national_id"]);
    const row = travelerSheet.getLastRow()+1;
    travelerSheet.getRange(row,4,rows.length,1).setNumberFormat("@");
    travelerSheet.getRange(row,1,rows.length,rows[0].length).setValues(rows);
    return {orderId,tripId:trip.id,tripName,count:travelers.length,seatIds:requestedSeats,paymentMethod,amountDue,holdUntil:holdUntil.toISOString(),message:"報名已送出，座位保留 24 小時；請依所選方式付款，待阿冷核帳後更新為已結清。"};
  } finally { lock.releaseLock(); }
}

/**
 * 修改已送出的報名單：更新同一張報名單與旅客列，不另新增重複報名。
 * 僅允許尚未結清／取消的報名單修改。
 */
function updateRegistration_(payload) {
  const orderId = String(payload.orderId || "");
  if (!orderId) throw new Error("缺少原報名單號，無法更新原報名資料");
  const found = findOrderRow_(orderId);
  const old = found.values;
  if (["已結清","已取消"].includes(String(old[8]))) throw new Error("此報名單已結清或取消，請聯絡阿冷協助修改");
  const travelers = payload.travelers;
  if (!Array.isArray(travelers) || !travelers.length) throw new Error("沒有旅客資料");
  validateTravelerDocuments_(travelers);
  const trip = getTripById_(payload.tripId || old[1]);
  if (String(trip.id) !== String(old[1])) throw new Error("修改資料不能更換行程，請重新報名其他行程");
  const paymentMethod = String(payload.paymentMethod || "");
  if (!["銀行轉帳","面交繳費","LINE Pay"].includes(paymentMethod)) throw new Error("請選擇繳費方式");
  if (!payload.privacyConsent || !payload.privacyUseConsent || !payload.confirmData) throw new Error("請完成必要的個資及資料確認");
  const requestedSeats = Array.isArray(payload.seatIds) ? [...new Set(payload.seatIds.map(String))] : [];
  if (requestedSeats.length > travelers.length) throw new Error("選擇座位數不可超過旅客人數");
  const staff = new Set(Array.isArray(trip.staffSeatIds) ? trip.staffSeatIds.map(String) : []);
  const blocked = requestedSeats.find(s => staff.has(s));
  if (blocked) throw new Error("座位 " + blocked + " 為本團工作人員專用");
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    checkBlacklist_(travelers);
    cleanExpiredSeats_(trip.id);
    const seatSh = ensureSystemSheet_("SeatReservations", SEAT_HEADERS_);
    const seatRows = seatSh.getLastRow() < 2 ? [] : seatSh.getRange(2,1,seatSh.getLastRow()-1,SEAT_HEADERS_.length).getValues();
    const ownTemp = payload.seatSessionId ? "TEMP:" + String(payload.seatSessionId) : "";
    requestedSeats.forEach(seat => {
      const busy = seatRows.some(r => String(r[0])===String(trip.id) && normalizeSeatId_(r[1])===seat &&
        ["held","confirmed"].includes(String(r[3])) &&
        String(r[2]) !== orderId && String(r[2]) !== ownTemp);
      if (busy) throw new Error("座位 " + seat + " 已被其他旅客選走，請重新選位");
    });

    // 先釋放此報名單舊座位與本瀏覽器暫選座位，再建立新座位保留。
    seatRows.forEach((r,i) => {
      if ((String(r[2])===orderId || (ownTemp && String(r[2])===ownTemp)) && String(r[0])===String(trip.id)) {
        seatSh.getRange(i+2,4).setValue("released");
        seatSh.getRange(i+2,6).setValue(new Date());
      }
    });
    const now = new Date();
    const holdUntil = new Date(now.getTime()+24*60*60*1000);
    requestedSeats.forEach(seat => appendSeatReservation_(seatSh, trip.id, seat, orderId, "held", holdUntil, now));

    const main = travelers[0] || {};
    const price = Number(trip.price || 0);
    const amountDue = price * travelers.length;
    found.sheet.getRange(found.row,1,1,ORDER_HEADERS_.length).setValues([[
      orderId,trip.id,String(trip.title || trip.sheetName || ""),travelers.length,requestedSeats.join(","),
      paymentMethod,amountDue,Number(old[7]||0),String(old[8] || "待付款"),now,holdUntil,"","","",false,
      main.name||"",main.phone||"",identityKey_(main.idNumber||main.id)
    ]]);

    const travelerSh = ensureTripTravelerSheet_(trip);
    const last = travelerSh.getLastRow();
    const existing = last < 2 ? [] : travelerSh.getRange(2,1,last-1,16).getValues();
    const rows = travelers.map((t,i)=>[
      i+1,String(trip.title || trip.sheetName || ""),t.name||"",String(t.birthDate||t.birthday||""),
      t.idNumber||t.id||"",t.phone||"",t.boardingFirst||"",t.boardingSecond||"",
      t.photoConsent||payload.photoConsent||"",t.roomType||"",
      t.meals && typeof t.meals==="object" ? Object.entries(t.meals).map(([k,v])=>k+"："+v).filter(Boolean).join("；") : String(t.meals||""),
      orderId,trip.id,paymentMethod,requestedSeats[i]||"",t.documentType||"national_id"
    ]);
    const targetRows = [];
    existing.forEach((r,i)=>{ if(String(r[11])===orderId) targetRows.push(i+2); });
    const writeRows = [];
    for (let i=0;i<rows.length;i++) {
      if (targetRows[i]) {
        travelerSh.getRange(targetRows[i],4).setNumberFormat("@");
        travelerSh.getRange(targetRows[i],1,1,rows[i].length).setValues([rows[i]]);
      } else {
        writeRows.push(rows[i]);
      }
    }
    if (writeRows.length) {
      const start = travelerSh.getLastRow()+1;
      travelerSh.getRange(start,4,writeRows.length,1).setNumberFormat("@");
      travelerSh.getRange(start,1,writeRows.length,writeRows[0].length).setValues(writeRows);
    }
    // 若旅客人數減少，清空該報名單多出的舊旅客列，避免舊資料殘留。
    targetRows.slice(rows.length).forEach(row => travelerSh.getRange(row,1,1,16).clearContent());
    return {orderId,tripId:trip.id,count:travelers.length,seatIds:requestedSeats,paymentMethod,amountDue,holdUntil:holdUntil.toISOString(),message:"原報名資料已更新，沒有重複新增報名單。"};
  } finally {
    lock.releaseLock();
  }
}

function adminGetOrders_() {
  const sh = ensureSystemSheet_("RegistrationOrders", ORDER_HEADERS_);
  if (sh.getLastRow()<2) return [];
  return sh.getRange(2,1,sh.getLastRow()-1,ORDER_HEADERS_.length).getValues().map(r=>({
    orderId:r[0],tripId:r[1],tripName:r[2],travelerCount:r[3],seatIds:r[4],paymentMethod:r[5],amountDue:r[6],amountPaid:r[7],paymentStatus:r[8],createdAt:r[9],holdUntil:r[10],paidAt:r[11],cancelledAt:r[12],cancelReason:r[13],unexcusedCancel:r[14],mainName:r[15],mainPhone:r[16]
  }));
}
function findOrderRow_(orderId) {
  const sh=ensureSystemSheet_("RegistrationOrders",ORDER_HEADERS_);
  if(sh.getLastRow()<2) throw new Error("找不到報名單");
  const vals=sh.getRange(2,1,sh.getLastRow()-1,1).getValues();
  const idx=vals.findIndex(r=>String(r[0])===String(orderId));
  if(idx<0) throw new Error("找不到報名單："+orderId);
  return {sheet:sh,row:idx+2,values:sh.getRange(idx+2,1,1,ORDER_HEADERS_.length).getValues()[0]};
}
function adminUpdatePayment_(p) {
  const found=findOrderRow_(p.orderId); const r=found.values;
  const paid=Number(p.amountPaid===undefined?r[7]:p.amountPaid);
  const status=String(p.status || (paid>=Number(r[6]) ? "已結清" : paid>0 ? "部分付款" : "待付款"));
  const paymentCells=found.sheet.getRange(found.row,7,1,6).getValues()[0]; // G:L
  paymentCells[1]=paid;       // H：已繳金額
  paymentCells[2]=status;     // I：繳費狀態
  if(status==="已結清") paymentCells[5]=new Date(); // L：付款時間
  found.sheet.getRange(found.row,7,1,6).setValues([paymentCells]);
  if(status==="已結清") updateOrderSeats_(p.orderId,"confirmed","");
  return {orderId:p.orderId,status,amountPaid:paid};
}
function updateOrderSeats_(orderId,status,holdUntil) {
  const sh=ensureSystemSheet_("SeatReservations",SEAT_HEADERS_);
  const last=sh.getLastRow();
  if(last<2)return 0;
  const count=last-1;
  const rows=sh.getRange(2,1,count,SEAT_HEADERS_.length).getValues();
  const seatUpdates=sh.getRange(2,4,count,3).getValues();
  const now=new Date();
  let matched=0;
  rows.forEach((r,i)=>{
    if(String(r[2])===String(orderId)){
      seatUpdates[i]=[status,holdUntil||"",now];
      matched++;
    }
  });
  if(matched) sh.getRange(2,4,count,3).setValues(seatUpdates);
  return matched;
}
function adminExtendHold_(orderId,hours) {
  const found=findOrderRow_(orderId); if(found.values[8]==="已結清" || found.values[8]==="已取消") throw new Error("此報名單目前不能延長保留");
  const until=new Date(Date.now()+Math.max(1,Number(hours)||24)*3600000);
  found.sheet.getRange(found.row,11).setValue(until); updateOrderSeats_(orderId,"held",until);
  return {orderId,holdUntil:until.toISOString()};
}
function adminCancelRegistration_(p) {
  const found=findOrderRow_(p.orderId); const r=found.values; if(r[8]==="已取消") return {orderId:p.orderId,status:"已取消"};
  const now=new Date();
  const cancelCells=found.sheet.getRange(found.row,9,1,7).getValues()[0]; // I:O
  cancelCells[0]="已取消";                 // I：繳費狀態
  cancelCells[4]=now;                    // M：取消時間
  cancelCells[5]=String(p.reason||"");    // N：取消原因
  cancelCells[6]=!!p.unexcused;          // O：無故取消
  found.sheet.getRange(found.row,9,1,7).setValues([cancelCells]);
  updateOrderSeats_(p.orderId,"released","");
  if(p.unexcused && r[17]) {
    const hist=ensureSystemSheet_("CancellationHistory",["orderId","identityKey","name","phone","reason","createdAt"]);
    hist.appendRow([p.orderId,r[17],r[15],r[16],String(p.reason||"無故取消"),now]);
    const history=hist.getLastRow()<2?[]:hist.getRange(2,1,hist.getLastRow()-1,6).getValues();
    const count=history.filter(x=>String(x[1])===String(r[17])).length;
    if(count>=2) {
      const bl=ensureSystemSheet_("Blacklist",BLACKLIST_HEADERS_);
      const data=bl.getLastRow()<2?[]:bl.getRange(2,1,bl.getLastRow()-1,BLACKLIST_HEADERS_.length).getValues();
      const idx=data.findIndex(x=>String(x[0])===String(r[17]));
      if(idx<0) bl.appendRow([r[17],r[15],r[16],count,String(p.reason||"累計無故取消兩次"),now]);
      else {bl.getRange(idx+2,4).setValue(count);bl.getRange(idx+2,5).setValue(String(p.reason||"累計無故取消兩次"));}
    }
  }
  return {orderId:p.orderId,status:"已取消"};
}
function adminGetBlacklist_() {
  const sh=ensureSystemSheet_("Blacklist",BLACKLIST_HEADERS_); if(sh.getLastRow()<2)return [];
  return sh.getRange(2,1,sh.getLastRow()-1,BLACKLIST_HEADERS_.length).getValues().map(r=>({name:r[1],phone:r[2],unexcusedCount:r[3],reason:r[4],createdAt:r[5]}));
}


/**************************************************
 * JSON 回應
 **************************************************/

function outputResponse(data) {

  return ContentService
    .createTextOutput(
      JSON.stringify(data)
    )
    .setMimeType(
      ContentService.MimeType.JSON
    );

}


/**************************************************
 * 測試 API
 **************************************************/

function testAPI() {

  Logger.log(
    JSON.stringify(
      getTrips(),
      null,
      2
    )
  );

  Logger.log(
    JSON.stringify(
      getBoardingPoints(),
      null,
      2
    )
  );

}


/**************************************************
 * 測試建立行程工作表
 **************************************************/

function testCreateTripSheet() {

  const sheet = createTripSheet(
    "測試行程"
  );

  Logger.log(
    sheet.getName()
  );

}


/**************************************************
 * 單獨更新上車地點
 **************************************************/

function refreshBoardingPointsOnly() {

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  createBoardingSheet(ss);

  refreshBoardingDropdowns();

  Logger.log("上車地點更新完成！");

}


/**************************************************
 * 更新所有行程下拉選單
 **************************************************/

function refreshAllTripDropdownsOnly() {

  refreshAllDropdowns();

  Logger.log("所有行程工作表下拉選單已更新！");

}

function authorizeExternalRequest() {
  const response = UrlFetchApp.fetch('https://api.github.com/');
  Logger.log(response.getResponseCode());
}

function debugSeatSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName("SeatReservations");

  if (!sh) {
    return {
      spreadsheetName: ss.getName(),
      spreadsheetId: ss.getId(),
      error: "找不到 SeatReservations"
    };
  }

  return {
    spreadsheetName: ss.getName(),
    spreadsheetId: ss.getId(),
    sheetName: sh.getName(),
    headers: sh.getRange(1, 1, 1, 6).getDisplayValues()[0],
    firstRows: sh.getLastRow() < 2
      ? []
      : sh.getRange(2, 1, Math.min(5, sh.getLastRow() - 1), 6).getDisplayValues()
  };
}