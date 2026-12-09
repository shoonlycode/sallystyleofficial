// sally_style お問い合わせ Worker の入口
//
//   POST /api/contact   … サイトのフォームから（お問い合わせの受付）
//   POST /line/webhook  … LINE から（お母さんの返信やボタン操作）
//   GET  /              … 動いているかの確認用

import { handleContact, json } from './contact.js';
import { handleLineWebhook } from './webhook.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    try {
      if (url.pathname === '/api/contact') {
        const origin = request.headers.get('Origin') || '';
        // 決められたサイト以外のページからの送信は断る
        if (origin && !isAllowedOrigin(origin, env)) return json({ ok: false }, 403);
        const cors = origin ? corsHeaders(origin) : {};

        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
        if (request.method !== 'POST') return json({ ok: false }, 405, cors);
        return await handleContact(request, env, ctx, cors);
      }

      if (url.pathname === '/line/webhook' && request.method === 'POST') {
        return await handleLineWebhook(request, env, ctx);
      }

      if (url.pathname === '/' && request.method === 'GET') {
        return new Response('sally_style contact API: OK');
      }

      return new Response('Not found', { status: 404 });
    } catch (err) {
      console.error(err);
      return json({ ok: false, error: '送信できませんでした。時間をおいてもう一度お試しください。' }, 500);
    }
  },
};

// ALLOWED_ORIGINS に書いたサイトか確かめる。
// 「https://*.sallystyle.pages.dev」のように * を使うと、プレビュー用のアドレスもまとめて許可できる
function isAllowedOrigin(origin, env) {
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean)
    .some((rule) => {
      if (!rule.includes('*')) return rule === origin;
      const [scheme, host] = rule.split('://*.');
      return origin.startsWith(`${scheme}://`) && /^[a-z0-9-]+$/i.test(origin.slice(scheme.length + 3, -(host.length + 1))) &&
        origin.endsWith(`.${host}`);
    });
}

// ブラウザに「このサイトからの送信は受け付けます」と伝えるヘッダー（CORS）
function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
