// 新しいホームページ（React）の組み立て設定。
// app/ にある部品を組み立てて、dist/ に公開用のファイルを書き出す（npm run build）。
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'app',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  // パソコンで確かめるとき（npm run dev）、/api/ は wrangler dev（8787番）に回す
  server: { port: 8000, proxy: { '/api': 'http://localhost:8787' } },
});
