(function () {
  "use strict";
  const markImages = (root) => {
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll("img").forEach((img) => {
      img.setAttribute("draggable", "false");
      img.draggable = false;
      img.style.webkitUserDrag = "none";
      img.style.userSelect = "none";
    });
  };
  document.addEventListener("dragstart", (event) => {
    const target = event.target;
    if (target && target.closest && target.closest("img")) event.preventDefault();
  }, true);
  document.addEventListener("DOMContentLoaded", () => markImages(document), { once: true });
  if (document.documentElement) {
    markImages(document);
    const observer = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node.nodeType === 1) {
          if (node.matches && node.matches("img")) {
            node.setAttribute("draggable", "false"); node.draggable = false;
            node.style.webkitUserDrag = "none"; node.style.userSelect = "none";
          }
          markImages(node);
        }
      }));
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  const style = document.createElement("style");
  style.id = "xili-image-no-drag-v42";
  style.textContent = "img{-webkit-user-drag:none!important;user-select:none!important;-webkit-user-select:none!important}";
  document.head.appendChild(style);
})();
