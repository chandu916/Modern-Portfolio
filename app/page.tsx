import type { CSSProperties } from "react";
import systems from "./assets/systems.webp";
import Opening from "./components/Opening";
import PortfolioSections from "./components/PortfolioSections";
import ScrollMotion from "./components/ScrollMotion";
import SiteHeader from "./components/SiteHeader";
import TechnologyBar from "./components/TechnologyBar";

export default function Home() {
  const imagery = { "--systems-image": `url("${systems.src}")` } as CSSProperties;

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader />
      <main id="main" tabIndex={-1} style={imagery}>
        <Opening />
        <TechnologyBar />
        <PortfolioSections />
      </main>
      <ScrollMotion />
    </>
  );
}
