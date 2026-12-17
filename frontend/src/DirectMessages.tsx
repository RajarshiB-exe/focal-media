import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, MessageSquarePlus, Send } from 'lucide-react';
import { Client } from '@stomp/stompjs';
import { api, webSocketUrl } from './lib/api';
import EmojiPicker from './EmojiPicker';

type Person = { id: string; username: string; displayName: string; avatar?: string };
type Message = { id: string; conversationId: string; senderId: string; username: string; displayName: string; avatar?: string; body: string; createdAt: string };
type Conversation = { id: string; participant: Person; lastMessage?: Message | null; updatedAt: string };

function initials(name: string) { return name.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase(); }
function DirectAvatar({ person, size = 42 }: { person: Person; size?: number }) {
  return person.avatar
    ? <img className="dm-avatar" style={{ width: size, height: size }} src={person.avatar} alt="" />
    : <span className="dm-avatar dm-avatar-fallback" style={{ width: size, height: size }}>{initials(person.displayName || person.username)}</span>;
}
function displayTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? '' : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function DirectMessages({ me }: { me: { id: string } }) {
  const [members, setMembers] = useState<Person[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const draftInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [starting, setStarting] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [error, setError] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const selectedId = useRef<string | null>(null);
  selectedId.current = selected?.id ?? null;

  const refreshConversations = useCallback(async () => {
    const data = await api.directConversations();
    setConversations(data);
    return data as Conversation[];
  }, []);

  useEffect(() => {
    let live = true;
    setLoading(true); setError('');
    Promise.all([api.directMembers(), api.directConversations()]).then(([people, threads]) => {
      if (!live) return;
      setMembers(people); setConversations(threads);
    }).catch(reason => { if (live) setError(reason instanceof Error ? reason.message : 'Could not load direct messages.'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!me?.id) return;
    const client = new Client({
      brokerURL: webSocketUrl(), reconnectDelay: 3000, heartbeatIncoming: 10000, heartbeatOutgoing: 10000,
      onConnect: () => client.subscribe('/user/queue/direct-messages', frame => {
        try {
          const event = JSON.parse(frame.body) as { conversationId: string; message: Message };
          if (selectedId.current === event.conversationId) setMessages(old => old.some(message => message.id === event.message.id) ? old : [...old, event.message]);
          void refreshConversations().catch(() => {});
        } catch { /* Ignore malformed frames; REST history remains authoritative. */ }
      }),
    });
    client.activate();
    return () => { void client.deactivate(); };
  }, [me?.id, refreshConversations]);

  useEffect(() => {
    if (!selected) { setMessages([]); return; }
    let live = true;
    setHistoryLoading(true); setError('');
    api.directHistory(selected.id).then((page: { items: Message[] }) => {
      if (live) setMessages(page.items.slice().reverse());
    }).catch(reason => { if (live) setError(reason instanceof Error ? reason.message : 'Could not load this conversation.'); })
      .finally(() => { if (live) setHistoryLoading(false); });
    return () => { live = false; };
  }, [selected?.id]);

  useEffect(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; }, [messages, selected?.id]);

  async function openConversation(person: Person) {
    setStarting(true); setError('');
    try {
      const conversation = await api.startDirectConversation(person.id) as Conversation;
      const next = await refreshConversations();
      setSelected(next.find(item => item.id === conversation.id) || conversation);
      setShowMembers(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not start a conversation.'); }
    finally { setStarting(false); }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!selected || !body || sending) return;
    setSending(true); setError('');
    try {
      const message = await api.sendDirectMessage(selected.id, body) as Message;
      setMessages(old => old.some(item => item.id === message.id) ? old : [...old, message]);
      setDraft(''); void refreshConversations().catch(() => {});
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Message could not be sent.'); }
    finally { setSending(false); }
  }

  return <section className={'dm-layout' + (selected ? ' has-selection' : '')}>
    <aside className="dm-inbox">
      <div className="dm-inbox-heading"><div><span className="eyebrow">YOUR PRIVATE CONVERSATIONS</span><h2>Direct messages</h2></div><button className="dm-new-button" aria-label="Start a conversation" onClick={() => setShowMembers(value => !value)}><MessageSquarePlus size={18}/></button></div>
      {showMembers && <div className="dm-member-picker"><strong>Start a conversation</strong>{members.length ? members.map(person => <button key={person.id} disabled={starting} onClick={() => void openConversation(person)}><DirectAvatar person={person} size={34}/><span><b>{person.displayName}</b><small>@{person.username}</small></span></button>) : <p>No other active members are available yet.</p>}</div>}
      {loading ? <div className="dm-loading"><i/><i/><i/></div> : conversations.length ? <div className="dm-thread-list">{conversations.map(conversation => <button key={conversation.id} className={'dm-thread' + (selected?.id === conversation.id ? ' active' : '')} onClick={() => setSelected(conversation)}><DirectAvatar person={conversation.participant}/><span className="dm-thread-copy"><b>{conversation.participant.displayName}</b><small>{conversation.lastMessage?.body || `@${conversation.participant.username}`}</small></span><time>{displayTime(conversation.lastMessage?.createdAt || conversation.updatedAt)}</time></button>)}</div> : <div className="dm-inbox-empty"><MessageSquarePlus size={22}/><strong>No conversations yet</strong><p>Choose a member to start a private chat.</p><button className="secondary" onClick={() => setShowMembers(true)}>Find a friend</button></div>}
    </aside>
    <div className="dm-conversation">
      {selected ? <>
        <header className="dm-conversation-head"><button className="dm-back" aria-label="Back to conversations" onClick={() => setSelected(null)}><ArrowLeft size={19}/></button><DirectAvatar person={selected.participant} size={39}/><div><strong>{selected.participant.displayName}</strong><small>@{selected.participant.username}</small></div></header>
        {error && <div className="dm-error" role="alert">{error}</div>}
        <div className="dm-message-list" ref={listRef} aria-live="polite">
          {historyLoading ? <div className="dm-state">Loading messages…</div> : messages.length ? messages.map(message => <article key={message.id} className={'dm-message' + (message.senderId === me.id ? ' own' : '')}><div className="dm-message-meta"><b>{message.senderId === me.id ? 'You' : message.displayName}</b><time>{displayTime(message.createdAt)}</time></div><p>{message.body}</p></article>) : <div className="dm-state"><strong>This is the start of your conversation.</strong><span>Send a message to say hello.</span></div>}
        </div>
        <form className="dm-compose" onSubmit={send}><input ref={draftInputRef} aria-label="Write a direct message" value={draft} maxLength={1200} onChange={event => setDraft(event.target.value)} placeholder={`Message ${selected.participant.displayName}…`} disabled={sending}/><EmojiPicker inputRef={draftInputRef} value={draft} onChange={setDraft}/><button className="send-btn" disabled={!draft.trim() || sending} aria-label="Send message">{sending ? '…' : <Send size={17}/>}</button></form>
      </> : <div className="dm-welcome"><div className="dm-welcome-mark"><MessageSquarePlus size={25}/></div><h2>Your conversations, one to one.</h2><p>Private messages are visible only to you and the person you’re chatting with.</p><button className="primary" onClick={() => setShowMembers(true)}><MessageSquarePlus size={16}/> Start a conversation</button></div>}
    </div>
    {!selected && error && <div className="dm-error dm-global-error" role="alert">{error}</div>}
  </section>;
}
