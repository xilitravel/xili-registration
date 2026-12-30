(function(){
 "use strict";
 const esc=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#39;");
 const stage=document.getElementById("heroMemoryStage");if(!stage)return;
 const ytId=url=>{const m=String(url||"").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);return m?m[1]:""};
 const vimeoId=url=>{const m=String(url||"").match(/vimeo\.com\/(?:video\/)?(\d+)/i);return m?m[1]:""};
 const normalize=url=>{
   let value=String(url||"").trim();
   const github=value.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/(.+)$/i);
   if(github)value=`https://raw.githubusercontent.com/${github[1]}/${github[2]}/${github[3]}`;
   const drive=value.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]+)/i);
   if(drive)value=`https://drive.google.com/uc?export=download&id=${drive[1]}`;
   return value;
 };
 const safeHttp=url=>/^https?:\/\//i.test(String(url||""));
 const protect=root=>root.querySelectorAll("img,video").forEach(el=>{el.draggable=false;el.addEventListener("dragstart",e=>e.preventDefault());el.addEventListener("contextmenu",e=>e.preventDefault());});
 function makePlayer(item){
   const url=normalize(item.url||item.fileUrl);if(!safeHttp(url))return null;
   const youtube=ytId(url),vimeo=vimeoId(url);
   const driveMatch=url.match(/drive\.google\.com\/(?:uc\?(?:[^#]*&)?id=|file\/d\/)([A-Za-z0-9_-]+)/i);
   const driveId=driveMatch?driveMatch[1]:"";
   if(youtube||vimeo||driveId){
     const frame=document.createElement("iframe");
     frame.className="hero-memory-player";
     frame.src=youtube?`https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&rel=0`:vimeo?`https://player.vimeo.com/video/${vimeo}?autoplay=1`:`https://drive.google.com/file/d/${driveId}/preview`;
     frame.title=String(item.name||item.alt||"囍莉旅遊影片");
     frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
     frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";
     return frame;
   }
   if(/\.(mp4|webm|ogg)(?:[?#]|$)/i.test(url)||/drive\.google\.com\/uc\?/i.test(url)){
     const player=document.createElement("video");player.className="hero-memory-player";
     player.src=url;player.controls=true;player.autoplay=true;player.playsInline=true;player.preload="metadata";
     player.addEventListener("error",()=>{player.replaceWith(Object.assign(document.createElement("p"),{textContent:"影片目前無法播放，請稍後再試或開啟原始連結。"}));});
     return player;
   }
   const link=document.createElement("a");link.className="hero-memory-player";link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="開啟影片播放";
   link.style.cssText="display:grid;place-items:center;min-height:150px;background:#241d22;color:#fff;font-weight:800;text-decoration:none;border-radius:8px";
   return link;
 }
 fetch("https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec?action=homePhotos&t="+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(j=>{
   const all=Array.isArray(j.data)?j.data:[];const marked=all.filter(x=>x.featured===true);const chosen=(marked.length?marked:all.slice(0,6)).slice(0,6);
   if(!chosen.length){stage.closest(".hero-layout")?.classList.add("no-photos");return;}
   stage.innerHTML=chosen.map((p,i)=>{
     const url=normalize(p.url||p.fileUrl),title=p.name||p.alt||p.albumName||"囍莉旅遊出遊照片";
     const video=String(p.type||p.mediaType||"").toLowerCase()==="video";
     const y=ytId(url),thumb=y?`https://i.ytimg.com/vi/${y}/hqdefault.jpg`:String(p.poster||p.thumbnail||"");
     const media=video?(thumb?`<img src="${esc(thumb)}" alt="${esc(title)}" loading="lazy" draggable="false">`:`<div class="hero-video-placeholder" aria-hidden="true">▶</div>`):`<img src="${esc(url)}" alt="${esc(title)}" loading="lazy" draggable="false">`;
     const play=video?`<button class="hero-memory-play" type="button" aria-label="播放影片：${esc(title)}"><span aria-hidden="true">▶</span></button>`:"";
     return `<figure class="hero-memory-card hero-memory-card-${i+1} ${video?"is-video":""}" ${video?`data-video-index="${i}"`:""}>${media}${play}<figcaption>${esc(title)}</figcaption></figure>`;
   }).join("");stage.hidden=false;protect(stage);
   stage.querySelectorAll(".hero-memory-card.is-video").forEach(card=>{
     const button=card.querySelector(".hero-memory-play");if(!button)return;
     const startPlayback=()=>{
       if(card.classList.contains("is-playing"))return;
       const item=chosen[Number(card.dataset.videoIndex)];const player=makePlayer(item);if(!player)return;
       card.classList.add("is-playing");
       card.querySelector("img,.hero-video-placeholder,.hero-memory-play")?.remove();
       card.insertBefore(player,card.querySelector("figcaption")||null);
       if(player.tagName==="VIDEO")player.play().catch(()=>{});
     };
     card.addEventListener("click",startPlayback);
     button.addEventListener("click",event=>{event.stopPropagation();startPlayback();});
   });
   stage.querySelectorAll("img").forEach(img=>img.addEventListener("error",()=>{img.closest("figure")?.classList.add("is-unavailable");img.removeAttribute("src");}));
 }).catch(e=>console.warn("首頁精選媒體載入失敗",e));
 document.addEventListener("contextmenu",e=>{if(e.target.closest(".hero-memory-stage,.album-grid"))e.preventDefault();});
})();
