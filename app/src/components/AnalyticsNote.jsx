// アクセス解析のお知らせ（フッターの下）。Google アナリティクスの利用規約で、使っていることと
// Cookie でデータを集めることをサイトに書く決まりがあるため、計測タグ（app/index.html）とセットで置く
export default function AnalyticsNote() {
  return (
    <details className="analytics-note">
      <summary>プライバシーポリシー（アクセス解析について）</summary>
      <p>このサイトでは、どのページがよく見られているかを知り、サイトをよくするために、Google アナリティクスを使っています。</p>
      <p>Google アナリティクスは Cookie（クッキー）を使い、見たページのURL、サイトに来るまでの経路、使っている端末やブラウザの種類、おおよその地域などの情報を集めて Google に送ります。お名前やメールアドレスなど、あなたが誰かを直接示す情報は送りません。集めた情報を広告の配信には使いません。</p>
      <p>Google での情報の扱いは「<a href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener">Google のサービスを使用するサイトやアプリから収集した情報の Google による使用</a>」をご覧ください。計測されたくない場合は、ブラウザの設定で Cookie を無効にするか、パソコンでは「<a href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noopener">Google アナリティクス オプトアウト アドオン</a>」を使うと止められます。</p>
      <p>このほか、Cookie を使わない Cloudflare Web Analytics でも、訪問の数を数えています。</p>
    </details>
  );
}
