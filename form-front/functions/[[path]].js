// pages.dev で受けたリクエストを、そのまま Worker「sally-style-question-form」へ渡す。
// ログインは Cloudflare Access(このドメイン用のアプリ)が担当。
// Worker はメールアドレスのヘッダーで人を分けるので、Access の証明書(JWT)を
// ここで確かめてから、確かめたメールだけを渡す(なりすまし防止)。

let certCache = { at: 0, keys: [] };

function b64urlToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function getKeys(team) {
  if (Date.now() - certCache.at < 3600_000 && certCache.keys.length) return certCache.keys;
  const res = await fetch(`${team}/cdn-cgi/access/certs`);
  const { keys } = await res.json();
  certCache = { at: Date.now(), keys };
  return keys;
}

function readToken(request) {
  const h = request.headers.get('cf-access-jwt-assertion');
  if (h) return h;
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)CF_Authorization=([^;]+)/);
  return m ? m[1] : null;
}

async function verifiedEmail(request, team) {
  const token = readToken(request);
  if (!token || !team || team.includes('__')) return null;
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) return null;
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
  if (payload.iss !== team) return null;
  if (!payload.exp || payload.exp * 1000 < Date.now()) return null;
  const jwk = (await getKeys(team)).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(s), new TextEncoder().encode(`${h}.${p}`));
  return ok ? String(payload.email || '').toLowerCase() : null;
}

export async function onRequest({ request, env }) {
  const headers = new Headers(request.headers);
  headers.delete('cf-access-authenticated-user-email');
  let email = null;
  try { email = await verifiedEmail(request, env.TEAM_DOMAIN || 'https://purple-paper-d399.cloudflareaccess.com'); } catch (e) { console.log('jwt check failed', String(e)); }
  if (email) headers.set('cf-access-authenticated-user-email', email);
  return env.APP.fetch(new Request(request, { headers }));
}
