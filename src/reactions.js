// 친구가 주인의 책(책장), 작품(TV), CD(라디오)에 남기는 좋아요와 댓글(F38). 세 가구의 가까이 보기 화면이 같이 쓴다.
// 고른 물건의 단추 줄에 좋아요 단추(하트), "좋아요 N개", "댓글 N개"를 둔다(row).
//   하트: 손님에게만 있다. 누르면 하트가 차고 다시 누르면 취소한다. 한 사람이 한 물건에 한 번 누른다(src/cloud.js의 setHeart).
//   좋아요 N개: 누르면 단추 위의 작은 종이에 누른 사람이 뜬다. 아이디를 정한 친구는 @아이디, 아니면 이름이다(whoAmI).
//     이름은 쪽지와 댓글에 마지막으로 쓴 닉네임, 없으면 그 사람의 사용자 이름이다(코르크 보드의 닉네임 칸과 같은 값).
//   댓글 N개: 누르면 가구 화면의 넣는 칸 자리에 댓글 창이 뜬다(card). 최근 것부터 COMMENT.page개씩 보이고, 손님은 닉네임과 댓글을 써서 남긴다(쪽지와 같은 글자 수).
// 주인은 좋아요를 누르지 않고, 받은 좋아요를 보며 아무 댓글이나 지운다. 손님은 이 브라우저로 남긴 댓글만 지운다. 지우기는 되돌릴 수 없어 결과를 말하는 단추로 한 번 더 받는다.
// 쪽지처럼 서버에 방이 있을 때만 된다(주인은 링크를 만든 방, 손님은 짧은 링크나 서버에서 받은 이웃집, 아이디로 찾아온 방).
// 아닌 곳에서 단추를 누르면 댓글 창 자리에 쪽지와 같은 안내가 뜬다. 튜토리얼 연습 방에는 줄을 두지 않는다(연습 방의 물건은 진짜 방의 것이 아니다).
// 좋아요와 첫 장의 댓글은 물건을 처음 보일 때 받아 가까이 보기를 닫을 때까지 기억한다(Firestore는 받은 문서마다 읽기를 센다).
// 서버에서 받은 이름, 아이디, 댓글은 누구든 쓸 수 있는 값이라 꼴과 길이를 다시 보고(clean) h()의 자식(글자)으로만 넣는다.
//
//   const react = createReactions(os, 'bookshelf')        가구 화면을 열 때 하나 만든다(furniture: bookshelf, tv, radio)
//   react.row(item, onComments)                            단추 줄. 연습 방이면 null. onComments는 "댓글" 단추를 누르면 부른다
//   react.card(item, { title, back, className })          댓글 창. title은 창 머리의 물건 이름, back은 "돌아가기"
import { h, fitText } from './util.js';
import { isOwner, line, thingOf } from './likes.js';
import { linkCode } from './share.js';
import { COMMENT, HANDLE_RE, THING_RE, sharedId, myUid, myHandle, lastNick, fetchHearts, setHeart, fetchComments, postComment, removeComment } from './cloud.js';

// 보낼 글을 줄인다. 글자는 입력 칸의 maxLength와 같은 UTF-16 단위로 센다(서버 규칙의 size()도 같은 단위다, known-issues 60).
// 이름은 @로 시작하지 못한다(화면에서 @가 붙은 것은 확인된 아이디다, firestore.rules의 validHeart)
function fit(value, max) {
  let text = line(value, max);
  while (text.length > max) text = Array.from(text).slice(0, -1).join('');
  return text;
}
const nameOf = value => fit(String(value ?? '').replace(/^[\s@]+/, ''), COMMENT.name);

// 서버에서 받은 좋아요와 댓글을 다듬는다. 이름이나 아이디가 꼴에 맞지 않거나 시각을 모르면 버린다
function cleanHeart(x) {
  const handle = HANDLE_RE.test(x.handle) ? x.handle : '';
  const name = handle ? '' : nameOf(x.name);
  return (handle || name) && Date.parse(x.at) ? { ...x, handle, name } : null;
}
function cleanComment(c) {
  const name = nameOf(c.name);
  const text = line(c.text, COMMENT.text);
  const t = Date.parse(c.at);
  return name && text && t ? { ...c, name, text, t } : null;
}

