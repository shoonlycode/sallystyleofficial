// 手元で全体の流れを確かめるテスト（本物の LINE や Gmail には送りません）
//
//   npm test
//
// やっていること：
//   1. LINE のかわりになる「にせ LINE サーバー」を手元で動かす
//   2. ローカルのデータベース（SQLite）を作って、Worker を wrangler dev で動かす
//   3. フォーム送信 → LINE 通知 → お母さんのリプライ → 「送信する」 の順に試す

import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WORKER_PORT = 8799;
const LINE_PORT = 8798;
const SECRET = 'test-channel-secret';
const ADMIN = 'Uadmin0000';
const ORIGIN = 'https://sallystyle.pages.dev';

// ---------- にせ LINE サーバー ----------
const lineCalls = [];
let nextId = 700000000000000000n;
const lineServer = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const payload = JSON.parse(body || '{}');
    lineCalls.push({ path: req.url, payload });
    res.setHeader('Content-Type', 'application/json');
    if (req.url.endsWith('/push')) {
      res.end(JSON.stringify({ sentMessages: [{ id: String(++nextId), quoteToken: 'q' }] }));
    } else {
      res.end('{}');
    }
  });
});
await new Promise((r) => lineServer.listen(LINE_PORT, '127.0.0.1', r));

// ---------- データベースと Worker ----------
const persist = mkdtempSync(join(tmpdir(), 'sally-d1-'));
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
execFileSync(npx, ['wrangler', 'd1', 'execute', 'sally-style-contact', '--local', '--persist-to', persist, '--file=schema.sql'], { stdio: 'ignore' });

const vars = {
  LINE_API_BASE: `http://127.0.0.1:${LINE_PORT}/v2/bot/message`,
  LINE_CHANNEL_ACCESS_TOKEN: 'test-token',
  LINE_CHANNEL_SECRET: SECRET,
  LINE_ADMIN_USER_ID: ADMIN,
  MAIL_MODE: 'log',
  GMAIL_ADDRESS: 'shop@example.com',
};
const args = ['wrangler', 'dev', '--local', '--port', String(WORKER_PORT), '--persist-to', persist, '--show-interactive-dev-session=false'];
for (const [k, v] of Object.entries(vars)) args.push('--var', `${k}:${v}`);
const worker = spawn(npx, args, { stdio: ['ignore', 'pipe', 'pipe'] });
let workerLog = '';
worker.stdout.on('data', (d) => (workerLog += d));
worker.stderr.on('data', (d) => (workerLog += d));

const base = `http://127.0.0.1:${WORKER_PORT}`;
for (let i = 0; ; i++) {
  try {
    if ((await fetch(base + '/')).ok) break;
  } catch {}
  if (i > 120) throw new Error('Worker が起動しませんでした\n' + workerLog);
  await sleep(500);
}

