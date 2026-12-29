// サイトに出す文字・リンクの一覧。文やURLを変えたいときは、ここを直す。

export const SHOPS = [
  { name: 'Creema', short: 'Creema', note: 'ハンドメイドマーケット', url: 'https://www.creema.jp/c/2020_surrey/item/display' },
  { name: 'minne', short: 'minne', note: 'ハンドメイドマーケット', url: 'https://minne.com/@cokemomo-sar' },
  { name: 'メルカリ', short: 'メルカリ', note: 'フリマアプリ', url: 'https://jp.mercari.com/user/profile/731635598' },
  { name: 'ラクマ', short: 'ラクマ', note: 'フリマアプリ', url: 'https://fril.jp/shop/sally_style' },
];

export const SNS = [
  { name: 'Instagram', url: 'https://www.instagram.com/sally._style/' },
  { name: 'note', url: 'https://note.com/sally720' },
];

export const CONTACT_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLScXiDmvAN_jeruMJ8ADhWWJoQZUQ1d1gdcaJCghAEYYQc-jew/viewform?usp=dialog';

// 作品紹介の写真（public/images/works/ にあるもの）。
// 文字が入った写真（01・04・05）は、見た目をすっきりさせるため出さない
export const WORKS = [2, 3, 6, 7, 8, 9, 10, 11, 12].map(n => `/images/works/work-${String(n).padStart(2, '0')}.webp`);

// トップの背景写真（public/images/hero/ にある8枚。-sp はスマホ用）
export const HERO_COUNT = 8;

// note の記事（公開日の新しい順）。新しい記事は先頭に1行足す
export const NOTES = [
  ['n8e495023a563', 'エビやメダカにあう！アクアテラリウム2'],
  ['n070b523aa766', 'メダカとエビにあう！苔のアクアテラリウム'],
  ['n6233327a0e05', 'メダカを飼い始めました'],
  ['na2e79b13e6c1', '渓谷を歩いてコケを楽しむ'],
  ['n2c1b3fa14897', '映画アバターの世界観のある苔テラリウム'],
  ['ndb6978caa88f', 'レオパのケージ'],
  ['na8be0a0bada5', '化石と天然ごけのテラリウム'],
  ['nb6aa3d8f9574', '自然の中の'],
  ['n9703bec3ab6a', '砂漠風テラリウム'],
  ['n9f509e2606c6', '苔のアクアテラリウム'],
  ['n5a458fd61b34', '初めまして'],
];

export const MENU = [
  ['#about', 'About'],
  ['#works', 'Works'],
  ['#for-sale', 'For Sale'],
  ['#shop', 'Shop'],
  ['#journal', 'Journal'],
];

// ---------- ホームページで買えるようにするための設定（2026年12月20日） ----------

// 作品ページの「この作品について質問する」ボタン。
// Google フォームに「ご質問の作品」という記述式の質問を足して、その入力欄の番号（entry.〇〇）を
// ITEM_FIELD に書くと、作品名が最初から入った状態でフォームが開く。空のままなら、普通にフォームが開く
export const QUESTION_FORM = {
  url: 'https://docs.google.com/forms/d/e/1FAIpQLScXiDmvAN_jeruMJ8ADhWWJoQZUQ1d1gdcaJCghAEYYQc-jew/viewform',
  itemField: '', // 例：'entry.123456789'
};

// 作品ページに出す「見本です」の説明
export const MADE_TO_ORDER_NOTE =
  'こちらは見本の作品です。ご注文をいただいてから、見本と同じイメージでおつくりします。苔や石、流木の形は自然のものなので、ひとつずつ少しずつ違います。';

// 特定商取引法にもとづく表記・ご購入について・個人情報の取り扱い で使う内容。
// 【要確認】がついているところは、お母さんに決めてもらってから書き換える（公開前に必ず全部うめる）
export const LEGAL = {
  seller: '【要確認：販売者のお名前（屋号 sally_style と本名）】',
  manager: '【要確認：運営の責任者のお名前】',
  email: '【要確認：お問い合わせ用のメールアドレス】',
  shippingFee: '【要確認：送料（例：全国一律〇〇円、北海道・沖縄は〇〇円）】',
  leadTime: '【要確認：ご注文から発送までの日数（例：制作に〇日ほど、〇日以内に発送）】',
  carrier: '【要確認：配送業者（例：ヤマト運輸の宅急便）】',
  damageDays: '【要確認：〇】',
  cancel: '【要確認：キャンセルの決まり（例：制作を始める前なら全額返金、始めた後はお受けできない）】',
};
