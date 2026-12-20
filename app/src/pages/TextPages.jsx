import { useEffect } from 'react';
import { Link } from '../router.jsx';
import { CONTACT_URL, LEGAL } from '../data.js';

// 【要確認】の部分は目立つ色にして、うめ忘れに気づけるようにする
function T({ children }) {
  return typeof children === 'string' && children.startsWith('【要確認') ? <mark className="todo">{children}</mark> : children;
}

function Page({ title, children }) {
  useEffect(() => { document.title = `${title}｜sally_style`; }, [title]);
  return (
    <article className="section page text-page">
      <p className="page-back"><Link to="/">← トップへ</Link></p>
      <h1 className="page-title">{title}</h1>
      {children}
    </article>
  );
}

// 特定商取引法にもとづく表記
export function LegalPage() {
  const rows = [
    ['販売業者', <T>{LEGAL.seller}</T>],
    ['運営統括責任者', <T>{LEGAL.manager}</T>],
    ['所在地', '請求があった場合には、遅滞なく開示いたします。'],
    ['電話番号', '請求があった場合には、遅滞なく開示いたします。'],
    ['メールアドレス', <T>{LEGAL.email}</T>],
    ['販売価格', '各作品のページに記載しています（税込）。'],
    ['商品代金以外の必要料金', <>送料：<T>{LEGAL.shippingFee}</T></>],
    ['お支払い方法', 'クレジットカード（決済は Stripe を利用しています）'],
    ['お支払いの時期', 'ご注文の手続きが終わった時点で、お支払いが確定します。'],
    ['作品のお届け時期', <T>{LEGAL.leadTime}</T>],
    ['キャンセル', <T>{LEGAL.cancel}</T>],
    ['返品・交換', <>作品の性質上、お客様のご都合による返品・交換はお受けしておりません。お届けした作品が破損していた場合は、到着から<T>{LEGAL.damageDays}</T>日以内に、写真を添えてご連絡ください。作り直しまたは返金で対応いたします。</>],
  ];
  return (
    <Page title="特定商取引法にもとづく表記">
      <dl className="legal-list">
        {rows.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
    </Page>
  );
}

// ご購入について（買い方の流れ・配送・破損したとき）
export function GuidePage() {
  return (
    <Page title="ご購入について">
      <h2>ご購入の流れ</h2>
      <ol>
        <li>作品のページで「購入する」を押すと、お支払いのページ（Stripe）が開きます。</li>
        <li>お名前・お届け先・メールアドレスを入力し、クレジットカードでお支払いください。お支払いが終わると、確認のメールが届きます。</li>
        <li>sally_style から、ご注文のお礼と発送の予定をメールでお送りします。</li>
        <li>作品をおつくりして発送したら、伝票番号をメールでお知らせします。</li>
      </ol>
      <h2>見本の作品について</h2>
      <p>サイトに載せている作品は見本です。ご注文をいただいてから、見本と同じイメージでおつくりします。苔や石、流木は自然のものなので、形や色合いはひとつずつ少しずつ違います。</p>
      <h2>送料・お届けまでの日数</h2>
      <p>送料：<T>{LEGAL.shippingFee}</T></p>
      <p>お届けまで：<T>{LEGAL.leadTime}</T></p>
      <p>配送：<T>{LEGAL.carrier}</T></p>
      <h2>作品が崩れたり、割れたりして届いたとき</h2>
      <p>生きた苔とガラスの作品のため、ていねいに梱包してお送りしています。それでも配送中に崩れたり割れたりしていた場合は、到着から<T>{LEGAL.damageDays}</T>日以内に、箱と作品の写真を添えてご連絡ください。作り直しまたは返金で対応いたします。</p>
      <h2>キャンセル</h2>
      <p><T>{LEGAL.cancel}</T></p>
      <h2>ご質問</h2>
      <p>作品についてのご質問は、各作品のページの「この作品について質問する」か、<a href={CONTACT_URL} target="_blank" rel="noopener">お問い合わせフォーム</a>からどうぞ。お返事はメールでお送りします。</p>
      <p><Link to="/legal">特定商取引法にもとづく表記</Link> ・ <Link to="/privacy">個人情報の取り扱い</Link></p>
    </Page>
  );
}

// 個人情報の取り扱い
export function PrivacyPage() {
  return (
    <Page title="個人情報の取り扱い">
      <p>sally_style（以下「当店」）は、お客様からお預かりした個人情報を、次のとおり大切に取り扱います。</p>
      <h2>お預かりする情報</h2>
      <p>お名前、お届け先の住所、電話番号、メールアドレス、お問い合わせの内容です。</p>
      <h2>使う目的</h2>
      <ul>
        <li>ご注文いただいた作品の制作・発送</li>
        <li>ご注文やお問い合わせについてのご連絡</li>
      </ul>
      <h2>ほかの会社に渡す場合</h2>
      <p>作品をお届けするために配送会社へ、お支払いのために決済会社（Stripe）へお渡しするほかは、法令にもとづく場合を除き、お客様の同意なく第三者に渡すことはありません。クレジットカードの番号は Stripe が管理し、当店が受け取ったり保管したりすることはありません。</p>
      <h2>お問い合わせ</h2>
      <p>個人情報の取り扱いについてのお問い合わせは、<T>{LEGAL.email}</T> までご連絡ください。</p>
    </Page>
  );
}
