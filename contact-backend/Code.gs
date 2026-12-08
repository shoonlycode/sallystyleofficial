/**
 * sally_style お問い合わせの受付係（Google Apps Script）
 *
 * できること
 *   1. サイトのお問い合わせフォームから届いた内容を、このスプレッドシートに記録する
 *   2. その内容を LINE 公式アカウントから、お母さんの LINE に通知する
 *   3. お母さんが通知に「リプライ（引用返信）」すると確認ボタンが出て、
 *      「送信する」を押すと、お客様のメールアドレスにお返事が届く
 *
 * 秘密の値（トークンなど）はコードに書かず、「プロジェクトの設定 → スクリプト プロパティ」に入れます。
 *   LINE_CHANNEL_ACCESS_TOKEN … LINE のチャネルアクセストークン（長期）
 *   LINE_ADMIN_USER_ID       … お母さんの LINE ユーザーID（U から始まる文字列）
 *   WEBHOOK_KEY              … setup() を実行すると自動で作られる合言葉
 * 詳しい手順は docs/お問い合わせフォーム_セットアップ手順.md を見てください。
 */

// ===== お店の設定（必要なら書きかえてOK） =====
const SHOP_NAME = 'sally_style';
const SITE_URL = 'https://sallystyleofficial.sally-style-question-form.workers.dev/';

