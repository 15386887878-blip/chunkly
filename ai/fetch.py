"""Install the pinned, local-only speech and writing resources in .ai/."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import hashlib, os, shutil, sys, time

ROOT = Path(__file__).resolve().parent.parent
HOME = ROOT / '.ai'
HUB = 'https://huggingface.co/'
GOP = 'hoangkhaiminh/opengop-hubert-base-int8/resolve/bccb6354f67f662d39e5d34941b5ddc3e495d5e7/'
QWEN = 'unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/'
GGUF = 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf'
GIT = '1b05cf9f6a2a9d766ea5f2fe837331deff79d67d'
RUNTIME = 'https://github.com/ggml-org/llama.cpp/releases/download/b13598/llama-b13598-bin-win-vulkan-x64.zip'
SRC = 'https://codeload.github.com/minhiungan2608/opengop/zip/'+GIT
files = [
    ('models/'+GGUF, HUB+QWEN+GGUF, '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597'),
    ('downloads/runtime.zip', RUNTIME, 'affdf5a87f6bf6cc6ace883b0c848b80b85fc5303aa399fe3834906fee840fa6'),
    ('downloads/opengop.zip', SRC, '78944400497bce90d34343d22f8adc1f587a860edcbd06bc54a6028599e4e83a'),
]
for filename, checksum in [
    ('encoder_ctc_superb_int8.onnx','52073a1966eb1c41563b171e4bdc0589306e0081990558865723dae8d883096b'),
    ('mini_gopt_scorer.onnx','e9a935230b548bb70dc4dc5cb77e35d4980949dff6484209e04bf5e9e33dd3eb'),
    ('tier1_utterance_head.json','fbdac85191d925ffddddfff30b03ba8707d061c61e9a91f555a3e58318c686d7'),
    ('model_config.json','f3cc6f6e96382787f499ab2bc5452d13d6980074aa735f50723a99d171d914b8'),
    ('LICENSE','3e4160e15001d35187ade4c3eb7f78277fc3939fa22305103f6ba2c30ac44a33'),
    ('NOTICE','8a8134f2572e6a5c2f1cae9d99b49529ec5ec37aed3fb3e03fc7f89cdd9f4b6c'),
    ('README.md','495d723a8486d1f02930a321c14d118c5b1368c64e00eb8d4248cc9e5d06f5d1')
]:
    files.append(('models/english/'+filename, HUB+GOP+filename,checksum))

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def fetch(item):
    relative, url, expected = item
    dest = HOME / relative
    dest.parent.mkdir(parents=True,exist_ok=True)
    if dest.exists() and (not expected or digest(dest)==expected):
        return
    part = dest.with_suffix(dest.suffix+'.partial')
    for retry in range(24):
        try:
            headers = {'User-Agent':'Chunkly-local-setup/1.0'}
            offset = part.stat().st_size if part.exists() else 0
            if offset:
                headers['Range']='bytes=%d-' % offset
            req = Request(url, headers=headers)
            with urlopen(req,timeout=65) as response:
                if response.status != 206:
                    offset = 0
                elif not response.getheader('Content-Range','').startswith('bytes %d-' % offset):
                    raise ValueError('Unexpected range')
                length = int(response.getheader('Content-Length') or 0)
                print('Downloading', relative, offset, length, flush=True)
                with part.open('ab' if offset else 'wb') as f:
                    while block := response.read(1024*1024):
                        f.write(block)
            if length and part.stat().st_size!=length+offset:
                raise ValueError('Incomplete file')
            sha = digest(part)
            if expected and sha!=expected:
                raise ValueError('Checksum mismatch')
            os.replace(part,dest)
            print('Verified', relative, dest.stat().st_size, sha,flush=True)
            return
        except Exception as error:
            if isinstance(error,HTTPError) and error.code==416 or str(error)=='Checksum mismatch':
                part.unlink(missing_ok=True)
            print('Retry', relative, type(error).__name__,str(error)[:105],flush=True)
            if retry==23:raise
            time.sleep(min(8,2+retry))

def get_model():
    relative,url,expected=files[0]
    dest=HOME/relative
    if dest.exists() and digest(dest)==expected:
        return
    dest.parent.mkdir(exist_ok=True,parents=True)
    part=dest.with_suffix(dest.suffix+'.partial')
    cache=HOME/'downloads'
    cache.mkdir(exist_ok=True,parents=True)
    total=2497281120
    size=16*1024*1024
    def obtain(start):
        end=min(start+size,total)-1
        path=cache/f'qwen-{start}'
        if path.exists() and path.stat().st_size==end-start+1:
            return path
        for i in range(9):
            try:
                req=Request(url,headers={'Range':f'bytes={start}-{end}','User-Agent':'Chunkly-local-setup/1.0'})
                with urlopen(req,timeout=45) as r:
                    if r.status!=206 or r.getheader('Content-Range')!=f'bytes {start}-{end}/{total}':
                        raise ValueError('Unexpected range')
                    data=r.read(size)
                    if len(data)!=end-start+1:raise ValueError('Incomplete range')
                path.write_bytes(data)
                return path
            except Exception:
                if i==8:raise
                time.sleep(i+1)
    offset=part.stat().st_size if part.exists() else 0
    if offset<total:
        start=offset//size*size
        with ThreadPoolExecutor(6) as pool,part.open('r+b' if part.exists() else 'wb') as output:
            output.seek(start)
            for n,path in enumerate(pool.map(obtain,range(start,total,size))):
                with path.open('rb') as chunk:shutil.copyfileobj(chunk,output)
                path.unlink()
                if n%10==0:print('Qwen',round(output.tell()/total*100),'%',flush=True)
    if digest(part)!=expected:
        part.unlink(missing_ok=True)
        raise ValueError('Qwen checksum mismatch. Please repeat the download.')
    os.replace(part,dest)
    print('Verified',relative,expected,flush=True)

def unpack():
    for rel,_,expected in files[1:3]:
        archive=HOME/rel
        if digest(archive)!=expected:
            raise ValueError('Unexpected archive hash for '+rel)
        with ZipFile(archive) as z:
            for member in z.infolist():
                if member.is_dir():continue
                path=PurePosixPath(member.filename)
                if path.is_absolute() or '..' in path.parts or any(c in member.filename for c in '\\:'):
                    raise ValueError('Bad path')
                if rel.endswith('runtime.zip'):
                    if not (path.name=='llama-server.exe' or path.name.startswith('LICENSE') or
                            (path.suffix=='.dll' and ('-impl' not in path.name or path.name=='llama-server-impl.dll'))):
                        continue
                    target=HOME/'runtime'/path.name
                else:
                    path=PurePosixPath(*path.parts[1:])
                    if path.parts[:2]==('src','opengop'):
                        target=HOME/'lib'/Path(*path.parts[1:])
                    elif str(path) in ('LICENSE','NOTICE','README.md'):
                        target=HOME/'licenses'/'opengop'/path.name
                    else:continue
                if not target.resolve().is_relative_to(HOME.resolve()):
                    raise ValueError('Unexpected destination')
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(z.read(member))

def main():
    if '--unpack' not in sys.argv:
        with ThreadPoolExecutor(5) as pool:
            list(pool.map(fetch,files[1:]))
        get_model()
    if '--weights' not in sys.argv:unpack()

if __name__=='__main__':main()
