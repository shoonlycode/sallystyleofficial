import { useEffect, useRef } from 'react';
import SectionTitle from './SectionTitle.jsx';
import { NOTES } from '../data.js';

// Instagram と note。note の記事は横にスワイプ（スクロール）して読む
export default function Journal() {
  const rowRef = useRef(null);

  useEffect(() => {
    // note の埋め込み用スクリプト（高さの自動調整など）
    const s = document.createElement('script');
    s.src = 'https://note.com/scripts/embed.js';
    s.async = true;
    s.charset = 'utf-8';
    document.body.appendChild(s);
    return () => s.remove();
  }, []);

  const move = dir => {
    const row = rowRef.current;
    const card = row?.firstElementChild;
    if (!row || !card) return;
    row.scrollBy({ left: dir * (card.getBoundingClientRect().width + 20), behavior: 'smooth' });
  };

  return (
    <section className="section journal" id="journal">
      <SectionTitle no="05" en="Journal" ja="Instagram と note" />
      <div className="journal-stack">
        <div className="journal-insta">
          <h3 className="journal-label">Instagram</h3>
          <iframe src="https://www.instagram.com/sally._style/embed" title="Instagram" className="insta-frame" loading="lazy" />
        </div>
        <div className="journal-note">
          <div className="journal-head">
            <h3 className="journal-label">note</h3>
            <div className="row-buttons">
              <button type="button" aria-label="前の記事へ" onClick={() => move(-1)}>‹</button>
              <button type="button" aria-label="次の記事へ" onClick={() => move(1)}>›</button>
            </div>
          </div>
          <div className="note-row" ref={rowRef}>
            {NOTES.map(([id, title]) => (
              <div key={id} className="note-card">
                <iframe className="note-embed" src={`https://note.com/embed/notes/${id}`} title={`note「${title}」`} height="400" loading="lazy" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
