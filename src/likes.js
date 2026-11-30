// 주인이 가구마다 담아 두는 좋아하는 것(F12). 집 상태의 likes에 가구 id마다 한 칸씩 들어가서,
// 브라우저에 저장되고 공유 링크에도 담긴다(src/share.js). 주인은 내 컴퓨터에서 그 가구를 쓸 때 뜨는 화면에서 넣고 고친다.
//
//   computer   [{ url, name }]   즐겨찾기에 넣은 사이트 LIMIT.sites개까지(넣은 차례). name은 주인이 붙인 이름이고 없어도 된다.
//              2026-11-29 전에는 좋아하는 웹 게임 하나를 { url, name }으로 담았다. 그 저장본과 링크는 검사가 한 개짜리 목록으로 바꿔 연다
//   console    ['<앱 id>']       게임 폴더의 게임(data/apps.js의 folder: 'games') 가운데 주인이 고른 추천 게임 LIMIT.games개까지(고른 차례).
//              2026-11-18 전에는 하나만 골라 앱 id 글 하나('<앱 id>')로 담았다. 그 저장본과 링크는 검사가 한 개짜리 목록으로 바꿔 연다
//   bookshelf  [{ title, author, note, color, key }]   책 5권까지. note는 좋아하는 구절이나 고른 이유(줄바꿈 가능),
//              color는 표지 색 번호(0부터 LIMIT.bookColors - 1, 넣을 때 무작위로 정한다), key는 친구의 좋아요와 댓글을 찾는 열쇠(아래 "물건의 열쇠")
//   radio      [{ url, name, color }]   CD 6장까지. url은 스포티파이, 애플 뮤직의 앨범이나 플레이리스트, 유튜브의 영상이나 재생목록 링크(parseMusic이 알아보는 것만),
//              name은 주인이 붙인 CD 이름, color는 CD 색 번호(1부터 LIMIT.cdColors - 1). 0번 색(은색)이면 color를, 이름이 없으면 name을 적지 않는다.
//              이름 칸이 생기기 전(2026-11-14)에 넣은 CD는 { url }뿐이고, 화면은 서비스에서 받은 이름을 쓴다
//   tv         [{ title, year, by, link, poster, why, color, key }]   영화나 TV 시리즈 6편까지. by는 감독, link는 보러 갈 곳,
//              poster는 포스터 그림 주소(https), why는 추천 이유. 포스터가 없으면 color 색의 제목 카드를 건다. key는 책과 같다
//   test-paper [{ question, choices, answer }]   시험지의 객관식 문제 3개까지. choices는 보기 2~4개, answer는 정답 보기의 번호(0부터).
//              손님이 풀고 채점받는다(src/apps/test-paper-app.js). 링크에 담겨 손님 브라우저가 채점하므로 정답을 숨기지는 않는다(친구끼리 하는 퀴즈다)
//
// 손님 화면에도 뜨는 글이라 화면에는 h()의 자식(글자)으로만 넣고, 주소는 safeLink, safeImage, parseMusic을 거친 것만 쓴다.
// 그래서 주인이 넣은 글이나 링크(javascript: 주소 같은 것)로 손님 화면에서 스크립트가 돌지 않는다.
// 가구마다 개수와 글자 수를 LIMIT로 줄여 둔다. 방은 통째로 서버에 올라가는데, 서버는 방 글자를 src/cloud.js의 MAX_CODE자까지만 받고
// 넘으면 고친 방이 올라가지 않는다. 그래서 모든 칸을 꽉 채운 방도 그 안에 들어야 한다(node tools/link-fuzz.mjs가 잰다).
import { APP_BY_ID } from '../data/apps.js';

