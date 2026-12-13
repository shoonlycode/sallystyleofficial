# sally_style

苔テラリウム作品を紹介するサイト「sally_style」のリポジトリです。Cloudflare（Workers）で公開しています。GitHub の main ブランチに push すると、自動でサイトに反映されます。

公開URL：https://sallystyleofficial.uralab.workers.dev/ (旧URL sallystyle.pages.dev は pages-redirect/ で新URLへ転送)

## ファイル構成

- `index.html`：トップページ（作品紹介）
- `moss.css`：サイトのデザイン
- `header-shrink.js`：スクロールに合わせてヘッダーを小さくするスクリプト
- `contact.html`、`contact.css`、`contact.js`：お問い合わせフォームのページ
- `contact-worker/`：お問い合わせを受け取り、データベース（D1）に保存して LINE に通知し、LINE からの返信をメールで送る Cloudflare Worker（サイトとは別に `npm run deploy` で公開）
- `docs/お問い合わせフォーム_セットアップ手順.md`：お問い合わせフォームの設定手順
- `top.png`、`moss2.webp` 〜 `moss5.webp`：サイトで使う画像

## 今後の予定

サイトのまわりで使う小さなツール（sally-style-question-form など）も、段階的に作っていく予定です。
