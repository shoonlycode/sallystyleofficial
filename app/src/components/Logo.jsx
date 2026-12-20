// 双葉のマーク（ロゴ）
export default function Logo({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 44 44" aria-hidden="true">
      <path d="M22 40V22" stroke="#8eb02d" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M22 24C22 15 15 9 5 9c0 10 7 15 17 15Z" fill="#8eb02d" />
      <path d="M22 20c0-8 6-13 16-13 0 9-6 13-16 13Z" fill="#b5cf5c" />
    </svg>
  );
}
