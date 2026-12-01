// 디카 포토부스 점검. 실제 웹캠 대신 Canvas 영상만 쓴다.
//   node tools/camera-smoke.mjs
//   node tools/camera-smoke.mjs --screenshots=C:/path/to/output
// 액정, 필터, 실제 PNG, 앨범 영속성과 삭제·저장 실패·사용자 분리, 웹캠 정리를 본다.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { startServer, launchChrome, runTool, plantHome, TEST_HOME, sleep } from './headless.mjs';

export async function runCameraChecks(page, base, onCheck = () => {}, shots = null) {
  const results = [];
  const check = (name, ok, detail = '') => {
    const result = { name, ok: !!ok, detail };
    results.push(result);
    onCheck(result);
  };
  const until = async fn => {
    const end = Date.now() + 8000;
    while (Date.now() < end) { if (await page.run(fn)) return true; await sleep(80); }
    throw new Error(`디카 점검에서 기다리지 못했다: ${fn}`);
  };
  const click = sel => page.run(s => { const el = document.querySelector(s); if (!el) throw new Error(s); el.click(); }, sel);
  const snap = async name => {
    if (!shots) return;
    await page.run(async () => { await document.fonts.ready; });
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${shots}/${name}.png`, Buffer.from(data, 'base64'));
  };
  const open = async () => {
    await page.send('Page.navigate', { url: 'about:blank' });
    await page.send('Page.navigate', { url: base });
    await until(() => !!document.querySelector('#power') && !document.querySelector('#page-loader'));
  };
  const boot = async () => {
    await open();
    await click('#power');
    await until(() => !document.querySelector('#login').hidden);
  };
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Network.enable');
  await page.send('Network.setBlockedURLs', { urls: ['*firestore.googleapis.com/*', '*identitytoolkit.googleapis.com/*', '*securetoken.googleapis.com/*', '*youtube.com/*'] });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await open();
  await page.run(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('agarago.')) localStorage.removeItem(key);
    localStorage.setItem('agarago.settings', JSON.stringify({ sound: false, pet: 'none' }));
    localStorage.setItem('agarago.tutorial', JSON.stringify({ active: false, passed: {} }));
    localStorage.setItem('agarago.news', 'true');
  });
  await boot();
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await sleep(200);
  await snap('login-original');
  await page.run(plantHome, TEST_HOME);
  await boot();
  await click('.users-own button.user');
  await until(() => !document.querySelector('#desktop').hidden);
  await page.run(() => document.querySelectorAll('.win-close').forEach(el => el.click()));
  // 다운로드를 가로채 실제 PNG 바이트를 검사한다. 사진 파일은 PC에 내려받지 않는다.
  const mockCamera = () => page.run(() => {
    window.__cameraTracks = [];
    window.__cameraCalls = [];
    window.__fakeCamera = () => {
      const c = document.createElement('canvas');
      c.width = 1280; c.height = 720;
      const g = c.getContext('2d');
      g.fillStyle = '#ff0000'; g.fillRect(0, 0, 640, 720);
      g.fillStyle = '#0000ff'; g.fillRect(640, 0, 640, 720);
      const stream = c.captureStream(10);
      window.__cameraTracks.push(...stream.getTracks());
      stream.getVideoTracks()[0].requestFrame();
      return stream;
    };
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, writable: true, value: async request => {
      window.__cameraCalls.push(request);
      return window.__fakeCamera();
    } });
    const nativeClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (!this.download.startsWith('agarago-photo-')) return nativeClick.call(this);
      window.__cameraDownload = fetch(this.href).then(r => r.blob()).then(async b => {
        const image = await createImageBitmap(b);
        const result = { type: b.type, bytes: b.size, width: image.width, height: image.height };
        image.close();
        return result;
      });
    };
  });
  await mockCamera();
  check('디카를 누르면 웹캠 요청 없이 액정 켜짐 화면부터 보인다', await page.run(() => {
    document.querySelector('#wallpaper .furn[data-id="camera"]').click();
    return !!document.querySelector('.camera-screen.is-booting') && document.querySelector('.camera-status').textContent.includes('액정') && window.__cameraCalls.length === 0;
  }));
  await until(() => !!document.querySelector('.camera-ready'));
  check('방의 디카를 누르면 포토부스가 열린다', await page.run(() => document.querySelectorAll('.camera-app').length === 1));
  check('네 가지 레트로 프레임이 있고 촬영 전에는 내려받기가 비활성이다', await page.run(() =>
    document.querySelectorAll('.camera-app select option').length === 4
    && document.querySelector('.camera-actions button:nth-child(3)').disabled
    && window.__cameraCalls.length === 1));
  await snap('camera-before-permission');
  const fit = await page.run(() => {
    const body = document.querySelector('.camera-app');
    return body.scrollHeight <= body.clientHeight + 1 && body.scrollWidth <= body.clientWidth + 1;
  });
  check('촬영 창의 조작 단추와 상태 글이 스크롤 없이 보인다', fit);
  const start = '.camera-actions button:nth-child(1)';
  const shoot = '.camera-actions button:nth-child(2)';
  const save = '.camera-actions button:nth-child(3)';
  await click(start);
  await until(() => !document.querySelector('.camera-actions button:nth-child(2)').disabled);
  check('액정이 켜진 뒤 촬영 화면으로 바로 이어지고 마이크는 요청하지 않는다', await page.run(() => window.__cameraCalls.length === 1 && window.__cameraCalls[0].audio === false));
  await page.run(() => { const p = document.querySelector('.camera-app select'); p.value = 'pink'; p.dispatchEvent(new Event('change')); });
  await snap('camera-live-pink');
  const previewPixel = await page.run(() => [...document.querySelector('.camera-photo').getContext('2d').getImageData(320, 480, 1, 1).data]);
  await click(shoot);
  await until(() => !document.querySelector('.camera-actions button:nth-child(3)').disabled);
  const pixels = await page.run(() => {
    const g = document.querySelector('.camera-photo').getContext('2d');
    return { left: [...g.getImageData(320, 480, 1, 1).data], right: [...g.getImageData(960, 480, 1, 1).data], edge: [...g.getImageData(8, 480, 1, 1).data] };
  });
  check('사진에 좌우 뒤집기와 가운데 자르기, 디카 색 보정과 분홍 스티커 프레임이 담긴다', pixels.left[2] > 200 && pixels.left[0] < 50 && pixels.right[0] > 200 && pixels.right[2] < 50
    && pixels.left[1] > 0 && pixels.edge.join() === '248,223,235,255', JSON.stringify(pixels));
  check('미리 보기와 저장 사진에 같은 디카 필터가 적용된다', previewPixel.join() === pixels.left.join(), JSON.stringify([previewPixel, pixels.left]));
  check('촬영한 사진이 앨범에 자동 저장된다', await page.run(() => document.querySelector('.camera-tabs button:nth-child(2)').textContent === '앨범 1'));
  check('촬영 직후 웹캠이 꺼지고 사진 내려받기가 켜진다', await page.run(() => window.__cameraTracks.every(t => t.readyState === 'ended') && !document.querySelector('.camera-actions button:nth-child(3)').disabled));
  await page.run(() => { const p = document.querySelector('.camera-app select'); p.value = 'blue'; p.dispatchEvent(new Event('change')); });
  await until(() => !document.querySelector('.camera-actions button:nth-child(3)').disabled);
  check('촬영 뒤 프레임을 바꾸면 사진을 중복 추가하지 않고 앨범도 갱신한다', await page.run(async () => {
    const rows = await (await import(new URL('src/camera-album.js', document.baseURI))).createCameraAlbum().list();
    return rows.length === 1 && rows[0].frame === 'blue' && [...document.querySelector('.camera-photo').getContext('2d').getImageData(8, 480, 1, 1).data].join() === '215,229,236,255';
  }));
  await click(save);
  await until(() => !!window.__cameraDownload);
  const png = await page.run(() => window.__cameraDownload);
  check('실제 내려받기 파일이 1280×960 PNG다', png?.type === 'image/png' && png.width === 1280 && png.height === 960 && png.bytes > 1000, JSON.stringify(png));
  await snap('camera-photo-blue');
  await click(start);
  await until(() => !document.querySelector('.camera-actions button:nth-child(2)').disabled);
  await click('.camera-app .camera-actions button:nth-child(2)');
  await until(() => !document.querySelector('.camera-actions button:nth-child(3)').disabled);
  const albumTab = '.camera-tabs button:nth-child(2)';
  const close = () => page.run(() => document.querySelector('.camera-app').closest('.win').querySelector('.win-close').click());
  await close();
  // 페이지를 다시 열어도 같은 사용자의 IndexedDB 사진 두 장이 남는다.
  await boot();
  await click('.users-own button.user');
  await until(() => !document.querySelector('#desktop').hidden);
  await page.run(() => document.querySelectorAll('.win-close').forEach(el => el.click()));
  await mockCamera();
  await click('#wallpaper .furn[data-id="camera"]');
  await until(() => !!document.querySelector('.camera-ready') && document.querySelector('.camera-tabs button:nth-child(2)').textContent === '앨범 2');
  await click(albumTab);
  await until(() => !document.querySelector('.camera-actions button:nth-child(3)').disabled);
  check('페이지를 다시 연 뒤에도 앨범 두 장과 내려받기가 남고 앨범을 열면 웹캠이 꺼진다', await page.run(() => document.querySelectorAll('.camera-thumb').length === 2 && window.__cameraTracks.every(t => t.readyState === 'ended')));
  await snap('camera-album');
  await click('.camera-actions button:nth-child(4)');
  const albumFit = await page.run(() => {
    const body = document.querySelector('.camera-app');
    return { h: body.scrollHeight, ch: body.clientHeight, w: body.scrollWidth, cw: body.clientWidth };
  });
  check('앨범과 삭제 확인을 띄워도 창 바깥으로 조작부가 넘치지 않는다', albumFit.h <= albumFit.ch + 1 && albumFit.w <= albumFit.cw + 1, JSON.stringify(albumFit));
  await snap('camera-album-delete');
  await click('.camera-delete-confirm button:nth-of-type(2)');
  check('앨범 삭제를 취소하면 사진이 남는다', await page.run(() => document.querySelector('.camera-delete-confirm').hidden && document.querySelectorAll('.camera-thumb').length === 2));
  await click('.camera-actions button:nth-child(4)');
  await click('.camera-delete-confirm button:nth-of-type(1)');
  await until(() => document.querySelector('.camera-tabs button:nth-child(2)').textContent === '앨범 1');
  check('고른 사진만 삭제하고 다른 사진은 남긴다', await page.run(async () => (await (await import(new URL('src/camera-album.js', document.baseURI))).createCameraAlbum().list()).length === 1));
  await close();
  await page.run(async () => {
    window.__firstAlbumOwner = localStorage.getItem('agarago.camera-album');
    const rows = await (await import(new URL('src/camera-album.js', document.baseURI))).createCameraAlbum().list();
    window.__firstPhotoId = rows[0].id;
    localStorage.removeItem('agarago.camera-album');
  });
  await click('#wallpaper .furn[data-id="camera"]');
  await until(() => !!document.querySelector('.camera-ready'));
  await click(albumTab);
  check('다른 로컬 사용자의 앨범에는 앞 사용자의 사진을 보이지 않는다', await page.run(async () => (await (await import(new URL('src/camera-album.js', document.baseURI))).createCameraAlbum().list()).length === 0));
  await page.run(async () => { await (await import(new URL('src/camera-album.js', document.baseURI))).createCameraAlbum().remove(window.__firstPhotoId); });
  await close();
  await page.run(() => localStorage.setItem('agarago.camera-album', window.__firstAlbumOwner));
  await click('#wallpaper .furn[data-id="camera"]');
  await until(() => !!document.querySelector('.camera-ready') && document.querySelector('.camera-tabs button:nth-child(2)').textContent === '앨범 1');
  check('다른 사용자의 사진 번호로 지워도 원래 사용자의 사진은 남는다', true);
  await page.run(() => {
    window.__cameraPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'photos') throw new DOMException('점검', 'QuotaExceededError');
      return window.__cameraPut.apply(this, args);
    };
  });
  await click(start);
  await until(() => !document.querySelector('.camera-actions button:nth-child(2)').disabled);
  await click(shoot);
  await until(() => document.querySelector('.camera-status').textContent.includes('저장하지 못했습니다'));
  check('앨범 저장에 실패하면 성공으로 알리지 않고 PNG 내려받기를 남긴다', await page.run(() => !document.querySelector('.camera-actions button:nth-child(3)').disabled && document.querySelector('.camera-tabs button:nth-child(2)').textContent === '앨범 1'));
  await page.run(() => { IDBObjectStore.prototype.put = window.__cameraPut; });
  // 다시 켠 뒤 최소화하면 OS 창이 숨겨지는 것을 보고 카메라를 끈다.
  await click(start);
  await until(() => !document.querySelector('.camera-actions button:nth-child(2)').disabled);
  await page.run(() => document.querySelector('.camera-app').closest('.win').querySelector('.win-min').click());
  await until(() => window.__cameraTracks.every(t => t.readyState === 'ended'));
  check('창을 최소화하면 웹캠이 꺼진다', true);
  await page.run(() => [...document.querySelectorAll('#tasks button')].find(b => b.textContent.includes('디카')).click());
  for (const [name, word] of [['NotAllowedError', '허용되지'], ['NotFoundError', '찾지 못'], ['NotReadableError', '다른 프로그램']]) {
    await page.run(n => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('점검', n); }; }, name);
    await click(start);
    await until(() => !document.querySelector('.camera-actions button:nth-child(1)').disabled);
    check(`${name}: 오류와 다시 할 일을 알리고 재시도할 수 있다`, await page.run(w => document.querySelector('.camera-status').textContent.includes(w)
      && document.querySelector('.camera-actions button:nth-child(2)').disabled, word));
  }
  await snap('camera-permission-denied');
  await page.run(() => { navigator.mediaDevices.getUserMedia = async () => window.__fakeCamera(); });
  await click(start);
  await until(() => !document.querySelector('.camera-actions button:nth-child(2)').disabled);
  await page.run(() => document.querySelector('.camera-app').closest('.win').querySelector('.win-close').click());
  check('켜진 촬영 창을 닫으면 모든 웹캠 트랙이 끝난다', await page.run(() => window.__cameraTracks.every(t => t.readyState === 'ended')));
  await page.run(() => { navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { window.__cameraAllow = resolve; }); });
  await click('#wallpaper .furn[data-id="camera"]');
  await until(() => !!document.querySelector('.camera-ready'));
  await click(start);
  await page.run(() => document.querySelector('.camera-app').closest('.win').querySelector('.win-close').click());
  await page.run(() => window.__cameraAllow(window.__fakeCamera()));
  await until(() => window.__cameraTracks.every(t => t.readyState === 'ended'));
  check('권한을 기다리다 닫으면 늦게 허용된 웹캠도 정리한다', await page.run(() => !document.querySelector('.camera-app')));
  check('디카에서 페이지 오류가 없다', page.pageErrors.length === 0, page.pageErrors.join(' | '));
  return results;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await runTool(import.meta.url, async () => {
    const base = await startServer();
    const page = await launchChrome({ width: 1440, height: 1000 });
    const shots = process.argv.find(a => a.startsWith('--screenshots='))?.slice(14) || null;
    if (shots) fs.mkdirSync(shots, { recursive: true });
    const results = await runCameraChecks(page, base, r => console.log(`${r.ok ? '통과' : '실패'} ${r.name}${r.ok || !r.detail ? '' : ': ' + r.detail}`), shots);
    const failed = results.filter(r => !r.ok).length;
    console.log(`점검 끝: ${results.length}개 가운데 실패 ${failed}개`);
    return failed ? 1 : 0;
  });
}
