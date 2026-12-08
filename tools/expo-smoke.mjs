// 과제전 자동 초기화(F39, src/expo.js)를 실제 크롬에서 본다. 시간은 주소의 ?expo=6,3(입력 없음 6초, 경고 3초)으로 줄인다.
//   node tools/expo-smoke.mjs        (45초쯤. node tools/smoke.mjs --full도 끝에 이 점검을 돌린다)
// 보는 것: 표시 없이 열면 경고 창이 생기지 않는다. 켠 탭에서 입력이 없으면 경고 창이 떠서 남은 초를 센다.
// 입력이 오면 창이 닫히고 아무것도 지우지 않는다. 끝까지 입력이 없으면 우리 키와 디카 앨범을 지우고 다른 사이트의 키는 남긴 채
// 전원이 꺼진 처음 화면으로 돌아가고, 다시 연 뒤에도 켜진 채다. 같은 출처 iframe(apps/ 게임) 안의 입력도 센다.
// 컴퓨터가 꺼져 있으면 창 없이 지운다. ?expo=off로 끈다.
// 입력은 CDP의 Input으로 넣는다. 스크립트가 만든 이벤트(isTrusted가 거짓)는 src/expo.js가 세지 않기 때문이다.
import { pathToFileURL } from 'node:url';
import { startServer, launchChrome, runTool, TEST_HOME as home, sleep } from './headless.mjs';

