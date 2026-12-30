(function(){
  "use strict";
  const API_URL="https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const stage=document.getElementById("heroMemoryStage");
  if(!stage)return;
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const getUrl=p=>String(p.url||p.src||p.fileUrl||p.videoUrl||p.imageUrl||"").trim()
    .replace(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i,"https://raw.githubusercontent.com/$1/$2/$3/$4");
  const video=p=>String(p.type||p.mediaType||"").toLowerCase()==="video" || /\.(mp4|m4v|webm|ogg|ogv)(?:[?#].*)?$/i.test(getUrl(p));
  const fallback=message=>`<div class="home-media-fallback">${esc(message)}</div>`;
  const protect=root=>root.querySelectorAll("img,video").forEach(el=>{
    el.draggable=false;el.addEventListener("contextmenu",e=>e.preventDefault());el.addEventListener("dragstart",e=>e.preventDefault());
  });
  (async()=>{
    try{
      const r=await fetch(API_URL+"?action=homePhotos&t="+Date.now(),{cache:"no-store"});
      if(!r.ok)throw new Error("HTTP "+r.status);
      const j=await r.json();
      const all=Array.isArray(j.data)?j.data:[];
      const hasSavedSelection=all.some(x=>Object.prototype.hasOwnProperty.call(x,"featured"));
      const selected=hasSavedSelection?all.filter(x=>x.featured===true):all.slice(0,6);
      const chosen=selected.slice(0,6).filter(x=>getUrl(x));
      if(!chosen.length){stage.closest(".hero-layout")?.classList.add("no-photos");stage.hidden=true;return;}
      stage.innerHTML=chosen.map((p,i)=>{
        const name=esc(p.name||p.alt||`旅途回憶 ${String(i+1).padStart(2,"0")}`);
        const media=video(p)
          ? `<video src="${esc(getUrl(p))}" controls muted playsinline preload="metadata" controlsList="nodownload noplaybackrate"></video>`
          : `<img src="${esc(getUrl(p))}" alt="${name}" loading="lazy" draggable="false">`;
        return `<figure class="hero-memory-card hero-memory-card-${i+1}">${media}<figcaption>${name}</figcaption></figure>`;
      }).join("");
      stage.hidden=false;protect(stage);
      stage.querySelectorAll("img").forEach(img=>img.addEventListener("error",()=>img.replaceWith(document.createTextNode("照片暫時無法載入")), {once:true}));
      stage.querySelectorAll("video").forEach(v=>v.addEventListener("error",()=>v.replaceWith(document.createTextNode("此影片格式不受目前瀏覽器支援；請使用 H.264 MP4")), {once:true}));
    }catch(e){console.warn("首頁照片載入失敗",e);stage.innerHTML=fallback("首頁照片暫時無法載入，請稍後再試。");}
  })();
  document.addEventListener("contextmenu",e=>{if(e.target.closest(".hero-memory-stage,.album-grid"))e.preventDefault();});
  document.addEventListener("dragstart",e=>{if(e.target.closest(".hero-memory-stage,.album-grid"))e.preventDefault();});
})();
