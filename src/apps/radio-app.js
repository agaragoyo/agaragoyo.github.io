// 가구 기믹: 라디오(F12). 누르면 라디오를 가까이 보며 주인이 넣어 둔 CD가 위에 펼쳐진다.
// CD 하나를 고르면 그 CD가 라디오의 CD 창으로 들어간 뒤 재생 단추가 꾹 눌리고 CD가 돈다. 그러면 스포티파이, 애플 뮤직, 유튜브의
// 공식 플레이어가 옆의 작은 창(OS 창)에 열린다. 미리 듣기 길이는 서비스가 정한다(스포티파이와 애플 뮤직은 로그인하지 않으면 노래마다 30초쯤, 2026-11-10 정함).
// 유튜브(2026-11-14)는 로그인 없이 끝까지 듣고 광고가 나올 수 있다. 유튜브 API 서비스의 최소 기능 요건
// (developers.google.com/youtube/terms/required-minimum-functionality)에 따라 플레이어를 200×200px보다 작게 띄우지 않고,
// 플레이어 앞에 다른 그림을 겹치지 않는다(os.showingVideo가 화면 전체의 효과를 끄고 화면 보호기를 멈춘다).
// 재생을 시작하는 섬네일은 120×70px보다 커야 하는데 CD 가운데 그림은 76px이라, 유튜브 CD에는 섬네일을 깔지 않고 주인이 고른 색과 이름만 쓴다.
// 일부 공식 뮤직비디오처럼 다른 사이트에서 재생을 막아 둔 영상은 플레이어가 오류를 알린다(IFrame Player API의 onError). 그러면 아래 안내 줄에 할 일을 쓴다.
// 유튜브 재생목록 CD는 곡을 넘길 방법이 없다는 제보(2026-11-15)에 따라 플레이어 바로 아래에 "이전 곡", "다음 곡" 단추를 둔다(IFrame Player API의
// previousVideo, nextVideo). 자리는 음악 창이다. 음악 창은 라디오를 내려놓은 뒤에도 남고 친구 집 배경음악이 저절로 연 창에도 쓰이지만, 라디오 화면은 그렇지 않다.
// 라디오 윗면에는 ▶ ■ ⏏가 있고 앞면의 CD 창과 표시창 둘레에는 .btn 둘(각 85px쯤)이 들어갈 자리가 없으며, 그 아래 줄(.radio-tools)은 주인이 CD를 넣고 고치는 줄이다.
// 단추는 iframe 밖의 줄이라 플레이어 위에는 겹치지 않는다. 영상 하나와 스포티파이, 애플 뮤직의 플레이어는 곡 목록이 플레이어 안에 있어 단추를 두지 않는다.
// 앨범처럼 이전 곡과 다음 곡이 무엇인지, 목록 전체를 보고 싶다는 요청(2026-11-15)에 따라 단추 줄 아래에 두 곡의 이름을 한 줄씩 보이고,
// 단추 줄의 "목록 보기"가 곡 목록을 따로 연 창에 띄운다. 곡 정보는 src/apps/radio-tracks.js가 맡는다(곡이 저절로 넘어가도 따라 바뀐다).
// 다른 CD를 고르면 든 CD와 바뀌고, 꺼내기 단추(삼각형과 막대)는 음악을 멈추고 든 CD를 펼친 줄의 제자리로 돌려놓는다.
// 든 CD의 제자리는 점선 동그라미로 남긴다. 아예 비우면 CD가 한 장뿐일 때 펼친 줄이 텅 비어 고장 난 것처럼 보였다.
// 라디오를 내려놓아도 음악 창은 남아서 방을 걸으며 듣고, 음악 창이 열려 있는 동안 사이트 배경음악은 멈춘다.
// CD 가운데의 앨범 표지는 볼 때마다 서비스의 공개 정보(스포티파이 oEmbed, 애플 iTunes 조회)에서 받는다. 키가 필요 없다. 유튜브는 oEmbed에서 이름만 받는다.
// CD마다 주인이 이름과 색을 정한다(2026-11-14). 애플 뮤직 플레이리스트는 표지와 이름을 받을 길이 없어서, 여러 장을 넣으면
// 모두 "애플 뮤직 플레이리스트"라는 같은 이름과 같은 그림이라 어느 CD가 어느 플레이리스트인지 알 수 없다는 제보가 있었다.
// 넣는 칸은 받아 온 이름을 이름 칸에 미리 채우고, 색은 다른 CD가 쓰지 않은 색을 먼저 골라 둔다. 그래서 주인이 손대지 않아도 CD가 서로 달라 보인다.
// 이름이 없는 옛 CD(이름 칸이 생기기 전에 넣은 것)는 예전처럼 받은 이름을 쓴다.
// 주인(내 컴퓨터)에게는 CD 넣기와 고치기, 지우기 단추가 있고 손님에게는 없다. 넣은 CD는 likes.radio에 저장되고 공유 링크에도 담긴다(src/likes.js).
// 목록에서 지우는 단추를 다른 가구처럼 "빼기"라고 하면 라디오에서 꺼내기로 읽혀서, 라디오만 "지우기"라고 쓴다.
// 실험실의 친구 집 배경음악(home-bgm)을 켜면 친구 집에 들어올 때 누르지 않아도 음악 창이 열린다(맨 아래 startHomeMusic).
// 라디오 아래 단추 줄에 라디오에 든 CD의 좋아요와 댓글 단추가 있다(src/reactions.js, F38). CD의 열쇠는 주소로 지어서 이름과 색을 고쳐도 그대로다.
import { h, reduceMotion, fitText } from '../util.js';
import { CHROME_W, CHROME_H } from '../win.js';
import { DESK_W } from '../config.js';
import { holdMusic, watchMusic } from '../sound.js';
import { openCloseup } from '../closeup.js';
import { labOn } from '../labs.js';
import { LIMIT, parseMusic, setLike, isOwner, line } from '../likes.js';
import { createTracks, hasTracks } from './radio-tracks.js';
import { createReactions } from '../reactions.js';
import { APP_BY_ID } from '../../data/apps.js';
import { BY_ID } from '../../data/furniture.js';

