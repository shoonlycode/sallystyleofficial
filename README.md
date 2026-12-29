# sally_style

苔テラリウム作品を紹介するサイト「sally_style」のリポジトリです。Cloudflare（Workers）で公開しています。GitHub の main ブランチに push すると、自動でサイトに反映されます。

公開URL：https://sallystyleofficial.uralab.workers.dev/ (旧URL sallystyle.pages.dev は pages-redirect/ で新URLへ転送)

## 3つの環境

| 環境 | ブランチ | URL | 見られる人 |
|---|---|---|---|
| 本番 | `main` | https://sallystyleofficial.uralab.workers.dev/ | だれでも |
| ステージング（本番とほぼ同じ。公開前の最終チェック） | `staging` | https://sallystyleofficial-staging.uralab.workers.dev/ | 本人と母だけ |
| ST（作りかけのデザインをリモートで見る） | `st` | https://sallystyleofficial-st.uralab.workers.dev/ | 本人と母だけ |

それぞれのブランチに push すると、Cloudflare が自動で公開する。進め方は「st で作る → staging で確認 → main（本番）へ」。
ステージングと ST には Cloudflare Access（門番）がついていて、決めたメールアドレスの人だけが見られる。

## ファイル構成

- `index.html`：トップページ（作品紹介）
- `moss.css`：サイトのデザイン
- `header-shrink.js`：スクロールに合わせてヘッダーを小さくするスクリプト
- `hero-slideshow.js`：トップの背景写真をゆっくり入れ替えるスクリプト
- `reveal.js`：スクロールして画面に入った見出しや写真を、ふわっと表示するスクリプト
- `images/hero/`：トップの背景写真（`-sp` がつくものはスマホ用。位置情報などは消してある）
- `note-slider.js`：note の記事を左右のボタンで横にスライドするスクリプト
- `for-sale.js`：「販売中の作品」欄を表示するスクリプト
- `worker/index.js`：Notion のデータベース「販売中の作品」を読んでページに渡す、サーバー側の処理
- `worker/notion-mock.mjs`：パソコンで確認するときだけ使う見本データ（公開されない）
- `scripts/prerender.mjs`：公開用に組み立てるとき、トップページの文章を先にHTMLへ書き込む処理（検索エンジンが読みやすいように）
- `wrangler.jsonc`：Cloudflare Workers の設定
- `app/src/router.jsx`：作品ページ（`/item/〇〇`）やご購入についてのページの切り替え
- `app/src/pages/ItemPage.jsx`：作品ひとつのページ。Notion の「購入リンク」（Stripe）が入っていると「購入する」ボタンが出る
- `app/src/pages/TextPages.jsx`：特定商取引法にもとづく表記（`/legal`）・ご購入について（`/guide`）・個人情報の取り扱い（`/privacy`）。中身の名前や送料は `app/src/data.js` の `LEGAL` で直す
- `top.png`、`moss2.webp` 〜 `moss5.webp`：以前のトップなどで使った画像

## 今後の予定

サイトのまわりで使う小さなツール（sally-style-question-form など）も、段階的に作っていく予定です。

## 秘密の値

Notion の合鍵は `NOTION_TOKEN` という名前で Cloudflare のシークレットに入れる。コードや GitHub には書かない。
パソコンで動かすときは `.dev.vars`（GitHub には載らない）に書く。
