# 레포 자동 점검. PR을 열면 GitHub Actions가 돌리고(.github/workflows/check.yml), 내 컴퓨터에서도 돌릴 수 있다.
#   python tools/check.py
# 파일 지도(docs/file-map.md)와 실제 파일이 어긋나는지도 본다.
# 오류가 하나라도 있으면 실패(종료 코드 1)한다. 경고는 알려만 준다.
# 무엇을 보는지는 아래 check_* 함수 이름과 주석을 보면 된다. 새 규칙이 생기면 함수를 하나 더 만든다.
import concurrent.futures
import functools
import math
import os
import pathlib
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []
warnings = []

# 레포 전체를 도는 순회가 건너뛰는 맨 위 폴더. .claude/ 에는 Claude Code가 이 PC에 만든 다른 작업 폴더
# (.claude/worktrees/<이름>/, 레포를 통째로 한 벌씩 받은 것)가 있어 레포에 올라가지 않는다. 읽으면 같은 파일을 여러 벌 본다.
# 반드시 ROOT 기준 상대 경로로 거른다. 작업 폴더 안에서 돌릴 때는 ROOT 자체의 경로에 .claude가 들어 있다(known-issues 70).
SKIP_TOP = ('.git', '.claude')


def in_repo(p):
    """ROOT 아래의 레포 파일이면 True. .git과 .claude 아래는 False."""
    return p.relative_to(ROOT).parts[0] not in SKIP_TOP


@functools.lru_cache(maxsize=None)
def repo_paths():
    """레포의 모든 파일과 폴더. 맨 위의 .git과 .claude에는 들어가지 않는다.
    ROOT.rglob으로 돌면 main 폴더에서는 .claude/worktrees의 작업 폴더까지 통째로 읽고 나서야 걸러져 점검이 몇 초씩 늘었다."""
    out = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        base = pathlib.Path(dirpath)
        if base == ROOT:
            dirnames[:] = [d for d in dirnames if d not in SKIP_TOP]
        out += [base / d for d in dirnames] + [base / f for f in filenames]
    return tuple(out)


def err(where, msg):
    errors.append(f'{where}: {msg}')


def warn(where, msg):
    warnings.append(f'{where}: {msg}')


def read(path):
    return (ROOT / path).read_text(encoding='utf-8')


def entries(js_text):
    """data/*.js 의 목록에서 { id: '...', ... } 한 줄씩을 {필드: 값} 사전으로 읽는다(문자열, 숫자, true만)."""
    out = []
    for line in js_text.splitlines():
        m = re.match(r"\s*\{\s*id:\s*'([^']+)'(.*)\},?\s*(//.*)?$", line)
        if not m:
            continue
        item = {'id': m.group(1), '_line': line.strip()}
        for k, v in re.findall(r"(\w+):\s*('[^']*'|`[^`]*`|\[[^\]]*\]|[\w.]+)", m.group(2)):
            item[k] = v.strip("'`")
        out.append(item)
    return out


KEBAB = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')


# ---------- 빌드 도구를 들이지 않는다 ----------
def check_no_build_tools():
    names = {'package.json', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'node_modules',
             'vite.config.js', 'webpack.config.js', 'tsconfig.json'}
    for p in repo_paths():
        if p.name in names:
            err(p.relative_to(ROOT).as_posix(), '빌드 도구나 npm 파일은 쓰지 않는다(AGENTS.md "지켜야 할 것")')


# ---------- 공간, 앱, 가구 목록 ----------
def scenes():
    return re.findall(r"\{\s*id:\s*'([^']+)',\s*name:", read('src/config.js'))


def check_apps():
    apps = entries(read('data/apps.js'))
    known_scenes = scenes()
    seen = set()
    for a in apps:
        where = f"data/apps.js '{a['id']}'"
        if a['id'] in seen:
            err(where, 'id가 겹친다')
        seen.add(a['id'])
        if not KEBAB.match(a['id']):
            err(where, 'id는 영어 소문자, 숫자, 하이픈만 쓴다')
        if 'scene' in a:
            if 'builtin' in a or 'src' in a:
                err(where, 'scene(공간 바로 가기)은 builtin, src 와 같이 쓰지 않는다')
            if a['scene'] not in known_scenes:
                err(where, f"scene '{a['scene']}' 은 src/config.js 의 SCENES 에 없다")
        elif 'builtin' in a:
            if not (ROOT / f"src/apps/{a['builtin']}-app.js").exists():
                err(where, f"기본 앱 파일 src/apps/{a['builtin']}-app.js 가 없다")
        elif 'href' in a:
            if 'src' in a:
                err(where, 'href(새 탭으로 여는 주소)는 src 와 같이 쓰지 않는다')
            if not a['href'].startswith('https://'):
                err(where, 'href 는 https:// 로 시작하는 바깥 주소다')
            if 'links' in a:
                urls = re.findall(r"href:\s*'([^']*)'", a['links'])
                labels = re.findall(r"label:\s*'([^']*)'", a['links'])
                if not urls or len(urls) != len(labels):
                    err(where, "links 는 [{ label: '...', href: 'https://...' }, ...] 모양으로 한 줄에 적는다")
                if any(not u.startswith('https://') for u in urls):
                    err(where, 'links 의 href 도 https:// 로 시작하는 바깥 주소다')
                if urls and urls[0] != a['href']:
                    err(where, 'href 에는 links 의 첫 주소를 같이 적는다(아이콘의 새 탭 표시와 툴팁이 href 를 읽는다)')
        elif 'src' not in a:
            err(where, 'src(창에 띄울 주소)나 href(새 탭 주소)가 없다')
        src = a.get('src', '')
        if src.startswith('apps/') and not (ROOT / src).exists():
            err(where, f'{src} 파일이 없다')
        icon = a.get('icon', '')
        if icon and not icon.startswith(('builtin:', 'http', '$')) and not (ROOT / icon).exists():
            err(where, f'아이콘 {icon} 파일이 없다')
        if a.get('folder') not in (None, 'null', 'games', 'furniture'):
            err(where, "folder 는 'games'(게임 폴더), 'furniture'(가구로만 열림) 중 하나다")
        # 게임 폴더의 앱은 묶음(group)을 적어야 폴더와 게임기 화면에 나온다. 묶음 이름은 data/apps.js 의 GAME_GROUPS 에 있다
        groups = re.findall(r"group:\s*'([^']+)'", read('data/apps.js').split('export const GAME_GROUPS = [', 1)[1].split('];', 1)[0])
        if a.get('folder') == 'games' and a.get('group') not in groups:
            err(where, f"folder: 'games' 인 앱은 group 을 {groups} 가운데 하나로 적는다")
        if a.get('group') and a.get('folder') != 'games':
            err(where, "group 은 folder: 'games' 인 앱에만 쓴다")
        if a.get('noDesktop') and a.get('folder') not in (None, 'null'):
            err(where, 'noDesktop 은 바탕화면과 시작 메뉴에 나오는 앱(folder 없음)에만 쓴다. 폴더 안의 앱은 원래 바탕화면에 없다')
    # apps/ 아래 폴더는 목록에 올라가 있어야 한다(_로 시작하는 폴더는 틀이라 뺀다)
    listed = {a.get('src', '').split('/')[1] for a in apps if a.get('src', '').startswith('apps/')}
    for d in sorted(p for p in (ROOT / 'apps').iterdir() if p.is_dir()):
        if d.name.startswith('_'):
            continue
        if not (d / 'index.html').exists():
            err(f'apps/{d.name}', 'index.html 이 없다')
        if d.name not in listed:
            warn(f'apps/{d.name}', 'data/apps.js 목록에 없어서 화면에 나오지 않는다')
    return {a['id'] for a in apps}


# ---------- 기본 앱의 픽셀 아이콘 ----------

def check_pixel_icons():
    """src/icons.js 의 PIXEL 그림이 칸 수에 맞고 colors 에 있는 글자만 쓰는지,
    data/apps.js 와 src/ 의 'builtin:<이름>' 아이콘이 PIXEL 에 있는지 본다(글자로 그린 그림은 한 칸만 밀려도 모양이 깨진다).
    바탕화면, 미니게임 폴더, 시작 메뉴에 나오는 앱(가구 화면 앱이 아닌 앱)은 48px와 24px 자리에 쓰는 24칸 그림이 있어야 한다.
    48px 자리의 48칸 그림은 한 판(바탕화면, 폴더)의 아이콘에 모두 있거나 모두 없어야 하고, 시작 메뉴에 쓰는 24칸 그림과 함께 있어야 한다."""
    where = 'src/icons.js'
    m = re.search(r'^const PIXEL = \{\n(.*?)^\};', read(where), re.S | re.M)
    if not m:
        err(where, 'PIXEL(픽셀 아이콘 목록)을 찾지 못했다')
        return
    names = {}
    for name, body in re.findall(r'^  (\w+): \{\n(.*?)^  \},', m.group(1), re.S | re.M):
        colors_text = re.search(r'colors: \{(.*?)\},', body, re.S)
        colors = set(re.findall(r"(\w): '#[0-9a-fA-F]{3,8}'", colors_text.group(1))) if colors_text else set()
        grids = re.findall(r'^    (\d+): \[\n(.*?)^    \],', body, re.S | re.M)
        names[name] = {g for g, _ in grids}
        if not names[name] & {'24', '16'}:
            err(where, f'{name}: 24칸이나 16칸 그림이 없다')
        for g, rows_text in grids:
            n = int(g)
            rows = re.findall(r"'([^']*)'", rows_text)
            if len(rows) != n or any(len(r) != n for r in rows):
                bad = [i for i, r in enumerate(rows) if len(r) != n]
                err(where, f'{name}: {n}칸 그림은 {n}줄이고 줄마다 {n}칸이다(지금 {len(rows)}줄, 길이가 다른 줄 {bad[:5]})')
            extra = set(''.join(rows)) - colors - {'.'}
            if extra:
                err(where, f"{name}: {n}칸 그림에 colors 에 없는 글자 {''.join(sorted(extra))} 가 있다")
    if not names:
        err(where, 'PIXEL 에서 아이콘을 하나도 읽지 못했다(모양이 바뀌었으면 tools/check.py 의 check_pixel_icons 도 고친다)')
    for a in entries(read('data/apps.js')):
        icon = a.get('icon', '')
        if icon.startswith('builtin:') and icon[8:] not in names:
            err(f"data/apps.js '{a['id']}'", f"아이콘 {icon} 이 src/icons.js 의 PIXEL 에 없다")
        elif icon.startswith('builtin:') and a.get('folder') != 'furniture' and '24' not in names[icon[8:]]:
            err(f"data/apps.js '{a['id']}'", f'아이콘 {icon} 에 바탕화면과 시작 메뉴에 쓰는 24칸 그림이 없다')
    # 한 판(바탕화면, 폴더 창)에 나란히 서는 아이콘끼리 점 굵기가 섞이지 않게 한다. 48px 자리에는 48칸 그림이 있으면 화면 크기와 상관없이 그것을 쓰고, 한 칸이 무대 1px다. 24칸 그림은 2px다(known-issues 67)
    boards = {}
    for a in entries(read('data/apps.js')):
        icon = a.get('icon', '')
        # 바탕화면에 두지 않는 앱(noDesktop, 게임 폴더)은 시작 메뉴의 24칸 그림만 쓰므로 바탕화면 판에 넣지 않는다
        if icon.startswith('builtin:') and icon[8:] in names and a.get('folder') != 'furniture' and not a.get('noDesktop'):
            boards.setdefault(a.get('folder', 'null'), []).append((a['id'], '48' in names[icon[8:]]))
    for board, items in boards.items():
        has = [i for i, h in items if h]
        lack = [i for i, h in items if not h]
        if has and lack:
            where_board = '바탕화면' if board == 'null' else f'{board} 폴더'
            err('data/apps.js', f"{where_board}에 48칸 그림이 있는 아이콘({', '.join(has)})과 없는 아이콘({', '.join(lack)})이 섞여 있다. 한 판의 아이콘은 모두 그리거나 모두 뺀다")
    for name, grids in names.items():
        if '48' in grids and '24' not in grids:
            err(where, f'{name}: 48칸 그림만 있다. 시작 메뉴에 쓰는 24칸 그림도 그린다')
    # 시작 메뉴 아래쪽 항목, 튜토리얼, 이웃집 창처럼 src/ 안에서 바로 쓰는 그림 이름
    for p in sorted(ROOT.glob('src/**/*.js')):
        for icon in re.findall(r"'builtin:(\w+)'", p.read_text(encoding='utf-8')):
            if icon not in names:
                err(p.relative_to(ROOT).as_posix(), f'아이콘 builtin:{icon} 이 src/icons.js 의 PIXEL 에 없다')


PERCH_MAX = 75  # 펫이 올라가는 윗면의 가장 높은 값(무대 px). data/furniture.js 머리 주석의 perch와 같다


