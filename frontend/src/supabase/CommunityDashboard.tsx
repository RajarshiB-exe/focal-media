import { ArrowUpRight, MessageCircle, Puzzle, UserRound } from 'lucide-react';

export type CommunitySection = 'home' | 'chat' | 'puzzles' | 'profile';

const cards: { id: CommunitySection; title: string; detail: string; action: string; icon: typeof MessageCircle; tone: string }[] = [
  { id: 'chat', title: 'Group chat', detail: 'Catch up with everyone in one shared room.', action: 'Open chat', icon: MessageCircle, tone: 'chat-symbol' },
  { id: 'puzzles', title: 'Daily puzzle', detail: 'A new number pattern, locally generated each day.', action: 'Try today’s puzzle', icon: Puzzle, tone: 'puzzle-symbol' },
  { id: 'profile', title: 'Your profile', detail: 'Update the name and details members see.', action: 'Edit profile', icon: UserRound, tone: 'profile-symbol' },
];

export function CommunityDashboard({ memberName, memberCount, puzzleDone, go }: { memberName: string; memberCount: number; puzzleDone: boolean; go: (section: CommunitySection) => void }) {
  return <div className="dashboard-view">
    <section className="demo-welcome dashboard-welcome"><div><p className="demo-eyebrow"><span className="demo-live-dot" /> YOUR COMMUNITY · TEST</p><h1>Good to have you here, {memberName.split(' ')[0]}.</h1><p>A little space to chat, share a profile, and solve today’s puzzle.</p></div><div className="demo-welcome-art"><MessageCircle size={23} /><span /><i /></div></section>
    <div className="demo-disclosure"><span className="disclosure-spark">✦</span><p><strong>Portfolio community test</strong><span>Invite-only accounts. Verified members can read the shared chat and profiles.</span></p></div>
    <div className="dashboard-summary-grid"><div className="dashboard-summary"><span className="summary-icon puzzle-symbol"><Puzzle size={16} /></span><div><small>TODAY’S PUZZLE</small><strong>{puzzleDone ? 'Solved — nice work' : 'Ready when you are'}</strong></div><button onClick={() => go('puzzles')} aria-label="Open daily puzzle"><ArrowUpRight size={15} /></button></div><div className="dashboard-summary"><span className="summary-icon profile-symbol"><UserRound size={16} /></span><div><small>COMMUNITY</small><strong>{memberCount} {memberCount === 1 ? 'member' : 'members'}</strong></div><button onClick={() => go('profile')} aria-label="Open profile"><ArrowUpRight size={15} /></button></div></div>
    <div className="dashboard-section-heading"><div><p className="demo-eyebrow">YOUR SPACE</p><h2>Where to next?</h2></div><span>Pick up wherever you left off.</span></div>
    <div className="dashboard-feature-grid">{cards.map(({ id, title, detail, action, icon: Icon, tone }) => <button className="dashboard-feature-card" key={id} onClick={() => go(id)}><div className="feature-card-top"><span className={`feature-symbol ${tone}`}><Icon size={19} /></span><ArrowUpRight className="dashboard-card-arrow" size={16} /></div><strong>{title}</strong><p>{detail}</p><span className="dashboard-card-action">{action} <ArrowUpRight size={13} /></span></button>)}</div>
    <div className="dashboard-demo-note">Daily puzzle progress stays on this device. Chat and profiles use the Spring backend. SMS sign-in, multiplayer games, and the music room are unavailable in this mode.</div>
  </div>;
}
