(function () {
  "use strict";
  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const page = document.body.dataset.xiliPage || (/notice\.html$/i.test(location.pathname) ? "notice" : /faq\.html$/i.test(location.pathname) ? "faq" : /boarding\.html$/i.test(location.pathname) ? "boarding" : "about");
  const esc = value => String(value || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  function renderBody(body) {
    const root = document.createElement("div"); root.className = "xili-managed-page-content";
    const lines = String(body || "").replace(/\r/g,"").split("\n"); let paragraph = [], list = null;
    const flushParagraph = () => { if (!paragraph.length) return; const p=document.createElement("p");p.textContent=paragraph.join(" ");root.appendChild(p);paragraph=[]; };
    const closeList = () => { if (list) { root.appendChild(list); list=null; } };
    lines.forEach(line => { const value=line.trim(); if(!value){flushParagraph();closeList();return;}
      if(value.startsWith("# ")){flushParagraph();closeList();const h=document.createElement("h2");h.textContent=value.slice(2).trim();root.appendChild(h);return;}
      if(value.startsWith("## ")){flushParagraph();closeList();const h=document.createElement("h3");h.textContent=value.slice(3).trim();root.appendChild(h);return;}
      if(value.startsWith("- ")||value.startsWith("・")){flushParagraph();if(!list)list=document.createElement("ul");const li=document.createElement("li");li.textContent=value.replace(/^-\s*/,"").replace(/^・/,"").trim();list.appendChild(li);return;}
      closeList();paragraph.push(value);
    }); flushParagraph();closeList(); return root;
  }
  function addStyle() {
    if (document.getElementById("xili-managed-page-style-v43")) return;
    const style=document.createElement("style");style.id="xili-managed-page-style-v43";
    style.textContent=`
      .xili-managed-page-content{max-width:1000px;margin:18px auto 28px;padding:clamp(20px,3vw,34px);border:1px solid #ead1d9;border-radius:24px;background:rgba(255,251,252,.95);box-shadow:0 10px 28px rgba(125,70,91,.07);color:#705b65}
      .xili-managed-page-content h2{margin:22px 0 10px;color:#9c526d;font-size:clamp(19px,2vw,24px);font-weight:900}.xili-managed-page-content h2:first-child{margin-top:0}
      .xili-managed-page-content h3{margin:18px 0 8px;color:#77505f;font-size:18px;font-weight:850}
      .xili-managed-page-content p,.xili-managed-page-content li{font-size:15px;line-height:1.95;color:#705b65}.xili-managed-page-content ul{padding-left:1.4em}
      .xili-managed-faq-item{margin:10px 0;border:1px solid #ead4dd;border-radius:14px;background:#fffafb;overflow:hidden}
      .xili-managed-faq-item summary{padding:14px 17px;color:#765064;font-weight:850;cursor:pointer;line-height:1.6}
      .xili-managed-faq-answer{padding:0 17px 14px;color:#715e66;line-height:1.85;white-space:pre-line}
      .xili-managed-boarding{margin:24px 0;padding:clamp(20px,2.5vw,30px);border:1px solid #ead4dd;border-radius:22px;background:rgba(255,251,252,.94);box-shadow:0 8px 22px rgba(125,70,91,.07)}
      .xili-managed-boarding h2{margin:0 0 8px;color:#805267;font-family:'Noto Serif TC','Microsoft JhengHei',serif;font-size:clamp(20px,2.2vw,26px);font-weight:900}
      .xili-managed-boarding .xili-managed-subtitle{margin:0 0 14px;color:#9a7b87;font-size:14px;line-height:1.8}
      @media(max-width:620px){.xili-managed-page-content{padding:18px 16px;border-radius:18px}.xili-managed-page-content p,.xili-managed-page-content li{font-size:14px}.xili-managed-boarding{padding:18px 16px}}
    `;document.head.appendChild(style);
  }
  function applyPage(data) {
    if (page === "boarding") return; // boarding.title 是補充區塊標題，不覆蓋頁首的「上車地點」
    const value=data&&data[page]; if(!value) return;
    const title=String(value.title||"").trim(), subtitle=String(value.subtitle||"").trim(), body=String(value.body||"").trim();
    if(title){const h1=document.querySelector(".page-banner h1");if(h1){const symbol=h1.querySelector(".xili-heading-symbol, .boarding-title-icon");h1.replaceChildren(...(symbol?[symbol,document.createTextNode(title)]:[document.createTextNode(title)]));}document.title=title+"｜囍莉旅遊";}
    if(subtitle){const p=document.querySelector(".page-banner p");if(p)p.textContent=subtitle;}
    if(body){addStyle();if(page==="about"||page==="notice"){const main=document.querySelector("main");if(main){main.innerHTML="";main.appendChild(renderBody(body));}}}
  }
  function applyFaq(items) {
    if(page!=="faq"||!Array.isArray(items)||!items.length) return;
    addStyle(); const categoryLabels={signup:"報名相關",payment:"繳費相關",seating:"座位安排",boarding:"上車地點",trip:"行程與出團",cancel:"取消與退費"};
    items.forEach(item=>{
      if(!item||!String(item.question||"").trim()||!String(item.answer||"").trim())return;
      const category=String(item.category||"signup"); const panel=document.querySelector(`[data-faq-category="${CSS.escape(category)}"]`); if(!panel)return;
      const list=panel.querySelector(".faq-list"); if(!list)return;
      const id=String(item.id||""); if(id && list.querySelector(`[data-managed-faq-id="${CSS.escape(id)}"]`))return;
      const details=document.createElement("details");details.className="faq-item xili-managed-faq-item";if(id)details.dataset.managedFaqId=id;
      const summary=document.createElement("summary");summary.textContent=String(item.question||"");
      const answer=document.createElement("div");answer.className="faq-answer xili-managed-faq-answer";answer.appendChild(renderBody(String(item.answer||"")));
      details.append(summary,answer);list.appendChild(details);
      const count=panel.querySelector(".faq-category-count");if(count){const current=(count.textContent.match(/\d+/)||["0"])[0];count.textContent=`${Number(current)+1} 個問題`;}
    });
  }
  function applyBoarding(value) {
    if(page!=="boarding"||!value||!String(value.body||"").trim())return;
    addStyle();const main=document.querySelector("main.boarding-page-main");if(!main)return;
    if(document.getElementById("xiliManagedBoardingExtra"))return;
    const section=document.createElement("section");section.className="section xili-managed-boarding";section.id="xiliManagedBoardingExtra";
    const h=document.createElement("h2");h.textContent=String(value.title||"補充上車地點說明");
    section.appendChild(h);
    if(value.subtitle){const p=document.createElement("p");p.className="xili-managed-subtitle";p.textContent=String(value.subtitle);section.appendChild(p);}
    section.appendChild(renderBody(value.body));
    const cta=main.querySelector(".cta-card")?.closest(".section");if(cta)main.insertBefore(section,cta);else main.appendChild(section);
  }
  fetch(API+"?action=siteContent&_="+Date.now(),{cache:"no-store"})
    .then(response=>{if(!response.ok)throw new Error("讀取前台內容失敗");return response.json();})
    .then(payload=>{const data=payload&&payload.data?payload.data:{};applyPage(data);if(page==="faq")applyFaq(data.faq);if(page==="boarding")applyBoarding(data.boarding);})
    .catch(error=>console.warn("前台使用預設內容：",error));
})();
