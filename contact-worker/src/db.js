// データベース（D1）を読み書きする関数をここに集めています。
// SQL を1か所にまとめておくと、「どんな SQL を使っているか」が一目で分かります。
//
// D1 の使い方の基本：
//   env.DB.prepare('SQL文').bind(値1, 値2, …)  … SQL の「?」に順番に値を入れる
//     .first()  … 1行だけ取り出す（なければ null）
//     .all()    … 全部の行を取り出す（結果は .results に入る）
//     .run()    … 書きこむだけ（何行変わったかは .meta.changes に入る）
//
// 値を SQL に直接つなげず「?」と bind を使うのは、「SQLインジェクション」という
// 攻撃（入力に SQL を混ぜてデータを盗む・壊す）を防ぐためです。

// ---------- お問い合わせ（inquiries） ----------

/** 新しいお問い合わせを保存して、付いた受付番号（id）を返す */
export async function insertInquiry(db, q) {
  const row = await db
    .prepare(
      `INSERT INTO inquiries (name, email, purchase_place, genre, message, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?)
       RETURNING id`,
    )
    .bind(q.name, q.email, q.purchasePlace || null, q.genre, q.message, q.ipHash)
    .first();
  return row.id;
}

/** 同じIP（のハッシュ）から、ここ10分で何件来たか */
export async function countRecentByIp(db, ipHash) {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM inquiries
       WHERE ip_hash = ? AND created_at > datetime('now', '-10 minutes')`,
    )
    .bind(ipHash)
    .first();
  return row.n;
}

/** サイト全体で、ここ10分で何件来たか */
export async function countRecentAll(db) {
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM inquiries WHERE created_at > datetime('now', '-10 minutes')`)
    .first();
  return row.n;
}

/** 同じ人が同じ内容を10分以内に送っていたら、その受付番号を返す（二重送信の防止） */
export async function findRecentDuplicate(db, email, message) {
  const row = await db
    .prepare(
      `SELECT id FROM inquiries
       WHERE email = ? AND message = ? AND created_at > datetime('now', '-10 minutes')
       ORDER BY id DESC LIMIT 1`,
    )
    .bind(email, message)
    .first();
  return row ? row.id : null;
}

/** LINE に送った通知のIDを記録する */
export async function saveLineMessageId(db, id, lineMessageId) {
  await db.prepare(`UPDATE inquiries SET line_message_id = ?, notify_error = NULL WHERE id = ?`)
    .bind(lineMessageId, id).run();
}

/** LINE への通知が失敗した理由を記録する */
export async function saveNotifyError(db, id, error) {
  await db.prepare(`UPDATE inquiries SET notify_error = ? WHERE id = ?`)
    .bind(String(error).slice(0, 1000), id).run();
}

/** 受付番号でお問い合わせを1件探す */
export async function findInquiryById(db, id) {
  return db.prepare(`SELECT * FROM inquiries WHERE id = ?`).bind(id).first();
}

/** LINE の通知IDからお問い合わせを探す（お母さんが「リプライ」したとき用） */
export async function findInquiryByLineMessageId(db, lineMessageId) {
  return db.prepare(`SELECT * FROM inquiries WHERE line_message_id = ?`).bind(lineMessageId).first();
}

/** まだ返信していないお問い合わせ（新しい順に10件） */
export async function listUnreplied(db) {
  const { results } = await db
    .prepare(
      `SELECT id, name, genre, message FROM inquiries
       WHERE status = 'new'
       ORDER BY id DESC LIMIT 10`,
    )
    .all();
  return results;
}

// ---------- お返事（replies） ----------

/**
 * お返事の下書きを作る。
 * 同じお問い合わせに古い下書きが残っていたら、先に「やめた」にしておく。
 * batch を使うと、2つの SQL がまとめて実行されます（途中で失敗したら両方なかったことになる）。
 */
export async function createReplyDraft(db, inquiryId, body, token) {
  const [, inserted] = await db.batch([
    db.prepare(`UPDATE replies SET status = 'cancelled' WHERE inquiry_id = ? AND status = 'draft'`)
      .bind(inquiryId),
    db.prepare(`INSERT INTO replies (inquiry_id, body, confirm_token) VALUES (?, ?, ?) RETURNING id`)
      .bind(inquiryId, body, token),
  ]);
  return inserted.results[0].id;
}

/**
 * 「送信する」が押されたとき、下書きを「送信中」にする。
 * WHERE で「まだ下書きのまま」かつ「合言葉が合っている」ものだけを変えるので、
 * 二度押ししても、2回目は changes が 0 になり、メールは1通しか送られません。
 * 成功したら、お返事とお問い合わせを JOIN（2つの表をつなげる）して返す。
 */
export async function claimReplyForSending(db, replyId, token) {
  const res = await db
    .prepare(`UPDATE replies SET status = 'sending' WHERE id = ? AND status = 'draft' AND confirm_token = ?`)
    .bind(replyId, token)
    .run();
  if (res.meta.changes !== 1) return null;
  return db
    .prepare(
      `SELECT r.id AS reply_id, r.body, i.id AS inquiry_id, i.name, i.email, i.message
       FROM replies AS r
       JOIN inquiries AS i ON i.id = r.inquiry_id
       WHERE r.id = ?`,
    )
    .bind(replyId)
    .first();
}

/** 送信できたら記録する（お返事を sent、お問い合わせを replied に） */
export async function markReplySent(db, replyId, inquiryId) {
  await db.batch([
    db.prepare(`UPDATE replies SET status = 'sent', sent_at = datetime('now'), confirm_token = NULL WHERE id = ?`)
      .bind(replyId),
    db.prepare(`UPDATE inquiries SET status = 'replied' WHERE id = ?`).bind(inquiryId),
  ]);
}

/** 送信に失敗したら記録する */
export async function markReplyFailed(db, replyId, error) {
  await db.prepare(`UPDATE replies SET status = 'failed', error = ?, confirm_token = NULL WHERE id = ?`)
    .bind(String(error).slice(0, 1000), replyId).run();
}

/** 「やめる」が押されたとき。下書きのままで合言葉が合うものだけ取り消す */
export async function cancelReply(db, replyId, token) {
  const res = await db
    .prepare(`UPDATE replies SET status = 'cancelled', confirm_token = NULL WHERE id = ? AND status = 'draft' AND confirm_token = ?`)
    .bind(replyId, token)
    .run();
  return res.meta.changes === 1;
}
