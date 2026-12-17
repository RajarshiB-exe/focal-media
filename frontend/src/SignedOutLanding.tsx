import { ArrowUpRight, Camera, Download, Gamepad2, MessageCircle, Users } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import InstallHelpButton from './InstallHelpButton';
import './signed-out-landing.css';

export default function SignedOutLanding({ canInstall = false, onInstall }: { canInstall?: boolean; onInstall?: () => void }) {
  return (
    <main className="public-landing">
      <div className="landing-wrap">
        <header className="landing-header">
          <NavLink to="/" className="landing-brand" aria-label="Focal Media home">
            <span className="brand-mark"><span /></span>
            <span>focal<span className="brand-light">media</span></span>
          </NavLink>
          <nav className="landing-nav" aria-label="Account navigation">
            {canInstall ? <button type="button" className="install-btn landing-install" onClick={onInstall}><Download size={14}/>Install</button> : <InstallHelpButton className="landing-install"/>}
            <NavLink to="/login" className="landing-signin">Sign in</NavLink>
            <NavLink to="/register" className="primary landing-nav-join">Join with an invite <ArrowUpRight size={15} /></NavLink>
          </nav>
        </header>

        <section className="landing-hero">
          <div className="landing-copy">
            <div className="landing-eyebrow"><span className="live-dot" /> A PRIVATE SPACE FOR YOUR PEOPLE</div>
            <h1>Your people.<br /><span>In focus.</span></h1>
            <p>Focal Media is a little corner of the internet for the friends who make the everyday better. Catch up, share a moment, and play a quick game together.</p>
            <div className="landing-hero-actions">
              <NavLink to="/register" className="primary landing-join">Join with an invite <ArrowUpRight size={16} /></NavLink>
              <NavLink to="/login" className="landing-signin landing-hero-signin">Sign in</NavLink>
            </div>
            <p className="landing-invite-note"><Users size={15} /> Invitation required · Verify your email to join</p>
          </div>

          <div className="landing-visual" aria-hidden="true">
            <div className="landing-visual-glow" />
            <div className="landing-orbit landing-orbit-a" />
            <div className="landing-orbit landing-orbit-b" />
            <div className="landing-focus-mark"><span>f</span><i>✦</i></div>
            <div className="landing-feature-chip landing-chip-chat"><span><MessageCircle size={17} /></span><div><strong>Group chat</strong><small>One room for your circle</small></div></div>
            <div className="landing-feature-chip landing-chip-snaps"><span><Camera size={17} /></span><div><strong>Daily snaps</strong><small>Share the little moments</small></div></div>
            <div className="landing-feature-chip landing-chip-games"><span><Gamepad2 size={17} /></span><div><strong>Friendly games</strong><small>A little bragging rights</small></div></div>
            <div className="landing-visual-caption">Close friends. One shared space.</div>
          </div>
        </section>

        <section className="landing-invite-callout">
          <div><p className="eyebrow">INVITE ONLY</p><h2>Your circle starts with an invitation.</h2><p>Ask a Focal Media admin for a code, then verify your email to create your account.</p></div>
          <NavLink to="/register" className="primary landing-join">Join with an invite <ArrowUpRight size={16} /></NavLink>
        </section>

        <footer className="landing-footer"><span>Focal Media · A private friends community</span><NavLink to="/login">Already a member? Sign in <ArrowUpRight size={13} /></NavLink></footer>
      </div>
    </main>
  );
}
