// 公開用に組み立てた dist/index.html に、トップページの文章を先に書き込む（npm run build の最後に動く）。
// 検索エンジンやSNSの読み取りが、JavaScript を動かさなくても中身を読めるようにするため。
// 「販売中の作品」は Notion から読むので、ここには入らない（ページを開いたあとに出る）。
import { readFile, writeFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

const FILE = new URL('../dist/index.html', import.meta.url);
const EMPTY = '<div id="root"></div>';

const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
  ssr: { noExternal: ['gsap'] },
});
try {
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
  const body = renderToString(createElement(App));
  const html = await readFile(FILE, 'utf8');
  if (!html.includes(EMPTY)) throw new Error('dist/index.html に書き込む場所が見つかりません');
  if (!body.includes('サリースタイル')) throw new Error('トップページの文章を書き出せませんでした');
  await writeFile(FILE, html.replace(EMPTY, () => `<div id="root">${body}</div>`));
  console.log(`トップページの文章を dist/index.html に書き込みました（${body.length}文字）`);
} finally {
  await vite.close();
}
