/* 囍莉旅遊 v44｜後台文字轉前台優雅分區卡片；支援 about / notice / FAQ / boarding */
(function () {
  "use strict";
  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const page = document.body.dataset.xiliPage || (/notice\.html$/i.test(location.pathname) ? "notice" : /faq\.html$/i.test(location.pathname) ? "faq" : /boarding\.html$/i.test(location.pathname) ? "boarding" : "about");
  const esc = value => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");

  function parseMarkdown(text) {
    const sections = [];
    let current = null, sub = null, paragraph = [], list = [];
    const target = () => sub ? sub.blocks : (current ? current.blocks : []);
    const flushParagraph = () => { if (paragraph.length) { target().push({type:"p", text:paragraph.join(" ")}); paragraph=[]; } };
    const flushList = () => { if (list.length) { target().push({type:"ul", items:list.slice()}); list=[]; } };
    const ensureSection = () => { if (!current) { current={title:"",blocks:[]}; sections.push(current); } };
    String(text || "").replace(/\r/g,"").split("\n").forEach(raw => {
      const line = raw.trim();
      if (!line) { flushParagraph(); flushList(); return; }
      if (line.startsWith("# ")) {
        flushParagraph(); flushList();
        current={title:line.slice(2).trim(),blocks:[]}; sections.push(current); sub=null; return;
      }
      if (line.startsWith("## ")) {
        flushParagraph(); flushList(); ensureSection();
        sub={type:"sub",title:line.slice(3).trim(),blocks:[]}; current.blocks.push(sub); return;
      }
      if (line.startsWith("- ") || line.startsWith("・")) {
        ensureSection(); flushParagraph(); list.push(line.replace(/^[-]\s*/,"").replace(/^・/,"").trim()); return;
      }
      ensureSection(); flushList(); paragraph.push(line);
    });
    flushParagraph(); flushList();
    return sections.filter(section => section.title || section.blocks.length);
  }

  function appendSimpleBlocks(parent, blocks) {
    (blocks || []).forEach(block => {
      if (block.type === "p") { const p=document.createElement("p"); p.textContent=block.text; parent.appendChild(p); }
      else if (block.type === "ul") { const ul=document.createElement("ul"); block.items.forEach(text=>{const li=document.createElement("li");li.textContent=text;ul.appendChild(li);}); parent.appendChild(ul); }
      else if (block.type === "sub") {
        const article=document.createElement("article"); article.className="v44-managed-subsection";
        const h=document.createElement("h3"); h.textContent=block.title; article.appendChild(h);
        appendSimpleBlocks(article,block.blocks); parent.appendChild(article);
      }
    });
  }

  function renderRichBody(body, className) {
    const wrapper=document.createElement("div"); wrapper.className=className || "xili-managed-page-content v44-managed-page";
    const sections=parseMarkdown(body);
    sections.forEach((section,index)=>{
      const card=document.createElement("section"); card.className="v44-managed-section";
      if(section.title){
        const head=document.createElement("header"); head.className="v44-managed-section-head";
        const number=document.createElement("span"); number.className="v44-managed-section-number"; number.textContent=String(index+1).padStart(2,"0");
        const title=document.createElement("h2"); title.textContent=section.title;
        head.append(number,title); card.appendChild(head);
      }
      const content=document.createElement("div"); content.className="v44-managed-section-body";
      appendSimpleBlocks(content,section.blocks);
      card.appendChild(content); wrapper.appendChild(card);
    });
    return wrapper;
  }

  function renderAnswer(body) {
    const wrapper=document.createElement("div"); wrapper.className="xili-managed-answer-content";
    appendSimpleBlocks(wrapper,parseMarkdown(body).flatMap(section=>section.blocks));
    return wrapper;
  }

  function applyPage(data) {
    if (page === "boarding") return;
    const value=data&&data[page]; if(!value) return;
    const title=String(value.title||"").trim(), subtitle=String(value.subtitle||"").trim(), body=String(value.body||"").trim();
    if(title){const h1=document.querySelector(".page-banner h1");if(h1){const symbol=h1.querySelector(".xili-heading-symbol, .boarding-title-icon");h1.replaceChildren(...(symbol?[symbol,document.createTextNode(title)]:[document.createTextNode(title)]));}document.title=title+"｜囍莉旅遊";}
    if(subtitle){const p=document.querySelector(".page-banner p");if(p)p.textContent=subtitle;}
    if(body && (page==="about" || page==="notice")){
      const main=document.querySelector("main");
      if(main){main.replaceChildren(renderRichBody(body));main.classList.add("xili-managed-main-v44");}
    }
  }

  function applyFaq(items) {
    if(page!=="faq"||!Array.isArray(items)||!items.length)return;
    const categoryLabels={signup:"報名相關",payment:"繳費相關",seating:"座位安排",boarding:"上車地點",trip:"行程與出團",cancel:"取消與退費"};
    items.forEach(item=>{
      if(!item||!String(item.question||"").trim()||!String(item.answer||"").trim())return;
      const category=String(item.category||"signup");
      const panel=document.querySelector(`[data-faq-category="${CSS.escape(category)}"]`); if(!panel)return;
      const list=panel.querySelector(".faq-list"); if(!list)return;
      const id=String(item.id||""); if(id && list.querySelector(`[data-managed-faq-id="${CSS.escape(id)}"]`))return;
      const details=document.createElement("details");details.className="faq-item xili-managed-faq-item";if(id)details.dataset.managedFaqId=id;
      const summary=document.createElement("summary");summary.textContent=String(item.question||"");
      const answer=document.createElement("div");answer.className="faq-answer xili-managed-faq-answer";answer.appendChild(renderAnswer(item.answer));
      details.append(summary,answer);list.appendChild(details);
      const count=panel.querySelector(".faq-category-count");if(count){const current=(count.textContent.match(/\d+/)||["0"])[0];count.textContent=`${Number(current)+1} 個問題`;}
    });
  }

  function applyBoarding(value) {
    if(page!=="boarding"||!value||!String(value.body||"").trim())return;
    const main=document.querySelector("main.boarding-page-main");if(!main||document.getElementById("xiliManagedBoardingExtra"))return;
    const section=document.createElement("section");section.className="section xili-managed-boarding";section.id="xiliManagedBoardingExtra";
    const h=document.createElement("h2");h.textContent=String(value.title||"補充上車地點說明");section.appendChild(h);
    if(value.subtitle){const p=document.createElement("p");p.className="xili-managed-subtitle";p.textContent=String(value.subtitle);section.appendChild(p);}
    const rich=renderRichBody(value.body,"xili-managed-page-content v44-managed-page");
    Array.from(rich.children).forEach(child=>section.appendChild(child));
    const cta=main.querySelector(".cta-card")?.closest(".section");if(cta)main.insertBefore(section,cta);else main.appendChild(section);
  }

  fetch(API+"?action=siteContent&_="+Date.now(),{cache:"no-store"})
    .then(response=>{if(!response.ok)throw new Error("讀取前台內容失敗");return response.json();})
    .then(payload=>{const data=payload&&payload.data?payload.data:{};applyPage(data);if(page==="faq")applyFaq(data.faq);if(page==="boarding")applyBoarding(data.boarding);})
    .catch(error=>console.warn("前台使用預設內容：",error));
})();
