import { useEffect } from 'react';
import SalePhotos from '../components/SalePhotos.jsx';
import { Link } from '../router.jsx';
import { MADE_TO_ORDER_NOTE, QUESTION_FORM } from '../data.js';

// 質問フォームのURL。作品名の入力欄の番号が設定してあれば、作品名を入れた状態で開く
function questionUrl(name) {
  if (!QUESTION_FORM.itemField) return QUESTION_FORM.url;
  const url = new URL(QUESTION_FORM.url);
  url.searchParams.set('usp', 'pp_url');
  url.searchParams.set(QUESTION_FORM.itemField, name);
  return url.href;
}

// 作品ひとつのページ（/item/<id>）。写真・値段・説明と、「購入する」「質問する」のボタン
export default function ItemPage({ id, items }) {
  const item = items?.find(it => it.id === id);

  useEffect(() => {
    if (item) document.title = `${item.name}｜sally_style`;
  }, [item]);

  if (!items) return <section className="section page"><p className="section-lead">読み込んでいます…</p></section>;
  if (!item) {
    return (
      <section className="section page">
        <h1 className="page-title">作品が見つかりませんでした</h1>
        <p>販売を終えたか、URLが変わった可能性があります。</p>
        <p><Link to="/#for-sale">販売中の作品の一覧へ</Link></p>
      </section>
    );
  }

  return (
    <article className="section page item-page">
      <p className="page-back"><Link to="/#for-sale">← 販売中の作品の一覧へ</Link></p>
      <div className="item-layout">
        <div className="item-photos sale-card">
          <SalePhotos photos={item.photos} name={item.name} />
        </div>
        <div className="item-body">
          <h1 className="item-name">{item.name}</h1>
          {item.price !== null && (
            <p className="sale-price item-price">{item.price.toLocaleString('ja-JP')}<span>円（税込・送料別）</span></p>
          )}
          {item.note && <p className="item-note">{item.note}</p>}
          <p className="item-made">{MADE_TO_ORDER_NOTE}</p>

          <div className="item-actions">
            {item.buyUrl && (
              <a href={item.buyUrl} className="button-solid" rel="noopener">
                購入する <span aria-hidden="true">→</span>
              </a>
            )}
            <a href={questionUrl(item.name)} className="button-line" target="_blank" rel="noopener">
              この作品について質問する
            </a>
          </div>
          {item.buyUrl && (
            <p className="item-small">
              お支払いは Stripe の安全なページで行います。ご購入の前に
              <Link to="/guide">ご購入について</Link>をご覧ください。
            </p>
          )}

          {item.links.length > 0 && (
            <div className="item-shops">
              <p className="item-small">ほかのお店でも販売しています</p>
              <div className="pill-links">
                {item.links.map(link => (
                  <a key={link.url} href={link.url} target="_blank" rel="noopener">
                    {link.label} <span aria-hidden="true">↗</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
