import { useEffect, useRef, useState } from 'react';
import SectionTitle from './SectionTitle.jsx';
import { NOTES } from '../data.js';
import useSwipe from '../useSwipe.js';

const GAP = 24; // 記事と記事の間（styles.css の .note-track の gap と同じ）

// Instagram と note。note の記事は横にスワイプ、または左右のボタンで1件ずつ動かす。
// 埋め込みの上では指の動きがサイトに届かないので、上に透明なリンクをかぶせてスワイプを受け取る（押すと note の記事が開く）
export default function Journal() {
  const rowRef = useRef(null);
  const [index, setIndex] = useState(0); // 左端に出ている記事
  const [layout, setLayout] = useState({ stride: 0, perView: 1 }); // 1件分の幅と、1度に見える件数
  const [near, setNear] = useState(false); // 欄が近づいたら、全部の記事を先に読み込む（動かしている途中で高さが変わらないように）

  useEffect(() => {
    // note の埋め込み用スクリプト（高さの自動調整など）
    const s = document.createElement('script');
    s.src = 'https://note.com/scripts/embed.js';
    s.async = true;
    s.charset = 'utf-8';
    document.body.appendChild(s);
    return () => s.remove();
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    const card = row.querySelector('.note-card');
    const measure = () => {
      const stride = card.offsetWidth + GAP;
      setLayout({ stride, perView: Math.max(1, Math.round((row.clientWidth + GAP) / stride)) });
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(row);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      seen.disconnect();
    }, { rootMargin: '1200px 0px' });
    seen.observe(row);
    return () => { resize.disconnect(); seen.disconnect(); };
  }, []);

  const last = NOTES.length - layout.perView;
  const shown = Math.min(index, last); // 画面の幅が変わって見える件数が増えたときも、はみ出さない
  const move = dir => setIndex(Math.min(last, Math.max(0, shown + dir)));
  const { offset, dragging, handlers } = useSwipe({ step: move, atStart: shown === 0, atEnd: shown === last });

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
            <div className={`note-track${dragging ? ' dragging' : ''}`}
              style={{ transform: `translate3d(${offset - shown * layout.stride}px, 0, 0)` }} {...handlers}>
              {NOTES.map(([id, title], i) => (
                <div key={id} className="note-card">
                  <iframe className="note-embed" src={`https://note.com/embed/notes/${id}`} title={`note「${title}」`} height="400"
                    loading={near ? 'eager' : 'lazy'} tabIndex={-1} />
                  <a className="note-link" href={`https://note.com/sally720/n/${id}`} target="_blank" rel="noopener" draggable="false"
                    aria-label={`note の記事「${title}」を読む`}
                    onFocus={() => { if (i < shown || i >= shown + layout.perView) setIndex(Math.min(i, last)); }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
