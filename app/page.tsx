import { ArrowDown, ArrowUpRight, MapPin } from "lucide-react";
import Opening from "./components/Opening";
import PortfolioSections from "./components/PortfolioSections";
import ScrollMotion from "./components/ScrollMotion";
import SiteHeader from "./components/SiteHeader";
import SculptureStage from "./components/SculptureStage";

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Opening />
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <section id="home" className="opening" aria-labelledby="hero-title">
          <div className="hero-frame">
            <div className="hero-light" aria-hidden="true" />
            <div className="hero-inner">
              <div className="hero-copy">
                <p className="hero-role">
                  <span aria-hidden="true" /> Quality engineer &amp; full-stack developer
                </p>
                <h1 id="hero-title">Chandhan<br /><em>Madapakula.</em></h1>
                <p className="hero-summary">
                  I build web applications and test the systems behind them.
                  Currently working with Playwright and AWS Glue at LTIMindtree.
                </p>
                <div className="hero-actions">
                  <a className="hero-primary" href="#projects">Selected work <ArrowDown size={16} /></a>
                  <a className="hero-secondary" href="#about">About me <ArrowUpRight size={15} /></a>
                </div>
              </div>
              <SculptureStage />
              <div className="hero-foot">
                <span><MapPin size={14} /> Bengaluru, India</span>
                <a href="#projects">Scroll to explore <ArrowDown size={14} /></a>
              </div>
            </div>
          </div>
        </section>
        <PortfolioSections />
      </main>
      <ScrollMotion />
    </>
  );
}
