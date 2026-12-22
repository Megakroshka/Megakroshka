// Fallback page transition for browsers without cross-document View Transitions.
(() => {
  const root = document.documentElement;
  addEventListener('pageshow', () => root.classList.remove('leaving'));
  if ('PageRevealEvent' in window || root.classList.contains('reduce')) return;
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-vt]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    root.classList.add('leaving');
    setTimeout(() => { location.href = a.href; }, 520);
  });
})();
