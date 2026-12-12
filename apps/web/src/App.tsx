import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type LiveMode = "video" | "audio" | "gaming";

const liveModes: { id: LiveMode; title: string; detail: string; icon: string }[] = [
  { id: "video", title: "Video + Audio", detail: "Go LIVE with your camera and microphone.", icon: "▣" },
  { id: "audio", title: "Audio-only", detail: "Host a voice-first room for your community.", icon: "♫" },
  { id: "gaming", title: "Gaming", detail: "Broadcast gameplay with optional camera and mic.", icon: "⌘" }
];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedMode, setSelectedMode] = useState<LiveMode>("video");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function sendSignInLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin }
    });
    setMessage(error ? error.message : "Check your email for your secure sign-in link.");
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }

  const displayName =
    session?.user.user_metadata?.display_name ||
    session?.user.user_metadata?.full_name ||
    session?.user.email ||
    "Creator";

  if (!isSupabaseConfigured) {
    return (
      <main className="setup-page">
        <div className="brand"><span className="brand-mark">T</span><span>TIKORA</span></div>
        <section className="setup-card">
          <p className="eyebrow">WEB APPLICATION FOUNDATION</p>
          <h1>Your world.<br /><span>Your community.</span></h1>
          <p className="muted">The web app is in place. Connect a dedicated TIKORA Supabase project to enable secure sign-in.</p>
          <div className="setup-steps">
            <div><b>01</b><span>Create a dedicated TIKORA project in Supabase.</span></div>
            <div><b>02</b><span>Copy <code>.env.example</code> to <code>.env.local</code>.</span></div>
            <div><b>03</b><span>Set the project URL and publishable key, then restart Vite.</span></div>
          </div>
          <p className="warning">Do not connect this app to the existing Minglora project. Never put a Supabase secret key in a browser app.</p>
        </section>
        <footer>TIKORA · Original platform · Built for creators</footer>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="auth-page">
        <div className="auth-art">
          <div className="brand"><span className="brand-mark">T</span><span>TIKORA</span></div>
          <div className="hero-copy">
            <p className="eyebrow">CREATE · CONNECT · DISCOVER</p>
            <h1>Make your<br />moment <span>matter.</span></h1>
            <p>A place for your videos, your people and the things you love.</p>
          </div>
          <div className="orb orb-one" /><div className="orb orb-two" />
          <span className="art-caption">YOUR STAGE IS WAITING</span>
        </div>
        <section className="auth-panel">
          <div className="auth-form-wrap">
            <p className="eyebrow">WELCOME TO TIKORA</p>
            <h2>Sign in or create<br />your account</h2>
            <p className="muted">We'll email you a secure, one-time sign-in link.</p>
            <form onSubmit={sendSignInLink}>
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
              <button type="submit" disabled={busy}>{busy ? "Sending link…" : "Continue with email"}</button>
            </form>
            {message && <p className="form-message" role="status">{message}</p>}
            <p className="fine-print">By continuing, you agree to TIKORA's Terms of Service and Privacy Policy.</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-page">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">T</span><span>TIKORA</span></div>
        <div className="account"><span className="avatar">{String(displayName).slice(0, 1).toUpperCase()}</span><span>{displayName}</span><button className="signout" onClick={signOut}>Sign out</button></div>
      </header>
      <div className="app-layout">
        <aside className="sidebar">
          <p className="eyebrow">YOUR SPACE</p>
          {["For You", "Following", "Friends", "LIVE", "Discover", "Inbox", "Profile"].map(item =>
            <div className={item === "For You" ? "nav-item active" : "nav-item"} key={item}><span>{({ "For You": "⌂", Following: "♡", Friends: "◎", LIVE: "◉", Discover: "⌕", Inbox: "▤", Profile: "◌" } as Record<string, string>)[item]}</span>{item}</div>
          )}
          <div className="sidebar-note">TIKORA is being built in verified development phases. Features appear as their backend and app flows are completed.</div>
        </aside>
        <section className="workspace">
          <div className="welcome-row"><div><p className="eyebrow">YOUR CREATOR SPACE</p><h1>Welcome to TIKORA.</h1><p className="muted">Your account is signed in. Choose what you want to explore next.</p></div><div className="welcome-mark">T</div></div>
          <section className="live-section">
            <div className="section-heading"><div><p className="eyebrow">TIKORA LIVE</p><h2>Every way to go LIVE.</h2></div><span className="coming-label">LIVE EXPERIENCE IN DEVELOPMENT</span></div>
            <div className="mode-grid">
              {liveModes.map(mode => <button key={mode.id} className={selectedMode === mode.id ? "mode-card selected" : "mode-card"} onClick={() => setSelectedMode(mode.id)}>
                <span className="mode-icon">{mode.icon}</span><strong>{mode.title}</strong><span>{mode.detail}</span><i>{selectedMode === mode.id ? "Selected" : "Choose mode"}</i>
              </button>)}
            </div>
            <div className="mode-detail"><div><strong>{liveModes.find(mode => mode.id === selectedMode)?.title}</strong><p>Mode selection preview only. Starting a broadcast will be enabled after the authenticated LIVE API, role authorization and client media pipeline are implemented and tested.</p></div><span className="status-pill">Not connected</span></div>
          </section>
          <section className="roadmap">
            <p className="eyebrow">PLATFORM BUILD</p><h2>Built in connected parts.</h2>
            <div className="roadmap-grid"><div><b>01</b><strong>Identity</strong><span>Email sign-in foundation</span></div><div><b>02</b><strong>Social</strong><span>Profiles, follows and feeds</span></div><div><b>03</b><strong>Creator</strong><span>Publishing and studio tools</span></div><div><b>04</b><strong>LIVE</strong><span>Video, audio and gaming</span></div><div><b>05</b><strong>Commerce</strong><span>Gifts, shop and payments</span></div><div><b>06</b><strong>Trust</strong><span>Safety and moderation</span></div></div>
          </section>
          {message && <p className="form-message" role="status">{message}</p>}
        </section>
      </div>
    </main>
  );
}
