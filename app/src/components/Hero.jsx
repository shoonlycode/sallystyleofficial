import { useEffect, useState } from 'react';
import BlurText from '../reactbits/BlurText.jsx';
import { HERO_COUNT } from '../data.js';

const SHOW_MS = 6500; // 1枚を見せる時間
const FADE_MS = 1800; // 入れ替わりにかかる時間（styles.css の transition と同じ）

const name = i => `/images/hero/hero-${String(i + 1).padStart(2, '0')}`;

// トップ。母の写真がゆっくりズームしながら入れ替わる。「動きを減らす」設定の人には1枚目だけを見せる
export default function Hero() {
  const [current, setCurrent] = useState(0);
  const [leaving, setLeaving] = useState(-1); // 消えていく途中の写真（ズームしたまま下に残す）
  const [loaded, setLoaded] = useState([0]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => {
      if (document.hidden || window.scrollY > window.innerHeight) return;
      setCurrent(c => {
        setLeaving(c);
        return (c + 1) % HERO_COUNT;
      });
    }, SHOW_MS);
    return () => clearInterval(timer);
  }, []);

  // 新しい写真が出きったら、前の写真を片づける（このときはもう見えていない）
  useEffect(() => {
    if (leaving < 0) return undefined;
    const t = setTimeout(() => setLeaving(-1), FADE_MS + 200);
    return () => clearTimeout(t);
  }, [leaving]);

  // 次の写真を、見えない状態で先に置いておく（読み込みが済み、出すときにふわっと出せる）
  useEffect(() => {
    const next = (current + 1) % HERO_COUNT;
    setLoaded(l => (l.includes(next) ? l : [...l, next]));
  }, [current]);

  return (
    <section className="hero" id="top" aria-label="トップ">
      <div className="hero-slides" aria-hidden="true">
        {loaded.map(i => (
          <picture key={i} className={`hero-slide${i === current ? ' show' : i === leaving ? ' leaving' : ''}`}>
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
