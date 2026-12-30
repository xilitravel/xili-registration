/* 囍莉旅遊｜旅程分組影音相簿 */
(function(){
  "use strict";
  const API="https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#39;");
  let albums=[],selectedAlbumId="",activeTab="photos",selectedYear="all",searchText="",lightboxItems=[],lightboxIndex=0;
  let heroTimer=null;

  function normalizedUrl(value){
    let url=String(value||"").trim();
    if(!url)return "";
    // Convert common GitHub file-view links into direct asset URLs.
    const blob=url.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/(.+)$/i);
    if(blob)url=`https://raw.githubusercontent.com/${blob[1]}/${blob[2]}/${blob[3]}`;
    const githubRaw=url.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/raw\/(?:refs\/heads\/)?([^/]+)\/(.+)$/i);
    if(githubRaw)url=`https://raw.githubusercontent.com/${githubRaw[1]}/${githubRaw[2]}/${githubRaw[3]}`;
    // Google Drive share links: turn a file ID into a direct view/download URL.
    const drive=url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]+)/i);
    if(drive)url=`https://drive.google.com/uc?export=download&id=${drive[1]}`;
    return url;
  }
  function isVideo(item){return String(item.type||item.mediaType||"").toLowerCase()==="video";}
  function youtubeId(url){const m=String(url||"").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);return m?m[1]:"";}
  function vimeoId(url){const m=String(url||"").match(/vimeo\.com\/(?:video\/)?(\d+)/i);return m?m[1]:"";}
  function videoPoster(item){const y=youtubeId(item.url);return y?`https://i.ytimg.com/vi/${y}/hqdefault.jpg`:String(item.poster||item.thumbnail||"");}
  function dateFromText(value){
    const m=String(value||"").match(/(20\d{2})[\-_/年.]?(\d{1,2})[\-_/月.]?(\d{1,2})?/);
    if(!m)return "";
    return `${m[1]}-${String(m[2]).padStart(2,"0")}${m[3]?"-"+String(m[3]).padStart(2,"0"):""}`;
  }
  function makeAlbumId(name){return String(name||"未分類回憶").trim().toLocaleLowerCase();}
  function groupAlbums(items){
    const map=new Map();
    items.forEach((raw,i)=>{
      const item={...raw,url:normalizedUrl(raw.url||raw.fileUrl),name:String(raw.name||raw.alt||`旅途回憶 ${i+1}`).trim(),albumName:String(raw.albumName||raw.album||raw.tripName||"未分類回憶").trim()||"未分類回憶"};
      if(!item.url)return;
      const id=makeAlbumId(item.albumName);
      if(!map.has(id))map.set(id,{id,name:item.albumName,items:[],date:dateFromText(item.albumDate||item.date||item.name),location:String(item.location||""),cover:""});
      const album=map.get(id);album.items.push(item);
      const d=dateFromText(item.albumDate||item.date||item.name);if(d&&(!album.date||d<album.date))album.date=d;
      if(!album.cover&&(!isVideo(item)||videoPoster(item)))album.cover=isVideo(item)?videoPoster(item):item.url;
    });
    return [...map.values()].sort((a,b)=>(b.date||"").localeCompare(a.date||"")||a.name.localeCompare(b.name,"zh-Hant"));
  }
  function visibleAlbums(){return albums.filter(a=>{
    const year=String(a.date||"").slice(0,4);
    return (selectedYear==="all"||year===selectedYear)&&(!searchText||a.name.toLowerCase().includes(searchText.toLowerCase()));
  });}
  function albumCounts(album){return {photos:album.items.filter(x=>!isVideo(x)).length,videos:album.items.filter(isVideo).length};}
  function renderAlbumCards(){
    const grid=$("albumCardGrid");if(!grid)return;
    const list=visibleAlbums();
    $("albumCount").textContent=`共 ${albums.length} 本旅程相簿`;
    if(!list.length){grid.innerHTML='<div class="xili-album-loading">找不到符合條件的旅程相簿。</div>';return;}
    if(!list.some(a=>a.id===selectedAlbumId))selectedAlbumId=list[0].id;
    grid.innerHTML=list.map(a=>{
      const c=albumCounts(a),cover=a.cover;
      return `<button type="button" class="xili-album-card ${a.id===selectedAlbumId?"is-active":""}" data-open-album="${esc(a.id)}">
        <span class="xili-album-cover">${cover?`<img src="${esc(cover)}" alt="${esc(a.name)}" loading="lazy">`:'<span class="xili-album-cover-fallback">✿</span>'}<span class="xili-album-cover-count">${c.photos} 張照片 · ${c.videos} 部影片</span></span>
        <span class="xili-album-card-title">${esc(a.name)}</span>
        <span class="xili-album-card-meta">${esc(a.date||"旅途回憶")}</span>
        <span class="xili-album-card-link">查看相簿　›</span>
      </button>`;
    }).join("");
    grid.querySelectorAll("[data-open-album]").forEach(btn=>btn.addEventListener("click",()=>{selectedAlbumId=btn.dataset.openAlbum;activeTab="photos";renderAlbumCards();renderAlbumDetail();}));
    grid.querySelectorAll(".xili-album-cover img").forEach(img=>img.addEventListener("error",()=>{
      const cover=img.closest(".xili-album-cover");
      if(cover)cover.innerHTML='<span class="xili-album-cover-fallback">✿</span>';
    },{once:true}));
  }
  function videoEmbed(item,compact){
    const y=youtubeId(item.url),v=vimeoId(item.url);
    if(y)return `<iframe src="https://www.youtube-nocookie.com/embed/${y}?rel=0" title="${esc(item.name)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    if(v)return `<iframe src="https://player.vimeo.com/video/${v}" title="${esc(item.name)}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    return `<video src="${esc(item.url)}" controls playsinline preload="metadata" controlsList="nodownload noplaybackrate" aria-label="${esc(item.name)}"></video>`;
  }
  function renderAlbumDetail(){
    const root=$("albumDetail"),album=albums.find(a=>a.id===selectedAlbumId);if(!root)return;
    if(!album){root.innerHTML='<div class="xili-album-detail-empty">目前還沒有旅遊相簿，期待與您分享下一段旅程。</div>';return;}
    const c=albumCounts(album),photos=album.items.filter(x=>!isVideo(x)),videos=album.items.filter(isVideo);
    const selectedItems=activeTab==="photos"?photos:videos;
    const cover=album.cover?`<img src="${esc(album.cover)}" alt="${esc(album.name)}" class="xili-album-banner-image">`:'<div class="xili-album-banner-fallback">囍莉旅遊 · 旅途回憶</div>';
    root.innerHTML=`<div class="xili-album-banner">${cover}<div class="xili-album-banner-shade"></div><div class="xili-album-banner-copy"><span class="xili-album-banner-kicker">XILI TRAVEL MEMORY</span><h2>${esc(album.name)}</h2><p>${esc(album.date||"每一段旅程")}${album.location?"　·　"+esc(album.location):""}</p><div class="xili-album-stats"><span>▧ ${c.photos} 張照片</span><span>▣ ${c.videos} 部影片</span></div></div></div>
      <div class="xili-album-tabs" role="tablist"><button type="button" data-album-tab="photos" class="${activeTab==="photos"?"is-active":""}" role="tab" aria-selected="${activeTab==="photos"}">▧ 旅遊照片 <b>${c.photos}</b></button><button type="button" data-album-tab="videos" class="${activeTab==="videos"?"is-active":""}" role="tab" aria-selected="${activeTab==="videos"}">▣ 旅遊影片 <b>${c.videos}</b></button></div>
      <div class="xili-album-media-grid ${activeTab==="videos"?"is-video-grid":"is-photo-grid"}" id="xiliAlbumMediaGrid">${selectedItems.length?selectedItems.map((item,i)=>{
        if(activeTab==="photos")return `<button type="button" class="xili-album-photo-tile" data-photo-index="${i}"><img src="${esc(item.url)}" alt="${esc(item.name)}" loading="lazy"><span>${esc(item.name)}</span></button>`;
        const poster=videoPoster(item);
        return `<article class="xili-album-video-card"><div class="xili-album-video-frame">${videoEmbed(item,true)}</div><div class="xili-album-video-caption"><strong>${esc(item.name)}</strong><span>旅途影片</span></div></article>`;
      }).join(""):'<div class="xili-album-empty-tab">這本相簿目前沒有'+(activeTab==="photos"?"照片":"影片")+'。</div>'}</div>`;
    root.querySelectorAll("[data-album-tab]").forEach(btn=>btn.addEventListener("click",()=>{activeTab=btn.dataset.albumTab;renderAlbumDetail();}));
    const bannerImage=root.querySelector(".xili-album-banner-image");
    if(bannerImage)bannerImage.addEventListener("error",()=>{
      const fallback=document.createElement("div");fallback.className="xili-album-banner-fallback";fallback.textContent="囍莉旅遊 · 旅途回憶";
      bannerImage.replaceWith(fallback);
    },{once:true});
    const images=root.querySelectorAll(".xili-album-photo-tile img");
    images.forEach(img=>img.addEventListener("error",()=>{img.closest(".xili-album-photo-tile")?.classList.add("is-image-unavailable");img.removeAttribute("src");img.alt="照片目前無法載入";}));
    // 原生播放器在 HEVC／H.265 或影片來源無法讀取時，會觸發 error；在影片卡內直接顯示原因與處理方法。
    root.querySelectorAll(".xili-album-video-frame video").forEach(video=>{
      video.addEventListener("error",()=>{
        const frame=video.closest(".xili-album-video-frame");
        if(!frame||frame.dataset.failed==="1")return;
        frame.dataset.failed="1";
        const source=video.currentSrc||video.src||"";
        frame.innerHTML=`<div class="xili-video-decode-fallback"><strong>這支影片目前無法在此瀏覽器播放</strong><p>若原始影片使用 HEVC／H.265，請轉成 MP4（H.264／AVC＋AAC）後重新上傳；也請確認影片網址可公開讀取。</p>${source?`<a href="${esc(source)}" target="_blank" rel="noopener">另開原始影片</a>`:""}</div>`;
      },{once:true});
    });
    root.querySelectorAll("[data-photo-index]").forEach(btn=>btn.addEventListener("click",()=>openLightbox(photos,Number(btn.dataset.photoIndex))));
  }
  function openLightbox(items,index){lightboxItems=items;lightboxIndex=index;updateLightbox();$("albumLightbox").classList.add("is-open");$("albumLightbox").setAttribute("aria-hidden","false");document.body.style.overflow="hidden";}
  function updateLightbox(){const item=lightboxItems[lightboxIndex];if(!item)return;const img=$("albumLightboxImage");img.onerror=()=>{img.removeAttribute("src");img.alt="照片目前無法載入";$("albumLightboxCaption").textContent=item.name+"（照片暫時無法載入）";};img.src=item.url;img.alt=item.name;$("albumLightboxCaption").textContent=item.name;}
  function closeLightbox(){$("albumLightbox").classList.remove("is-open");$("albumLightbox").setAttribute("aria-hidden","true");document.body.style.overflow="";}
  $("albumLightboxClose").addEventListener("click",closeLightbox);$("albumLightboxPrev").addEventListener("click",()=>{lightboxIndex=(lightboxIndex+lightboxItems.length-1)%lightboxItems.length;updateLightbox();});$("albumLightboxNext").addEventListener("click",()=>{lightboxIndex=(lightboxIndex+1)%lightboxItems.length;updateLightbox();});$("albumLightbox").addEventListener("click",e=>{if(e.target.id==="albumLightbox")closeLightbox();});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeLightbox();if($("albumLightbox").classList.contains("is-open")&&e.key==="ArrowRight"){$("albumLightboxNext").click();}if($("albumLightbox").classList.contains("is-open")&&e.key==="ArrowLeft"){$("albumLightboxPrev").click();}});
  document.querySelectorAll("[data-album-year]").forEach(btn=>btn.addEventListener("click",()=>{selectedYear=btn.dataset.albumYear;document.querySelectorAll("[data-album-year]").forEach(x=>x.classList.toggle("is-active",x===btn));renderAlbumCards();renderAlbumDetail();}));
  $("albumSearch").addEventListener("input",e=>{searchText=e.target.value||"";renderAlbumCards();renderAlbumDetail();});
  fetch(API+"?action=homePhotos&_="+Date.now(),{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}).then(j=>{
    const raw=Array.isArray(j.data)?j.data:[];albums=groupAlbums(raw);renderAlbumCards();renderAlbumDetail();
  }).catch(err=>{$("albumCardGrid").innerHTML='<div class="xili-album-loading">旅遊相簿暫時無法載入，請稍後再試。</div>';$("albumDetail").innerHTML='<div class="xili-album-detail-empty">請稍後重新整理頁面。</div>';console.warn("XILI album load failed",err);});
})();