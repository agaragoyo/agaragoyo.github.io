// 라디오 음표(2026-11-29, 인터랙션 담당의 아이디어). 라디오의 음악 창에서 음악이 나오는 동안 바탕화면 방의 라디오 위로
// 도트 음표 세 개가 번갈아 떠올랐다 사라진다. 라디오 가까이 보기를 닫아도 음악 창이 남아 음악이 계속 나오는데, 방에서는 그것을 알 수 없었다.
// 음악이 나오는지는 라디오의 음악 창(src/apps/radio-app.js)이 알아내 os.radioPlaying으로 알리고, src/os.js가 방을 다시 그릴 때마다 여기를 다시 부른다.
// 마인크래프트의 주크박스가 음반을 트는 동안 음표 알갱이를 띄우는 것처럼, 소리가 나는 동안에만 띄우고 소리가 멈추면 거둔다.
// 음표는 가구 상자(.furn)의 자식으로 넣지 않는다. 가구 그림이 늦게 오면 상자의 자식을 모두 갈아 끼운다(known-issues 22).
// 그래서 라디오 상자 바로 뒤에 같은 자리, 같은 크기, 같은 앞뒤 순서(z-index)의 상자를 하나 두고 그 안에 음표를 띄운다.
// 라디오와 같은 앞뒤 순서라서 라디오 앞에 선 아바타나 앞쪽 가구는 음표를 가리고, 뒤쪽 가구와 벽 위로는 음표가 보인다.
// 그림은 assets/radio-notes/의 도트 그림(한 점이 1픽셀)이고, 화면에서는 한 점을 펫과 같은 정수 화면 픽셀로 키운다(style.css의 .radio-note).
// 그림판에서 그림을 고쳐 크기가 바뀌어도 되도록, 그림의 점 수는 받은 그림에서 읽는다(--w, --h).
// 움직임 줄이기를 켠 사람에게는 움직이지 않는 ♫ 하나만 둔다.
import { h, reduceMotion } from './util.js';
import { BY_ID } from '../data/furniture.js';

// 번갈아 떠오르는 음표 세 개(노란 ♪, 분홍 ♫, 하늘색 ♪). 떠오르는 자리와 때는 style.css가 차례(nth-child)로 정한다
const NOTES = ['note-1', 'note-2', 'note-3'];
const STILL = 'note-2';

function note(name) {
  const img = h('img', { className: 'radio-note', alt: '', src: `assets/radio-notes/${name}.png` });
  const fit = () => {
    if (!img.naturalWidth) return;
    img.style.setProperty('--w', img.naturalWidth);
    img.style.setProperty('--h', img.naturalHeight);
  };
  img.addEventListener('load', fit);
  fit();
  return img;
}

// wall: 바탕화면 방 상자(.wallpaper). on이면 그 안의 라디오마다 음표 상자를 붙이고, 아니면 거둔다.
// 이미 붙어 있으면 그대로 둔다(떠오르던 음표가 처음부터 다시 시작하지 않게)
export function placeRadioNotes(wall, on) {
  const radios = on ? [...wall.querySelectorAll(':scope > .furn.static')].filter(el => BY_ID[el.dataset.id]?.gimmick === 'app:radio') : [];
  for (const box of wall.querySelectorAll(':scope > .radio-notes')) {
    if (!radios.includes(box.previousElementSibling)) box.remove();
  }
  for (const radio of radios) {
    if (radio.nextElementSibling?.classList.contains('radio-notes')) continue;
    const box = h('div', { className: 'radio-notes', 'aria-hidden': 'true' }, ...(reduceMotion ? [STILL] : NOTES).map(note));
    if (reduceMotion) box.classList.add('still');
    const { left, top, width, height, zIndex } = radio.style;
    Object.assign(box.style, { left, top, width, height, zIndex });
    radio.after(box);
  }
}
