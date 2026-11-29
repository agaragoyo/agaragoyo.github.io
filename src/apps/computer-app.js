// 가구 기믹: 옛날 컴퓨터(F12). 주인이 즐겨찾기에 넣어 둔 사이트를 새 탭으로 연다.
// 브라우저의 즐겨찾기처럼 사이트마다 아이콘과 이름을 한 줄씩 늘어놓고, 줄을 누르면 게임 폴더의 플래시 게임(link-app.js)과 같은 안내로
// 그 사이트가 어느 곳의 새 탭에서 열리는지 먼저 보여 준다(known-issues 32). 안내의 취소는 목록으로 돌아간다.
// 줄의 아이콘은 사이트마다 받아 오지 않고 우리 지구본 그림(src/icons.js의 site) 하나를 쓴다. 사이트의 그림(파비콘)을 받으면
// 손님의 브라우저가 친구가 넣은 모르는 사이트에 저절로 접속하게 되기 때문이다. 줄은 이름으로 구분하고, 이름이 없으면 주소의 사이트 이름(host)을 쓴다.
// 주인(내 컴퓨터)에게는 사이트를 넣고 고치고 지우는 단추가 있고 손님에게는 없다. 아무것도 넣지 않은 컴퓨터를 손님이 쓰면 아바타가 한마디 한다.
// 넣은 사이트는 집 상태의 likes.computer에 목록으로 저장되고 공유 링크에도 담긴다(src/likes.js).
import { h, batchim } from '../util.js';
import { CHROME_H } from '../win.js';
import { iconEl } from '../icons.js';
import { linkPrompt, fitHost } from './link-app.js';
import { LIMIT, safeLink, setLike, isOwner } from '../likes.js';

const ROW_H = 40;   // 즐겨찾기 한 줄의 높이(style.css의 .fav-row)
const LIST_H = 107; // 목록 창에서 줄을 뺀 높이: 창 안쪽 여백 28, 머리줄 30(.fav-head), 목록 위 선 1, 단추 줄 48(위 여백 12와 단추 36)
const VIEW_H = 190; // 새 탭 안내(link-app.js의 창과 같은 높이)
const FORM_H = 236; // 주인이 사이트를 넣는 칸(오류 한 줄이 떠도 들어가는 높이)
const SITE = { title: '사이트', icon: 'builtin:site' };

const listH = n => LIST_H + n * ROW_H;
const hostOf = site => new URL(site.url).host;

