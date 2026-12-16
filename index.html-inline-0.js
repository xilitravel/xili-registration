
(function(){
  const esc = value => String(value || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#39;");
  const protect = root => {
    root.querySelectorAll('img').forEach(img => { img.draggable=false; img.addEventListener('dragstart',e=>e.preventDefault()); img.addEventListener('contextmenu',e=>e.preventDefault()); });
  };
  (async function(){
    try{
      const r=await fetch("https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec?action=homePhotos&t="+Date.now(),{cache:"no-store"});
      const j=await r.json(); const photos=Array.isArray(j.data)?j.data:[];
      const stage=document.getElementById("heroMemoryStage"); if(!stage)return;
      if(!photos.length){stage.closest('.hero-layout')?.classList.add('no-photos');return;}
      stage.innerHTML=photos.slice(0,6).map((photo,i)=>`<figure class="hero-memory-card hero-memory-card-${i+1}"><img src="${esc(photo.url)}" alt="${esc(photo.name||photo.alt||'囍莉旅遊出遊照片')}" loading="lazy" draggable="false"><figcaption>${esc(photo.name||photo.alt||`旅途回憶 ${String(i+1).padStart(2,'0')}`)}</figcaption></figure>`).join("");
      stage.hidden=false; protect(stage);
    }catch(e){console.warn("首頁照片載入失敗",e);}
  })();
  document.addEventListener('contextmenu',e=>{if(e.target.closest('.hero-memory-stage,.album-grid'))e.preventDefault();});
  document.addEventListener('dragstart',e=>{if(e.target.closest('.hero-memory-stage,.album-grid'))e.preventDefault();});
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['s','p'].includes(String(e.key).toLowerCase())){e.preventDefault();}});
})();
