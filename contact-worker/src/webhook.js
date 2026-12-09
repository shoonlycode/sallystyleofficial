// LINE から届く通知（お母さんのメッセージやボタン操作）を処理する

import * as db from './db.js';
import { reply, textMessage, quickPostback, verifySignature, truncate } from './line.js';
import { sendMail } from './mail.js';

export async function handleLineWebhook(request, env, ctx) {
  const body = await request.text();

  // 本物の LINE からの通知か確かめる（偽物なら何もしない）
  const ok = await verifySignature(env.LINE_CHANNEL_SECRET, body, request.headers.get('x-line-signature'));
  if (!ok) return new Response('invalid signature', { status: 401 });

  // LINE にはすぐ「受け取った」と返し、中身の処理は続けて行う
  const events = JSON.parse(body).events || [];
  ctx.waitUntil(Promise.all(events.map((ev) => handleEvent(env, ev))));
  return new Response('OK');
}

async function handleEvent(env, ev) {
  const userId = ev.source && ev.source.userId;

  // 設定前：お母さんのユーザーIDを調べるための手助け
  if (!env.LINE_ADMIN_USER_ID) {
    if (ev.type === 'message' && ev.replyToken && userId) {
      await reply(env, ev.replyToken, [textMessage(
        `あなたの LINE ユーザーIDは次のとおりです。\n${userId}\n\n` +
        'これを LINE_ADMIN_USER_ID として登録してください。',
      )]);
    }
    return;
  }

  // お母さん以外からのメッセージには反応しない
  if (userId !== env.LINE_ADMIN_USER_ID) return;

  try {
    if (ev.type === 'message' && ev.message && ev.message.type === 'text') {
      await handleAdminText(env, ev);
    } else if (ev.type === 'postback') {
      await handleAdminPostback(env, ev);
    }
  } catch (err) {
    console.error(err);
    if (ev.replyToken) {
      await reply(env, ev.replyToken, [textMessage(`⚠️ うまく処理できませんでした。少し待ってからもう一度お試しください。\n（${err}）`)])
        .catch(() => {});
    }
  }
}

async function handleAdminText(env, ev) {
  const text = ev.message.text || '';
  const trimmed = text.trim();

  // 「未返信」「一覧」で、まだお返事していないお問い合わせを表示
  if (trimmed === '未返信' || trimmed === '一覧') {
    await reply(env, ev.replyToken, [textMessage(await unrepliedText(env))]);
    return;
  }

  // どのお問い合わせへの返信か：① 通知への「リプライ」 ② 先頭の「#12」「12番」
  let inquiry = null;
  let replyText = text;
  if (ev.message.quotedMessageId) {
    inquiry = await db.findInquiryByLineMessageId(env.DB, ev.message.quotedMessageId);
  }
  if (!inquiry) {
    const m = text.match(/^\s*(?:[#＃]\s*([0-9０-９]+)|([0-9０-９]+)\s*番)\s*[:：]?\s*([\s\S]+)$/);
    if (m) {
      inquiry = await db.findInquiryById(env.DB, Number(toHalfWidth(m[1] || m[2])));
      if (inquiry) replyText = m[3];
    }
  }

  if (!inquiry) {
    await reply(env, ev.replyToken, [textMessage(
      'どのお問い合わせへのお返事か分かりませんでした。\n\n' +
      'お問い合わせの通知を長押しして「リプライ」から返信してください。\n' +
      'または、先頭に番号を付けて送ってください（例：「#12 ありがとうございます…」）。\n\n' +
      '「未返信」と送ると、まだお返事していないものの一覧が出ます。',
    )]);
    return;
  }

  replyText = replyText.trim();
  if (!replyText) {
    await reply(env, ev.replyToken, [textMessage('お返事の本文が空でした。')]);
    return;
  }

  // 下書きとして保存し、「送信する／やめる」のボタンを出す
  const token = crypto.randomUUID().slice(0, 8);
  const replyId = await db.createReplyDraft(env.DB, inquiry.id, replyText, token);
  const preview =
    `No.${inquiry.id} ${inquiry.name} 様（${inquiry.email}）に、次のメールを送ります。よろしいですか？\n` +
    `―――――\n${buildEmailBody(env, inquiry, replyText)}\n―――――`;

  await reply(env, ev.replyToken, [{
    ...textMessage(preview),
    quickReply: {
      items: [
        quickPostback('送信する', `action=send&reply=${replyId}&t=${token}`),
        quickPostback('やめる', `action=cancel&reply=${replyId}&t=${token}`),
      ],
    },
  }]);
}

async function handleAdminPostback(env, ev) {
  const p = Object.fromEntries(new URLSearchParams(ev.postback.data || ''));
  const replyId = Number(p.reply);

  if (p.action === 'cancel') {
    const done = await db.cancelReply(env.DB, replyId, p.t);
    await reply(env, ev.replyToken, [textMessage(done ? '送信をやめました。' : 'このボタンはもう使えません。')]);
    return;
  }

  if (p.action !== 'send') return;

  // 下書き → 送信中 に変えられたときだけ送る（二度押し・古いボタン対策）
  const r = await db.claimReplyForSending(env.DB, replyId, p.t);
  if (!r) {
    await reply(env, ev.replyToken, [textMessage('このボタンはもう使えません（送信済み、または新しい下書きがあります）。')]);
    return;
  }

  try {
    await sendMail(env, {
      to: r.email,
      subject: `【${env.SHOP_NAME}】お問い合わせへのお返事（No.${r.inquiry_id}）`,
      text: buildEmailBody(env, { id: r.inquiry_id, name: r.name, message: r.message }, r.body),
    });
    await db.markReplySent(env.DB, r.reply_id, r.inquiry_id);
    await reply(env, ev.replyToken, [textMessage(`✅ No.${r.inquiry_id} ${r.name} 様にメールを送りました。`)]);
  } catch (err) {
    console.error('メール送信に失敗', err);
    await db.markReplyFailed(env.DB, r.reply_id, err);
    await reply(env, ev.replyToken, [textMessage(
      `⚠️ No.${r.inquiry_id} のメールを送れませんでした。もう一度リプライで返信してください。\n（${err}）`,
    )]);
  }
}

export function buildEmailBody(env, inquiry, replyText) {
  return [
    `${inquiry.name} 様`,
    '',
    replyText,
    '',
    '――――――――――',
    env.SHOP_NAME,
    env.SITE_URL,
    '',
    `――― お問い合わせ内容（No.${inquiry.id}）―――`,
    inquiry.message,
  ].join('\n');
}

async function unrepliedText(env) {
  const rows = await db.listUnreplied(env.DB);
  if (!rows.length) return 'まだお返事していないお問い合わせはありません。';
  const lines = rows.map((r) =>
    `No.${r.id} ${r.name} 様（${r.genre}）\n  ${truncate(r.message.replace(/\s+/g, ' '), 40)}`);
  return 'まだお返事していないお問い合わせ（新しい10件まで）\n\n' + lines.join('\n') +
    '\n\n先頭に番号を付けて送ると返信できます（例：「#12 ありがとうございます…」）。';
}

function toHalfWidth(s) {
  return String(s).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
}
