// 휴대폰 사진 화면(F40). 공유하기 창의 QR이 담는 주소(#p=방 번호)를 열면 컴퓨터(OS) 화면 대신 이 화면을 띄운다(src/main.js).
// 과제전에서 노트북의 QR을 휴대폰으로 찍은 사람이 방 사진을 저장하고, 방에 들어가는 링크(#s=)를 가져가게 하려고 만들었다.
// 사진은 서버에 올리지 않는다. 짧은 링크와 같은 서버의 방을 받아, 공유하기의 PNG 내려받기와 같은 함수(src/room-image.js)로 휴대폰이 다시 그린다.
// 세로 휴대폰 화면이 기준이다. 아이폰 사파리는 내려받은 파일을 사진 앱이 아니라 파일 앱에 두므로, 그림을 길게 눌러 저장하는 방법을 그림 바로 아래에 적는다.
// 그림은 blob 주소의 <img>로 둔다. 캔버스는 길게 눌러도 저장 메뉴가 뜨지 않는다.
// 손님이 보는 화면이라 주인의 이름은 글자(textContent)로만 넣고, 방 글자는 decodeHome 검사를 거친 것만 쓴다(AGENTS.md).
import { SCENES } from './config.js';
import { fetchHome } from './cloud.js';
import { decodeHome, photoId } from './share.js';
import { renderRoomImage } from './room-image.js';
import { h } from './util.js';

// 줄 끝에서 끊기면 어색한 짧은 묶음("구경할 수 / 있습니다" 같은 것). 320px 폭에서도 한 줄에 드는 길이로만 묶는다
const nw = text => h('span', { style: { whiteSpace: 'nowrap' } }, text);

export function showPhoto(id) {
  document.documentElement.classList.add('photo-mode');
  // 방에 들어가기(#s=)처럼 주소의 # 뒤가 바뀌면 컴퓨터 화면을 처음부터 띄워야 하므로 페이지를 새로 읽는다
  addEventListener('hashchange', () => {
    if (photoId(location.hash) !== id) location.reload();
  });
  const status = h('p', { className: 'photo-status', role: 'status' }, '방을 불러오는 중');
  const page = h('main', { className: 'photo' }, h('p', { className: 'photo-site' }, '아가라고요'), status);
  document.body.append(page);
  load(id, page, status);
}

async function load(id, page, status) {
  let home;
  try {
    const code = await fetchHome(id);
    home = code ? decodeHome(code) : null;
  } catch (err) {
    console.warn('사진 화면의 방을 받지 못했다', err);
    status.textContent = '방을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';
    return;
  }
  if (!home) {
    status.textContent = '방을 찾을 수 없습니다. 주인이 링크를 지웠을 수 있습니다.';
    return;
  }
  document.title = `${home.owner}의 방 - 아가라고요`;
  status.textContent = '그림을 그리는 중';
  status.before(h('h1', { className: 'photo-title' }, `${home.owner}의 방`));
  const pictures = [];
  try {
    for (const scene of SCENES) pictures.push(await picture(home, scene, id));
  } catch (err) {
    console.error(err);
    status.textContent = '그림을 만들지 못했습니다. 페이지를 새로고침해 주세요.';
    return;
  }
  status.replaceWith(...pictures, roomLink(id));
}

// 공간 하나의 그림과 저장 안내, 내려받기 단추. 아바타는 주인의 옷을 입고 손님이 처음 서는 칸에 선다(공유하기의 그림과 같다)
async function picture(home, scene, id) {
  const canvas = await renderRoomImage(home.scenes[scene.id] || [], scene, null, home.decor, home.look);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG 파일을 만들지 못했다(canvas.toBlob이 빈 값을 돌려줌)');
  const url = URL.createObjectURL(blob);
  const file = `agarago-${id}${SCENES.length > 1 ? `-${scene.id}` : ''}.png`;
  return h('section', { className: 'photo-shot' },
    SCENES.length > 1 ? h('h2', {}, scene.name) : null,
    h('img', { className: 'photo-img', src: url, alt: `${home.owner}의 ${scene.name} 그림` }),
    h('p', { className: 'photo-tip' }, '그림을 길게 누르면 사진에 ', nw('저장할 수 있습니다.')),
    h('div', { className: 'photo-actions' }, h('a', { className: 'btn', href: url, download: file }, '그림 내려받기')));
}

// 방에 들어가는 링크. 같은 탭에서 짧은 링크(#s=)로 가고, 복사해 두었다가 컴퓨터에서 열 수도 있다
function roomLink(id) {
  const url = `${location.origin}${location.pathname}#s=${id}`;
  const done = h('p', { className: 'photo-tip', role: 'status' });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      done.textContent = '링크를 복사했습니다.';
    } catch {
      done.textContent = '복사하지 못했습니다. 위의 주소를 길게 눌러 복사해 주세요.';
    }
  };
  return h('section', { className: 'photo-room' },
    h('p', {}, '방에 들어가면 가구를 눌러 ', nw('구경할 수 있습니다.'), ' 컴퓨터에서 열면 ', nw('더 크게 보입니다.')),
    h('p', { className: 'photo-url' }, url),
    h('div', { className: 'photo-actions' },
      h('a', { className: 'btn', href: url }, '방에 들어가기'),
      h('button', { type: 'button', className: 'btn', onclick: copy }, '링크 복사')),
    done);
}
