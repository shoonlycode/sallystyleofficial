// sallystyle.pages.dev の受付。2026-12-12 からサイトは https://sallystyleofficial.uralab.workers.dev に
// 移ったので、届いたアクセスをすべて新しいURLへ飛ばすだけにしている(古いリンク用)。
// Cloudflare Pages プロジェクト sallystyle のルートディレクトリ = このフォルダ、出力 = public。
const NEW_ORIGIN = 'https://sallystyleofficial.uralab.workers.dev';

export async function onRequest({ request }) {
  const url = new URL(request.url);
  return Response.redirect(NEW_ORIGIN + url.pathname + url.search, 302);
}
