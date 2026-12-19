import { useEffect, useState } from 'react';
import FadeContent from '../reactbits/FadeContent.jsx';
import SectionTitle from './SectionTitle.jsx';
import { SHOPS, WORKS } from '../data.js';

// 作品紹介。写真を並べ、押すと大きく見られる
export default function Works() {
  const [open, setOpen] = useState(-1);

  useEffect(() => {
    if (open < 0) return undefined;
    const onKey = e => {
      if (e.key === 'Escape') setOpen(-1);
      if (e.key === 'ArrowRight') setOpen(i => (i + 1) % WORKS.length);
      if (e.key === 'ArrowLeft') setOpen(i => (i - 1 + WORKS.length) % WORKS.length);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <section className="section works" id="works">
      <SectionTitle no="02" en="Works" ja="作品紹介" />
      <p className="section-lead">世界にひとつの、小さな自然</p>
      <FadeContent className="works-grid" stagger={0.06} blur duration={0.9}>
        {WORKS.map((src, i) => (
          <button key={src} type="button" className={`work work-${(i % 6) + 1}`} onClick={() => setOpen(i)} aria-label={`作品の写真 ${i + 1} を大きく見る`}>
            <img src={src} alt="sally_style の苔テラリウム作品" width="600" height="600" loading="lazy" />
          </button>
        ))}
      </FadeContent>
      <a href={SHOPS[0].url} className="text-link" target="_blank" rel="noopener">
        Creemaでもっと見る <span aria-hidden="true">→</span>
      </a>

      {open >= 0 && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="作品の写真" onClick={() => setOpen(-1)}>
          <img src={WORKS[open]} alt="sally_style の苔テラリウム作品" onClick={e => e.stopPropagation()} />
          <button type="button" className="lightbox-close" aria-label="閉じる" onClick={() => setOpen(-1)}>×</button>
          <button type="button" className="lightbox-prev" aria-label="前の写真" onClick={e => { e.stopPropagation(); setOpen((open - 1 + WORKS.length) % WORKS.length); }}>‹</button>
          <button type="button" className="lightbox-next" aria-label="次の写真" onClick={e => { e.stopPropagation(); setOpen((open + 1) % WORKS.length); }}>›</button>
          <p className="lightbox-count">{open + 1} / {WORKS.length}</p>
        </div>
      )}
    </section>
  );
}
