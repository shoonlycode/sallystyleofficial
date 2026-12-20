import { useEffect, useRef, useState } from 'react';

// 写真のまわりの黒い帯（スクリーンショットのような写真）を見つけて、切り取った写真を作る。
// 写真は同じサイトの /api/for-sale/photo/ から来るので、canvas で中身を読める
function trimDarkBorders(img) {
  const w = 64;
  const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  // ほぼ真っ黒な点だけでできている行・列かどうか
  const dark = (x, y) => {
    const k = (y * w + x) * 4;
    return Math.max(data[k], data[k + 1], data[k + 2]) < 24;
  };
  const rowDark = y => { let n = 0; for (let x = 0; x < w; x += 1) n += dark(x, y); return n >= w * 0.97; };
  const colDark = x => { let n = 0; for (let y = 0; y < h; y += 1) n += dark(x, y); return n >= h * 0.97; };
  let top = 0; while (top < h / 2 && rowDark(top)) top += 1;
  let bottom = h; while (bottom > h / 2 && rowDark(bottom - 1)) bottom -= 1;
  let left = 0; while (left < w / 2 && colDark(left)) left += 1;
  let right = w; while (right > w / 2 && colDark(right - 1)) right -= 1;
  // 帯が細いときは、そのままにする
  if (top + (h - bottom) < h * 0.06 && left + (w - right) < w * 0.06) return null;
  // 縮小したときのにじみを避けるため、1つ内側で切る
  const sx = ((left + (left ? 1 : 0)) / w) * img.naturalWidth;
  const sy = ((top + (top ? 1 : 0)) / h) * img.naturalHeight;
  const ex = ((right - (right < w ? 1 : 0)) / w) * img.naturalWidth;
  const ey = ((bottom - (bottom < h ? 1 : 0)) / h) * img.naturalHeight;
  const out = document.createElement('canvas');
  out.width = Math.round(ex - sx);
  out.height = Math.round(ey - sy);
  out.getContext('2d').drawImage(img, sx, sy, ex - sx, ey - sy, 0, 0, out.width, out.height);
  return new Promise(resolve => out.toBlob(blob => resolve(blob && URL.createObjectURL(blob)), 'image/jpeg', 0.9));
}

// 写真1枚。黒い帯は切り取り、写真は切らずに元の縦横の形のまま見せる。
// 読み込めたら、その写真の「横 ÷ 縦」を onRatio で知らせる
function Photo({ src, alt, onRatio }) {
  const [shown, setShown] = useState(src);
  const checked = useRef(false);
  const onLoad = async e => {
    const img = e.currentTarget;
    if (img.naturalWidth && img.naturalHeight) onRatio(img.naturalWidth / img.naturalHeight);
    if (checked.current) return;
    checked.current = true;
    try {
      const trimmed = await trimDarkBorders(img);
      if (trimmed) setShown(trimmed); // 切り取った写真が読み込まれると、もう一度 onLoad が来て形も直る
    } catch {
      // 読めないときは、元の写真のまま
    }
  };
  return (
    <img src={shown} alt={alt} loading="lazy" draggable="false" onLoad={onLoad}
      onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
  );
}

// 1つの作品の写真たち。指でスワイプ、または左右のボタン（パソコンだけ）で切り替える。
// スワイプはブラウザまかせにせず自分で動かすので、速さや写真の形に関係なく、1回で必ず1枚だけ進む。
// 枠の高さは、いま見ている写真の形に合わせて変わる
const SWIPE_DISTANCE = 40; // これだけ横に動かしたら、次の写真へ
const SWIPE_SPEED = 0.3; // 短くても、これより速く（px/ミリ秒）はらったら、次の写真へ

