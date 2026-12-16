
(function(){
 const esc=v=>String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&#39;');
 const grid=document.getElementById('albumGrid');
 (async()=>{try{const r=await fetch('https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec?action=homePhotos&t='+Date.now(),{cache:'no-store'});const j=await r.json();const photos=Array.isArray(j.data)?j.data:[];if(!photos.length){grid.innerHTML='<div class="album-empty">目前還沒有公開的旅遊照片，期待與您分享下一段旅程。</div>';return;}grid.innerHTML=photos.map((p,i)=>{const title=p.name||p.alt||('旅途回憶 '+String(i+1).padStart(2,'0'));return `<figure><img src="${esc(p.url)}" alt="${esc(title)}" loading="lazy" draggable="false"><figcaption>${esc(title)}</figcaption></figure>`;}).join('');}catch(e){grid.innerHTML='<div class="album-empty">照片暫時無法載入，請稍後再試。</div>';console.warn(e);}})();
 document.addEventListener('contextmenu',e=>{if(e.target.closest('.album-grid'))e.preventDefault()});
 document.addEventListener('dragstart',e=>{if(e.target.closest('.album-grid'))e.preventDefault()});
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['s','p'].includes(String(e.key).toLowerCase()))e.preventDefault()});
})();
