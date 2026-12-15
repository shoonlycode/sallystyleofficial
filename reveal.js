// 見出しや写真が画面に入ったときに、下から少し上がりながらふわっと表示する。
// 「動きを減らす」設定の人や、古いブラウザでは、何もせず最初から表示しておく。
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const observer = new IntersectionObserver(function (entries) {
    let order = 0;
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      // 同時に入ったものは、少しずつ順番に出す
      entry.target.style.transitionDelay = Math.min(order++, 5) * 90 + 'ms';
      entry.target.classList.add('reveal-in');
      entry.target.addEventListener('transitionend', function done(e) {
        if (e.target !== entry.target || e.propertyName !== 'opacity') return;
        entry.target.removeEventListener('transitionend', done);
        entry.target.classList.remove('reveal', 'reveal-in');
        entry.target.style.transitionDelay = '';
      });
    });
  }, { rootMargin: '0px 0px -8% 0px' });

  function watch(el) {
    el.classList.add('reveal');
    observer.observe(el);
  }

  document.querySelectorAll('.section h2, .section-lead, .slider-container, .shop-list li, .external-works, .note-slider').forEach(watch);

  // 販売中の作品は、あとから（「もっと見る」でも）増えるので、増えたときに見張る
  new MutationObserver(function (changes) {
    changes.forEach(function (change) {
      change.addedNodes.forEach(function (el) { if (el.nodeType === 1) watch(el); });
    });
  }).observe(document.querySelector('.sale-list'), { childList: true });
})();
