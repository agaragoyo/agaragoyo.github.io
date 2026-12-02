// 다이어리의 표지·펼침, 100자 기록·시각·비공개·사용자 분리와 저장 실패를 실제 크롬에서 본다.
//   node tools/diary-smoke.mjs
//   node tools/diary-smoke.mjs --screenshots=C:/path/to/output
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { startServer, launchChrome, runTool, plantHome, sleep } from './headless.mjs';

const HOME = { owner: '일기 점검', scenes: { room: [{ id: 'study-desk', x: 3, y: 2 }, { id: 'diary', x: 4, y: 2 }] }, likes: {} };

export async function runDiaryChecks(page, base, onCheck = () => {}, shots = null) {
  const results = [];
  const check = (name, ok, detail = '') => { const r = { name, ok: !!ok, detail }; results.push(r); onCheck(r); };
  const until = async fn => {
    for (let i = 0; i < 160; i++) { if (await page.run(fn)) return; await sleep(80); }
    throw new Error(`다이어리 점검 시간 초과: ${fn}`);
  };
  const click = sel => page.run(s => document.querySelector(s).click(), sel);
  const records = () => page.run(() => JSON.parse(localStorage.getItem('agarago.diary') || '[]'));
  const fill = text => page.run(t => {
    const input = document.querySelector('.diary-input'); input.value = t; input.dispatchEvent(new InputEvent('input', { bubbles: true }));
  }, text);
  const close = async () => {
    await click('.diary-closeup > .closeup-foot button');
    await until(() => !document.querySelector('.diary-closeup'));
  };
  const snap = async name => {
    if (!shots) return;
    await page.run(async () => document.fonts.ready);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${shots}/${name}.png`, Buffer.from(data, 'base64'));
  };
  const boot = async (hash = '') => {
    await page.send('Page.navigate', { url: 'about:blank' });
    await page.send('Page.navigate', { url: base + hash });
    await until(() => !!document.getElementById('power') && !document.getElementById('page-loader'));
    await click('#power');
    await until(() => !document.getElementById('login').hidden);
  };
  const mine = async () => {
    await boot(); await click('.users-own button.user');
    await until(() => !document.getElementById('desktop').hidden);
    await page.run(() => document.querySelectorAll('.win-close').forEach(b => b.click()));
  };
  const open = async () => { await click('#wallpaper .furn[data-id="diary"]'); await until(() => !!document.querySelector('.diary-cover')); };
  const unfold = async () => { await click('.diary-cover'); await until(() => !!document.querySelector('.diary-ready')); };
  const save = async text => {
    await fill(text); await page.run(() => document.querySelector('.diary-form').requestSubmit());
    await until(() => document.querySelector('.diary-status').textContent === '기록을 남겼습니다.');
  };
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Network.enable');
  await page.send('Network.setBlockedURLs', { urls: ['*googleapis.com/*', '*youtube.com/*'] });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await page.send('Page.navigate', { url: base });
  await until(() => !!document.getElementById('power') && !document.getElementById('page-loader'));
  await page.run(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('agarago.')) localStorage.removeItem(key);
    localStorage.setItem('agarago.settings', JSON.stringify({ sound: false, pet: 'none' }));
    localStorage.setItem('agarago.news', 'true');
    localStorage.setItem('other-site.diary', 'keep');
  });
  check('책상 위의 다이어리가 저장된 방에서도 유지된다', (await page.run(plantHome, HOME)) === 2);
  await mine(); await open();
  check('다이어리를 누르면 속지 대신 표지가 먼저 보인다', await page.run(() => !document.querySelector('.diary-cover-stage').hidden && document.querySelector('.diary-book').hidden));
  check('표지를 열기 전에는 기록을 그리지 않고 작성도 막는다', await page.run(() => !document.querySelector('.diary-entry') && document.querySelector('.diary-input').disabled && document.querySelector('.diary-book').inert));
  const dim = color => {
    const p = String(color).match(/[\d.]+/g)?.map(Number) || [];
    return p[0] === 13 && p[1] === 11 && p[2] === 20 && Math.abs(p[3] - 179 / 255) < 0.01;
  };
  const opening = await page.run(() => {
    const root = document.querySelector('.diary-closeup');
    return { zoom: root.matches('.closeup.zoom'),
      durations: root.querySelector('.diary-app').getAnimations().map(a => a.effect.getTiming().duration),
      colors: root.getAnimations().flatMap(a => a.effect.getKeyframes().map(f => f.backgroundColor).filter(Boolean)) };
  });
  check('시험지처럼 가구 자리에서 확대되며 주변이 어두워진다', opening.zoom && opening.durations.includes(400) && opening.colors.some(dim), JSON.stringify(opening));
  await page.run(async () => Promise.all(document.querySelector('.diary-closeup').getAnimations({ subtree: true }).map(a => a.finished)));
  const opened = await page.run(() => {
    const root = document.querySelector('.diary-closeup');
    return { color: getComputedStyle(root).backgroundColor, bar: !!root.querySelector('.win-bar'), button: root.querySelector('.closeup-foot button').textContent };
  });
  check('파란 창 틀 없이 주변을 어둡게 덮고 내려놓기 단추를 표시한다', dim(opened.color) && !opened.bar && opened.button === '내려놓기', JSON.stringify(opened));
  check('표지 안내를 비공개 문구로 바꿔 가운데에 놓고 맨 아래 안내줄은 없앤다', await page.run(() => {
    const hint = document.querySelector('.diary-cover-hint'), r = hint.getBoundingClientRect();
    const cover = document.querySelector('.diary-cover').getBoundingClientRect();
    return hint.textContent === '다이어리는 나만 볼 수 있습니다.' && getComputedStyle(hint).textAlign === 'center'
      && Math.abs(r.left + r.width / 2 - cover.left - cover.width / 2) < 1
      && !document.querySelector('.diary-desk + .diary-status') && document.querySelector('.diary-status').hidden;
  }));
  await snap('diary-cover');
  await click('.diary-cover');
  check('표지를 누르면 여러 장의 종이가 펼쳐지는 연출이 시작된다', await page.run(() => !!document.querySelector('.diary-cover-stage.is-opening') && document.querySelectorAll('.diary-leaf').length === 3));
  await sleep(350);
  check('펼치는 도중에는 기본 속지만 보이고 제목·입력칸·기록은 보이지 않는다', await page.run(() => {
    const book = document.querySelector('.diary-book');
    return !document.querySelector('.diary-ready') && !book.hidden && book.inert && !document.querySelector('.diary-entry')
      && [...book.querySelectorAll('.diary-page > *')].every(el => getComputedStyle(el).visibility === 'hidden')
      && document.querySelector('.diary-status').textContent === '';
  }));
  await snap('diary-opening');
  await until(() => !!document.querySelector('.diary-ready'));
  check('펼침이 끝난 뒤에만 글씨와 작성 칸을 표시한다', await page.run(() => !document.querySelector('.diary-book').inert
    && getComputedStyle(document.querySelector('.diary-page h2')).visibility === 'visible' && !document.querySelector('.diary-input').disabled));
  check('펼쳐진 속지에 꽃 테두리와 도트 종이, 가운데 바인더 링이 있다', await page.run(() =>
    document.querySelectorAll('.diary-ring').length > 0 && getComputedStyle(document.querySelector('.diary-book')).backgroundImage.includes('svg')
    && getComputedStyle(document.querySelector('.diary-page')).backgroundImage.includes('radial-gradient')));
  check('기록 전에는 빈 목록과 0자 표시가 보인다', await page.run(() => !!document.querySelector('.diary-empty') && document.querySelector('.diary-count').textContent === '0 / 100자' && document.querySelector('.diary-form button').disabled));
  await snap('diary-pages-empty');
  await page.run(() => { document.activeElement?.blur(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
  await until(() => !document.querySelector('.diary-closeup'));
  check('Esc로 다이어리를 내려놓으면 어두운 덮개가 사라지고 가구가 돌아온다', await page.run(() => !document.querySelector('.diary-closeup') && document.querySelector('#wallpaper .furn[data-id="diary"]').style.visibility === ''));
  await open();
  await page.run(() => document.querySelector('.diary-closeup').click());
  await until(() => !document.querySelector('.diary-closeup'));
  check('어두운 바깥을 눌러도 다이어리를 내려놓는다', await page.run(() => !document.querySelector('.diary-closeup')));
  await open(); await unfold();
  await fill('가'.repeat(99) + '😀');
  check('한글과 이모지를 각각 한 자로 세어 100자까지 적는다', await page.run(() => document.querySelector('.diary-count').textContent === '100 / 100자' && document.querySelector('.diary-input').value.endsWith('😀')));
  const before = await page.run(() => Date.now());
  await page.run(() => { const form = document.querySelector('.diary-form'); form.requestSubmit(); form.requestSubmit(); });
  await until(() => document.querySelector('.diary-status').textContent === '기록을 남겼습니다.');
  const first = await records();
  check('한 번의 기록에 100자와 고유 번호, 날짜·시각이 저장된다', first.length === 1 && Array.from(first[0].text).length === 100 && first[0].at >= before && typeof first[0].id === 'string');
  check('날짜와 초 단위 시각이 저장한 타임스탬프와 일치한다', await page.run(at => {
    const time = document.querySelector('.diary-entry time');
    return Date.parse(time.dateTime) === at && /\d{2}:\d{2}:\d{2}/.test(time.textContent);
  }, first[0].at));
  check('이어서 저장을 눌러도 같은 기록이 두 번 들어가지 않는다', first.length === 1);
  check('저장 뒤 입력칸과 글자 수가 비워진다', await page.run(() => document.querySelector('.diary-input').value === '' && document.querySelector('.diary-count').textContent === '0 / 100자'));
  await fill('나'.repeat(100) + '끝');
  check('100자를 넘는 입력은 100자에서 멈춘다', await page.run(() => Array.from(document.querySelector('.diary-input').value).length === 100));
  await page.run(() => {
    const input = document.querySelector('.diary-input'); input.value = '나'.repeat(100) + '글';
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
  });
  const composing = await page.run(() => Array.from(document.querySelector('.diary-input').value).length === 101);
  await page.run(() => document.querySelector('.diary-input').dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
  check('한글을 조합하는 동안에는 끊지 않고 조합이 끝나면 길이를 맞춘다', composing && await page.run(() => Array.from(document.querySelector('.diary-input').value).length === 100));
  await fill('가'.repeat(99) + '👨‍👩‍👧‍👦');
  check('여러 코드로 이루어진 가족 이모지도 한 글자로 남긴다', await page.run(() => document.querySelector('.diary-input').value.endsWith('👨‍👩‍👧‍👦') && document.querySelector('.diary-count').textContent === '100 / 100자'));
  const secret = '나만 보는 첫 기록. 오늘은 분홍 꽃 속지에 소소한 이야기를 남겼다.';
  await save(secret);
  await save('<img src=x onerror="window.__diaryXss=1">');
  check('기록 속 HTML은 실행하지 않고 글자로 보인다', await page.run(() => !window.__diaryXss && !document.querySelector('.diary-entry img') && document.querySelector('.diary-entry p').textContent.startsWith('<img')));
  await snap('diary-pages');
  check('기록·입력칸·저장 단추가 창 안에 들어간다', await page.run(() => {
    const body = document.querySelector('.diary-app'); return body.scrollHeight <= body.clientHeight + 1 && body.scrollWidth <= body.clientWidth + 1;
  }));
  check('공유 링크의 방에는 비공개 다이어리 내용이 들어가지 않는다', await page.run(async text => {
    const { encodeHome, decodeHome } = await import(new URL('src/share.js', document.baseURI));
    const home = JSON.parse(localStorage.getItem('agarago.home.v3'));
    const shared = decodeHome(encodeHome(home));
    return !JSON.stringify(shared).includes(text) && !Object.hasOwn(shared, 'diary') && !shared.likes?.diary;
  }, secret));
  await close(); await mine(); await open();
  await click('.diary-cover');
  await sleep(350);
  check('저장된 일기가 있어도 펼치는 중에는 기록을 읽어 표시하지 않는다', await page.run(() => !document.querySelector('.diary-entry') && !document.querySelector('.diary-ready')));
  await until(() => !!document.querySelector('.diary-ready'));
  check('페이지를 다시 열어도 내 사용자 기록과 시각이 남는다', (await records()).length === 3 && await page.run(t => document.querySelector('.diary-records').textContent.includes(t), secret));
  await page.run(() => {
    window.__diarySet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) { if (key === 'agarago.diary') throw new DOMException('점검', 'QuotaExceededError'); return window.__diarySet.call(this, key, value); };
  });
  await fill('저장 실패 때에도 남아 있어야 하는 초안');
  await page.run(() => document.querySelector('.diary-form').requestSubmit());
  await until(() => document.querySelector('.diary-status').textContent.includes('저장하지 못했습니다'));
  check('저장 공간 오류가 나면 초안과 이전 기록을 남긴다', (await records()).length === 3 && await page.run(() => document.querySelector('.diary-input').value.includes('초안')));
  await page.run(() => { Storage.prototype.setItem = window.__diarySet; });
  await close();
  const guestCode = await page.run(async home => (await import(new URL('src/share.js', document.baseURI))).encodeHome({ ...home, owner: '친구' }), HOME);
  await boot(`#r=${guestCode}`);
  await click('.users-friends button.user');
  await until(() => !document.getElementById('desktop').hidden);
  await open();
  check('친구 집 다이어리는 표지만 보이며 기록과 입력을 열 수 없다', await page.run(t => document.querySelector('.diary-cover').disabled && document.querySelector('.diary-book').hidden && !document.querySelector('.diary-app').textContent.includes(t), secret));
  await page.run(() => document.querySelector('.diary-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  check('손님이 저장 이벤트를 보내도 내 기록이 바뀌지 않는다', (await records()).length === 3);
  await snap('diary-guest');
  await mine();
  const firstDrawer = await page.run(async () => {
    const d = await import(new URL('src/user-drawers.js', document.baseURI));
    if (d.clearSeat() !== true) throw new Error('clear-seat');
    return JSON.parse(localStorage.getItem('agarago.users')).list[0].id;
  });
  await page.run(plantHome, { ...HOME, owner: '다른 사용자' });
  await page.run(async () => (await import(new URL('src/user-drawers.js', document.baseURI))).seatDone());
  await mine(); await open(); await unfold();
  check('다른 로컬 사용자에게는 앞 사용자의 일기가 보이지 않는다', (await records()).length === 0 && await page.run(() => !!document.querySelector('.diary-empty')));
  await save('다른 사용자의 기록'); await close();
  await page.run(async id => (await import(new URL('src/user-drawers.js', document.baseURI))).swapTo(id), firstDrawer);
  await mine(); await open(); await unfold();
  check('내 사용자로 돌아오면 내 기록만 복원된다', (await records()).length === 3 && await page.run(() => !document.querySelector('.diary-records').textContent.includes('다른 사용자의 기록')));
  const unchanged = JSON.stringify(await records());
  check('사용자가 바뀐 뒤 대기 중이던 저장은 새 사용자에게 쓰지 못한다', await page.run(async () => {
    const { createDiaryStore } = await import(new URL('src/diary-store.js', document.baseURI));
    const { reseat } = await import(new URL('src/seat.js', document.baseURI));
    const store = createDiaryStore(() => true); reseat();
    try { await store.add('앞 사용자의 늦은 기록'); return false; } catch { return true; }
  }) && JSON.stringify(await records()) === unchanged);
  await page.run(() => window.dispatchEvent(new StorageEvent('storage', { key: 'agarago.seat', newValue: localStorage.getItem('agarago.seat') })));
  check('사용자 전환을 알면 화면에서도 비공개 기록을 거둔다', await page.run(() => !document.querySelector('.diary-entry')));
  await mine(); await open(); await unfold(); await close();
  await page.run(async () => (await import(new URL('src/home-store.js', document.baseURI))).wipeUser());
  check('사용자를 지우면 일기 키도 지우고 다른 사이트 기록은 남긴다', await page.run(() => localStorage.getItem('agarago.diary') === null && localStorage.getItem('other-site.diary') === 'keep'));
  check('다이어리에서 페이지 오류가 없다', page.pageErrors.length === 0, page.pageErrors.join(' | '));
  return results;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await runTool(import.meta.url, async () => {
    const base = await startServer(); const page = await launchChrome({ width: 1440, height: 1000 });
    const shots = process.argv.find(a => a.startsWith('--screenshots='))?.slice(14) || null;
    if (shots) fs.mkdirSync(shots, { recursive: true });
    const results = await runDiaryChecks(page, base, r => console.log(`${r.ok ? '통과' : '실패'} ${r.name}${r.ok || !r.detail ? '' : ': ' + r.detail}`), shots);
    const failed = results.filter(r => !r.ok).length;
    console.log(`점검 끝: ${results.length}개 가운데 실패 ${failed}개`); return failed ? 1 : 0;
  });
}
