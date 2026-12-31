(function(){
 const esc=v=>String(v||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#39;");
 const stage=document.getElementById("heroMemoryStage");if(!stage)return;
 const frameFiles=[
  "home-gallery-assets/frame-01-clip-polaroid.webp?v=20261231-v33",
  "home-gallery-assets/frame-02-gold-torn.webp?v=20261231-v33",
  "home-gallery-assets/frame-03-ivory-folded-paper.png?v=20261231-v33",
  "home-gallery-assets/frame-04-cloud.webp?v=20261231-v33",
  "home-gallery-assets/frame-05-retro-polaroid.png?v=20261231-v33",
  "home-gallery-assets/frame-06-postage.webp?v=20261231-v33"
 ];
 const ytId=url=>{const m=String(url||"").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);return m?m[1]:""};
 const normalize=url=>{const m=String(url||"").match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/(.+)$/i);return m?`https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`:String(url||"")};
 const protect=root=>root.querySelectorAll("img,video").forEach(el=>{el.draggable=false;el.setAttribute("draggable","false");el.addEventListener("dragstart",e=>e.preventDefault());el.addEventListener("contextmenu",e=>e.preventDefault());});
 const makeCard=(p,i)=>{
   const type=String(p.type||p.mediaType||"").toLowerCase();
   if(type==="placeholder")return `<figure class="hero-memory-card hero-memory-card-${i+1} is-placeholder"><span>${esc(p.name||"旅途照片準備中")}</span><img class="hero-memory-frame" src="${frameFiles[i]}" alt="" aria-hidden="true" draggable="false"></figure>`;
   const url=normalize(p.url||p.fileUrl),title=p.name||p.alt||p.albumName||"囍莉旅遊出遊照片";
   const video=type==="video";const y=ytId(url);const thumb=String(p.poster||p.thumbnail||p.cover||"")||(y?`https://i.ytimg.com/vi/${y}/hqdefault.jpg`:"");
   const media=video?(thumb?`<img class="hero-memory-media" src="${esc(thumb)}" alt="${esc(title)}" loading="lazy" draggable="false">`:`<video class="hero-memory-media" src="${esc(url)}" muted playsinline preload="metadata"></video>`):`<img class="hero-memory-media" src="${esc(url)}" alt="${esc(title)}" loading="lazy" draggable="false">`;
   const play=video?`<button class="hero-memory-play" type="button" aria-label="播放${esc(title)}">▶</button>`:"";
   return `<figure class="hero-memory-card hero-memory-card-${i+1} ${video?"is-video":""}" ${video?`data-video-url="${esc(url)}"`:""}>${media}<img class="hero-memory-frame" src="${frameFiles[i]}" alt="" aria-hidden="true" draggable="false">${play}<figcaption>${esc(title)}</figcaption></figure>`;
 };
 fetch("https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec?action=homePhotos&t="+Date.now(),{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("homePhotos request failed");return r.json();}).then(j=>{
   const all=Array.isArray(j.data)?j.data:[];const marked=all.filter(x=>x.featured===true);const chosen=(marked.length?marked:all.slice(0,6)).slice(0,6);
   const slots=chosen.slice();while(slots.length<6)slots.push({type:"placeholder",name:`旅途照片 ${slots.length+1}`});
   stage.innerHTML=slots.map(makeCard).join("");stage.hidden=false;protect(stage);
   stage.querySelectorAll(".hero-memory-media").forEach(media=>media.addEventListener("error",()=>{
     const card=media.closest(".hero-memory-card");if(!card)return;media.remove();card.classList.add("is-placeholder");
     if(!card.querySelector(".hero-memory-fallback"))card.insertAdjacentHTML("afterbegin",'<span class="hero-memory-fallback">旅途照片</span>');
   }));
   stage.querySelectorAll(".hero-memory-frame").forEach(frame=>frame.addEventListener("error",()=>{frame.style.display="none";}));
 }).catch(e=>{
   console.warn("首頁精選媒體載入失敗",e);
   stage.innerHTML=Array.from({length:6},(_,i)=>`<figure class="hero-memory-card hero-memory-card-${i+1} is-placeholder"><span>旅途照片 ${i+1}</span><img class="hero-memory-frame" src="${frameFiles[i]}" alt="" aria-hidden="true" draggable="false"></figure>`).join("");
   stage.hidden=false;protect(stage);
 });
 stage.addEventListener("click",e=>{
   const button=e.target.closest(".hero-memory-play");if(!button)return;
   e.preventDefault();e.stopPropagation();
   const card=button.closest(".hero-memory-card");if(!card||card.classList.contains("is-playing"))return;
   const raw=String(card.dataset.videoUrl||"");const id=ytId(raw);let player;
   if(id){player=document.createElement("iframe");player.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;player.title="囍莉旅遊影片播放";player.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";player.allowFullscreen=true;player.className="hero-memory-media hero-memory-player";}
   else if(/vimeo\.com\/(?:video\/)?(\d+)/i.test(raw)){const m=raw.match(/vimeo\.com\/(?:video\/)?(\d+)/i);player=document.createElement("iframe");player.src=`https://player.vimeo.com/video/${m[1]}?autoplay=1`;player.title="囍莉旅遊影片播放";player.allow="autoplay; fullscreen; picture-in-picture";player.allowFullscreen=true;player.className="hero-memory-media hero-memory-player";}
   else{player=document.createElement("video");player.src=raw;player.controls=true;player.autoplay=true;player.playsInline=true;player.preload="metadata";player.className="hero-memory-media hero-memory-player";player.setAttribute("controlsList","nodownload noplaybackrate");}
   const old=card.querySelector(".hero-memory-media");if(old)old.replaceWith(player);else card.prepend(player);
   card.classList.add("is-playing");const p=player.play?.();if(p&&typeof p.catch==="function")p.catch(()=>{});
 },true);
 document.addEventListener("contextmenu",e=>{if(e.target.closest(".hero-memory-stage,.album-grid"))e.preventDefault();});
})();
