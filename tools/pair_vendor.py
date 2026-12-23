"""Rebuild the lazy, offline pairing bundle on Windows x64. No install scripts."""
import base64
import hashlib
from io import BytesIO
from pathlib import Path
import subprocess
import tarfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / '.work/link'
PACKAGES = {
    '@trystero-p2p/core': ('0.27.0', '8e85VEYLMOUSwBZDr9D+StbMrRYQRWn1egWvgdqHG1OwO//eZEwG9CvslY60D+Yqnq8XhkDobuIdXdBjNu/gnA=='),
    '@trystero-p2p/nostr': ('0.27.0', 'ZkuF64wCwtibGVnKzhrJXsq7DbrT/yNbaeUT9/hUcVZ1SiDAbjSQ5KzJh1lNgnUTKvSG00dqO4hNPbf4KuLuAw=='),
    '@noble/secp256k1': ('3.2.0', 'Z3ZAWOTxJ0EuTuZTi7Y69iK7GgrLHh8sgm45lVDhg/b3Nk1TpAiKhick2KkZisHuupeepSkyIydN/J459SdX1w=='),
    'qrcode-generator': ('2.0.4', 'mZSiP6RnbHl4xL2Ap5HfkjLnmxfKcPWpWe/c+5XxCuetEenqmNFf1FH/ftXPCtFG5/TDobjsjz6sSNL0Sr8Z9g=='),
    '@esbuild/win32-x64': ('0.28.2', '5ebpxr3nWMzrL/rnUI755Jkuee0bHL/Gq0WTF9lvcpv73wAp5eu8MfBUgWK9bhWvZjj7yX8etf/8tI8Ney695g==')
}

def download():
    for name, (ver, sha) in PACKAGES.items():
        dest = WORK / 'node_modules' / name
        url = f'https://registry.npmjs.org/{name}/-/{dest.name}-{ver}.tgz'
        raw = urllib.request.urlopen(url, timeout=60).read()
        if hashlib.sha512(raw).digest() != base64.b64decode(sha):
            raise ValueError(name)
        with tarfile.open(fileobj=BytesIO(raw), mode='r:gz') as package:
            for item in package:
                if item.isfile() and item.name.startswith('package/'):
                    path = dest / item.name.removeprefix('package/')
                    if not path.resolve().is_relative_to(dest.resolve()):
                        raise ValueError(item.name)
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_bytes(package.extractfile(item).read())

def bundle():
    entry = WORK / 'pair.js'
    entry.write_text("export {joinRoom} from '@trystero-p2p/nostr';\n"
                     "export {default as qr} from 'qrcode-generator';\n", encoding='utf-8')
    exe = WORK / 'node_modules/@esbuild/win32-x64/esbuild.exe'
    result = subprocess.check_output([str(exe), 'pair.js', '--bundle', '--minify',
                                     '--platform=browser', '--format=cjs', '--legal-comments=none'], cwd=WORK)
    target = ROOT / 'vendor'
    (target / 'pair.js').write_bytes(result)
    notices = []
    for name, (version, _) in PACKAGES.items():
        if name.startswith('@esbuild/'):
            continue
        if name == 'qrcode-generator':
            text = 'Copyright (c) 2009 Kazuhiko Arase\n' + notices[0].split('Dan Motzenbecker', 1)[1]
        else:
            text = (WORK / 'node_modules' / name / 'LICENSE').read_text(encoding='utf-8')
        notices.append(f'{name} {version} (MIT)\n{text.strip()}')
    (target / 'pair.LICENSE').write_text('\n\n'.join(notices) + '\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    download()
    bundle()
