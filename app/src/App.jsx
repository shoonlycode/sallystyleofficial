import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import About from './components/About.jsx';
import Works from './components/Works.jsx';
import ForSale, { useForSale } from './components/ForSale.jsx';
import Shop from './components/Shop.jsx';
import Journal from './components/Journal.jsx';
import Footer from './components/Footer.jsx';

export default function App() {
  const forSale = useForSale();
  return (
    <>
      <Header hasForSale={Boolean(forSale && forSale.length)} />
      <main>
        <Hero />
        <About />
        <Works />
        <ForSale items={forSale} />
        <Shop />
        <Journal />
      </main>
      <Footer />
    </>
  );
}
