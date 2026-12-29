import { useEffect, useState } from 'react';

// ページの切り替え（作品ページ、特定商取引法にもとづく表記など）。
// URLを変えるだけで、ページを読み直さずに表示を切り替える
export function navigate(to) {
  window.history.pushState(null, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'instant' });
}

export function usePath() {
  const [path, setPath] = useState(typeof window === 'undefined' ? '/' : window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  return path;
}

// サイトの中のページへのリンク。ふつうのクリックだけ横取りし、新しいタブで開くなどはそのまま
export function Link({ to, onClick, ...props }) {
  const handle = e => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={handle} {...props} />;
}