def check_furniture(app_ids):
    items = entries(read('data/furniture.js'))
    known_scenes = scenes()
    effects = set(re.findall(r"^  '?([a-z0-9-]+)'?: \{ files:", read('src/sound.js'), re.M))
    ids = set()
    for f in items:
        where = f"data/furniture.js '{f['id']}'"
        if f['id'] in ids:
            err(where, 'id가 겹친다')
        # 아바타가 쓸 때의 소리(sound)와 방 꾸미기에서 놓을 때의 소리(placeSound)는 효과음 이름이다. 없는 이름이면 play가 아무 소리 없이 넘어간다
        for key in ('sound', 'placeSound'):
            if key in f and f[key] not in effects:
                err(where, f"{key} '{f[key]}' 가 src/sound.js 의 효과음(EFFECTS)에 없다")
        ids.add(f['id'])
        if not KEBAB.match(f['id']):
            err(where, 'id는 영어 소문자, 숫자, 하이픈만 쓴다')
        if f.get('scene') not in known_scenes:
            err(where, f"scene '{f.get('scene')}' 은 src/config.js 의 SCENES 에 없다")
        if f.get('zone') not in ('wall', 'floor', 'top'):
            err(where, "zone 은 'wall', 'floor', 'top' 중 하나다")
        if f.get('zone') != 'wall' and 'height' not in f:
            err(where, '바닥 가구는 height 가 있어야 한다')
        # 펫이 올라가 앉는 윗면(src/rules.js의 perchesOf). 고양이가 한 번에 뛰어오르는 높이까지만 두고, 앉는 자리는 가구의 칸 안이다
        if 'perch' in f:
            if f.get('zone') != 'floor':
                err(where, 'perch(펫이 올라가 앉는 윗면 높이)는 바닥 가구에만 둔다')
            elif not f['perch'].isdigit() or not 1 <= int(f['perch']) <= min(PERCH_MAX, int(f.get('height', '0'))):
                err(where, f'perch 는 1 이상이고 가구 높이(height)와 {PERCH_MAX} 이하인 정수다(무대 px, 고양이가 한 번에 뛰어오르는 높이)')
        if 'perchAt' in f:
            at = re.fullmatch(r'\[(\d+(?:\.\d+)?), (\d+(?:\.\d+)?)\]', f['perchAt'])
            size = re.fullmatch(r'\[(\d+), (\d+)\]', f.get('size', ''))
            if 'perch' not in f:
                err(where, 'perchAt(앉는 자리)은 perch(윗면 높이)와 함께 둔다')
            elif not at or not size or not (0 < float(at.group(1)) < int(size.group(1)) and 0 < float(at.group(2)) < int(size.group(2))):
                err(where, 'perchAt 은 [가로 칸, 세로 칸]이고 가구의 칸 안이다(0보다 크고 size보다 작은 수)')
        # 윗면 그림이 차지하는 칸 범위(src/rules.js의 topOf). 윗면이 칸 밖으로 크게 나가면 위에 올린 물건이 옆 가구 위에 그려진다
        if 'tabletop' in f:
            top = re.fullmatch(r'\[(-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\]', f['tabletop'])
            size = re.fullmatch(r'\[(\d+), (\d+)\]', f.get('size', ''))
            if f.get('surface') != 'true':
                err(where, 'tabletop(윗면이 차지하는 칸)은 위에 물건을 올리는 가구(surface: true)에만 둔다')
            elif not top or not size:
                err(where, 'tabletop 은 [x0, y0, x1, y1] 네 수다(뒤쪽 꼭짓점에서 잰 칸 수)')
            else:
                x0, y0, x1, y1 = (float(v) for v in top.groups())
                sw, sd = (int(v) for v in size.groups())
                if not (-0.3 <= x0 < x1 <= sw + 0.3 and -0.3 <= y0 < y1 <= sd + 0.3):
                    err(where, 'tabletop 의 윗면이 가구의 칸(size)에서 0.3칸 넘게 벗어나거나 앞뒤가 바뀌었다')
        if 'base' in f:
            nums = re.fullmatch(r'\[(\d+(?:\.\d+)?), (\d+(?:\.\d+)?)\]', f['base'])
            if f.get('zone') != 'top' or not nums or not all(0 < float(v) <= 1.5 for v in nums.groups()):
                err(where, 'base 는 책상 위 물건(zone: top)의 밑면이 차지하는 칸 [가로, 세로]이고 0보다 크고 1.5 이하인 수다')
        if 'bleed' in f and (f.get('zone') == 'wall' or not f['bleed'].isdigit() or not 1 <= int(f['bleed']) <= 12):
            err(where, 'bleed(상자를 좌우로 넓히는 폭)는 바닥 가구와 책상 위 물건에만 두는 1~12의 정수다(무대 px). 더 넓으면 칸 수를 늘린다')
        # 비스듬히 그린 벽 그림(src/iso.js의 boxSize, placementOf). 바닥 가구에 두면 사이트가 읽지 않아 조용히 무시된다
        # 벽에 걸린 모습으로 그린 그림(src/iso.js의 placementOf). 바닥 가구에 두면 사이트가 읽지 않아 조용히 무시된다
        if 'drawnOn' in f and (f.get('zone') != 'wall' or f['drawnOn'] not in ('R', 'L')):
            err(where, "drawnOn(그림이 걸린 모습으로 그려진 벽)은 벽 가구(zone: 'wall')에만 두는 'R'이나 'L'이다")
        if 'rise' in f and ('drawnOn' not in f or not f['rise'].isdigit() or int(f['rise']) % 2 or not 2 <= int(f['rise']) <= 36):
            err(where, 'rise(그림이 칸 위 변보다 위로 나오는 높이)는 drawnOn 벽 가구에만 두는 2~36의 짝수다(무대 px, 그림 한 점이 2px)')
        g = f.get('gimmick')
        if g:
            if g.startswith('app:') and g[4:] not in app_ids:
                err(where, f"gimmick 의 앱 '{g[4:]}' 이 data/apps.js 에 없다")
            elif g.startswith('scene:') and g[6:] not in known_scenes:
                err(where, f"gimmick 의 공간 '{g[6:]}' 이 SCENES 에 없다")
            elif g != 'night' and not g.startswith(('app:', 'scene:')):
                err(where, "gimmick 은 'night', 'app:<앱 id>', 'scene:<공간 id>' 중 하나다")
    # 가구 그림 파일 이름이 가구 id와 맞는지 (웹에서 올릴 때 이름을 틀리기 쉽다).
    # 밤 그림(-night)과 쓰는 동안의 그림(-open)은 그 가구 줄에 night: true, open: true 가 있어야 쓰이고, 원래 그림과 크기가 같아야 겹쳐진다
    by_id = {f['id']: f for f in items}
    for p in sorted((ROOT / 'assets/furniture').glob('*')):
        if p.name.startswith('.'):
            continue
        where = p.relative_to(ROOT).as_posix()
        m = re.match(r'^(.+?)(-r)?(-night|-open)?\.png$', p.name)
        if not m:
            err(where, '가구 그림은 <가구 id>.png 또는 <가구 id>-r.png 로 올리고, 밤 그림과 쓰는 동안의 그림은 끝에 -night, -open 을 붙인다')
        elif m.group(1) not in ids:
            err(where, f"'{m.group(1)}' 라는 가구가 data/furniture.js 에 없다(이름 확인)")
        elif m.group(3):
            key = m.group(3)[1:]
            base = ROOT / 'assets/furniture' / f"{m.group(1)}{m.group(2) or ''}.png"
            if by_id[m.group(1)].get(key) != 'true':
                err(where, f"data/furniture.js '{m.group(1)}' 에 {key}: true 가 없어 쓰이지 않는다")
            elif not base.is_file() or png_size(p) != png_size(base):
                err(where, f'{base.name} 와 크기가 같아야 원래 그림 위에 겹쳐진다')
        elif m.group(2) and by_id[m.group(1)].get('zone') == 'wall':
            # 벽 가구의 돌린 그림은 벽에 걸린 모습으로 그린 가구(drawnOn)를 맞은편 벽에 걸 때 쓴다(src/rules.js의 turned). 상자가 같아서 크기도 같다
            base = ROOT / 'assets/furniture' / f"{m.group(1)}.png"
            if 'drawnOn' not in by_id[m.group(1)]:
                err(where, f"data/furniture.js '{m.group(1)}' 에 drawnOn 이 없어 쓰이지 않는다(벽 가구의 돌린 그림은 맞은편 벽에 걸 때 쓴다)")
            elif not base.is_file() or png_size(p) != png_size(base):
                err(where, f'{base.name} 와 크기가 같아야 맞은편 벽에서 같은 상자에 들어간다')
    for f in items:
        for key in ('night', 'open'):
            if f.get(key) == 'true' and not (ROOT / 'assets/furniture' / f"{f['id']}-{key}.png").is_file():
                err(f"data/furniture.js '{f['id']}'", f"{key}: true 인데 assets/furniture/{f['id']}-{key}.png 가 없다")
    # 공유 링크의 가구 번호(src/share.js의 LINK_CODES). 순서를 바꾸면 이미 보낸 링크의 가구가 바뀌므로 끝에만 더한다(known-issues 57)
    block = re.search(r'export const LINK_CODES = \[(.*?)\];', read('src/share.js'), re.S)
    codes = re.findall(r"'([^']+)'", block.group(1)) if block else []
    if not codes:
        err('src/share.js', 'LINK_CODES 를 찾지 못했다')
    for c in sorted({c for c in codes if codes.count(c) > 1}):
        err('src/share.js', f"LINK_CODES 에 '{c}' 가 두 번 있다")
    for f in items:
        if codes and f['id'] not in codes:
            warn(f"data/furniture.js '{f['id']}'", "src/share.js 의 LINK_CODES 에 없다. 공유 링크가 조금 길어지니 LINK_CODES 끝에 더한다(중간에 끼우지 않는다)")
    # 칸을 줄이며 id를 바꾼 책상(src/share.js의 OLD_DESK). 옛 id는 예전 저장본과 링크에서만 알아보는 이름이다
    old = re.search(r"const OLD_DESK = \{ id: '([^']+)', now: '([^']+)', size: \[\d+, \d+\] \};", read('src/share.js'))
    if not old:
        err('src/share.js', 'OLD_DESK(옛 책상의 id와 칸)를 찾지 못했다. 모양을 바꿨다면 tools/check.py 의 check_furniture 도 고친다')
    else:
        was, now = old.groups()
        if was in ids:
            err(f"data/furniture.js '{was}'", f"옛 책상의 id 라 새 가구에 쓰지 않는다. 불러올 때 '{now}' 로 바뀐다(src/share.js 의 OLD_DESK)")
        if by_id.get(now, {}).get('surface') != 'true':
            err('src/share.js', f"OLD_DESK 의 '{now}' 가 data/furniture.js 에 없거나 위에 물건을 올리는 가구(surface: true)가 아니다")
        if codes and was not in codes:
            err('src/share.js', f"LINK_CODES 에서 옛 책상 '{was}' 를 뺐다. 자리를 지켜야 이미 보낸 링크의 가구 번호가 맞는다")


# ---------- 가구의 혼잣말(say) ----------
# 기믹이 없는 가구를 누르면 아바타가 data/furniture.js 의 say 를 말풍선으로 말한다(src/furniture-line.js 의 furnitureLine).
# 말풍선(style.css 의 .room-avatar-say)의 안쪽 폭은 212px(max-width 240px에서 안쪽 여백 24px와 테두리 4px를 뺀 값)이고,
# 글꼴(갈무리11)에서 한글 한 자는 16px, 공백은 8px다. 한글만 13자(208px)가 한 줄의 끝이라, 공백과 문장부호도 한 자로 세어 13자까지 허용한다(2026-11-15에 실제 폭을 쟀다).
SAY_MAX = 13
SAY_CLOCK = '12시 59분'  # {시각}이 가장 길게 바뀐 모습(src/furniture-line.js 의 clockWords)


def check_furniture_say():
    seen = {}
    for f in entries(read('data/furniture.js')):
        where = f"data/furniture.js '{f['id']}'"
        say = f.get('say')
        if 'say:' in f['_line'] and say is None:
            err(where, "say 값을 읽지 못했다. 작은따옴표(')가 든 글이거나 글자 한 줄('...')이 아니다")
            continue
        if not say:
            if not f.get('gimmick'):
                err(where, f"기믹이 없는 가구는 눌렀을 때 아바타가 하는 혼잣말 say 가 있어야 한다(반말 한 줄, {SAY_MAX}자 이하). 없으면 이름만 되풀이한다")
            continue
        text = say.replace('{시각}', SAY_CLOCK)
        if len(text) > SAY_MAX:
            err(where, f"say '{say}' 는 {len(text)}자라 말풍선 한 줄({SAY_MAX}자, 공백과 문장부호 포함)에 들지 않는다")
        if '{' in text or '}' in text:
            err(where, "say 의 중괄호는 {시각} 하나만 쓴다")
        if not text.endswith(('.', '?', '!')):
            err(where, "say 는 마침표, 물음표, 느낌표 가운데 하나로 끝낸다")
        if re.fullmatch(re.escape(f['name']) + r'(이네|네)\.', text):
            err(where, "say 가 가구 이름만 되풀이한다. 그 물건을 본 사람이 할 말로 쓴다")
        if say in seen:
            err(where, f"say 가 '{seen[say]}' 와 같다. 가구마다 다른 줄로 쓴다")
        seen.setdefault(say, f['id'])


# ---------- 분신사바의 혼잣말 ----------
# 말풍선에 분신사바를 말하면 켜지는 공포 모드(src/horror.js)에서는 가구를 누르면 아바타가 LINES 의 줄을 말한다.
# 가구 혼잣말과 같은 말풍선이라 같은 13자까지이고, 키는 data/furniture.js 의 가구 id 여야 한다(틀린 id면 그 가구는 줄 없이 OTHER 만 말한다).
# 줄이 없는 가구는 OTHER 를 말하므로 새 가구에 줄을 꼭 더하지 않아도 된다.
# 시간이 지나면 빈칸에서 뜨는 말풍선(HERE, BEHIND)과 아바타의 대꾸(HEARD)도 같은 말풍선이라 같이 본다.
def check_horror_lines():
    where = 'src/horror.js'
    js = read(where)
    block = re.search(r'^export const LINES = \{(.*?)^\};', js, re.S | re.M)
    if not block:
        err(where, 'LINES(공포 모드의 혼잣말)를 찾지 못했다. 모양을 바꿨다면 tools/check.py 의 check_horror_lines 도 고친다')
        return
    ids = {f['id'] for f in entries(read('data/furniture.js'))}
    names = ('START', 'END', 'TILTED', 'OTHER', 'HERE', 'BEHIND', 'HEARD')
    singles = re.findall(rf"^(?:export )?const ({'|'.join(names)}) = '([^']*)';", js, re.M)
    if len(singles) != len(names):
        err(where, f"{', '.join(names)} 줄을 찾지 못했다. 모양을 바꿨다면 tools/check.py 의 check_horror_lines 도 고친다")
    seen = {}
    for key, text in re.findall(r"^\s*'?([\w-]+)'?:\s*'([^']*)',", block.group(1), re.M) + singles:
        if key not in ids and key not in names:
            err(where, f"LINES 의 '{key}' 는 data/furniture.js 에 없는 가구 id 다")
        if len(text) > SAY_MAX:
            err(where, f"'{text}' 는 {len(text)}자라 말풍선 한 줄({SAY_MAX}자, 공백과 문장부호 포함)에 들지 않는다")
        if not text.endswith(('.', '?', '!')):
            err(where, f"'{text}' 는 마침표, 물음표, 느낌표 가운데 하나로 끝낸다")
        if text in seen:
            err(where, f"'{key}' 의 줄이 '{seen[text]}' 의 줄과 같다. 가구마다 다른 줄로 쓴다")
        seen.setdefault(text, key)


# ---------- 가구 그림이 칸에 맞는지 ----------
# 가구 그림은 data/furniture.js 의 칸(size)과 높이(height)로 만든 상자에 맞춰 줄어 아래 가운데에 붙는다(src/iso.js 의 boxSize,
# style.css 의 .furn img). 사이트와 같은 식으로 그림을 상자에 얹어 재고, 바닥 밖으로 나오거나 가장 아래 점이 앞 꼭짓점에서 벗어나거나 벽 가구가 기울어 있으면 경고한다.
# 벽에 걸린 모습으로 그린 그림(drawnOn, 코르크 보드와 벽시계)은 기울기 대신 그림판의 비율과 칸 밖으로 나온 곳을 본다.
# 칸을 다 채우지 않는 것은 괜찮다. 받은 그림이 기준이라 칸이 남아도 늘리지 않는다(2026-11-23).
# 이미 올라간 그림도 있고 고치는 데 시간이 걸리므로 오류가 아니라 경고다. 그림이 없는 가구와 돌린 그림(-r.png)은 보지 않는다.
FIT_ALPHA = 64              # 알파가 이 값 이상인 점을 칠해진 점으로 본다
FIT_STICK_OUT = 6           # 바닥 변보다 이만큼(px) 넘게 아래로 나오면 경고
FIT_FRONT = 10              # 가장 아래 점이 앞 꼭짓점에서 이만큼(px) 넘게 벗어나면 경고
FIT_WALL_DEG = 3            # 벽 가구 그림의 아래 변이 이 각도(도)를 넘게 기울면 경고
FIT_MAX_PIXELS = 4_000_000  # 이보다 큰 그림은 읽지 않는다(파이썬으로 푸는 데 오래 걸린다)


def png_size(path):
    """PNG 파일의 (가로, 세로). 머리(IHDR)만 읽는다."""
    return struct.unpack('>II', path.read_bytes()[16:24])


