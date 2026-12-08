// 마우스 오버 설명은 표시하지 않는다. 아이콘의 이름은 접근성 레이블로 남긴다.
export function disableHoverHints(root) {
  const carried = new WeakSet();
  function strip(el) {
    if (!(el instanceof Element)) return;
    if (el.matches('svg title')) {
      const parent = el.parentElement;
      if (parent && !parent.hasAttribute('aria-label')) parent.setAttribute('aria-label', el.textContent);
      el.remove();
      return;
    }
    if (!el.hasAttribute('title')) return;
    const text = el.getAttribute('title');
    if (text) el.setAttribute('aria-description', text);
    else el.removeAttribute('aria-description');
    if (text && (!el.hasAttribute('aria-label') || carried.has(el))) {
      el.setAttribute('aria-label', text);
      carried.add(el);
    } else if (!text && carried.has(el)) {
      el.removeAttribute('aria-label');
      carried.delete(el);
    }
    el.removeAttribute('title');
  }
  function scan(node) {
    strip(node);
    node.querySelectorAll?.('[title], svg title').forEach(strip);
  }
  scan(root);
  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'attributes') strip(change.target);
      else for (const node of change.addedNodes) scan(node);
    }
  });
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
  return () => observer.disconnect();
}
