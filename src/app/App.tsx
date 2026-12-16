import { useState, type ReactNode } from "react";
import { INDUSTRIES } from "../content/industries";
import { RESOURCES } from "../content/resources";
import "./app.css";

type Panel = "workspace" | "research" | "contracts";

export default function App() {
  const [panel, setPanel] = useState<Panel>("workspace");
  const [selectedIndustry, setSelectedIndustry] = useState(INDUSTRIES[0].id);

  const industry = INDUSTRIES.find((item) => item.id === selectedIndustry) ?? INDUSTRIES[0];

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="NODEWORKS home">
          <span className="brand-mark">N</span>
          <span>NODE<span className="brand-accent">WORKS</span></span>
        </a>
        <div className="topbar-center"><span className="status-dot" /> FOUNDATION BUILD <span className="version">v0.1.0</span></div>
        <div className="topbar-right"><span className="credits-label">CREDITS</span><strong>5,000</strong><button className="avatar" aria-label="Player profile">P</button></div>
      </header>

      <section className="metrics">
        <Metric label="CORPORATION" value="New venture" detail="Level 01" />
        <Metric label="PRODUCTION" value="Offline" detail="No active networks" />
        <Metric label="POWER" value="0 MW" detail="No generators connected" />
        <Metric label="RESEARCH" value="0 / 15" detail="Foundation technologies" />
      </section>

      <nav className="main-nav" aria-label="Main navigation">
        <NavButton active={panel === "workspace"} onClick={() => setPanel("workspace")}>⌘ Workspace</NavButton>
        <NavButton active={panel === "research"} onClick={() => setPanel("research")}>⌁ Research</NavButton>
        <NavButton active={panel === "contracts"} onClick={() => setPanel("contracts")}>▤ Contracts</NavButton>
      </nav>

      <section className="content">
        <aside className="sidebar">
          <div className="section-heading"><span>INDUSTRIES</span><span className="muted-count">{INDUSTRIES.length}</span></div>
          {INDUSTRIES.map((item) => (
            <button key={item.id} className={`industry-item ${selectedIndustry === item.id ? "selected" : ""}`} onClick={() => setSelectedIndustry(item.id)}>
              <span className="industry-icon">{item.icon}</span>
              <span className="industry-copy"><strong>{item.name}</strong><small>{item.description}</small></span>
              <span className="industry-arrow">›</span>
            </button>
          ))}
          <div className="sidebar-note"><span className="note-icon">✳</span><div><strong>Built to expand</strong><p>Industries share resources, machines and intermediate products.</p></div></div>
        </aside>

        <section className="main-panel">
          {panel === "workspace" && <Workspace industry={industry} />}
          {panel === "research" && <Placeholder title="Research laboratory" description="Unlock production technologies, advanced machines and automation capabilities." />}
          {panel === "contracts" && <Placeholder title="Industrial contracts" description="Accept supply orders and production targets from external customers." />}
        </section>
      </section>

      <footer className="footer"><span>NODEWORKS INDUSTRIAL NETWORK SIMULATOR</span><span>LOCAL FOUNDATION BUILD · GAMEPLAY SYSTEMS IN DEVELOPMENT</span></footer>
    </main>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function NavButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button className={`nav-button ${active ? "active" : ""}`} onClick={onClick}>{children}</button>;
}

function Workspace({ industry }: { industry: (typeof INDUSTRIES)[number] }) {
  return (
    <div className="workspace-view">
      <div className="panel-title-row">
        <div><div className="eyebrow">CORPORATION / NETWORK DESIGN</div><h1>Industrial workspace</h1><p>Design interconnected production systems across multiple industries.</p></div>
        <div className="workspace-actions"><button className="secondary-button" disabled>Import blueprint</button><button className="primary-button" disabled>＋ Add node</button></div>
      </div>
      <div className="canvas-frame">
        <div className="canvas-grid" />
        <div className="canvas-empty">
          <div className="empty-symbol">⌘</div>
          <h2>Your industrial network starts here</h2>
          <p>The node canvas is the next milestone. It will support movable machine windows, ports, connections, zoom, pan and optional grid snapping.</p>
          <span className="coming-soon">WORKSPACE ENGINE · IN DEVELOPMENT</span>
        </div>
        <div className="canvas-zoom"><button disabled>−</button><span>100%</span><button disabled>＋</button></div>
        <div className="canvas-coordinate">X: 000 · Y: 000</div>
      </div>
      <div className="industry-detail">
        <div><span className="eyebrow">SELECTED INDUSTRY</span><h3>{industry.icon} {industry.name}</h3><p>{industry.description}</p></div>
        <div className="resource-chips">{industry.resourceIds.map((id) => { const resource = RESOURCES.find((item) => item.id === id); return resource ? <span key={id} className="resource-chip">{resource.name}</span> : null; })}</div>
      </div>
    </div>
  );
}

function Placeholder({ title, description }: { title: string; description: string }) {
  return <div className="placeholder-panel"><span className="placeholder-icon">◈</span><h1>{title}</h1><p>{description}</p><span className="coming-soon">PLANNED FOR A FUTURE MILESTONE</span></div>;
}