export const LIMIT = {
  url: 300,      // 주소 하나의 글자 수
  sites: 6,      // 컴퓨터의 즐겨찾기 사이트 수. 모두 한도까지 채우면 꽉 채운 방이 서버 한도에 거의 닿는다(2026-11-29에 29,849자, 한도 30,000자)
  siteName: 20,  // 즐겨찾기 사이트의 이름. 목록에는 한 줄로 쓰고 넘치면 말줄임표로 끝난다
  games: 4,      // 게임기의 추천 게임 수. 게임기 화면의 한 줄(네 칸, style.css의 .console-tiles)에 다 들어가 손님이 스크롤하지 않고 모두 본다
  books: 5,      // 책장의 책 권수
  bookTitle: 100, // 표지 이름표에는 제목이 네 줄, 작가가 두 줄까지 보이고 더 길면 말줄임표로 끝난다(src/apps/bookshelf-app.js의 cover)
  bookAuthor: 50,
  bookNote: 500, // 좋아하는 구절이나 고른 이유. 칸보다 길면 그 칸 안에서 스크롤한다
  bookColors: 8, // 표지 색 가짓수(src/apps/bookshelf-app.js의 BOOK_COLORS와 같아야 한다). TV의 제목 카드도 같은 색을 쓴다
  cds: 6,        // 라디오의 CD 장수
  cdName: 16,    // CD 이름. 펼친 CD 아래 라벨(124px, 13px 글자 두 줄)과 라디오 표시창(194px, 12px 글자 한 줄)에 한글 16자가 다 들어간다
  cdColors: 6,   // CD 색 가짓수(src/apps/radio-app.js의 CD_COLORS, style.css의 .cd[data-color]와 같아야 한다. tools/check.py가 본다)
  works: 6,      // TV의 작품 수
  workTitle: 40,
  workYear: 9,   // 2019, 2015~2016
  workBy: 30,    // 감독
  workWhy: 80,   // 추천 이유
  questions: 3,     // 시험지의 문제 수
  questionText: 30, // 문제 하나. 시험지(본문 폭 556px, 17px 글자)에 두 줄까지 든다
  choices: 4,       // 문제 하나의 보기 수(2개부터)
  choiceText: 12,   // 보기 하나. 두 칸으로 놓은 보기 자리(한 칸 250px)에 한 줄로 든다
};

// 글을 글자(코드 포인트) 단위로 나눈다. 이모지를 반으로 자르지 않으려는 것이고, 이미 반으로 잘려 들어온 조각(짝 없는 서러게이트)은 버린다.
// 반쪽 조각은 화면에 깨진 글자로 보이고, 링크에 담았다 풀면 다른 글자(U+FFFD)로 바뀐다.
const chars = text => Array.from(text).filter(ch => ch.length > 1 || ch < '\ud800' || ch > '\udfff');

// 한 줄 글. 글자가 아닌 값은 빈 글로, 줄바꿈과 제어 문자는 띄어쓰기로 바꾸고 max 글자까지만 남긴다(이모지를 반으로 자르지 않게 글자 단위로 센다).
export function line(value, max) {
  if (typeof value !== 'string') return '';
  return chars(value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()).slice(0, max).join('').trim();
}

// 여러 줄 글. 줄바꿈은 남기고(빈 줄은 하나까지), 다른 제어 문자는 띄어쓰기로 바꾼다.
export function para(value, max) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return chars(text).slice(0, max).join('').trim();
}

