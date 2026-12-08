-- =====================================================================
-- sally_style お問い合わせ データベースの設計図（D1 = SQLite）
--
-- テーブルは2つです。
--   inquiries … お客様からのお問い合わせ（1件 = 1行）
--   replies   … お母さんがLINEで書いたお返事（1回の返信 = 1行）
--
-- 1つのお問い合わせに、お返事が何回も付くことがあります（やり取りが続く場合）。
-- そこで、お返事は別のテーブルに分けて、「どのお問い合わせへの返事か」を
-- replies.inquiry_id に入れています。このつなぎ方を「外部キー」と呼びます。
--
-- このファイルは `npm run db:init` で一度だけ流します。
-- （IF NOT EXISTS を付けているので、2回流しても壊れません）
-- =====================================================================

-- ---------------------------------------------------------------------
-- お問い合わせ
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inquiries (
  -- 受付番号。行を足すたびに 1, 2, 3 … と自動で増える
  id               INTEGER PRIMARY KEY AUTOINCREMENT,

  -- 受け付けた日時（UTC。日本時間は +9時間）
  created_at       TEXT    NOT NULL DEFAULT (datetime('now')),

  -- フォームに入力された内容
  name             TEXT    NOT NULL,
  email            TEXT    NOT NULL,
  purchase_place   TEXT,             -- 任意なので空（NULL）もある
  genre            TEXT    NOT NULL,
  message          TEXT    NOT NULL,

  -- 状態：new = まだ返信していない / replied = 1回以上返信した
  status           TEXT    NOT NULL DEFAULT 'new'
                   CHECK (status IN ('new', 'replied')),

  -- LINE に送った通知メッセージのID。
  -- お母さんがその通知に「リプライ」すると、LINE がこのIDを教えてくれるので、
  -- どのお問い合わせへの返事かが分かる
  line_message_id  TEXT,

  -- LINE への通知が失敗したときの理由（成功したら空）
  notify_error     TEXT,

  -- 送りすぎ防止用。IPアドレスそのものは保存せず、元に戻せない形（ハッシュ）にしたもの
  ip_hash          TEXT
);

-- 「索引（インデックス）」：本の索引と同じで、探す列に付けておくと検索が速くなる
CREATE INDEX IF NOT EXISTS idx_inquiries_line_message_id ON inquiries (line_message_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_ip_created      ON inquiries (ip_hash, created_at);

-- ---------------------------------------------------------------------
-- お返事
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS replies (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,

  -- どのお問い合わせへの返事か（inquiries.id を指す = 外部キー）
  inquiry_id    INTEGER NOT NULL REFERENCES inquiries (id),

  -- お母さんがLINEに書いた本文
  body          TEXT    NOT NULL,

  -- 状態の流れ：
  --   draft（確認待ち）→ sending（送信中）→ sent（送信済み）
  --                    → cancelled（やめた）
  --                      sending → failed（送信に失敗）
  status        TEXT    NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft', 'sending', 'sent', 'cancelled', 'failed')),

  -- 「送信する」ボタンが本物で最新かを確かめる合言葉（古いボタンや二度押しを防ぐ）
  confirm_token TEXT,

  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  sent_at       TEXT,
  error         TEXT
);

CREATE INDEX IF NOT EXISTS idx_replies_inquiry ON replies (inquiry_id);
