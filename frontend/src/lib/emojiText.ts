export function insertEmojiAtSelection(value: string, emoji: string, selectionStart: number | null, selectionEnd: number | null) {
  const start = Math.max(0, Math.min(value.length, selectionStart ?? value.length));
  const end = Math.max(start, Math.min(value.length, selectionEnd ?? start));
  return { value: value.slice(0, start) + emoji + value.slice(end), caret: start + emoji.length };
}
