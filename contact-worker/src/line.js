// LINE Messaging API とのやり取り

const LINE_API = 'https://api.line.me/v2/bot/message';

/** お母さんにメッセージを送る（プッシュ）。送ったメッセージのIDを返す */
export async function pushToAdmin(env, text) {
  if (!env.LINE_ADMIN_USER_ID) throw new Error('LINE_ADMIN_USER_ID が設定されていません');
  const data = await callLine(env, 'push', {
    to: env.LINE_ADMIN_USER_ID,
    messages: [textMessage(text)],
  });
  // 送ったメッセージのIDは sentMessages[0].id に入って返ってくる
  return data.sentMessages && data.sentMessages[0] ? data.sentMessages[0].id : null;
}

/** 受け取ったメッセージに返事をする（リプライ。無料の通数に数えられない） */
export async function reply(env, replyToken, messages) {
  return callLine(env, 'reply', { replyToken, messages });
}

async function callLine(env, kind, payload) {
  if (!env.LINE_CHANNEL_ACCESS_TOKEN) throw new Error('LINE_CHANNEL_ACCESS_TOKEN が設定されていません');
  const base = env.LINE_API_BASE || LINE_API; // テストのときだけ差しかえる
  const res = await fetch(`${base}/${kind}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.LINE_CHANNEL_ACCESS_TOKEN}`,
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`LINE API ${kind} ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

export function textMessage(text) {
  return { type: 'text', text: truncate(text, 4900) };
}

export function quickPostback(label, data) {
  return { type: 'action', action: { type: 'postback', label, data, displayText: label } };
}

/**
 * LINE から届いた通知が本物かを確かめる。
 * LINE は「チャネルシークレット」を鍵にして本文の署名（HMAC-SHA256）を作り、
 * x-line-signature ヘッダーに入れて送ってくる。同じ計算をして一致すれば本物。
 */
export async function verifySignature(channelSecret, body, signature) {
  if (!channelSecret || !signature) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(channelSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return timingSafeEqual(expected, signature);
}

// 文字列を比べる時間から答えを推測されないように、最後まで比べる
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function truncate(s, max) {
  s = String(s);
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