// フォームの選択肢（contact.html と同じにしておく）
const GENRES = [
  'オーダー・制作のご相談',
  '作品についてのご質問',
  'お手入れ・育て方',
  'ご購入後のご相談（補修など）',
  '納期・発送について',
  'その他',
];
const PURCHASES = [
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

// ===== スプレッドシートの列 =====
const SHEET_NAME = 'お問い合わせ';
const HEADERS = [
  '番号', '受付日時', 'お名前', 'メールアドレス', '購入場所', '種類', '内容',
  '状態', 'LINE通知ID', '返信の下書き', '確認コード', '最後の返信日時', '返信の記録',
];
const COL = {}; // 列名 → 列番号（1始まり）
HEADERS.forEach(function (h, i) { COL[h] = i + 1; });

const STATUS_NEW = '未返信';
const STATUS_CONFIRM = '確認待ち';
const STATUS_REPLIED = '返信済み';

// 迷惑メール対策
const MIN_ELAPSED_MS = 3000;        // ページを開いてから3秒未満の送信は機械とみなす
const MAX_PER_10MIN = 20;           // 10分間に受け付ける最大件数（サイト全体）

// =====================================================================
// 入口
// =====================================================================

function doPost(e) {
  try {
    const params = (e && e.parameter) || {};
    const body = (e && e.postData && e.postData.contents) || '';

    // LINE からの通知（URL に合言葉が付いているものだけ）
    if (params.key !== undefined) {
      const key = getProp_('WEBHOOK_KEY');
      if (!key || params.key !== key) return json_({ ok: false });
      handleLineWebhook_(JSON.parse(body || '{}'));
      return json_({ ok: true });
    }

    // サイトのフォームから
    return json_(handleContact_(JSON.parse(body || '{}')));
  } catch (err) {
    console.error(err && err.stack || err);
    return json_({ ok: false, error: '送信できませんでした。時間をおいてもう一度お試しください。' });
  }
}

function doGet() {
  return ContentService.createTextOutput('sally_style contact: OK');
}

// =====================================================================
// 1. フォームの受付
// =====================================================================

function handleContact_(data) {
  // 人には見えない欄に入力がある、または速すぎる → 機械とみなし、成功したふりをして何もしない
  if (data.website) return { ok: true };
  if (typeof data.elapsedMs === 'number' && data.elapsedMs < MIN_ELAPSED_MS) return { ok: true };

  const name = clean_(data.name, 50);
  const email = clean_(data.email, 254);
  const purchase = clean_(data.purchase, 50);
  const genre = clean_(data.genre, 50);
  const message = clean_(data.message, 2000, true);

  if (!name) return { ok: false, field: 'name', error: 'お名前を入力してください。' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, field: 'email', error: 'メールアドレスの形式が正しくないようです。' };
  }
  if (GENRES.indexOf(genre) < 0) return { ok: false, field: 'genre', error: 'お問い合わせの種類を選んでください。' };
  if (PURCHASES.indexOf(purchase) < 0) return { ok: false, error: '購入場所の選択が正しくないようです。' };
  if (!message) return { ok: false, field: 'message', error: 'お問い合わせ内容を入力してください。' };

  // 送りすぎの防止
  const cache = CacheService.getScriptCache();
  const recent = Number(cache.get('recent_count') || 0);
  if (recent >= MAX_PER_10MIN) {
    return { ok: false, error: 'ただいま混み合っています。時間をおいてもう一度お試しください。' };
  }
  cache.put('recent_count', String(recent + 1), 600);

  // 同じ人が同じ内容を二重に送った場合は1件にまとめる
  const dupKey = 'dup_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email + '\n' + message));
  const dupNo = cache.get(dupKey);
  if (dupNo) return { ok: true, no: Number(dupNo) };

  // 記録（番号がぶつからないように鍵をかける）
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let no, row;
  try {
    const sheet = getSheet_();
    const last = sheet.getLastRow();
    row = last + 1;
    no = 1;
    if (last >= 2) {
      sheet.getRange(2, COL['番号'], last - 1, 1).getValues().forEach(function (r) {
        no = Math.max(no, Number(r[0]) + 1 || 1);
      });
    }
    const values = new Array(HEADERS.length).fill('');
    values[COL['番号'] - 1] = no;
    values[COL['受付日時'] - 1] = new Date();
    values[COL['お名前'] - 1] = safeCell_(name);
    values[COL['メールアドレス'] - 1] = safeCell_(email);
    values[COL['購入場所'] - 1] = safeCell_(purchase);
    values[COL['種類'] - 1] = safeCell_(genre);
    values[COL['内容'] - 1] = safeCell_(message);
    values[COL['状態'] - 1] = STATUS_NEW;
    sheet.getRange(row, 1, 1, values.length).setValues([values]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  cache.put(dupKey, String(no), 600);

  // LINE に通知
  const text = [
    '📩 お問い合わせ No.' + no,
    'お名前：' + name + ' 様',
    'メール：' + email,
    '購入場所：' + (purchase || '（未選択）'),
    '種類：' + genre,
    '―――――',
    message,
    '―――――',
    '💬 このメッセージを長押しして「リプライ」で返信すると、' + name + ' 様にメールでお返事できます（送る前に確認が出ます）。',
    '「〇〇様」の宛名と署名は自動で付きます。',
  ].join('\n');

  try {
    const sent = linePush_(text);
    const lineId = sent && sent.sentMessages && sent.sentMessages[0] && sent.sentMessages[0].id;
    if (lineId) getSheet_().getRange(row, COL['LINE通知ID']).setValue("'" + lineId);
  } catch (err) {
    // LINE に届かなくても、記録は残っている。念のためスクリプトの持ち主にメールで知らせる
    console.error(err && err.stack || err);
    notifyOwner_('LINE への通知に失敗しました（No.' + no + '）',
      'お問い合わせはスプレッドシートに記録されています。\n\n' + text + '\n\nエラー：' + err);
  }

  return { ok: true, no: no };
}

// =====================================================================
// 2〜3. LINE からの通知（お母さんの返信）
// =====================================================================

function handleLineWebhook_(body) {
  const events = body.events || [];
  const adminId = getProp_('LINE_ADMIN_USER_ID');

  events.forEach(function (ev) {
    const userId = ev.source && ev.source.userId;

    // 設定前：お母さんのユーザーIDを調べるための手助け
    if (!adminId) {
      if (ev.type === 'message' && ev.replyToken && userId) {
        console.log('LINE ユーザーID: ' + userId);
        lineReply_(ev.replyToken, [textMsg_(
          'あなたの LINE ユーザーIDは次のとおりです。\n' + userId +
          '\n\nスクリプト プロパティの LINE_ADMIN_USER_ID に入れてください。')]);
      }
      return;
    }

    // お母さん以外からのメッセージには反応しない
    if (userId !== adminId) return;

    try {
      if (ev.type === 'message' && ev.message && ev.message.type === 'text') {
        handleAdminText_(ev);
      } else if (ev.type === 'postback') {
        handleAdminPostback_(ev);
      }
    } catch (err) {
      console.error(err && err.stack || err);
      if (ev.replyToken) {
        lineReply_(ev.replyToken, [textMsg_('⚠️ うまく処理できませんでした。少し待ってからもう一度お試しください。\n（' + err + '）')]);
      }
    }
  });
}

function handleAdminText_(ev) {
  const text = ev.message.text || '';
  const trimmed = text.trim();

  // 「未返信」「一覧」で、まだお返事していないお問い合わせを表示
  if (trimmed === '未返信' || trimmed === '一覧') {
    lineReply_(ev.replyToken, [textMsg_(listUnreplied_())]);
    return;
  }

  // どのお問い合わせへの返信か：① 引用（リプライ） ② 先頭の「#12」「12番」
  let found = null;
  let replyText = text;
  if (ev.message.quotedMessageId) {
    found = findByLineId_(ev.message.quotedMessageId);
  }
  if (!found) {
    // 「#12 本文」「＃12：本文」「12番 本文」の形
    const m = text.match(/^\s*(?:[#＃]\s*([0-9０-９]+)|([0-9０-９]+)\s*番)\s*[:：]?\s*([\s\S]+)$/);
    if (m) {
      found = findByNo_(Number(toHalfWidth_(m[1] || m[2])));
      if (found) replyText = m[3];
    }
  }

  if (!found) {
    lineReply_(ev.replyToken, [textMsg_(
      'どのお問い合わせへのお返事か分かりませんでした。\n\n' +
      'お問い合わせの通知を長押しして「リプライ」から返信してください。\n' +
      'または、先頭に番号を付けて送ってください（例：「#12 ありがとうございます…」）。\n\n' +
      '「未返信」と送ると、まだお返事していないものの一覧が出ます。')]);
    return;
  }

  replyText = replyText.trim();
  if (!replyText) {
    lineReply_(ev.replyToken, [textMsg_('お返事の本文が空でした。')]);
    return;
  }

  // 下書きとして保存し、確認ボタンを出す
  const sheet = getSheet_();
  const token = Utilities.getUuid().slice(0, 8);
  sheet.getRange(found.row, COL['返信の下書き']).setValue(safeCell_(replyText));
  sheet.getRange(found.row, COL['確認コード']).setValue("'" + token);
  sheet.getRange(found.row, COL['状態']).setValue(STATUS_CONFIRM);

  const preview =
    'No.' + found.no + ' ' + found.name + ' 様（' + found.email + '）に、次のメールを送ります。よろしいですか？\n' +
    '―――――\n' + buildEmailBody_(found, replyText) + '\n―――――';

  lineReply_(ev.replyToken, [{
    type: 'text',
    text: truncate_(preview, 4900),
    quickReply: {
      items: [
        quickPostback_('送信する', 'action=send&no=' + found.no + '&t=' + token, '送信する'),
        quickPostback_('やめる', 'action=cancel&no=' + found.no + '&t=' + token, 'やめる'),
      ],
    },
  }]);
}

function handleAdminPostback_(ev) {
  const p = parseQuery_(ev.postback.data || '');
  const found = findByNo_(Number(p.no));
  if (!found) {
    lineReply_(ev.replyToken, [textMsg_('お問い合わせが見つかりませんでした。')]);
    return;
  }
  const sheet = getSheet_();
  const currentToken = String(sheet.getRange(found.row, COL['確認コード']).getValue());

  if (found.status !== STATUS_CONFIRM || !p.t || p.t !== currentToken) {
    lineReply_(ev.replyToken, [textMsg_('このボタンは古いため使えません。もう一度リプライで返信してください。')]);
    return;
  }

  // 二度押しで2通送らないように、すぐ確認コードを消す
  sheet.getRange(found.row, COL['確認コード']).setValue('');

  if (p.action === 'cancel') {
    sheet.getRange(found.row, COL['返信の下書き']).setValue('');
    sheet.getRange(found.row, COL['状態']).setValue(found.lastReplied ? STATUS_REPLIED : STATUS_NEW);
    SpreadsheetApp.flush();
    lineReply_(ev.replyToken, [textMsg_('No.' + found.no + ' の送信をやめました。')]);
    return;
  }

  if (p.action === 'send') {
    const draft = String(sheet.getRange(found.row, COL['返信の下書き']).getValue()).replace(/^'/, '');
    const subject = '【' + SHOP_NAME + '】お問い合わせへのお返事（No.' + found.no + '）';
    GmailApp.sendEmail(found.email, subject, buildEmailBody_(found, draft), { name: SHOP_NAME });

    const now = new Date();
    const log = String(sheet.getRange(found.row, COL['返信の記録']).getValue());
    const stamp = Utilities.formatDate(now, 'Asia/Tokyo', 'yyyy/MM/dd HH:mm');
    sheet.getRange(found.row, COL['返信の記録']).setValue(safeCell_((log ? log + '\n\n' : '') + '[' + stamp + ']\n' + draft));
    sheet.getRange(found.row, COL['返信の下書き']).setValue('');
    sheet.getRange(found.row, COL['最後の返信日時']).setValue(now);
    sheet.getRange(found.row, COL['状態']).setValue(STATUS_REPLIED);
    SpreadsheetApp.flush();

    lineReply_(ev.replyToken, [textMsg_('✅ No.' + found.no + ' ' + found.name + ' 様にメールを送りました。')]);
  }
}

function buildEmailBody_(found, replyText) {
  return [
    found.name + ' 様',
    '',
    replyText,
    '',
    '――――――――――',
    SHOP_NAME,
    SITE_URL,
    '',
    '――― お問い合わせ内容（No.' + found.no + '）―――',
    found.message,
  ].join('\n');
}

function listUnreplied_() {
  const sheet = getSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return 'お問い合わせはまだありません。';
  const rows = sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
  const lines = rows
    .filter(function (r) { return r[COL['状態'] - 1] !== STATUS_REPLIED; })
    .slice(-10)
    .map(function (r) {
      return 'No.' + r[COL['番号'] - 1] + ' ' + unsafe_(r[COL['お名前'] - 1]) + ' 様（' + unsafe_(r[COL['種類'] - 1]) + '）\n  ' +
        truncate_(unsafe_(r[COL['内容'] - 1]).replace(/\s+/g, ' '), 40);
    });
  if (!lines.length) return 'まだお返事していないお問い合わせはありません。';
  return 'まだお返事していないお問い合わせ（新しい10件まで）\n\n' + lines.join('\n') +
    '\n\n先頭に番号を付けて送ると返信できます（例：「#12 ありがとうございます…」）。';
}

// =====================================================================
// スプレッドシート
// =====================================================================

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readRow_(sheet, row) {
  const r = sheet.getRange(row, 1, 1, HEADERS.length).getValues()[0];
  return {
    row: row,
    no: Number(r[COL['番号'] - 1]),
    name: unsafe_(r[COL['お名前'] - 1]),
    email: unsafe_(r[COL['メールアドレス'] - 1]),
    message: unsafe_(r[COL['内容'] - 1]),
    status: String(r[COL['状態'] - 1]),
    lastReplied: r[COL['最後の返信日時'] - 1],
  };
}

function findByNo_(no) {
  if (!no || no < 1) return null;
  const sheet = getSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return null;
  // シートを並べかえても見つかるように、番号の列を探す
  const nos = sheet.getRange(2, COL['番号'], last - 1, 1).getValues();
  for (let i = nos.length - 1; i >= 0; i--) {
    if (Number(nos[i][0]) === no) return readRow_(sheet, i + 2);
  }
  return null;
}

function findByLineId_(lineId) {
  const sheet = getSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return null;
  const ids = sheet.getRange(2, COL['LINE通知ID'], last - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]).replace(/^'/, '') === String(lineId)) return readRow_(sheet, i + 2);
  }
  return null;
}

// =====================================================================
// LINE
// =====================================================================

function linePush_(text) {
  return lineApi_('push', { to: getProp_('LINE_ADMIN_USER_ID'), messages: [textMsg_(truncate_(text, 4900))] });
}

function lineReply_(replyToken, messages) {
  return lineApi_('reply', { replyToken: replyToken, messages: messages });
}

function lineApi_(kind, payload) {
  const token = getProp_('LINE_CHANNEL_ACCESS_TOKEN');
  if (!token) throw new Error('LINE_CHANNEL_ACCESS_TOKEN が設定されていません');
  if (kind === 'push' && !payload.to) throw new Error('LINE_ADMIN_USER_ID が設定されていません');
  const res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/' + kind, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code !== 200) throw new Error('LINE API ' + kind + ' ' + code + ': ' + text);
  return text ? JSON.parse(text) : {};
}

function textMsg_(text) {
  return { type: 'text', text: truncate_(text, 4900) };
}

function quickPostback_(label, data, displayText) {
  return { type: 'action', action: { type: 'postback', label: label, data: data, displayText: displayText } };
}

// =====================================================================
// 小道具
// =====================================================================

function getProp_(name) {
  return PropertiesService.getScriptProperties().getProperty(name) || '';
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 制御文字を消して、長さをそろえる
function clean_(v, max, multiline) {
  let s = String(v == null ? '' : v);
  s = multiline ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '')
    : s.replace(/[\u0000-\u001F\u007F]/g, ' ');
  s = s.trim();
  return s.length > max ? s.slice(0, max) : s;
}

// スプレッドシートで数式として動かないように（= + - @ で始まる値の先頭に ' を付ける）
function safeCell_(s) {
  s = String(s);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function unsafe_(v) {
  return String(v == null ? '' : v);
}

function truncate_(s, max) {
  s = String(s);
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function toHalfWidth_(s) {
  return String(s).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
}

function parseQuery_(q) {
  const out = {};
  q.split('&').forEach(function (pair) {
    const i = pair.indexOf('=');
    if (i > 0) out[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1));
  });
  return out;
}

function notifyOwner_(subject, body) {
  try {
    const me = Session.getEffectiveUser().getEmail();
    if (me) MailApp.sendEmail(me, '【' + SHOP_NAME + '】' + subject, body);
  } catch (err) {
    console.error(err);
  }
}

// =====================================================================
// 設定・テスト用（スクリプトエディタから手で実行する）
// =====================================================================

/** 最初に1回だけ実行：シートを作り、合言葉（WEBHOOK_KEY）を用意する */
function setup() {
  getSheet_();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('WEBHOOK_KEY')) {
    props.setProperty('WEBHOOK_KEY', Utilities.getUuid().replace(/-/g, ''));
  }
  // メール送信・外部通信の許可をここで一度にもらうための呼び出し
  GmailApp.getAliases();
  UrlFetchApp.getRequest('https://api.line.me/');
  console.log('準備ができました。WEBHOOK_KEY: ' + props.getProperty('WEBHOOK_KEY'));
  console.log('LINE の Webhook URL は「ウェブアプリのURL?key=' + props.getProperty('WEBHOOK_KEY') + '」です。');
}

/** LINE にテスト通知を送る */
function testLinePush() {
  linePush_('🌿 sally_style お問い合わせ通知のテストです。これが届いていれば LINE の設定はOKです。');
  console.log('送りました。LINE を確認してください。');
}