// ---------- 물건의 열쇠(F38) ----------
// 친구는 주인의 책, 작품, CD에 좋아요와 댓글을 남기고, 서버는 그것을 물건의 열쇠로 찾는다(src/cloud.js의 "좋아요와 댓글").
// 열쇠는 숫자와 영문 4글자이고, 주인이 그 물건을 고치거나 다른 물건을 빼서 차례가 바뀌어도 그대로여야 한다.
// 책과 작품은 제목을 고칠 수 있어서 열쇠를 물건에 담아 저장하고 링크에도 담는다(src/share.js의 packKeys).
// 열쇠가 없는 물건(새로 넣은 것, 열쇠가 생기기 전의 저장본과 링크)은 검사(keyed)가 제목으로 짓는다. 주인과 손님이 같은 글자에서 같은 열쇠를 얻는다.
// 같은 제목이 둘이면 뒤의 것은 다시 짓는다. 고칠 때는 열쇠를 그대로 넘긴다(src/apps/bookshelf-app.js, src/apps/tv-app.js).
// CD는 주소를 고칠 수 없어서(src/apps/radio-app.js의 form) 주소로 짓고 담지 않는다.
// 물건을 빼도 서버의 좋아요와 댓글은 남아서, 같은 제목이나 주소로 다시 넣으면 다시 보인다(링크를 지우면 모두 지운다)
const KEY_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const KEY_LENGTH = 4;
export const KEY_RE = /^[0-9A-Za-z]{4}$/;
// 글에서 열쇠를 짓는다(FNV-1a 해시를 62진법 네 자리로). 같은 글은 어느 브라우저에서나 같은 열쇠다
export function keyOf(text) {
  let hash = 0x811c9dc5;
  for (const ch of String(text)) hash = Math.imul(hash ^ ch.codePointAt(0), 0x01000193);
  let n = (hash >>> 0) % 62 ** KEY_LENGTH;
  let key = '';
  for (let i = 0; i < KEY_LENGTH; i++) {
    key = KEY_CHARS[n % 62] + key;
    n = Math.floor(n / 62);
  }
  return key;
}
// 목록의 열쇠를 고른다. 꼴이 맞는 열쇠는 앞의 것부터 지키고(같은 열쇠가 또 나오면 뒤의 것은 버린다), 없는 물건은 제목으로 짓는다
function keyed(list) {
  const taken = new Set();
  const kept = list.map(x => {
    const ok = KEY_RE.test(x.key || '') && !taken.has(x.key);
    if (ok) taken.add(x.key);
    return ok;
  });
  return list.map((x, i) => {
    if (kept[i]) return x;
    let n = 0;
    let key = keyOf(x.title);
    while (taken.has(key)) key = keyOf(`${x.title}\n${++n}`);
    taken.add(key);
    return { ...x, key };
  });
}
// 서버에서 물건을 부르는 이름: 가구 글자(책 B, 작품 T, CD R)와 열쇠. src/cloud.js의 THING_RE와 같은 꼴이다
const THING_LETTER = { bookshelf: 'B', tv: 'T', radio: 'R' };
export const thingOf = (furniture, item) => THING_LETTER[furniture] + (furniture === 'radio' ? keyOf(item.url ?? item.link) : item.key);

// 새로 넣는 책과 작품의 색 번호. 무작위로 고르되 목록의 마지막 것과 같은 색은 피한다(선반에서 책등이 붙어 보이지 않게).
export function nextColor(list) {
  const prev = list[list.length - 1]?.color;
  let color;
  do { color = Math.floor(Math.random() * LIMIT.bookColors); } while (color === prev);
  return color;
}

// 새 탭으로 여는 링크 주소. http와 https만 받고, 아이디와 비밀번호가 든 주소는 버린다. 못 쓰는 주소는 빈 글을 돌려준다.
export function safeLink(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const u = new URL(value.trim());
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return '';
    return u.href.length <= LIMIT.url ? u.href : '';
  } catch {
    return '';
  }
}

// 그림 주소(TV 포스터). 사이트가 https라서 https 그림만 받는다(http 그림은 브라우저가 막거나 경고한다).
export function safeImage(value) {
  const href = safeLink(value);
  return href.startsWith('https:') ? href : '';
}

