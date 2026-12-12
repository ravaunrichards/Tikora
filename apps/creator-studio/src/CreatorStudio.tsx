import { useState } from "react";

const sections = [
  { id: "overview", title: "Overview", detail: "Your creator workspace at a glance." },
  { id: "content", title: "Content library", detail: "Review drafts and published content." },
  { id: "analytics", title: "Analytics", detail: "Connect verified performance data to see views, engagement and audience trends." },
  { id: "audience", title: "Audience insights", detail: "Audience reporting will appear when the analytics service is connected." },
  { id: "live", title: "LIVE studio", detail: "Prepare your LIVE production setup and check your stream connection." },
  { id: "monetization", title: "Monetization", detail: "Earnings and payout information must come from verified payment records." },
] as const;

export default function CreatorStudio() {
  const [active, setActive] = useState<(typeof sections)[number]["id"]>("overview");
  const current = sections.find((section) => section.id === active)!;

  return (
    <main className="studio-shell">
      <aside className="studio-sidebar">
        <a className="studio-brand" href="/" aria-label="TIKORA Creator Studio home"><span>T</span> TIKORA</a>
        <p className="studio-eyebrow">CREATOR WORKSPACE</p>
        <nav aria-label="Creator Studio">
          {sections.map((section) => (
            <button key={section.id} className={active === section.id ? "studio-nav active" : "studio-nav"} onClick={() => setActive(section.id)} aria-current={active === section.id ? "page" : undefined}>
              {section.title}
            </button>
          ))}
        </nav>
        <p className="studio-sidebar-note">Creator tools · Connected data only</p>
      </aside>
      <section className="studio-main">
        <header className="studio-header"><div><p className="studio-eyebrow">TIKORA / CREATOR STUDIO</p><h1>{current.title}</h1></div><span className="studio-status">Workspace preview</span></header>
        <article className="studio-panel">
          <p className="studio-kicker">CREATOR TOOLS</p>
          <h2>{current.title}</h2>
          <p>{current.detail}</p>
          <div className="studio-notice"><strong>Integration status</strong><span>This workspace is ready for authenticated service integration. No sample metrics or financial balances are displayed as real data.</span></div>
        </article>
      </section>
    </main>
  );
}
