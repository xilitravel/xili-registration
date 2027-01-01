/* 囍莉旅遊 v47｜後台內容只更新既有版型，不整頁替換、不即時推播 */
(function () {
  "use strict";
  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const path = location.pathname.toLowerCase();
  const page = document.body.dataset.xiliPage ||
    (/notice\.html$/.test(path) ? "notice" : /faq\.html$/.test(path) ? "faq" :
     /boarding\.html$/.test(path) ? "boarding" : /about\.html$/.test(path) ? "about" :
     /trips\.html$/.test(path) ? "trips" : "");
  const qs = (root, selector) => root ? root.querySelector(selector) : null;
  const qsa = (root, selector) => root ? Array.from(root.querySelectorAll(selector)) : [];
  const asText = value => String(value == null ? "" : value).trim();

  function parseMarkdown(text) {
    const sections = [];
    let current = null, sub = null, paragraph = [], list = [];
    const target = () => sub ? sub.blocks : (current ? current.blocks : []);
    const flushParagraph = () => {
      if (paragraph.length) { target().push({type:"p", text:paragraph.join(" ")}); paragraph=[]; }
    };
    const flushList = () => {
      if (list.length) { target().push({type:"ul", items:list.slice()}); list=[]; }
    };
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
        ensureSection(); flushParagraph();
        list.push(line.replace(/^-\s*/,"").replace(/^・/,"").trim()); return;
      }
      ensureSection(); flushList(); paragraph.push(line);
    });
    flushParagraph(); flushList();
    return sections.filter(section => section.title || section.blocks.length);
  }

  function getParagraphs(section) {
    return (section && section.blocks || []).filter(block => block.type === "p").map(block => block.text);
  }
  function getSubs(section) {
    return (section && section.blocks || []).filter(block => block.type === "sub");
  }
  function getListItems(section) {
    const out = [];
    (section && section.blocks || []).forEach(block => {
      if (block.type === "ul") out.push(...block.items);
      else if (block.type === "sub") {
        (block.blocks || []).forEach(sub => {
          if (sub.type === "p") out.push(sub.text);
          else if (sub.type === "ul") out.push(...sub.items);
        });
      }
    });
    return out;
  }
  function allText(section) {
    const out = [];
    (section && section.blocks || []).forEach(block => {
      if (block.type === "p") out.push(block.text);
      else if (block.type === "ul") out.push(...block.items);
      else if (block.type === "sub") {
        (block.blocks || []).forEach(child => {
          if (child.type === "p") out.push(child.text);
          else if (child.type === "ul") out.push(...child.items);
        });
      }
    });
    return out.filter(Boolean).join(" ");
  }
  function setText(node, value) {
    if (node && value != null && String(value).trim() !== "") node.textContent = String(value).trim();
  }
  function setPageBanner(value) {
    const title = asText(value.title), subtitle = asText(value.subtitle);
    const h1 = qs(document, ".page-banner h1");
    if (title && h1) {
      const symbol = qs(h1, ".xili-heading-symbol, .boarding-title-icon");
      if (symbol) h1.replaceChildren(symbol, document.createTextNode(title));
      else h1.textContent = title;
      document.title = title + "｜囍莉旅遊";
    }
    setText(qs(document, ".page-banner p"), subtitle);
  }

  /* ABOUT: retain the original intro + two-column feature-card layout. */
  function applyAbout(value) {
    const main = qs(document, "main.xili-about-page");
    if (!main) return;
    const sections = parseMarkdown(value.body || "");
    const intro = qs(main, ".xili-about-intro");
    const bodySection = qs(main, ".section");
    const grid = qs(main, ".xili-about-grid");
    const lead = qs(main, ".xili-about-lead");
    const contact = qs(main, ".xili-about-contact");

    if (sections.length && intro) {
      const introSection = sections[0];
      setText(qs(intro, "h2"), introSection.title || "囍莉旅遊");
      const introText = getParagraphs(introSection).join(" ");
      setText(qs(intro, "p:last-child"), introText);
    }
    if (sections.length > 1 && bodySection) {
      const featureSection = sections[1];
      setText(qs(bodySection, ".section-title"), featureSection.title || "我們想帶給您的旅行");
      const paragraphs = getParagraphs(featureSection);
      setText(lead, paragraphs[0] || "");
      const featureItems = getSubs(featureSection).map(item => ({
        title:item.title, body:allText(item)
      })).filter(item => item.title || item.body);
      if (!featureItems.length) {
        featureItems.push({title:featureSection.title || "關於囍莉旅遊", body:paragraphs.join(" ")});
      }
      if (grid) {
        const fragment = document.createDocumentFragment();
        featureItems.forEach((item,index) => {
          const article=document.createElement("article"); article.className="card xili-about-feature";
          const number=document.createElement("span"); number.textContent=String(index+1).padStart(2,"0");
          const copy=document.createElement("div");
          const h3=document.createElement("h3"); h3.textContent=item.title || "旅行特色";
          const p=document.createElement("p"); p.textContent=item.body || "";
          copy.append(h3,p); article.append(number,copy); fragment.appendChild(article);
        });
        grid.replaceChildren(fragment);
      }
    }
    if (sections.length > 2 && contact) {
      const last = sections[sections.length-1];
      setText(qs(contact, "h2"), last.title || "期待與您一起出發");
      setText(qs(contact, "p"), allText(last));
    }
  }

  /* NOTICE: update the five existing premium sections in place.
     This preserves the hand-designed 5-section layout and avoids replacing <main>. */
  function setSectionHeader(section, data) {
    if (!section || !data) return;
    setText(qs(section, ".notice-v21-section-head h2"), data.title);
    setText(qs(section, ".notice-v21-section-head p"), getParagraphs(data)[0] || "");
  }
  function updateFlowSection(section, data) {
    if (!section || !data) return;
    setSectionHeader(section, data);
    const cards=qsa(section, ".notice-v21-flow-card");
    const items=getSubs(data);
    items.forEach((item,index)=>{
      const card=cards[index]; if(!card)return;
      setText(qs(card,"h3"),item.title);
      setText(qs(card,"p"),allText(item));
      card.hidden=false;
    });
    cards.forEach((card,index)=>{ if(index>=items.length && items.length) card.hidden=true; });
  }
  function updatePaymentSection(section, data) {
    if (!section || !data) return;
    setSectionHeader(section, data);
    const cards=qsa(section, ".notice-v21-payment-card");
    const items=getSubs(data);
    items.forEach((item,index)=>{
      const card=cards[index]; if(!card)return;
      setText(qs(card,"strong"),item.title);
      setText(qs(card,"small"),allText(item));
      card.hidden=false;
    });
    if(items.length) cards.forEach((card,index)=>{ if(index>=items.length) card.hidden=true; });
  }
  function updateRuleStack(section, data) {
    if (!section || !data) return;
    setSectionHeader(section, data);
    const stack=qs(section,".notice-v21-rule-stack");
    if (!stack) return;
    const entries=getListItems(data);
    const paragraphs=getParagraphs(data).slice(1);
    const values=[...paragraphs,...entries];
    if (!values.length) return;
    const icons=["bi-file-earmark-text","bi-shield-check","bi-info-circle"];
    const fragment=document.createDocumentFragment();
    values.forEach((text,index)=>{
      const item=document.createElement("article");
      item.className="notice-v21-rule"+(index>0 && /不|取消|限制|注意|禁止|逾時/.test(text) ? " notice-v21-rule-warn" : "");
      const mark=document.createElement("span");mark.className="notice-v21-rule-icon";mark.setAttribute("aria-hidden","true");
      const icon=document.createElement("i");icon.className="bi "+(icons[index%icons.length]);mark.appendChild(icon);
      const body=document.createElement("div");const small=document.createElement("small");small.textContent=index===0?"規定說明":"重要提醒";
      const p=document.createElement("p");p.textContent=text;body.append(small,p);item.append(mark,body);fragment.appendChild(item);
    });
    stack.replaceChildren(fragment);
  }
  function updateTravelSection(section, data) {
    if (!section || !data) return;
    setSectionHeader(section, data);
    const cards=qsa(section,".notice-v21-travel-card");
    const values=getListItems(data);
    values.forEach((text,index)=>{
      const card=cards[index]; if(!card)return;
      setText(qs(card,"p"),text);
      card.hidden=false;
    });
    if(values.length) cards.forEach((card,index)=>{if(index>=values.length)card.hidden=true;});
  }
  function updateTimelineSection(section, data) {
    if (!section || !data) return;
    setSectionHeader(section, data);
    const cards=qsa(section,".notice-v21-timeline > article");
    const values=getListItems(data);
    values.forEach((text,index)=>{
      const card=cards[index]; if(!card)return;
      setText(qs(card,"p"),text); card.hidden=false;
    });
    if(values.length) cards.forEach((card,index)=>{if(index>=values.length)card.hidden=true;});
  }
  function applyNotice(value) {
    const main=qs(document,"main.xili-notice-v21");
    if (!main) return;
    const sections=parseMarkdown(value.body || "");
    // Only update the existing heading and paragraph nodes; never replace the complete page.
    const intro=qs(main,".notice-v21-intro-copy");
    // Keep the original premium notice headline fixed; only update its supporting copy.
    setText(qs(intro,"p"),value.subtitle || "");
    if(!sections.length)return;
    const flow=qs(main,".notice-v21-flow");
    const twoCol=qs(main,":scope > .notice-v21-two-col");
    const cards=twoCol ? qsa(twoCol,":scope > .notice-v21-section") : [];
    updateFlowSection(flow,sections[0]);
    if(cards[0] && sections[1]) updatePaymentSection(cards[0],sections[1]);
    if(cards[1] && sections[2]) updateRuleStack(cards[1],sections[2]);
    if(cards[2] && sections[3]) updateTravelSection(cards[2],sections[3]);
    if(cards[3] && sections[4]) updateTimelineSection(cards[3],sections[4]);
    // Hide only unused fixed sections; keep their existing styles when the editor contains all five.
    const allSections=[flow,...cards].filter(Boolean);
    allSections.forEach((section,index)=>{ section.hidden = !sections[index]; });
  }

  function appendBlocks(parent, blocks) {
    (blocks || []).forEach(block => {
      if (block.type === "p") {
        const p=document.createElement("p");p.textContent=block.text;parent.appendChild(p);
      } else if(block.type === "ul") {
        const ul=document.createElement("ul");block.items.forEach(text=>{const li=document.createElement("li");li.textContent=text;ul.appendChild(li);});parent.appendChild(ul);
      } else if(block.type === "sub") {
        const article=document.createElement("article");article.className="boarding-location-card boarding-location-card-extra";
        const h=document.createElement("h3");h.textContent=block.title;article.appendChild(h);appendBlocks(article,block.blocks);parent.appendChild(article);
      }
    });
  }
  function applyBoarding(value) {
    if(page!=="boarding"||!value||!asText(value.body))return;
    const main=qs(document,"main.boarding-page-main"); if(!main)return;
    let section=qs(main,"#xiliManagedBoardingExtraV46");
    if(!section){
      section=document.createElement("section");section.className="section xili-managed-boarding-v46";section.id="xiliManagedBoardingExtraV46";
      const cta=qs(main,".cta-card")?.closest(".section");
      if(cta)main.insertBefore(section,cta);else main.appendChild(section);
    }
    section.replaceChildren();
    const h=document.createElement("h2");h.className="section-title";
    const icon=document.createElement("span");icon.className="boarding-title-icon";icon.setAttribute("aria-hidden","true");
    const iconNode=document.createElement("i");iconNode.className="bi bi-signpost-2-fill";icon.appendChild(iconNode);
    h.append(icon,document.createTextNode(value.title || "上車地點補充說明"));section.appendChild(h);
    const card=document.createElement("div");card.className="card boarding-reminder-card boarding-managed-note-card";
    if(asText(value.subtitle)){const p=document.createElement("p");p.className="boarding-general-note";p.textContent=value.subtitle;card.appendChild(p);}
    const parsed=parseMarkdown(value.body);
    parsed.forEach(part=>{
      if(part.title){const h3=document.createElement("h3");h3.className="boarding-managed-heading";h3.textContent=part.title;card.appendChild(h3);}
      appendBlocks(card,part.blocks);
    });
    section.appendChild(card);
  }

  function applyTripNotice(items) {
    if (page !== "trips" || !Array.isArray(items)) return;
    const section = qs(document, "#tripNoticeBeforeSelector");
    const list = qs(document, "#tripNoticeItems");
    if (!section || !list) return;
    const cleaned = items.map(item => typeof item === "string" ? item : item && item.text)
      .map(value => asText(value)).filter(Boolean);
    if (!cleaned.length) {
      section.hidden = true;
      return;
    }
    section.hidden = false;
    const fragment = document.createDocumentFragment();
    cleaned.forEach(text => {
      const li = document.createElement("li");
      li.textContent = text;
      fragment.appendChild(li);
    });
    list.replaceChildren(fragment);
  }

  function renderAnswer(body) {
    const wrapper=document.createElement("div");wrapper.className="xili-managed-answer-content";
    appendBlocks(wrapper,parseMarkdown(body).flatMap(section=>section.blocks));return wrapper;
  }
  function applyFaq(items) {
    if(page!=="faq"||!Array.isArray(items))return;
    // Remove the previous managed records first so edits/deletions are reflected on reload.
    qsa(document,".xili-managed-faq-item").forEach(node=>node.remove());
    const labels={signup:"報名相關",payment:"繳費相關",seating:"座位安排",boarding:"上車地點",trip:"行程與出團",cancel:"取消與退費"};
    items.forEach(item=>{
      if(!item || !asText(item.question) || !asText(item.answer))return;
      const category=String(item.category||"signup");
      const panel=qs(document,`[data-faq-category="${CSS.escape(category)}"]`);
      const list=qs(panel,".faq-list"); if(!list)return;
      const details=document.createElement("details");details.className="faq-item xili-managed-faq-item";
      if(item.id)details.dataset.managedFaqId=String(item.id);
      const summary=document.createElement("summary");summary.textContent=String(item.question);
      const answer=document.createElement("div");answer.className="faq-answer xili-managed-faq-answer";answer.appendChild(renderAnswer(item.answer));
      details.append(summary,answer);list.appendChild(details);
    });
    qsa(document,"[data-faq-category]").forEach(panel=>{
      const list=qs(panel,".faq-list"), count=qs(panel,".faq-category-count");
      if(count && list) count.textContent=list.querySelectorAll(".faq-item").length+" 個問題";
    });
  }
  function applyPage(data) {
    const value=data && data[page]; if(!value)return;
    setPageBanner(value);
    if(page==="about")applyAbout(value);
    else if(page==="notice")applyNotice(value);
  }
  function applyData(data) {
    applyPage(data || {});
    if(page==="faq")applyFaq(data && data.faq);
    if(page==="boarding")applyBoarding(data && data.boarding);
    if(page==="trips")applyTripNotice(data && data.tripNoticeItems);
  }

  // One read per page load only. We do not poll or stream content while staff is editing.
  fetch(API+"?action=siteContent&_="+Date.now(),{cache:"no-store"})
    .then(response=>{if(!response.ok)throw new Error("讀取前台內容失敗");return response.json();})
    .then(payload=>applyData(payload && payload.data ? payload.data : {}))
    .catch(error=>console.warn("前台保留原版型與預設內容：",error));
})();
