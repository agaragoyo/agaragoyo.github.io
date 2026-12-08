// 방 사진 QR(F40) 점검. 공유하기 창의 QR과 QR이 여는 휴대폰 사진 화면(#p=)을 실제 크롬에서 본다.
//   node tools/photo-smoke.mjs
//   node tools/photo-smoke.mjs --screenshots=C:/path/to/output
// 서버(Firebase)와 QR 라이브러리의 CDN에는 요청을 보내지 않는다. 크롬의 요청 가로채기(Fetch)로 서버의 방과 가짜 QR 모듈을 대신 답한다.
// 그래서 QR이 실제로 읽히는지는 보지 않는다. 그것은 배포 주소에서 QR을 해석해 본다(일지 2026-12-08).
// 보는 것: 사진 화면이 모니터를 숨기고 방 그림(2560×1440)과 내려받기 단추, 방에 들어가는 링크를 보이는지, 375px와 320px 폭에서 가로로 넘치지 않고
// 글이 왼쪽 20px 여백 안에 있는지, 없는 방의 안내, 방에 들어가기를 누르면 컴퓨터 화면이 뜨는지, 짧은 링크(#s=)는 지금처럼 컴퓨터 화면인지,
// 공유하기 창에서 라이브러리를 받지 못했을 때의 안내와 링크 복사 줄, 받았을 때 QR이 담는 주소와 크기, 창이 스크롤되지 않는지.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { startServer, launchChrome, runTool, plantHome, plantCloud, TEST_HOME, sleep } from './headless.mjs';

const ROOM = 'PhotoT01'; // 서버에 있는 것으로 답할 방 번호
const GONE = 'Gone0001'; // 없는 것으로 답할 방 번호
// 가짜 QR 모듈. qrcode-generator와 같은 함수를 갖고, 바둑판 무늬 21칸을 돌려준다
const FAKE_QR = 'export default function qrcode() { return { addData() {}, make() {}, getModuleCount: () => 21, isDark: (r, c) => (r + c) % 2 === 0 }; }';
const b64 = text => Buffer.from(text).toString('base64');

