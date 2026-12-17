import { useState } from "react";
import { machines } from "./content/machines";

type Screen = "factory" | "power" | "management";

const navigation: { id: Screen; label: string; icon: string }[] = [
  { id: "factory", label: "Factory", icon: "▦" },
  { id: "power", label: "Power House", icon: "ϟ" },
  { id: "management", label: "Management", icon: "⌂" }
];

function App() {
  const [screen, setScreen] = useState<Screen>("factory");
  const [libraryOpen, setLibraryOpen] = useState(false);

  const currentTitle = navigation.find((item) => item.id === screen)?.label ?? "Factory";

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setScreen("factory")} aria-label="Go to factory workspace">
          <span className="brand-mark">N</span>
          <span className="brand-copy">
            <strong>NODEWORKS</strong>
            <small>INDUSTRIAL NETWORK</small>
          </span>
        </button>

        <div className="status-strip" aria-label="Factory status preview">
          <div className="status-item balance">
            <span className="status-icon">₡</span>
            <span><small>BALANCE</small><strong>10,000</strong></span>
          </div>
          <div className="status-item">
            <span className="status-icon power-icon">ϟ</span>
            <span><small>CONSUMPTION</small><strong>0 MW</strong></span>
          </div>
          <div className="status-item generation">
            <span className="status-icon">◉</span>
            <span><small>GENERATION</small><strong>0 MW</strong></span>
          </div>
          <span className="preview-label">PREVIEW</span>
        </div>

        <button className="mobile-menu" onClick={() => setLibraryOpen((open) => !open)} aria-label="Toggle machine library">☰</button>
      </header>

      <nav className="workspace-nav" aria-label="Main workspaces">
        {navigation.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${screen === item.id ? "active" : ""}`}
            onClick={() => { setScreen(item.id); setLibraryOpen(false); }}
            aria-current={screen === item.id ? "page" : undefined}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </button>
        ))}
        <div className="nav-spacer" />
        <span className="chapter-tag">CHAPTER 01 <b>·</b> FIRST LIGHT</span>
      </nav>

      {screen === "factory" ? (
        <section className="workspace">
          <div className={`machine-library ${libraryOpen ? "open" : ""}`}>
            <div className="panel-heading">
              <div><small className="eyebrow">BUILD</small><h2>Machine library</h2></div>
              <button className="icon-button" onClick={() => setLibraryOpen(false)} aria-label="Close machine library">×</button>
            </div>
            <div className="machine-list" aria-label="Available machine catalogue">
              <div className="catalogue-summary">
                <strong>{machines.length} machines</strong>
                <span>Starter catalogue · placement arrives in Phase 03</span>
              </div>
              {machines.map((machine) => (
                <article className="machine-card" key={machine.id}>
                  <div className="machine-card-top">
                    <strong>{machine.name}</strong>
                    <span className="machine-sector">{machine.sector}</span>
                  </div>
                  <p>{machine.description}</p>
                  <div className="machine-meta">
                    <span>LEVEL {String(machine.unlockLevel).padStart(2, "0")}</span>
                    <span>₡{machine.buildCost.toLocaleString("en-US")}</span>
                    <span>{machine.powerDemandMw} MW</span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="canvas-area">
            <div className="canvas-toolbar">
              <div className="canvas-title"><span className="live-dot" />{currentTitle}<span className="subtle-separator">/</span><span className="muted">Starter plot</span></div>
              <button className="primary-button" onClick={() => setLibraryOpen((open) => !open)}>
                <span>＋</span> Machine library
              </button>
            </div>
            <div className="factory-canvas" aria-label="Empty factory node canvas">
              <div className="canvas-empty">
                <div className="empty-grid-icon"><span>＋</span></div>
                <h1>Your factory starts here.</h1>
                <p>This is your production canvas. Machines, connections and automation will live here.</p>
                <button className="primary-button large" onClick={() => setLibraryOpen(true)}>Open machine library <span>→</span></button>
                <small>WORKSPACE FOUNDATION · SIMULATION NOT CONNECTED</small>
              </div>
              <div className="canvas-coordinates">PLOT A-01 <span>·</span> NODE CANVAS</div>
            </div>
          </div>
        </section>
      ) : screen === "power" ? (
        <section className="management-screen">
          <div className="screen-heading"><div><small className="eyebrow">FACTORY INFRASTRUCTURE</small><h1>Power House</h1><p>Central control for generation, storage and grid electricity.</p></div><span className="phase-pill">POWER SYSTEM · PLANNED</span></div>
          <div className="metric-grid">
            <Metric label="Generation" value="0 MW" detail="No generators connected" />
            <Metric label="Consumption" value="0 MW" detail="No active loads" />
            <Metric label="Battery storage" value="0 MWh" detail="No batteries installed" />
            <Metric label="Grid exchange" value="Offline" detail="Import and export not active" />
          </div>
          <div className="feature-panel"><span className="feature-icon">ϟ</span><div><h2>Factory-wide power control</h2><p>Place generation and storage equipment, connect electrical networks, then manage imports, exports, reserves and dispatch priorities here.</p></div></div>
          <p className="screen-footnote">This screen is a structural placeholder. Power simulation and grid trading will be implemented in the power infrastructure milestone.</p>
        </section>
      ) : (
        <section className="management-screen">
          <div className="screen-heading"><div><small className="eyebrow">SITE HEADQUARTERS</small><h1>Factory Management</h1><p>Review your industrial site, available space and operating performance.</p></div><span className="phase-pill">MANAGEMENT · PLANNED</span></div>
          <div className="metric-grid">
            <Metric label="Factory plot" value="Starter" detail="Starting industrial property" />
            <Metric label="Buildable space" value="—" detail="Capacity system not connected" />
            <Metric label="Available space" value="—" detail="No placement data yet" />
            <Metric label="Factory level" value="01" detail="First Light" />
          </div>
          <div className="feature-panel"><span className="feature-icon">⌂</span><div><h2>Expand your industrial site</h2><p>Future plot upgrades will increase buildable space while preserving every existing machine and connection.</p></div></div>
          <p className="screen-footnote">Expansion tiers, pricing, progression checks and purchase transactions will be implemented with the factory management and economy systems.</p>
        </section>
      )}

      <footer className="bottom-bar"><span>NODEWORKS <b>0.1.0 FOUNDATION</b></span><span>DESIGN BUILD <i>●</i></span></footer>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="metric-card"><small>{label}</small><strong>{value}</strong><span>{detail}</span></article>;
}

export default App;
