import { useEffect, useState } from 'react';
import Logo from './Logo.jsx';
import { CONTACT_URL, MENU } from '../data.js';

// ヘッダー。トップの写真の上では透明（作品ページなどでは最初から白）、スクロールすると白くなる。スマホではメニューを開閉する
export default function Header({ hasForSale, isHome = true }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const onKey = e => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const items = MENU.filter(([href]) => hasForSale || href !== '#for-sale');

  return (
    <header className={`site-header${scrolled || open || !isHome ? ' solid' : ''}${open ? ' open' : ''}`}>
      <a href={isHome ? '#top' : '/'} className="brand" onClick={() => setOpen(false)}>
        <Logo className="brand-mark" />
        <span>sally_style</span>
      </a>
      <button
        className="menu-button"
        type="button"
        aria-label="メニュー"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen(v => !v)}
      >
        <span /><span />
      </button>
      <nav id="site-menu" className="site-menu" aria-label="ページ内メニュー" onClick={e => e.target.closest('a') && setOpen(false)}>
        {items.map(([href, label]) => (
          <a key={href} href={isHome ? href : `/${href}`}>{label}</a>
        ))}
        <a href={CONTACT_URL} className="menu-contact" target="_blank" rel="noopener">お問い合わせ</a>
      </nav>
    </header>
  );
}