// 남긴 날. 올해 것은 달과 날만 쓴다(코르크 보드의 쪽지와 같다)
function dateLabel(t) {
  const d = new Date(t);
  const day = `${d.getMonth() + 1}월 ${d.getDate()}일`;
  return d.getFullYear() === new Date().getFullYear() ? day : `${d.getFullYear()}년 ${day}`;
}

// 로그인이 풀려 있을 때(src/cloud.js의 signedout, F36). 코르크 보드와 같은 말이다
const OUT = {
  edit: '로그인이 풀렸습니다. 시작 메뉴에서 다시 로그인해 주세요.',
  visit: '로그인이 풀렸습니다. 내 컴퓨터에서 다시 로그인해 주세요.',
};

const button = (label, onclick, className = 'btn') => h('button', { type: 'button', className, onclick }, label);
// 수. 좋아요는 한 번에 받는 수(COMMENT.hearts)를 다 받았으면 더 있을 수 있고, 댓글은 한 장보다 하나를 더 받아 보아 더 있으면 그만큼은 있다
const heartCount = s => `좋아요 ${s.hearts.length}개${s.full ? ' 이상' : ''}`;
const commentCount = s => (s.more ? `댓글 ${s.comments.length + 1}개 이상` : `댓글 ${s.comments.length}개`);

