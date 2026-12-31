/* 囍莉旅遊 v46｜網站文字設定：保留原版粉霧精品版型，後台內容不再整頁換黃版 */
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
      if (line.startsWith("# ")) { flushParagraph(); flushList(); current={title:line.slice(2).trim(),blocks:[]}; sections.push(current); sub=null; return; }
      if (line.startsWith("## ")) { flushParagraph(); flushList(); ensureSection(); sub={type:"sub",title:line.slice(3).trim(),blocks:[]}; current.blocks.push(sub); return; }
      if (line.startsWith("- ") || line.startsWith("・")) { ensureSection(); flushParagraph(); list.push(line.replace(/^[-]\s*/,"").replace(/^・/,"").trim()); return; }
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

  function renderRichBody(body) {
    const wrapper=document.createElement("div"); wrapper.className="xili-managed-page-content v44-managed-page";
    parseMarkdown(body).forEach((section,index)=>{
      const card=document.createElement("section"); card.className="v44-managed-section";
      if(section.title){
        const head=document.createElement("header"); head.className="v44-managed-section-head";
        const number=document.createElement("span"); number.className="v44-managed-section-number"; number.textContent=String(index+1).padStart(2,"0");
        const title=document.createElement("h2"); title.textContent=section.title; head.append(number,title); card.appendChild(head);
      }
      const content=document.createElement("div"); content.className="v44-managed-section-body"; appendSimpleBlocks(content,section.blocks); card.appendChild(content); wrapper.appendChild(card);
    });
    return wrapper;
  }

  function renderNoticeBody(value) {
    const wrapper=document.createElement("div"); wrapper.className="notice-v21-managed-content";
    const intro=document.createElement("section"); intro.className="notice-v21-intro";
    const flower=document.createElement("div"); flower.className="notice-v21-intro-flower"; flower.setAttribute("aria-hidden","true");
    const flowerIcon=document.createElement("i"); flowerIcon.className="bi bi-journal-check"; flower.appendChild(flowerIcon);
    const copy=document.createElement("div"); copy.className="notice-v21-intro-copy";
    const eyebrow=document.createElement("span"); eyebrow.className="notice-v21-eyebrow"; eyebrow.textContent="XILI TRAVEL · BEFORE YOU GO";
    const title=document.createElement("h2"); title.textContent=String(value.title || "報名須知");
    const subtitle=document.createElement("p"); subtitle.textContent=String(value.subtitle || "出發前請先閱讀以下資訊，讓旅程安排更安心。");
    copy.append(eyebrow,title,subtitle);
    const seal=document.createElement("div"); seal.className="notice-v21-intro-seal"; seal.setAttribute("aria-hidden","true");
    const sealTop=document.createElement("span"); sealTop.textContent="TRAVEL";
    const sealNo=document.createElement("strong"); const parsed=parseMarkdown(value.body || ""); sealNo.textContent="01—"+String(parsed.length || 5).padStart(2,"0");
    const sealBottom=document.createElement("small"); sealBottom.textContent="GUIDE"; seal.append(sealTop,sealNo,sealBottom);
    intro.append(flower,copy,seal); wrapper.appendChild(intro);

    const sections=parsed.length ? parsed : [{title:"報名前提醒",blocks:[{type:"p",text:"請留意最新公告與各行程說明。"}]}];
    const first=sections[0];
    const makeSection=(section,index,full=false)=>{
      const card=document.createElement("section"); card.className="notice-v21-section notice-v21-managed-section";
      if(full) card.classList.add("notice-v21-managed-featured");
      const head=document.createElement("header"); head.className="notice-v21-section-head";
      const no=document.createElement("span"); no.className="notice-v21-number"; no.textContent=String(index+1).padStart(2,"0");
      const headCopy=document.createElement("div");
      const kicker=document.createElement("span"); kicker.className="notice-v21-kicker"; kicker.textContent=full?"BOOKING JOURNEY":"IMPORTANT INFORMATION";
      const h=document.createElement("h2"); h.textContent=section.title || "注意事項"; headCopy.append(kicker,h); head.append(no,headCopy); card.appendChild(head);
      const stack=document.createElement("div"); stack.className="notice-v21-rule-stack notice-v21-managed-rule-stack";
      let n=0;
      const addRule=(label,text,warn=false)=>{
        const item=document.createElement("article"); item.className="notice-v21-rule"+(warn?" notice-v21-rule-warn":"");
        const mark=document.createElement("span"); mark.className="notice-v21-rule-icon"; mark.setAttribute("aria-hidden","true");
        const icon=document.createElement("i"); icon.className=warn?"bi bi-exclamation-circle-fill":"bi bi-check2-circle"; mark.appendChild(icon);
        const body=document.createElement("div");
        const small=document.createElement("small"); small.textContent=label || (warn?"重要提醒":"提醒事項");
        const p=document.createElement("p"); p.textContent=text; body.append(small,p); item.append(mark,body); stack.appendChild(item); n++;
      };
      (section.blocks||[]).forEach(block=>{
        if(block.type==="p") addRule("",block.text,false);
        else if(block.type==="ul") block.items.forEach(text=>addRule("重要提醒",text,true));
        else if(block.type==="sub"){
          (block.blocks||[]).forEach(subBlock=>{
            if(subBlock.type==="p") addRule(block.title,subBlock.text,false);
            else if(subBlock.type==="ul") subBlock.items.forEach(text=>addRule(block.title,text,true));
          });
        }
      });
      if(!n) addRule("提醒事項","請以最新公告內容為準。",false);
      card.appendChild(stack); return card;
    };
    wrapper.appendChild(makeSection(first,0,true));
    if(sections.length>1){const grid=document.createElement("div");grid.className="notice-v21-two-col notice-v21-managed-grid";sections.slice(1).forEach((section,index)=>grid.appendChild(makeSection(section,index+1,false)));wrapper.appendChild(grid);}
    return wrapper;
  }

  function renderBoardingBody(value) {
    const section=document.createElement("section"); section.className="section xili-managed-boarding-v46";
    const h=document.createElement("h2"); h.className="section-title";
    const icon=document.createElement("span"); icon.className="boarding-title-icon"; icon.setAttribute("aria-hidden","true");
    const iconNode=document.createElement("i"); iconNode.className="bi bi-signpost-2-fill"; icon.appendChild(iconNode);
    h.append(icon,document.createTextNode(String(value.title||"上車地點補充說明"))); section.appendChild(h);
    const card=document.createElement("div"); card.className="card boarding-reminder-card boarding-managed-note-card";
    if(value.subtitle){const intro=document.createElement("p");intro.className="boarding-general-note";intro.textContent=value.subtitle;card.appendChild(intro);}
    const sections=parseMarkdown(value.body||"");
    sections.forEach(sectionData=>{
      if(sectionData.title){const h3=document.createElement("h3");h3.className="boarding-managed-heading";h3.textContent=sectionData.title;card.appendChild(h3);}
      (sectionData.blocks||[]).forEach(block=>{
        if(block.type==="p"){const p=document.createElement("p");p.className="boarding-managed-copy";p.textContent=block.text;card.appendChild(p);}
        else if(block.type==="ul"){const ul=document.createElement("ul");ul.className="boarding-reminder-list";block.items.forEach(text=>{const li=document.createElement("li");li.textContent=text;ul.appendChild(li);});card.appendChild(ul);}
        else if(block.type==="sub"){
          const sub=document.createElement("article");sub.className="boarding-location-card boarding-location-card-extra";
          const h4=document.createElement("h3");h4.textContent=block.title;sub.appendChild(h4);
          appendSimpleBlocks(sub,block.blocks);card.appendChild(sub);
        }
      });
    });
    section.appendChild(card); return section;
  }

  function renderAnswer(body) {
    const wrapper=document.createElement("div"); wrapper.className="xili-managed-answer-content";
    appendSimpleBlocks(wrapper,parseMarkdown(body).flatMap(section=>section.blocks));
    return wrapper;
  }

  function applyPage(data) {
    const value=data&&data[page]; if(!value) return;
    const title=String(value.title||"").trim(), subtitle=String(value.subtitle||"").trim(), body=String(value.body||"").trim();
    if(title){const h1=document.querySelector(".page-banner h1");if(h1){const symbol=h1.querySelector(".xili-heading-symbol, .boarding-title-icon");h1.replaceChildren(...(symbol?[symbol,document.createTextNode(title)]:[document.createTextNode(title)]));}document.title=title+"｜囍莉旅遊";}
    if(subtitle){const p=document.querySelector(".page-banner p");if(p)p.textContent=subtitle;}
    if(body && page==="notice"){
      const main=document.querySelector("main.xili-notice-v21") || document.querySelector("main");
      if(main){main.classList.add("xili-notice-v21");main.replaceChildren(renderNoticeBody({title,subtitle,body}));}
    } else if(body && page==="about"){
      const main=document.querySelector("main"); if(main){main.replaceChildren(renderRichBody(body));main.classList.add("xili-managed-main-v46");}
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
    const main=document.querySelector("main.boarding-page-main");if(!main||document.getElementById("xiliManagedBoardingExtraV46"))return;
    const section=renderBoardingBody(value);section.id="xiliManagedBoardingExtraV46";
    const cta=main.querySelector(".cta-card")?.closest(".section");if(cta)main.insertBefore(section,cta);else main.appendChild(section);
  }

  fetch(API+"?action=siteContent&_="+Date.now(),{cache:"no-store"})
    .then(response=>{if(!response.ok)throw new Error("讀取前台內容失敗");return response.json();})
    .then(payload=>{const data=payload&&payload.data?payload.data:{};applyPage(data);if(page==="faq")applyFaq(data.faq);if(page==="boarding")applyBoarding(data.boarding);})
    .catch(error=>console.warn("前台使用原始版型或預設內容：",error));
})();