// 라디오 틀 그림(style.css의 .radio-body 배경)은 CSS가 받아서, 라디오를 처음 여는 순간에야 받으면 틀이 늦게 뜬다. 이 모듈을 읽을 때 미리 받아 둔다
const FRAME = new Image();
FRAME.src = 'assets/closeup/radio-frame.png';

const KIND = {
  spotify: { album: '스포티파이 앨범', playlist: '스포티파이 플레이리스트' },
  apple: { album: '애플 뮤직 앨범', playlist: '애플 뮤직 플레이리스트' },
  youtube: { video: '유튜브 영상', playlist: '유튜브 재생목록' },
};
const label = m => KIND[m.service][m.kind];
// CD 색 이름(likes의 color 번호 순서). 색은 style.css의 .cd[data-color]에 있고, 개수는 LIMIT.cdColors와 같다(tools/check.py가 본다)
const CD_COLORS = ['은색', '금색', '파란색', '초록색', '분홍색', '보라색'];
// 새 CD의 색: 다른 CD가 쓰지 않은 색 가운데 앞의 것. 넣을 수 있는 CD 장수만큼 색이 있어서 넣는 칸이 열릴 때는 늘 하나가 남는다
const freeColor = list => Math.max(0, CD_COLORS.findIndex((_, i) => !list.some(m => m.color === i)));
// 저장하는 모양. 빈 이름과 0번 색(은색)은 likes의 검사가 지운다
const saved = m => ({ url: m.link, name: m.name, color: m.color });

// CD에 쓰는 이름: 주인이 붙인 이름. 이름이 없는 옛 CD는 서비스에서 받은 이름을, 그것도 못 받으면 서비스 이름을 쓴다.
// 받는 동안 그 자리(라디오 표시창)에 다른 CD가 들어왔으면 받은 이름을 쓰지 않는다
const naming = new WeakMap();
function nameOf(m, el) {
  naming.set(el, m);
  el.textContent = m.name || label(m);
  if (el.isConnected) fitName(el);
  if (!m.name) loadMeta(m).then(info => { if (info?.title && naming.get(el) === m) { el.textContent = info.title; fitName(el); } });
}
// 펼친 CD의 이름은 띄어쓰기에서 줄을 바꾼다(style.css의 .cd-name). 짧은 낱말 뒤에 긴 낱말이 오면 그렇게 해서 두 줄을 넘는
// 이름("가나다라 마바사아자차 카타파하")이 있어서, 그런 이름만 글자 사이에서도 줄을 바꿔 16자가 두 줄에 다 들어가게 한다.
// 그래도 넘치는 이름(이모지 16개, 서비스에서 받은 긴 이름)은 말줄임표로 끝나므로 CD에 마우스를 올리면 전체가 보이게 한다.
// 한 줄인 라디오 표시창도 같다(known-issues 83)
function fitName(el) {
  fitText(el, el.closest('.cd-pick') || el);
}
// 공식 플레이어 높이(서비스가 권하는 크기). 창 안쪽은 플레이어와 아래 안내 줄이다.
// 유튜브는 16:9 영상이라 폭 340px이면 191px이 맞지만, 플레이어를 200×200px보다 작게 띄우지 말라는 요건에 맞춰 200px로 둔다
const PLAYER = { spotify: 352, apple: 450, youtube: 200 };
const PLAYER_W = 340;
const NOTE_H = 34; // 플레이어 아래 안내 한 줄. 두 줄이 되는 안내(유튜브 오류)는 창을 그만큼 늘린다
// 플레이어 아래 안내: 로그인하지 않은 사람이 어디까지 듣는지
const NOTE = {
  spotify: '로그인하지 않으면 노래마다 30초쯤 미리 듣습니다.',
  apple: '로그인하지 않으면 노래마다 30초쯤 미리 듣습니다.',
  youtube: '로그인 없이 끝까지 듣고, 광고가 나올 수 있습니다.',
};
// 넣는 칸에서 유튜브 oEmbed가 재생할 수 없다고 알린 CD(fetchMeta의 gone)의 안내: GONE[영상이나 재생목록][막힘이나 없음].
// 일어난 일과 할 일을 한 줄씩 쓴다(이어 쓰면 넣는 칸의 한 줄 폭에서 "주세/요."처럼 꺾인다). 막힌 영상과 막힌 재생목록은 할 일이 달라 따로 쓴다.
// 일부 공개로 바꾸라고는 쓰지 않는다. 일부 공개인데도 막힌 재생목록이 있었다(known-issues 79)
const GONE = {
  video: {
    blocked: ['다른 사이트에서는 재생할 수 없는 영상입니다.', '다른 영상의 주소를 넣어 주세요.'],
    missing: ['찾을 수 없는 영상입니다.', '공유 링크를 다시 복사해 넣어 주세요.'],
  },
  playlist: {
    blocked: ['다른 사이트에서는 재생할 수 없는 재생목록입니다.', '공개로 바꾸거나 곡 하나의 주소를 넣어 주세요.'],
    missing: ['찾을 수 없는 재생목록입니다.', '비공개라면 공개로 바꿔 주세요.'],
  },
};

