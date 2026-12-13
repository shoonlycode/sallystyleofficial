// サイトのフォームから届いたお問い合わせを受け付ける

import * as db from './db.js';
import { pushToAdmin } from './line.js';
import { sendMail } from './mail.js';

// フォームの選択肢（contact.html と同じにしておく）
export const GENRES = [
  'オーダー・制作のご相談',
  '作品についてのご質問',
  'お手入れ・育て方',
  'ご購入後のご相談（補修など）',
  '納期・発送について',
  'その他',
];
export const PURCHASE_PLACES = [
  '',
  'まだ購入していない',
  'Creema',
  'minne',
  'メルカリ',
  'ラクマ',
  'Yahoo!オークション',
  'Instagram（DMでのご注文）',
  'その他',
];

const MIN_ELAPSED_MS = 3000; // ページを開いてから3秒未満の送信は機械とみなす
const MAX_PER_IP_10MIN = 5; // 同じ人（IP）から10分間に受け付ける件数
const MAX_ALL_10MIN = 30; // サイト全体で10分間に受け付ける件数
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handleContact(request, env, ctx, headers) {
  const respond = (obj, status = 200) => json(obj, status, headers);

  const raw = await request.text();
  if (raw.length > 20000) return respond({ ok: false, error: '内容が長すぎます。' }, 413);
  let data;
  try {
    data = JSON.parse(raw || '{}');
  } catch {
    return respond({ ok: false, error: '送信内容を読み取れませんでした。' }, 400);
  }

  // 人には見えない欄に入力がある、または速すぎる → 機械とみなし、成功したふりをして何もしない
  if (data.website) return respond({ ok: true });
  if (typeof data.elapsedMs === 'number' && data.elapsedMs < MIN_ELAPSED_MS) return respond({ ok: true });

  const q = {
    name: clean(data.name, 50),
    email: clean(data.email, 254),
    purchasePlace: clean(data.purchase, 50),
    genre: clean(data.genre, 50),
    message: clean(data.message, 2000, true),
  };

  if (!q.name) return respond({ ok: false, field: 'name', error: 'お名前を入力してください。' });
  if (!EMAIL_RE.test(q.email)) return respond({ ok: false, field: 'email', error: 'メールアドレスの形式が正しくないようです。' });
  if (!GENRES.includes(q.genre)) return respond({ ok: false, field: 'genre', error: 'お問い合わせの種類を選んでください。' });
  if (!PURCHASE_PLACES.includes(q.purchasePlace)) return respond({ ok: false, error: '購入場所の選択が正しくないようです。' });
  if (!q.message) return respond({ ok: false, field: 'message', error: 'お問い合わせ内容を入力してください。' });

  // 送りすぎの防止
  q.ipHash = await hashIp(request.headers.get('CF-Connecting-IP') || 'unknown');
  if ((await db.countRecentByIp(env.DB, q.ipHash)) >= MAX_PER_IP_10MIN ||
      (await db.countRecentAll(env.DB)) >= MAX_ALL_10MIN) {
    return respond({ ok: false, error: 'ただいま混み合っています。時間をおいてもう一度お試しください。' }, 429);
  }

  // 二重送信なら、前の受付番号を返すだけ
  const dup = await db.findRecentDuplicate(env.DB, q.email, q.message);
  if (dup) return respond({ ok: true, no: dup });

  const id = await db.insertInquiry(env.DB, q);

  // LINE への通知は、お客様への返事（送信完了）のあとで続けて行う
  ctx.waitUntil(notifyAdmin(env, id, q));

  return respond({ ok: true, no: id });
}

async function notifyAdmin(env, id, q) {
  const text = [
    `📩 お問い合わせ No.${id}`,
    `お名前：${q.name} 様`,
    `メール：${q.email}`,
    `購入場所：${q.purchasePlace || '（未選択）'}`,
    `種類：${q.genre}`,
    '―――――',
    q.message,
    '―――――',
    `💬 このメッセージを長押しして「リプライ」で返信すると、${q.name} 様にメールでお返事できます（送る前に確認が出ます）。`,
    '「〇〇様」の宛名と署名は自動で付きます。',
  ].join('\n');

  try {
    const lineId = await pushToAdmin(env, text);
    if (lineId) await db.saveLineMessageId(env.DB, id, lineId);
  } catch (err) {
    // LINE に届かなくても、データベースには残っている。念のため Gmail で自分あてに知らせる
    console.error('LINE通知に失敗', err);
    await db.saveNotifyError(env.DB, id, err).catch(() => {});
    if (env.GMAIL_ADDRESS) {
      await sendMail(env, {
        to: env.GMAIL_ADDRESS,
        subject: `【${env.SHOP_NAME}】LINE への通知に失敗しました（No.${id}）`,
        text: `お問い合わせはデータベースに保存されています。\n\n${text}\n\nエラー：${err}`,
      }).catch((e) => console.error('お知らせメールも失敗', e));
    }
  }
}

// IP アドレスは保存せず、SHA-256 で元に戻せない文字列にしてから使う
async function hashIp(ip) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sally_style:${ip}`));
  return [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// 制御文字を消して、長さをそろえる
function clean(v, max, multiline = false) {
  let s = String(v ?? '');
  s = multiline
    ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '')
    : s.replace(/[\u0000-\u001F\u007F]/g, ' ');
  s = s.trim();
  return s.length > max ? s.slice(0, max) : s;
}

export function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}
