import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import About from './components/About.jsx';
import Works from './components/Works.jsx';
import ForSale, { useForSale } from './components/ForSale.jsx';
import Shop from './components/Shop.jsx';
import Journal from './components/Journal.jsx';
import Footer from './components/Footer.jsx';
import ItemPage from './pages/ItemPage.jsx';
import { GuidePage, LegalPage, PrivacyPage } from './pages/TextPages.jsx';
import { usePath } from './router.jsx';

// URLごとに出すページ。どれにも当てはまらないURLはトップを出す
function Page({ path, forSale }) {
  const item = path.match(/^\/item\/([0-9a-f]{32})\/?$/);
  if (item) return <ItemPage id={item[1]} items={forSale} />;
  if (path === '/legal') return <LegalPage />;
  if (path === '/guide') return <GuidePage />;
  if (path === '/privacy') return <PrivacyPage />;
  return (
    <>
      <Hero />
      <About />
      <Works />
      <ForSale items={forSale} />
      <Shop />
      <Journal />
    </>
  );
}

export default function App() {
  const forSale = useForSale();
  const path = usePath();
  const isHome = !/^\/(item\/|legal|guide|privacy)/.test(path);
  return (
    <>
      <Header hasForSale={Boolean(forSale && forSale.length)} isHome={isHome} />
      <main>
        <Page path={path} forSale={forSale} />
      </main>
      <Footer />
    </>
  );
}
