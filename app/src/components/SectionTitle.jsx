import BlurText from '../reactbits/BlurText.jsx';

// 見出し：番号＋大きな英字（ふわっと出る）＋日本語の小見出し
export default function SectionTitle({ no, en, ja, light = false }) {
  return (
    <header className={`section-title${light ? ' light' : ''}`}>
      <p className="section-no" aria-hidden="true">{no}</p>
      <BlurText text={en} className="section-en" animateBy="letters" delay={45} direction="bottom" distance={24} />
      <h2 className="section-ja">{ja}</h2>
    </header>
  );
}
