// サイトのサーバー側の処理。Notion の「販売中の作品」を読んで、ページに渡す。
//   GET /api/for-sale             … 販売中の作品の一覧（JSON）
//   GET /api/for-sale/photo/<ID>  … その作品の写真
// Notion の合鍵はここ（サーバー側）だけで使い、ページを見ている人には渡さない。

// Notion のデータベース「販売中の作品」の ID（合鍵がなければ読めないので、秘密ではない）
const DATA_SOURCE_ID = "435651d5-035c-8131-9438-000bf2036b44";
const NOTION_VERSION = "2026-12-01";
// Notion を読む間隔。写真のURLは1時間で切れるので、それより短くしておく
const CACHE_MS = 5 * 60 * 1000;
const PROPERTIES = ["作品名", "写真", "URL", "価格", "ひとこと", "並び順"];

const SHOPS = [
  [["creema.jp"], "Creemaで見る"],
  [["minne.com"], "minneで見る"],
  [["mercari.com", "mercari-shops.com"], "メルカリで見る"],
  [["auctions.yahoo.co.jp"], "ヤフオクで見る"],
  [["fril.jp", "rakuma.rakuten.co.jp"], "ラクマで見る"],
];

let cached = null; // { at, promise }

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "method_not_allowed" }, 405);
    }
    try {
      if (pathname === "/api/for-sale") return await listResponse(env);
      const photo = pathname.match(/^\/api\/for-sale\/photo\/([0-9a-f-]{32,36})$/);
      if (photo) return await photoResponse(photo[1], env);
    } catch (error) {
      console.error("販売中の作品を読み込めませんでした:", error.message);
      return json({ error: "unavailable" }, 502);
    }
    return json({ error: "not_found" }, 404);
  },
};

async function listResponse(env) {
  const items = await getItems(env);
  const body = items.map(({ id, name, price, note, links, photoUrl, version }) => ({
    name,
    price,
    note,
    links,
    photo: photoUrl ? `/api/for-sale/photo/${id}?v=${version}` : null,
  }));
  return json({ items: body }, 200, "public, max-age=60");
}

// 販売中の作品の写真だけを返す（売れた・非公開の写真は出さない）
async function photoResponse(id, env) {
  const item = (await getItems(env)).find((it) => it.id === id);
  if (!item || !item.photoUrl) return json({ error: "not_found" }, 404);
  const res = await fetch(item.photoUrl);
  const type = res.headers.get("Content-Type") || "";
  if (!res.ok || !/^image\/(jpeg|png|webp|gif|avif|heic|heif)\b/i.test(type)) {
    throw new Error(`写真を読み込めません（${res.status} ${type}）`);
  }
  return new Response(res.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function getItems(env) {
  if (!cached || Date.now() - cached.at > CACHE_MS) {
    const entry = { at: Date.now(), promise: loadItems(env) };
    // 失敗は覚えておかず、次のアクセスでもう一度読む
    entry.promise.catch(() => {
      if (cached === entry) cached = null;
    });
    cached = entry;
  }
  return cached.promise;
}

async function loadItems(env) {
  if (!env.NOTION_TOKEN) throw new Error("NOTION_TOKEN が設定されていません");
  // NOTION_API_BASE は、パソコンで見本データを使って確認するときだけ設定する
  const base = env.NOTION_API_BASE || "https://api.notion.com";
  const url = new URL(`/v1/data_sources/${DATA_SOURCE_ID}/query`, base);
  // 2026-12-01 版からは、読みたい列を指定しないと作品名しか返ってこない
  for (const name of PROPERTIES) url.searchParams.append("filter_properties", name);

  const pages = [];
  let cursor;
  do {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.NOTION_TOKEN}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filter: { property: "状態", select: { equals: "販売中" } },
        page_size: 100,
        ...(cursor && { start_cursor: cursor }),
      }),
    });
    if (!res.ok) throw new Error(`Notion の応答 ${res.status}`);
    const data = await res.json();
    pages.push(...data.results);
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);

  return pages
    .map(toItem)
    .filter((item) => item.name)
    .sort(compareItems);
}

// 値段の高い順に並べる（値段が空の作品は最後）。
// Notion の「並び順」に数字を入れた作品は、値段に関係なく、その順で先頭に出す
function compareItems(a, b) {
  return (
    compareNumbers(a.order, b.order) ||
    compareNumbers(b.price ?? -1, a.price ?? -1) ||
    a.created.localeCompare(b.created)
  );
}

// Infinity 同士の引き算は NaN になるので、大小で比べる
function compareNumbers(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function toItem(page) {
  const p = page.properties;
  const file = p["写真"]?.files?.[0];
  return {
    id: page.id,
    name: plain(p["作品名"]?.title),
    price: p["価格"]?.number ?? null,
    note: plain(p["ひとこと"]?.rich_text),
    links: toLinks(plain(p["URL"]?.rich_text)),
    photoUrl: file?.file?.url ?? file?.external?.url ?? null,
    version: Date.parse(page.last_edited_time) || 0, // 写真を変えたら新しい写真が出るように
    order: p["並び順"]?.number ?? Infinity, // 空なら後ろへ
    created: page.created_time,
  };
}

function plain(richText) {
  return (richText ?? []).map((t) => t.plain_text).join("").trim();
}

// 「1行に1つ」のURLを、お店の名前つきのリンクにする。
// 同じお店のURLが複数あるときは、最初の1つだけを使う
function toLinks(text) {
  const links = new Map();
  for (const url of text.match(/https?:\/\/[^\s<>"]+/g) ?? []) {
    if (!URL.canParse(url)) continue;
    const host = new URL(url).hostname;
    const shop = shopLabel(host);
    const key = shop ?? host;
    if (!links.has(key)) links.set(key, { url, label: shop ?? "出品ページを見る" });
  }
  return [...links.values()];
}

function shopLabel(host) {
  return SHOPS.find(([domains]) => domains.some((d) => host === d || host.endsWith(`.${d}`)))?.[1];
}

function json(body, status = 200, cacheControl = "no-store") {
  return Response.json(body, { status, headers: { "Cache-Control": cacheControl } });
}
