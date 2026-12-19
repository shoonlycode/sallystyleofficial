// サイトに出す文字・リンクの一覧。文やURLを変えたいときは、ここを直す。

export const SHOPS = [
  { name: 'Creema', short: 'Creema', note: 'ハンドメイドマーケット', url: 'https://www.creema.jp/c/2020_surrey/item/display' },
  { name: 'minne', short: 'minne', note: 'ハンドメイドマーケット', url: 'https://minne.com/@cokemomo-sar' },
  { name: 'メルカリ', short: 'メルカリ', note: 'フリマアプリ', url: 'https://jp.mercari.com/user/profile/731635598' },
  { name: 'Yahoo!オークション', short: 'ヤフオク', note: 'オークション', url: 'https://auctions.yahoo.co.jp/seller/sary15214' },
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

// note の記事（古い順）。新しい記事は最後に1行足す
export const NOTES = [
  ['n5a458fd61b34', '初めまして'],
  ['n9f509e2606c6', '苔のアクアテラリウム'],
  ['n9703bec3ab6a', '砂漠風テラリウム'],
  ['nb6aa3d8f9574', '自然の中の'],
  ['na8be0a0bada5', '化石と天然ごけのテラリウム'],
  ['ndb6978caa88f', 'レオパのケージ'],
  ['n2c1b3fa14897', '映画アバターの世界観のある苔テラリウム'],
  ['na2e79b13e6c1', '渓谷を歩いてコケを楽しむ'],
];

export const MENU = [
  ['#about', 'About'],
  ['#works', 'Works'],
  ['#for-sale', 'For Sale'],
  ['#shop', 'Shop'],
  ['#journal', 'Journal'],
];