// ---------- テスト ----------
let failed = 0;
const check = (cond, label) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}`);
  if (!cond) failed++;
};

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
async function waitFor(fn, label) {
  for (let i = 0; i < 40; i++) {
    const v = fn();
    if (v) return v;
    await sleep(100);
  }
  throw new Error('待ちきれませんでした: ' + label);
}
async function postContact(body, origin = ORIGIN, ip = '203.0.113.1') {
  const res = await fetch(base + '/api/contact', {
    method: 'POST',
    headers: { Origin: origin, 'CF-Connecting-IP': ip },
    body: JSON.stringify(body),
  });
  return { status: res.status, cors: res.headers.get('access-control-allow-origin'), data: await res.json().catch(() => null) };
}
async function postWebhook(events, { sign = true } = {}) {
  const body = JSON.stringify({ destination: 'Ubot', events });
  const sig = createHmac('sha256', SECRET).update(body).digest('base64');
  const res = await fetch(base + '/line/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-line-signature': sign ? sig : 'bad' },
    body,
  });
  return res.status;
}
const good = { name: '山田花子', email: 'hanako@example.com', purchase: 'Creema', genre: 'お手入れ・育て方', message: '霧吹きは1日何回ですか？', elapsedMs: 8000 };

try {
  // 入力チェック
  check((await postContact({ ...good, name: '' })).data.field === 'name', 'お名前が空なら断る');
  check((await postContact({ ...good, email: 'abc' })).data.field === 'email', 'メールの形式が変なら断る');
  check((await postContact({ ...good, genre: 'ちがう' })).data.field === 'genre', '種類が選択肢にないなら断る');
  check((await postContact(good, 'https://evil.example')).status === 403, '決められたサイト以外からは断る');

  // 迷惑メール対策（成功したふりで保存しない）
  lineCalls.length = 0;
  let r = await postContact({ ...good, website: 'http://spam' });
  check(r.data.ok && !r.data.no, '見えない欄に入力があれば保存しない');
  r = await postContact({ ...good, elapsedMs: 500 });
  check(r.data.ok && !r.data.no, '3秒未満の送信は保存しない');

  // 正しい送信
  r = await postContact(good);
  check(r.data.ok && r.data.no === 1 && r.cors === ORIGIN, '正しい送信は受付番号1になり、CORSヘッダーが付く');
  const push = await waitFor(() => lineCalls.find((c) => c.path.endsWith('/push')), 'push');
  check(push.payload.to === ADMIN && push.payload.messages[0].text.includes('No.1'), 'お母さんに LINE 通知が届く');
  const pushedId = String(nextId);

  r = await postContact(good);
  check(r.data.no === 1, '同じ内容の二重送信は1件にまとめる');
  r = await postContact({ ...good, name: '佐藤', email: 'sato@example.com', purchase: '', message: '二件目です' }, ORIGIN, '203.0.113.2');
  check(r.data.no === 2, '別の人の送信は受付番号2');
  await sleep(300);

  // LINE からの通知
  lineCalls.length = 0;
  check((await postWebhook([], { sign: false })) === 401, '署名が合わない LINE 通知は断る');
  await postWebhook([{ type: 'message', replyToken: 'rt0', source: { userId: 'Ustranger' }, message: { type: 'text', id: '1', text: '#1 こんにちは' } }]);
  await sleep(500);
  check(lineCalls.length === 0, 'お母さん以外のメッセージには反応しない');

  // リプライで返信 → 確認
  await postWebhook([{ type: 'message', replyToken: 'rt1', source: { userId: ADMIN }, message: { type: 'text', id: '2', text: '朝と晩の1日2回です。', quotedMessageId: pushedId } }]);
  let rep = await waitFor(() => lineCalls.find((c) => c.payload.replyToken === 'rt1'), 'confirm');
  const items = rep.payload.messages[0].quickReply.items;
  check(rep.payload.messages[0].text.includes('山田花子 様') && items.length === 2, 'リプライすると確認と「送信する／やめる」ボタンが出る');
  const sendData = items[0].action.data;

  // 古い合言葉では送れない
  await postWebhook([{ type: 'postback', replyToken: 'rt2', source: { userId: ADMIN }, postback: { data: sendData.replace(/t=\w+/, 't=wrong') } }]);
  rep = await waitFor(() => lineCalls.find((c) => c.payload.replyToken === 'rt2'), 'stale');
  check(rep.payload.messages[0].text.includes('使えません'), '合言葉が違うボタンでは送らない');

  // 送信する
  const logBefore = workerLog.length;
  await postWebhook([{ type: 'postback', replyToken: 'rt3', source: { userId: ADMIN }, postback: { data: sendData } }]);
  rep = await waitFor(() => lineCalls.find((c) => c.payload.replyToken === 'rt3'), 'sent');
  check(rep.payload.messages[0].text.startsWith('✅'), '「送信する」でメールを送り、送ったと返事が来る');
  await sleep(300);
  check(workerLog.slice(logBefore).includes('To: hanako@example.com'), 'メールはお客様のアドレスあて');

  // 二度押し
  await postWebhook([{ type: 'postback', replyToken: 'rt4', source: { userId: ADMIN }, postback: { data: sendData } }]);
  rep = await waitFor(() => lineCalls.find((c) => c.payload.replyToken === 'rt4'), 'double');
  check(rep.payload.messages[0].text.includes('使えません'), '二度押ししても2通目は送らない');

  // 番号付きで返信 → やめる
  await postWebhook([{ type: 'message', replyToken: 'rt5', source: { userId: ADMIN }, message: { type: 'text', id: '3', text: '＃２ お返事です' } }]);
  rep = await waitFor(() => lineCalls.find((c) => c.payload.replyToken === 'rt5'), 'no2');
  check(rep.payload.messages[0].text.includes('佐藤 様'), '「＃２ …」で番号2への返信になる');
  await postWebhook([{ type: 'postback', replyToken: 'rt6', source: { userId: ADMIN }, postback: { data: rep.payload.messages[0].quickReply.items[1].action.data } }]);
  rep = await waitFor(() => lineCalls.find((c) => c.payload.replyToken === 'rt6'), 'cancel');
  check(rep.payload.messages[0].text.includes('やめました'), '「やめる」で取り消せる');

  // どれへの返信か分からない
  await postWebhook([{ type: 'message', replyToken: 'rt7', source: { userId: ADMIN }, message: { type: 'text', id: '4', text: '3日後に発送します' } }]);
  rep = await waitFor(() => lineCalls.find((c) => c.payload.replyToken === 'rt7'), 'unknown');
  check(rep.payload.messages[0].text.startsWith('どのお問い合わせ'), '宛先が分からないときは使い方を返す');

  // 未返信の一覧
  await postWebhook([{ type: 'message', replyToken: 'rt8', source: { userId: ADMIN }, message: { type: 'text', id: '5', text: '未返信' } }]);
  rep = await waitFor(() => lineCalls.find((c) => c.payload.replyToken === 'rt8'), 'list');
  const listText = rep.payload.messages[0].text;
  check(listText.includes('No.2') && !listText.includes('No.1 '), '「未返信」で返信していないものだけ出る');
} catch (err) {
  failed++;
  console.error(err);
  console.error(workerLog.slice(-3000));
} finally {
  worker.kill();
  lineServer.close();
  rmSync(persist, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} 件失敗しました` : '\nすべて成功しました');
process.exit(failed ? 1 : 0);
