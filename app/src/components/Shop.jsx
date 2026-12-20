import SectionTitle from './SectionTitle.jsx';
import { SHOPS } from '../data.js';

// ショップの一覧。1行ずつ大きく並べ、マウスを乗せると矢印が動く
export default function Shop() {
  return (
    <section className="section shop" id="shop">
      <SectionTitle no="04" en="Shop" ja="作品を買えるお店" />
      <ul className="shop-list">
        {SHOPS.map((shop, i) => (
          <li key={shop.name}>
            <a href={shop.url} target="_blank" rel="noopener">
              <span className="shop-no" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span className="shop-name">{shop.name}</span>
              <span className="shop-note">{shop.note}</span>
              <span className="shop-arrow" aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
