// 디카 포토부스 점검. 실제 웹캠 대신 Canvas 영상만 쓴다.
//   node tools/camera-smoke.mjs
//   node tools/camera-smoke.mjs --screenshots=C:/path/to/output
// 권한 요청 시점, 거절과 재시도, 프레임, 실제 PNG, 촬영·최소화·닫기 뒤 카메라 정리를 본다.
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
  await page.run(() => {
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
  await click('#wallpaper .furn[data-id="camera"]');
  await until(() => !!document.querySelector('.camera-app'));
  check('방의 디카를 누르면 포토부스가 열린다', await page.run(() => document.querySelectorAll('.camera-app').length === 1));
  check('켜기 전에는 웹캠 요청이 없고 촬영·내려받기가 비활성이다', await page.run(() =>
    document.querySelectorAll('.camera-app select option').length === 4
    && document.querySelectorAll('.camera-actions button:disabled').length === 2
    && document.querySelector('.camera-video').srcObject === null && window.__cameraCalls.length === 0));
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
  check('켜기 단추를 누를 때만 웹캠을 요청하고 마이크는 요청하지 않는다', await page.run(() => window.__cameraCalls.length === 1 && window.__cameraCalls[0].audio === false));
  await page.run(() => { const p = document.querySelector('.camera-app select'); p.value = 'pink'; p.dispatchEvent(new Event('change')); });
  await snap('camera-live-pink');
  await click(shoot);
  await until(() => !document.querySelector('.camera-photo').hidden);
  const pixels = await page.run(() => {
    const g = document.querySelector('.camera-photo').getContext('2d');
    return { left: [...g.getImageData(320, 480, 1, 1).data], right: [...g.getImageData(960, 480, 1, 1).data], edge: [...g.getImageData(8, 480, 1, 1).data] };
  });
  check('사진이 미리 보기와 같은 좌우 뒤집기·가운데 자르기를 쓰고 분홍 프레임이 담긴다', pixels.left[2] === 255 && pixels.right[0] === 255 && pixels.edge.join() === '255,216,230,255', JSON.stringify(pixels));
  check('촬영 직후 웹캠이 꺼지고 사진 내려받기가 켜진다', await page.run(() => window.__cameraTracks.every(t => t.readyState === 'ended') && !document.querySelector('.camera-actions button:nth-child(3)').disabled));
  await page.run(() => { const p = document.querySelector('.camera-app select'); p.value = 'blue'; p.dispatchEvent(new Event('change')); });
  check('촬영 뒤 프레임을 바꿔도 원본 사진을 두고 프레임만 바뀐다', await page.run(() => [...document.querySelector('.camera-photo').getContext('2d').getImageData(8, 480, 1, 1).data].join() === '216,237,255,255'));
  await click(save);
  await until(() => !!window.__cameraDownload);
  const png = await page.run(() => window.__cameraDownload);
  check('실제 내려받기 파일이 1280×960 PNG다', png?.type === 'image/png' && png.width === 1280 && png.height === 960 && png.bytes > 1000, JSON.stringify(png));
  await snap('camera-photo-blue');
  await click(start);
  await until(() => !document.querySelector('.camera-actions button:nth-child(2)').disabled);
  await click('.camera-app .camera-actions button:nth-child(2)');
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
  await click('#wallpaper .furn[data-id="camera"]');
  await page.run(() => { navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { window.__cameraAllow = resolve; }); });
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
