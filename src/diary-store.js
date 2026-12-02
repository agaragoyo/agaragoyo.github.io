// 비공개 일기. 기존 사용자 서랍(userKeys)이 함께 보관하고, 공유하는 집에는 넣지 않는다.
import { STORAGE_DIARY } from './config.js';
import { seat, movedFrom } from './seat.js';

export const DIARY_LIMIT = 200;
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
export const diaryCharacters = text => segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);
export const diaryLength = text => diaryCharacters(text).length;

export function createDiaryStore(isOwner) {
  const mark = seat();
  const allowed = () => isOwner() && !movedFrom(mark);
  const guard = () => { if (!allowed()) throw new Error('diary-owner'); };
  function read() {
    guard();
    const raw = localStorage.getItem(STORAGE_DIARY);
    if (raw === null) return [];
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries) || !entries.every(e => e && typeof e.id === 'string'
      && typeof e.text === 'string' && diaryLength(e.text) <= DIARY_LIMIT
      && Number.isSafeInteger(e.at) && e.at > 0 && e.at < 8640000000000000)) throw new Error('diary-data');
    return entries;
  }
  async function add(value) {
    const text = value.trim();
    if (!text || diaryLength(text) > DIARY_LIMIT) throw new Error('diary-length');
    const write = () => {
      // 잠금을 기다리는 동안 사용자가 바뀌었을 수 있어 쓰기 직전에 다시 본다.
      guard();
      const entries = read();
      const entry = { id: crypto.randomUUID(), at: Date.now(), text };
      localStorage.setItem(STORAGE_DIARY, JSON.stringify([entry, ...entries]));
      return entry;
    };
    // 두 탭의 기록이 서로를 덮지 않도록 읽기와 쓰기를 한 잠금 안에서 한다.
    return navigator.locks?.request ? navigator.locks.request(STORAGE_DIARY, write) : write();
  }
  return { allowed, read, add };
}
