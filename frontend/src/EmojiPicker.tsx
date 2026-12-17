import { RefObject, useEffect, useRef, useState } from 'react';
import { Smile } from 'lucide-react';
import './emoji-picker.css';
import { insertEmojiAtSelection } from './lib/emojiText';

const EMOJIS = [
  ['😀','😄','😁','😊','🙂','😉','😍','🥰','😘'],
  ['😂','🤣','🥹','😅','😎','🤔','🙃','😴','🤗'],
  ['❤️','🧡','💛','💚','💙','💜','💖','💯','✨'],
  ['👍','👎','👏','🙌','🙏','🤝','💪','👀','🎉'],
  ['🔥','☕','🍕','🍻','🎂','🎮','🌈','⭐','🥳'],
].flat();

type Props = {
  inputRef: RefObject<HTMLInputElement>;
  value: string;
  onChange: (value: string) => void;
};

export default function EmojiPicker({ inputRef, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstEmojiRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    firstEmojiRef.current?.focus();
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function dismiss(restoreTrigger = false) {
    setOpen(false);
    if (restoreTrigger) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function insert(emoji: string) {
    const input = inputRef.current;
    if (!input) return;
    const insertion = insertEmojiAtSelection(value, emoji, input.selectionStart, input.selectionEnd);
    onChange(insertion.value);
    dismiss();
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(insertion.caret, insertion.caret);
    });
  }

  return <div className="emoji-control" ref={rootRef} onKeyDown={event => {
    if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); dismiss(true); }
  }}>
    <button ref={triggerRef} type="button" className="icon-btn emoji-trigger" aria-label="Choose emoji" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <Smile size={19}/>
    </button>
    {open && <div className="emoji-picker" role="dialog" aria-label="Choose an emoji">
      <div className="emoji-picker-heading"><strong>Choose an emoji</strong><button type="button" aria-label="Close emoji picker" onClick={() => dismiss(true)}>×</button></div>
      <div className="emoji-grid">{EMOJIS.map((emoji, index) => <button
        key={`${emoji}-${index}`}
        ref={index === 0 ? firstEmojiRef : undefined}
        type="button"
        aria-label={`Insert ${emoji}`}
        onMouseDown={event => event.preventDefault()}
        onClick={() => insert(emoji)}
      >{emoji}</button>)}</div>
    </div>}
  </div>;
}
