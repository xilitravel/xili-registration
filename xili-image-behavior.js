/* v29: disable native image dragging throughout the public site, including async media. */
(() => {
  const markImage = (node) => {
    if (!node || node.nodeType !== 1) return;
    if (node.matches && node.matches('img')) {
      node.setAttribute('draggable', 'false');
      node.draggable = false;
      return;
    }
    if (node.querySelectorAll) {
      node.querySelectorAll('img').forEach((img) => {
        img.setAttribute('draggable', 'false');
        img.draggable = false;
      });
    }
  };

  markImage(document.documentElement);
  document.addEventListener('dragstart', (event) => {
    const target = event.target;
    const image = target && target.closest ? target.closest('img') : null;
    if (image) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  const observer = new MutationObserver((records) => {
    records.forEach((record) => record.addedNodes.forEach(markImage));
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
