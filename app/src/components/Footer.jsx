import AnalyticsNote from './AnalyticsNote.jsx';
import Logo from './Logo.jsx';
import { CONTACT_URL, SHOPS, SNS } from '../data.js';
import { Link } from '../router.jsx';

// フッター。下に大きく「sally_style」の文字を置く
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-contact">
          <p className="footer-kicker">Contact</p>
          <p className="footer-text">作品についてのご質問は、お問い合わせフォームからどうぞ。</p>
          <a href={CONTACT_URL} className="button-solid" target="_blank" rel="noopener">
            お問い合わせ <span aria-hidden="true">→</span>
          </a>
        </div>
        <nav className="footer-links" aria-label="外部のページ">
          <div>
            <p className="footer-kicker">Follow</p>
            <ul>{SNS.map(s => <li key={s.name}><a href={s.url} target="_blank" rel="noopener">{s.name}</a></li>)}</ul>
          </div>
          <div>
            <p className="footer-kicker">Shop</p>
            <ul>{SHOPS.map(s => <li key={s.name}><a href={s.url} target="_blank" rel="noopener">{s.name}</a></li>)}</ul>
          </div>
        </nav>
      </div>
      <p className="footer-wordmark" aria-hidden="true">
        <Logo className="footer-mark" />sally_style
      </p>
      <nav className="footer-legal" aria-label="ご購入についての案内">
        <Link to="/guide">ご購入について</Link>
        <Link to="/legal">特定商取引法にもとづく表記</Link>
        <Link to="/privacy">個人情報の取り扱い</Link>
      </nav>
      <AnalyticsNote />
      <p className="footer-copy">&copy; 2026 sally_style. All rights reserved.</p>
    </footer>
  );
}