// CD 이름과 표지. 링크마다 한 번만 받는다. 못 받으면 이름 대신 서비스 이름을 쓴다.
// 재생할 수 없다는 답(gone)만은 받아 두지 않는다. 주인이 유튜브에서 고친 뒤(비공개 재생목록을 공개로) 넣기를 다시 누르면 다시 묻는다(known-issues 71)
const meta = new Map();
function loadMeta(m) {
  if (!meta.has(m.link)) {
    meta.set(m.link, fetchMeta(m).catch(() => null).then(info => {
      if (info?.gone) meta.delete(m.link);
      return info;
    }));
  }
  return meta.get(m.link);
}
async function fetchMeta(m) {
  let info = null;
  if (m.service === 'spotify') {
    const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(m.link)}`);
    if (r.ok) { const d = await r.json(); info = { title: d.title, art: d.thumbnail_url }; }
  } else if (m.service === 'youtube') {
    // 유튜브 oEmbed는 키 없이 이 사이트에서 바로 부를 수 있다(CORS). 재생목록은 목록 이름이 온다. 섬네일은 깔지 않는다(맨 위 설명).
    // 넣을 수 없는 CD는 400(없는 영상, 모양이 틀린 주소), 404(없거나 보이지 않는 재생목록), 401(퍼가기를 막은 영상), 403(2026-11-15에 비공개로 보인
    // 재생목록)으로 답한다. 번호의 뜻은 문서에 없고 날마다 달랐으므로 넷 모두 넣을 수 없는 것으로 보고(gone), 안내는 영상과 재생목록으로 나눈다.
    // 일부 공개인 재생목록은 200으로 답한 것도 401로 답한 것도 있다(known-issues 79). 그 밖의 답(5xx, 429)은 답 없음이다
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(m.link)}`);
    if (r.status === 401 || r.status === 403) return { title: '', art: '', gone: 'blocked' };
    if (r.status === 400 || r.status === 404) return { title: '', art: '', gone: 'missing' };
    if (r.ok) info = { title: (await r.json()).title, art: '' };
  } else if (m.kind === 'album') {
    const r = await fetch(`https://itunes.apple.com/lookup?id=${m.id}&country=${m.cc}`);
    const a = r.ok ? (await r.json()).results?.[0] : null;
    if (a) info = { title: a.collectionName, art: a.artworkUrl100?.replace('100x100bb', '300x300bb') };
  }
  if (!info) return null;
  // 받은 값도 남의 글이다. 이름은 글자로만 쓰고, 그림은 https 주소일 때만 쓴다
  const title = typeof info.title === 'string' ? info.title.slice(0, 80) : '';
  const art = typeof info.art === 'string' && /^https:\/\/[^\s"'()]+$/.test(info.art) ? info.art : '';
  return { title, art };
}

// 유튜브 IFrame Player API(유튜브의 공식 스크립트). 플레이어가 알리는 오류를 받으려고 한 번만 받아 둔다.
// 못 받아도(막혔거나 끊겼다) 플레이어는 돌고, 오류는 플레이어 안의 유튜브 안내로만 보인다
let ytApi = null;
function youtubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  ytApi ||= new Promise((resolve, reject) => {
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { before?.(); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { ytApi = null; s.remove(); reject(new Error('youtube iframe api')); };
    document.head.append(s);
  });
  return ytApi;
}

// 플레이어 주소. 유튜브는 IFrame Player API로 오류를 받으려고 enablejsapi와 이 사이트 주소(origin)를 붙이고, 재생 단추가 눌린 뒤에 여는 창이라
// 바로 흘러나오게 autoplay를 켠다(자동 재생은 플레이어가 보일 때 하라는 요건대로, 창이 열리며 보인다). hl=ko는 플레이어 안의 글을 한국어로 띄운다
function playerSrc(m) {
  if (m.service !== 'youtube') return m.embed;
  const u = new URL(m.embed);
  for (const [k, v] of Object.entries({ enablejsapi: '1', origin: location.origin, autoplay: '1', hl: 'ko' })) u.searchParams.set(k, v);
  return u.href;
}

// 유튜브 플레이어(iframe)에 API를 이어 붙여 재생하지 못한 영상을 알린다(onError). 돌려준 함수는 이어 붙인 것을 뗀다(그 iframe도 문서에서 빠진다).
// 문서는 100(없거나 비공개)과 101, 150(다른 사이트에서 재생을 막음)을 나누지만, 2026-11-14에 재 보니 없는 영상도 150으로 왔다.
// 라벨이 막아 둔 공식 뮤직비디오(릭 애슬리, 데스파시토)는 127.0.0.1에서 띄우면 150이고 localhost에서는 재생된다(사이트마다 막는다).
// 재생목록 안의 막힌 곡은 유튜브가 목록에서 빼고 틀어서 오류가 오지 않는다.
// onReady(yt)는 플레이어가 명령(소리 끄기와 켜기, 곡 넘기기)을 받을 수 있게 되면 불린다. onState(상태 번호)는 재생 상태가 바뀔 때마다 불리고,
// 재생목록에서는 곡이 바뀔 때(단추를 눌렀을 때와 저절로 넘어갈 때)마다 상태가 바뀐다. 상태 번호는 YT.PlayerState(1 재생, 2 멈춤, 3 받는 중, 0 끝)다.
// onLost는 API 스크립트를 받지 못해 명령을 보낼 길이 없을 때 불린다
function watchYouTube(frame, { onError, onReady, onState, onLost }) {
  let yt = null;
  let gone = false;
  youtubeApi().then(YT => {
    if (!gone) {
      yt = new YT.Player(frame, {
        host: 'https://www.youtube-nocookie.com',
        events: { onError: e => onError(e.data), onReady: () => !gone && onReady(yt), onStateChange: e => !gone && onState(e?.data) },
      });
    }
  }).catch(() => { if (!gone) onLost?.(); });
  return () => {
    gone = true;
    try { yt?.destroy(); } catch { /* 이미 떼어진 플레이어 */ }
  };
}

