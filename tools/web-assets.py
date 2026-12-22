"""Export the existing logo for app launchers, encode the two illustrations and generate a local QR."""
from pathlib import Path
import json, sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'.work/publish'))
import resvg_py, segno
from PIL import Image

out = root/'docs'
out.mkdir(exist_ok=True)
site = json.loads((root/'web/site.json').read_text('utf-8'))
logo = (root/'assets/logo.svg').read_text('utf-8').split('>',1)[1].rsplit('</svg>',1)[0]
for size,filename,padding in [(180,'apple-touch-icon',7),(192,'icon-192',6),(512,'icon-512',6),(512,'maskable',12)]:
    n=44+padding*2
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {n} {n}"><rect width="{n}" height="{n}" fill="#f4f7ff"/><g transform="translate({padding} {padding})">{logo}</g></svg>'
    (out/(filename+'.png')).write_bytes(resvg_py.svg_to_bytes(svg_string=svg,skip_system_fonts=True))
for asset in ('cafe','scenes'):
    with Image.open(root/f'assets/{asset}.png') as picture:
        picture.save(out/f'{asset}.webp',format='WEBP',quality=87,method=6)
qr=segno.make_qr(site['url'],error='m',boost_error=False)
qr.save(str(out/'share.png'),scale=10,border=4,dark='#142345',light='white')
print('Exported app icons, WebP illustrations and QR for',site['url'])
