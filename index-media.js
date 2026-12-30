(function(){
 const esc=v=>String(v||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#39;");
 const stage=document.getElementById("heroMemoryStage");if(!stage)return;
 const ytId=url=>{const m=String(url||"").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);return m?m[1]:""};
 const normalize=url=>{const m=String(url||"").match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/(.+)$/i);return m?`https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`:String(url||"")};
 const protect=root=>root.querySelectorAll("img,video").forEach(el=>{el.draggable=false;el.addEventListener("dragstart",e=>e.preventDefault());el.addEventListener("contextmenu",e=>e.preventDefault());});
 fetch("https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec?action=homePhotos&t="+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(j=>{
   const all=Array.isArray(j.data)?j.data:[];const marked=all.filter(x=>x.featured===true);const chosen=(marked.length?marked:all.slice(0,6)).slice(0,6);
   if(!chosen.length){stage.closest(".hero-layout")?.classList.add("no-photos");return;}
   stage.innerHTML=chosen.map((p,i)=>{
     const url=normalize(p.url||p.fileUrl),title=p.name||p.alt||p.albumName||"囍莉旅遊出遊照片";
     const video=String(p.type||p.mediaType||"").toLowerCase()==="video";
     const y=ytId(url),thumb=y?`https://i.ytimg.com/vi/${y}/hqdefault.jpg`:String(p.poster||p.thumbnail||"");
     const media=video?(thumb?`<img src="${esc(thumb)}" alt="${esc(title)}" loading="lazy" draggable="false">`:`<video src="${esc(url)}" muted playsinline preload="metadata"></video><span class="hero-memory-video-mark">▶</span>`):`<img src="${esc(url)}" alt="${esc(title)}" loading="lazy" draggable="false">`;
     return `<figure class="hero-memory-card hero-memory-card-${i+1} ${video?"is-video":""}">${media}<figcaption>${esc(title)}</figcaption></figure>`;
   }).join("");stage.hidden=false;protect(stage);
   stage.querySelectorAll("img").forEach(img=>img.addEventListener("error",()=>{img.closest("figure")?.classList.add("is-unavailable");img.removeAttribute("src");}));
 }).catch(e=>console.warn("首頁精選媒體載入失敗",e));
 document.addEventListener("contextmenu",e=>{if(e.target.closest(".hero-memory-stage,.album-grid"))e.preventDefault();});
})();