// 라디오 CD 링크. 스포티파이와 애플 뮤직의 앨범, 플레이리스트와 유튜브의 영상 하나, 재생목록만 알아보고 { service, kind, id, link, embed }를 돌려준다.
// 주인이 넣은 주소를 그대로 창에 띄우지 않고, 알아본 id로 공식 플레이어 주소(embed)를 새로 만든다. 다른 페이지가 창에 뜨지 않게 하려는 것이다.
//   https://open.spotify.com/album/<22자 id>?si=...        https://open.spotify.com/intl-ko/playlist/<id>
//   https://music.apple.com/kr/album/<이름>/<숫자 id>      https://music.apple.com/kr/playlist/<이름>/pl.<id>
//   https://www.youtube.com/watch?v=<11자 id>              https://youtu.be/<id>?si=...    https://music.youtube.com/watch?v=<id>
//   https://www.youtube.com/playlist?list=<id>             https://music.youtube.com/playlist?list=<id>(유튜브 뮤직의 앨범도 이 모양이다)
// 유튜브 뮤직 주소는 같은 영상, 같은 재생목록의 유튜브 주소로 바꿔 둔다. 그래서 같은 노래가 두 번 들어가지 않고 공유 링크에서도 짧게 줄어든다.
// watch 주소에 list가 같이 붙어 있으면(재생목록을 듣다가 주소창에서 복사한 것) v의 영상 하나로 본다.
// 유튜브 플레이어는 개인정보 보호 모드 주소(youtube-nocookie.com)로 띄운다. 유튜브의 퍼가기 창에서 "개인정보 보호 모드 사용"을 켜면 나오는 주소다.
const YT_HOSTS = ['www.youtube.com', 'youtube.com', 'm.youtube.com', 'music.youtube.com'];
const YT_EMBED = 'https://www.youtube-nocookie.com/embed/';
export function parseMusic(value) {
  let u;
  try { u = new URL(String(value).trim()); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  if (u.host === 'open.spotify.com') {
    const m = u.pathname.match(/^\/(?:intl-[a-z]{2}(?:-[a-z]{2,4})?\/)?(album|playlist)\/([A-Za-z0-9]{22})\/?$/);
    if (!m) return null;
    return { service: 'spotify', kind: m[1], id: m[2], link: `https://open.spotify.com/${m[1]}/${m[2]}`, embed: `https://open.spotify.com/embed/${m[1]}/${m[2]}` };
  }
  if (u.host === 'music.apple.com' || u.host === 'embed.music.apple.com') {
    const m = u.pathname.match(/^\/([a-z]{2})\/(album|playlist)\/(?:([A-Za-z0-9%._~-]{1,150})\/)?(\d{4,12}|pl\.[A-Za-z0-9-]{8,64})\/?$/);
    if (!m || (m[2] === 'album') !== /^\d/.test(m[4])) return null; // 앨범은 숫자 id, 플레이리스트는 pl. id
    const path = `${m[1]}/${m[2]}/${m[3] ? m[3] + '/' : ''}${m[4]}`;
    return { service: 'apple', kind: m[2], id: m[4], cc: m[1], link: `https://music.apple.com/${path}`, embed: `https://embed.music.apple.com/${path}` };
  }
  if (u.host === 'youtu.be' || YT_HOSTS.includes(u.host)) {
    const path = u.pathname.replace(/\/$/, '');
    const v = u.host === 'youtu.be' ? path.slice(1) : path === '/watch' ? u.searchParams.get('v') : null;
    if (v != null) {
      if (!/^[A-Za-z0-9_-]{11}$/.test(v)) return null;
      return { service: 'youtube', kind: 'video', id: v, link: `https://www.youtube.com/watch?v=${v}`, embed: YT_EMBED + v };
    }
    const list = path === '/playlist' ? u.searchParams.get('list') : null;
    if (!list || !/^[A-Za-z0-9_-]{10,64}$/.test(list)) return null;
    return { service: 'youtube', kind: 'playlist', id: list, link: `https://www.youtube.com/playlist?list=${list}`, embed: `${YT_EMBED}videoseries?list=${list}` };
  }
  return null;
}

const SANITIZE = {
  computer(raw) {
    const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : []; // 목록이 아닌 { url, name }은 2026-11-29 전의 값이다
    const sites = [];
    for (const s of list) {
      const url = safeLink(s?.url);
      if (!url) continue; // 알아보지 못한 주소는 개수에 넣지 않는다
      const name = line(s.name, LIMIT.siteName);
      sites.push(name ? { url, name } : { url });
      if (sites.length === LIMIT.sites) break;
    }
    return sites.length ? sites : null;
  },
  console(raw) {
    const ids = typeof raw === 'string' ? [raw] : Array.isArray(raw) ? raw : []; // 글 하나는 2026-11-18 전의 값이다
    const games = [...new Set(ids.filter(id => typeof id === 'string' && APP_BY_ID[id]?.folder === 'games'))].slice(0, LIMIT.games);
    return games.length ? games : null;
  },
  bookshelf(raw) {
    if (!Array.isArray(raw)) return null;
    const books = raw.slice(0, LIMIT.books).map(b => {
      const book = { title: line(b?.title, LIMIT.bookTitle) };
      const author = line(b?.author, LIMIT.bookAuthor);
      const note = para(b?.note, LIMIT.bookNote);
      if (author) book.author = author;
      if (note) book.note = note;
      book.color = Number.isInteger(b?.color) && b.color >= 0 && b.color < LIMIT.bookColors ? b.color : 0;
      if (typeof b?.key === 'string') book.key = b.key; // 꼴과 겹침은 keyed가 본다
      return book;
    }).filter(b => b.title);
    return books.length ? keyed(books) : null;
  },
  radio(raw) {
    if (!Array.isArray(raw)) return null;
    const cds = [];
    for (const c of raw) {
      const url = parseMusic(c?.url)?.link;
      if (!url || cds.some(cd => cd.url === url)) continue; // 같은 CD가 둘이면 앞의 것만 남긴다
      const cd = { url };
      const name = line(c.name, LIMIT.cdName);
      if (name) cd.name = name;
      if (Number.isInteger(c.color) && c.color > 0 && c.color < LIMIT.cdColors) cd.color = c.color;
      cds.push(cd);
      if (cds.length === LIMIT.cds) break;
    }
    return cds.length ? cds : null;
  },
  tv(raw) {
    if (!Array.isArray(raw)) return null;
    const works = raw.slice(0, LIMIT.works).map(w => {
      const work = { title: line(w?.title, LIMIT.workTitle) };
      const extra = {
        year: line(w?.year, LIMIT.workYear),
        by: line(w?.by, LIMIT.workBy),
        link: safeLink(w?.link),
        poster: safeImage(w?.poster),
        why: para(w?.why, LIMIT.workWhy),
      };
      for (const [k, v] of Object.entries(extra)) if (v) work[k] = v;
      work.color = Number.isInteger(w?.color) && w.color >= 0 && w.color < LIMIT.bookColors ? w.color : 0;
      if (typeof w?.key === 'string') work.key = w.key;
      return work;
    }).filter(w => w.title);
    return works.length ? keyed(works) : null;
  },
  // 빈 보기는 빼고 앞으로 당기며, 정답 번호도 당긴 자리로 옮긴다. 문제가 비었거나 보기가 둘보다 적거나 정답이 빈 보기를 가리키면 그 문제를 버린다
  'test-paper'(raw) {
    if (!Array.isArray(raw)) return null;
    const list = raw.slice(0, LIMIT.questions).map(q => {
      const question = line(q?.question, LIMIT.questionText);
      const kept = (Array.isArray(q?.choices) ? q.choices.slice(0, LIMIT.choices) : [])
        .map((c, i) => [line(c, LIMIT.choiceText), i]).filter(([c]) => c);
      const answer = kept.findIndex(([, i]) => i === q?.answer);
      return question && kept.length >= 2 && answer >= 0 ? { question, choices: kept.map(([c]) => c), answer } : null;
    }).filter(Boolean);
    return list.length ? list : null;
  },
};

// 저장본이나 링크에서 온 likes는 손으로 고쳐졌을 수 있으므로 늘 이걸 거친다. 모르는 가구와 비어 있는 칸은 버린다.
export function sanitizeLikes(raw) {
  const likes = {};
  if (!raw || typeof raw !== 'object') return likes;
  for (const [id, clean] of Object.entries(SANITIZE)) {
    const value = Object.hasOwn(raw, id) ? clean(raw[id]) : null;
    if (value != null) likes[id] = value;
  }
  return likes;
}

// 가구 하나의 칸을 바꾸고 저장한다. value가 null이면 그 칸을 비운다. 다듬어진 값을 돌려준다.
// 튜토리얼 연습 방에서는 os.saveHome이 저장하지 않으므로 연습 방에 넣은 것은 저장되지 않는다(known-issues 40).
export function setLike(os, id, value) {
  os.home.likes = sanitizeLikes({ ...os.home.likes, [id]: value });
  os.saveHome(false);
  return os.home.likes[id] ?? null;
}

// 지금 화면이 주인의 컴퓨터인지(손님은 넣거나 고치지 못한다)
export const isOwner = os => os.mode === 'edit';
