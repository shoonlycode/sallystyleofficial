// パソコンで確認するときだけ使う、にせものの Notion（見本データ）。公開はされない。
// 使い方：node worker/notion-mock.mjs を動かし、.dev.vars に次の2行を書いて wrangler dev
//   NOTION_TOKEN=mock
//   NOTION_API_BASE=http://127.0.0.1:8788
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const ORIGIN = "http://127.0.0.1:8788";
const text = (s) => (s ? [{ plain_text: s }] : []);

function row(n, status, name, { photo, urls = [], price = null, note = "", order = null }) {
  const files = photo ? [{ name: photo, type: "file", file: { url: `${ORIGIN}/${photo}` } }] : [];
  return {
    status,
    page: {
      id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      created_time: `2026-12-13T00:${String(n).padStart(2, "0")}:00.000Z`,
      last_edited_time: "2026-12-13T01:00:00.000Z",
      properties: {
        作品名: { title: text(name) },
        写真: { files },
        URL: { rich_text: text(urls.join("\n")) },
        価格: { number: price },
        ひとこと: { rich_text: text(note) },
        並び順: { number: order },
      },
    },
  };
}

const ROWS = [
  row(1, "販売中", "【見本】並び順が空の作品", { photo: "moss5.webp", urls: ["https://example.com/item"] }),
  row(2, "販売中", "【見本】丸いガラスの苔テラリウム", {
    photo: "moss4.webp", price: 4500, note: "見本のひとことです。", order: 2,
    urls: ["https://www.creema.jp/", "https://minne.com/", "https://jp.mercari.com/", "https://jp.mercari.com/item/2", "https://minne.com/items/2"],
  }),
  row(3, "販売中", "【見本】シダと苔の苔テラリウム", {
    photo: "moss2.webp", price: 12000, note: "ひとことは空でも大丈夫です。", order: 1,
    urls: ["https://auctions.yahoo.co.jp/", "https://item.fril.jp/"],
  }),
  row(4, "販売中", "【見本】写真も価格もない作品", { order: 3, urls: ["https://minne.com/"] }),
  row(5, "売れた", "【見本】売れた作品（出てはいけない）", { photo: "moss3.webp", price: 1 }),
  row(6, "非公開", "【見本】非公開の作品（出てはいけない）", { photo: "moss3.webp", price: 1 }),
  // 「もっと見る」の確認用。販売中は全部で14件になる
  ...Array.from({ length: 10 }, (_, i) =>
    row(i + 7, "販売中", `【見本】作品 ${i + 5}`, {
      photo: `moss${(i % 4) + 2}.webp`, price: 3000 + i * 500, order: i + 4,
      urls: ["https://www.creema.jp/", "https://minne.com/"].slice(i % 2),
    }),
  ),
];

createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  if (/^\/moss\d\.webp$/.test(url.pathname)) {
    res.writeHead(200, { "Content-Type": "image/webp" });
    return res.end(await readFile(new URL(`..${url.pathname}`, import.meta.url)));
  }
  if (req.method !== "POST" || !url.pathname.endsWith("/query")) return res.writeHead(404).end();
  let body = "";
  for await (const chunk of req) body += chunk;
  const { filter, start_cursor } = JSON.parse(body);
  const wanted = new Set(url.searchParams.getAll("filter_properties"));
  const rows = ROWS.filter((r) => r.status === filter.select.equals).map(({ page }) => ({
    ...page,
    properties: Object.fromEntries(Object.entries(page.properties).filter(([k]) => wanted.has(k))),
  }));
  // 2ページに分けて返し、続きを読む処理も確かめる
  const results = start_cursor ? rows.slice(2) : rows.slice(0, 2);
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ results, has_more: !start_cursor, next_cursor: start_cursor ? null : "2" }));
}).listen(8788, "127.0.0.1", () => console.log(`見本の Notion: ${ORIGIN}`));
