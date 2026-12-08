// 튜토리얼의 가구 배치·옷 입기·펫 돌보기와 연습 상태 복원을 실제 크롬에서 확인한다.
//   node tools/tutorial-smoke.mjs
//   node tools/tutorial-smoke.mjs --screenshots=C:/path/to/output
import fs from 'node:fs';
import { startServer, launchChrome, runTool, sleep } from './headless.mjs';

await runTool(import.meta.url, async () => {
  const base = await startServer(), page = await launchChrome({ width: 1440, height: 1000 });
  const shots = process.argv.find(a => a.startsWith('--screenshots='))?.slice(14);
  if (shots) fs.mkdirSync(shots, { recursive: true });
  let total = 0, failed = 0;
  const check = (name, ok) => { total++; if (!ok) failed++; console.log(`${ok ? '통과' : '실패'} ${name}`); };
  const until = async (fn, ...args) => { for (let i = 0; i < 180; i++) { if (await page.run(fn, ...args)) return; await sleep(80); } throw new Error(`기다린 화면이 열리지 않았다: ${fn}\n${await page.run(() => document.querySelector('.coach-card')?.textContent)}`); };
  const step = id => until(expected => { const c = document.querySelector('.coach-card'); return !c?.hidden && c?.dataset.step === expected; }, id);
  const click = sel => page.run(s => { const e = document.querySelector(s); if (!e) throw new Error(s); if (typeof e.click === 'function') e.click(); else e.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, sel);
  const icon = async id => { await click(`#icons [data-app="${id}"]`); await click(`#icons [data-app="${id}"]`); };
  const key = async (value, code = value) => { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: value, code, windowsVirtualKeyCode: value === 'Enter' ? 13 : value === 'Escape' ? 27 : 82 }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: value, code }); };
  const tap = async p => { for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); };
  const snap = async name => { if (shots) { const { data } = await page.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${shots}/${name}.png`, Buffer.from(data, 'base64')); } };
  const open = async () => { await page.send('Page.navigate', { url: base }); await until(() => !!document.getElementById('power') && !document.getElementById('page-loader')); await click('#power'); await until(() => !document.getElementById('login').hidden); };
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Network.enable');
  await page.send('Network.setBlockedURLs', { urls: ['*googleapis.com/*', '*youtube.com/*'] });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.send('Page.navigate', { url: base });
  await until(() => !!document.getElementById('power') && !document.getElementById('page-loader'));
  await page.run(() => { localStorage.setItem('agarago.settings', JSON.stringify({ sound: false })); localStorage.setItem('agarago.news', 'true'); });
  await open();
  await page.run(() => { const form = document.querySelector('.user.new'); form.querySelector('input[aria-label="닉네임"]').value = '안내 점검'; form.requestSubmit(); });
  await step('open');
  check('건너뛰기는 노란 카드 아래에 연노란색 밑줄로 보인다', await page.run(() => {
    const b = document.querySelector('.coach-skip'), r = b.getBoundingClientRect(), c = document.querySelector('.coach-card').getBoundingClientRect(), s = getComputedStyle(b);
    return b.textContent === '튜토리얼 건너뛰기' && r.top >= c.bottom && s.color === 'rgb(255, 242, 166)' && s.textDecorationLine.includes('underline') && document.querySelector('.coach-btn').hidden;
  }));
  check('아바타·펫·문을 포함해 마우스 오버 설명이 없다', await page.run(() => !document.body.querySelector('[title], svg title') && !!document.querySelector('.room-avatar[aria-label]')));
  check('나중에 생기거나 바뀌는 설명도 팝업 없이 접근성 이름으로 남는다', await page.run(async () => { const b = document.createElement('button'); b.title = '첫 설명'; document.body.append(b); await Promise.resolve(); b.title = '바뀐 설명'; await Promise.resolve(); const ok = !b.hasAttribute('title') && b.getAttribute('aria-label') === '바뀐 설명'; b.remove(); return ok; }));
  await snap('tutorial-start');
  const names = await page.run(async () => (await import(new URL('data/furniture.js', document.baseURI))).TUTORIAL_FURNITURE);
  const place = async (id, preferred) => {
    await step(`place-${id}`); await sleep(400);
    const p = await page.run(i => { const e = document.querySelector(`.card .furn[data-id="${i}"]`).closest('.card'), r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
    await tap(p); await sleep(120);
    check(`${id}를 집으면 R키 회전 안내가 보인다`, await page.run(() => document.querySelector('.room-root').classList.contains('moving-furniture') && getComputedStyle(document.querySelector('.tip-carry')).display !== 'none' && document.querySelector('.tip-carry').textContent === 'R키를 눌러 가구를 돌리세요.'));
    if (id === names.first) await snap('tutorial-carry');
    for (const [fx, fy] of [preferred, [.5, .68], [.25, .62], [.75, .62], [.5, .45], [.25, .78], [.75, .78], [.5, .9], [.38, .55], [.62, .55]]) {
      const to = await page.run(([x, y]) => { const r = document.querySelector('.room-app .room').getBoundingClientRect(); return { x: r.left + r.width * x, y: r.top + r.height * y }; }, [fx, fy]);
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...to }); await tap(to); await sleep(160);
      if (await page.run(i => !!document.querySelector(`.room-app .items .furn[data-id="${i}"]`), id)) return;
    }
    await snap('tutorial-place-error'); throw new Error(`${id}를 놓을 자리가 없다`);
  };
  const walk = async practice => {
    await step('open'); await icon('room');
    check('가구를 집기 전에는 눌러 가져오고 내려놓는 안내가 보인다', await page.run(() => document.querySelector('.tip-move').textContent === '가구를 눌러 가져오고, 다시 눌러 내려놓을 수 있습니다.'));
    await place(names.first, [.5, .68]);
    await place(names.light, [.75, .62]);
    await place(names.table, [.25, .62]);
    check('탁자를 놓은 뒤에 라디오 단계로 진행한다', await page.run(i => !!document.querySelector(`.room-app .items .furn[data-id="${i}"]`), names.table));
    await place(names.music, [.5, .45]);
    await place(names.wardrobe, [.75, .78]);
    await step('close'); await click('.room-win .win-close');
    await step('wardrobe'); await click(`#wallpaper .furn[data-id="${names.wardrobe}"]`);
    await step('dress'); await snap('tutorial-clothes');
    check('이미 입은 옷 대신 다른 옷을 가리키고 옷 칸들을 밝게 보여 준다', await page.run(() => {
      const target = document.querySelector('.closet-slot[aria-pressed="false"]').getBoundingClientRect(), ring = document.querySelector('.coach-ring').getBoundingClientRect();
      return Math.abs(target.left - ring.left) < 2 && Math.abs(target.top - ring.top) < 2 && document.querySelectorAll('.coach-shade mask g rect').length >= document.querySelectorAll('.closet-slot').length;
    }));
    await click('.closet-slot[aria-pressed="false"]'); await step('close-wardrobe');
    check('옷을 직접 골라 입은 뒤 다음 안내로 넘어간다', await page.run(() => !!document.querySelector('.closet-slot[aria-pressed="true"]')));
    await click('.closeup-foot .btn'); await step('night');
    await click(`#wallpaper .furn[data-id="${names.light}"]`); await step('day');
    await click(`#wallpaper .furn[data-id="${names.light}"]`); await step('radio');
    await click(`#wallpaper .furn[data-id="${names.music}"]`); await step('cd');
    check('라디오 닫기 단계의 건너뛰기도 작업 표시줄 위에 있다', await page.run(() => document.querySelector('.coach-skip').getBoundingClientRect().bottom <= document.getElementById('taskbar').getBoundingClientRect().top));
    await click('.closeup-foot .btn'); await step('open-pet'); await icon('pet'); await step('pet');
    if (practice) await click('.pet-choice[data-kind="dog"]');
    await snap('tutorial-pet'); await click('.pet-care .btn'); await step('close-pet');
    check('펫을 실제로 쓰다듬으면 다음 단계로 넘어간다', await page.run(() => document.querySelector('.pet-status').textContent.includes('쓰다듬은 횟수 1번')));
    await page.run(() => document.querySelector('.pet-app').closest('.win').querySelector('.win-close').click());
    await step('say'); await click('#wallpaper .room-avatar:not(.room-owner)');
    await page.run(() => { const e = document.querySelector('.say-input'); e.value = '엔믹스지우'; e.focus(); });
    await key('Enter'); await step('neighbor');
    check('튜토리얼에서 말한 암호는 숨은 기능을 열지 않는다', await page.run(() => !document.querySelector('#icons [data-app="labs"]')));
    await click('#wallpaper .door-hit'); await until(() => !!document.querySelector('.neighbor-app'));
    check('이웃집 목록을 보는 동안 안내는 숨는다', await page.run(() => document.querySelector('.coach-card').hidden));
    await page.run(() => document.querySelector('.neighbor-app').closest('.win').querySelector('.win-close').click());
    await step('end');
    check('완료 카드에서는 건너뛰기 대신 닫기 단추가 보인다', await page.run(() => document.querySelector('.coach-skip').hidden && !document.querySelector('.coach-btn').hidden));
    await click('.coach-btn'); await sleep(250);
  };
  await walk(false);
  const saved = await page.run(() => Object.fromEntries(['agarago.home.v3', 'agarago.look', 'agarago.settings'].map(k => [k, localStorage.getItem(k)])));
  const practice = async () => { await click('.start-btn'); await page.run(() => [...document.querySelectorAll('.start-item')].find(b => b.textContent === '튜토리얼 다시 보기').click()); await page.run(() => [...document.querySelectorAll('#windows button')].find(b => b.textContent === '빈 방에서 연습하기').click()); await step('open'); };
  await practice(); await walk(true);
  check('다시 보기에서 바꾼 방·옷·펫·쓰다듬은 횟수는 저장되지 않는다', await page.run(before => Object.entries(before).every(([k, v]) => localStorage.getItem(k) === v), saved));
  await practice(); await click('.coach-skip'); await sleep(250);
  check('연습 중 건너뛰기도 원래 방과 사용자 설정으로 돌아간다', await page.run(before => document.querySelector('.coach-card').hidden && Object.entries(before).every(([k, v]) => localStorage.getItem(k) === v), saved));
  check('동적으로 열린 가구·옷장·펫 창에도 마우스 오버 설명이 없다', await page.run(() => !document.body.querySelector('[title], svg title')));
  check('튜토리얼에 페이지 오류가 없다', page.pageErrors.length === 0);
  console.log(`점검 끝: ${total}개 가운데 실패 ${failed}개`);
  return failed ? 1 : 0;
});
