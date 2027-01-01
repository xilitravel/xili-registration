/* 囍莉旅遊 v46｜全站統一官方品牌圖示與社群連結設定 */
(function () {
  "use strict";
  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const LABELS = {"line": "LINE", "facebook": "Facebook", "instagram": "Instagram", "threads": "Threads"};
  // LINE logo artwork: official LINE brand mark source (LINE Corporation logo file).
  const LINE_LOGO_URL = "https://upload.wikimedia.org/wikipedia/commons/4/41/LINE_logo.svg";
  const BRAND = {
    line: "<svg class=\"social-brand-mark\" viewBox=\"0 0 512 512\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M311 196.8v81.3c0 2.1-1.6 3.7-3.7 3.7h-13c-1.3 0-2.4-.7-3-1.5l-37.3-50.3v48.2c0 2.1-1.6 3.7-3.7 3.7h-13c-2.1 0-3.7-1.6-3.7-3.7V196.9c0-2.1 1.6-3.7 3.7-3.7h12.9c1.1 0 2.4 .6 3 1.6l37.3 50.3V196.9c0-2.1 1.6-3.7 3.7-3.7h13c2.1-.1 3.8 1.6 3.8 3.5zm-93.7-3.7h-13c-2.1 0-3.7 1.6-3.7 3.7v81.3c0 2.1 1.6 3.7 3.7 3.7h13c2.1 0 3.7-1.6 3.7-3.7V196.8c0-1.9-1.6-3.7-3.7-3.7zm-31.4 68.1H150.3V196.8c0-2.1-1.6-3.7-3.7-3.7h-13c-2.1 0-3.7 1.6-3.7 3.7v81.3c0 1 .3 1.8 1 2.5c.7 .6 1.5 1 2.5 1h52.2c2.1 0 3.7-1.6 3.7-3.7v-13c0-1.9-1.6-3.7-3.5-3.7zm193.7-68.1H327.3c-1.9 0-3.7 1.6-3.7 3.7v81.3c0 1.9 1.6 3.7 3.7 3.7h52.2c2.1 0 3.7-1.6 3.7-3.7V265c0-2.1-1.6-3.7-3.7-3.7H344V247.7h35.5c2.1 0 3.7-1.6 3.7-3.7V230.9c0-2.1-1.6-3.7-3.7-3.7H344V213.5h35.5c2.1 0 3.7-1.6 3.7-3.7v-13c-.1-1.9-1.7-3.7-3.7-3.7zM512 93.4V419.4c-.1 51.2-42.1 92.7-93.4 92.6H92.6C41.4 511.9-.1 469.8 0 418.6V92.6C.1 41.4 42.2-.1 93.4 0H419.4c51.2 .1 92.7 42.1 92.6 93.4zM441.6 233.5c0-83.4-83.7-151.3-186.4-151.3s-186.4 67.9-186.4 151.3c0 74.7 66.3 137.4 155.9 149.3c21.8 4.7 19.3 12.7 14.4 42.1c-.8 4.7-3.8 18.4 16.1 10.1s107.3-63.2 146.5-108.2c27-29.7 39.9-59.8 39.9-93.1z\" fill=\"#fff\"/></svg>",
    facebook: "<svg class=\"social-brand-mark\" viewBox=\"0 0 320 512\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M80 299.3V512H196V299.3h86.5l18-97.8H196V166.9c0-51.7 20.3-71.5 72.7-71.5c16.3 0 29.4 .4 37 1.2V7.9C291.4 4 256.4 0 236.2 0C129.3 0 80 50.5 80 159.4v42.1H14v97.8H80z\" fill=\"#fff\"/></svg>",
    instagram: "<svg class=\"social-brand-mark\" viewBox=\"0 0 448 512\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M224.1 141c-63.6 0-114.9 51.3-114.9 114.9s51.3 114.9 114.9 114.9S339 319.5 339 255.9 287.7 141 224.1 141zm0 189.6c-41.1 0-74.7-33.5-74.7-74.7s33.5-74.7 74.7-74.7 74.7 33.5 74.7 74.7-33.6 74.7-74.7 74.7zm146.4-194.3c0 14.9-12 26.8-26.8 26.8-14.9 0-26.8-12-26.8-26.8s12-26.8 26.8-26.8 26.8 12 26.8 26.8zm76.1 27.2c-1.7-35.9-9.9-67.7-36.2-93.9-26.2-26.2-58-34.4-93.9-36.2-37-2.1-147.9-2.1-184.9 0-35.8 1.7-67.6 9.9-93.9 36.1s-34.4 58-36.2 93.9c-2.1 37-2.1 147.9 0 184.9 1.7 35.9 9.9 67.7 36.2 93.9s58 34.4 93.9 36.2c37 2.1 147.9 2.1 184.9 0 35.9-1.7 67.7-9.9 93.9-36.2 26.2-26.2 34.4-58 36.2-93.9 2.1-37 2.1-147.8 0-184.8zM398.8 388c-7.8 19.6-22.9 34.7-42.6 42.6-29.5 11.7-99.5 9-132.1 9s-102.7 2.6-132.1-9c-19.6-7.8-34.7-22.9-42.6-42.6-11.7-29.5-9-99.5-9-132.1s-2.6-102.7 9-132.1c7.8-19.6 22.9-34.7 42.6-42.6 29.5-11.7 99.5-9 132.1-9s102.7-2.6 132.1 9c19.6 7.8 34.7 22.9 42.6 42.6 11.7 29.5 9 99.5 9 132.1s2.7 102.7-9 132.1z\" fill=\"#fff\"/></svg>",
    threads: "<svg class=\"social-brand-mark\" viewBox=\"0 0 448 512\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M331.5 235.7c2.2 .9 4.2 1.9 6.3 2.8c29.2 14.1 50.6 35.2 61.8 61.4c15.7 36.5 17.2 95.8-30.3 143.2c-36.2 36.2-80.3 52.5-142.6 53h-.3c-70.2-.5-124.1-24.1-160.4-70.2c-32.3-41-48.9-98.1-49.5-169.6V256v-.2C17 184.3 33.6 127.2 65.9 86.2C102.2 40.1 156.2 16.5 226.4 16h.3c70.3 .5 124.9 24 162.3 69.9c18.4 22.7 32 50 40.6 81.7l-40.4 10.8c-7.1-25.8-17.8-47.8-32.2-65.4c-29.2-35.8-73-54.2-130.5-54.6c-57 .5-100.1 18.8-128.2 54.4C72.1 146.1 58.5 194.3 58 256c.5 61.7 14.1 109.9 40.3 143.3c28 35.6 71.2 53.9 128.2 54.4c51.4-.4 85.4-12.6 113.7-40.9c32.3-32.2 31.7-71.8 21.4-95.9c-6.1-14.2-17.1-26-31.9-34.9c-3.7 26.9-11.8 48.3-24.7 64.8c-17.1 21.8-41.4 33.6-72.7 35.3c-23.6 1.3-46.3-4.4-63.9-16c-20.8-13.8-33-34.8-34.3-59.3c-2.5-48.3 35.7-83 95.2-86.4c21.1-1.2 40.9-.3 59.2 2.8c-2.4-14.8-7.3-26.6-14.6-35.2c-10-11.7-25.6-17.7-46.2-17.8H227c-16.6 0-39 4.6-53.3 26.3l-34.4-23.6c19.2-29.1 50.3-45.1 87.8-45.1h.8c62.6 .4 99.9 39.5 103.7 107.7l-.2 .2zm-156 68.8c1.3 25.1 28.4 36.8 54.6 35.3c25.6-1.4 54.6-11.4 59.5-73.2c-13.2-2.9-27.8-4.4-43.4-4.4c-4.8 0-9.6 .1-14.4 .4c-42.9 2.4-57.2 23.2-56.2 41.8l-.1 .1z\" fill=\"#fff\"/></svg>"
  };
  let activeDialog = null;

  function closeQrDialog() {
    if (!activeDialog) return;
    activeDialog.remove(); activeDialog = null;
    document.removeEventListener("keydown", onKeyDown);
  }
  function onKeyDown(event) { if (event.key === "Escape") closeQrDialog(); }
  function showQrDialog(item) {
    closeQrDialog();
    const overlay = document.createElement("div"); overlay.className = "xili-social-qr-overlay";
    const dialog = document.createElement("section"); dialog.className = "xili-social-qr-dialog";
    dialog.setAttribute("role", "dialog"); dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", (item.label || LABELS[item.platform] || "社群") + " QR Code");
    const close = document.createElement("button"); close.type = "button"; close.className = "xili-social-qr-close";
    close.setAttribute("aria-label", "關閉"); close.textContent = "×"; close.addEventListener("click", closeQrDialog);
    const title = document.createElement("h2"); title.textContent = item.label || LABELS[item.platform] || "社群聯絡";
    dialog.append(close, title);
    if (item.qrUrl) {
      const img = document.createElement("img"); img.className = "xili-social-qr-image"; img.src = item.qrUrl;
      img.alt = (item.label || "社群") + " QR Code";
      img.addEventListener("error", () => img.replaceWith(Object.assign(document.createElement("p"), {textContent:"QR Code 圖片目前無法載入，請稍後再試。"})));
      dialog.appendChild(img);
      const hint = document.createElement("p"); hint.className = "xili-social-qr-hint";
      hint.textContent = "使用手機相機掃描 QR Code 加入／追蹤。"; dialog.appendChild(hint);
    }
    if (item.url) {
      const link = document.createElement("a"); link.className = "xili-social-qr-open-link";
      link.href = item.url; link.target = "_blank"; link.rel = "noopener noreferrer";
      link.textContent = "前往 " + (item.label || LABELS[item.platform] || "社群"); dialog.appendChild(link);
    }
    overlay.appendChild(dialog);
    overlay.addEventListener("click", event => { if (event.target === overlay) closeQrDialog(); });
    document.body.appendChild(overlay); activeDialog = overlay;
    document.addEventListener("keydown", onKeyDown); close.focus?.();
  }
  function normalizePlatform(value) {
    const platform = String(value || "line").trim().toLowerCase();
    if (["fb", "facebook", "facebook.com"].includes(platform)) return "facebook";
    if (["ig", "instagram", "instagram.com"].includes(platform)) return "instagram";
    if (["threads", "threads.net"].includes(platform)) return "threads";
    return "line";
  }
  function normalizeItems(data) {
    let configured = [];
    if (Array.isArray(data && data.items)) {
      configured = data.items.filter(item => item && item.enabled !== false && (item.url || item.qrUrl))
        .sort((a,b) => Number(a.order || 0) - Number(b.order || 0))
        .map((item,index) => {
          const platform = normalizePlatform(item.platform);
          return {
            id:String(item.id || "social-" + index), platform,
            label:String(item.label || LABELS[platform] || "LINE"),
            url:String(item.url || "").trim(), qrUrl:String(item.qrUrl || "").trim()
          };
        });
    } else {
      configured = Object.keys(LABELS).map(platform => {
        const value = data && data[platform] || {};
        return {id:platform,platform,label:LABELS[platform],url:String(value.url||"").trim(),qrUrl:String(value.qrUrl||"").trim()};
      }).filter(item => item.url || item.qrUrl);
    }
    // Keep the four familiar platform marks visible on every page even when a link
    // has not been configured yet; additional LINE contacts remain as extra icons.
    const present = new Set(configured.map(item => item.platform));
    const placeholders = Object.keys(LABELS).filter(platform => !present.has(platform)).map(platform => ({
      id:"default-" + platform, platform, label:LABELS[platform], url:"", qrUrl:""
    }));
    return configured.concat(placeholders);
  }

  function createAnchor(item) {
    const anchor = document.createElement("a");
    anchor.className = "social-icon social-" + item.platform;
    anchor.href = item.url || item.qrUrl || "#";
    anchor.dataset.socialPlatform = item.platform;
    anchor.dataset.socialId = item.id;
    anchor.dataset.socialUrl = item.url;
    anchor.dataset.socialQr = item.qrUrl;
    anchor.dataset.socialLabel = item.label;
    anchor.setAttribute("aria-label", item.label);
    anchor.title = item.label + ((item.url || item.qrUrl) ? "｜開啟聯絡服務" : "｜尚未設定");
    anchor.setAttribute("aria-disabled", String(!item.url && !item.qrUrl));
    if (item.platform === "line") {
      const img = document.createElement("img");
      img.className = "social-brand-mark social-brand-line";
      img.src = LINE_LOGO_URL;
      img.alt = "";
      img.draggable = false;
      img.decoding = "async";
      img.loading = "eager";
      img.addEventListener("error", () => {
        anchor.classList.add("is-line-fallback");
        const fallback = document.createElement("span");
        fallback.innerHTML = BRAND.line;
        const svg = fallback.firstElementChild;
        if (svg) { svg.classList.add("social-brand-mark", "social-brand-line-fallback"); img.replaceWith(svg); }
      }, {once:true});
      anchor.appendChild(img);
    } else {
      anchor.innerHTML = BRAND[item.platform] || BRAND.line;
      const brandSvg = anchor.querySelector("svg");
      if (brandSvg) { brandSvg.classList.add("social-brand-" + item.platform); brandSvg.setAttribute("role", "img"); brandSvg.setAttribute("aria-label", LABELS[item.platform] || "社群圖示"); }
    }
    if (item.url && !item.qrUrl) { anchor.target = "_blank"; anchor.rel = "noopener noreferrer"; anchor.dataset.socialMode = "link"; }
    else if (item.qrUrl) anchor.dataset.socialMode = "qr";
    else anchor.dataset.socialMode = "disabled";
    anchor.addEventListener("click", event => {
      if (item.qrUrl) { event.preventDefault(); showQrDialog(item); }
      else if (!item.url) event.preventDefault();
    });
    return anchor;
  }
  function applySocialSettings(data) {
    const roots = Array.from(document.querySelectorAll("header.site-header .social-links, .site-header .social-links, #xiliSocialLinks"));
    if (!roots.length) return;
    const items = normalizeItems(data);
    roots.forEach(root => {
      root.replaceChildren();
      items.forEach(item => root.appendChild(createAnchor(item)));
      root.classList.toggle("has-multiple-social", items.length > 4);
      root.dataset.socialReady = "true";
    });
  }
  function addStyles() {
    if (document.getElementById("xili-social-qr-style-v46")) return;
    const style = document.createElement("style"); style.id = "xili-social-qr-style-v46";
    style.textContent = `
      .xili-social-qr-overlay{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(54,31,42,.52)}
      .xili-social-qr-dialog{position:relative;width:min(420px,92vw);max-height:90vh;overflow:auto;box-sizing:border-box;padding:28px 24px 24px;border:1px solid #e7cbd5;border-radius:24px;background:#fffafb;box-shadow:0 20px 60px rgba(53,28,41,.28);text-align:center;color:#694957}
      .xili-social-qr-dialog h2{margin:0 0 16px;color:#8f3e60;font-size:23px}
      .xili-social-qr-close{position:absolute;top:8px;right:12px;width:34px;height:34px;border:0;border-radius:50%;background:#f7e7ed;color:#8b4c66;font-size:26px;line-height:1;cursor:pointer}
      .xili-social-qr-image{display:block;width:min(280px,100%);max-height:58vh;object-fit:contain;margin:0 auto;padding:8px;border:1px solid #eddce3;border-radius:14px;background:#fff}
      .xili-social-qr-hint{margin:12px 0;color:#8d7780;font-size:13px}
      .xili-social-qr-open-link{display:inline-flex;align-items:center;justify-content:center;min-height:42px;margin-top:12px;padding:8px 22px;border-radius:999px;background:linear-gradient(120deg,#c54e73,#9e3155);color:#fff;text-decoration:none;font-weight:800}
    `;
    document.head.appendChild(style);
  }
  function init() {
    addStyles();
    const defaults = Object.keys(LABELS).map(platform => ({id:platform,platform,label:LABELS[platform],url:"",qrUrl:""}));
    applySocialSettings({items:defaults});
    fetch(API + "?action=siteSocials&_=" + Date.now(), {cache:"no-store"})
      .then(response => { if (!response.ok) throw new Error("社群設定讀取失敗"); return response.json(); })
      .then(payload => applySocialSettings(payload && payload.data ? payload.data : {}))
      .catch(error => console.warn("社群設定尚未載入，暫時顯示預設品牌圖示：", error));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true}); else init();
})();
