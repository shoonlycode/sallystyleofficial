(function () {
  const header = document.querySelector('header');
  function onScroll() {
    header.classList.toggle('shrink', window.scrollY > 50);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll(); // 途中までスクロールした状態で再読み込みしたとき用
})();
