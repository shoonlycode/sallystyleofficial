// 指（またはマウス・トラックパッド）で横にスワイプしたとき、1回で必ず1つだけ進めるための仕組み。
// 使う側は、動かす帯に handlers をつけ、offset（指についてくる分のずれ、px）を足して表示する。
// 帯には CSS で touch-action: pan-y をつける（縦のスクロールはブラウザにまかせる）
import { useRef, useState } from 'react';

const SWIPE_DISTANCE = 40; // これだけ横に動かしたら、次へ
const SWIPE_SPEED = 0.3; // 短くても、これより速く（px/ミリ秒）はらったら、次へ

export default function useSwipe({ step, atStart, atEnd }) {
  const drag = useRef(null); // 指を置いている間の情報
  const swiped = useRef(false); // 直前の操作がスワイプだったか（リンクを開かないようにする）
  const wheel = useRef({ sum: 0, locked: false, timer: 0 });
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = e => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    swiped.current = false;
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
      swiped.current = true;
      setDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    d.dx = dx;
    // 最初より前・最後より後ろへは、少しだけ動いて戻る
    setOffset((atStart && dx > 0) || (atEnd && dx < 0) ? dx / 3 : dx);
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

  // スワイプのあとに、下のリンクが開かないようにする
  const onClickCapture = e => {
    if (!swiped.current) return;
    swiped.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  // パソコンのトラックパッドで横にスクロールしたときも、1回で1つだけ進む
  const onWheel = e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const w = wheel.current;
    clearTimeout(w.timer);
    w.timer = setTimeout(() => { w.sum = 0; w.locked = false; }, 200); // 手を止めたら、次を受け付ける
    if (w.locked) return;
    w.sum += e.deltaX;
    if (Math.abs(w.sum) > 40) {
      step(w.sum > 0 ? 1 : -1);
      w.locked = true;
    }
  };

  return {
    offset,
    dragging,
    handlers: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onClickCapture, onWheel },
  };
}
