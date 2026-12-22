/* Match GitHub Pages' project subdirectory. Only release files are served. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const dir=path.join(__dirname,'../docs');
const base=new URL(require('../web/site.json').url).pathname;
const host='127.0.0.1',port=Number(process.argv[2])||47981;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json',
  '.png':'image/png','.webp':'image/webp','.txt':'text/plain; charset=utf-8','.bin':'application/octet-stream'};
const files=new Set(fs.readdirSync(dir,{recursive:true}).map(key=>key.replaceAll('\\','/')).filter(k=>types[path.extname(k)]));
const listener=http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method)||req.headers.host!==host+':'+port){res.writeHead(403);return res.end()}
  const p=req.url.split('?')[0],key=p.slice(base.length)||'index.html';
  if(!p.startsWith(base)||!files.has(key)){res.writeHead(404);return res.end()}
  const file=path.join(dir,key);
  res.writeHead(200,{'Content-Type':types[path.extname(key)],'Content-Length':fs.statSync(file).size,
    'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
  if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
});
listener.listen(port,host,()=>console.log('Local preview http://'+host+':'+port+base));
process.on('SIGINT',()=>listener.close(()=>process.exit(0)));
