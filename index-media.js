(function(){
 const esc=v=>String(v||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#39;");
 const stage=document.getElementById("heroMemoryStage");if(!stage)return;
 const ytId=url=>{const m=String(url||"").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);return m?m[1]:""};
 const normalize=url=>{const m=String(url||"").match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/(.+)$/i);return m?`https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`:String(url||"")};
 const protect=root=>root.querySelectorAll("img,video").forEach(el=>{el.draggable=false;el.addEventListener("dragstart",e=>e.preventDefault());el.addEventListener("contextmenu",e=>e.preventDefault());});
 fetch("https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec?action=homePhotos&t="+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(j=>{
   const all=Array.isArray(j.data)?j.data:[];const marked=all.filter(x=>x.featured===true);const chosen=(marked.length?marked:all.slice(0,6)).slice(0,6);
   if(!chosen.length){
     stage.innerHTML=Array.from({length:6},(_,i)=>`<figure class="hero-memory-card is-placeholder"><span>旅途照片 ${i+1}</span></figure>`).join("");
     stage.hidden=false;return;
   }
   const slots=chosen.slice();
   while(slots.length<6) slots.push({type:"placeholder",name:"旅途照片準備中"});
   stage.innerHTML=slots.map((p,i)=>{
     if(String(p.type||p.mediaType||"").toLowerCase()==="placeholder") return `<figure class="hero-memory-card is-placeholder"><span>${esc(p.name||"旅途照片")}</span></figure>`;
     const url=normalize(p.url||p.fileUrl),title=p.name||p.alt||p.albumName||"囍莉旅遊出遊照片";
     const video=String(p.type||p.mediaType||"").toLowerCase()==="video";
     const y=ytId(url),thumb=String(p.poster||p.thumbnail||p.cover||"")||(y?`https://i.ytimg.com/vi/${y}/hqdefault.jpg`:"");
     const media=video?(thumb?`<img src="${esc(thumb)}" alt="${esc(title)}" loading="lazy" draggable="false">`:`<video src="${esc(url)}" muted playsinline preload="metadata"></video>`):`<img src="${esc(url)}" alt="${esc(title)}" loading="lazy" draggable="false">`;
     const posterTag = i===5 ? `<span class="hero-memory-hanging-tag" aria-hidden="true">囍莉旅遊<br><small>XILI TRAVEL</small></span>` : "";
     const clip = i===0 ? `<span class="hero-memory-clip" aria-hidden="true"></span>` : "";
     const playMark = video ? `<button class="hero-memory-play" type="button" aria-label="播放${esc(title)}">▶</button>` : "";
     return `<figure class="hero-memory-card hero-memory-card-${i+1} ${video?"is-video":""}" ${video?`data-video-url="${esc(url)}"` : ""}>${media}${clip}${playMark}${posterTag}<figcaption>${esc(title)}</figcaption></figure>`;
   }).join("");stage.hidden=false;protect(stage);
   stage.querySelectorAll("img").forEach(img=>img.addEventListener("error",()=>{img.closest("figure")?.classList.add("is-unavailable");img.removeAttribute("src");img.closest("figure")?.classList.add("is-placeholder");img.closest("figure")?.insertAdjacentHTML("beforeend",`<span class="hero-memory-fallback">旅途照片</span>`);}));
 }).catch(e=>{
   console.warn("首頁精選媒體載入失敗",e);
   stage.innerHTML=Array.from({length:6},(_,i)=>`<figure class="hero-memory-card is-placeholder"><span>旅途照片 ${i+1}</span></figure>`).join("");
   stage.hidden=false;
 });
 stage.addEventListener("click",e=>{
   const button=e.target.closest(".hero-memory-play");
   if(!button)return;
   e.preventDefault();e.stopPropagation();
   const card=button.closest(".hero-memory-card");
   if(!card||card.classList.contains("is-playing"))return;
   const raw=String(card.dataset.videoUrl||"");
   const id=ytId(raw);
   let player;
   if(id){
     player=document.createElement("iframe");
     player.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
     player.title="囍莉旅遊影片播放";player.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";player.allowFullscreen=true;
     player.className="hero-memory-player";
   }else if(/vimeo\.com\/(?:video\/)?(\d+)/i.test(raw)){
     const m=raw.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
     player=document.createElement("iframe");player.src=`https://player.vimeo.com/video/${m[1]}?autoplay=1`;
     player.title="囍莉旅遊影片播放";player.allow="autoplay; fullscreen; picture-in-picture";player.allowFullscreen=true;player.className="hero-memory-player";
   }else{
     player=document.createElement("video");player.src=raw;player.controls=true;player.autoplay=true;player.playsInline=true;player.preload="metadata";player.className="hero-memory-player";
     player.setAttribute("controlsList","nodownload noplaybackrate");
   }
   const old=card.querySelector("img,video,iframe");
   if(old)old.replaceWith(player);else card.prepend(player);
   card.classList.add("is-playing");
   const p=player.play?.();if(p&&typeof p.catch==="function")p.catch(()=>{});
 },true);
 document.addEventListener("contextmenu",e=>{if(e.target.closest(".hero-memory-stage,.album-grid"))e.preventDefault();});
})();