// 유튜브가 재생하지 못한 CD의 안내: 일어난 일과 할 일. 플레이어 안에는 유튜브의 안내("이 동영상은 볼 수 없습니다", "YouTube에서 보기")가 따로 뜬다.
// 막혔는지 지워졌는지는 오류 번호로 가릴 수 없어(위) 한 문장으로 쓴다. 주인은 CD를 바꾸고, 손님은 유튜브에서 듣는다.
// 두 문장을 한 줄씩 쓴다(이어 쓰면 340px 창에서 "들어 / 주세요"처럼 꺾인다)
const youtubeError = (m, owner) => [
  `이 ${m.kind === 'playlist' ? '재생목록' : '영상'}은 여기서 재생할 수 없습니다.`,
  owner ? '이 CD를 지우고 다른 주소를 넣어 주세요.' : '유튜브에서 들어 주세요.',
];

// 넣어 둔 CD: 알아본 링크(parseMusic)에 주인이 붙인 이름과 색 번호를 더한 것
const cdsOf = os => (os.home.likes.radio || []).map(c => {
  const m = parseMusic(c.url);
  return m && { ...m, name: c.name || '', color: c.color || 0 };
}).filter(Boolean);

// 음악 창은 라디오 화면보다 오래 산다(라디오를 내려놓아도 남는다)
let player = null;   // { win, frame, note, m, stop, load, yt, failed, heard, auto, keep } 열려 있는 음악 창. failed는 플레이어가 오류를 알렸다는 것, heard는 음악이 나오는 중이라는 것(아래 hearing)
let onPlayerGone = null; // 열려 있는 라디오 화면이 음악 창이 닫힌 것을 알 때 부를 함수

// 음악 창의 음악이 실제로 나오는지 알아내는 방법(방의 라디오 위 음표, src/radio-notes.js). 플레이어마다 알 수 있는 것이 다르다.
// 유튜브는 플레이어가 알리는 재생 상태(onState)로 안다. 재생이면 나오고, 멈춤과 끝이면 나오지 않으며, 받는 중이면 앞의 상태를 그대로 둔다
// (곡이 넘어갈 때마다 받는 중을 거쳐서 음표가 깜박이지 않게, 자동 재생이 막혀 시작하지 못한 플레이어에는 음표가 뜨지 않게).
// 곡 앞에 광고가 붙으면 광고 동안 플레이어는 받는 중과 시작 전(-1)만 알리고, 곡이 시작될 때 재생을 알린다. 그래서 광고 동안에는 음표가 없다
// (2026-11-29 배포 주소에서 잼. 31초 광고 뒤 곡이 시작될 때 음표가 떴다. 광고와 자동 재생이 막힌 것은 상태로 가릴 수 없다).
// API 스크립트를 받지 못해 상태를 모르면(onLost) 자동 재생을 켜 두고 틀었으니 나온다고 본다.
// 스포티파이와 애플 뮤직은 재생 상태를 알려 주지 않고, 플레이어 안을 누르기 전에는 재생되지 않는다(맨 아래 설명).
// 그래서 플레이어 안을 누르면(이 문서의 window에 blur가 오고 초점이 플레이어로 간다, known-issues 36) 그때부터 나온다고 본다.
// 플레이어 안의 멈춤 단추로 멈춘 것은 알 수 없어서, 그 뒤로는 창을 닫거나 다른 CD로 바꿀 때까지 나온다고 본다
const hearing = (state, was) => state === 1 || (state === 3 && was);