export async function runExpoChecks(page, base, onCheck = () => {}) {
  const results = [];
  const check = (name, ok, detail = '') => { const r = { name, ok: !!ok, detail }; results.push(r); onCheck(r); };
  // 페이지가 다시 열리는 사이에는 run이 실패하므로 그때는 넘기고 다시 본다
  const until = async (fn, ms = 15000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      try { if (await page.run(fn)) return true; } catch { /* 다시 여는 중 */ }
      await sleep(100);
    }
    return false;
  };
  const ready = () => until(() => document.readyState === 'complete' && !!document.getElementById('power') && !document.getElementById('page-loader'));
  const open = async path => {
    await page.send('Page.navigate', { url: 'about:blank' });
    await page.send('Page.navigate', { url: base + path });
    return ready();
  };
  let mx = 300;
  const move = (x = (mx = mx === 300 ? 310 : 300), y = 300) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const veilShown = () => page.run(() => !!document.querySelector('.expo-veil:not([hidden])'));
  // 지울 것과 남길 것을 심는다. 디카 앨범은 src/camera-album.js와 같은 모양으로 한 장 넣는다
  const seed = () => page.run(async home => {
    localStorage.setItem('agarago.home.v3', JSON.stringify(home));
    localStorage.setItem('agarago.settings', JSON.stringify({ sound: false, labsOpen: true }));
    localStorage.setItem('agarago.recent', '[]');
    localStorage.setItem('agarago.diary', '[]');
    localStorage.setItem('tidy-up.best', '10');
    localStorage.setItem('other-site.keep', 'keep');
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('agarago.camera', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('photos', { keyPath: 'id' }).createIndex('owner', 'owner');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('photos', 'readwrite');
        tx.objectStore('photos').put({ id: 'p1', owner: '00000000-0000-0000-0000-000000000000', createdAt: 1 });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, home);
  const albumLeft = () => page.run(async () => (await indexedDB.databases()).some(d => d.name === 'agarago.camera'));

  // 표시 없이 연 방문자
  await open('?expo=off');
  await open('');
  await move();
  await sleep(300);
  check('표시 없이 열면 경고 창을 만들지 않고 이 탭에 켜 두지도 않는다',
    await page.run(() => !document.querySelector('.expo-veil') && sessionStorage.getItem('agarago.expo') === null));

  // 켠 탭: 경고 창이 뜨고, 입력이 오면 닫히고 지우지 않는다
  await open('?expo=6,3');
  await seed();
  await page.run(() => document.getElementById('power').click());
  await until(() => !document.getElementById('login').hidden, 10000);
  await move();
  const shown = await until(() => !!document.querySelector('.expo-veil:not([hidden])'), 12000);
  const text = shown ? await page.run(() => document.querySelector('.expo-veil').textContent) : '';
  check('켠 탭에서 입력이 없으면 경고 창이 떠서 남은 초를 센다', shown && text.includes('6초 동안 입력이 없었습니다.') && /[123]초 뒤에 이 컴퓨터를 초기화합니다/.test(text), text);
  check('경고 창은 결과를 말하는 단추에 초점을 둔다', await page.run(() => document.activeElement?.textContent === '계속하기'));
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 });
  await sleep(200);
  check('경고 창이 떠 있을 때 키를 누르면 창이 닫히고 아무것도 지우지 않는다',
    !(await veilShown()) && await page.run(() => localStorage.getItem('agarago.home.v3') !== null));
  await until(() => !!document.querySelector('.expo-veil:not([hidden])'), 12000);
  await move();
  await sleep(200);
  check('경고 창이 떠 있을 때 마우스를 움직여도 창이 닫힌다', !(await veilShown()));

  // 끝까지 입력이 없으면 지우고 처음 화면으로
  await page.run(() => { window.__expoMark = 1; });
  const wiped = await until(() => !window.__expoMark && document.readyState === 'complete' && !document.getElementById('page-loader')
    && localStorage.getItem('agarago.home.v3') === null, 25000);
  check('끝까지 입력이 없으면 페이지를 다시 열고 저장소의 우리 키를 지운다', wiped && await page.run(() =>
    ['agarago.home.v3', 'agarago.recent', 'agarago.diary', 'tidy-up.best'].every(k => localStorage.getItem(k) === null)));
  check('설정도 지운다(메모리에 읽어 둔 설정이 되살리지 않는다)', await page.run(() => !(JSON.parse(localStorage.getItem('agarago.settings')) || {}).labsOpen));
  check('다른 사이트의 키는 남긴다', await page.run(() => localStorage.getItem('other-site.keep') === 'keep'));
  check('디카 앨범(IndexedDB)을 지운다', !(await albumLeft()));
  check('다시 연 페이지는 전원이 꺼진 처음 화면이고 경고 창이 닫혀 있다', await page.run(() =>
    document.getElementById('power-fx').classList.contains('off') && !!document.querySelector('.expo-veil[hidden]')));
  check('다시 연 뒤에도 이 탭은 켜진 채다', await page.run(() => sessionStorage.getItem('agarago.expo') !== null && sessionStorage.getItem('agarago.expo-wipe') === null));

  // 같은 출처 iframe 안의 입력도 센다
  await page.run(() => {
    window.__expoMark = 1;
    localStorage.setItem('agarago.recent', '[]');
    const f = document.createElement('iframe');
    f.id = 'expo-frame';
    f.src = 'apps/tidy-up/index.html';
    f.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:300px;z-index:99999;border:0';
    document.body.append(f);
  });
  await until(() => document.getElementById('expo-frame')?.contentDocument?.readyState === 'complete');
  await sleep(300);
  for (let i = 0; i < 20; i++) { await move(100 + (i % 2) * 20, 150); await sleep(500); }
  check('같은 출처 iframe 안에서 마우스를 움직이는 동안에는 지우지 않는다', await page.run(() =>
    window.__expoMark === 1 && localStorage.getItem('agarago.recent') === '[]').catch(() => false));
  await page.run(() => document.getElementById('expo-frame').remove());

  // 컴퓨터가 꺼져 있으면 창 없이 지운다
  await move();
  const t0 = Date.now();
  const offWiped = await until(() => !window.__expoMark && document.readyState === 'complete' && localStorage.getItem('agarago.recent') === null, 20000);
  check('컴퓨터가 꺼져 있으면 경고 창 없이 입력이 없는 시간이 지나자마자 지운다', offWiped && Date.now() - t0 < 6000 + 3000, `${Date.now() - t0}ms`);

  // 끄기
  await open('?expo=off');
  check('?expo=off로 열면 끈다', await page.run(() => !document.querySelector('.expo-veil') && sessionStorage.getItem('agarago.expo') === null));
  check('과제전 자동 초기화에서 페이지 오류가 없다', page.pageErrors.length === 0, page.pageErrors.join(' | '));
  return results;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await runTool(import.meta.url, async () => {
    const base = await startServer();
    const page = await launchChrome({ width: 1440, height: 900 });
    await page.send('Page.enable');
    await page.send('Runtime.enable');
    await page.send('Network.enable');
    await page.send('Network.setBlockedURLs', { urls: ['*googleapis.com/*', '*youtube.com/*'] });
    await page.send('Page.navigate', { url: base });
    const results = await runExpoChecks(page, base, r => console.log(`${r.ok ? '통과' : '실패'} ${r.name}${r.ok || !r.detail ? '' : ': ' + r.detail}`));
    const failed = results.filter(r => !r.ok).length;
    console.log(`점검 끝: ${results.length}개 가운데 실패 ${failed}개`);
    return failed ? 1 : 0;
  });
}
