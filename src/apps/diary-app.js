// 책상 위 다이어리: 표지를 누르면 펼쳐지고, 내 사용자만 날짜·시각이 찍힌 짧은 글을 남긴다.
import { h, reduceMotion } from '../util.js';
import { prime, play } from '../sound.js';
import { STORAGE_DIARY, STORAGE_SEAT } from '../config.js';
import { createDiaryStore, DIARY_LIMIT, diaryCharacters, diaryLength } from '../diary-store.js';
import { openCloseup } from '../closeup.js';
import { seat, movedFrom } from '../seat.js';

// 쓰다가 내려놓은 글. 어두운 바깥을 잘못 눌러 닫아도 다시 펼치면 작성 칸에 돌아온다.
// 이 탭의 메모리에만 두어 새로 고침하면 사라지고, 그사이 이 컴퓨터의 사용자가 바뀌었으면(src/seat.js) 버린다.
let draft = null;

const day = at => new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(at);
const clock = at => new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(at);

export function openDiaryApp(os, app) {
  return openCloseup(os, {
    key: app.id, title: '다이어리', className: 'diary-app', closeLabel: '내려놓기', closeTip: '',
    build(body, cu) {
      cu.el.classList.add('diary-closeup');
      const store = createDiaryStore(() => os.mode === 'edit' && !os.realHome && !os.tutorial?.active);
      let opened = false, closed = false, saving = false, loaded = false;
      let flipTimer = null;
      const status = h('p', { className: 'diary-status', role: 'status', hidden: true });
      const list = h('div', { className: 'diary-records', 'aria-label': '지난 다이어리 기록' });
      const count = h('span', { className: 'diary-count', 'aria-live': 'polite' }, `0 / ${DIARY_LIMIT}자`);
      const input = h('textarea', { className: 'diary-input', rows: 6, disabled: true, 'aria-label': '다이어리 내용', placeholder: `오늘의 이야기를 ${DIARY_LIMIT}자 이내로 적어 주세요.`, onkeydown: keySound, oninput: change, oncompositionend: () => change({ isComposing: false }) });
      const submit = h('button', { type: 'submit', className: 'btn', disabled: true }, '기록 남기기');
      const date = h('p', { className: 'diary-today' }, day(Date.now()));
      const book = h('div', { className: 'diary-book', hidden: true, inert: true },
        h('section', { className: 'diary-page diary-history' }, h('h2', {}, '지난 기록'), list),
        h('section', { className: 'diary-page diary-writing' }, h('h2', {}, '오늘의 기록'), date,
          h('form', { className: 'diary-form', onsubmit: save }, input,
            h('div', { className: 'diary-writing-actions' }, count, submit)), status,
          h('p', { className: 'diary-private' }, '이 컴퓨터에만 저장됩니다.')),
        h('div', { className: 'diary-binder', 'aria-hidden': 'true' },
          [4, 16, 20, 34, 47, 51, 65, 69, 82, 96].map(at => h('span', { className: 'diary-ring', style: { top: `${at}%` } }))));
      const cover = h('button', { type: 'button', className: 'diary-cover', 'aria-label': '다이어리 표지 펼치기', onclick: open },
        h('span', { className: 'diary-cover-title' }, 'DIARY'),
        h('span', { className: 'diary-cover-rule', 'aria-hidden': 'true' }),
        h('span', { className: 'diary-cover-name' }, `${os.home?.owner || '나'}의 다이어리`),
        h('span', { className: 'diary-cover-prompt' }, '표지를 눌러 펼치기'));
      const coverHint = h('p', { className: 'diary-cover-hint' });
      const stage = h('div', { className: 'diary-cover-stage' }, cover,
        [1, 2, 3].map(n => h('span', { className: `diary-leaf diary-leaf-${n}`, 'aria-hidden': 'true' })), coverHint);

      function tell(text) {
        status.textContent = text;
        status.hidden = !text;
      }
      function locked() {
        clearTimeout(flipTimer);
        list.replaceChildren();
        input.value = '';
        count.textContent = `0 / ${DIARY_LIMIT}자`;
        loaded = false;
        body.classList.remove('diary-ready', 'diary-opening');
        input.disabled = submit.disabled = cover.disabled = true;
        book.hidden = true;
        book.inert = true;
        stage.hidden = false;
        stage.classList.remove('is-opening');
        // 첫 튜토리얼은 연습 방이 아니라 내 방에서 하므로 마치면 쓸 수 있다고 알린다(연습 방은 튜토리얼 다시 보기에만 있다)
        coverHint.textContent = os.realHome ? '연습 방에서는 다이어리를 쓸 수 없습니다.'
          : os.tutorial?.active ? '튜토리얼을 마치면 다이어리를 쓸 수 있습니다.' : '주인만 읽고 쓸 수 있는 다이어리입니다.';
        tell('');
      }
      function keySound(e) {
        if (closed || !loaded || input.disabled || !store.allowed() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        // 한글 조합 키도 누를 때 한 번만 낸다. 조합 완료나 붙여넣기에서는 다시 내지 않는다.
        if (e.key.length === 1 || ['Backspace', 'Delete', 'Enter', 'Process'].includes(e.key)) play('key');
      }
      function change(e) {
        if (!store.allowed()) { locked(); return; }
        // 한글 조합을 끊지 않고, 이모지의 두 글자 짝도 자르지 않는다.
        if (!e?.isComposing && diaryLength(input.value) > DIARY_LIMIT) input.value = diaryCharacters(input.value).slice(0, DIARY_LIMIT).join('');
        const length = diaryLength(input.value);
        count.textContent = `${length} / ${DIARY_LIMIT}자`;
        submit.disabled = saving || !loaded || !input.value.trim() || length > DIARY_LIMIT;
      }
      function renderRecords() {
        const entries = store.read();
        list.replaceChildren(...(entries.length ? entries.map(entry => h('article', { className: 'diary-entry', dataset: { entry: entry.id } },
          h('time', { dateTime: new Date(entry.at).toISOString() }, day(entry.at), h('span', {}, clock(entry.at))),
          h('p', {}, entry.text))) : [h('p', { className: 'diary-empty' }, '아직 남긴 기록이 없습니다. 첫 이야기를 적어 보세요.')]));
      }
      function open() {
        if (opened || closed) return;
        if (!store.allowed()) { locked(); return; }
        opened = true;
        cover.disabled = true;
        body.classList.add('diary-opening');
        tell('');
        book.hidden = false;
        prime('use-book'); play('use-book');
        const finish = () => {
          if (closed) return;
          if (!store.allowed()) { locked(); return; }
          // 펼치는 중에는 기본 속지만 보이고, 마지막 종이가 넘어간 뒤 기록과 작성 칸을 표시한다.
          try {
            renderRecords(); loaded = true;
          } catch { tell('기록을 불러오지 못했습니다. 다이어리를 닫았다가 다시 열어 주세요.'); }
          input.disabled = !loaded;
          if (loaded && draft) {
            if (!movedFrom(draft.mark)) input.value = draft.text;
            draft = null; // 칸에 돌려놓았다. 다시 내려놓으면 그때의 글을 새로 남긴다
          }
          stage.hidden = true;
          body.classList.remove('diary-opening');
          body.classList.add('diary-ready');
          book.inert = false;
          change();
          if (loaded) input.focus({ preventScroll: true });
        };
        if (reduceMotion) finish();
        else { stage.classList.add('is-opening'); flipTimer = setTimeout(finish, 950); }
      }
      async function save(e) {
        e.preventDefault();
        if (closed || saving || !loaded) return;
        if (!store.allowed()) { locked(); return; }
        if (!input.value.trim() || diaryLength(input.value.trim()) > DIARY_LIMIT) {
          tell(`내용을 1자 이상 ${DIARY_LIMIT}자 이내로 적어 주세요.`); return;
        }
        saving = true;
        input.disabled = true;
        change();
        try {
          await store.add(input.value);
          if (closed) return;
          if (!store.allowed()) { locked(); return; }
          renderRecords();
          input.value = '';
          list.scrollTop = 0;
          date.textContent = day(Date.now());
          tell('기록을 남겼습니다.');
        } catch {
          if (closed) return;
          if (!store.allowed()) { locked(); return; }
          tell('기록을 저장하지 못했습니다. 내용을 복사한 뒤 저장 공간을 확인해 주세요.');
        } finally {
          saving = false;
          if (!closed && store.allowed()) { input.disabled = false; change(); }
        }
      }
      function onStorage(e) {
        if (closed || ![null, STORAGE_DIARY, STORAGE_SEAT].includes(e.key)) return;
        if (!store.allowed()) { locked(); return; }
        if (opened && loaded) {
          try { renderRecords(); } catch { tell('기록을 다시 불러오지 못했습니다. 다이어리를 닫았다가 다시 열어 주세요.'); }
        }
      }
      body.append(h('div', { className: 'diary-desk' }, book, stage));
      if (store.allowed()) {
        coverHint.textContent = '다이어리는 나만 볼 수 있습니다.';
      } else locked();
      window.addEventListener('storage', onStorage);
      return () => {
        closed = true;
        clearTimeout(flipTimer);
        // 저장하는 중에 닫았으면 그 글은 기록으로 들어가므로 남기지 않는다. 쓸 수 없는 때(손님, 연습 방)에는 남겨 둔 글을 건드리지 않는다
        if (loaded && !saving && store.allowed()) draft = input.value.trim() ? { mark: seat(), text: input.value } : null;
        input.value = '';
        list.replaceChildren();
        window.removeEventListener('storage', onStorage);
      };
    },
  });
}
