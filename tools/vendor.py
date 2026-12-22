"""Fetch only the pinned, dependency-free distributions and their license notices."""
import base64,hashlib,io,json,tarfile,urllib.request as request
from pathlib import Path
out=Path('vendor')
out.mkdir(exist_ok=True)
manifest={}
for name,v,files in [('ts-fsrs','5.4.2',['dist/index.cjs']),('diff','9.0.0',['dist/diff.min.js','dist/diff.js'])]:
    base='https://registry.npmjs.org/'+name
    with request.urlopen(base+'/'+v,timeout=30) as response:
        info=json.load(response)
    dist=info['dist']
    assert not info.get('dependencies')
    assert dist['tarball']==base+'/-/'+name+'-'+v+'.tgz'
    with request.urlopen(dist['tarball'],timeout=30) as response:
        archive=response.read(8000000)
    integrity='sha512-'+base64.b64encode(hashlib.sha512(archive).digest()).decode()
    if dist['integrity']!=integrity: raise RuntimeError('Bad checksum')
    if (out/'manifest.json').exists():
        pinned=json.loads((out/'manifest.json').read_text('utf8'))[name]['integrity']
        if integrity!=pinned: raise RuntimeError('Different package from original build')
    with tarfile.open(fileobj=io.BytesIO(archive),mode='r:gz') as f:
        def get(options):
            for file in options:
                full='package/'+file
                if full not in f.getnames():continue
                item=f.getmember(full)
                assert item.isfile() and item.size < 2000000
                return f.extractfile(item).read().decode('utf8')
            raise ValueError(options)
        source=get(files)
        license=get(['LICENSE','LICENSE.md','LICENSE.txt'])
        (out/(name+'.js')).write_text(source,encoding='utf8',newline='\n')
        (out/(name+'.LICENSE')).write_text(license,encoding='utf8',newline='\n')
    manifest[name]={k:info[k] for k in ('version','license','repository')}
    manifest[name]['integrity']=integrity
    print(name,v,len(source),source[:110],license[:85])
(out/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
