(function () {
  "use strict";
  const API_URL = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const grid = document.getElementById("albumGrid");
  const feature = document.getElementById("albumFeature");
  const mediaBox = document.getElementById("albumFeatureMedia");
  const caption = document.getElementById("albumFeatureCaption");
  const dots = document.getElementById("albumFeatureDots");
  if (!grid || !feature || !mediaBox) return;

  let items = [];
  let index = 0;
  let timer = null;
  let youtubeApiLoading = false;
  let vimeoApiLoading = false;

  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));

  function normalizeUrl(item) {
    let raw = "";
    if (typeof item === "string") raw = item;
    else {
      const candidate = item.url || item.src || item.fileUrl || item.imageUrl ||
        item.videoUrl || item.downloadUrl || item.publicUrl || item.uri || "";
      raw = typeof candidate === "object" ? (candidate.url || candidate.href || "") : candidate;
      if (!raw && item.fileId) raw = `https://drive.google.com/uc?export=view&id=${encodeURIComponent(item.fileId)}`;
    }
    raw = String(raw || "").trim();
    if (!raw) return "";
    // GitHub blob page is HTML; convert to raw media URL.
    raw = raw.replace(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i,
      "https://raw.githubusercontent.com/$1/$2/$3/$4");
    const drive = raw.match(/drive\.google\.com\/file\/d\/([^/?#]+)/i);
    if (drive) raw = `https://drive.google.com/uc?export=view&id=${drive[1]}`;
    try {
      const parsed = new URL(raw, location.href);
      if (!["https:","http:"].includes(parsed.protocol)) return "";
      return parsed.href;
    } catch (_) { return ""; }
  }

  function isVideo(item) {
    const type = String(item.type || item.mediaType || item.kind || "").toLowerCase();
    return type === "video" || /\.(mp4|m4v|webm|ogg|ogv)(?:[?#].*)?$/i.test(item.url);
  }

  function titleOf(item, i) {
    return String(item.name || item.alt || item.title || `旅途回憶 ${String(i + 1).padStart(2,"0")}`);
  }

  function friendlyFallback(message) {
    const node = document.createElement("div");
    node.className = "album-media-fallback";
    node.textContent = message;
    return node;
  }

  function youtubeId(url) {
    return url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i)?.[1] || "";
  }
  function vimeoId(url) {
    return url.match(/vimeo\.com\/(?:video\/)?(\d+)/i)?.[1] || "";
  }

  function stopTimer() {
    if (timer) clearTimeout(timer);
    timer = null;
  }
  function schedule(ms) {
    stopTimer();
    if (!document.hidden && items.length > 1) timer = setTimeout(next, ms);
  }
  function next() {
    stopTimer();
    if (!items.length) return;
    show(index + 1);
    startTimer();
  }

  function loadExternalScript(src, marker, ready) {
    if (ready()) return Promise.resolve();
    let script = document.querySelector(`script[${marker}]`);
    if (!script) {
      script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.setAttribute(marker, "1");
      document.head.appendChild(script);
    }
    return new Promise(resolve => {
      const began = Date.now();
      const poll = setInterval(() => {
        if (ready() || Date.now() - began > 10000) {
          clearInterval(poll);
          resolve();
        }
      }, 200);
    });
  }

  function addPlayerListeners(itemIndex, kind, frame) {
    if (kind === "youtube") {
      if (youtubeApiLoading) return;
      youtubeApiLoading = true;
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        try { if (typeof previous === "function") previous(); } catch (_) {}
        if (!frame.isConnected || itemIndex !== index || !window.YT?.Player) return;
        new window.YT.Player(frame, { events: { onStateChange: e => {
          if (itemIndex !== index) return;
          if (e.data === 1) stopTimer();
          else if (e.data === 0) next();
          else if (e.data === 2 || e.data === 5) schedule(15000);
        }}});
      };
      loadExternalScript("https://www.youtube.com/iframe_api", "data-xili-youtube-api", () => !!window.YT?.Player);
    } else if (kind === "vimeo") {
      if (vimeoApiLoading) return;
      vimeoApiLoading = true;
      loadExternalScript("https://player.vimeo.com/api/player.js", "data-xili-vimeo-api", () => !!window.Vimeo?.Player)
        .then(() => {
          if (!frame.isConnected || itemIndex !== index || !window.Vimeo?.Player) return;
          const player = new window.Vimeo.Player(frame);
          player.on("play", stopTimer);
          player.on("pause", () => schedule(15000));
          player.on("ended", next);
        });
    }
  }

  function show(i) {
    if (!items.length) return;
    index = (i + items.length) % items.length;
    const item = items[index];
    const itemUrl = item.url;
    mediaBox.replaceChildren();
    const yt = youtubeId(itemUrl);
    const vm = vimeoId(itemUrl);

    if (!item.video) {
      const img = document.createElement("img");
      img.id = "albumFeatureImage";
      img.alt = item.name;
      img.decoding = "async";
      img.loading = "eager";
      img.src = itemUrl;
      img.addEventListener("error", () => {
        if (index === i % items.length) {
          mediaBox.replaceChildren(friendlyFallback("這張照片暫時無法載入，請確認相簿圖片網址或重新上傳。"));
        }
      }, { once: true });
      mediaBox.appendChild(img);
    } else if (yt || vm) {
      const frame = document.createElement("iframe");
      frame.id = yt ? "xiliFeatureYoutube" : "xiliFeatureVimeo";
      frame.title = item.name;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.src = yt
        ? `https://www.youtube-nocookie.com/embed/${yt}?enablejsapi=1&origin=${encodeURIComponent(location.origin)}&rel=0`
        : `https://player.vimeo.com/video/${vm}?api=1`;
      mediaBox.appendChild(frame);
      addPlayerListeners(index, yt ? "youtube" : "vimeo", frame);
    } else {
      const video = document.createElement("video");
      video.id = "xiliFeatureNativeVideo";
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.controlsList = "nodownload noplaybackrate";
      video.src = itemUrl;
      video.addEventListener("error", () => {
        if (index === i % items.length) {
          mediaBox.replaceChildren(friendlyFallback("這支影片無法在目前瀏覽器解碼。若為 HEVC／H.265，請轉成 MP4（H.264／AVC＋AAC）後重新上傳。"));
        }
      }, { once: true });
      video.addEventListener("play", stopTimer);
      video.addEventListener("pause", () => { if (!video.ended) schedule(15000); });
      video.addEventListener("ended", next, { once: true });
      mediaBox.appendChild(video);
    }

    caption.textContent = item.name;
    dots.innerHTML = items.map((_, n) =>
      `<button type="button" aria-label="第 ${n + 1} 項" aria-current="${n === index ? "true" : "false"}"></button>`
    ).join("");
    dots.querySelectorAll("button").forEach((button, n) => button.addEventListener("click", () => {
      show(n); startTimer();
    }));
  }

  function startTimer() {
    stopTimer();
    if (document.hidden || items.length < 2) return;
    const current = items[index];
    if (!current.video) {
      schedule(5000);
      return;
    }
    const native = mediaBox.querySelector("video");
    if (native) {
      // 未播放的影片最多停留 22 秒；播放後等待結束。
      schedule(22000);
      return;
    }
    const iframe = mediaBox.querySelector("iframe");
    if (iframe) schedule(22000);
  }

  async function load() {
    grid.innerHTML = '<div class="album-empty">正在載入旅遊照片與影片…</div>';
    feature.hidden = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(`${API_URL}?action=homePhotos&t=${Date.now()}`, {
        cache: "no-store", signal: controller.signal
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = await response.json();
      const raw = Array.isArray(json.data) ? json.data :
        Array.isArray(json.photos) ? json.photos :
        Array.isArray(json.media) ? json.media : [];
      items = raw.map((record, i) => {
        const url = normalizeUrl(record);
        return {
          url,
          video: isVideo({ ...record, url }),
          name: titleOf(record, i)
        };
      }).filter(item => item.url);
      if (!items.length) {
        feature.hidden = true;
        grid.innerHTML = '<div class="album-empty">目前沒有可顯示的旅遊照片或影片。若剛上傳，請稍後重新整理。</div>';
        return;
      }

      feature.hidden = false;
      show(0);
      startTimer();
      document.getElementById("albumPrev")?.addEventListener("click", () => { show(index - 1); startTimer(); });
      document.getElementById("albumNext")?.addEventListener("click", () => { show(index + 1); startTimer(); });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopTimer();
        else startTimer();
      });

      grid.innerHTML = items.map((item, i) => {
        const safeTitle = esc(item.name);
        const media = item.video
          ? `<video src="${esc(item.url)}" controls playsinline preload="metadata" controlsList="nodownload noplaybackrate"></video>`
          : `<img src="${esc(item.url)}" alt="${safeTitle}" loading="lazy" draggable="false">`;
        return `<figure class="${item.video ? "is-video" : ""}">${media}<figcaption>${safeTitle}</figcaption></figure>`;
      }).join("");
      grid.querySelectorAll("img").forEach(img => img.addEventListener("error", () => {
        img.replaceWith(friendlyFallback("照片暫時無法載入，請確認圖片網址或重新上傳。"));
      }, { once: true }));
      grid.querySelectorAll("video").forEach(video => video.addEventListener("error", () => {
        video.replaceWith(friendlyFallback("目前瀏覽器無法解碼此影片；HEVC／H.265 請轉 H.264／AVC。"));
      }, { once: true }));
    } catch (error) {
      grid.innerHTML = `<div class="album-empty">相簿資料載入失敗：${esc(error?.message || "請稍後再試")}</div>`;
      console.warn("囍莉旅遊相簿載入失敗", error);
    } finally {
      clearTimeout(timeout);
    }
  }

  document.addEventListener("contextmenu", event => {
    if (event.target.closest(".album-grid,.album-feature")) event.preventDefault();
  });
  document.addEventListener("dragstart", event => {
    if (event.target.closest(".album-grid,.album-feature")) event.preventDefault();
  });
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && ["s","p"].includes(String(event.key).toLowerCase())) event.preventDefault();
  });
  load();
})();
