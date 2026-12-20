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

// 1つの作品の写真たち。横にスワイプ、または左右のボタン（パソコンだけ）で切り替える。
// 枠の高さは、いま見ている写真の形に合わせて変わる
export default function SalePhotos({ photos, name }) {
  const trackRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [touched, setTouched] = useState(false); // 2枚目以降は、見ようとしてから読み込む
  const [ratios, setRatios] = useState({}); // 写真ごとの「横 ÷ 縦」
  const [width, setWidth] = useState(0);
  const count = photos.length;

  // 枠の横幅を測る（画面の大きさが変わったときも）
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const observer = new ResizeObserver(() => setWidth(track.clientWidth));
    observer.observe(track);
    setWidth(track.clientWidth);
    return () => observer.disconnect();
  }, []);

  const go = i => {
    const track = trackRef.current;
    if (!track) return;
    setTouched(true);
    const next = (i + count) % count;
    track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' });
  };

  const onScroll = e => {
    const track = e.currentTarget;
    setTouched(true);
    setIndex(Math.min(count - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
  };

  if (count === 0) return <div className="sale-photo" />;

  // 写真がまだ読み込めていないあいだは、正方形にしておく
  const ratio = ratios[photos[index]] || ratios[photos[0]] || 1;
  const height = width ? Math.round(width / ratio) : undefined;

  return (
    <div className="sale-photos">
      <div className="sale-photo" style={height ? { height } : undefined}
        aria-roledescription="carousel" aria-label={`${name}の写真`}>
        <div className="sale-track" ref={trackRef} onScroll={count > 1 ? onScroll : undefined}>
          {photos.map((src, i) => (
            <div className="sale-slide" key={src} aria-label={`${i + 1} / ${count}`} role="group">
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