export function openComputerApp(os, app) {
  const owner = isOwner(os);
  const sites = () => os.home.likes.computer || [];
  if (!owner && !sites().length) return os.say('즐겨찾기가 텅 비었네.');

  return os.wm.open({
    key: app.id,
    app,
    title: app.title,
    width: 380,
    height: sites().length ? listH(sites().length) : FORM_H,
    build(body, win) {
      body.classList.add('computer-app');
      // 목록, 안내, 넣는 칸의 높이가 달라서 바꿀 때마다 창 높이를 맞춘다(최대화한 창은 그대로 둔다).
      const fit = height => { if (!win.maximized) win.el.style.height = `${height + CHROME_H}px`; };

      // 즐겨찾기 목록. focus: 다 그린 뒤 초점을 줄 줄의 번호(안내나 넣는 칸에서 돌아왔을 때 키보드로 쓰던 자리를 잃지 않게)
      const list = focus => {
        const all = sites();
        if (!all.length) return form(-1); // 주인이 마지막 사이트를 지웠다
        fit(listH(all.length));
        // 줄은 이름을 한 줄로 쓰고 넘치면 말줄임표로 끝낸다. 마우스를 올리면 전체 이름과 열리는 곳이 보인다(바탕화면의 새 탭 아이콘과 같은 말, known-issues 83)
        const rows = all.map((site, i) => h('li', { className: 'fav-row' },
          h('button', {
            className: 'fav-open',
            type: 'button',
            title: `${site.name ? `${site.name}\n` : ''}새 탭에서 열립니다(${hostOf(site)})`,
            onclick: () => ask(i),
          }, iconEl(SITE, 16), h('span', { className: 'fav-name' }, site.name || hostOf(site))),
          owner ? h('button', { className: 'btn', type: 'button', onclick: () => form(i) }, '고치기') : null));
        const more = !owner ? null
          : all.length < LIMIT.sites ? h('button', { className: 'btn like-edit', type: 'button', onclick: () => form(-1) }, '사이트 넣기')
            : h('span', { className: 'meta like-edit fav-full' }, `사이트는 ${LIMIT.sites}개까지 넣을 수 있습니다.`);
        body.replaceChildren(
          h('p', { className: 'fav-head' }, '즐겨찾기'),
          h('ul', { className: 'fav-list' }, ...rows),
          h('div', { className: 'link-row' }, more, h('button', { className: 'btn', type: 'button', onclick: () => win.close() }, '닫기')));
        if (focus != null) body.querySelectorAll('.fav-open')[Math.min(focus, all.length - 1)]?.focus();
      };

      // 고른 사이트가 어느 곳의 새 탭에서 열리는지 보여 주는 안내. 취소는 목록으로 돌아가고, 열면 창을 닫는다
      const ask = i => {
        const site = sites()[i];
        if (!site) return list();
        fit(VIEW_H);
        const what = site.name ? `${site.name}${batchim(site.name) ? '은' : '는'}` : '이 사이트는';
        body.replaceChildren(...linkPrompt({
          text: `${what} 새 탭에서 열립니다.`,
          links: [{ label: '새 탭에서 열기', href: site.url }],
          rel: 'noopener noreferrer',
          onOpen: () => win.close(),
          onCancel: () => list(i),
        }));
        fitHost(body); // 주인이 넣은 긴 주소는 한 줄에서 말줄임표로 끝나 단추 줄을 창 밖으로 밀지 않는다
        body.querySelector('a.btn')?.focus();
      };

      // 사이트를 넣거나(at이 -1) at번째 사이트를 고치는 칸. 고칠 때는 지우기 단추가 있다
      const form = at => {
        fit(FORM_H);
        const old = sites()[at];
        const name = h('input', { type: 'text', maxLength: LIMIT.siteName, value: old?.name || '', placeholder: '없어도 됩니다' });
        const url = h('input', { type: 'text', inputMode: 'url', value: old?.url || '', placeholder: 'https://' });
        url.spellcheck = false; // h()는 false 값을 건너뛰므로 따로 끈다
        const error = h('p', { className: 'like-error', hidden: true });
        const submit = e => {
          e.preventDefault();
          const text = url.value.trim();
          // 주소창에서 https://를 빼고 옮겨 적는 일이 많아서, 앞에 붙은 것이 없으면 https://로 본다
          const href = safeLink(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
          if (!text || !href) {
            error.textContent = '주소를 알아보지 못했습니다. https://로 시작하는 주소를 넣어 주세요.';
            error.hidden = false;
            url.focus();
            return;
          }
          const next = [...sites()];
          const site = { url: href, name: name.value };
          if (old) next[at] = site;
          else next.push(site);
          setLike(os, 'computer', next);
          list(old ? at : next.length - 1);
        };
        const remove = () => {
          const next = sites().filter((_, i) => i !== at);
          setLike(os, 'computer', next.length ? next : null);
          list(at); // 다 지우면 list가 넣는 칸을 연다
        };
        const cancel = () => (sites().length ? list(old ? at : undefined) : win.close());
        body.replaceChildren(h('form', { className: 'like-form', onsubmit: submit },
          h('p', {}, '좋아하는 사이트의 주소를 넣어 주세요.'),
          h('label', { className: 'like-field' }, h('span', {}, '이름'), name),
          h('label', { className: 'like-field' }, h('span', {}, '주소'), url),
          error,
          h('div', { className: 'link-row' },
            old ? h('button', { className: 'btn like-edit', type: 'button', onclick: remove }, '지우기') : null,
            h('button', { className: 'btn', type: 'submit' }, old ? '고치기' : '넣기'),
            h('button', { className: 'btn', type: 'button', onclick: cancel }, '취소'))));
        setTimeout(() => (old ? name : url).focus(), 50);
      };

      list();
    },
  });
}
