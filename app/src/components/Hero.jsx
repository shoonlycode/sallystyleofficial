import { useEffect, useState } from 'react';
import BlurText from '../reactbits/BlurText.jsx';
import { HERO_COUNT } from '../data.js';

const SHOW_MS = 6500; // 1枚を見せる時間

const name = i => `/images/hero/hero-${String(i + 1).padStart(2, '0')}`;

// トップ。母の写真がゆっくりズームしながら入れ替わる。「動きを減らす」設定の人には1枚目だけを見せる
export default function Hero() {
  const [current, setCurrent] = useState(0);
  const [loaded, setLoaded] = useState([0]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => {
      if (document.hidden || window.scrollY > window.innerHeight) return;
      setCurrent(c => {
        const next = (c + 1) % HERO_COUNT;
        setLoaded(l => (l.includes(next) ? l : [...l, next]));
        return next;
      });
    }, SHOW_MS);
    return () => clearInterval(timer);
  }, []);

  // 次の写真を先に読み込んでおく
  useEffect(() => {
    const next = (current + 1) % HERO_COUNT;
    const img = new Image();
    img.src = `${name(next)}${window.innerWidth <= 600 ? '-sp' : ''}.webp`;
  }, [current]);

  return (
    <section className="hero" id="top" aria-label="トップ">
      <div className="hero-slides" aria-hidden="true">
        {loaded.map(i => (
          <picture key={i} className={`hero-slide${i === current ? ' show' : ''}`}>
            <source media="(max-width: 600px)" srcSet={`${name(i)}-sp.webp`} />
            <img src={`${name(i)}.webp`} alt="" fetchPriority={i === 0 ? 'high' : 'auto'} />
          </picture>
        ))}
      </div>
      <div className="hero-inner">
        <p className="hero-kicker">sally_style — Moss Terrarium</p>
        <BlurText
          text="Moss Terrarium"
          className="hero-title"
          trigger="load"
          delay={120}
          stepDuration={0.5}
          blur={14}
        />
        <h1 className="hero-ja">手のひらに広がる、小さな自然の世界</h1>
      </div>
      <a href="#about" className="hero-scroll" aria-label="下へスクロール">
        <span>Scroll</span>
      </a>
    </section>
  );
}
