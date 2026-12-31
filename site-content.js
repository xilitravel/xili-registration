(function () {
  "use strict";
  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const page = document.body.dataset.xiliPage || (/notice\.html$/i.test(location.pathname) ? "notice" : "about");
  const esc = value => String(value || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  function renderBody(body) {
    const root = document.createElement("div");
    root.className = "xili-managed-page-content";
    const lines = String(body || "").replace(/\r/g,"").split("\n");
    let paragraph = [];
    let list = null;
    const flushParagraph = () => {
      if (!paragraph.length) return;
      const p = document.createElement("p");
      p.textContent = paragraph.join(" ");
      root.appendChild(p); paragraph = [];
    };
    const closeList = () => { if (list) { root.appendChild(list); list = null; } };
    lines.forEach(line => {
      const value = line.trim();
      if (!value) { flushParagraph(); closeList(); return; }
      if (value.startsWith("# ")) {
        flushParagraph(); closeList();
        const h = document.createElement("h2"); h.textContent = value.slice(2).trim(); root.appendChild(h); return;
      }
      if (value.startsWith("## ")) {
        flushParagraph(); closeList();
        const h = document.createElement("h3"); h.textContent = value.slice(3).trim(); root.appendChild(h); return;
      }
      if (value.startsWith("- ") || value.startsWith("・")) {
        flushParagraph();
        if (!list) list = document.createElement("ul");
        const li = document.createElement("li"); li.textContent = value.replace(/^-\s*/,"").replace(/^・/,"").trim(); list.appendChild(li); return;
      }
      closeList(); paragraph.push(value);
    });
    flushParagraph(); closeList();
    return root;
  }
  function addStyle() {
    if (document.getElementById("xili-managed-page-style-v40")) return;
    const style = document.createElement("style");
    style.id = "xili-managed-page-style-v40";
    style.textContent = `
      .xili-managed-page-content{max-width:1000px;margin:18px auto 28px;padding:clamp(20px,3vw,34px);border:1px solid #ead1d9;border-radius:24px;background:rgba(255,251,252,.95);box-shadow:0 10px 28px rgba(125,70,91,.07);color:#705b65}
      .xili-managed-page-content h2{margin:22px 0 10px;color:#9c526d;font-size:clamp(19px,2vw,24px);font-weight:900}
      .xili-managed-page-content h2:first-child{margin-top:0}
      .xili-managed-page-content h3{margin:18px 0 8px;color:#77505f;font-size:18px;font-weight:850}
      .xili-managed-page-content p,.xili-managed-page-content li{font-size:15px;line-height:1.95;color:#705b65}
      .xili-managed-page-content ul{padding-left:1.4em}
      @media(max-width:620px){.xili-managed-page-content{padding:18px 16px;border-radius:18px}.xili-managed-page-content p,.xili-managed-page-content li{font-size:14px}}
    `;
    document.head.appendChild(style);
  }
  function apply(data) {
    const value = data && data[page];
    if (!value) return;
    const title = String(value.title || "").trim();
    const subtitle = String(value.subtitle || "").trim();
    const body = String(value.body || "").trim();
    if (title) {
      const h1 = document.querySelector(".page-banner h1");
      if (h1) {
        const symbol = h1.querySelector(".xili-heading-symbol");
        h1.replaceChildren(...(symbol ? [symbol, document.createTextNode(title)] : [document.createTextNode(title)]));
      }
      document.title = title + "｜囍莉旅遊";
    }
    if (subtitle) {
      const p = document.querySelector(".page-banner p");
      if (p) p.textContent = subtitle;
    }
    if (body) {
      addStyle();
      const main = document.querySelector("main");
      if (main) {
        main.innerHTML = "";
        main.appendChild(renderBody(body));
      }
    }
  }
  fetch(API + "?action=siteContent&_=" + Date.now(), {cache:"no-store"})
    .then(response => { if (!response.ok) throw new Error("讀取前台文字設定失敗"); return response.json(); })
    .then(payload => apply(payload && payload.data ? payload.data : {}))
    .catch(error => console.warn("前台頁面使用預設內容：", error));
})();