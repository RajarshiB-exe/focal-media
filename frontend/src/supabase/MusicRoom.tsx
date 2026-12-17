import { FormEvent, useEffect, useState } from 'react';
import { ExternalLink, Music2, Pause, Play, Radio, RefreshCw } from 'lucide-react';
import { supabase } from './client';

type MusicState = { room_id: string; spotify_url: string | null; playback_state: 'playing' | 'paused'; position_seconds: number; updated_by: string | null; updated_at: string };

export function MusicRoom({ userId }: { userId: string }) {
  const [room, setRoom] = useState<MusicState | null>(null);
  const [trackUrl, setTrackUrl] = useState('');
  const [position, setPosition] = useState('0');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    void client.from('music_room_state').select('*').eq('room_id', 'main').maybeSingle().then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError(loadError.message);
      else { setRoom(data as MusicState | null); setTrackUrl((data as MusicState | null)?.spotify_url || ''); setPosition(String((data as MusicState | null)?.position_seconds || 0)); }
    });
    const channel = client.channel('focal-music-room')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'music_room_state', filter: 'room_id=eq.main' }, (change) => {
        const updated = change.new as MusicState;
        setRoom(updated); setTrackUrl(updated.spotify_url || ''); setPosition(String(updated.position_seconds));
      })
      .subscribe((state) => setLive(state === 'SUBSCRIBED'));
    return () => { active = false; void client.removeChannel(channel); };
  }, []);

  async function updateState(event: FormEvent, nextState: 'playing' | 'paused') {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true); setError(''); setNotice('');
    const normalizedUrl = trackUrl.trim();
    if (normalizedUrl && !/^https:\/\/open\.spotify\.com\/(track|album|playlist|episode|show)\/[A-Za-z0-9]+(?:\?[^\s]*)?$/.test(normalizedUrl)) {
      setError('Paste a Spotify track, album, playlist, episode, or show link.'); setBusy(false); return;
    }
    const seconds = Number(position);
    const { data, error: updateError } = await supabase.rpc('update_music_room_state', { p_spotify_url: normalizedUrl || null, p_playback_state: nextState, p_position_seconds: Number.isFinite(seconds) ? Math.max(0, Math.min(3600, Math.floor(seconds))) : 0 });
    if (updateError) setError(updateError.message);
    else { setRoom(data as MusicState); setNotice('Room state shared with signed-in members.'); }
    setBusy(false);
  }

  return <div className="feature-stack">
    <section className="feature-hero"><span className="feature-symbol music-symbol"><Music2 size={20} /></span><p className="feature-eyebrow">LISTEN TOGETHER, YOUR WAY</p><h2>Music room</h2><p>Share an official Spotify link and a room play/pause and position cue.</p></section>
    <section className="feature-card music-room-card"><div className="feature-card-top"><span className="feature-symbol music-symbol"><Radio size={19} /></span><span className={`feature-pill ${live ? 'pill-live' : ''}`}>{live ? 'ROOM LIVE' : 'CONNECTING'}</span></div>
      <div className="music-now-playing"><div className="music-disc"><Music2 size={25} /></div><div><p className="feature-eyebrow">SHARED ROOM STATE</p><h3>{room?.spotify_url ? 'Track link shared' : 'Choose something to listen to'}</h3><p>{room?.playback_state === 'playing' ? 'Room cue: playing' : 'Room cue: paused'} · {room?.position_seconds || 0}s</p></div></div>
      {room?.spotify_url && <a className="spotify-link" href={room.spotify_url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />Open this track in Spotify</a>}
      <form className="music-room-form" onSubmit={(event) => void updateState(event, room?.playback_state === 'playing' ? 'paused' : 'playing')}>
        <label>Spotify content link<input type="url" value={trackUrl} onChange={(e) => setTrackUrl(e.target.value)} placeholder="https://open.spotify.com/track/…" maxLength={300} /></label>
        <label>Shared position cue <span className="music-seconds"><input type="number" inputMode="numeric" min={0} max={3600} value={position} onChange={(e) => setPosition(e.target.value)} /><small>seconds</small></span></label>
        {error && <p className="demo-error" role="alert">{error}</p>}{notice && <p className="demo-success" role="status">{notice}</p>}
        <button className="demo-primary" disabled={busy}>{busy ? <RefreshCw size={15} className="spin-icon" /> : room?.playback_state === 'playing' ? <Pause size={15} /> : <Play size={15} />}{busy ? 'Sharing…' : `Share room as ${room?.playback_state === 'playing' ? 'paused' : 'playing'}`}</button>
      </form>
      <div className="music-limitation"><strong>State sync only</strong><span>Focal shares the link, play/pause intent, and position cue. It does not play, seek, or synchronize audio. Each person opens Spotify and starts playback on their own device; playback and account access follow Spotify’s terms and availability.</span></div>
      {room?.updated_at && <small className="game-expiry">Last updated {room.updated_by === userId ? 'by you' : 'by a member'} · {new Date(room.updated_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small>}
    </section>
    <div className="feature-footnote">No audio files are uploaded, proxied, or stored by Focal Media.</div>
  </div>;
}
