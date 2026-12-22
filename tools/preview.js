'use strict';
// Development preview. Only the packaged lesson and a narrow viewport are served.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const port = Number(process.argv[2])||4178;
const server=http.createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:'+port||req.method!=='GET'){res.writeHead(403);return res.end()}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/narrow'){
    res.end('<!doctype html><meta charset="utf-8"><style>body{background:#28344b;display:flex;gap:18px}iframe{border:0;flex-shrink:0}</style><iframe src="/" width="390" height="844"></iframe><iframe src="/" width="768" height="950"></iframe>');
  }else if(req.url==='/'){
    fs.createReadStream(path.join(__dirname,'../index.html')).pipe(res);
  }else{res.writeHead(404);res.end()}
});
server.listen(port,'127.0.0.1',()=>console.log('Preview http://127.0.0.1:'+port+'/'));
