// サイトのサーバー側の処理。Notion の「販売中の作品」を読んで、ページに渡す。
//   GET /api/for-sale             … 販売中の作品の一覧（JSON）
//   GET /api/for-sale/photo/<ID>/<番号>  … その作品の写真（番号は 0 から。省くと1枚目）
// Notion の合鍵はここ（サーバー側）だけで使い、ページを見ている人には渡さない。

// Notion のデータベース「販売中の作品」の ID（合鍵がなければ読めないので、秘密ではない）
const DATA_SOURCE_ID = "435651d5-035c-8131-9438-000bf2036b44";
const NOTION_VERSION = "2026-12-01";
// Notion を読む間隔。写真のURLは1時間で切れるので、それより短くしておく
const CACHE_MS = 5 * 60 * 1000;
const PROPERTIES = ["作品名", "写真", "URL", "価格", "ひとこと", "並び順", "後ろに表示", "購入リンク"];
// 1つの作品で出す写真の最大枚数
const MAX_PHOTOS = 10;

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
      const photo = pathname.match(/^\/api\/for-sale\/photo\/([0-9a-f-]{32,36})(?:\/(\d{1,2}))?$/);
      if (photo) return await photoResponse(photo[1], Number(photo[2] ?? 0), env);
    } catch (error) {
      console.error("販売中の作品を読み込めませんでした:", error.message);
      return json({ error: "unavailable" }, 502);
    }
    return json({ error: "not_found" }, 404);
  },
};

async function listResponse(env) {
  const items = await getItems(env);
  // 値段は並び順を決めるためだけに使い、サイトには出さない（ここで渡さない）
  const body = items.map(({ id, name, note, links, buyUrl, photoUrls, version }) => {
    const photos = photoUrls.map((_, n) => `/api/for-sale/photo/${id}/${n}?v=${version}`);
    // id は作品ページ（/item/<id>）のURLに使う。Notion のページの番号で、秘密ではない
    return { id: id.replaceAll("-", ""), name, note, links, buyUrl, photos, photo: photos[0] ?? null };
  });
  return json({ items: body }, 200, "public, max-age=60");
}

// 販売中の作品の写真だけを返す（売れた・非公開の写真は出さない）
async function photoResponse(id, n, env) {
  const item = (await getItems(env)).find((it) => it.id.replaceAll("-", "") === id.replaceAll("-", ""));
  const photoUrl = item?.photoUrls[n];
  if (!photoUrl) return json({ error: "not_found" }, 404);
  const res = await fetch(photoUrl);
  const type = res.headers.get("Content-Type") || "";
  if (!res.ok || !/^image\/(jpeg|png|webp|gif|avif|heic|heif)\b/i.test(type)) {
    throw new Error(`写真を読み込めません（${res.status} ${type}）`);
  }
  // JPEG に撮った場所（位置情報）が残っていたら、消してから渡す
  const body = /^image\/jpeg\b/i.test(type) ? removeGps(new Uint8Array(await res.arrayBuffer())) : res.body;
  return new Response(body, {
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
// Notion の「並び順」に数字を入れた作品は、値段に関係なく、その順で先頭に出す。
// 「後ろに表示」にチェックした作品（文字入りの写真しかない作品など）は、いちばん後ろにまとめる
function compareItems(a, b) {
  return (
    compareNumbers(Number(a.back), Number(b.back)) ||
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
  const photoUrls = (p["写真"]?.files ?? [])
    .map((f) => f.file?.url ?? f.external?.url)
    .filter(Boolean)
    .slice(0, MAX_PHOTOS);
  return {
    id: page.id,
    name: plain(p["作品名"]?.title),
    price: p["価格"]?.number ?? null,
    note: plain(p["ひとこと"]?.rich_text),
    links: toLinks(plain(p["URL"]?.rich_text)),
    buyUrl: stripeUrl(p["購入リンク"]?.url),
    photoUrls,
    version: Date.parse(page.last_edited_time) || 0, // 写真を変えたら新しい写真が出るように
    order: p["並び順"]?.number ?? Infinity, // 空なら後ろへ
    back: p["後ろに表示"]?.checkbox === true,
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

// 「購入リンク」は Stripe の支払いページだけを通す（打ち間違いや、ほかのサイトへのリンクを出さない）
function stripeUrl(url) {
  if (!url || !URL.canParse(url)) return null;
  const u = new URL(url);
  return u.protocol === "https:" && (u.hostname === "buy.stripe.com" || u.hostname === "checkout.stripe.com") ? u.href : null;
}

function shopLabel(host) {
  return SHOPS.find(([domains]) => domains.some((d) => host === d || host.endsWith(`.${d}`)))?.[1];
}

// JPEG の Exif から位置情報（GPS）の部分を 0 で塗りつぶす。向きなど、ほかの情報はそのまま。
// 形が読めないときは、何もしないで返す
function removeGps(bytes) {
  try {
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
    let pos = 2;
    while (pos + 4 <= bytes.length && bytes[pos] === 0xff) {
      const marker = bytes[pos + 1];
      const size = (bytes[pos + 2] << 8) | bytes[pos + 3];
      if (marker === 0xda || marker === 0xd9) break; // ここから先は写真の中身
      const start = pos + 4;
      const isExif =
        marker === 0xe1 &&
        String.fromCharCode(...bytes.subarray(start, start + 4)) === "Exif" &&
        bytes[start + 4] === 0 && bytes[start + 5] === 0;
      if (isExif) clearGpsIfd(bytes, start + 6, start + size - 2);
      pos = start + size - 2;
    }
  } catch (error) {
    console.error("位置情報を消せませんでした:", error.message);
  }
  return bytes;
}

const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

function clearGpsIfd(bytes, tiff, end) {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const little = bytes[tiff] === 0x49; // "II" なら little endian
  const u16 = (o) => view.getUint16(tiff + o, little);
  const u32 = (o) => view.getUint32(tiff + o, little);
  const inside = (o, len) => o >= 0 && tiff + o + len <= end;
  const ifd0 = u32(4);
  if (!inside(ifd0, 2)) return;
  const count0 = u16(ifd0);
  for (let i = 0; i < count0; i += 1) {
    const entry = ifd0 + 2 + i * 12;
    if (!inside(entry, 12) || u16(entry) !== 0x8825) continue; // 0x8825 = GPS の場所
    const gps = u32(entry + 8);
    if (!inside(gps, 2)) return;
    const count = u16(gps);
    for (let j = 0; j < count; j += 1) {
      const e = gps + 2 + j * 12;
      if (!inside(e, 12)) break;
      const len = (TYPE_SIZE[u16(e + 2)] ?? 1) * u32(e + 4);
      if (len > 4 && inside(u32(e + 8), len)) bytes.fill(0, tiff + u32(e + 8), tiff + u32(e + 8) + len);
      bytes.fill(0, tiff + e + 2, tiff + e + 12); // 型・数・値を消す（番号だけ残る）
    }
    return;
  }
}

function json(body, status = 200, cacheControl = "no-store") {
  return Response.json(body, { status, headers: { "Cache-Control": cacheControl } });
}
