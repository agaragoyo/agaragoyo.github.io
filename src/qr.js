// QR 코드 그리기(F40). 공유하기 창이 방 사진 화면의 주소(#p=)를 QR로 보인다(src/apps/share-app.js).
// QR을 만드는 일은 바깥 라이브러리 qrcode-generator(MIT)에 맡긴다. 사이트가 처음 들인 바깥 라이브러리라 빌드 없이 CDN 주소에서 받는다(AGENTS.md).
// 공유하기 창에서 QR을 처음 그릴 때 한 번만 받는다. 받지 못하면 다음에 그릴 때 다시 부르지만, 크롬은 한 번 실패한 모듈을 페이지를 새로 읽기 전까지 다시 받지 않을 수 있다.
// 그림은 칸 하나를 1로 둔 SVG라서 창이 어떤 배율로 커져도 칸의 경계가 흐려지지 않는다.
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm';
const QUIET = 4; // QR 둘레에 비워 두는 칸 수. 표준이 정한 최소다. 이보다 좁으면 창 테두리에 붙어 휴대폰이 잘 읽지 못한다
const SVG_NS = 'http://www.w3.org/2000/svg';

let lib = null;
const load = () => (lib ??= import(QR_LIB).then(m => m.default, err => {
  lib = null;
  throw err;
}));

// text를 담은 QR을 SVG 요소로 돌려준다. 오류 정정은 M(15%)로 둔다. 화면을 찍을 때 반사나 흔들림이 있어도 읽히고, 주소가 짧아 칸이 굵다
export async function qrSVG(text) {
  const qrcode = await load();
  const qr = qrcode(0, 'M'); // 0: 글자 수에 맞는 가장 작은 크기
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + QUIET} ${r + QUIET}h1v1h-1z`;
  }
  const size = n + QUIET * 2;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'QR 코드');
  const bg = document.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('width', size);
  bg.setAttribute('height', size);
  bg.setAttribute('fill', '#fff');
  const dots = document.createElementNS(SVG_NS, 'path');
  dots.setAttribute('d', d);
  dots.setAttribute('fill', '#000');
  svg.append(bg, dots);
  return svg;
}
