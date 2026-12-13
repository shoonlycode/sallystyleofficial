// 「販売中の作品」欄。サーバー（/api/for-sale）から一覧をもらって表示する。
// 最初は6件だけ出し、「もっと見る」を押すたびに6件ずつ増やす。
// 販売中の作品がないときや、読み込めなかったときは、欄を出さない。
(function () {
  const section = document.querySelector('#for-sale');
  const list = section.querySelector('.sale-list');
  const moreButton = section.querySelector('.sale-more');
  const STEP = 6; // 1回に出す件数
  let items = [];
  const menuLink = document.querySelector('.site-menu a[href="#for-sale"]');

  function add(parent, tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function addPhoto(card, item) {
    const box = add(card, 'div', 'sale-photo');
    if (!item.photo) return;
    const img = document.createElement('img');
    img.alt = item.name;
    img.loading = 'lazy';
    img.addEventListener('error', function () { img.remove(); });
    img.src = item.photo;
    box.appendChild(img);
  }

  function addCard(item) {
    const card = add(list, 'li', 'sale-card');
    addPhoto(card, item);
    add(card, 'h3', 'sale-name', item.name);
    if (item.price !== null) {
      add(card, 'p', 'sale-price', item.price.toLocaleString('ja-JP') + '円');
    }
    if (item.note) add(card, 'p', 'sale-note', item.note);
    if (item.links.length === 0) return;
    const links = add(card, 'div', 'sale-links');
    item.links.forEach(function (link) {
      const a = add(links, 'a', 'sale-link', link.label);
      a.href = link.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.setAttribute('aria-label', item.name + 'を' + link.label);
    });
  }

  // 次の6件を出す。全部出したらボタンを隠す
  function showMore() {
    const shown = list.children.length;
    items.slice(shown, shown + STEP).forEach(addCard);
    moreButton.hidden = list.children.length >= items.length;
    return list.children[shown];
  }

  moreButton.addEventListener('click', function () {
    const firstNew = showMore();
    // キーボードや読み上げで使う人が、増えた作品から続けられるように
    firstNew.tabIndex = -1;
    firstNew.focus({ preventScroll: true });
  });

  fetch('/api/for-sale')
    .then(function (res) {
      if (!res.ok) throw new Error('応答 ' + res.status);
      return res.json();
    })
    .then(function (data) {
      if (data.items.length === 0) return;
      items = data.items;
      showMore();
      section.hidden = false;
      menuLink.hidden = false;
    })
    .catch(function (error) {
      console.warn('販売中の作品を読み込めませんでした', error);
    });
})();
