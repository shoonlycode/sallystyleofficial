# pages.dev の入口

Cloudflare Pages のプロジェクト(ルートディレクトリ = このフォルダ、出力 = public)。
全リクエストを Functions からサービスバインディング `APP` 経由で Worker に渡すだけ。
`APP` バインディングは Pages の Settings > Bindings で設定(リポジトリ直下の wrangler.jsonc と競合するため設定ファイルは置かない)。
