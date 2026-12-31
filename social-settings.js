(function () {
  "use strict";
  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const LABELS = {line:"LINE", facebook:"Facebook", instagram:"Instagram", threads:"Threads"};
  let activeDialog = null;

  function closeQrDialog() {
    if (!activeDialog) return;
    activeDialog.remove();
    activeDialog = null;
    document.removeEventListener("keydown", onKeyDown);
  }
  function onKeyDown(event) { if (event.key === "Escape") closeQrDialog(); }
  function showQrDialog(item) {
    closeQrDialog();
    const overlay = document.createElement("div");
    overlay.className = "xili-social-qr-overlay";
    const dialog = document.createElement("section");
    dialog.className = "xili-social-qr-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", (item.label || LABELS[item.platform] || "社群") + " QR Code");
    const close = document.createElement("button");
    close.type = "button"; close.className = "xili-social-qr-close";
    close.setAttribute("aria-label", "關閉"); close.textContent = "×";
    close.addEventListener("click", closeQrDialog);
    const title = document.createElement("h2");
    title.textContent = item.label || LABELS[item.platform] || "社群聯絡";
    dialog.append(close, title);
    if (item.qrUrl) {
      const img = document.createElement("img");
      img.className = "xili-social-qr-image"; img.src = item.qrUrl;
      img.alt = (item.label || "社群") + " QR Code";
      img.addEventListener("error", () => img.replaceWith(Object.assign(document.createElement("p"), {textContent:"QR Code 圖片目前無法載入，請稍後再試。"})));
      dialog.appendChild(img);
      const hint = document.createElement("p"); hint.className = "xili-social-qr-hint";
      hint.textContent = "使用手機相機掃描 QR Code 加入／追蹤。"; dialog.appendChild(hint);
    }
    if (item.url) {
      const link = document.createElement("a");
      link.className = "xili-social-qr-open-link"; link.href = item.url;
      link.target = "_blank"; link.rel = "noopener noreferrer";
      link.textContent = "前往 " + (item.label || LABELS[item.platform] || "社群");
      dialog.appendChild(link);
    }
    overlay.appendChild(dialog);
    overlay.addEventListener("click", event => { if (event.target === overlay) closeQrDialog(); });
    document.body.appendChild(overlay); activeDialog = overlay;
    document.addEventListener("keydown", onKeyDown); close.focus?.();
  }
  function normalizeItems(data) {
    if (Array.isArray(data && data.items)) {
      return data.items.filter(item => item && item.enabled !== false && (item.url || item.qrUrl))
        .sort((a,b) => Number(a.order || 0) - Number(b.order || 0))
        .map((item,index) => ({
          id:String(item.id || "social-" + index),
          platform:LABELS[item.platform] ? item.platform : "line",
          label:String(item.label || LABELS[item.platform] || "LINE"),
          url:String(item.url || "").trim(), qrUrl:String(item.qrUrl || "").trim()
        }));
    }
    return Object.keys(LABELS).map(platform => {
      const value = data && data[platform] || {};
      return {id:platform,platform,label:LABELS[platform],url:String(value.url||"").trim(),qrUrl:String(value.qrUrl||"").trim()};
    }).filter(item => item.url || item.qrUrl);
  }
  function applySocialSettings(data) {
    const root = document.getElementById("xiliSocialLinks") || document.querySelector(".social-links");
    if (!root) return;
    const templates = {};
    root.querySelectorAll("[data-social-platform]").forEach(anchor => {
      if (!templates[anchor.dataset.socialPlatform]) templates[anchor.dataset.socialPlatform] = anchor.cloneNode(true);
    });
    const items = normalizeItems(data);
    root.innerHTML = "";
    items.forEach(item => {
      const anchor = (templates[item.platform] || templates.line || Object.values(templates)[0]);
      if (!anchor) return;
      const copy = anchor.cloneNode(true);
      copy.href = item.url || item.qrUrl || "#";
      copy.dataset.socialPlatform = item.platform;
      copy.dataset.socialId = item.id;
      copy.dataset.socialUrl = item.url;
      copy.dataset.socialQr = item.qrUrl;
      copy.dataset.socialLabel = item.label;
      copy.setAttribute("aria-label", item.label);
      copy.title = item.label + ((item.url || item.qrUrl) ? "｜開啟聯絡服務" : "｜尚未設定");
      copy.setAttribute("aria-disabled", String(!item.url && !item.qrUrl));
      copy.removeAttribute("target"); copy.removeAttribute("rel");
      if (item.url && !item.qrUrl) {
        copy.target = "_blank"; copy.rel = "noopener noreferrer"; copy.dataset.socialMode = "link";
      } else if (item.qrUrl) copy.dataset.socialMode = "qr";
      else copy.dataset.socialMode = "disabled";
      copy.addEventListener("click", event => {
        if (item.qrUrl) { event.preventDefault(); showQrDialog(item); }
        else if (!item.url) event.preventDefault();
      });
      root.appendChild(copy);
    });
    root.classList.toggle("has-multiple-social", items.length > 4);
  }
  function addStyles() {
    if (document.getElementById("xili-social-qr-style-v44")) return;
    const style = document.createElement("style");
    style.id = "xili-social-qr-style-v44";
    style.textContent = `
      .xili-social-qr-overlay{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(54,31,42,.52)}
      .xili-social-qr-dialog{position:relative;width:min(420px,92vw);max-height:90vh;overflow:auto;box-sizing:border-box;padding:28px 24px 24px;border:1px solid #e7cbd5;border-radius:24px;background:#fffafb;box-shadow:0 20px 60px rgba(53,28,41,.28);text-align:center;color:#694957}
      .xili-social-qr-dialog h2{margin:0 0 16px;color:#8f3e60;font-size:23px}
      .xili-social-qr-close{position:absolute;top:8px;right:12px;width:34px;height:34px;border:0;border-radius:50%;background:#f7e7ed;color:#8b4c66;font-size:26px;line-height:1;cursor:pointer}
      .xili-social-qr-image{display:block;width:min(280px,100%);max-height:58vh;object-fit:contain;margin:0 auto;padding:8px;border:1px solid #eddce3;border-radius:14px;background:#fff}
      .xili-social-qr-hint{margin:12px 0;color:#8d7780;font-size:13px}
      .xili-social-qr-open-link{display:inline-flex;align-items:center;justify-content:center;min-height:42px;margin-top:12px;padding:8px 22px;border-radius:999px;background:linear-gradient(120deg,#c54e73,#9e3155);color:#fff;text-decoration:none;font-weight:800}
      .social-links.has-multiple-social{flex-wrap:wrap!important;max-width:100%!important;max-height:none!important;overflow:visible!important;scrollbar-width:none!important;justify-content:center!important;align-content:center!important}
      .social-links.has-multiple-social .social-icon{flex:0 0 30px!important;width:30px!important;height:30px!important;min-width:30px!important;min-height:30px!important}

      /* V42：官方白色品牌圖形必須搭配品牌底色，不能白圖放透明底。 */
      html body:not(.admin-body) header.site-header .header-top .actions .social-icon.social-line{background:#06C755!important;background-color:#06C755!important;background-image:none!important;border:1px solid rgba(0,0,0,.04)!important;border-radius:9px!important;box-shadow:0 2px 6px rgba(42,84,57,.16)!important;}
      html body:not(.admin-body) header.site-header .header-top .actions .social-icon.social-facebook{background:#1877F2!important;background-color:#1877F2!important;background-image:none!important;border:1px solid rgba(0,0,0,.04)!important;border-radius:9px!important;box-shadow:0 2px 6px rgba(42,84,140,.16)!important;}
      html body:not(.admin-body) header.site-header .header-top .actions .social-icon.social-instagram{background:linear-gradient(135deg,#833AB4 0%,#C13584 45%,#F77737 100%)!important;background-color:#C13584!important;border:1px solid rgba(0,0,0,.04)!important;border-radius:9px!important;box-shadow:0 2px 6px rgba(126,56,105,.16)!important;}
      html body:not(.admin-body) header.site-header .header-top .actions .social-icon.social-threads{background:#111!important;background-color:#111!important;background-image:none!important;border:1px solid rgba(0,0,0,.08)!important;border-radius:9px!important;box-shadow:0 2px 6px rgba(0,0,0,.16)!important;}
      html body:not(.admin-body) header.site-header .header-top .actions .social-icon .social-brand-mark{display:block!important;width:72%!important;height:72%!important;max-width:72%!important;max-height:72%!important;object-fit:contain!important;opacity:1!important;}
      html body:not(.admin-body) header.site-header .header-top .actions .social-icon svg.social-brand-mark path{fill:#fff!important;}
      html body:not(.admin-body) header.site-header .header-top .actions .social-icon[aria-disabled="true"]{opacity:.9!important;filter:none!important;}

      @media(max-width:620px){.xili-social-qr-dialog{padding:26px 18px 20px}.xili-social-qr-image{max-height:52vh}}
    `;
    document.head.appendChild(style);
  }
  function init() {
    addStyles();
    fetch(API + "?action=siteSocials&_=" + Date.now(), {cache:"no-store"})
      .then(response => { if (!response.ok) throw new Error("社群設定讀取失敗"); return response.json(); })
      .then(payload => applySocialSettings(payload && payload.data ? payload.data : {}))
      .catch(error => console.warn("社群設定尚未載入：", error));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();