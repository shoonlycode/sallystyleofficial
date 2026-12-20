import { useEffect, useRef, useState } from 'react';
import SectionTitle from './SectionTitle.jsx';
import SalePhotos from './SalePhotos.jsx';
import { Link } from '../router.jsx';

const STEP = 6; // 1回に出す件数

// 販売中の作品。サーバー（/api/for-sale）が Notion の「販売中の作品」から一覧を返す。
// 1件もないときや読み込めなかったときは、欄ごと出さない
export function useForSale() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    fetch('/api/for-sale')
      .then(res => (res.ok ? res.json() : Promise.reject(new Error(`応答 ${res.status}`))))
      .then(data => setItems(data.items.map(item => ({ ...item, photos: item.photos ?? (item.photo ? [item.photo] : []) }))))
      .catch(error => {
        console.warn('販売中の作品を読み込めませんでした', error);
        setItems([]);
      });
  }, []);
  return items;
}

export default function ForSale({ items }) {
  const [shown, setShown] = useState(STEP);
  const listRef = useRef(null);

  if (!items || items.length === 0) return null;

  const more = () => {
    const first = shown;
    setShown(s => s + STEP);
    // キーボードや読み上げで使う人が、増えた作品から続けられるように
    requestAnimationFrame(() => listRef.current?.children[first]?.focus({ preventScroll: true }));
  };

  return (
    <section className="section for-sale" id="for-sale">
      <SectionTitle no="03" en="For Sale" ja="販売中の作品" />
      <p className="section-lead">送料はお店によって異なります。各お店のページでご確認ください。</p>
      <ul className="sale-list" ref={listRef}>
        {items.slice(0, shown).map(item => (
          <li key={item.photos[0] || item.name} className="sale-card" tabIndex={-1}>
            <SalePhotos photos={item.photos} name={item.name} />
            <div className="sale-body">
              <h3 className="sale-name"><Link to={`/item/${item.id}`}>{item.name}</Link></h3>
              {item.price !== null && <p className="sale-price">{item.price.toLocaleString('ja-JP')}<span>円</span></p>}
              {item.note && <p className="sale-note">{item.note}</p>}
              {(
                <div className="sale-links pill-links">
                  <Link to={`/item/${item.id}`} className="pill-main" aria-label={`${item.name}の詳しいページ`}>
                    {item.buyUrl ? '詳しく見る・購入' : '詳しく見る・質問'}
                  </Link>
                  {item.links.map(link => (
                    <a key={link.url} href={link.url} target="_blank" rel="noopener" aria-label={`${item.name}を${link.label}`}>
                      {link.label} <span aria-hidden="true">↗</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {shown < items.length && (
        <button type="button" className="button-outline" onClick={more}>
          もっと見る（あと{items.length - shown}点）
        </button>
      )}
    </section>
  );
}
