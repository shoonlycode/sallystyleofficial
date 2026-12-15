// トップの背景写真を、ゆっくりズームしながらふわっと入れ替える。
// 1枚目は index.html に書いてあり、すぐ表示される。2枚目からは、出す直前に1枚ずつ読み込む。
// 「動きを減らす」設定の人には、1枚目を止めたまま見せる。
(function () {
  const COUNT = 8;       // images/hero/ にある写真の枚数（hero-01.webp 〜）
  const SHOW_MS = 6500;  // 1枚を見せる時間
  const FADE_MS = 1800;  // 入れ替わりにかける時間（moss.css の .hero-slide と同じ）

  const box = document.querySelector('.hero-slides');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (calm.matches) return;

  const slides = [box.querySelector('.hero-slide')];
  let current = 0;

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  // スマホには縦長の軽い写真、PCには横長の写真を使う
  function makeSlide(number) {
    const name = 'images/hero/hero-' + String(number).padStart(2, '0');
    const picture = document.createElement('picture');
    picture.className = 'hero-slide';
    const phone = document.createElement('source');
    phone.media = '(max-width: 600px)';
    phone.srcset = name + '-sp.webp';
    const img = document.createElement('img');
    img.alt = '';
    picture.append(phone, img);
    img.src = name + '.webp';
    return picture;
  }

  async function prepare(index) {
    if (!slides[index]) {
      slides[index] = makeSlide(index + 1);
      box.appendChild(slides[index]);
    }
    await slides[index].querySelector('img').decode();
  }

  // 別のタブを見ているときや、トップが画面から外れているときは進めない
  function watching() {
    return !document.hidden && box.getBoundingClientRect().bottom > 0;
  }

  async function run() {
    let next = 1;
    while (!calm.matches) {
      const ready = prepare(next).then(function () { return true; }, function () { return false; });
      await wait(SHOW_MS);
      while (!watching()) await wait(500);
      if (await ready && !calm.matches) {
        const leaving = slides[current];
        slides[next].classList.add('show');
        leaving.classList.add('leaving'); // 消えきるまで、ズームを続けておく
        leaving.classList.remove('show');
        current = next;
        await wait(FADE_MS);
        leaving.classList.remove('leaving');
      }
      next = (next + 1) % COUNT;
      if (next === current) next = (next + 1) % COUNT;
    }
  }

  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run);
})();