def png_alpha(data):
    """PNG 파일의 바이트에서 점마다 알파(0~255)를 읽어 (가로, 세로, 줄 목록)을 돌려준다. 표준 라이브러리만 쓴다.
    8비트, 비인터레이스, 색 형식 6(RGBA), 2(RGB), 3(팔레트)만 읽는다. 그 밖의 형식이거나 깨졌으면 ValueError."""
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('PNG 파일이 아니다')
    head = trns = None
    idat = []
    pos = 8
    while pos + 8 <= len(data):
        size, kind = struct.unpack('>I4s', data[pos:pos + 8])
        body = data[pos + 8:pos + 8 + size]
        if kind == b'IHDR' and len(body) == 13:
            head = struct.unpack('>IIBBBBB', body)
        elif kind == b'tRNS':
            trns = body
        elif kind == b'IDAT':
            idat.append(body)
        pos += 12 + size
    if head is None or not idat:
        raise ValueError('PNG 파일이 깨졌다')
    w, h, depth, ctype, _, _, interlace = head
    channels = {6: 4, 2: 3, 3: 1}.get(ctype)
    if depth != 8 or interlace or channels is None:
        raise ValueError(f'8비트 RGBA, RGB, 팔레트 PNG만 읽는다(이 파일은 비트 깊이 {depth}, 색 형식 {ctype}, 인터레이스 {interlace})')
    if not 0 < w * h <= FIT_MAX_PIXELS:
        raise ValueError(f'그림 크기({w}×{h})가 비었거나 너무 크다')
    stride = w * channels
    want = h * (stride + 1)
    try:
        raw = zlib.decompressobj().decompress(b''.join(idat), want)  # 한 줄은 필터 종류 1바이트와 점 데이터
    except zlib.error:
        raise ValueError('그림 데이터가 깨졌다') from None
    if len(raw) < want:
        raise ValueError('그림 데이터가 모자란다')

    def plane(k):
        """색 채널 k 하나를 푼 줄 목록. PNG 필터는 채널마다 따로 풀어도 같아서, RGBA에서 알파만 풀면 네 채널을 다 푸는 것보다 네 배 빠르다."""
        rows = []
        prev = bytearray(w)
        for y in range(h):
            p = y * (stride + 1)
            ft = raw[p]  # 줄의 필터 종류
            cur = bytearray(raw[p + 1:p + 1 + stride][k::channels])
            if ft == 1:  # 왼쪽 점과의 차
                for x in range(1, w):
                    cur[x] = (cur[x] + cur[x - 1]) & 255
            elif ft == 2:  # 위 줄과의 차
                for x in range(w):
                    cur[x] = (cur[x] + prev[x]) & 255
            elif ft == 3:  # 왼쪽과 위의 평균과의 차
                for x in range(w):
                    cur[x] = (cur[x] + (((cur[x - 1] if x else 0) + prev[x]) >> 1)) & 255
            elif ft == 4:  # 왼쪽, 위, 왼쪽 위 중 가까운 값과의 차(Paeth)
                for x in range(w):
                    a = cur[x - 1] if x else 0
                    b = prev[x]
                    c = prev[x - 1] if x else 0
                    pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                    cur[x] = (cur[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
            elif ft:
                raise ValueError(f'알 수 없는 필터({ft})가 있다')
            rows.append(cur)
            prev = cur
        return rows

    if ctype == 6:
        return w, h, plane(3)
    if ctype == 3:  # 팔레트: tRNS가 칸마다 알파를 적고, 모자란 칸은 불투명
        table = bytes(trns or b'')[:256].ljust(256, b'\xff')
        return w, h, [bytes(row).translate(table) for row in plane(0)]
    if not trns or len(trns) < 6:  # RGB는 알파가 없어서 모두 칠해진 점. tRNS가 투명한 색 하나를 정했으면 그 색만 비운다
        return w, h, [b'\xff' * w] * h
    key = struct.unpack('>3H', trns[:6])
    return w, h, [bytes(0 if px == key else 255 for px in zip(*row)) for row in zip(plane(0), plane(1), plane(2))]


def painted_bottoms(rows):
    """열마다 가장 아래 칠해진 줄의 번호(칠해진 점이 없는 열은 -1)."""
    painted = bytes(int(a >= FIT_ALPHA) for a in range(256))
    return [bytes(col).rfind(1) for col in zip(*(row.translate(painted) for row in rows))]


def fit_num(v, limit):
    """경고 문장에 적는 숫자. 반올림하면 허용 한도 이하로 보일 때만 소수 한 자리까지 적는다(6.3px이 "6px"로 보이지 않게)."""
    return f'{v:.0f}' if round(v) > limit else f'{v:.1f}'


def fit_floor(f, w, d, iw, ih, low, tw, th):
    """바닥 가구와 책상 위 가구. 어긋난 곳을 말하는 문장의 목록을 돌려준다."""
    height = int(f['height'])
    bw = (w + d) * tw / 2  # 상자 크기. src/iso.js 의 boxSize 와 같다
    bh = (w + d) * th / 2 + height
    bleed = int(f['bleed']) if f.get('bleed', '').isdigit() else 0  # 칸보다 넓은 그림은 상자를 좌우로 이만큼 넓힌다
    s = min((bw + 2 * bleed) / iw, bh / ih)  # 그림이 상자에 맞춰 줄고 아래 가운데에 붙는다(style.css 의 .furn img)
    ox, oy = (bw - iw * s) / 2, bh - ih * s
    front = w * tw / 2  # 바닥 변의 앞 꼭짓점(가장 아래)의 x
    xs = [x for x, y in enumerate(low) if y >= 0]
    # 윗면 자리(tabletop)를 적은 가구는 윗면이 칸 앞으로 나간 만큼 다리도 칸 밖에 선다(방의 각도보다 조금 돌려 그려진 책상).
    # 그런 그림은 줄이거나 다시 그리지 않고, 바닥 변을 윗면의 앞쪽 끝까지 내려서 잰다. 나가는 폭은 check_furniture 가 0.3칸까지로 막는다
    top = [float(v) for v in re.findall(r'-?\d+(?:\.\d+)?', f.get('tabletop', ''))]
    ow, od = (max(w, top[2]), max(d, top[3])) if len(top) == 4 else (w, d)

    def bx(x):  # 그림의 점을 상자 좌표로
        return ox + (x + 0.5) * s

    def by(y):
        return oy + (y + 0.5) * s

    def edge(x):  # 바닥 변이 x에서 지나는 높이. 왼쪽 꼭짓점에서 앞 꼭짓점까지 내려가고(왼쪽 앞 변) 오른쪽 꼭짓점까지 올라간다(오른쪽 앞 변)
        dx = x - d * tw / 2  # 뒤 꼭짓점에서 잰 가로
        return height + min(od * th + dx * th / tw, ow * th - dx * th / tw)

    out = []
    stick = max(by(low[x]) - edge(bx(x)) for x in xs)
    if stick > FIT_STICK_OUT:
        out.append(f'바닥 변보다 {fit_num(stick, FIT_STICK_OUT)}px 튀어나온다')
    # 1×1 같은 작은 물건은 칸 가운데에 두기도 하고, 윗면 자리(tabletop)를 적은 가구는 벽 쪽이나 칸 한가운데에 두어서 앞 꼭짓점을 보지 않는다
    if w + d >= 3 and 'tabletop' not in f:
        bottom = by(max(low))
        tip = [bx(x) for x in xs if by(low[x]) >= bottom - 1]  # 가장 아래 점 둘레(1px 이내)의 열들
        gap = sum(tip) / len(tip) - front
        if abs(gap) > FIT_FRONT:
            out.append(f'그림의 가장 아래 점이 칸의 앞 꼭짓점보다 {fit_num(abs(gap), FIT_FRONT)}px {"왼쪽" if gap < 0 else "오른쪽"}에 있다')
    return out


def fit_wall(low):
    """벽 가구. 가로 가운데 80%의 열마다 가장 아래 칠해진 점을 직선으로 맞춰 기울기를 잰다(그림이 상자에 줄어도 각도는 같다)."""
    xs = [x for x, y in enumerate(low) if y >= 0]
    margin = (xs[-1] - xs[0]) * 0.1
    pts = [(x, low[x]) for x in xs if xs[0] + margin <= x <= xs[-1] - margin]
    if len(pts) < 8:
        return []
    mx = sum(x for x, _ in pts) / len(pts)
    my = sum(y for _, y in pts) / len(pts)
    slope = sum((x - mx) * (y - my) for x, y in pts) / sum((x - mx) ** 2 for x, _ in pts)
    deg = math.degrees(math.atan(abs(slope)))
    return [f'아래 변이 {fit_num(deg, FIT_WALL_DEG)}도 기울어 있다'] if deg > FIT_WALL_DEG else []


def fit_drawn(f, w, h, iw, ih, rows, low, tw, th, wh):
    """벽에 걸린 모습으로 그린 벽 가구(drawnOn). 아래 변의 기울기 대신, 그림판이 상자(칸의 기운 네모 위로 rise까지)와 같은 비율인지와
    그림이 칸의 아래 변보다 아래로, 칸의 위 변에서 rise보다 위로 나오는지 그린 벽에 건 모습으로 잰다(맞은편 벽에서는 그대로 뒤집힌다)."""
    rise = int(f['rise']) if f.get('rise', '').isdigit() else 0
    bw, bh = w * tw / 2, h * wh + w * th / 2 + rise  # src/iso.js 의 boxSize
    if abs(ih * bw / iw - bh) > 0.5:  # 상자 폭에 맞춘 그림판의 높이가 상자와 반 px 넘게 다르면 칸에서 어긋난다
        return [f'그림판({iw}×{ih})의 비율이 비스듬한 상자({bw:.0f}×{bh:.0f} 무대 px)와 다르다']
    if f.get('drawnOn') == 'L':  # 왼쪽 벽에 건 모습은 뒤집어 오른쪽 벽의 칸으로 잰다
        rows, low = [r[::-1] for r in rows], low[::-1]
    s = bw / iw
    painted = bytes(int(a >= FIT_ALPHA) for a in range(256))
    tops = [bytes(col).find(1) for col in zip(*(row.translate(painted) for row in rows))]
    up = down = 0
    for x, y in enumerate(low):
        if y < 0:
            continue
        line = (x + 0.5) * s * th / tw  # 상자 왼쪽 위 모서리에서 오른쪽 아래로 내려가는 칸 위 변(rise만큼 올린 것)
        up = max(up, line - tops[x] * s)
        down = max(down, (y + 1) * s - (line + h * wh + rise))
    out = []
    if up > FIT_STICK_OUT:
        out.append(f'칸 위 변에서 rise({rise}px)보다 {fit_num(up, FIT_STICK_OUT)}px 더 위로 나온다')
    if down > FIT_STICK_OUT:
        out.append(f'칸 아래 변보다 {fit_num(down, FIT_STICK_OUT)}px 아래로 나온다')
    return out


def check_furniture_fit():
    consts = dict(re.findall(r'export const (TW|TH|WH)\s*=\s*(\d+)', read('src/config.js')))
    iso = read('src/iso.js')
    box = all(s in iso for s in ('((w + d) * TW) / 2', '((w + d) * TH) / 2 + def.height', 'h * WH + (def.drawnOn ? (w * TH) / 2 + (def.rise || 0) : 0)'))
    rule = re.search(r'\.furn img\s*\{([^}]*)\}', read('style.css'))
    contain = rule and re.search(r'object-fit:\s*contain', rule.group(1)) and re.search(r'object-position:\s*bottom', rule.group(1))
    if len(consts) != 3 or not box or not contain:
        err('src/iso.js', '가구 상자의 크기를 구하는 식(boxSize)이나 TW, TH, WH, 그림을 상자에 얹는 규칙(style.css 의 .furn img)을 찾지 못했다. '
            '바꿨다면 tools/check.py 의 check_furniture_fit도 같이 고친다')
        return
    tw, th, wh = int(consts['TW']), int(consts['TH']), int(consts['WH'])
    for f in entries(read('data/furniture.js')):
        path = ROOT / 'assets/furniture' / f"{f['id']}.png"
        size = [int(n) for n in re.findall(r'\d+', f.get('size', ''))]
        zone = f.get('zone')
        if not path.is_file():
            continue  # 그림이 없는 가구
        if zone not in ('wall', 'floor', 'top') or len(size) != 2 or min(size) < 1 or (zone != 'wall' and not f.get('height', '').isdigit()):
            continue  # 목록이 틀린 가구(check_furniture 가 오류로 알린다)
        where = path.relative_to(ROOT).as_posix()
        try:
            iw, ih, rows = png_alpha(path.read_bytes())
        except ValueError as e:
            warn(where, f'칸에 맞는지 재지 못했다. {e}. 8비트 RGBA PNG로 내보내 다시 올린다')
            continue
        low = painted_bottoms(rows)
        if max(low) < 0:
            warn(where, '칠해진 곳이 없다. 그림이 통째로 투명하다')
            continue
        if zone == 'wall' and 'drawnOn' in f:
            problems = fit_drawn(f, size[0], size[1], iw, ih, rows, low, tw, th, wh)
            fix = '그림판을 상자의 두 배 크기로 맞추고 칸의 아래 변에 그림 아래를 맞춘다(data/furniture.js 의 drawnOn 설명)'
        elif zone == 'wall':
            problems = fit_wall(low)
            fix = '사이트가 벽에 맞춰 기울이므로 정면에서 본 그림으로 다시 그린다. 벽에 걸린 모습으로 그린 그림이면 drawnOn 을 적는다'
        else:
            problems = fit_floor(f, size[0], size[1], iw, ih, low, tw, th)
            fix = f'칸({size[0]}×{size[1]})에 맞게 다시 그린다'
        if problems:
            warn(where, '. '.join(problems) + '. ' + fix)
        # 맞은편 벽에 거는 돌린 그림(<id>-r.png, 벽시계)은 그 벽에 건 모습으로 잰다
        turned_path = path.with_name(f"{f['id']}-r.png")
        if zone == 'wall' and f.get('drawnOn') in ('R', 'L') and turned_path.is_file():
            where = turned_path.relative_to(ROOT).as_posix()
            try:
                iw, ih, rows = png_alpha(turned_path.read_bytes())
            except ValueError as e:
                warn(where, f'칸에 맞는지 재지 못했다. {e}. 8비트 RGBA PNG로 내보내 다시 올린다')
                continue
            other = {**f, 'drawnOn': 'L' if f['drawnOn'] == 'R' else 'R'}
            problems = fit_drawn(other, size[0], size[1], iw, ih, rows, painted_bottoms(rows), tw, th, wh)
            if problems:
                warn(where, '. '.join(problems) + '. 맞은편 벽에 건 모습으로 그린다')


# 튜토리얼 (src/tutorial.js). 쓰는 단계의 기믹이 없으면 그 단계에서 막히고, 화면에서 찾는 이름이 바뀌면 화살표가 조용히 사라진다.
def check_tutorial():
    where = 'data/furniture.js TUTORIAL_FURNITURE'
    text = read('data/furniture.js')
    m = re.search(r'TUTORIAL_FURNITURE\s*=\s*\{(.*?)\}', text)
    if not m:
        err(where, '튜토리얼 가구 목록이 없다')
        return
    picked = dict(re.findall(r"(\w+):\s*'([^']+)'", m.group(1)))
    items = {f['id']: f for f in entries(text)}
    for role, gimmick in (('first', None), ('table', None), ('light', 'night'), ('music', 'app:radio'), ('wardrobe', 'app:wardrobe')):
        f = items.get(picked.get(role))
        if not f:
            err(where, f"{role} 의 가구 '{picked.get(role)}' 이 목록에 없다")
        elif f.get('scene') != 'room':
            err(where, f"{role} 의 가구 '{f['id']}' 은 내 방(scene: 'room') 가구여야 한다")
        elif gimmick and f.get('gimmick') != gimmick:
            err(where, f"{role} 의 가구 '{f['id']}' 은 gimmick: '{gimmick}' 이어야 한다")
    for name, path in (('win-close', 'src/win.js'), ('door-hit', 'src/iso.js'), ('closeup-foot', 'src/closeup.js')):
        if name not in read(path):
            err('src/tutorial.js', f"화면에서 찾는 이름 '{name}' 이 {path} 에 없다(이름을 바꿨다면 튜토리얼도 고친다)")
    # 이웃집 가기 단계는 방의 현관문(src/config.js의 SCENES door)을 가리킨다
    if not re.search(r"id:\s*'room'[^\n]*door:\s*\{", read('src/config.js')):
        err('src/tutorial.js', "내 방(SCENES 의 'room')에 현관문(door)이 없어 이웃집 가기 단계에서 막힌다")


# 이웃집 목록 (data/neighbors.js). 한 줄은 link(공유하기에서 만든 링크의 #s= 뒤 번호)와 room(예전 긴 링크의 글자) 가운데 하나를 쓴다.
# link는 방이 서버에 있어서 번호의 모양만 본다. room은 링크가 풀리는지, 링크 속 주인 이름이 목록의 닉네임(name)과 같은지 본다.
# link 줄에는 고정하는 집의 복사본 keep을 더할 수 있고(서버의 방 글자), keep도 room처럼 풀리는지와 주인 이름을 본다.
# 링크(base64)는 누구나 풀어 읽을 수 있어서, 다르면 공개 레포에 다른 이름(실명일 수 있다)이 숨어 올라간다. 그래서 오류 문구에도 그 이름을 적지 않는다.
def decode_room(code):
    """방 글자(room, keep)를 풀어 돌려준다. 풀리지 않으면 None."""
    import base64
    import json
    try:
        raw = base64.urlsafe_b64decode(code + '=' * (-len(code) % 4))
        if raw[:1] in (b'\x04', b'\x05'):  # 짧은 형식(src/share.js의 encodeShort): [4나 5][이름 바이트 수][이름]... (5는 벽지, 바닥, 주인 사진, 게임 기록이 덧붙은 것)
            if len(raw) < 2 or len(raw) < 2 + raw[1]:
                raise ValueError('짧다')
            return {'v': 4, 'o': raw[2:2 + raw[1]].decode('utf-8')}
        return json.loads(raw.decode('utf-8'))
    except Exception:
        return None


def check_neighbors():
    path = 'data/neighbors.js'
    items = entries(read(path))
    ids = set()
    for n in items:
        where = f"{path} '{n['id']}'"
        if n['id'] in ids:
            err(where, 'id가 겹친다')
        ids.add(n['id'])
        if not KEBAB.match(n['id']):
            err(where, 'id는 영어 소문자, 숫자, 하이픈만 쓴다')
        name = n.get('name', '')
        if not name.strip() or len(name) > 12:
            err(where, 'name(닉네임)은 1~12글자다')
        if 'keep' in n and 'link' not in n:
            err(where, 'keep(고정하는 집의 복사본)은 link 줄에만 쓴다. room 줄은 링크를 보낸 때의 모습에 멈춰 있어 복사본이 필요 없다')
        if 'link' in n:
            if 'room' in n:
                err(where, 'link와 room 가운데 하나만 쓴다. 링크 번호를 받았으면 room을 지운다')
            if not re.fullmatch(r'[0-9A-Za-z]{8}', n['link']):
                err(where, 'link는 공유하기에서 만든 링크의 #s= 뒤 여덟 글자(영어와 숫자)다')
            if 'keep' in n:
                kept = decode_room(n['keep'])
                if not isinstance(kept, dict) or kept.get('v') not in (3, 4):
                    err(where, 'keep 이 풀리지 않는다. 서버의 방 글자(Firestore의 homes/<link> 문서의 code 칸) 전부를 넣는다')
                elif kept.get('o') != name:
                    err(where, 'keep 속 주인 이름이 목록의 닉네임(name)과 다르다. 그 닉네임으로 사용자를 만든 방의 글자를 받는다')
            continue
        if 'room' not in n:
            err(where, 'link(공유하기에서 만든 링크의 #s= 뒤 여덟 글자)가 없다')
            continue
        data = decode_room(n.get('room', ''))
        if data is None:
            err(where, 'room 이 풀리지 않는다. 공유 링크에서 #r= 뒤(예전 링크는 #room= 뒤)의 글자 전부를 넣는다')
            continue
        if not isinstance(data, dict) or data.get('v') not in (3, 4) or (data.get('v') == 3 and not isinstance(data.get('s'), dict)):
            err(where, '예전 형식의 링크다. 배포 사이트의 공유하기에서 링크를 다시 복사한다')
        elif data.get('o') != name:
            err(where, '링크 속 주인 이름이 목록의 닉네임(name)과 다르다. 그 닉네임으로 사용자를 만든 방의 링크를 받는다')
    if len(items) > 6:
        warn(path, f'이웃집이 {len(items)}집이다. 로그인 화면과 이웃집 목록 창에는 앞의 여섯 집까지만 나온다(src/neighbors.js의 MAX_NEIGHBORS)')


# 서버의 방을 지우는 unshare()를 부르는 파일은 pinnedHere()도 불러, 이웃집에 고정한 방(data/neighbors.js의 keep)을 지우지 않게 한다.
# 새 단추가 unshare()를 부르면서 이 확인을 빼면 고정한 방이 지워진다(src/cloud.js는 neighbors.js를 부르면 서로 부르게 되어 부르는 쪽이 본다).
def check_pinned_unshare():
    for p in sorted((ROOT / 'src').rglob('*.js')):
        if p.name == 'cloud.js' or not in_repo(p):
            continue
        text = p.read_text(encoding='utf-8')
        if re.search(r'\bunshare\s*\(', text) and 'pinnedHere' not in text:
            err(p.relative_to(ROOT).as_posix(), 'unshare()로 서버의 방을 지우면서 pinnedHere()를 보지 않는다. 이웃집에 고정한 방은 지우지 않는다(data/neighbors.js의 keep)')


# 아바타 목록의 id와 그림 경로, 그림 크기 (그림 규격은 data/avatars.js 맨 위)
def check_avatars():
    text = read('data/avatars.js')
    m = re.search(r'SHEET_SCALE = (\d+)', text)
    k = int(m.group(1)) if m else 1
    want = (192 * k, 80 * k)  # 화면에서 192×80px인 시트(한 칸 64×80px을 가로로 세 칸)를 SHEET_SCALE배로 그린 파일
    ids = set()
    for a in entries(text):
        where = f"data/avatars.js '{a['id']}'"
        if a['id'] in ids:
            err(where, 'id가 겹친다')
        ids.add(a['id'])
        if not KEBAB.match(a['id']):
            err(where, 'id는 영어 소문자, 숫자, 하이픈만 쓴다')
        path = a.get('sheet')
        if not path:
            err(where, 'sheet(그림 파일 경로)가 없다')
            continue
        f = ROOT / path
        if not f.is_file():
            err(where, f"그림 '{path}' 이 레포에 없다")
            continue
        head = f.read_bytes()[:24]
        size = struct.unpack('>II', head[16:24]) if head[:8] == b'\x89PNG\r\n\x1a\n' else None
        if size != want:
            got = f'{size[0]}×{size[1]}px' if size else 'PNG가 아니다'
            err(where, f"그림 '{path}' 의 크기가 {got}. 화면 크기(192×80px)의 SHEET_SCALE배인 {want[0]}×{want[1]}px로 만든다")


def check_feature_numbers():
    """docs/requirements.md 기능 표의 번호(F1, F2 ...)가 겹치지 않는지 본다.
    같은 날 따로 만든 기능이 같은 번호를 붙인 일이 있었다(known-issues 68)."""
    where = 'docs/requirements.md'
    nums = re.findall(r'^\| F(\d+) \|', read(where), re.M)
    if not nums:
        err(where, '기능 표에서 번호(| F1 |)를 하나도 읽지 못했다(표 모양이 바뀌었으면 tools/check.py 의 check_feature_numbers 도 고친다)')
        return
    seen = set()
    for n in nums:
        if n in seen:
            err(where, f'기능 번호 F{n} 이 두 번 나온다. origin/main 의 기능 표를 보고 비어 있는 다음 번호를 붙인다')
        seen.add(n)


def check_user_pictures():
    """data/user-pictures.js 의 사용자 사진이 24×24칸이고 colors 에 있는 글자만 쓰는지 본다(글자로 그린 그림은 한 칸만 밀려도 모양이 깨진다).
    저장된 사진은 id로 찾으므로 id가 겹치지 않는지도 본다."""
    where = 'data/user-pictures.js'
    blocks = re.findall(r'^  \{\n(.*?)^  \},', read(where), re.S | re.M)
    if not blocks:
        err(where, '사진을 하나도 읽지 못했다(모양이 바뀌었으면 tools/check.py 의 check_user_pictures 도 고친다)')
        return
    ids = set()
    for body in blocks:
        m = re.search(r"^    id: '([^']*)',", body, re.M)
        pid = m.group(1) if m else '?'
        if pid in ids:
            err(where, f'{pid}: id가 겹친다')
        ids.add(pid)
        if not KEBAB.match(pid):
            err(where, f'{pid}: id는 영어 소문자, 숫자, 하이픈만 쓴다')
        if not re.search(r"^    name: '[^']+',", body, re.M):
            err(where, f'{pid}: 이름(name)이 없다. 고르는 줄에서 마우스를 올리면 보이는 이름이다')
        if not re.search(r"^    bg: '#[0-9a-fA-F]{6}',", body, re.M):
            err(where, f"{pid}: 바탕 색(bg)이 '#rrggbb' 모양이 아니다")
        colors_text = re.search(r'^    colors: \{(.*?)\},', body, re.S | re.M)
        colors = set(re.findall(r"(\w): '#[0-9a-fA-F]{3,8}'", colors_text.group(1))) if colors_text else set()
        rows_text = re.search(r'^    rows: \[\n(.*?)^    \],', body, re.S | re.M)
        rows = re.findall(r"'([^']*)'", rows_text.group(1)) if rows_text else []
        if len(rows) != 24 or any(len(r) != 24 for r in rows):
            bad = [i for i, r in enumerate(rows) if len(r) != 24]
            err(where, f'{pid}: 사진은 24줄이고 줄마다 24칸이다(지금 {len(rows)}줄, 길이가 다른 줄 {bad[:5]})')
        extra = set(''.join(rows)) - colors - {'.'}
        if extra:
            err(where, f"{pid}: colors 에 없는 글자 {''.join(sorted(extra))} 가 있다")


def check_decor_patterns():
    """data/wall-patterns.js 의 벽지와 data/floor-patterns.js 의 바닥 그림이 colors 에 있는 글자만 쓰고, 줄 수와 칸 수가 한 칸의 칸 수의 배수인지 본다.
    벽 한 칸(한 줄)은 무대 36px(src/config.js 의 WH)이고 벽지 그림 한 칸은 src/iso.js 의 WALL_PX(2px)라 18칸이 벽 한 칸이다.
    바닥 그림은 바닥 한 칸의 가장자리가 src/iso.js 의 FLOOR_DOTS(18)칸이다. 배수가 아니면 무늬가 벽이나 바닥의 칸과 어긋나게 이어진다.
    단추에 보여 줄 자리(swatch)가 그림 안에 드는지도 본다(단추는 iso.js 의 SWATCH칸).
    공유 링크가 목록의 순서 번호를 담으므로 맨 앞이 기본(plain)인지와 id가 겹치지 않는지도 본다."""
    iso = read('src/iso.js')
    px = re.search(r'^const WALL_PX = (\d+);', iso, re.M)
    fd = re.search(r'^const FLOOR_DOTS = (\d+);', iso, re.M)
    sw = re.search(r'^const SWATCH = (\d+);', iso, re.M)
    wh = re.search(r'^export const WH = (\d+);', read('src/config.js'), re.M)
    if not (px and fd and sw and wh) or int(wh.group(1)) % int(px.group(1)):
        err('src/iso.js', '벽지 그림 한 칸(WALL_PX), 바닥 한 칸의 칸 수(FLOOR_DOTS), 단추 칸 수(SWATCH)를 읽지 못했거나, 벽 한 줄(src/config.js 의 WH)이 WALL_PX로 나누어떨어지지 않는다')
        return
    swatch = int(sw.group(1))
    check_pattern_list('data/wall-patterns.js', 'WALL_PATTERNS', '벽지', '기본 벽', int(wh.group(1)) // int(px.group(1)), swatch)
    check_pattern_list('data/floor-patterns.js', 'FLOOR_PATTERNS', '바닥', '기본 바닥', int(fd.group(1)), swatch)


def check_pattern_list(where, const, word, plain, unit, swatch):
    """check_decor_patterns 의 목록 하나(벽지나 바닥)를 본다. unit: 그림의 줄 수와 칸 수가 맞춰야 할 배수"""
    text = read(where)
    if not re.search(const + r" = \[\n  \{ id: 'plain', name: '[^']+' \},", text):
        err(where, f"맨 앞 줄이 {plain} {{ id: 'plain', name: '...' }} 이 아니다(링크의 0번이 {plain}이다)")
    blocks = re.findall(r'^  \{\n(.*?)^  \},', text, re.S | re.M)
    if not blocks:
        err(where, f'{word} 무늬를 하나도 읽지 못했다(모양이 바뀌었으면 tools/check.py 의 check_pattern_list 도 고친다)')
        return
    ids = {'plain'}
    for body in blocks:
        m = re.search(r"^    id: '([^']*)',", body, re.M)
        wid = m.group(1) if m else '?'
        if wid in ids:
            err(where, f'{wid}: id가 겹친다')
        ids.add(wid)
        if not KEBAB.match(wid):
            err(where, f'{wid}: id는 영어 소문자, 숫자, 하이픈만 쓴다')
        if not re.search(r"^    name: '[^']+',", body, re.M):
            err(where, f'{wid}: 이름(name)이 없다. {word} 단추에 마우스를 올리면 보이는 이름이다')
        if not re.search(r"^    bg: '#[0-9a-fA-F]{6}',", body, re.M):
            err(where, f"{wid}: 바탕 색(bg)이 '#rrggbb' 모양이 아니다")
        colors_text = re.search(r'^    colors: \{(.*?)\},', body, re.S | re.M)
        colors = set(re.findall(r"(\w): '#[0-9a-fA-F]{3,8}'", colors_text.group(1))) if colors_text else set()
        rows_text = re.search(r'^    rows: \[\n(.*?)^    \],', body, re.S | re.M)
        rows = re.findall(r"'([^']*)'", rows_text.group(1)) if rows_text else []
        widths = {len(r) for r in rows}
        if not rows or len(widths) != 1 or len(rows) % unit or min(widths) % unit:
            err(where, f'{wid}: 그림의 줄 수와 줄마다 칸 수는 {unit}의 배수이고 줄마다 같다(지금 {len(rows)}줄, 칸 수 {sorted(widths)})')
        at = re.search(r'^    swatch: \[(\d+), (\d+)\],', body, re.M)
        if not at:
            err(where, f'{wid}: {word} 단추에 보여 줄 자리 swatch: [x, y] 가 없다')
        elif rows and widths and (int(at.group(1)) + swatch > min(widths) or int(at.group(2)) + swatch > len(rows)):
            err(where, f'{wid}: swatch 자리에서 {swatch}×{swatch}칸이 그림 밖으로 나간다')
        extra = set(''.join(rows)) - colors - {'.'}
        if extra:
            err(where, f"{wid}: colors 에 없는 글자 {''.join(sorted(extra))} 가 있다")


def check_door():
    """data/door.js 의 현관문 그림이 colors 에 있는 글자만 쓰고, 점의 수가 src/config.js 의 SCENES door 자리(벽 w칸 × h줄)와 맞는지 본다.
    벽 한 칸(한 줄)은 그림 18점이다(WH ÷ src/iso.js 의 WALL_PX). 어긋나면 문 그림과 누르는 자리(door-hit)가 달라진다.
    손잡이(knob)가 문 밖으로 나가지 않는지도 본다."""
    where = 'data/door.js'
    text, iso, config = read(where), read('src/iso.js'), read('src/config.js')
    spot = re.search(r"id: 'room'[^\n]*door: \{[^}]*\bw: (\d+), h: (\d+)", config)
    px = re.search(r'^const WALL_PX = (\d+);', iso, re.M)
    wh = re.search(r'^export const WH = (\d+);', config, re.M)
    colors_text = re.search(r'^  colors: \{(.*?)\},', text, re.S | re.M)
    rows_text = re.search(r'^  rows: \[\n(.*?)^  \],', text, re.S | re.M)
    knob_text = re.search(r'^  knob: \{ x: (\d+), y: (\d+), rows: \[([^\]]*)\] \},', text, re.M)
    if not (spot and px and wh and colors_text and rows_text and knob_text):
        err(where, '현관문 그림(colors, rows, knob)이나 문 자리(src/config.js 의 SCENES door), 점 크기를 읽지 못했다(모양이 바뀌었으면 tools/check.py 의 check_door 도 고친다)')
        return
    unit = int(wh.group(1)) // int(px.group(1))
    cols, lines = int(spot.group(1)) * unit, int(spot.group(2)) * unit
    colors = set(re.findall(r"(\w): '#[0-9a-fA-F]{6}'", colors_text.group(1)))
    rows = re.findall(r"'([^']*)'", rows_text.group(1))
    if len(rows) != lines or {len(r) for r in rows} != {cols}:
        err(where, f'문 그림은 가로 {cols}점, 세로 {lines}점이다(지금 {len(rows)}줄, 점 수 {sorted({len(r) for r in rows})})')
    knob = re.findall(r"'([^']*)'", knob_text.group(3))
    if int(knob_text.group(1)) + max(map(len, knob), default=0) > cols or int(knob_text.group(2)) + len(knob) > lines:
        err(where, '손잡이(knob)가 문 그림 밖으로 나간다')
    extra = (set(''.join(rows)) | set(''.join(knob)) - {'.'}) - colors
    if extra:
        err(where, f"colors 에 없는 글자 {''.join(sorted(extra))} 가 있다")
    if not {'k', 'L'} <= colors:
        err(where, 'colors 에 겉선 k와 문짝 L이 있어야 한다(src/iso.js 의 doorSVG가 겉선 안쪽에 문짝 색을 먼저 깐다)')


# ---------- 저장소 키 ----------
PET_TRAIT_MAX = 25  # 펫 창에 보이는 성격 한 줄의 글자 수 한도(공백을 넣어 센다)
PET_FREE_ONLY = ('edge', 'rest', 'hop', 'peck', 'perch')  # 혼자 놀 때만 쓰는 성격 값


def check_pets():
    """data/pets.js 의 펫 그림이 24×20칸이고 정해진 글자만 쓰는지, 색표가 빠짐없는지 본다(글자로 그린 그림은 한 칸만 밀려도 모양이 깨진다).
    설정에는 '<종류>/<색>'으로 남으므로 종류와 색의 id가 겹치지 않는지, 기본 펫(DEFAULT_PET)이 목록에 있는지도 본다.
    눈 감은 그림은 하이라이트(h)가 든 눈에서 만들므로(src/pet.js의 shut) 앉은 그림에 h가 있는지도 본다.
    펫 창의 종류와 색 단추는 모두 네 글자 폭이라(src/apps/pet-app.js의 LABEL_W) 종류와 색의 이름이 네 글자를 넘지 않는지 본다.
    자라는 종류(grow)는 자란 종류가 목록에 있고 더 자라지 않는지, 색 id가 같은지(자라도 고른 색이 이어진다),
    자란 종류에 그때 아바타가 할 말(grown, 말풍선 한 줄 13자까지)이 있는지 본다.
    쓰다듬을 때 내는 소리(sound)는 src/sound.js 의 효과음(EFFECTS) 이름인지 본다(없는 이름이면 play가 아무 소리 없이 넘어간다).
    펫 창에 보이는 성격 한 줄(trait)이 종류마다 있고, 합쇼체 한 문장("~니다.")이며 PET_TRAIT_MAX 자를 넘지 않는지 본다."""
    where = 'data/pets.js'
    text = read(where)
    effects = set(re.findall(r"^  '?([a-z0-9-]+)'?: \{ files:", read('src/sound.js'), re.M))
    blocks = re.findall(r'^  \{\n(.*?)^  \},', text, re.S | re.M)
    if not blocks:
        err(where, '펫을 하나도 읽지 못했다(모양이 바뀌었으면 tools/check.py 의 check_pets 도 고친다)')
        return
    kinds = {}
    grows = {}
    grown = {}
    for body in blocks:
        m = re.search(r"^    id: '([^']*)',", body, re.M)
        kid = m.group(1) if m else '?'
        if kid in kinds:
            err(where, f'{kid}: id가 겹친다')
        if not KEBAB.match(kid):
            err(where, f'{kid}: id는 영어 소문자, 숫자, 하이픈만 쓴다')
        m = re.search(r"^    name: '([^']+)',", body, re.M)
        if not m:
            err(where, f'{kid}: 이름(name)이 없다. 펫 고르는 창의 종류 단추에 나오는 이름이다')
        elif len(m.group(1)) > 4:
            err(where, f'{kid}: 이름 {m.group(1)} 이 네 글자를 넘는다. 펫 창의 단추 폭은 네 글자까지다(src/apps/pet-app.js의 LABEL_W)')
        m = re.search(r'^    breath: (\d+),', body, re.M)
        if not m or not 1 <= int(m.group(1)) <= 18:
            err(where, f'{kid}: breath 는 숨을 들이쉴 때 빼는 줄의 번호(1~18)다')
        m = re.search(r"^    grow: '([^']*)',", body, re.M)
        if m:
            grows[kid] = m.group(1)
        m = re.search(r"^    grown: '([^']*)',", body, re.M)
        if m:
            grown[kid] = m.group(1)
        m = re.search(r"^    trait: '([^']*)',", body, re.M)
        if not m:
            err(where, f"{kid}: 성격 한 줄(trait: '...')이 없다. 펫 창의 쓰다듬기 단추 옆에 보인다")
        elif len(m.group(1)) > PET_TRAIT_MAX or not re.fullmatch(r'[^.?!]+니다\.', m.group(1)):
            err(where, f'{kid}: 성격 한 줄 "{m.group(1)}"({len(m.group(1))}자)은 "~니다."로 끝나는 한 문장이고 {PET_TRAIT_MAX}자까지다')
        m = re.search(r"^    sound: '([^']*)',", body, re.M)
        if m and m.group(1) not in effects:
            err(where, f"{kid}: 쓰다듬을 때 내는 소리 '{m.group(1)}' 가 src/sound.js 의 효과음(EFFECTS)에 없다")
        colors = re.findall(r"^      \{ id: '([^']*)', name: '([^']+)', b: '#[0-9a-f]{6}', d: '#[0-9a-f]{6}', w: '#[0-9a-f]{6}', "
                            r"m: '#[0-9a-f]{6}', e: '#[0-9a-f]{6}', c: '#[0-9a-f]{6}' \},$", body, re.M)
        lines = re.findall(r"^      \{ id: ", body, re.M)
        if not colors or len(colors) != len(lines):
            err(where, f"{kid}: 색은 {{ id, name, b, d, w, m, e, c }} 한 줄씩이고 색 값은 '#rrggbb'(소문자)다")
        ids = [c[0] for c in colors]
        if len(set(ids)) != len(ids):
            err(where, f'{kid}: 색 id가 겹친다')
        for cid, cname in colors:
            if len(cname) > 4:
                err(where, f'{kid}/{cid}: 색 이름 {cname} 이 네 글자를 넘는다. 펫 창의 단추 폭은 네 글자까지다')
        kinds[kid] = set(ids)
        frames = {}
        for name in ('sit', 'walk1', 'walk2', 'fly1', 'fly2', 'loaf'):
            m = re.search(rf'^    {name}: \[\n(.*?)^    \],', body, re.S | re.M)
            if m:
                frames[name] = re.findall(r"'([^']*)'", m.group(1))
        for need in ('sit', 'walk2'):
            if need not in frames:
                err(where, f'{kid}: {need} 그림이 없다(walk1 은 없으면 앉은 그림을 쓴다)')
        if ('fly1' in frames) != ('fly2' in frames):
            err(where, f'{kid}: 나는 그림은 fly1 과 fly2 두 장을 함께 둔다(날개를 든 장과 내린 장을 번갈아 보인다)')
        for name, rows in frames.items():
            if len(rows) != 20 or any(len(r) != 24 for r in rows):
                bad = [i for i, r in enumerate(rows) if len(r) != 24]
                err(where, f'{kid} {name}: 그림은 20줄이고 줄마다 24칸이다(지금 {len(rows)}줄, 길이가 다른 줄 {bad[:5]})')
            extra = set(''.join(rows)) - set('obdwmehcs.')
            if extra:
                err(where, f"{kid} {name}: 쓰지 않는 글자 {''.join(sorted(extra))} 가 있다(o b d w m e h c s . 만 쓴다)")
        for name in ('sit', 'loaf'):
            if name in frames and 'h' not in ''.join(frames[name]):
                err(where, f'{kid}: {name} 그림의 눈에 하이라이트(h)가 없어 눈 감은 그림을 만들 수 없다')
    m = re.search(r"^export const DEFAULT_PET = '([^'/]+)/([^']+)';", text, re.M)
    if not m or m.group(2) not in kinds.get(m.group(1), set()):
        err(where, "DEFAULT_PET 은 목록에 있는 '<종류>/<색>' 이다")
    for kid, to in grows.items():
        if to not in kinds:
            err(where, f'{kid}: 자라서 될 종류 {to} 가 목록에 없다(grow)')
            continue
        if to in grows:
            err(where, f'{kid}: 자라서 될 종류 {to} 가 또 자란다. 펫 창은 한 번 자라는 것만 다룬다(src/pet.js의 petRoot)')
        if kinds[to] != kinds[kid]:
            err(where, f'{kid}: 자라서 될 종류 {to} 의 색 id가 다르다. 자라도 고른 색이 이어지게 같은 색 id를 둔다')
        if not grown.get(to) or len(grown[to]) > 13:
            err(where, f"{to}: 다 자랐을 때 아바타가 할 말(grown: '...')이 없거나 말풍선 한 줄(13자)을 넘는다")
    for kid in grown:
        if kid not in grows.values():
            err(where, f'{kid}: 자라서 되는 종류가 아닌데 grown 이 있다')
    check_pet_moods(where, text, blocks)


def check_pet_moods(where, text, blocks):
    """data/pets.js 의 성격(mood)이 기본값(DEFAULT_MOOD)에 있는 이름만 쓰고 값의 모양이 같은지 본다.
    src/pet.js는 기본값 위에 종류의 값을 덮어 읽으므로, 이름을 잘못 쓰면(folow) 아무 오류 없이 기본값대로 움직인다.
    켜고 끄는 값은 true나 false, 범위는 [작은 수, 큰 수]이고, 걷는 칸 수(hop)는 1칸 이상 6칸 이하다.
    늘 따라다니는 종류(follow)에 혼자 놀 때만 쓰는 값(PET_FREE_ONLY)을 적으면 쓰이지 않으므로 알린다."""
    entry = re.compile(r'(\w+): (true|false|\[(\d+), (\d+)\])')

    def parse(body):
        found = entry.findall(body)
        if ', '.join(f'{k}: {v}' for k, v, _, _ in found) != body:
            return None
        return {k: (v in ('true', 'false')) if not a else (int(a), int(b)) for k, v, a, b in found}

    m = re.search(r'^export const DEFAULT_MOOD = \{ (.*) \};$', text, re.M)
    base = parse(m.group(1)) if m else None
    if not base:
        err(where, 'DEFAULT_MOOD 를 읽지 못했다. { 이름: true, 이름: [수, 수] } 한 줄로 쓴다(tools/check.py 의 check_pet_moods)')
        return
    for body in blocks:
        kid = (re.search(r"^    id: '([^']*)',", body, re.M) or [None, '?'])[1]
        m = re.search(r'^    mood: \{ (.*) \},$', body, re.M)
        if not m:
            if re.search(r'^    mood:', body, re.M):
                err(where, f'{kid}: mood 는 {{ 이름: 값, ... }} 한 줄로 쓴다')
            continue
        mood = parse(m.group(1))
        if mood is None:
            err(where, f'{kid}: mood 를 읽지 못했다. 값은 true, false, [수, 수] 가운데 하나다')
            continue
        for k, v in mood.items():
            if k not in base:
                err(where, f'{kid}: 성격 {k} 는 DEFAULT_MOOD 에 없는 이름이다({", ".join(base)} 가운데 하나를 쓴다)')
            elif isinstance(v, tuple) != isinstance(base[k], tuple):
                err(where, f'{kid}: 성격 {k} 의 모양이 기본값과 다르다(기본값은 {"[수, 수]" if isinstance(base[k], tuple) else "true나 false"})')
            elif isinstance(v, tuple) and v[0] > v[1]:
                err(where, f'{kid}: 성격 {k} 의 범위는 [작은 수, 큰 수] 차례로 쓴다')
            elif k == 'hop' and not 1 <= v[0] <= v[1] <= 6:
                err(where, f'{kid}: 걷는 칸 수(hop)는 1칸 이상 6칸 이하다')
        if mood.get('follow') is True:
            for k in PET_FREE_ONLY:
                if k in mood:
                    err(where, f'{kid}: 따라다니는 종류(follow)는 혼자 놀지 않아 성격 {k} 를 쓰지 않는다. 지운다')
        if mood.get('perch') is True and not re.search(r'^    loaf: \[', body, re.M):
            err(where, f'{kid}: 가구에 올라가는 펫(perch)은 가구 위에서 쓰는 웅크린 그림(loaf)이 있어야 한다')


# ---------- 링크에 담기는 순서 목록 ----------
# 방 글자에는 목록의 순서 번호가 담긴다(가구 LINK_CODES, 게임 기록 RECORD_APPS, 펫 PET_CODES, 주인 사진, 벽지, 바닥).
# 순서를 바꾸거나 중간에 끼우면 이미 올린 방과 보낸 링크가 다른 것으로 열리므로 새 줄은 끝에만 더한다.
# main에 있던 목록이 지금 목록의 앞부분과 같은지 본다. 기록을 얕게 받은 곳(PR의 점검)에서는 main을 구할 수 없어 이 부분만 건너뛴다.
LINK_ORDERS = (
    ('src/share.js', 'LINK_CODES', r'export const LINK_CODES = \[(.*?)\];', r"'([^']+)'"),
    ('src/records.js', 'RECORD_APPS', r'export const RECORD_APPS = \[(.*?)\];', r"'([^']+)'"),
    ('src/pet-link.js', 'PET_CODES', r'export const PET_CODES = \[(.*?)\];', r"'([^']+)'"),
    ('data/user-pictures.js', 'USER_PICTURES', r'export const USER_PICTURES = \[(.*)', r"^    id: '([^']+)',"),
    ('data/wall-patterns.js', 'WALL_PATTERNS', r'export const WALL_PATTERNS = \[(.*)', r"\bid: '([^']+)'"),
    ('data/floor-patterns.js', 'FLOOR_PATTERNS', r'export const FLOOR_PATTERNS = \[(.*)', r"\bid: '([^']+)'"),
    ('data/avatars.js', 'AVATARS', r'export const AVATARS = \[(.*)', r"\bid: '([^']+)'"),
)


def order_list(text, block, item):
    m = re.search(block, text, re.S)
    return re.findall(item, m.group(1), re.M) if m else []


def check_link_orders():
    base = eol_base()
    for where, name, block, item in LINK_ORDERS:
        now = order_list(read(where), block, item)
        if not now:
            err(where, f'{name} 을 찾지 못했다(모양이 바뀌었으면 tools/check.py 의 LINK_ORDERS 도 고친다)')
            continue
        if not base:
            continue
        raw = git('cat-file', 'blob', f'{base}:{where}')
        if raw is None:
            continue  # 새로 만든 파일이다
        was = order_list(raw.decode('utf-8').replace('\r\n', '\n'), block, item)
        for i, code in enumerate(was):
            if i >= len(now) or now[i] != code:
                err(where, f"{name} 의 {i}번 자리가 '{code}' 에서 {repr(now[i]) if i < len(now) else '없음'} 으로 바뀌었다. 이미 올린 방과 보낸 링크의 번호가 틀어지니 새 줄은 끝에만 더한다")
                break


def check_pet_codes():
    """src/pet-link.js 의 PET_CODES(방 글자에 담기는 펫의 번호 차례)가 '없음'부터 시작하고 겹치지 않으며,
    data/pets.js 의 종류와 색이 빠짐없이 들어 있는지 본다. 차례는 check_link_orders 가 지킨다."""
    where = 'src/pet-link.js'
    codes = order_list(read(where), LINK_ORDERS[2][2], LINK_ORDERS[2][3])
    if not codes or codes[0] != 'none':
        err(where, "PET_CODES 의 맨 앞은 '없음'을 고른 것(none)이다")
    for c in sorted({c for c in codes if codes.count(c) > 1}):
        err(where, f"PET_CODES 에 '{c}' 가 두 번 있다")
    if len(codes) > 255:
        err(where, 'PET_CODES 는 255개까지다(번호를 1바이트로 담는다)')
    pets = set()
    for body in re.findall(r'^  \{\n(.*?)^  \},', read('data/pets.js'), re.S | re.M):
        kid = re.search(r"^    id: '([^']*)',", body, re.M)
        pets |= {f'{kid.group(1)}/{c}' for c in re.findall(r"^      \{ id: '([^']*)'", body, re.M)} if kid else set()
    for pet in sorted(pets - set(codes)):
        err(where, f"data/pets.js 의 '{pet}' 가 PET_CODES 에 없다. 로그인한 다른 브라우저에 그 펫이 따라오지 않으니 PET_CODES 끝에 더한다")


def check_storage_keys():
    for p in sorted(ROOT.glob('apps/*/**/*')):
        if p.suffix not in ('.html', '.js') or p.name.startswith('_') or p.parts[-2].startswith('_'):
            continue
        app = p.relative_to(ROOT).parts[1]
        if app.startswith('_'):
            continue
        text = p.read_text(encoding='utf-8')
        where = p.relative_to(ROOT).as_posix()
        if 'localStorage.clear(' in text:
            err(where, 'localStorage.clear() 는 다른 앱 기록까지 지운다. 내 키만 지운다')
        keys = re.findall(r"localStorage\.(?:get|set|remove)Item\(\s*['\"]([^'\"]+)", text)
        keys += re.findall(r"\b\w*KEY\w*\s*=\s*['\"]([^'\"]+)['\"]", text)
        for k in keys:
            if not k.startswith(app + '.'):
                err(where, f"저장 키 '{k}' 는 '{app}.' 으로 시작해야 한다(앱끼리 기록이 섞이지 않게)")
    # 저장소 밖(IndexedDB, Cache)에 둔 사용자의 것은 이 컴퓨터 초기화와 지우기(src/home-store.js의 wipeUser)가 닿지 않는다.
    # 그런 곳을 여는 파일은 사용자를 지울 때 그 사용자의 것을 지우는 길을 만든 뒤 아래에 더한다(known-issues 147)
    outside = {
        'src/camera-album.js',  # 디카 사진. 사용자를 지우는 곳(src/login.js, src/sign-in.js)이 forgetAlbum을 부른다
    }
    for p in sorted(ROOT.glob('src/**/*.js')):
        text = p.read_text(encoding='utf-8')
        where = p.relative_to(ROOT).as_posix()
        if 'localStorage.clear(' in text:
            err(where, 'localStorage.clear() 는 쓰지 않는다')
        if where not in outside and re.search(r'\b(?:indexedDB|caches)\.open\(', text):
            err(where, '이 컴퓨터 초기화와 지우기가 닿지 않는 저장소(IndexedDB, Cache)를 연다. 사용자를 지울 때 그 사용자의 것도 지우게 하고 '
                'tools/check.py 의 check_storage_keys 목록에 더한다(known-issues 147)')


# ---------- 모듈 경로 ----------
def check_imports():
    for p in sorted([*ROOT.glob('src/**/*.js'), *ROOT.glob('data/*.js')]):
        for spec in re.findall(r"^\s*import\s[^'\"]*['\"](\.[^'\"]+)['\"]", p.read_text(encoding='utf-8'), re.M):
            if not (p.parent / spec).resolve().exists():
                err(p.relative_to(ROOT).as_posix(), f"import '{spec}' 파일이 없다")


# ---------- 배포할 때 채울 자리 ----------
def check_stamp():
    """배포할 때 tools/stamp.py가 index.html에 import map, modulepreload 줄, 지문을 채울 수 있는지 미리 돌려 본다(known-issues 15)."""
    sys.path.insert(0, str(ROOT / 'tools'))
    import stamp
    try:
        stamp.stamp(read('index.html'))
    except stamp.StampError as e:
        err('tools/stamp.py', f'배포할 때 index.html을 채우지 못한다: {e}')


# ---------- 작은 글꼴(AgaUI) ----------
# 첫 화면은 사이트가 쓰는 글자만 담은 작은 글꼴로 그린다(known-issues 45). 사이트에 새 글자를 넣었는데 작은 글꼴에 없으면
# 그 글자만 갈무리 전체가 올 때까지 기본 글꼴로 보이므로 경고로 알린다. 미리 받는 주소가 style.css의 주소와 다르면 같은 글꼴을 두 번 받으므로 오류.
def check_ui_font():
    sys.path.insert(0, str(ROOT / 'tools'))
    import ui_font
    for name in [*ui_font.FILES.values(), ui_font.LIST.name, 'OFL.txt']:
        if not (ui_font.OUT / name).exists():
            err(f'assets/fonts/{name}', '작은 글꼴 파일이 없다. python tools/ui_font.py 로 만든다')
            return
    covered, absent = ui_font.read_list()
    missing = sorted(ui_font.site_chars() - covered - absent)
    if missing:
        warn('assets/fonts/aga-ui.woff2', f'작은 글꼴에 없는 사이트 글자 {len(missing)}개({"".join(missing[:40])}). '
             '갈무리 전체가 올 때까지 기본 글꼴로 보인다. pip install fonttools brotli 뒤 python tools/ui_font.py 로 다시 만든다')
    want = {f'assets/fonts/{n}' for n in ui_font.FILES.values()}
    faces = set(re.findall(r'font-family:\s*"AgaUI";[^}]*?url\("([^"]+)"\)', read('style.css')))
    if faces != want:
        err('style.css', f'AgaUI @font-face 주소가 {sorted(want)}와 다르다: {sorted(faces)}')
    preloads = {}
    for tag in re.findall(r'<link\s[^>]*rel="preload"[^>]*>', read('index.html')):
        if 'as="font"' in tag:
            preloads[re.search(r'href="([^"]+)"', tag).group(1)] = tag
    if set(preloads) != faces:
        err('index.html', f'글꼴을 미리 받는 주소({sorted(preloads)})가 style.css의 AgaUI 주소({sorted(faces)})와 달라 같은 글꼴을 두 번 받는다')
    for href, tag in preloads.items():
        if not re.search(r'\scrossorigin[\s>]', tag):
            err('index.html', f'글꼴 미리 받기 줄({href})에 crossorigin이 없으면 미리 받은 파일을 쓰지 못하고 다시 받는다')


# ---------- 비밀 값 ----------
def check_secrets():
    pattern = re.compile(r'(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})')
    # Firebase 웹 설정의 API 키는 원래 웹페이지에 공개하는 값이라 src/cloud.js 한 곳에만 둔다(AGENTS.md "공개 레포").
    # 다른 곳에 있는 구글 API 키는 지도나 Gemini처럼 막아 둬야 하는 키일 수 있다.
    google = re.compile(r'AIza[0-9A-Za-z_-]{35}')
    for p in repo_paths():
        if p.suffix not in ('.js', '.html', '.css', '.md', '.json', '.yml', '.py', '.rules') or not p.is_file():
            continue
        text = p.read_text(encoding='utf-8', errors='ignore')
        rel = p.relative_to(ROOT).as_posix()
        if pattern.search(text):
            err(rel, '토큰이나 키처럼 보이는 값이 있다. 레포는 공개라 넣으면 안 된다')
        if google.search(text) and rel != 'src/cloud.js':
            err(rel, '구글 API 키처럼 보이는 값이 있다. Firebase 웹 설정의 키는 src/cloud.js에만 둔다')


# ---------- 서버(Firebase) ----------
# 짧은 링크의 방은 Firestore에 둔다(src/cloud.js). 규칙은 레포의 firestore.rules를 Firebase 콘솔에 붙여 게시한 것이라
# 두 곳이 따로 논다(known-issues 59). 기계로 볼 수 있는 것만 본다: 규칙 파일이 있는지, 방 글자 수 한도와 컬렉션 이름이 src/cloud.js와 같은지.
def check_cloud():
    if not (ROOT / 'firestore.rules').exists():
        err('firestore.rules', 'Firestore 규칙 파일이 없다. 콘솔에 게시한 규칙을 이 파일에 둔다')
        return
    rules = read('firestore.rules')
    js = read('src/cloud.js')
    limit_js = re.search(r'export const MAX_CODE = (\d+)', js)
    limit_rules = re.search(r'd\.code\.size\(\) <= (\d+)', rules)
    if not limit_js or not limit_rules:
        err('src/cloud.js', '방 글자 수 한도(MAX_CODE와 firestore.rules의 code.size())를 찾지 못했다. 모양을 바꿨다면 tools/check.py의 check_cloud도 고친다')
    elif limit_js.group(1) != limit_rules.group(1):
        err('src/cloud.js', f'MAX_CODE({limit_js.group(1)})가 firestore.rules의 한도({limit_rules.group(1)})와 다르다. 규칙을 고쳤다면 콘솔에도 게시한다')
    col = re.search(r"const HOMES = '(\w+)'", js)
    if not col or f'match /{col.group(1)}/' not in rules:
        err('firestore.rules', 'src/cloud.js의 컬렉션 이름(HOMES)에 맞는 match 줄이 없다')
    # 아이디: 컬렉션 이름과 HANDLE_RE의 글자와 길이가 규칙(handle.matches)과 같은지 본다. 다르면 화면이 받는 아이디를 서버가 거절한다
    handles = re.search(r"const HANDLES = '(\w+)'", js)
    if not handles or f'match /{handles.group(1)}/' not in rules:
        err('firestore.rules', 'src/cloud.js의 아이디 컬렉션 이름(HANDLES)에 맞는 match 줄이 없다')
    pat_js = re.search(r'export const HANDLE_RE = /\^(.+?)\$/;', js)
    pat_rules = re.search(r"handle\.matches\('(.+?)'\)", rules)
    if not pat_js or not pat_rules:
        err('src/cloud.js', '아이디의 글자와 길이(HANDLE_RE와 firestore.rules의 handle.matches)를 찾지 못했다. 모양을 바꿨다면 tools/check.py의 check_cloud도 고친다')
    elif pat_js.group(1) != pat_rules.group(1):
        err('src/cloud.js', f'HANDLE_RE({pat_js.group(1)})가 firestore.rules의 아이디 규칙({pat_rules.group(1)})과 다르다. 규칙을 고쳤다면 콘솔에도 게시한다')
    # 코르크 보드 쪽지: NOTE의 닉네임, 글 글자 수와 색 수가 규칙(validNote)과 같고, 한 번에 받는 쪽지 수가 규칙의 읽기 한도 안인지 본다
    notes = re.search(r"const NOTES = '(\w+)'", js)
    if not notes or f'match /{notes.group(1)}/' not in rules:
        err('firestore.rules', 'src/cloud.js의 쪽지 컬렉션 이름(NOTES)에 맞는 match 줄이 없다')
    block = re.search(r'export const NOTE = \{(.*?)\};', js, re.S)
    vals = {k: int(v) for k, v in re.findall(r'(\w+):\s*(\d+)', block.group(1))} if block else {}
    found = {
        'name': re.search(r'd\.name\.size\(\) <= (\d+)', rules),
        'text': re.search(r'd\.text\.size\(\) <= (\d+)', rules),
        'colors': re.search(r'd\.color <= (\d+)', rules),
        'page': re.search(r'request\.query\.limit <= (\d+)', rules),
    }
    if not block or any(k not in vals for k in found) or not all(found.values()):
        err('src/cloud.js', '쪽지 한도(NOTE의 name, text, colors, page와 firestore.rules의 쪽지 규칙)를 찾지 못했다. 모양을 바꿨다면 tools/check.py의 check_cloud도 고친다')
        return
    for k in ('name', 'text'):
        if vals[k] != int(found[k].group(1)):
            err('src/cloud.js', f'NOTE.{k}({vals[k]})가 firestore.rules의 쪽지 한도({found[k].group(1)})와 다르다. 규칙을 고쳤다면 콘솔에도 게시한다')
    if vals['colors'] != int(found['colors'].group(1)) + 1:
        err('src/cloud.js', f"NOTE.colors({vals['colors']})가 firestore.rules의 색 번호 한도(0~{found['colors'].group(1)})와 맞지 않다")
    if vals['page'] + 1 > int(found['page'].group(1)):
        err('src/cloud.js', f"NOTE.page({vals['page']})에 한 장을 더 받으면 firestore.rules의 읽기 한도({found['page'].group(1)}장)를 넘는다")
    check_reactions(js, rules)


# 좋아요와 댓글(F38): 컬렉션 이름, 물건 이름(THING_RE), 댓글 글자 수(COMMENT), 읽기 한도, 좋아요의 아이디 꼴이 규칙과 같은지 본다.
# 다르면 화면이 보내는 좋아요나 댓글을 서버가 거절하거나, 화면이 받으려는 수가 규칙의 읽기 한도를 넘어 아무것도 받지 못한다
def check_reactions(js, rules):
    where = 'src/cloud.js'
    for name in ('THINGS', 'HEARTS', 'COMMENTS'):
        col = re.search(rf"const {name} = '(\w+)'", js)
        if not col or not re.search(rf'match /{col.group(1)}/\{{', rules):
            err('firestore.rules', f'src/cloud.js의 좋아요와 댓글 컬렉션 이름({name})에 맞는 match 줄이 없다')
            return
    pat_js = re.search(r'export const THING_RE = /\^(.+?)\$/;', js)
    pats = set(re.findall(r"thing\.matches\('(.+?)'\)", rules))
    if not pat_js or not pats:
        err(where, '물건 이름(THING_RE와 firestore.rules의 thing.matches)을 찾지 못했다. 모양을 바꿨다면 tools/check.py의 check_reactions도 고친다')
    elif pats != {pat_js.group(1)}:
        err(where, f"THING_RE({pat_js.group(1)})가 firestore.rules의 물건 이름 규칙({', '.join(sorted(pats))})과 다르다. 규칙을 고쳤다면 콘솔에도 게시한다")
    block = re.search(r'export const COMMENT = \{(.*?)\};', js, re.S)
    vals = {k: int(v) for k, v in re.findall(r'(\w+):\s*(\d+)', block.group(1))} if block else {}
    comment = re.search(r'function validComment\(\) \{(.*?)\n    \}', rules, re.S)
    heart = re.search(r'function validHeart\(\) \{(.*?)\n    \}', rules, re.S)
    lists = {m.group(1): int(m.group(2)) for m in re.finditer(r'match /(\w+)/\{\w+\} \{\s*allow get: if true;\s*allow list: if request\.query\.limit <= (\d+);', rules)}
    if not block or any(k not in vals for k in ('name', 'text', 'page', 'hearts')) or not comment or not heart or not {'hearts', 'comments'} <= lists.keys():
        err(where, '댓글 한도(COMMENT의 name, text, page, hearts와 firestore.rules의 validComment, 읽기 한도)를 찾지 못했다. 모양을 바꿨다면 tools/check.py의 check_reactions도 고친다')
        return
    for k in ('name', 'text'):
        got = re.search(rf'd\.{k}\.size\(\) <= (\d+)', comment.group(1))
        if not got or vals[k] != int(got.group(1)):
            err(where, f"COMMENT.{k}({vals[k]})가 firestore.rules의 댓글 한도({got.group(1) if got else '없음'})와 다르다. 규칙을 고쳤다면 콘솔에도 게시한다")
    name = re.search(r'd\.name\.size\(\) <= (\d+)', heart.group(1))
    if not name or vals['name'] != int(name.group(1)):
        err(where, f"COMMENT.name({vals['name']})이 firestore.rules의 좋아요 이름 한도({name.group(1) if name else '없음'})와 다르다")
    if vals['page'] + 1 > lists['comments']:
        err(where, f"COMMENT.page({vals['page']})에 하나를 더 받으면 firestore.rules의 댓글 읽기 한도({lists['comments']}개)를 넘는다")
    if vals['hearts'] > lists['hearts']:
        err(where, f"COMMENT.hearts({vals['hearts']})가 firestore.rules의 좋아요 읽기 한도({lists['hearts']}개)를 넘는다")
    handle_js = re.search(r'export const HANDLE_RE = /\^(.+?)\$/;', js)
    handle_rules = re.search(r"d\.handle\.matches\('(.+?)'\)", heart.group(1))
    if not handle_js or not handle_rules or handle_js.group(1) != handle_rules.group(1):
        err(where, '좋아요의 아이디 꼴(firestore.rules의 validHeart)이 HANDLE_RE와 다르다. 아이디를 정할 수 있는 사람이 좋아요를 누르지 못한다')


# 관리자 도구(tools/admin-password.mjs)는 Cloud Shell에 파일 하나만 올려 돌리므로 사이트 코드를 부르지 않고 같은 줄을 따로 둔다.
# 이메일 꼴이나 아이디 규칙이 사이트와 달라지면 그 도구로 넣은 비밀번호로 로그인할 수 없으므로, 두 파일의 그 줄이 글자까지 같은지 본다.
ADMIN_SAME = ('HANDLE_RE', 'normalHandle', 'ROOM_RE', 'emailOf', 'MIN_PASSWORD')


def check_admin_password():
    where = 'tools/admin-password.mjs'
    if not (ROOT / where).exists():
        return
    tool, site = read(where), read('src/cloud.js')
    for name in ADMIN_SAME:
        pat = re.compile(rf'^(?:export )?const {name} = (.+?);[ \t]*(?://.*)?$', re.M)
        a, b = pat.search(tool), pat.search(site)
        if not a or not b:
            err(where, f'{name} 줄을 찾지 못했다. 모양을 바꿨다면 tools/check.py 의 check_admin_password 도 고친다')
        elif a.group(1) != b.group(1):
            err(where, f'{name} 줄이 src/cloud.js의 같은 줄과 다르다. 사이트를 고쳤다면 이 도구의 줄도 똑같이 고친다')


# ---------- 실험실 ----------
# 실험실 항목(src/labs.js의 LABS)은 팀이 아직 정하지 않은 기능이라, 항목마다 docs/requirements.md의 "아직 정하지 않은 것"에
# 그 id가 든 줄이 있어야 한다(정하면 기본으로 켜거나 지운다). 코드가 묻는 labOn('<id>')은 LABS에 있어야 하고,
# 집 저장 형식과 공유 링크, 서버를 다루는 파일은 실험실 스위치를 쓰지 않는다(한번 나간 링크와 서버의 방은 스위치를 꺼도 되돌릴 수 없다).
LABS_FORBIDDEN = ('src/share.js', 'src/likes.js', 'src/rules.js', 'src/cloud.js', 'firestore.rules')


def check_labs():
    where = 'src/labs.js'
    block = re.search(r'export const LABS = \[(.*?)^\];', read(where), re.S | re.M)
    if not block:
        err(where, 'LABS(실험실 항목 목록)를 찾지 못했다. 모양을 바꿨다면 tools/check.py의 check_labs도 고친다')
        return
    ids = re.findall(r"\{\s*id:\s*'([^']+)'", block.group(1))
    for i in ids:
        if not KEBAB.match(i):
            err(where, f"실험실 항목 '{i}'의 id는 영어 소문자, 숫자, 하이픈만 쓴다")
    if len(ids) != len(set(ids)):
        err(where, '실험실 항목의 id가 겹친다')
    req = read('docs/requirements.md')
    todo = re.search(r'^## 아직 정하지 않은 것\n(.*?)^## ', req, re.S | re.M)
    if not todo:
        err('docs/requirements.md', '"## 아직 정하지 않은 것" 절을 찾지 못했다')
    else:
        for i in ids:
            if f'`{i}`' not in todo.group(1):
                err('docs/requirements.md', f"실험실 항목 `{i}`가 \"아직 정하지 않은 것\"에 없다. 무엇을 정할지 한 줄 적는다(정했으면 기본으로 켜거나 src/labs.js에서 지운다)")
    for path in sorted(ROOT.glob('src/**/*.js')):
        rel = path.relative_to(ROOT).as_posix()
        code = re.sub(r'^\s*//.*$', '', path.read_text(encoding='utf-8'), flags=re.M)  # 주석 속 예시는 뺀다
        for used in re.findall(r"labOn\(\s*'([^']+)'", code):
            if used not in ids:
                err(rel, f"labOn('{used}')의 항목이 src/labs.js의 LABS에 없다")
    for rel in LABS_FORBIDDEN:
        if (ROOT / rel).exists() and re.search(r'\blabOn\b|labs\.js', read(rel)):
            err(rel, '집 저장 형식, 공유 링크, 서버를 다루는 파일은 실험실 스위치(labOn)를 쓰지 않는다. 팀이 정한 뒤에 바로 넣는다')


# ---------- 방 그림(PNG) 바탕 색 ----------
# 공유하기의 PNG(src/room-image.js)는 .room의 바탕 그라디언트를 캔버스에 따로 그린다. CSS 그라디언트는 JS로 값을 읽어 올 수 없어서
# 두 곳에 같은 값을 적어 두므로, style.css의 배경이 BACKDROP과 다르면 오류로 알린다(known-issues 33).
def check_room_image():
    js = read('src/room-image.js')
    css = read('style.css').lower()
    m = re.search(r"indoor:\s*\['(#\w+)',\s*'(#\w+)'\]", js)
    if not m:
        err('src/room-image.js', 'BACKDROP(indoor 색)을 찾지 못했다. 이 모양을 바꿨다면 tools/check.py의 check_room_image도 고친다')
        return
    a, b = (x.lower() for x in m.groups())
    want = f'radial-gradient(ellipse at 50% 45%, {a}, {b} 75%)'
    if want not in css:
        err('style.css', f'방 바탕(.room)이 src/room-image.js의 BACKDROP과 다르다(찾는 값: {want}). 한쪽을 고쳤다면 다른 쪽도 같이 고친다')


# ---------- 공유 링크의 칸 이름 줄이기 ----------
# src/share.js의 KEY_SHORT는 가구에 담는 것의 칸 이름을 모든 깊이에서 짧은 이름으로 바꿔 링크에 담고, 풀 때(KEY_LONG) 되돌린다.
# 짧은 이름 하나를 두 칸에 쓰면 풀 때 한쪽 칸이 다른 칸으로 바뀐다(시험지의 answer를 a로 줄였다면 책의 author가 answer로 열린다).
def check_link_keys():
    where = 'src/share.js'
    m = re.search(r'^const KEY_SHORT = \{\n(.*?)^\};', read(where), re.S | re.M)
    if not m:
        err(where, 'KEY_SHORT 를 찾지 못했다(모양이 바뀌었으면 tools/check.py 의 check_link_keys 도 고친다)')
        return
    shorts = re.findall(r"'?[\w-]+'?: '([^']+)'", m.group(1))
    for s in sorted({s for s in shorts if shorts.count(s) > 1}):
        err(where, f"KEY_SHORT 의 짧은 이름 '{s}' 를 두 칸이 같이 쓴다. 링크를 풀면 한 칸이 다른 칸으로 바뀌니 겹치지 않는 이름을 고른다")


# ---------- 라디오 CD 색 ----------
# CD 색 번호는 likes에 담기고(src/likes.js의 LIMIT.cdColors가 받는 번호의 수), 색 이름은 src/apps/radio-app.js의 CD_COLORS,
# 색 자체는 style.css의 .cd[data-color]에 있다. 셋의 개수가 어긋나면 고른 색이 은색으로 그려지거나 저장할 때 지워진다.
def check_cd_colors():
    limit = re.search(r'cdColors:\s*(\d+)', read('src/likes.js'))
    names = re.search(r'const CD_COLORS = \[([^\]]*)\]', read('src/apps/radio-app.js'))
    if not limit or not names:
        err('src/likes.js', 'CD 색 수(LIMIT.cdColors와 src/apps/radio-app.js의 CD_COLORS)를 찾지 못했다. 모양을 바꿨다면 tools/check.py의 check_cd_colors도 고친다')
        return
    n = int(limit.group(1))
    count = len(re.findall(r"'[^']+'", names.group(1)))
    if count != n:
        err('src/apps/radio-app.js', f'CD_COLORS의 색 이름 {count}개가 LIMIT.cdColors({n})와 다르다')
    have = {int(x) for x in re.findall(r'\.cd\[data-color="(\d+)"\]', read('style.css'))}
    if have != set(range(1, n)):
        err('style.css', f'.cd[data-color] 색이 {sorted(have)}번에 있다. 0번(은색)은 .cd에 두고 1~{n - 1}번은 하나씩 있어야 한다(LIMIT.cdColors {n})')


# ---------- 소리 ----------
# src/sound.js 가 부르는 파일이 assets/sounds/ 에 있는지, 넣어 둔 mp3를 아무도 안 부르지 않는지 본다(이름을 바꾸면 소리가 조용히 안 난다).
def check_sounds():
    named = set(re.findall(r"'([a-z0-9-]+\.mp3)'", read('src/sound.js')))
    files = {p.name for p in (ROOT / 'assets/sounds').glob('*')} if (ROOT / 'assets/sounds').is_dir() else set()
    for n in sorted(named - files):
        err('src/sound.js', f"소리 파일 '{n}' 이 assets/sounds/ 에 없다")
    for n in sorted(files - named):
        warn('assets/sounds/', f"'{n}' 을 부르는 곳이 src/sound.js 에 없다(지울 파일이면 지운다)")
    for n in sorted(files):
        if not n.endswith('.mp3'):
            err('assets/sounds/', f"'{n}' 은 mp3가 아니다. 소리는 mp3로 줄여 넣는다(docs/checklists.md)")
    # data/apps.js 의 music 은 src/sound.js 의 MUSIC 이름이거나 'own'(게임 안 음악), 'room'(내 방 곡)이다
    music = set(re.findall(r"^\s*'?([a-z0-9-]+)'?: \{ file:", read('src/sound.js'), re.M)) | {'own', 'room'}
    for a in entries(read('data/apps.js')):
        if a.get('music') and a['music'] not in music:
            err(f"data/apps.js '{a['id']}'", f"music '{a['music']}' 은 src/sound.js 의 MUSIC 에 없다(게임 안에 음악이 있으면 'own')")


# ---------- known-issues ----------
# 함정 목록은 통째로 읽지 않고 제목의 영역 태그로 거른다(known-issues 93). 태그가 빠지거나 번호가 겹치면 거르는 길이 끊긴다.
KI_NEW_FROM = 93    # 이 번호부터 새 항목의 길이를 본다. 앞 항목은 그대로 둔다
KI_MAX_CHARS = 800


def check_known_issues():
    """known-issues.md 항목 제목에 맨 위 표의 영역 태그가 붙었는지, 번호가 docs/known-issues-archive.md와 겹치지 않는지,
    새 항목이 800자를 넘지 않는지 본다."""
    where = 'known-issues.md'
    text = read(where)
    tags = set(re.findall(r'^\| (\[[^\]|]+\]) \|', text, re.M))
    if not tags:
        err(where, '맨 위 태그 표(| [태그] | 다루는 것 |)를 읽지 못했다(표 모양이 바뀌었으면 tools/check.py 의 check_known_issues 도 고친다)')
        return
    seen = {}
    archive = 'docs/known-issues-archive.md'
    if (ROOT / archive).exists():
        for n in re.findall(r'^## (\d+)\. ', read(archive), re.M):
            if n in seen:
                err(archive, f'{n}번이 두 번 나온다')
            seen[n] = archive
    for item in re.split(r'(?m)^(?=## \d+\. )', text)[1:]:
        m = re.match(r'## (\d+)\. ((?:\[[^\]]+\])*)', item)
        n, head = m.group(1), re.findall(r'\[[^\]]+\]', m.group(2))
        if n in seen:
            err(where, f'{n}번이 {seen[n]}에도 있다. origin/main 을 받아 비어 있는 다음 번호를 붙인다')
        seen[n] = where
        if not head:
            err(where, f'{n}번 제목에 영역 태그가 없다. 맨 위 표에서 하나나 둘을 골라 "## {n}. [태그] 제목"으로 쓴다')
        for t in head:
            if t not in tags:
                err(where, f'{n}번의 태그 {t} 는 맨 위 표에 없다')
        size = len(item.strip())
        if int(n) >= KI_NEW_FROM and size > KI_MAX_CHARS:
            err(where, f'{n}번이 {size}자다. 증상, 원인, 규칙을 한두 문장씩 {KI_MAX_CHARS}자 이내로 줄이고 경위는 일지에 둔다')


# ---------- 줄 끝(CRLF와 LF)만 바뀐 파일 ----------
# .gitattributes 의 `eol=lf` 는 이미 CRLF 로 올라간 파일을 LF 로 고쳐 주지 않는다. 그래서 편집 도구나 `sed -i` 가 줄 끝을 바꿔 쓰면
# 몇 줄만 고쳐도 diff 가 파일 전체로 잡힌다(known-issues 28). 줄 끝만 정리하는 PR 을 따로 낼 수 있으므로 오류가 아니라 경고로 알린다.
#   작업 트리: git ls-files --eol 에서 index(i/)와 작업 트리(w/)의 줄 끝이 다른 파일. 커밋하기 전에 잡는다.
#   커밋한 변경: HEAD 와 main 이 갈라진 곳에서 지금 index 까지의 git diff --numstat 가 --ignore-cr-at-eol 을 붙이면 줄어드는 파일.
#     PR 검사는 기록을 얕게 받아 main 이 없을 수 있다. 갈라진 곳을 못 구하면 이 부분만 건너뛴다(그러면 내 컴퓨터에서만 돈다).
# git 이 없거나 .git 이 없는 폴더(압축 파일로 받은 경우)에서는 둘 다 건너뛴다.
EOL_LABEL = {'lf': 'LF', 'crlf': 'CRLF', 'mixed': 'CRLF와 LF 섞임'}


def git(*args):
    """ROOT 에서 git 을 돌려 표준 출력(바이트)을 돌려준다. git 이 없거나 명령이 실패하면 None."""
    exe = shutil.which('git')
    if not exe:
        return None
    try:
        r = subprocess.run([exe, *args], cwd=ROOT, capture_output=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return None
    return r.stdout if r.returncode == 0 else None


def eol_kind(data):
    """바이트열의 줄 끝. git ls-files --eol 의 lf, crlf, mixed, none 과 같은 나눔이다."""
    crlf = data.count(b'\r\n')
    lf = data.count(b'\n') - crlf
    return 'mixed' if crlf and lf else 'crlf' if crlf else 'lf' if lf else 'none'


def eol_worktree_changes():
    """작업 트리의 줄 끝이 index 와 다른 파일을 [(경로, 문장)]으로 돌려준다."""
    out = git('ls-files', '--eol', '-z') or b''
    found, seen = [], set()
    for rec in out.decode('utf-8', 'replace').split('\0'):
        m = re.match(r'i/(\S*)\s+w/(\S*)\s+attr/[^\t]*\t(.+)', rec, re.S)
        if not m:
            continue
        i, w, path = m.groups()
        if i in EOL_LABEL and w in EOL_LABEL and i != w and path not in seen:  # none(줄 끝 없음)과 -text(바이너리)는 견주지 않는다
            seen.add(path)
            found.append((path, f'index와 작업 트리의 줄 끝이 다르다(index {EOL_LABEL[i]}, 작업 트리 {EOL_LABEL[w]})'))
    return found


def eol_base():
    """HEAD 와 main 이 갈라진 커밋. origin/main 과 main 중 HEAD 에 더 가까운 쪽으로 잰다(main 이 뒤처져 있을 수 있다). 못 구하면 None."""
    best = None
    for ref in ('origin/main', 'main'):
        base = (git('merge-base', 'HEAD', ref) or b'').decode().strip()
        count = (git('rev-list', '--count', f'{base}..HEAD') or b'').decode().strip() if base else ''
        if count.isdigit() and (best is None or int(count) < best[0]):
            best = (int(count), base)
    return best[1] if best else None


def eol_numstat(base, *opts):
    """git diff --cached --numstat 의 {경로: (더한 줄, 지운 줄)}. 바이너리는 뺀다. 명령이 실패하면 None."""
    out = git('diff', '--cached', '--numstat', '--no-renames', '-z', *opts, base)
    if out is None:
        return None
    stat = {}
    for rec in out.decode('utf-8', 'replace').split('\0'):
        added, _, rest = rec.partition('\t')
        deleted, _, path = rest.partition('\t')
        if added.isdigit() and deleted.isdigit():
            stat[path] = (int(added), int(deleted))
    return stat


def eol_committed_changes():
    """main 과 견줘 줄 끝만 바뀐 줄이 있는 파일을 [(경로, 문장)]으로 돌려준다. 갈라진 곳을 못 구하면 빈 목록."""
    base = eol_base()
    if not base:
        return []
    plain, ignored = eol_numstat(base), eol_numstat(base, '--ignore-cr-at-eol')
    if plain is None or ignored is None:
        return []
    found = []
    for path, (added, deleted) in sorted(plain.items()):
        kept_added, kept_deleted = ignored.get(path, (0, 0))  # 줄 끝만 바뀐 파일은 --ignore-cr-at-eol 쪽 목록에서 빠진다
        n = max(added - kept_added, deleted - kept_deleted)
        if n <= 0:
            continue
        before = eol_kind(git('cat-file', 'blob', f'{base}:{path}') or b'')
        after = eol_kind(git('cat-file', 'blob', f':{path}') or b'')
        note = f'(main {EOL_LABEL[before]}, 지금 {EOL_LABEL[after]})' if before != after and before in EOL_LABEL and after in EOL_LABEL else ''
        found.append((path, f'main과 견주면 줄 끝만 바뀐 줄이 {n}개 있다{note}'))
    return found


def check_line_endings():
    if not (ROOT / '.git').exists():
        return
    found = eol_worktree_changes() + eol_committed_changes()
    for path, msg in found:
        warn(path, msg)
    if found:
        warn('줄 끝', '원래 줄 끝으로 되돌리고, 고칠 때는 파일을 바이트로 읽고 쓴다(파이썬은 read_bytes와 write_bytes, sed는 sed -b -i). known-issues 28')


# ---------- 가까이 보기 틀 ----------
# 가까이 보기의 틀 그림(assets/closeup/*.png)은 점 한 칸이 1픽셀이고, style.css의 그 가구 절이 그 점 수로 틀의 크기와 그 위에 올릴 자리를 적는다.
# 그림만 고치고 숫자를 안 고치면 화면과 글이 틀에서 어긋나므로, 그림 크기와 틀 규칙의 크기가 같은지, 올릴 자리가 그림 안에 드는지 본다(known-issues 116).
# 틀을 새로 만들면 여기에 한 줄을 더한다: (그림, 틀 규칙, 틀 위에 올리는 규칙들). 책장은 자리를 grid-template의 점 수로 적는다.
CLOSEUP_FRAMES = [
    ('tv-frame.png', '.tv-set', ['.tv-screen']),
    ('shelf-frame.png', '.shelf-closeup', []),
    ('radio-frame.png', '.radio-body', ['.radio-slot', '.radio-lcd']),
    ('closet-frame.png', '.closet-set', []),
    ('closet-ring.png', '.closet-ring', []),
]


def check_closeup_frame():
    css = read('style.css')

    def rule(sel):
        m = re.search(r'(?m)^' + re.escape(sel) + r'\s*\{(.*?)\n\}', css, re.S)
        return m.group(1) if m else ''

    def dots(body, prop):
        m = re.search(r'(?<![\w-])' + prop + r':\s*calc\((\d+) \* var\(--dot\)\)', body)
        return int(m.group(1)) if m else None

    for name, sel, inner in CLOSEUP_FRAMES:
        rel = f'assets/closeup/{name}'
        path = ROOT / rel
        if not path.is_file():
            err(rel, f'가까이 보기의 틀 그림이 없다({sel})')
            continue
        data = path.read_bytes()
        if data[:8] != b'\x89PNG\r\n\x1a\n':
            err(rel, 'PNG 파일이 아니다')
            continue
        w, h = struct.unpack('>II', data[16:24])
        body = rule(sel)
        sw, sh = dots(body, 'width'), dots(body, 'height')
        if (sw, sh) != (w, h):
            err('style.css', f'{sel} 의 크기 {sw}×{sh}점이 틀 그림 {name}의 크기 {w}×{h}점과 다르다. 그림을 고쳤으면 그 절의 숫자도 같이 고친다(known-issues 116)')
        if f'url("{rel}")' not in body:
            err('style.css', f'{sel} 의 배경이 {rel} 이 아니다')
        for child in inner:
            x, y, cw, ch = (dots(rule(child), k) for k in ('left', 'top', 'width', 'height'))
            if None in (x, y, cw, ch):
                err('style.css', f'{child} 의 left, top, width, height 는 calc(점 수 * var(--dot)) 꼴로 적는다(그림의 점 수와 맞추려고)')
            elif x + cw > w or y + ch > h:
                err('style.css', f'{child} 이 틀 그림({w}×{h}점) 밖으로 나간다(왼쪽 위 {x}, {y}점, 크기 {cw}×{ch}점)')
        m = re.search(r'grid-template:([^;]*);', body)
        if m:
            rows, cols = ([int(n) for n in re.findall(r'calc\((\d+) \* var\(--dot\)\)', part)] for part in m.group(1).split('/'))
            if sum(rows) > h or sum(cols) > w:
                err('style.css', f'{sel} 의 grid-template 이 틀 그림({w}×{h}점) 밖으로 나간다(가로 {sum(cols)}점, 세로 {sum(rows)}점)')
    # 틀 그림은 CSS 배경이라 화면을 처음 여는 순간에야 받으면 틀 없이 안쪽만 뜬다. 그 화면의 앱이 모듈을 읽을 때 new Image()로 미리 받는지 본다(known-issues 145)
    apps = ' '.join(p.read_text(encoding='utf-8') for p in sorted((ROOT / 'src/apps').glob('*.js')))
    for name, sel, _ in CLOSEUP_FRAMES:
        if f"'assets/closeup/{name}'" not in apps:
            err(f'assets/closeup/{name}', f'{sel} 의 그림을 미리 받는 곳이 없다. 그 화면의 앱(src/apps/)이 모듈을 읽을 때 new Image()로 받아 둔다(known-issues 145)')
    known = {name for name, _, _ in CLOSEUP_FRAMES}
    for path in sorted((ROOT / 'assets/closeup').glob('*.png')):
        if path.name not in known:
            err(f'assets/closeup/{path.name}', '크기를 보지 않는 틀 그림이다. tools/check.py의 CLOSEUP_FRAMES에 한 줄을 더한다')


# ---------- 파일 지도 ----------
# docs/file-map.md 가 실제 파일과 어긋나지 않게 한다. 핵심 파일이 지도에 빠졌거나, 지도에 적힌 경로가 없으면 오류.
def check_file_map():
    path = ROOT / 'docs/file-map.md'
    if not path.exists():
        err('docs/file-map.md', '파일 지도가 없다')
        return
    mentioned = set(re.findall(r'`([^`\s<>*]+)`', path.read_text(encoding='utf-8')))
    must = [*ROOT.glob('src/**/*.js'), *ROOT.glob('data/*.js'), *ROOT.glob('tools/*.py'), *ROOT.glob('tools/*.mjs'), *ROOT.glob('docs/*.md'),
            *ROOT.glob('.github/**/*.yml'), *ROOT.glob('.github/*.md')]
    must += [ROOT / n for n in ('index.html', 'style.css', 'README.md', 'AGENTS.md', 'CLAUDE.md', 'known-issues.md', 'firestore.rules')]
    for p in sorted(set(must)):
        rel = p.relative_to(ROOT).as_posix()
        if rel not in mentioned:
            err('docs/file-map.md', f'{rel} 이 지도에 없다. 무엇을 하는 파일인지 한 줄 적는다')
    for d in sorted(x for x in (ROOT / 'apps').iterdir() if x.is_dir()):
        if f'apps/{d.name}/' not in mentioned:
            warn('docs/file-map.md', f'apps/{d.name}/ 이 지도에 없다')
    for m in sorted(mentioned):
        if '/' in m and not m.startswith('http') and not (ROOT / m.rstrip('/')).exists():
            err('docs/file-map.md', f'{m} 은 레포에 없다(옮겼거나 지웠다면 지도를 고친다)')
    # 지도에 적은 함수와 상수 이름(useDoor, LINK_CODES)도 코드에 있어야 한다. 기능을 지우고 이름만 남으면 찾는 사람이 헤맨다(known-issues 100)
    files = [*ROOT.glob('src/**/*.js'), *ROOT.glob('data/*.js'), *ROOT.glob('tools/*.py'), *ROOT.glob('tools/*.mjs'),
             *ROOT.glob('apps/**/*.js'), *ROOT.glob('apps/**/*.html'), ROOT / 'index.html', ROOT / 'style.css']
    words = set(re.findall(r'[A-Za-z_$][A-Za-z0-9_$]*', '\n'.join(p.read_text(encoding='utf-8', errors='ignore') for p in files)))
    for m in sorted(mentioned):
        if '/' in m or '.' in m:
            continue
        for name in re.findall(r'[A-Za-z_$][A-Za-z0-9_$]*', m):
            if (re.search(r'[a-z][A-Z]', name) or re.fullmatch(r'[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+', name)) and name not in words:
                err('docs/file-map.md', f'{name} 은 코드에 없다(이름을 바꿨거나 지웠다면 지도를 고친다)')


# ---------- 자바스크립트 문법 (node 가 있을 때만) ----------
def check_js_syntax():
    node = shutil.which('node')
    if not node:
        warn('js', 'node 가 없어 문법 검사를 건너뛴다(PR 검사에서는 돈다)')
        return
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for p in sorted([*ROOT.glob('src/**/*.js'), *ROOT.glob('data/*.js'), *ROOT.glob('tools/*.mjs')]):
            jobs.append((p, '.mjs', p.read_text(encoding='utf-8')))
        for p in sorted(ROOT.glob('apps/**/*')):
            if p.suffix == '.js':
                jobs.append((p, '.js', p.read_text(encoding='utf-8')))
            elif p.suffix == '.html':
                for i, (attrs, body) in enumerate(re.findall(r'<script(\s[^>]*)?>(.*?)</script>', p.read_text(encoding='utf-8'), re.S)):
                    if 'src=' in (attrs or '') or not body.strip():
                        continue
                    jobs.append((p, '.mjs' if 'module' in (attrs or '') else '.js', body))
        def run(n):
            f = pathlib.Path(tmp) / f'c{n}{jobs[n][1]}'
            f.write_text(jobs[n][2], encoding='utf-8')
            return subprocess.run([node, '--check', str(f)], capture_output=True, encoding='utf-8', errors='replace')
        # 파일이 백 개 가까이라 node를 하나씩 차례로 띄우면 이 검사만 9초쯤 걸렸다. 여러 개를 함께 띄우고, 오류는 파일 차례대로 적는다
        with concurrent.futures.ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as pool:
            runs = list(pool.map(run, range(len(jobs))))
        for (p, _, _), r in zip(jobs, runs):
            if r.returncode:
                detail = (r.stderr.strip().splitlines() or [''])
                err(p.relative_to(ROOT).as_posix(), '자바스크립트 문법 오류: ' + next((l for l in detail if 'Error' in l), detail[0]))


def main():
    check_no_build_tools()
    app_ids = check_apps()
    check_pixel_icons()
    check_furniture(app_ids)
    check_furniture_say()
    check_horror_lines()
    check_furniture_fit()
    check_tutorial()
    check_neighbors()
    check_pinned_unshare()
    check_avatars()
    check_user_pictures()
    check_decor_patterns()
    check_door()
    check_pets()
    check_pet_codes()
    check_link_orders()
    check_feature_numbers()
    check_known_issues()
    check_line_endings()
    check_storage_keys()
    check_imports()
    check_stamp()
    check_ui_font()
    check_secrets()
    check_cloud()
    check_admin_password()
    check_room_image()
    check_link_keys()
    check_cd_colors()
    check_labs()
    check_sounds()
    check_closeup_frame()
    check_file_map()
    check_js_syntax()
    for w in warnings:
        print('경고 ' + w)
    for e in errors:
        print('오류 ' + e)
    print(f'점검 끝: 오류 {len(errors)}개, 경고 {len(warnings)}개')
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    main()
