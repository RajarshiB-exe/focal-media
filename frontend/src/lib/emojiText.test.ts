import { describe, expect, it } from 'vitest';
import { insertEmojiAtSelection } from './emojiText';

describe('insertEmojiAtSelection', () => {
  it('inserts at the caret and returns the next cursor position', () => {
    expect(insertEmojiAtSelection('hi there', '😊', 3, 3)).toEqual({ value: 'hi 😊there', caret: 5 });
  });

  it('replaces selected text and appends when the cursor is unavailable', () => {
    expect(insertEmojiAtSelection('hello friend', '💜', 6, 12)).toEqual({ value: 'hello 💜', caret: 8 });
    expect(insertEmojiAtSelection('hello', '✨', null, null)).toEqual({ value: 'hello✨', caret: 6 });
  });
});