// auto: 친구 집 배경음악(맨 아래 startHomeMusic)으로 저절로 연 창. 손님이 라디오에서 CD를 고르면 보통 음악 창이 된다(keep)
function openPlayer(os, app, m, auto = false) {
  if (player) {
    // 다른 CD로 바꾸면 같은 창에서 플레이어만 바꾼다. 같은 CD면 창만 앞으로 가져온다(듣던 곳에서 끊기지 않게)
    player.keep();
    if (player.m.link !== m.link) player.load(m);
    player.win.focus();
    return;
  }
  let release = null;
  let quiet = null; // 저절로 튼 음악이 사이트 배경음악처럼 소리를 끄고 켜는 동안, 그만 듣는 함수(watchMusic)
  let muted = false;
  // 음악이 나오는지 방에 알린다(src/os.js의 radioPlaying). 오류가 났거나 저절로 튼 음악의 소리를 끈 동안은 나오지 않는다
  const tell = () => os.radioPlaying(!!player?.heard && !player.failed && !muted);
  // 스포티파이와 애플 뮤직의 플레이어 안을 누른 것(위 hearing의 설명). 초점이 옮겨 간 뒤에 보려고 잠깐 기다린다(src/win.js와 같다)
  const touched = () => setTimeout(() => {
    if (!player || player.heard || player.m.service === 'youtube' || document.activeElement !== player.frame) return;
    player.heard = true;
    tell();
  });
  const owner = isOwner(os);
  const win = os.wm.open({
    key: 'radio-player',
    app,
    title: app.title,
    width: PLAYER_W,
    height: PLAYER[m.service] + NOTE_H,
    flush: true,
    build(body) {
      body.classList.add('radio-player');
      const note = h('p', { className: 'radio-player-note' });
      // 곡 넘기기 단추(맨 위 설명). 재생목록 CD에서만 보이고, 플레이어가 명령을 받을 수 있는 동안만 켠다. 준비하는 중이나 오류가 난 뒤에는 쉬는 단추다
      const skipBtn = (text, title, go) => h('button', {
        type: 'button',
        className: 'btn',
        title,
        disabled: true,
        onclick: () => {
          try { go(player?.yt); } catch { /* 이미 떼어진 플레이어 */ }
        },
      }, text);
      const prevBtn = skipBtn('이전 곡', '재생목록의 이전 곡', yt => yt?.previousVideo());
      const nextBtn = skipBtn('다음 곡', '재생목록의 다음 곡', yt => yt?.nextVideo());
      // 이전 곡과 다음 곡의 이름 두 줄과 곡 목록 창(src/apps/radio-tracks.js). "목록 보기" 단추는 같은 단추 줄에, 이름 줄은 그 아래에 둔다
      const tracks = createTracks(os, app, { music: () => player?.win, width: PLAYER_W });
      const skips = h('div', { className: 'radio-player-skips', hidden: true }, prevBtn, nextBtn, tracks.listBtn);
      const syncSkips = () => { prevBtn.disabled = nextBtn.disabled = !player?.yt || player.failed; };
      body.append(skips, tracks.lines, note);
      // 창 높이를 플레이어와 단추 줄, 이름 줄, 안내 줄에 맞춘다(키운 창은 그대로 둔다)
      const fit = () => {
        if (player?.win && !player.win.maximized) player.win.el.style.height = `${PLAYER[player.m.service] + skips.offsetHeight + tracks.lines.offsetHeight + note.offsetHeight + CHROME_H}px`;
      };
      // CD 하나의 플레이어를 띄운다. 서비스마다 주소와 높이가 달라 CD를 바꿀 때마다 새로 만든다
      const load = cd => {
        const frame = h('iframe', {
          title: '음악 플레이어',
          allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture',
          referrerPolicy: 'strict-origin-when-cross-origin', // 유튜브는 이 사이트 주소(Referer)가 오지 않으면 재생하지 않는다(오류 153)
          loading: 'eager',
        });
        frame.style.height = `${PLAYER[cd.service]}px`;
        frame.src = playerSrc(cd);
        if (player.frame) player.frame.replaceWith(frame);
        else body.prepend(frame);
        player.stop?.(); // 앞 CD의 플레이어에 이어 붙인 API를 뗀다(새 iframe을 넣은 뒤에 떼야 새것이 빠지지 않는다)
        Object.assign(player, { frame, m: cd, stop: null, yt: null, failed: false, heard: false }); // 새 플레이어는 틀기 시작할 때까지 음악이 나오지 않는다(hearing)
        note.textContent = NOTE[cd.service];
        skips.hidden = !hasTracks(cd);
        tracks.reset(cd); // 이름 줄도 재생목록 CD에서만 보이고, 열려 있던 곡 목록 창은 다른 재생목록이면 그 목록으로 바뀌고 아니면 닫힌다
        syncSkips();
        if (cd.service === 'youtube') {
          player.stop = watchYouTube(frame, {
            onError: () => {
              if (player?.frame !== frame) return;
              // 저절로 튼 CD가 재생되지 않으면 다음 유튜브 CD를 튼다. 남은 CD가 없으면 라디오에서 고를 때처럼 안내한다
              const next = player.auto && nextAuto(os, cd);
              if (next) return setTimeout(() => player?.frame === frame && load(next));
              const [what, todo] = youtubeError(cd, owner);
              note.replaceChildren(what, h('br'), todo);
              player.failed = true;
              tracks.stop(); // 재생하지 못하는 재생목록의 곡 정보는 거둔다
              syncSkips();
              fit();
              tell();
            },
            onReady: yt => {
              if (player?.frame !== frame) return;
              player.yt = yt;
              tracks.ready(yt);
              syncSkips();
              if (muted) yt.mute();
              // 플레이어가 API보다 먼저 재생을 시작했으면 상태가 바뀌었다는 알림이 오지 않으므로 지금 상태를 한 번 읽는다
              let state;
              try { state = yt.getPlayerState?.(); } catch { /* 이미 떼어진 플레이어 */ }
              if (typeof state === 'number') player.heard = hearing(state, player.heard);
              tell();
            },
            onState: state => {
              if (player?.frame !== frame) return;
              tracks.refresh();
              player.heard = hearing(state, player.heard);
              tell();
            },
            onLost: () => {
              // API 스크립트를 받지 못했다(막았거나 연결이 끊겼다). 플레이어는 돌지만 명령을 보낼 길이 없어 곡 넘기기 단추와 곡 이름은 거둔다
              if (player?.frame !== frame) return;
              skips.hidden = true;
              tracks.stop();
              fit();
              player.heard = true; // 재생 상태도 알 수 없다. 자동 재생을 켜 두고 틀었으니 나온다고 본다(hearing)
              tell();
            },
          });
        }
        os.showingVideo(cd.service === 'youtube');
        fit();
        tell();
      };
      // 저절로 튼 음악의 소리를 끄고 켠다. 유튜브 플레이어만 명령을 받는다(맨 아래 설명). 명령을 받기 전이면 받을 수 있게 될 때 끈다(load의 onReady)
      const mute = on => {
        muted = on;
        try {
          if (on) player.yt?.mute();
          else player.yt?.unMute();
        } catch { /* 이미 떼어진 플레이어 */ }
        tell();
      };
      // 손님이 라디오에서 CD를 고르면 그때부터는 보통 음악 창이다(창이 뒤로 가도 소리를 끄지 않는다, F27)
      const keep = () => {
        if (!player.auto) return;
        player.auto = false;
        quiet?.();
        quiet = null;
        if (muted) mute(false);
      };
      player = { win: null, frame: null, note, m, stop: null, load, yt: null, failed: false, heard: false, auto, keep };
      release = holdMusic('radio', 'own'); // 사이트 배경음악과 겹치지 않게 멈춘다
      if (auto) quiet = watchMusic('radio', on => mute(!on)); // 사이트 배경음악이 날 자리에서만 들린다(src/sound.js)
      window.addEventListener('blur', touched);
      return () => {
        quiet?.();
        release?.();
        player.stop?.();
        tracks.destroy(); // 곡 목록 창도 같이 닫는다
        os.showingVideo(false);
        window.removeEventListener('blur', touched);
        os.radioPlaying(false); // 방의 라디오 위 음표를 거둔다
        player = null;
        onPlayerGone?.();
      };
    },
  });
  player.win = win;
  player.load(m);
  // 옆의 작은 창: 바탕화면 오른쪽 위에 둔다(라디오 화면은 왼쪽으로 비킨다)
  win.el.style.left = `${DESK_W - (PLAYER_W + CHROME_W) - 28}px`;
  win.el.style.top = '72px';
}

