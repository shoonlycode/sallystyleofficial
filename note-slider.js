// note の記事を、左右のボタンで1件ずつ横にスライドする。自動では動かない。
// スマホでは指でも動かせる（横スクロールは moss.css の .note-viewport）。
(function () {
  const viewport = document.querySelector('.note-viewport');
  const slides = viewport.querySelectorAll('.note-slide');
  const prev = document.querySelector('.note-slider .prev');
  const next = document.querySelector('.note-slider .next');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let target = 0;  // いま左端にある（または向かっている）記事の番号
  let timer = null;

  function step() {
    return slides[1].offsetLeft - slides[0].offsetLeft;
  }
  function lastIndex() {
    return Math.round((viewport.scrollWidth - viewport.clientWidth) / step());
  }
  function updateButtons() {
    prev.disabled = target <= 0;
    next.disabled = target >= lastIndex();
  }

  function go(dir) {
    target = Math.max(0, Math.min(lastIndex(), target + dir));
    viewport.scrollTo({ left: target * step(), behavior: calm.matches ? 'auto' : 'smooth' });
    updateButtons();
  }
  prev.addEventListener('click', function () { go(-1); });
  next.addEventListener('click', function () { go(1); });

  // 指で動かしたときや画面の幅が変わったときは、止まった場所に合わせる
  function settle() {
    target = Math.round(viewport.scrollLeft / step());
    updateButtons();
  }
  function settleLater() {
    clearTimeout(timer);
    timer = setTimeout(settle, 150);
  }
  if ('onscrollend' in window) viewport.addEventListener('scrollend', settle);
  else viewport.addEventListener('scroll', settleLater, { passive: true });
  window.addEventListener('resize', settleLater);

  // 欄が見えたら残りの記事も読み込んでおく（スライドしたときに白くならないように）
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries, observer) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      observer.disconnect();
      viewport.querySelectorAll('iframe').forEach(function (f) { f.loading = 'eager'; });
    }).observe(viewport);
  }

  updateButtons();
})();