// 서버의 방과 QR 모듈을 크롬의 요청 가로채기로 대신 답한다. room 번호의 방만 code로 답하고 다른 방은 없다고 답한다.
// qrMode()가 'fail'이면 QR 모듈을 받지 못하게, 'fake'이면 가짜 모듈을 준다. 돌려준 함수를 부르면 가로채기를 멈춘다(tools/css-diff.mjs도 쓴다)
export async function fakePhotoServer(page, room, code, qrMode = () => 'fake') {
  const cors = [{ name: 'Access-Control-Allow-Origin', value: '*' }];
  const json = [...cors, { name: 'Content-Type', value: 'application/json' }];
  page.on('Fetch.requestPaused', ({ requestId, request }) => {
    if (request.url.includes('cdn.jsdelivr.net')) {
      if (qrMode() === 'fail') return page.send('Fetch.failRequest', { requestId, errorReason: 'ConnectionRefused' });
      return page.send('Fetch.fulfillRequest', { requestId, responseCode: 200, body: b64(FAKE_QR), responseHeaders: [...cors, { name: 'Content-Type', value: 'text/javascript' }] });
    }
    if (request.method === 'OPTIONS') return page.send('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: [...cors, { name: 'Access-Control-Allow-Headers', value: '*' }] });
    if (request.method === 'GET' && request.url.includes(`/homes/${room}?`)) {
      return page.send('Fetch.fulfillRequest', { requestId, responseCode: 200, body: b64(JSON.stringify({ fields: { code: { stringValue: code } } })), responseHeaders: json });
    }
    return page.send('Fetch.fulfillRequest', { requestId, responseCode: 404, body: b64(JSON.stringify({ error: { code: 404, message: 'fake', status: 'NOT_FOUND' } })), responseHeaders: json });
  });
  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*firestore.googleapis.com/*' }, { urlPattern: '*cdn.jsdelivr.net/*' }] });
  return async () => {
    page.on('Fetch.requestPaused', null);
    await page.send('Fetch.disable');
  };
}

export async function runPhotoChecks(page, base, onCheck = () => {}, shots = null) {
  const results = [];
  const check = (name, ok, detail = '') => { const r = { name, ok: !!ok, detail }; results.push(r); onCheck(r); };
  const until = async (fn, ms = 10000, ...args) => {
    const end = Date.now() + ms;
    while (Date.now() < end) { if (await page.run(fn, ...args)) return true; await sleep(100); }
    return false;
  };
  const snap = async name => {
    if (!shots) return;
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${shots}/${name}.png`, Buffer.from(data, 'base64'));
  };
  const viewport = (width, height, mobile) => page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });

  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Network.enable');
  await page.send('Network.setBlockedURLs', { urls: ['*identitytoolkit.googleapis.com/*', '*securetoken.googleapis.com/*', '*youtube.com/*'] });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.send('Page.navigate', { url: base });
  await until(() => !!document.querySelector('#power') && !document.querySelector('#page-loader'));
  const code = await page.run(async home => {
    const { sanitizeHome, encodeHome } = await import(new URL('src/share.js', document.baseURI).href);
    return encodeHome(sanitizeHome(home));
  }, TEST_HOME);

  let qr = 'fail';
  const off = await fakePhotoServer(page, ROOM, code, () => qr);

  try {
    // ---------- 휴대폰 사진 화면 ----------
    const openPhoto = async hash => {
      await page.send('Page.navigate', { url: 'about:blank' });
      await page.send('Page.navigate', { url: base + hash });
      await until(() => document.readyState === 'complete' && !!document.querySelector('.photo'));
    };
    // 글이 있는 요소의 왼쪽 끝과 페이지의 가로 넘침을 잰다(전역 규칙: 375px에서 텍스트 왼쪽 20px 이상, 가로 스크롤 없음)
    const layout = () => page.run(() => {
      const texts = [...document.querySelectorAll('.photo p, .photo h1, .photo .btn')].filter(el => el.textContent.trim());
      return { minLeft: Math.min(...texts.map(el => el.getBoundingClientRect().left)), wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    await viewport(375, 812, true);
    await openPhoto(`#p=${ROOM}`);
    const drawn = await until(() => document.querySelector('.photo-img')?.complete && document.querySelector('.photo-img').naturalWidth > 0, 15000);
    check('사진 화면: 서버의 방을 받아 방 그림(2560×1440)을 그린다', drawn && await page.run(() => {
      const img = document.querySelector('.photo-img');
      return img.naturalWidth === 2560 && img.naturalHeight === 1440 && img.src.startsWith('blob:');
    }));
    check('사진 화면: 모니터를 숨기고 주인 이름의 제목을 보인다', await page.run(() => getComputedStyle(document.getElementById('viewport')).display === 'none'
      && document.querySelector('.photo-title')?.textContent === '점검의 방' && document.title === '점검의 방 - 아가라고요'));
    check('사진 화면: 내려받기 단추가 그림 파일을 가리킨다', await page.run(id => {
      const a = [...document.querySelectorAll('.photo a.btn')].find(el => el.textContent === '그림 내려받기');
      return !!a && a.href.startsWith('blob:') && a.download === `agarago-${id}.png`;
    }, ROOM));
    check('사진 화면: 방에 들어가기는 짧은 링크로 간다', await page.run(id => [...document.querySelectorAll('.photo a.btn')].some(a => a.textContent === '방에 들어가기' && a.href.endsWith(`#s=${id}`)), ROOM));
    for (const width of [375, 320]) {
      await viewport(width, 812, true);
      await sleep(200);
      const l = await layout();
      check(`사진 화면: ${width}px 폭에서 가로로 넘치지 않고 글이 왼쪽 20px 안쪽에 있다`, l.wide <= 0 && l.minLeft >= 20, JSON.stringify(l));
      await snap(`photo-${width}`);
    }
    await viewport(375, 812, true);
    await page.run(() => [...document.querySelectorAll('.photo a.btn')].find(a => a.textContent === '방에 들어가기').click());
    check('사진 화면: 방에 들어가기를 누르면 컴퓨터 화면을 새로 띄운다', await until(id => location.hash === `#s=${id}` && document.readyState === 'complete'
      && !document.querySelector('.photo') && getComputedStyle(document.getElementById('viewport')).display !== 'none' && !!document.getElementById('power'), 10000, ROOM));
    await openPhoto(`#p=${GONE}`);
    check('사진 화면: 없는 방이면 찾을 수 없다고 알린다', await until(() => document.querySelector('.photo-status')?.textContent.includes('찾을 수 없습니다')));
    await page.send('Page.navigate', { url: 'about:blank' });
    await page.send('Page.navigate', { url: `${base}#s=${ROOM}` });
    await until(() => document.readyState === 'complete' && !document.querySelector('#page-loader'));
    check('짧은 링크(#s=)는 사진 화면이 아니라 지금처럼 컴퓨터 화면이다', await page.run(() => !document.querySelector('.photo') && !document.documentElement.classList.contains('photo-mode')
      && getComputedStyle(document.getElementById('viewport')).display !== 'none'));

    // ---------- 공유하기 창의 QR ----------
    // 점검용 집으로 들어가 올린 방의 기록을 심는다(plantCloud가 이 페이지의 서버 요청을 연결 실패로 만든다). 아이디는 정했고 비밀번호는 없어 창이 가장 길다
    await viewport(1440, 900, false);
    const enter = async (more = {}) => {
      await page.send('Page.navigate', { url: 'about:blank' });
      await page.send('Page.navigate', { url: base });
      await until(() => !!document.querySelector('#power') && !document.querySelector('#page-loader'));
      await page.run(() => {
        for (const key of Object.keys(localStorage)) if (key.startsWith('agarago.')) localStorage.removeItem(key);
        localStorage.setItem('agarago.settings', JSON.stringify({ sound: false, pet: 'none' }));
        localStorage.setItem('agarago.tutorial', JSON.stringify({ active: false, passed: {} }));
        localStorage.setItem('agarago.news', 'true');
      });
      await page.run(plantHome, TEST_HOME);
      await page.run(plantCloud, { uid: 'photo-smoke', refresh: 'photo-smoke', id: ROOM, handle: '점검', sent: code, ...more });
      await page.run(() => document.getElementById('power').click());
      await until(() => !document.getElementById('login').hidden);
      await page.run(() => document.querySelector('.users-own button.user').click());
      await until(() => !document.getElementById('desktop').hidden);
      await page.run(() => document.querySelectorAll('#windows .win-close').forEach(b => b.click()));
      await page.run(() => { const b = document.querySelector('#icons .desk-icon[data-app="share"]'); b.click(); b.click(); });
      return until(() => !!document.querySelector('#windows .share-top'));
    };
    qr = 'fail';
    check('공유하기: 링크가 있는 창이 열린다', await enter());
    check('공유하기: QR 라이브러리를 받지 못하면 일어난 일과 할 일을 QR 자리 아래에 알린다', await until(() => document.querySelector('.share-qr-note')?.textContent === 'QR 코드를 불러오지 못했습니다. 링크를 복사해 보내 주세요.'));
    check('공유하기: QR을 그리지 못해도 링크 줄과 복사 단추는 그대로다', await page.run(id => {
      const row = document.querySelector('#windows .share-main .share-row');
      return !!row && row.querySelector('input').value.endsWith(`#s=${id}`) && [...row.querySelectorAll('.btn')].some(b => b.textContent === '복사') && !document.querySelector('.share-qr-pic svg') && document.querySelector('.share-qr-pic').hidden;
    }, ROOM));
    qr = 'fake';
    await enter();
    check('공유하기: QR은 같은 방의 사진 화면 주소(#p=)를 담고, 그 주소가 접근성 설명으로 남는다', await until(() => !!document.querySelector('.share-qr-pic svg'))
      && await page.run(id => document.querySelector('.share-qr-pic').getAttribute('aria-description')?.endsWith(`#p=${id}`) && document.querySelector('.share-qr-note').textContent === '휴대폰으로 찍으면 방 사진이 열립니다.', ROOM));
    const sizes = await page.run(() => {
      const r = document.querySelector('.share-qr-pic').getBoundingClientRect();
      const body = document.querySelector('.share-top').closest('.win-body');
      return { qr: Math.round(r.width), scroll: body.scrollHeight - body.clientHeight };
    });
    check('공유하기: QR이 노트북 화면에서 100px 넘게 보이고 창은 스크롤되지 않는다', sizes.qr >= 100 && sizes.scroll <= 0, JSON.stringify(sizes));
    await snap('share-qr');
    // 링크 지우기 확인은 QR 옆 좁은 단에서 세 문장으로 길어진다. 비밀번호가 있으면 로그인할 수 없게 된다는 문장이 붙어 가장 길다
    await enter({ pw: true });
    await page.run(() => [...document.querySelectorAll('#windows .btn')].find(b => b.textContent === '링크 지우기').click());
    await sleep(200);
    const confirm = await page.run(() => {
      const body = document.querySelector('.share-top').closest('.win-body');
      return { tip: document.querySelector('.share-main .share-save-tip').textContent, scroll: body.scrollHeight - body.clientHeight };
    });
    check('공유하기: 비밀번호가 있을 때 링크 지우기 확인을 띄워도 QR 옆 단 때문에 창이 스크롤되지 않는다', confirm.tip.endsWith('다른 브라우저에서 로그인할 수 없게 됩니다.') && confirm.scroll <= 0, JSON.stringify(confirm));
    await snap('share-qr-remove');
  } finally {
    await off();
  }
  check('방 사진 QR에서 페이지 오류가 없다', page.pageErrors.length === 0, page.pageErrors.join(' | '));
  return results;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await runTool(import.meta.url, async () => {
    const base = await startServer(); const page = await launchChrome({ width: 1440, height: 1000 });
    const shots = process.argv.find(a => a.startsWith('--screenshots='))?.slice(14) || null;
    if (shots) fs.mkdirSync(shots, { recursive: true });
    const results = await runPhotoChecks(page, base, r => console.log(`${r.ok ? '통과' : '실패'} ${r.name}${r.ok || !r.detail ? '' : ': ' + r.detail}`), shots);
    const failed = results.filter(r => !r.ok).length;
    console.log(`점검 끝: ${results.length}개 가운데 실패 ${failed}개`); return failed ? 1 : 0;
  });
}