export function openRadioApp(os, app) {
  const owner = isOwner(os);
  const cds = () => cdsOf(os);
  if (!owner && !cds().length) return os.say('넣어 둔 CD가 없네.');

  return openCloseup(os, {
    key: app.id,
    title: app.title,
    className: 'radio-closeup',
    build(panel, cu) {
      let current = player?.m || null; // 라디오에 든 CD
      let timers = [];
      const react = createReactions(os, 'radio');
      const later = (f, ms) => timers.push(setTimeout(f, reduceMotion ? 0 : ms));

      const slot = h('div', { className: 'radio-slot' });
      const lcd = h('div', { className: 'radio-lcd' });
      const playKey = h('button', { type: 'button', className: 'radio-key play', 'aria-label': '재생', title: '재생', onclick: () => current && play(current) }, '▶');
      const stopKey = h('button', { type: 'button', className: 'radio-key stop', 'aria-label': '멈춤', title: '멈춤', onclick: () => player?.win.close() }, '■');
      const ejectKey = h('button', { type: 'button', className: 'radio-key eject', 'aria-label': '꺼내기', title: '꺼내기', onclick: () => eject() }, h('i', { className: 'radio-eject', 'aria-hidden': 'true' }));
      const fan = h('div', { className: 'radio-fan' });
      const tools = h('div', { className: 'radio-tools' });
      // 몸통과 손잡이, 안테나, 스피커는 틀 그림에 있고, 그 위에 CD 창과 표시창, 단추만 올린다
      const radio = h('div', { className: 'radio-body' }, slot, lcd, h('div', { className: 'radio-keys' }, playKey, stopKey, ejectKey));
      const restKeys = rest => [playKey, stopKey, ejectKey].forEach(k => { k.disabled = rest; });

      // CD 한 장의 그림. 원판은 주인이 고른 색이고(style.css의 .cd[data-color]), 표지가 오면 가운데 둥근 그림으로 깐다
      const disc = (m, spin) => {
        const art = h('img', { className: 'cd-art', alt: '', referrerPolicy: 'no-referrer', hidden: true });
        art.addEventListener('load', () => { art.hidden = false; });
        loadMeta(m).then(info => { if (info?.art) art.src = info.art; });
        return h('span', { className: spin ? 'cd spin' : 'cd', dataset: { color: m.color || 0 } }, art, h('i', { className: 'cd-hole' }));
      };

      // 라디오에 든 CD와 화면(LCD)
      function showSlot() {
        const on = !!(player && current && player.m.link === current.link);
        slot.replaceChildren(current ? disc(current, on) : '');
        if (current) nameOf(current, lcd);
        else {
          naming.delete(lcd);
          lcd.textContent = 'CD를 골라 주세요';
          fitName(lcd); // 앞 CD의 긴 이름을 넣어 둔 title을 지운다
        }
        cu.el.classList.toggle('beside', !!player);
      }

      function render() {
        const list = cds();
        // 라디오에 든 CD는 목록의 것으로 바꿔 들어 고친 이름과 색이 보이게 한다. 목록에 없는 CD는 음악 창에서 듣는 중일 때만 남긴다
        if (current) current = list.find(m => m.link === current.link) || (player ? current : null);
        fan.replaceChildren(...list.map((m, i) => {
          const name = h('span', { className: 'cd-name' });
          nameOf(m, name);
          // 여섯 장을 7도씩 펼치면 양 끝 CD가 라디오 화면의 폭(820px) 밖으로 나가서 4도씩 펼친다
          const tilt = (i - (list.length - 1) / 2) * (list.length > 5 ? 4 : 7);
          // 라디오에 든 CD의 제자리는 점선 동그라미로 남고 누를 수 없다(꺼내기 단추로 돌려놓는다)
          const inside = current?.link === m.link;
          const item = h('button', {
            type: 'button',
            className: inside ? 'cd-pick in' : 'cd-pick',
            disabled: inside,
            dataset: { link: m.link },
            onclick: () => choose(m, item),
          }, disc(m, false), name);
          item.style.setProperty('--tilt', `${tilt}deg`);
          item.style.setProperty('--drop', `${Math.abs(tilt) * 1.4}px`);
          item.setAttribute('aria-label', `${m.name || label(m)} 틀기`);
          return item;
        }));
        if (!list.length) fan.append(h('p', { className: 'radio-empty' }, '아직 넣은 CD가 없습니다.'));
        const inRadio = !!current && list.some(m => m.link === current.link);
        tools.replaceChildren(...[
          owner && list.length < LIMIT.cds ? h('button', { type: 'button', className: 'btn', onclick: () => form() }, 'CD 넣기') : null,
          owner && inRadio ? h('button', { type: 'button', className: 'btn', onclick: () => form(current) }, '이 CD 고치기') : null,
          owner && inRadio ? h('button', { type: 'button', className: 'btn', onclick: remove }, '이 CD 지우기') : null,
          inRadio ? react.row(current, () => talk(current)) : null,
        ].filter(Boolean));
        restKeys(false);
        panel.replaceChildren(fan, radio, tools);
        fan.querySelectorAll('.cd-name').forEach(fitName); // 화면에 붙은 뒤에야 줄 수를 잴 수 있다
        showSlot();
      }

      // 움직이던 CD를 멈춘다(날던 그림과 기다리던 일을 지운다)
      function settle() {
        timers.forEach(clearTimeout);
        timers = [];
        cu.el.querySelector('.cd.flying')?.remove();
      }

      // CD 그림을 펼친 줄의 CD(cd)와 라디오 CD 창 사이로 날린다. toSlot이면 CD 창으로, 아니면 제자리로 간다.
      // 펼친 CD는 기울어 있어 그대로 옮기면 좌표가 돌아가므로, 같은 그림을 하나 더 띄워 옮긴다
      function flyDisc(m, cd, toSlot) {
        const root = cu.el.getBoundingClientRect();
        const k = root.width / cu.el.offsetWidth || 1; // 화면 px과 무대 px의 비율(모니터 크기에 따라 무대가 줄어 있다)
        const centre = el => { const r = el.getBoundingClientRect(); return { x: (r.left + r.width / 2 - root.left) / k, y: (r.top + r.height / 2 - root.top) / k }; };
        const [from, to] = toSlot ? [centre(cd), centre(slot)] : [centre(slot), centre(cd)];
        const size = cd.offsetWidth;
        const inSlot = (slot.clientWidth - 16) / size; // CD 창 안에서의 크기
        const [s0, s1] = toSlot ? [1, inSlot] : [inSlot, 1];
        const fly = disc(m, false);
        fly.classList.add('flying');
        Object.assign(fly.style, { left: `${from.x - size / 2}px`, top: `${from.y - size / 2}px`, width: `${size}px`, height: `${size}px`, transform: `translate(0px, 0px) scale(${s0})` });
        cu.el.append(fly);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          fly.style.transform = `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${s1})`;
        }));
        later(() => fly.remove(), 600);
      }

      // 펼친 CD에서 하나를 고르면 라디오 CD 창으로 날아 들어간 뒤 재생 단추가 눌린다. 날아가는 동안 제자리는 빈자리로 둔다
      function choose(m, item) {
        settle();
        if (m.service === 'youtube') youtubeApi().catch(() => {}); // CD가 날아가는 동안 미리 받아 두면 플레이어가 뜰 때 바로 이어 붙는다
        if (!reduceMotion) {
          flyDisc(m, item.querySelector('.cd'), true);
          item.classList.add('in');
        }
        later(() => {
          current = m;
          render();
          playKey.classList.add('pressed');
          later(() => { playKey.classList.remove('pressed'); play(m); }, 320);
        }, 560);
      }

      // 꺼내기: 음악을 멈추고 든 CD를 넣을 때와 거꾸로 제자리로 날려 보낸다. 제자리는 CD가 닿을 때까지 빈자리로 둔다
      function eject() {
        if (!current) return; // 빈 라디오는 꺼낼 것이 없다
        settle();
        const m = current;
        current = null;
        player?.win.close(); // 음악 창이 닫히면 onPlayerGone이 CD 창과 LCD를 비우고 라디오를 가운데로 돌린다
        os.wm.blur(); // 음악 창 다음의 창이 키를 가져가지 않게 한다(Esc는 라디오 내려놓기)
        render();
        const spot = [...fan.children].find(el => el.dataset.link === m.link);
        if (!spot || reduceMotion) return;
        flyDisc(m, spot.querySelector('.cd'), false);
        spot.classList.add('in');
        later(() => spot.classList.remove('in'), 560);
      }

      function play(m) {
        current = m;
        openPlayer(os, app, m);
        os.wm.blur(); // 음악 창이 키를 가져가지 않게 한다. 라디오를 보는 동안 Esc는 라디오 내려놓기다(음악 창을 누르면 그 창이 앞으로 온다)
        showSlot();
      }

      // 주인이 CD를 넣거나, 라디오에 든 CD(old)의 이름과 색을 고친다. 고칠 때는 주소를 바꾸지 않는다
      function form(old = null) {
        const list = cds();
        let color = old ? old.color : freeColor(list);
        let waiting = false;
        const url = h('input', { type: 'text', inputMode: 'url', placeholder: 'https://...' });
        url.spellcheck = false; // h()는 false 값을 건너뛰므로 따로 끈다
        const name = h('input', { type: 'text', maxLength: LIMIT.cdName, value: old?.name || '', placeholder: `${LIMIT.cdName}자까지` });
        const error = h('p', { className: 'like-error', hidden: true });
        // msg는 글 하나나, 한 줄씩 나눠 쓸 문장들(GONE)
        const fail = (msg, field) => {
          error.replaceChildren(...[msg].flat().flatMap((line, i) => (i ? [' ', h('br'), line] : [line])));
          error.hidden = false;
          field.focus();
        };

        // 서비스에서 받은 이름을 이름 칸에 채운다. 주인이 이름을 고쳐 쓴 뒤에는 채우지 않고, 그사이 주소가 바뀌었으면 버린다
        let filled = name.value;
        const fill = m => loadMeta(m).then(info => {
          const title = line(info?.title, LIMIT.cdName);
          if (title && name.value === filled && (old || parseMusic(url.value)?.link === m.link)) name.value = filled = title;
          return info;
        });
        url.addEventListener('input', () => { const m = parseMusic(url.value); if (m) fill(m); });
        if (old && !old.name) fill(old); // 이름 칸이 생기기 전에 넣은 CD

        const swatches = CD_COLORS.map((title, i) => h('button', {
          type: 'button', className: 'cd-swatch', title, 'aria-label': `${title} CD`, dataset: { color: i }, onclick: () => pick(i),
        }));
        const pick = i => {
          color = i;
          swatches.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
        };
        pick(color);

        const submit = async e => {
          e.preventDefault();
          if (waiting) return;
          const m = old || parseMusic(url.value);
          if (!m) return fail('CD로 넣을 수 없는 주소입니다. 공유 링크를 다시 복사해 넣어 주세요.', url);
          if (!old && list.some(c => c.link === m.link)) return fail('이미 넣은 CD입니다.', url);
          // 주소를 붙여 넣자마자 넣기를 누르면 이름을 받기 전이다. 받아 올 수 있는 CD면 3초까지 기다려 받은 이름을 쓴다.
          // 새 유튜브 CD는 이름이 있어도 기다려, 없는 영상이나 퍼가기를 막은 영상이면 넣지 않는다(답을 못 받으면 그대로 넣는다)
          const check = !old && m.service === 'youtube';
          if (!name.value.trim() || check) {
            waiting = true;
            const info = await Promise.race([fill(m), new Promise(r => setTimeout(r, 3000))]);
            waiting = false;
            if (!card.isConnected) return; // 기다리는 동안 칸이나 라디오를 닫았다
            if (check && info?.gone) return fail(GONE[m.kind][info.gone], url);
            if (!name.value.trim()) return fail('CD 이름이 비어 있습니다. 이름을 넣어 주세요.', name);
          }
          const cd = { ...m, name: name.value, color };
          setLike(os, 'radio', (old ? list.map(c => (c.link === old.link ? cd : c)) : [...list, cd]).map(saved));
          render(); // 넣은 CD는 펼친 줄 끝에 선다. 골라야 라디오에 들어간다
        };
        const card = h('form', { className: 'like-form like-card', onsubmit: submit },
          h('p', { className: 'like-card-head' }, old ? 'CD 고치기' : 'CD 넣기'),
          old ? null : h('p', {}, '스포티파이나 애플 뮤직은 앨범이나 플레이리스트, 유튜브는 영상이나 재생목록의 공유 링크를 복사해 넣어 주세요.'),
          old ? null : h('label', { className: 'like-field' }, h('span', {}, '주소'), url),
          h('label', { className: 'like-field' }, h('span', {}, '이름'), name),
          h('div', { className: 'like-field' }, h('span', {}, '색'), h('div', { className: 'cd-swatches', role: 'group', 'aria-label': 'CD 색' }, ...swatches)),
          error,
          h('div', { className: 'link-row' },
            h('button', { className: 'btn', type: 'submit' }, old ? '고치기' : '넣기'),
            h('button', { className: 'btn', type: 'button', onclick: () => (cds().length ? render() : cu.close()) }, '취소')));
        // 넣는 칸은 라디오 앞에 뜬다. 그동안 라디오의 단추는 쉰다(꺼내기가 판을 다시 그리면 쓰던 글이 사라진다)
        restKeys(true);
        panel.replaceChildren(card, radio);
        setTimeout(() => (old ? name : url).focus(), 50);
      }

      // 라디오에 든 CD의 댓글 창. 넣는 칸처럼 라디오 앞에 뜨고, 그동안 라디오의 단추는 쉰다. 돌아가기를 누르면 라디오로 돌아온다
      function talk(m) {
        restKeys(true);
        panel.replaceChildren(react.card(m, { title: m.name || label(m), back: render }), radio);
      }

      function remove() {
        const left = cds().filter(m => m.link !== current.link);
        if (player?.m.link === current.link) player.win.close();
        setLike(os, 'radio', left.length ? left.map(saved) : null);
        current = null;
        render();
      }

      onPlayerGone = () => { if (os.closeup === cu) showSlot(); };
      if (cds().length || player) render();
      else form(); // CD가 없는 주인은 바로 넣는 칸
      return () => {
        timers.forEach(clearTimeout);
        onPlayerGone = null;
      };
    },
  });
}

