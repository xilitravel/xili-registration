/* 囍莉旅遊｜旅程分組影音相簿：右側直接預覽、不另開放大視窗 */
(function () {
  "use strict";
  const API = "https://script.google.com/macros/s/AKfycbwnN2PWqKHvWnIyTRPHkdT5a69ilwG2MUY8Iwx7IH3rzhTgj_5o6fItSYloSnk6piI4/exec";
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  let albums = [];
  let selectedAlbumId = "";
  let activeTab = "photos";
  let selectedYear = "all";
  let searchText = "";
  let selectedPreviewUrl = "";
  // Keep image URLs stable so the browser/CDN can cache large travel photos.
  // homePhotos metadata itself is fetched with no-store + a unique request query.
  function freshImageUrl(value) { return String(value || "").trim(); }
  function isCoverFlag(value) {
    return value === true || value === 1 || ["true", "1", "yes", "selected", "cover"].includes(String(value).trim().toLowerCase());
  }

  function mediaUrlCandidates(value) {
    const original = String(value || "").trim();
    if (!original) return [];
    let url;
    try { url = new URL(original, document.baseURI); } catch (_) { return [original]; }
    const results = [];
    const add = item => { if (item && !results.includes(item)) results.push(item); };
    const path = url.pathname.replace(/^\/+/, "");
    const encodePath = value => String(value || "").split("/").map(part => {
      try { return encodeURIComponent(decodeURIComponent(part)); }
      catch (_) { return encodeURIComponent(part); }
    }).join("/");
    let match = path.match(/^([^/]+)\/([^/]+)\/(?:blob|raw)\/(?:refs\/heads\/)?([^/]+)\/(.+)$/i);
    if (url.hostname.toLowerCase() === "github.com" && match) {
      const [, owner, repo, branch, assetPath] = match;
      add(`https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${encodePath(assetPath)}`);
      add(`https://${owner}.github.io/${repo}/${encodePath(assetPath)}`);
      add(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${encodePath(assetPath)}`);
      add(original);
      return results;
    }
    match = path.match(/^repos\/([^/]+)\/([^/]+)\/contents\/(.+)$/i);
    if (url.hostname.toLowerCase() === "api.github.com" && match) {
      const [, owner, repo, assetPath] = match;
      const branch = url.searchParams.get("ref") || "main";
      add(`https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${encodePath(assetPath)}`);
      add(`https://${owner}.github.io/${repo}/${encodePath(assetPath)}`);
      add(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${encodePath(assetPath)}`);
      add(original);
      return results;
    }
    match = path.match(/^([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
    if (url.hostname.toLowerCase() === "raw.githubusercontent.com" && match) {
      const [, owner, repo, branch, assetPath] = match;
      add(`https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${encodePath(assetPath)}`);
      add(`https://${owner}.github.io/${repo}/${encodePath(assetPath)}`);
      add(original);
      return results;
    }
    match = url.hostname.toLowerCase().match(/^([^.]+)\.github\.io$/);
    if (match) {
      const segments = path.split("/");
      if (segments.length >= 3) {
        const owner = match[1], repo = segments.shift(), assetPath = segments.join("/");
        add(`https://cdn.jsdelivr.net/gh/${owner}/${repo}@main/${encodePath(assetPath)}`);
        add(original);
        add(`https://raw.githubusercontent.com/${owner}/${repo}/main/${encodePath(assetPath)}`);
        return results;
      }
    }
    const drive = original.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([A-Za-z0-9_-]+)/i);
    if (drive) add(`https://drive.google.com/uc?export=view&id=${drive[1]}`);
    add(original);
    return results;
  }

  function normalizedUrl(value) {
    return mediaUrlCandidates(value)[0] || "";
  }

  function bindImageFallback(img, originalValue, onFinalError) {
    if (!img) return;
    const candidates = mediaUrlCandidates(originalValue);
    let next = Math.max(0, candidates.indexOf(img.getAttribute("src"))) + 1;
    img.addEventListener("error", function () {
      if (next < candidates.length) {
        const alternate = candidates[next++];
        if (alternate && alternate !== img.src) { img.src = alternate; return; }
      }
      if (typeof onFinalError === "function") onFinalError();
    });
  }

  function isVideo(item) {
    return String(item.type || item.mediaType || "").toLowerCase() === "video";
  }
  function youtubeId(url) {
    const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i);
    return m ? m[1] : "";
  }
  function vimeoId(url) {
    const m = String(url || "").match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    return m ? m[1] : "";
  }
  function videoPoster(item) {
    const youtube = youtubeId(item.url);
    return youtube ? `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg` : String(item.poster || item.thumbnail || "");
  }
  function dateFromText(value) {
    const m = String(value || "").match(/(20\d{2})[\-_/年.]?(\d{1,2})[\-_/月.]?(\d{1,2})?/);
    if (!m) return "";
    return `${m[1]}-${String(m[2]).padStart(2, "0")}${m[3] ? "-" + String(m[3]).padStart(2, "0") : ""}`;
  }
  function makeAlbumId(name) {
    return String(name || "未分類回憶").trim().toLocaleLowerCase();
  }
  function groupAlbums(items) {
    const map = new Map();
    items.forEach((raw, index) => {
      const item = {
        ...raw,
        sourceUrl: String(raw.url || raw.fileUrl || "").trim(),
        url: normalizedUrl(raw.url || raw.fileUrl),
        name: String(raw.name || raw.alt || `旅途回憶 ${index + 1}`).trim(),
        albumName: String(raw.albumName || raw.album || raw.tripName || "未分類回憶").trim() || "未分類回憶"
      };
      if (!item.url) return;
      const id = makeAlbumId(item.albumName);
      if (!map.has(id)) {
        map.set(id, {
          id, name: item.albumName, items: [],
          date: dateFromText(item.albumDate || item.date || item.name),
          location: String(item.location || ""), cover: ""
        });
      }
      const album = map.get(id);
      album.items.push(item);
      const date = dateFromText(item.albumDate || item.date || item.name);
      if (date && (!album.date || date < album.date)) album.date = date;
      if ((isCoverFlag(item.albumCover) || isCoverFlag(item.isAlbumCover) || isCoverFlag(item.isCover) || isCoverFlag(item.coverSelected)) && (!isVideo(item) || videoPoster(item))) {
        album.explicitCoverItem = item;
      }
    });
    // Resolve the selected cover only after the full manifest is grouped, so a later
    // item marked albumCover wins even when it is not the first media in that album.
    map.forEach(album => {
      const coverItem = album.explicitCoverItem || album.items.find(item => !isVideo(item) || videoPoster(item));
      album.coverItem = coverItem || null;
      album.cover = coverItem ? (isVideo(coverItem) ? videoPoster(coverItem) : coverItem.url) : "";
      album.coverSourceUrl = coverItem ? (isVideo(coverItem) ? videoPoster(coverItem) : coverItem.sourceUrl || coverItem.url) : "";
    });
    return [...map.values()].sort((a, b) =>
      (b.date || "").localeCompare(a.date || "") || a.name.localeCompare(b.name, "zh-Hant")
    );
  }

  function visibleAlbums() {
    return albums.filter(album => {
      const year = String(album.date || "").slice(0, 4);
      if (year && Number(year) < 2026) return false;
      return (selectedYear === "all" || year === selectedYear) &&
        (!searchText || album.name.toLowerCase().includes(searchText.toLowerCase()));
    });
  }

  function albumCounts(album) {
    return {
      photos: album.items.filter(item => !isVideo(item)).length,
      videos: album.items.filter(isVideo).length
    };
  }

  function renderAlbumCards() {
    const grid = $("albumCardGrid");
    if (!grid) return;
    const list = visibleAlbums();
    $("albumCount").textContent = `共 ${list.length} 本旅程相簿`;
    if (!list.length) {
      grid.innerHTML = '<div class="xili-album-loading">目前還沒有旅程相簿。</div>';
      return;
    }
    if (!list.some(album => album.id === selectedAlbumId)) {
      selectedAlbumId = list[0].id;
      selectedPreviewUrl = "";
    }
    grid.innerHTML = list.map((album, albumIndex) => {
      const counts = albumCounts(album);
      const coverLoading = albumIndex < 8 ? "eager" : "lazy";
      const coverPriority = albumIndex < 4 ? "high" : "auto";
      const cover = album.cover
        ? `<img src="${esc(freshImageUrl(album.cover))}" data-source-url="${esc(album.coverSourceUrl || album.cover)}" alt="${esc(album.name)}" loading="${coverLoading}" fetchpriority="${coverPriority}" decoding="async" draggable="false">`
        : '<span class="xili-album-cover-fallback">✿</span>';
      return `<button type="button" class="xili-album-card ${album.id === selectedAlbumId ? "is-active" : ""}" data-open-album="${esc(album.id)}">
        <span class="xili-album-cover">${cover}<span class="xili-album-cover-count">${counts.photos} 張照片 · ${counts.videos} 部影片</span></span>
        <span class="xili-album-card-title">${esc(album.name)}</span>
        <span class="xili-album-card-meta">${esc(album.date || "旅途回憶")}</span>
        <span class="xili-album-card-link">查看相簿　›</span>
      </button>`;
    }).join("");

    grid.querySelectorAll("[data-open-album]").forEach(button => {
      button.addEventListener("click", () => {
        selectedAlbumId = button.dataset.openAlbum;
        activeTab = "photos";
        selectedPreviewUrl = "";
        renderAlbumCards();
        renderAlbumDetail();
      });
    });
    grid.querySelectorAll(".xili-album-cover img").forEach(img => {
      bindImageFallback(img, img.dataset.sourceUrl || img.getAttribute("src"), () => {
        const cover = img.closest(".xili-album-cover");
        if (cover) cover.innerHTML = '<span class="xili-album-cover-fallback">✿</span>';
      });
    });
  }

  function videoEmbed(item) {
    const youtube = youtubeId(item.url);
    const vimeo = vimeoId(item.url);
    if (youtube) {
      return `<iframe src="https://www.youtube-nocookie.com/embed/${youtube}?rel=0" title="${esc(item.name)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    }
    if (vimeo) {
      return `<iframe src="https://player.vimeo.com/video/${vimeo}" title="${esc(item.name)}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    }
    return `<video src="${esc(item.url)}" controls playsinline preload="metadata" controlsList="nodownload noplaybackrate" disablepictureinpicture draggable="false" aria-label="${esc(item.name)}"></video>`;
  }

  function previewMarkup(item) {
    if (!item) return '<div class="xili-album-preview-empty">請從下方選擇照片或影片預覽。</div>';
    if (isVideo(item)) return `<div class="xili-album-preview-video">${videoEmbed(item)}</div>`;
    return `<img class="xili-album-preview-image" src="${esc(freshImageUrl(item.url))}" data-source-url="${esc(item.sourceUrl || item.url)}" alt="${esc(item.name)}" loading="eager" decoding="async" fetchpriority="high" draggable="false">`;
  }

  function renderAlbumDetail() {
    const root = $("albumDetail");
    const album = albums.find(item => item.id === selectedAlbumId);
    if (!root) return;
    if (!album) {
      root.innerHTML = '<div class="xili-album-detail-empty">目前還沒有旅遊相簿。</div>';
      return;
    }

    const counts = albumCounts(album);
    const photoIcon = '<svg class="album-ui-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.7"/><path d="m4 17 5-5 3.5 3 2.5-2 5 4"/></svg>';
    const videoIcon = '<svg class="album-ui-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg>';
    const photos = album.items.filter(item => !isVideo(item));
    const videos = album.items.filter(isVideo);
    const visibleItems = activeTab === "photos" ? photos : videos;

    if (!visibleItems.some(item => item.url === selectedPreviewUrl)) {
      selectedPreviewUrl = visibleItems[0]?.url || "";
    }
    const previewItem = visibleItems.find(item => item.url === selectedPreviewUrl) || null;

    root.innerHTML = `<div class="xili-album-detail-heading">
        <div class="xili-album-detail-title"><h2>${esc(album.name)}</h2><p>${esc(album.date || "旅途回憶")}${album.location ? "　·　" + esc(album.location) : ""}</p></div>
        <div class="xili-album-stats"><span>${photoIcon}${counts.photos} 張照片</span><span>${videoIcon}${counts.videos} 部影片</span></div>
      </div>
      <div class="xili-album-preview-stage" id="xiliAlbumPreviewStage">
        <div class="xili-album-preview-media">${previewMarkup(previewItem)}</div>
        <div class="xili-album-preview-caption">${previewItem ? esc(previewItem.name) : "尚無可預覽的內容"}</div>
      </div>
      <div class="xili-album-tabs" role="tablist">
        <button type="button" data-album-tab="photos" class="${activeTab === "photos" ? "is-active" : ""}" role="tab" aria-selected="${activeTab === "photos"}">${photoIcon}<span>旅遊照片</span><b>${counts.photos}</b></button>
        <button type="button" data-album-tab="videos" class="${activeTab === "videos" ? "is-active" : ""}" role="tab" aria-selected="${activeTab === "videos"}">${videoIcon}<span>旅遊影片</span><b>${counts.videos}</b></button>
      </div>
      <div class="xili-album-media-grid ${activeTab === "videos" ? "is-video-grid" : "is-photo-grid"}" id="xiliAlbumMediaGrid">
        ${visibleItems.length ? visibleItems.map((item, itemIndex) => {
          const active = item.url === selectedPreviewUrl;
          const thumbLoading = itemIndex < 8 ? "eager" : "lazy";
          const poster = videoPoster(item);
          const thumbPriority = itemIndex < 4 ? "high" : "auto";
          const thumb = isVideo(item)
            ? (poster ? `<img src="${esc(freshImageUrl(poster))}" alt="" loading="${thumbLoading}" fetchpriority="${thumbPriority}" decoding="async" draggable="false">` : '<span class="xili-album-video-thumb-fallback">▶</span>')
            : `<img src="${esc(freshImageUrl(item.url))}" data-source-url="${esc(item.sourceUrl || item.url)}" alt="${esc(item.name)}" loading="${thumbLoading}" fetchpriority="${thumbPriority}" decoding="async" draggable="false">`;
          return `<button type="button" class="xili-album-select-tile ${active ? "is-active" : ""}" data-preview-url="${esc(item.url)}" aria-pressed="${active}">
            <span class="xili-album-select-thumb">${thumb}${isVideo(item) ? '<span class="xili-album-play-mark">▶</span>' : ""}</span>
            <span class="xili-album-select-name">${esc(item.name)}</span>
          </button>`;
        }).join("") : `<div class="xili-album-empty-tab">這本相簿目前沒有${activeTab === "photos" ? "照片" : "影片"}。</div>`}
      </div>`;

    root.querySelectorAll("[data-album-tab]").forEach(button => {
      button.addEventListener("click", () => {
        activeTab = button.dataset.albumTab;
        selectedPreviewUrl = "";
        renderAlbumDetail();
      });
    });
    root.querySelectorAll("[data-preview-url]").forEach(button => {
      button.addEventListener("click", () => {
        selectedPreviewUrl = button.dataset.previewUrl;
        renderAlbumDetail();
      });
    });

    const previewImage = root.querySelector(".xili-album-preview-image");
    if (previewImage) {
      bindImageFallback(previewImage, previewImage.dataset.sourceUrl || previewImage.getAttribute("src"), () => {
        const stage = root.querySelector(".xili-album-preview-media");
        if (stage) stage.innerHTML = '<div class="xili-album-preview-empty">這張照片目前無法載入，請檢查圖片網址。</div>';
      });
    }
    root.querySelectorAll(".xili-album-select-thumb img").forEach(img => {
      bindImageFallback(img, img.dataset.sourceUrl || img.getAttribute("src"), () => {
        const thumb = img.closest(".xili-album-select-thumb");
        if (thumb) thumb.innerHTML = '<span class="xili-album-video-thumb-fallback">✿</span>';
      });
    });
    root.querySelectorAll(".xili-album-preview-video video").forEach(video => {
      video.addEventListener("error", () => {
        const stage = video.closest(".xili-album-preview-video");
        if (!stage || stage.dataset.failed === "1") return;
        stage.dataset.failed = "1";
        const source = video.currentSrc || video.src || "";
        stage.innerHTML = `<div class="xili-video-decode-fallback"><strong>這支影片目前無法在此瀏覽器播放</strong><p>若原始影片使用 HEVC／H.265，請轉成 MP4（H.264／AVC＋AAC）後重新上傳；同時確認影片網址可公開讀取。</p>${source ? `<a href="${esc(source)}" target="_blank" rel="noopener noreferrer">另開原始影片</a>` : ""}</div>`;
      }, { once: true });
    });
  }

  // 阻擋一般右鍵另存與拖曳圖片；無法防止截圖或開發者工具取得媒體。
  document.addEventListener("contextmenu", event => {
    if (event.target.closest(".xili-memory-browser img, .xili-memory-browser video")) event.preventDefault();
  });
  document.addEventListener("dragstart", event => {
    if (event.target.closest(".xili-memory-browser img, .xili-memory-browser video")) event.preventDefault();
  });

  document.querySelectorAll("[data-album-year]").forEach(button => {
    button.addEventListener("click", () => {
      selectedYear = button.dataset.albumYear;
      document.querySelectorAll("[data-album-year]").forEach(node => node.classList.toggle("is-active", node === button));
      renderAlbumCards();
      renderAlbumDetail();
    });
  });
  $("albumSearch").addEventListener("input", event => {
    searchText = event.target.value || "";
    renderAlbumCards();
    renderAlbumDetail();
  });

  fetch(API + "?action=homePhotos&_=" + Date.now() + "&v=20270101-v45f", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(json => {
      const raw = Array.isArray(json.data) ? json.data : [];
      albums = groupAlbums(raw);
      renderAlbumCards();
      renderAlbumDetail();
    })
    .catch(error => {
      $("albumCardGrid").innerHTML = '<div class="xili-album-loading">旅遊相簿暫時無法載入，請稍後再試。</div>';
      $("albumDetail").innerHTML = '<div class="xili-album-detail-empty">請稍後重新整理頁面。</div>';
      console.warn("XILI album load failed", error);
    });
})();
