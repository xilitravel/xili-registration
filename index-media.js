/* 囍莉旅遊｜首頁六格照片／影片動態載入 v35（保留 v34 媒體網址修復）
 * - 永遠建立六個相框；精選不足時以其他相簿媒體補位。
 * - 對舊版 GitHub blob / API content / raw 網址做多路徑解析。
 * - 圖片載入失敗會依序嘗試 GitHub Pages、raw.githubusercontent.com，最後顯示乾淨備用畫面。
 */
(function () {
  "use strict";

  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const stage = document.getElementById("heroMemoryStage");
  if (!stage) return;

  const frameFiles = [
    "home-gallery-assets/frame-01-clip-polaroid.webp?v=20261231-v34",
    "home-gallery-assets/frame-02-gold-torn.webp?v=20261231-v34",
    "home-gallery-assets/frame-03-ivory-folded-paper.png?v=20261231-v34",
    "home-gallery-assets/frame-04-cloud.webp?v=20261231-v34",
    "home-gallery-assets/frame-05-retro-polaroid.png?v=20261231-v34",
    "home-gallery-assets/frame-06-postage.webp?v=20261231-v34"
  ];

  const esc = value => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  function safeDecode(value) {
    try { return decodeURIComponent(value); } catch (_) { return value; }
  }

  function encodePath(path) {
    return String(path || "").split("/").map(part => encodeURIComponent(safeDecode(part))).join("/");
  }

  function githubCandidates(value) {
    const original = String(value || "").trim();
    if (!original) return [];

    let url;
    try { url = new URL(original, document.baseURI); }
    catch (_) { return [original]; }

    const candidates = [];
    const add = item => {
      if (item && !candidates.includes(item)) candidates.push(item);
    };
    const pathname = url.pathname.replace(/^\/+/, "");

    // GitHub web URLs: /owner/repo/blob/branch/path or /owner/repo/raw/branch/path
    let match = pathname.match(/^([^/]+)\/([^/]+)\/(?:blob|raw)\/(?:refs\/heads\/)?([^/]+)\/(.+)$/i);
    if (url.hostname.toLowerCase() === "github.com" && match) {
      const [, owner, repo, branch, path] = match;
      const encoded = encodePath(path);
      add(`https://${owner}.github.io/${repo}/${encoded}`);
      add(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${encoded}`);
      add(original);
      return candidates;
    }

    // GitHub Contents API URLs are JSON endpoints, not displayable image URLs.
    match = pathname.match(/^repos\/([^/]+)\/([^/]+)\/contents\/(.+)$/i);
    if (url.hostname.toLowerCase() === "api.github.com" && match) {
      const [, owner, repo, path] = match;
      const branch = url.searchParams.get("ref") || "main";
      const encoded = encodePath(path);
      add(`https://${owner}.github.io/${repo}/${encoded}`);
      add(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${encoded}`);
      add(original);
      return candidates;
    }

    // Raw GitHub URLs: retain the original first, then use the Pages copy as a fallback.
    match = pathname.match(/^([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
    if (url.hostname.toLowerCase() === "raw.githubusercontent.com" && match) {
      const [, owner, repo, branch, path] = match;
      const encoded = encodePath(path);
      add(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${encoded}`);
      add(`https://${owner}.github.io/${repo}/${encoded}`);
      add(original);
      return candidates;
    }

    // GitHub Pages URLs can also be converted back to the repository raw URL.
    match = url.hostname.toLowerCase().match(/^([^.]+)\.github\.io$/);
    if (match) {
      const segments = pathname.split("/");
      if (segments.length >= 3) {
        const owner = match[1];
        const repo = segments.shift();
        const path = segments.join("/");
        add(original);
        add(`https://raw.githubusercontent.com/${owner}/${repo}/main/${encodePath(path)}`);
        return candidates;
      }
    }

    // Relative paths stored by older admin builds.
    if (!/^https?:$/i.test(url.protocol)) {
      add(url.href);
      return candidates;
    }

    // Google Drive share links need the direct-view endpoint (the file must be public).
    const drive = original.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]+)/i);
    if (drive) add(`https://drive.google.com/uc?export=view&id=${drive[1]}`);
    add(original);
    return candidates;
  }

  const youtubeId = url => {
    const match = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
    return match ? match[1] : "";
  };

  const vimeoId = url => {
    const match = String(url || "").match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    return match ? match[1] : "";
  };

  function mediaUrl(item) {
    return String(item?.url || item?.fileUrl || item?.src || "").trim();
  }

  function isVideo(item) {
    return String(item?.type || item?.mediaType || "").toLowerCase() === "video";
  }

  function isFeatured(item) {
    const value = item?.featured;
    return value === true || value === 1 || /^(true|1|yes|y)$/i.test(String(value || "").trim());
  }

  function chooseSix(raw) {
    const all = (Array.isArray(raw) ? raw : []).filter(item => item && mediaUrl(item));
    const featured = all.filter(isFeatured);
    const ordered = featured.concat(all.filter(item => !isFeatured(item)));
    const result = [];
    const seen = new Set();
    ordered.forEach(item => {
      const key = mediaUrl(item);
      if (!key || seen.has(key) || result.length >= 6) return;
      seen.add(key);
      result.push(item);
    });
    while (result.length < 6) result.push({ type: "placeholder", name: `旅途照片 ${result.length + 1}` });
    return result;
  }

  function makeCard(item, index) {
    const title = String(item.name || item.alt || item.albumName || item.album || "囍莉旅遊出遊照片");
    const frame = `<img class="hero-memory-frame" src="${frameFiles[index]}" alt="" aria-hidden="true" draggable="false">`;
    if (item.type === "placeholder") {
      return `<figure class="hero-memory-card hero-memory-card-${index + 1} is-placeholder" aria-label="${esc(title)}"><span class="hero-memory-fallback">${esc(title)}</span>${frame}</figure>`;
    }

    const source = mediaUrl(item);
    const video = isVideo(item);
    const youtube = youtubeId(source);
    const poster = String(item.poster || item.thumbnail || item.cover || (youtube ? `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg` : ""));
    const previewSource = video ? poster : source;
    const candidates = githubCandidates(previewSource);
    const firstSource = candidates[0] || previewSource;

    let media;
    if (firstSource) {
      media = `<img class="hero-memory-media" src="${esc(firstSource)}" alt="${esc(title)}" loading="eager" decoding="async" draggable="false">`;
    } else if (video) {
      media = `<video class="hero-memory-media" src="${esc(source)}" muted playsinline preload="metadata"></video>`;
    } else {
      media = `<span class="hero-memory-fallback">${esc(title)}</span>`;
    }

    const play = video ? `<button class="hero-memory-play" type="button" aria-label="播放${esc(title)}">▶</button>` : "";
    return `<figure class="hero-memory-card hero-memory-card-${index + 1} ${video ? "is-video" : ""}" ${video ? `data-video-url="${esc(source)}"` : ""}>${media}${frame}${play}<figcaption>${esc(title)}</figcaption></figure>`;
  }

  function showFallback(card, title) {
    if (!card) return;
    card.classList.add("is-placeholder", "is-unavailable");
    const existing = card.querySelector(".hero-memory-fallback");
    if (!existing) card.insertAdjacentHTML("afterbegin", `<span class="hero-memory-fallback">${esc(title || "旅途照片載入中")}</span>`);
  }

  function bindMediaFallbacks(cards, chosen) {
    cards.forEach((card, index) => {
      const item = chosen[index];
      const media = card.querySelector(".hero-memory-media");
      if (!media || !media.matches("img")) return;
      const source = isVideo(item)
        ? String(item.poster || item.thumbnail || item.cover || (youtubeId(mediaUrl(item)) ? `https://i.ytimg.com/vi/${youtubeId(mediaUrl(item))}/hqdefault.jpg` : ""))
        : mediaUrl(item);
      const candidates = githubCandidates(source);
      let nextIndex = Math.max(0, candidates.indexOf(media.getAttribute("src")) + 1);
      media.addEventListener("error", function () {
        if (nextIndex < candidates.length) {
          const next = candidates[nextIndex++];
          if (next && next !== media.src) {
            media.src = next;
            return;
          }
        }
        media.removeAttribute("src");
        media.remove();
        showFallback(card, item.name || item.alt || "旅途照片暫時無法載入");
      });
    });
  }

  function protect(root) {
    root.querySelectorAll("img,video").forEach(element => {
      element.draggable = false;
      element.setAttribute("draggable", "false");
      element.addEventListener("dragstart", event => event.preventDefault());
      element.addEventListener("contextmenu", event => event.preventDefault());
    });
  }

  function render(raw) {
    const chosen = chooseSix(raw);
    stage.innerHTML = chosen.map(makeCard).join("");
    stage.hidden = false;
    const cards = Array.from(stage.querySelectorAll(".hero-memory-card"));
    bindMediaFallbacks(cards, chosen);
    protect(stage);
  }

  function renderEmpty() {
    render([]);
  }

  fetch(`${API}?action=homePhotos&_=${Date.now()}`, { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error(`homePhotos API HTTP ${response.status}`);
      return response.json();
    })
    .then(payload => {
      if (payload && payload.success === false) throw new Error(payload.message || "homePhotos API 回傳失敗");
      render(Array.isArray(payload?.data) ? payload.data : []);
    })
    .catch(error => {
      console.warn("首頁精選媒體載入失敗，改顯示六個相框備用畫面：", error);
      renderEmpty();
    });

  stage.addEventListener("click", event => {
    const button = event.target.closest(".hero-memory-play");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();

    const card = button.closest(".hero-memory-card");
    if (!card || card.classList.contains("is-playing")) return;
    const raw = String(card.dataset.videoUrl || "");
    const youtube = youtubeId(raw);
    const vimeo = vimeoId(raw);
    let player;

    if (youtube) {
      player = document.createElement("iframe");
      player.src = `https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&rel=0`;
      player.title = "囍莉旅遊影片播放";
      player.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      player.allowFullscreen = true;
      player.className = "hero-memory-media hero-memory-player";
    } else if (vimeo) {
      player = document.createElement("iframe");
      player.src = `https://player.vimeo.com/video/${vimeo}?autoplay=1`;
      player.title = "囍莉旅遊影片播放";
      player.allow = "autoplay; fullscreen; picture-in-picture";
      player.allowFullscreen = true;
      player.className = "hero-memory-media hero-memory-player";
    } else {
      player = document.createElement("video");
      player.src = raw;
      player.controls = true;
      player.autoplay = true;
      player.playsInline = true;
      player.preload = "metadata";
      player.className = "hero-memory-media hero-memory-player";
      player.setAttribute("controlsList", "nodownload noplaybackrate");
    }

    const oldMedia = card.querySelector(".hero-memory-media");
    if (oldMedia) oldMedia.replaceWith(player);
    else card.prepend(player);
    card.classList.add("is-playing");
    const playPromise = player.play?.();
    if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
  }, true);

  document.addEventListener("contextmenu", event => {
    if (event.target.closest(".hero-memory-stage,.album-grid")) event.preventDefault();
  });
})();
