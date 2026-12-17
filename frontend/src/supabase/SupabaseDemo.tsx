import { FormEvent, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { ArrowLeft, ArrowUpRight, Download, Home, LogOut, MessageCircle, Moon, Puzzle, Send, Sparkles, Sun, UserRound, Users } from 'lucide-react';
import { api, webSocketUrl } from '../lib/api';
import { getDailyPuzzle, readPuzzleProgress } from './puzzleData';
import type { CommunitySection } from './CommunityDashboard';

const CommunityDashboard = lazy(() => import('./CommunityDashboard').then((module) => ({ default: module.CommunityDashboard })));
const DailyPuzzle = lazy(() => import('./DailyPuzzle').then((module) => ({ default: module.DailyPuzzle })));

type Profile = { id: string; username: string; display_name: string; bio: string | null; created_at: string };
type Message = { id: string; user_id: string; username?: string; display_name?: string; body: string; created_at: string };
type Session = { user: { id: string; email?: string; user_metadata?: { display_name?: string; username?: string } } };
const sectionNames: Record<CommunitySection, string> = { home: 'Home', chat: 'Group chat', puzzles: 'Daily puzzles', profile: 'Profile' };
const navItems: { id: CommunitySection; icon: typeof Home; label: string }[] = [
  { id: 'home', icon: Home, label: 'Home' }, { id: 'chat', icon: MessageCircle, label: 'Chat' },
  { id: 'puzzles', icon: Puzzle, label: 'Daily puzzles' }, { id: 'profile', icon: UserRound, label: 'Profile' },
];

function mapProfile(member: any): Profile {
  return {
    id: String(member.id),
    username: String(member.username || 'member'),
    display_name: String(member.displayName || member.display_name || member.username || 'Member'),
    bio: member.bio || null,
    created_at: String(member.joinedAt || member.createdAt || member.created_at || ''),
  };
}

function mapMessage(message: any, people: Profile[]): Message {
  const senderId = String(message.senderId || message.user_id || people.find((person) => person.username === message.username)?.id || '');
  const sender = people.find((person) => person.id === senderId) || people.find((person) => person.username === message.username);
  return {
    id: String(message.id),
    user_id: senderId,
    username: message.username || sender?.username,
    display_name: message.displayName || message.display_name || sender?.display_name,
    body: String(message.body || ''),
    created_at: String(message.createdAt || message.created_at || new Date().toISOString()),
  };
}

function PortfolioFooter() {
  return <footer className="demo-footer">Built by <a href="https://www.linkedin.com/in/rajarshi-bagchi-765477220" target="_blank" rel="noopener noreferrer">Rajarshi Bagchi</a></footer>;
}

function authErrorMessage(error: unknown) {
  if (error instanceof TypeError && /load failed|failed to fetch|networkerror/i.test(error.message)) {
    return 'Could not reach Focal Media. Check your connection to the community server and try again.';
  }
  return error instanceof Error ? error.message : 'Authentication failed.';
}

export function isExpectedLoggedOutSession(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  return /401|403|unauthorized|authentication required/i.test(message);
}

export default function SupabaseDemo() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showAuth, setShowAuth] = useState(() => /\/(verify|reset-password)$/.test(window.location.pathname));
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [forgotMode, setForgotMode] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [email, setEmail] = useState('');
  const [invitationCode, setInvitationCode] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatStatus, setChatStatus] = useState('Connecting');
  const [draft, setDraft] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [section, setSection] = useState<CommunitySection>('home');
  const [profileEdit, setProfileEdit] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [installPrompt, setInstallPrompt] = useState<(() => Promise<void>) | null>(null);
  const messageList = useRef<HTMLDivElement>(null);
  const chatClient = useRef<Client | null>(null);
  const shouldAutoScroll = useRef(true);
  const profileById = useMemo(() => new Map(profiles.map((item) => [item.id, item])), [profiles]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    const path = window.location.pathname;
    const token = new URLSearchParams(window.location.search).get('token') || '';
    const isResetLink = path.endsWith('/reset-password');
    const isVerificationLink = path.endsWith('/verify');
    if (isResetLink) { setResetToken(token); setRecoveryMode(true); }
    const restoreSession = api.me().then((member: any) => {
      if (!active) return;
      setProfile(mapProfile(member));
      setSession({ user: { id: String(member.id), user_metadata: { display_name: member.displayName, username: member.username } } });
    }).catch((caught: unknown) => {
      const message = authErrorMessage(caught);
      if (active && !isExpectedLoggedOutSession(caught)) setError(message);
    });
    const verifyEmail = isVerificationLink && token
      ? api.verifyEmail(token).then((result: any) => {
          if (!active) return;
          setMode('login');
          setNotice(result.message || 'Email verified. You can now log in.');
          window.history.replaceState({}, '', window.location.pathname);
        }).catch((caught: unknown) => { if (active) setError(authErrorMessage(caught)); })
      : Promise.resolve();
    void Promise.all([restoreSession, verifyEmail]).finally(() => { if (active) setAuthReady(true); });
    const captureInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(() => (event as Event & { prompt: () => Promise<void> }).prompt.bind(event));
    };
    window.addEventListener('beforeinstallprompt', captureInstall);
    return () => { active = false; window.removeEventListener('beforeinstallprompt', captureInstall); };
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateHeight = () => document.documentElement.style.setProperty('--app-height', `${viewport.height}px`);
    updateHeight(); viewport.addEventListener('resize', updateHeight); viewport.addEventListener('scroll', updateHeight);
    return () => { viewport.removeEventListener('resize', updateHeight); viewport.removeEventListener('scroll', updateHeight); };
  }, []);

  useEffect(() => {
    if (!session?.user) { setProfile(null); setProfiles([]); return; }
    let active = true;
    void Promise.all([
      api.profile(),
      api.dashboard(),
    ]).then(([profileResult, dashboard]: [any, any]) => {
      if (!active) return;
      setProfile(mapProfile(profileResult));
      setProfiles((dashboard.members || []).map(mapProfile));
    }).catch((caught: unknown) => { if (active) setError(authErrorMessage(caught)); });
    return () => { active = false; };
  }, [session?.user.id]);

  useEffect(() => {
    if (!session?.user || section !== 'chat') return;
    let active = true;
    setChatStatus('Connecting');
    const client = new Client({
      brokerURL: webSocketUrl(),
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        if (!active) return;
        setChatStatus('Connected');
        client.subscribe('/topic/group-chat', (frame) => {
          try {
            const next = mapMessage(JSON.parse(frame.body), profiles);
            setMessages((current) => current.some((message) => message.id === next.id) ? current : [...current, next].slice(-100));
          } catch { setError('Received an unreadable chat update.'); }
        });
        void api.chatHistory(0).then((result: any) => {
          if (!active) return;
          const history = (result.items || []).slice().reverse().map((message: any) => mapMessage(message, profiles));
          setMessages((current) => {
            const byId = new Map<string, Message>();
            for (const message of [...history, ...current]) byId.set(message.id, message);
            return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-100);
          });
        }).catch((caught: unknown) => { if (active) setError(authErrorMessage(caught)); });
      },
      onWebSocketClose: () => { if (active) setChatStatus('Reconnecting'); },
      onStompError: () => { if (active) { setChatStatus('Reconnect required'); setError('Live chat connection failed. Please try again.'); } },
    });
    chatClient.current = client;
    client.activate();
    return () => { active = false; chatClient.current = null; void client.deactivate(); };
  }, [session?.user.id, section, profiles]);

  useEffect(() => { if (section === 'chat' && shouldAutoScroll.current) messageList.current?.scrollTo({ top: messageList.current.scrollHeight, behavior: 'smooth' }); }, [messages, section]);

  async function authenticate(event: FormEvent) {
    event.preventDefault();
    setAuthBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'signup') {
        const cleanUsername = username.trim().toLowerCase();
        if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) throw new Error('Username must be 3–24 letters, numbers, or underscores.');
        if (password.length < 10) throw new Error('Use at least 10 characters for your password.');
        if (!invitationCode.trim()) throw new Error('Enter your invitation code to continue.');
        const invitation: any = await api.validateInvite(invitationCode.trim());
        if (!invitation.valid) throw new Error(invitation.message || 'Invitation code is invalid or expired.');
        const registered: any = await api.register({
          invitationCode: invitationCode.trim(),
          email: email.trim(),
          username: cleanUsername,
          displayName: displayName.trim() || cleanUsername,
          password,
        });
        setPendingVerificationEmail(email.trim());
        setMode('login');
        setPassword('');
        setNotice(registered.emailSent
          ? 'Account created. Check your email and verify your address before logging in.'
          : 'Account created, but the verification email could not be sent. Try resending it after checking the mail setup.');
      } else {
        const member: any = await api.login({ email: email.trim(), password });
        setSession({ user: { id: String(member.id), email: email.trim(), user_metadata: { display_name: member.displayName, username: member.username } } });
        setProfile(mapProfile(member));
        setPendingVerificationEmail('');
      }
    } catch (caught) {
      const message = authErrorMessage(caught);
      setError(message);
      if (/verify your email/i.test(message)) setPendingVerificationEmail(email.trim());
    }
    finally { setAuthBusy(false); }
  }

  async function requestPasswordReset(event: FormEvent) {
    event.preventDefault();
    setAuthBusy(true); setError(''); setNotice('');
    try {
      const result: any = await api.forgotPassword(email.trim());
      setNotice(result.message || 'If that address belongs to an active member, a password reset link has been sent. Check your inbox.');
    } catch (caught) { setError(authErrorMessage(caught)); }
    finally { setAuthBusy(false); }
  }

  async function updatePassword(event: FormEvent) {
    event.preventDefault();
    if (!resetToken) { setError('This reset link is missing or invalid. Request a new password reset link.'); return; }
    if (newPassword.length < 10) { setError('Use at least 10 characters for your new password.'); return; }
    if (newPassword !== confirmPassword) { setError('The passwords do not match.'); return; }
    setAuthBusy(true); setError(''); setNotice('');
    try {
      const result: any = await api.resetPassword(resetToken, newPassword);
      setRecoveryMode(false); setResetToken(''); setNewPassword(''); setConfirmPassword(''); setMode('login');
      window.history.replaceState({}, '', '/');
      setNotice(result.message || 'Password updated. You can now sign in.');
    } catch (caught) { setError(authErrorMessage(caught)); }
    finally { setAuthBusy(false); }
  }

  async function resendVerification() {
    if (!pendingVerificationEmail || authBusy) return;
    setAuthBusy(true); setError(''); setNotice('');
    try {
      const result: any = await api.resendVerification(pendingVerificationEmail);
      setNotice(result.message || 'If the account needs verification, a new link has been sent.');
    } catch (caught) { setError(authErrorMessage(caught)); }
    finally { setAuthBusy(false); }
  }

  async function signOut() {
    try {
      await api.logout();
      setSession(null); setProfile(null); setProfiles([]); setMessages([]); setSection('home');
    } catch (caught) { setError(authErrorMessage(caught)); }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault(); const body = draft.trim();
    if (!session || !body || sending) return;
    setSending(true); setError(''); setDraft('');
    try {
      const saved: any = await api.sendChat(body);
      const next = mapMessage(saved, profiles);
      setMessages((current) => current.some((message) => message.id === next.id) ? current : [...current, next].slice(-100));
    } catch (caught) { setDraft(body); setError(authErrorMessage(caught)); }
    finally { setSending(false); }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!session || !profile || saving) return;
    const form = new FormData(event.currentTarget);
    const display_name = String(form.get('display_name')).trim();
    const bio = String(form.get('bio')).trim();
    if (display_name.length < 2 || display_name.length > 80) { setError('Display name must be between 2 and 80 characters.'); return; }
    if (bio.length > 500) { setError('Bio must be 500 characters or fewer.'); return; }
    setSaving(true); setError('');
    try {
      const result = mapProfile(await api.updateProfile({ displayName: display_name, bio }));
      setProfile(result);
      setProfiles((current) => current.map((item) => item.id === result.id ? result : item));
      setProfileEdit(false); setNotice('Profile saved.');
    } catch (caught) { setError(authErrorMessage(caught)); }
    finally { setSaving(false); }
  }

  function openAuth(nextMode: 'login' | 'signup') {
    setMode(nextMode);
    setForgotMode(false);
    setError('');
    setNotice('');
    setShowAuth(true);
  }

  function returnToLanding() {
    setShowAuth(false);
    setForgotMode(false);
    setError('');
    setNotice('');
    window.history.replaceState({}, '', '/');
  }

  if (!authReady) return <main className="demo-config"><div className="loading-card">Restoring your session…</div></main>;

  if (recoveryMode) return <main className="demo-auth-shell"><section className="demo-auth-brand"><Brand /></section><section className="demo-auth-panel"><div className="demo-auth-card"><div className="demo-mobile-brand"><Brand /></div><p className="demo-kicker">ACCOUNT RECOVERY</p><h2>Choose a new password</h2><p className="demo-auth-sub">Set a password you have not used for another account.</p><form className="demo-form" onSubmit={updatePassword}><label>New password<input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={10} required /></label><label>Confirm new password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={10} required /></label>{error && <p className="demo-error" role="alert">{error}</p>}{notice && <p className="demo-success" role="status">{notice}</p>}<button className="demo-primary" disabled={authBusy}>{authBusy ? 'Updating…' : 'Update password'}</button></form><PortfolioFooter /></div></section></main>;

  if (!session && !showAuth) return <main className="demo-landing">
    <div className="demo-landing-shell">
      <header className="demo-landing-nav"><Brand /><div className="demo-landing-nav-actions"><button className="demo-landing-signin" onClick={() => openAuth('login')}>Sign in</button><button className="demo-landing-join" onClick={() => openAuth('signup')}>Join with an invite <ArrowUpRight size={16} /></button></div></header>
      <section className="demo-landing-hero">
        <div className="demo-landing-copy"><div className="demo-landing-eyebrow"><span className="demo-live-dot" /> A PRIVATE SPACE FOR YOUR PEOPLE</div><h1>Good friends.<br />Good <em>company.</em></h1><p>Focal Media brings your group chat, member profiles, and a daily puzzle into one easy place to come back to.</p><div className="demo-landing-cta"><button className="demo-landing-join" onClick={() => openAuth('signup')}>Join with an invite <ArrowUpRight size={17} /></button><button className="demo-landing-signin" onClick={() => openAuth('login')}>Sign in <ArrowUpRight size={15} /></button></div><div className="demo-landing-assurance"><Users size={15} /><span>For a small circle · Invitation and verified email required</span></div></div>
        <div className="demo-landing-art" aria-hidden="true"><div className="landing-art-orbit landing-orbit-one" /><div className="landing-art-orbit landing-orbit-two" /><div className="landing-art-core"><span className="landing-art-mark">f</span><span className="landing-art-spark">✦</span></div><div className="landing-float landing-float-chat"><span><MessageCircle size={17} /></span><div><strong>One group chat</strong><small>Pick up where you left off</small></div></div><div className="landing-float landing-float-puzzle"><span><Puzzle size={17} /></span><div><strong>A little daily ritual</strong><small>Today’s puzzle is waiting</small></div></div><div className="landing-art-caption">A closer kind of social</div></div>
      </section>
      <section className="demo-landing-features" id="features"><div className="landing-section-heading"><p className="demo-kicker">MADE FOR YOUR CIRCLE</p><h2>The little things that keep you close.</h2></div><div className="landing-feature-grid"><article className="landing-feature-card"><span><MessageCircle size={19} /></span><h3>One room to catch up</h3><p>A shared group chat keeps the conversation with the people who matter.</p></article><article className="landing-feature-card"><span><Users size={19} /></span><h3>Know your people</h3><p>Simple member profiles make it easy to see who’s in your circle.</p></article><article className="landing-feature-card"><span><Puzzle size={19} /></span><h3>A fresh daily puzzle</h3><p>Take a small pause, solve today’s challenge, and keep your streak going.</p></article></div></section>
      <section className="demo-landing-invite"><div><p className="demo-kicker">A SMALL COMMUNITY BY DESIGN</p><h2>Your place is one invite away.</h2><p>Join with a code from a Focal Media admin, then verify your email to enter.</p></div><button className="demo-landing-join" onClick={() => openAuth('signup')}>Join with an invite <ArrowUpRight size={16} /></button></section>
      {error && <p className="demo-landing-error" role="alert">{error}</p>}
      <footer className="demo-landing-footer"><span>Focal Media · Portfolio community test</span><PortfolioFooter /></footer>
    </div>
  </main>;

  if (!session) return <main className="demo-auth-shell">
    <section className="demo-auth-brand"><Brand /><div className="demo-auth-copy"><div className="demo-pill"><Sparkles size={14} /> PORTFOLIO COMMUNITY DEMO</div><h1>A quieter place<br />to <em>catch up.</em></h1><p>Focal Media is a small social space for conversations, profiles, and the moments in between.</p></div><div className="demo-auth-foot">Invite-only test · Spring Boot and MySQL</div></section>
    <section className="demo-auth-panel"><div className="demo-auth-card"><div className="demo-mobile-brand"><Brand /></div><button type="button" className="auth-return-link" onClick={returnToLanding}><ArrowLeft size={14} /> Back to Focal Media</button><p className="demo-kicker">YOUR COMMUNITY, IN FOCUS</p><h2>{forgotMode ? 'Reset your password' : mode === 'signup' ? 'Join the demo' : 'Welcome back'}</h2><p className="demo-auth-sub">{forgotMode ? 'We will send a secure reset link if the account exists.' : mode === 'signup' ? 'Create an account to enter the shared community room.' : 'Sign in to continue to your community.'}</p>
      <div className="demo-notice"><Sparkles size={15} /><span>Invite-only test community. Verified members can see the shared profiles and group chat.</span></div>
      {forgotMode ? <form onSubmit={requestPasswordReset} className="demo-form"><label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></label>{error && <p className="demo-error" role="alert">{error}</p>}{notice && <p className="demo-success" role="status">{notice}</p>}<button className="demo-primary" disabled={authBusy}>{authBusy ? 'Sending…' : 'Send reset link'}</button><button type="button" className="auth-back-link" onClick={() => { setForgotMode(false); setError(''); setNotice(''); }}><ArrowLeft size={14} />Back to login</button></form>
        : <form onSubmit={authenticate} className="demo-form">
          {mode === 'signup' && <><label>Invitation code<input autoComplete="off" value={invitationCode} onChange={(e) => setInvitationCode(e.target.value)} placeholder="Enter your invite code" required /></label><label>Display name<input autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="How friends know you" maxLength={50} required /></label><label>Username<input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="your_handle" minLength={3} maxLength={24} required /></label></>}
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
          <label>Password<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} minLength={mode === 'signup' ? 10 : undefined} placeholder={mode === 'signup' ? 'At least 10 characters' : 'Your password'} required /></label>
          {mode === 'login' && <button type="button" className="forgot-link" onClick={() => { setForgotMode(true); setError(''); setNotice(''); }}>Forgot password?</button>}
          {error && <p className="demo-error" role="alert">{error}</p>}{notice && <p className="demo-success" role="status">{notice}</p>}
          {pendingVerificationEmail && mode === 'login' && <button type="button" className="auth-back-link" onClick={() => void resendVerification()} disabled={authBusy}>{authBusy ? 'Sending…' : 'Resend verification email'}</button>}
          <button className="demo-primary" disabled={authBusy}>{authBusy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'} <span>↗</span></button>
        </form>}
      {!forgotMode && <p className="demo-switch">
        {mode === 'signup' ? 'Already have an account?' : 'New to the community?'}{' '}
        <button type="button" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError(''); setNotice(''); }}>
          {mode === 'signup' ? 'Log in' : 'Sign up'}
        </button>
      </p>}
      {!forgotMode && mode === 'login' && <p className="demo-legal">SMS sign-in is unavailable in this test.</p>}
      {!forgotMode && <p className="demo-legal">Invitation required · Email verification required · Payments disabled for this test</p>}<PortfolioFooter />
    </div></section>
  </main>;

  const memberName = String(profile?.display_name || session.user.user_metadata?.display_name || session.user.email?.split('@')[0] || 'Member');
  const initials = memberName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const puzzleDone = readPuzzleProgress(session.user.id).completedDays.includes(getDailyPuzzle().day);
  return <div className="demo-app">
    <aside className="demo-sidebar"><Brand /><div className="demo-workspace"><span className="demo-workspace-icon">F</span><div><strong>Friend group</strong><small>Community test</small></div><span className="demo-live-dot" /></div><p className="demo-nav-label">COMMUNITY</p><nav>{navItems.map(({ id, icon: Icon, label }) => <button key={id} className={`demo-nav-item ${section === id ? 'active' : ''}`} onClick={() => { setSection(id); setError(''); setNotice(''); }}><Icon size={17} />{label}</button>)}</nav><div className="demo-sidebar-note"><Users size={16} /><strong>{profiles.length} members</strong><p>Invite-only group for verified members.</p></div><div className="demo-sidebar-bottom"><div className="demo-user"><span className="demo-avatar">{initials}</span><div><strong>{memberName}</strong><small>@{profile?.username || 'member'}</small></div><button aria-label="Log out" title="Log out" onClick={() => void signOut()}><LogOut size={16} /></button></div></div></aside>
    <main className="demo-main"><header className="demo-header"><div><span>Focal Media</span><b>/</b><strong>{sectionNames[section]}</strong></div><div className="demo-header-actions"><button className="demo-icon-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>{installPrompt && <button className="demo-install" onClick={() => void installPrompt()}><Download size={15} />Install</button>}<button className="demo-profile-shortcut" onClick={() => setSection('profile')}><span className="demo-avatar small">{initials}</span><span>{memberName}</span></button></div></header>
      <section className={`demo-content ${section === 'chat' ? 'chat-content' : ''}`}>
        {error && <p className="demo-inline-error" role="alert">{error}</p>}{notice && <p className="demo-inline-success" role="status">{notice}</p>}
        {section === 'home' && <Suspense fallback={<div className="loading-card">Loading your dashboard…</div>}><CommunityDashboard memberName={memberName} memberCount={profiles.length} puzzleDone={puzzleDone} go={setSection} /></Suspense>}
        {section === 'chat' && <div className="feature-page"><div className="demo-chat-layout"><section className="demo-chat"><header className="demo-chat-head"><div className="demo-chat-mark"><MessageCircle size={17} /></div><div><strong>The group chat</strong><small><span className={`demo-live-dot ${chatStatus === 'Connected' ? '' : 'offline'}`} /> {profiles.length} members · {chatStatus.toLowerCase()}</small></div><span className="demo-room-tag">ONE ROOM</span></header><div className="demo-message-list" ref={messageList} onScroll={(event) => { const element = event.currentTarget; shouldAutoScroll.current = element.scrollHeight - element.scrollTop - element.clientHeight < 100; }}>
            {messages.length === 0 ? <div className="demo-empty"><div><MessageCircle size={22} /></div><strong>Start the conversation</strong><p>Say hello to the community.</p></div> : messages.map((message) => { const sender = profileById.get(message.user_id); const displayName = message.display_name || sender?.display_name || message.username || sender?.username || 'Member'; const own = message.user_id === session.user.id; return <article className={`demo-message ${own ? 'own' : ''}`} key={message.id}><span className="demo-avatar message-avatar">{displayName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><div className="demo-message-body"><div className="demo-message-meta"><strong>{own ? 'You' : displayName}</strong><time>{new Date(message.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time></div><p>{message.body}</p></div></article>; })}
          </div><form className="demo-compose" onSubmit={sendMessage}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message…" aria-label="Write a message" maxLength={1000} /><span className="demo-char-count">{draft.length}/1000</span><button disabled={!draft.trim() || sending} aria-label="Send message"><Send size={17} /></button></form><p className="demo-chat-note">Be kind. This is a shared demo room.</p></section>
          <aside className="demo-members"><div className="demo-members-head"><div><p className="demo-eyebrow">YOUR PEOPLE</p><h2>Members <span>{profiles.length}</span></h2></div><Users size={18} /></div><MemberList profiles={profiles} currentId={session.user.id} /><ProfileCard profile={profile} memberName={memberName} initials={initials} onEdit={() => setProfileEdit(true)} /></aside></div></div>}
        {section === 'puzzles' && <div className="feature-page"><Suspense fallback={<div className="loading-card">Loading today’s puzzle…</div>}><DailyPuzzle userId={session.user.id} /></Suspense></div>}
        {section === 'profile' && <div className="feature-page profile-page"><ProfileCard profile={profile} memberName={memberName} initials={initials} onEdit={() => setProfileEdit(true)} /><section className="feature-card profile-details"><p className="feature-eyebrow">PROFILE DETAILS</p><h3>@{profile?.username || 'member'}</h3><p>{profile?.bio || 'Add a short bio to introduce yourself to the community.'}</p><small>Member since {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}</small><button className="feature-secondary" onClick={() => setProfileEdit(true)}>Edit profile</button><button className="feature-secondary danger-action" onClick={() => void signOut()}><LogOut size={14} />Log out</button></section></div>}
        <PortfolioFooter />
      </section>
    </main>
    <nav className="demo-mobile-nav">{(['home', 'chat', 'puzzles', 'profile'] as CommunitySection[]).map((id) => { const item = navItems.find((entry) => entry.id === id)!; const Icon = item.icon; return <button key={id} className={section === id ? 'selected' : ''} onClick={() => { setSection(id); setError(''); setNotice(''); }}><Icon size={19} /><small>{id === 'puzzles' ? 'Puzzle' : item.label}</small></button>; })}</nav>
    {showMembers && <div className="demo-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowMembers(false); }}><section className="demo-modal" role="dialog" aria-modal="true" aria-labelledby="demo-members-title"><button className="demo-modal-close" onClick={() => setShowMembers(false)} aria-label="Close">×</button><p className="demo-eyebrow">COMMUNITY</p><h2 id="demo-members-title">Members</h2><MemberList profiles={profiles} currentId={session.user.id} /></section></div>}
    {profileEdit && <div className="demo-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setProfileEdit(false); }}><section className="demo-modal" role="dialog" aria-modal="true" aria-labelledby="demo-profile-title"><button className="demo-modal-close" onClick={() => setProfileEdit(false)} aria-label="Close">×</button><p className="demo-eyebrow">YOUR PROFILE</p><h2 id="demo-profile-title">Make it yours</h2>{profile ? <form className="demo-form" onSubmit={saveProfile}><label>Display name<input name="display_name" defaultValue={profile.display_name} minLength={2} maxLength={80} required /></label><label>Username<input value={profile.username} readOnly aria-describedby="username-help" /></label><small id="username-help">Usernames are fixed for this account.</small><label>Short bio<textarea name="bio" defaultValue={profile.bio || ''} rows={3} maxLength={500} placeholder="A little about you" /></label>{error && <p className="demo-error" role="alert">{error}</p>}<button className="demo-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></form> : <p className="demo-auth-sub">Your profile is still being prepared. Refresh in a moment.</p>}<button className="demo-signout" onClick={() => { void signOut(); setProfileEdit(false); }}>Log out of Focal Media</button></section></div>}
  </div>;
}

function Brand() { return <a className="demo-brand" href="/"><span className="brand-mark"><span /></span> focal<span>media</span></a>; }
function MemberList({ profiles, currentId }: { profiles: Profile[]; currentId: string }) {
  return <div className="demo-member-list">{profiles.map((person) => <div className="demo-member" key={person.id}><span className="demo-avatar">{person.display_name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><div><strong>{person.display_name}</strong><small>@{person.username}</small></div>{person.id === currentId && <span className="demo-you">YOU</span>}</div>)}</div>;
}
function ProfileCard({ profile, memberName, initials, onEdit }: { profile: Profile | null; memberName: string; initials: string; onEdit: () => void }) {
  return <div className="demo-profile-card"><p className="demo-eyebrow">YOUR PROFILE</p><span className="demo-avatar profile-avatar">{initials}</span><h3>{memberName}</h3><p>@{profile?.username || 'member'}</p><div className="demo-bio">{profile?.bio || 'Add a short bio so the group knows a little about you.'}</div><button onClick={onEdit}>Edit profile</button></div>;
}
