// 책상 위 다이어리: 표지를 누르면 펼쳐지고, 내 사용자만 날짜·시각이 찍힌 짧은 글을 남긴다.
import { h, reduceMotion } from '../util.js';
import { prime, play } from '../sound.js';
import { STORAGE_DIARY, STORAGE_SEAT } from '../config.js';
import { createDiaryStore, DIARY_LIMIT, diaryCharacters, diaryLength } from '../diary-store.js';

const day = at => new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(at);
const clock = at => new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(at);

export function openDiaryApp(os, app) {
  os.hideToast?.();
  return os.wm.open({
    key: app.id, app, title: '다이어리', width: 860, height: 610,
    build(body, win) {
      body.classList.add('diary-app');
      win.el.classList.add('diary-win');
      win.el.setAttribute('role', 'dialog');
      win.el.setAttribute('aria-label', '다이어리');
      const store = createDiaryStore(() => os.mode === 'edit' && !os.realHome && !os.tutorial?.active);
      let opened = false, closed = false, saving = false, loaded = false;
      let flipTimer = null;
      const status = h('p', { className: 'meta diary-status', role: 'status' });
      const list = h('div', { className: 'diary-records', 'aria-label': '지난 다이어리 기록' });
      const count = h('span', { className: 'diary-count', 'aria-live': 'polite' }, `0 / ${DIARY_LIMIT}자`);
      const input = h('textarea', { className: 'diary-input', rows: 6, disabled: true, 'aria-label': '다이어리 내용', placeholder: '오늘의 이야기를 100자 이내로 적어 주세요.', oninput: change, oncompositionend: () => change({ isComposing: false }) });
      const submit = h('button', { type: 'submit', className: 'btn', disabled: true }, '기록 남기기');
      const date = h('p', { className: 'diary-today' }, day(Date.now()));
      const book = h('div', { className: 'diary-book', hidden: true, inert: true },
        h('section', { className: 'diary-page diary-history' }, h('h2', {}, '지난 기록'), list),
        h('section', { className: 'diary-page diary-writing' }, h('h2', {}, '오늘의 기록'), date,
          h('form', { className: 'diary-form', onsubmit: save }, input,
            h('div', { className: 'diary-writing-actions' }, count, submit)),
          h('p', { className: 'diary-private' }, '이 브라우저의 내 사용자에게만 저장됩니다.')),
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
        coverHint.textContent = os.realHome || os.tutorial?.active ? '연습 방에서는 다이어리를 쓸 수 없습니다.' : '주인만 읽고 쓸 수 있는 다이어리입니다.';
        status.textContent = '내 컴퓨터로 돌아가 내 다이어리를 열어 주세요.';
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
        status.textContent = '';
        book.hidden = false;
        prime('use-book'); play('use-book');
        const finish = () => {
          if (closed) return;
          if (!store.allowed()) { locked(); return; }
          // 펼치는 중에는 기본 속지만 보이고, 마지막 종이가 넘어간 뒤 기록과 작성 칸을 표시한다.
          try {
            renderRecords(); loaded = true;
            status.textContent = '한 번에 100자까지 기록할 수 있습니다. 날짜와 시각은 자동으로 찍힙니다.';
          } catch { status.textContent = '기록을 불러오지 못했습니다. 창을 닫았다가 다시 열어 주세요.'; }
          input.disabled = !loaded;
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
          status.textContent = '내용을 1자 이상 100자 이내로 적어 주세요.'; return;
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
          status.textContent = '기록을 남겼습니다.';
        } catch {
          if (closed) return;
          if (!store.allowed()) { locked(); return; }
          status.textContent = '기록을 저장하지 못했습니다. 내용을 복사한 뒤 저장 공간을 확인해 주세요.';
        } finally {
          saving = false;
          if (!closed && store.allowed()) { input.disabled = false; change(); }
        }
      }
      function onStorage(e) {
        if (closed || ![null, STORAGE_DIARY, STORAGE_SEAT].includes(e.key)) return;
        if (!store.allowed()) { locked(); return; }
        if (opened && loaded) {
          try { renderRecords(); } catch { status.textContent = '기록을 다시 불러오지 못했습니다. 창을 닫았다가 다시 열어 주세요.'; }
        }
      }
      body.append(h('div', { className: 'diary-desk' }, book, stage), status);
      if (store.allowed()) {
        coverHint.textContent = '표지를 눌러 나만의 이야기를 적어 보세요.';
        status.textContent = '다이어리 내용은 친구에게 공개되지 않습니다.';
      } else locked();
      window.addEventListener('storage', onStorage);
      return () => { closed = true; clearTimeout(flipTimer); input.value = ''; list.replaceChildren(); window.removeEventListener('storage', onStorage); };
    },
  });
}
