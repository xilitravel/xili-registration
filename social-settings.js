(function () {
  "use strict";
  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const PLATFORMS = ["line", "facebook", "instagram", "threads"];
  const LABELS = { line: "LINE", facebook: "Facebook", instagram: "Instagram", threads: "Threads" };
  let activeDialog = null;

  function closeQrDialog() {
    if (!activeDialog) return;
    activeDialog.remove();
    activeDialog = null;
    document.removeEventListener("keydown", onKeyDown);
  }
  function onKeyDown(event) {
    if (event.key === "Escape") closeQrDialog();
  }
  function showQrDialog(platform, settings) {
    closeQrDialog();
    const overlay = document.createElement("div");
    overlay.className = "xili-social-qr-overlay";
    overlay.setAttribute("role", "presentation");
    const dialog = document.createElement("section");
    dialog.className = "xili-social-qr-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", LABELS[platform] + " 社群 QR Code");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "xili-social-qr-close";
    close.setAttribute("aria-label", "關閉");
    close.textContent = "×";
    close.addEventListener("click", closeQrDialog);
    const title = document.createElement("h2");
    title.textContent = LABELS[platform] + " 社群";
    dialog.append(close, title);
    if (settings.qrUrl) {
      const img = document.createElement("img");
      img.className = "xili-social-qr-image";
      img.src = settings.qrUrl;
      img.alt = LABELS[platform] + " QR Code";
      img.addEventListener("error", () => {
        img.replaceWith(Object.assign(document.createElement("p"), { textContent: "QR Code 圖片目前無法載入，請稍後再試。" }));
      });
      dialog.appendChild(img);
      const hint = document.createElement("p");
      hint.className = "xili-social-qr-hint";
      hint.textContent = "使用手機相機掃描 QR Code 加入／追蹤。";
      dialog.appendChild(hint);
    }
    if (settings.url) {
      const link = document.createElement("a");
      link.className = "xili-social-qr-open-link";
      link.href = settings.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "前往 " + LABELS[platform];
      dialog.appendChild(link);
    }
    overlay.appendChild(dialog);
    overlay.addEventListener("click", event => {
      if (event.target === overlay) closeQrDialog();
    });
    document.body.appendChild(overlay);
    activeDialog = overlay;
    document.addEventListener("keydown", onKeyDown);
    close.focus?.();
  }

  function applySocialSettings(data) {
    PLATFORMS.forEach(platform => {
      const settings = data && data[platform] ? data[platform] : {};
      const url = String(settings.url || "").trim();
      const qrUrl = String(settings.qrUrl || "").trim();
      document.querySelectorAll('[data-social-platform="' + platform + '"]').forEach(anchor => {
        anchor.href = url || qrUrl || "#";
        anchor.dataset.socialUrl = url;
        anchor.dataset.socialQr = qrUrl;
        anchor.setAttribute("aria-disabled", String(!url && !qrUrl));
        anchor.setAttribute("aria-label", LABELS[platform] + (url || qrUrl ? " 社群連結" : " 尚未設定連結"));
        anchor.title = LABELS[platform] + (url || qrUrl ? "｜開啟社群" : "｜請至後台設定連結或 QR Code");
        if (url && !qrUrl) {
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
          anchor.dataset.socialMode = "link";
        } else if (qrUrl) {
          anchor.removeAttribute("target");
          anchor.removeAttribute("rel");
          anchor.dataset.socialMode = "qr";
        } else {
          anchor.removeAttribute("target");
          anchor.removeAttribute("rel");
          anchor.dataset.socialMode = "disabled";
        }
        if (!anchor.dataset.socialBound) {
          anchor.addEventListener("click", event => {
            const currentUrl = String(anchor.dataset.socialUrl || "").trim();
            const currentQr = String(anchor.dataset.socialQr || "").trim();
            if (currentQr) {
              event.preventDefault();
              showQrDialog(platform, {url: currentUrl, qrUrl: currentQr});
            } else if (!currentUrl) {
              event.preventDefault();
            }
          });
          anchor.dataset.socialBound = "true";
        }
      });
    });
  }

  function addDialogStyles() {
    if (document.getElementById("xili-social-qr-style")) return;
    const style = document.createElement("style");
    style.id = "xili-social-qr-style";
    style.textContent = `
      .xili-social-qr-overlay{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(54,31,42,.52)}
      .xili-social-qr-dialog{position:relative;width:min(420px,92vw);max-height:90vh;overflow:auto;box-sizing:border-box;padding:28px 24px 24px;border:1px solid #e7cbd5;border-radius:24px;background:#fffafb;box-shadow:0 20px 60px rgba(53,28,41,.28);text-align:center;color:#694957}
      .xili-social-qr-dialog h2{margin:0 0 16px;color:#8f3e60;font-size:23px}
      .xili-social-qr-close{position:absolute;top:8px;right:12px;width:34px;height:34px;border:0;border-radius:50%;background:#f7e7ed;color:#8b4c66;font-size:26px;line-height:1;cursor:pointer}
      .xili-social-qr-image{display:block;width:min(280px,100%);max-height:58vh;object-fit:contain;margin:0 auto;padding:8px;border:1px solid #eddce3;border-radius:14px;background:#fff}
      .xili-social-qr-hint{margin:12px 0;color:#8d7780;font-size:13px}
      .xili-social-qr-open-link{display:inline-flex;align-items:center;justify-content:center;min-height:42px;margin-top:12px;padding:8px 22px;border-radius:999px;background:linear-gradient(120deg,#c54e73,#9e3155);color:#fff;text-decoration:none;font-weight:800}
      @media(max-width:620px){.xili-social-qr-dialog{padding:26px 18px 20px}.xili-social-qr-image{max-height:52vh}}
    `;
    document.head.appendChild(style);
  }

  function init() {
    addDialogStyles();
    fetch(API + "?action=siteSocials&_=" + Date.now(), {cache: "no-store"})
      .then(response => {
        if (!response.ok) throw new Error("社群設定讀取失敗");
        return response.json();
      })
      .then(payload => applySocialSettings(payload && payload.data ? payload.data : {}))
      .catch(error => {
        console.warn("社群設定尚未載入：", error);
        // Keep the visible icons but disable navigation until a valid URL/QR is available.
        applySocialSettings({});
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once: true});
  else init();
})();
