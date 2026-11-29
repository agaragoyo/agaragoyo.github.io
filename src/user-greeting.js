// 인사말. 친구가 놀러 오면 주인 아바타가 말풍선으로 말하고(src/avatar.js의 mountOwner, 비었으면 GREET_DEFAULT), 화면 보호기에도 흘러간다(src/screensaver.js,
// 비었으면 "주인 이름의 컴퓨터"). 집(os.home.greeting)에 있어서 서버의 방과 공유 링크에도 담긴다(src/share.js).
// 적는 곳은 둘이고 같은 칸(greetingField)을 쓴다. 시작 메뉴의 "인사말 바꾸기" 줄이 여는 창(openGreetingWindow)과 공유하기 창(src/apps/share-app.js)이다.
// 공유하기에만 두었을 때는 인사말이 있는 줄 몰랐다는 지적이 있어 시작 메뉴에도 글자로 된 줄을 두었다(known-issues 80, 139).
// 튜토리얼 연습 방과 친구 집에서는 시작 메뉴에 줄이 없고, 연습을 시작하면 열린 창도 모두 닫힌다(known-issues 40).
import { line } from './likes.js';
import { h } from './util.js';

const MAX = 30; // 인사말의 글자 수(src/share.js의 MAX_GREETING과 같다)

// 인사말 칸 하나. 치는 대로 저장하고, 링크를 만들어 둔 방이면 서버의 방도 따라 고친다(os.saveHome). 연습 방에서는 고치지 못한다.
// win: 이 칸이 든 창. 창을 연 채 이름을 바꾸면 빈 칸에 보이는 "주인 이름의 컴퓨터"를(win.refreshOwner),
// 다른 창에서 인사말을 바꾸면 이 칸의 글을(win.refreshGreeting) 새로 쓴다
export function greetingField(os, win) {
  const home = () => os.realHome || os.home;
  const input = h('input', { type: 'text', maxLength: MAX, 'aria-label': '인사말', disabled: !!os.realHome });
  const show = () => {
    input.value = home().greeting || '';
    input.placeholder = `${home().owner}의 컴퓨터`;
  };
  show();
  input.addEventListener('input', () => {
    os.home.greeting = line(input.value, MAX);
    os.saveHome(false);
    for (const w of os.wm.all()) if (w !== win) w.refreshGreeting?.();
  });
  win.refreshOwner = () => { input.placeholder = `${home().owner}의 컴퓨터`; };
  win.refreshGreeting = show;
  return input;
}

// 인사말 바꾸기 창. 칸 하나와 안내 한 줄이다. 치는 대로 저장하므로 단추를 두지 않는다
export function openGreetingWindow(os) {
  return os.wm.open({
    key: 'user-greeting',
    app: { title: '인사말 바꾸기', color: '#b8577f' },
    title: '인사말 바꾸기',
    width: 540, // 안내 한 줄이 꺾이지 않는 폭
    height: 90, // 안내 한 줄, 입력 칸, 창 안쪽 여백
    build(body, win) {
      const input = greetingField(os, win);
      body.append(
        h('p', {}, '친구가 놀러 오면 내 아바타가 말하고, 화면 보호기에도 흘러갑니다.'),
        h('div', { className: 'share-row' }, input),
      );
      setTimeout(() => {
        input.focus();
        input.select();
      }, 50);
    },
  });
}
