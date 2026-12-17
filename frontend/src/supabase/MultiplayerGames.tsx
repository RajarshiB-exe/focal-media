import { FormEvent, useEffect, useState } from 'react';
import { Gamepad2, Link2, LogOut, RotateCcw, Users } from 'lucide-react';
import { supabase } from './client';

type GameRoom = {
  id: string; room_code: string; host_id: string; guest_id: string | null;
  board: string; next_player: string | null; status: 'waiting' | 'active' | 'complete' | 'cancelled';
  winner: 'X' | 'O' | null; expires_at: string;
};
type RoomResult = GameRoom | GameRoom[] | null;
const firstRoom = (data: RoomResult): GameRoom | null => Array.isArray(data) ? data[0] || null : data;

export function MultiplayerGames({ userId }: { userId: string }) {
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!supabase || !room?.id) return;
    const client = supabase;
    const channel = client.channel(`ttt:${room.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'game_rooms', filter: `id=eq.${room.id}` }, (change) => setRoom(change.new as GameRoom))
      .subscribe((state) => setLive(state === 'SUBSCRIBED'));
    return () => { setLive(false); void client.removeChannel(channel); };
  }, [room?.id]);

  async function createRoom() {
    if (!supabase || busy) return;
    setBusy(true); setError(''); setStatus('');
    const { data, error: createError } = await supabase.rpc('create_ttt_room');
    const created = firstRoom(data as RoomResult);
    if (createError || !created) setError(createError?.message || 'Could not create the room.');
    else setRoom(created);
    setBusy(false);
  }

  async function joinRoom(event: FormEvent) {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true); setError(''); setStatus('');
    const { data, error: joinError } = await supabase.rpc('join_ttt_room', { p_room_code: roomCode.trim().toUpperCase() });
    const joined = firstRoom(data as RoomResult);
    if (joinError || !joined) setError(joinError?.message || 'That room is unavailable.');
    else { setRoom(joined); setRoomCode(''); }
    setBusy(false);
  }

  async function makeMove(cell: number) {
    if (!supabase || !room || busy) return;
    setBusy(true); setError('');
    const { data, error: moveError } = await supabase.rpc('play_ttt_move', { p_room_id: room.id, p_cell: cell });
    const updated = firstRoom(data as RoomResult);
    if (moveError || !updated) setError(moveError?.message || 'That move was rejected. Refresh the room and try again.');
    else setRoom(updated);
    setBusy(false);
  }

  async function leaveRoom() {
    if (!supabase || !room) return;
    setBusy(true); setError('');
    const { error: leaveError } = await supabase.rpc('leave_ttt_room', { p_room_id: room.id });
    if (leaveError) setError(leaveError.message);
    else { setRoom(null); setStatus('You left the room.'); }
    setBusy(false);
  }

  const mark = room ? (room.host_id === userId ? 'X' : 'O') : '';
  const turnName = room?.next_player === userId ? 'Your turn' : 'Waiting for your friend…';
  const gameResult = room?.status === 'complete' ? (room.winner ? `${room.winner === mark ? 'You win' : 'Your friend wins'} · ${room.winner} takes it` : 'Draw game') : '';
  return <div className="feature-stack">
    <section className="feature-hero"><span className="feature-symbol game-symbol"><Gamepad2 size={20} /></span><p className="feature-eyebrow">PLAY TOGETHER</p><h2>Multiplayer games</h2><p>Quick two-player Tic-Tac-Toe. Rooms are private to their two signed-in players and close after six hours.</p></section>
    {!room ? <div className="game-lobby-grid"><section className="feature-card"><div className="feature-card-top"><span className="feature-symbol game-symbol"><Users size={19} /></span><span className="feature-pill">2 PLAYERS</span></div><h3>Start a room</h3><p>Create a short room code and share it with a friend.</p><button className="demo-primary" onClick={createRoom} disabled={busy}>{busy ? 'Creating…' : 'Create Tic-Tac-Toe room'}</button></section><section className="feature-card"><div className="feature-card-top"><span className="feature-symbol"><Link2 size={19} /></span><span className="feature-pill">JOIN FRIEND</span></div><h3>Enter a room code</h3><p>Use the code from a friend’s open game room.</p><form className="room-join-form" onSubmit={joinRoom}><input aria-label="Room code" value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-F0-9]/g, '').slice(0, 10))} placeholder="ROOM CODE" maxLength={10} required /><button className="demo-primary" disabled={busy || roomCode.length !== 10}>{busy ? 'Joining…' : 'Join room'}</button></form></section></div> : <section className="feature-card game-room-card"><div className="feature-card-top"><span className="feature-symbol game-symbol"><Gamepad2 size={20} /></span><span className={`feature-pill ${live ? 'pill-live' : ''}`}>{live ? 'LIVE ROOM' : 'CONNECTING'}</span></div><div className="game-room-heading"><div><p className="feature-eyebrow">ROOM CODE</p><h3>{room.room_code}</h3></div><button className="feature-secondary" onClick={() => void navigator.clipboard?.writeText(room.room_code)}><Link2 size={14} />Copy code</button></div>
      <p className="game-room-state">{gameResult || (room.status === 'waiting' ? 'Waiting for one friend to join…' : room.status === 'cancelled' ? 'The room was closed.' : turnName)} <small>{room.status === 'active' && live ? '· Connected' : ''}</small></p>
      {room.status === 'active' || room.status === 'complete' ? <div className="tic-board demo-tic-board" aria-label="Tic-Tac-Toe board">{Array.from({ length: 9 }, (_, index) => { const value = room.board[index] === '.' ? '' : room.board[index]; return <button key={index} type="button" disabled={!!value || room.status !== 'active' || room.next_player !== userId || busy} aria-label={`Cell ${index + 1}${value ? ` ${value}` : ''}`} onClick={() => void makeMove(index)}>{value}</button>; })}</div> : <div className="game-waiting"><Users size={18} /><span>Share the code; the other player joins from the Games screen.</span></div>}
      {error && <p className="demo-error" role="alert">{error}</p>}{status && <p className="demo-success" role="status">{status}</p>}
      <div className="game-room-actions"><span>You play as <strong>{mark}</strong></span>{room.status === 'complete' && <button className="feature-secondary" onClick={() => setRoom(null)}><RotateCcw size={14} />Back to games</button>}<button className="feature-secondary danger-action" onClick={() => void leaveRoom()} disabled={busy}><LogOut size={14} />Leave room</button></div>
      <small className="game-expiry">This room expires {new Date(room.expires_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} local time. Leaving closes it for both players.</small>
    </section>}
    {!room && error && <p className="demo-error" role="alert">{error}</p>}{!room && status && <p className="demo-success" role="status">{status}</p>}
    <div className="feature-footnote">Moves and turn order are checked in Postgres. No points or leaderboard scores are awarded in this demo game.</div>
  </div>;
}