export function createReactions(os, furniture) {
  const owner = isOwner(os);
  const homeId = owner ? sharedId() : os.boardId || null; // 좋아요와 댓글이 붙는 서버의 방 번호(코르크 보드와 같다)
  const known = new Map(); // 물건마다 받은 것 { ready: 받는 일, hearts, full, comments: 첫 장, more }

  // 누른 사람. 아이디가 있으면 아이디, 없으면 이름(쪽지에 마지막으로 쓴 닉네임이나 사용자 이름)
  const myName = () => nameOf(lastNick()) || nameOf(os.ownName()) || '손님';
  const whoAmI = () => {
    const handle = myHandle();
    return handle && HANDLE_RE.test(handle) ? { handle } : { name: myName() };
  };

  // 물건 하나의 좋아요와 첫 장의 댓글을 받는다. 받지 못하면 잊어서 다음에 다시 받는다
  function load(thing) {
    let s = known.get(thing);
    if (s) return s.ready;
    s = { loaded: false, hearts: [], full: false, comments: [], more: false };
    s.ready = Promise.all([fetchHearts(homeId, thing), fetchComments(homeId, thing)]).then(([hearts, comments]) => {
      s.hearts = hearts.hearts.map(cleanHeart).filter(Boolean);
      s.full = hearts.full;
      s.comments = comments.comments.map(cleanComment).filter(Boolean);
      s.more = comments.more;
      s.loaded = true;
      return s;
    }, err => {
      known.delete(thing);
      throw err;
    });
    known.set(thing, s);
    return s.ready;
  }

  // 서버에 방이 없을 때의 안내(코르크 보드와 같은 갈래). 주인에게는 링크를 만드는 곳으로 가는 단추를 같이 둔다
  function unavailable() {
    if (owner) {
      return [h('p', {}, '링크를 만들면 친구가 좋아요와 댓글을 남길 수 있습니다.'),
        h('div', { className: 'link-row react-go' }, button('공유하기 열기', () => { os.closeup?.close(); os.openApp('share'); }))];
    }
    if (linkCode(location.hash)) return [h('p', {}, '이 링크로는 좋아요와 댓글을 남길 수 없습니다.'), h('p', {}, '주인에게 새 링크를 받아 주세요.')];
    return [h('p', {}, '이 집에는 좋아요와 댓글을 남길 수 없습니다.')];
  }

  function row(item, onComments) {
    if (os.realHome) return null; // 튜토리얼 연습 방
    const thing = thingOf(furniture, item);
    const live = !!homeId && THING_RE.test(thing);
    const heart = owner ? null : h('button', { type: 'button', className: 'btn react-heart', 'aria-pressed': 'false', 'aria-label': '좋아요' });
    const count = button('좋아요', () => who(), 'btn react-count');
    const talk = button('댓글', () => onComments(), 'btn react-talk');
    const el = h('div', { className: 'react-row' }, heart, count, talk);
    let busy = false;

    const mine = s => s.hearts.find(x => x.uid === '?' || (!!x.uid && x.uid === myUid())); // '?'는 처음 누르는 사람의 답을 기다리는 좋아요(아래 toggle)
    const paint = s => {
      count.textContent = heartCount(s);
      talk.textContent = commentCount(s);
      if (heart) {
        const on = !!mine(s);
        heart.setAttribute('aria-pressed', String(on));
        heart.title = on ? '좋아요 취소' : '좋아요';
      }
    };

    // 좋아요를 누른 사람(단추 위의 작은 종이). 다시 누르거나 바깥을 누르면 닫는다
    let paper = null;
    const shut = () => {
      paper?.remove();
      paper = null;
      document.removeEventListener('pointerdown', outside, true);
    };
    const outside = e => { if (!paper?.contains(e.target) && e.target !== count) shut(); };
    function who() {
      if (paper) return shut();
      if (!live) return onComments(); // 안내는 댓글 창 자리에 뜬다
      const s = known.get(thing);
      if (!s?.loaded) return reload();
      if (busy) return;
      const names = s.hearts.map(x => h('li', { className: x.handle ? 'react-id' : '' }, x.handle ? `@${x.handle}` : x.name));
      paper = h('div', { className: 'react-who' },
        h('p', { className: 'react-who-head' }, '좋아요를 누른 사람'),
        names.length ? h('ul', {}, ...names) : h('p', {}, '아직 누른 사람이 없습니다.'),
        s.full ? h('p', { className: 'react-who-more' }, `최근 ${COMMENT.hearts}명까지 보입니다.`) : null);
      el.append(paper);
      paper.querySelectorAll('li').forEach(li => fitText(li)); // 넘치는 이름은 말줄임표로 끝내고 마우스를 올리면 전체가 보인다
      document.addEventListener('pointerdown', outside, true);
    }

    // 누르면 바로 하트를 바꾸고(서버의 답은 0.5초쯤 걸린다) 서버가 거절하면 되돌린다
    async function toggle() {
      const s = known.get(thing);
      if (!s?.loaded) return reload();
      if (busy) return;
      busy = true;
      shut();
      const was = mine(s);
      const me = whoAmI();
      const before = s.hearts;
      s.hearts = was ? s.hearts.filter(x => x !== was) : [{ uid: myUid() || '?', ...me, at: new Date().toISOString() }, ...s.hearts];
      paint(s);
      try {
        let uid;
        try {
          uid = await setHeart(homeId, thing, !was, me);
        } catch (err) {
          // 저장해 둔 아이디가 이 계정의 것이 아니게 되었으면(다른 브라우저에서 지웠다) 이름으로 다시 누른다
          if (was || !me.handle || err.reason !== 'denied') throw err;
          const named = { name: myName() };
          uid = await setHeart(homeId, thing, true, named);
          s.hearts = [{ uid, ...named, at: new Date().toISOString() }, ...before];
        }
        if (!was) s.hearts = s.hearts.map(x => (x.uid === '?' ? { ...x, uid } : x));
      } catch (err) {
        console.warn('좋아요를 바꾸지 못했다', err);
        s.hearts = before;
        os.toast(err.reason === 'signedout' ? OUT.visit : `좋아요를 ${was ? '취소하지' : '누르지'} 못했습니다. 잠시 후 다시 눌러 주세요.`, 7000);
      } finally {
        busy = false;
        if (el.isConnected) paint(s);
      }
    }

    // 받지 못했으면 누를 때 다시 받는다(받는 동안 누른 것은 받은 뒤 다시 눌러야 한다)
    function reload() {
      load(thing).then(paint, err => console.warn('좋아요와 댓글을 받지 못했다', err));
    }
    if (live) {
      heart?.addEventListener('click', toggle);
      reload();
    } else {
      heart?.addEventListener('click', () => onComments());
    }
    return el;
  }

  // 댓글 창. 가구 화면의 넣는 칸(.like-card) 자리에 뜬다
  function card(item, { title, back, className = '' }) {
    const thing = thingOf(furniture, item);
    const named = h('span', {}, title);
    const head = h('p', { className: 'like-card-head react-head' }, h('b', {}, '댓글'), named);
    // 긴 이름은 말줄임표로 끝내고 마우스를 올리면 전체가 보인다. 부르는 쪽이 창을 붙인 뒤에 재야 해서, 이 함수가 돌아간 바로 뒤(마이크로태스크)에 잰다
    const fitHead = () => { if (named.isConnected) fitText(named); };
    queueMicrotask(fitHead);
    const box = h('div', { className: `like-card react-card ${className}`.trim() }, head);
    const done = button('돌아가기', () => back());
    if (!homeId || !THING_RE.test(thing)) {
      box.append(h('div', { className: 'react-none' }, ...unavailable()), h('div', { className: 'link-row' }, done));
      setTimeout(() => done.focus(), 50);
      return box;
    }

    const list = h('div', { className: 'react-list' });
    const pager = h('div', { className: 'react-pager' });
    const error = h('p', { className: 'like-error', hidden: true });
    let comments = []; // 지금 장의 댓글(다듬은 것)
    let more = false;  // 이 장보다 먼저 남긴 댓글이 서버에 남았는지
    let page = null;   // 지금 장의 시작점. null이면 가장 최근 장이다
    let next = null;   // 지난 댓글을 받을 때의 시작점(이 장의 마지막 댓글)
    let busy = false;
    const say = (...lines) => list.replaceChildren(h('div', { className: 'react-empty' }, ...lines));

    // 첫 장은 단추 줄과 같이 기억해 둔 것을 쓴다. 지난 장과 댓글을 남기거나 지운 뒤의 첫 장은 새로 받는다
    async function show(from, fresh = false) {
      busy = true;
      try {
        let got;
        if (!from && !fresh) {
          got = await load(thing);
        } else {
          const r = await fetchComments(homeId, thing, from);
          got = { comments: r.comments.map(cleanComment).filter(Boolean), more: r.more };
          if (!from) Object.assign(known.get(thing) || {}, got); // 단추 줄의 댓글 수도 따라 바뀐다
        }
        page = from;
        comments = got.comments;
        more = got.more;
        next = comments[comments.length - 1] || null;
        paint();
      } catch (err) {
        console.warn('댓글을 받지 못했다', err);
        say(h('p', {}, '댓글을 불러오지 못했습니다.'), h('p', {}, '잠시 후 다시 눌러 주세요.'), button('다시 불러오기', () => !busy && show(from, fresh)));
        pager.replaceChildren();
      } finally {
        busy = false;
      }
    }

    function paint() {
      if (comments.length) {
        list.replaceChildren(...comments.map(commentEl));
        list.querySelectorAll('.react-name').forEach(el => fitText(el)); // 넘치는 닉네임은 말줄임표로 끝내고 마우스를 올리면 전체가 보인다
      } else if (page || more) say(h('p', {}, '이 장의 댓글을 모두 지웠습니다.'));
      else say(h('p', {}, '아직 남긴 댓글이 없습니다.'));
      list.scrollTop = 0;
      pager.replaceChildren(...[
        page ? button('최근 댓글', () => !busy && show(null, true)) : null,
        more ? button('지난 댓글', () => !busy && show(next)) : null,
      ].filter(Boolean)); // replaceChildren은 null을 "null" 글자로 넣는다(known-issues 50)
    }

    // 댓글 하나. 주인은 모든 댓글을, 손님은 이 브라우저로 남긴 댓글만 지울 수 있다
    function commentEl(c) {
      const mine = owner || (!!c.uid && c.uid === myUid());
      const el = h('div', { className: 'react-comment' },
        h('div', { className: 'react-meta' }, h('b', { className: 'react-name' }, c.name), h('span', {}, dateLabel(c.t)),
          mine ? button('지우기', () => ask(el, c), 'react-remove') : null),
        h('p', { className: 'react-text' }, c.text));
      return el;
    }

    // 지우기는 되돌릴 수 없어서 댓글 자리에 무엇이 일어나는지 띄우고 결과를 말하는 단추로 받는다(known-issues 32)
    function ask(el, c) {
      if (el.querySelector('.react-ask')) return;
      const keep = button('그대로 두기', () => layer.remove());
      const layer = h('div', { className: 'react-ask' },
        h('p', {}, '이 댓글을 지웁니다. 되돌릴 수 없습니다.'),
        h('div', { className: 'react-ask-row' },
          button('지우기', async e => {
            e.currentTarget.disabled = true;
            try {
              await removeComment(homeId, thing, c.id);
              comments = comments.filter(x => x.id !== c.id);
              if (!page) Object.assign(known.get(thing) || {}, { comments }); // 단추 줄의 댓글 수
              if (box.isConnected) paint();
            } catch (err) {
              console.warn('댓글을 지우지 못했다', err);
              layer.remove();
              os.toast(err.reason === 'signedout' ? OUT[os.mode] : '댓글을 지우지 못했습니다. 잠시 후 다시 눌러 주세요.', 7000);
            }
          }, 'btn'),
          keep));
      el.append(layer);
      keep.focus(); // Enter를 잘못 눌러 지우지 않게 그대로 두기에 둔다
    }

    box.append(list);
    // 손님은 창 아래에서 닉네임과 댓글을 써서 남긴다(쪽지와 같은 글자 수). 닉네임은 쪽지에 마지막으로 쓴 것을 미리 넣는다
    let send = null;
    let text = null;
    if (!owner) {
      const nick = h('input', { type: 'text', maxLength: COMMENT.name, value: nameOf(lastNick()) || nameOf(os.ownName()), autocomplete: 'off', 'aria-label': '닉네임' });
      nick.spellcheck = false; // h()는 false 값을 건너뛰므로 따로 끈다
      text = h('input', { type: 'text', maxLength: COMMENT.text, autocomplete: 'off', placeholder: '댓글을 써 주세요', 'aria-label': '댓글' });
      const count = h('span', { className: 'react-count-len' }, `0/${COMMENT.text}`);
      text.addEventListener('input', () => { count.textContent = `${text.value.length}/${COMMENT.text}`; });
      send = h('button', { type: 'submit', className: 'btn' }, '남기기');
      const fail = (msg, field) => {
        error.textContent = msg;
        error.hidden = false;
        field?.focus();
      };
      let sending = false;
      const submit = async e => {
        e.preventDefault();
        if (sending) return;
        const name = nameOf(nick.value);
        const body = fit(text.value, COMMENT.text);
        if (!name) return fail('닉네임이 비어 있습니다. 닉네임을 넣어 주세요.', nick);
        if (!body) return fail('댓글이 비어 있습니다. 댓글을 써 주세요.', text);
        sending = true;
        error.hidden = true;
        send.style.minWidth = `${send.offsetWidth}px`; // 글자가 바뀌어도 옆 단추가 밀리지 않게
        send.disabled = true;
        send.textContent = '남기는 중';
        try {
          await postComment(homeId, thing, { name, text: body });
          if (!box.isConnected) return;
          text.value = '';
          count.textContent = `0/${COMMENT.text}`;
          nick.value = name;
          await show(null, true); // 가장 최근 장을 다시 받아 남긴 댓글을 맨 위에 보인다
        } catch (err) {
          console.warn('댓글을 남기지 못했다', err);
          fail(err.reason === 'signedout' ? OUT.visit : '댓글을 남기지 못했습니다. 잠시 후 다시 눌러 주세요.');
        } finally {
          sending = false;
          send.disabled = false;
          send.textContent = '남기기';
        }
      };
      box.append(h('form', { className: 'react-form', onsubmit: submit }, nick, text, count, send));
    }
    box.append(error, h('div', { className: 'link-row react-foot' }, pager, done));
    say(h('p', {}, '댓글을 불러오는 중'));
    show(null);
    setTimeout(() => (text || done).focus(), 50);
    return box;
  }

  return { row, card };
}