// ---------- 친구 집 배경음악(실험실 home-bgm, src/labs.js) ----------
// 켜고 친구 집(공유 링크로 연 집, 이웃집)에 들어오면 2000년대 미니홈피의 배경음악처럼, 주인이 라디오에 넣어 둔 CD를 누르지 않아도 음악 창에 띄워 튼다.
// 저절로 재생되는 것은 유튜브 CD뿐이라 넣어 둔 차례에서 첫 유튜브 CD를 튼다(유튜브 주소에는 autoplay가 붙어 있고, 창이 열리며 플레이어가 보일 때 재생된다).
// 스포티파이와 애플 뮤직의 플레이어는 플레이어 안을 누르기 전에는 재생되지 않았다(2026-11-15 크롬에서 잼).
// 손님이 고르지 않은 음악이라 사이트 배경음악처럼 다룬다. 소리나 배경음악을 꺼 두었으면 틀지 않고, 튼 뒤에도 사이트 배경음악이 날 자리에서만 들린다
// (창이 뒤로 가거나(F27), 소리나 배경음악을 끄거나, 배경음악 앱이나 음악이 있는 게임 창을 연 동안은 소리를 끈다. src/sound.js의 watchMusic).
// 라디오를 방에 두지 않은 집에서는 틀지 않는다(손님이 라디오를 열어 꺼내거나 바꿀 수 없다). 친구 집을 나가면 창이 모두 닫히며 멈춘다(src/os.js).
const autoCds = os => cdsOf(os).filter(m => m.service === 'youtube');
const nextAuto = (os, m) => {
  const list = autoCds(os);
  return list[list.findIndex(x => x.link === m.link) + 1] || null;
};

// 친구 집 바탕화면에 들어올 때 부른다(src/os.js의 showDesktop)
export function startHomeMusic(os) {
  if (os.mode !== 'visit' || player || !labOn('home-bgm')) return;
  if (!os.settings.get('sound') || !os.settings.get('musicOn')) return;
  const placed = Object.values(os.home.scenes).flat().some(it => BY_ID[it.id]?.gimmick === 'app:radio');
  const m = placed && autoCds(os)[0];
  if (!m) return;
  openPlayer(os, APP_BY_ID.radio, m, true);
  os.wm.blur(); // 음악 창이 키를 가져가지 않게 한다(손님은 들어오자마자 방향키로 걷는다)
}

// 실험실 스위치가 바뀌면 부른다(src/os.js). 친구 집에서 켜면 바로 틀고, 끄면 저절로 연 음악 창을 닫는다.
// 다른 항목을 켜고 끌 때는 그대로 둔다(손님이 닫은 음악 창이 다시 열리지 않게)
let homeLab = labOn('home-bgm');
export function syncHomeMusic(os) {
  const on = labOn('home-bgm');
  if (on === homeLab) return;
  homeLab = on;
  if (on) startHomeMusic(os);
  else if (player?.auto) player.win.close();
}
