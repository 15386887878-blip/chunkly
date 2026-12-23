"""Local text snapshots only. Browser storage remains the primary copy."""
from datetime import datetime
import json
import os
from pathlib import Path
import re
import tempfile
import threading

FOLDER = Path(__file__).resolve().parents[1] / '.ai' / 'progress'
LIMIT = 10_000_000
LOCK = threading.Lock()
NAME = re.compile(r'(?:auto|manual)-\d{8}-\d{12}\.json')


def files():
    if not FOLDER.is_dir():
        return []
    return sorted((p for p in FOLDER.iterdir() if NAME.fullmatch(p.name) and
                   not p.is_symlink() and p.is_file()), key=lambda p: p.name.split('-', 1)[1], reverse=True)


def metadata(p):
    stamp = datetime.strptime(p.name.split('-', 1)[1], '%Y%m%d-%H%M%S%f.json')
    return dict(id=p.name, time=stamp.strftime('%Y-%m-%d %H:%M:%S'),
                manual=p.name.startswith('manual'), size=p.stat().st_size)


def trim():
    # Keep the latest 3 saves, one per day for 7 dates, and 5 manual snapshots.
    days = set()
    manual = recent = 0
    for p in files():
        if p.name.startswith('manual'):
            manual += 1
            keep = manual <= 5
        else:
            recent += 1
            day = p.name.split('-')[1]
            keep = recent <= 3 or (day not in days and len(days) < 7)
            days.add(day)
        if not keep:
            try:
                p.unlink()
            except OSError:
                pass


def save(data):
    value = data.get('progress')
    if not (isinstance(value, dict) and value.get('version') == 1
            and all(isinstance(value.get(k), dict) for k in ('learn', 'days', 'talk', 'entries'))
            and all(isinstance(value.get(k), list) for k in ('favorites', 'own'))):
        raise ValueError('当前进度格式有误，未写入备份。')
    content = json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()
    if len(content) > LIMIT:
        raise ValueError('进度文件过大，请使用手动导出。')
    manual = data.get('manual') is True
    if not manual:
        latest = next((p for p in files() if p.name.startswith('auto')), None)
        if latest and latest.read_bytes() == content:
            return metadata(latest)
    FOLDER.mkdir(parents=True, exist_ok=True)
    name = ('manual-' if manual else 'auto-') + datetime.now().strftime('%Y%m%d-%H%M%S%f.json')
    dest = FOLDER / name
    with tempfile.NamedTemporaryFile(dir=FOLDER, suffix='.tmp', delete=False) as tmp:
        temp = Path(tmp.name)
        try:
            tmp.write(content)
            tmp.flush()
            os.fsync(tmp.fileno())
        except BaseException:
            tmp.close()
            temp.unlink(missing_ok=True)
            raise
    try:
        os.replace(temp, dest)
    finally:
        temp.unlink(missing_ok=True)
    trim()
    return metadata(dest)


def handle(action, data):
    if not isinstance(data, dict):
        raise ValueError('无法读取备份请求。')
    with LOCK:
        if action == 'save':
            return save(data)
        if action == 'list':
            return {'items': [metadata(p) for p in files()]}
        if action == 'load':
            chosen = next((p for p in files() if p.name == data.get('id')), None)
            if chosen and 0 < chosen.stat().st_size <= LIMIT:
                return {'progress': json.loads(chosen.read_text(encoding='utf-8'))}
        raise ValueError('这个备份已不可用，请刷新列表。')
