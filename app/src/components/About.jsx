import FadeContent from '../reactbits/FadeContent.jsx';
import SectionTitle from './SectionTitle.jsx';

// サイトの紹介（文は今までのサイトの説明文から）
export default function About() {
  return (
    <section className="section about" id="about">
      <SectionTitle no="01" en="About" ja="sally_style について" />
      <div className="about-body">
        <FadeContent blur duration={1.2} className="about-lead">
          <p>
            <span className="phrase">ガラスの器に、</span>
            <span className="phrase">苔やシダ、</span><span className="phrase">流木、</span><span className="phrase">化石を閉じこめた、</span>
            <span className="phrase">世界にひとつの</span><span className="phrase">小さな自然。</span>
          </p>
        </FadeContent>
        <FadeContent blur duration={1.2} delay={0.2} className="about-text">
          <p>
            苔テラリウム作家 sally_style の作品紹介サイトです。
            作品は Creema・minne・メルカリ・Yahoo!オークションで販売しています。
          </p>
        </FadeContent>
      </div>
    </section>
  );
}