export default function SalePhotos({ photos, name }) {
  const frameRef = useRef(null);
  const drag = useRef(null); // 指を置いている間の情報
  const wheel = useRef({ sum: 0, locked: false, timer: 0 });
  const [index, setIndex] = useState(0);
  const [offset, setOffset] = useState(0); // 指についてくる分のずれ（px）
  const [dragging, setDragging] = useState(false);
  const [touched, setTouched] = useState(false); // 2枚目以降は、見ようとしてから読み込む
  const [ratios, setRatios] = useState({}); // 写真ごとの「横 ÷ 縦」
  const [width, setWidth] = useState(0);
  const count = photos.length;

  // 枠の横幅を測る（画面の大きさが変わったときも）
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const observer = new ResizeObserver(() => setWidth(frame.clientWidth));
    observer.observe(frame);
    setWidth(frame.clientWidth);
    return () => observer.disconnect();
  }, []);

  // ボタンは最後の次は最初へ戻る
  const go = i => {
    setTouched(true);
    setIndex((i + count) % count);
  };

  // スワイプは、両端で止まる（ぐるっと回らない）
  const step = dir => setIndex(i => Math.min(count - 1, Math.max(0, i + dir)));

  const onPointerDown = e => {
    if (count < 2 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    setTouched(true);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, horizontal: false };
  };

  const onPointerMove = e => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.horizontal) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return; // まだ縦か横か分からない／縦のスクロール
      d.horizontal = true;
      setDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    d.dx = dx;
    // 最初の写真より前・最後の写真より後ろへは、少しだけ動いて戻る
    const atEdge = (index === 0 && dx > 0) || (index === count - 1 && dx < 0);
    setOffset(atEdge ? dx / 3 : dx);
  };

  const onPointerEnd = e => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.horizontal) {
      const speed = d.dx / Math.max(1, e.timeStamp - d.t);
      if (d.dx <= -SWIPE_DISTANCE || (d.dx < -10 && speed < -SWIPE_SPEED)) step(1);
      else if (d.dx >= SWIPE_DISTANCE || (d.dx > 10 && speed > SWIPE_SPEED)) step(-1);
    }
    setDragging(false);
    setOffset(0);
  };

  // パソコンのトラックパッドで横にスクロールしたときも、1回で1枚だけ進む
  const onWheel = e => {
    if (count < 2 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const w = wheel.current;
    clearTimeout(w.timer);
    w.timer = setTimeout(() => { w.sum = 0; w.locked = false; }, 200); // 手を止めたら、次の1枚を受け付ける
    if (w.locked) return;
    w.sum += e.deltaX;
    if (Math.abs(w.sum) > 40) {
      setTouched(true);
      step(w.sum > 0 ? 1 : -1);
      w.locked = true;
    }
  };

  if (count === 0) return <div className="sale-photo" />;

  // 写真がまだ読み込めていないあいだは、正方形にしておく
  const ratio = ratios[photos[index]] || ratios[photos[0]] || 1;
  const height = width ? Math.round(width / ratio) : undefined;

  return (
    <div className="sale-photos">
      <div className="sale-photo" ref={frameRef} style={height ? { height } : undefined}
        aria-roledescription="carousel" aria-label={`${name}の写真`}>
        <div className={`sale-track${dragging ? ' dragging' : ''}`}
          style={{ transform: `translate3d(calc(${-index * 100}% + ${offset}px), 0, 0)` }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onWheel={onWheel}>
          {photos.map((src, i) => (
            <div className="sale-slide" key={src} aria-label={`${i + 1} / ${count}`} role="group" aria-hidden={i !== index}>
              {(i === 0 || touched || Math.abs(i - index) <= 1) && (
                <Photo src={src} alt={i === 0 ? name : `${name}（${i + 1}枚目）`}
                  onRatio={r => setRatios(prev => (prev[src] === r ? prev : { ...prev, [src]: r }))} />
              )}
            </div>
          ))}
        </div>
        {count > 1 && (
          <>
            <button type="button" className="sale-prev" aria-label="前の写真" onClick={() => go(index - 1)}>‹</button>
            <button type="button" className="sale-next" aria-label="次の写真" onClick={() => go(index + 1)}>›</button>
            <span className="sale-count" aria-hidden="true">{index + 1} / {count}</span>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="sale-dots" aria-hidden="true">
          {photos.map((src, i) => <span key={src} className={i === index ? 'on' : ''} />)}
        </div>
      )}
    </div>
  );
}
