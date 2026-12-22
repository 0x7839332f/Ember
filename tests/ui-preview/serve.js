// Serves src/ for looking at the new interface in a browser with the mock
// bridge: node tests/ui-preview/serve.js [port] then open /ui/
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..','..'),src=path.join(root,'src'),port=Number(process.argv[2])||5178;
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.wav':'audio/wav','.svg':'image/svg+xml','.json':'application/json','.mp4':'video/mp4','.flac':'audio/flac'};
http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname);
 // /media/ serves sample clips from a folder: the third argument or EMBER_PREVIEW_MEDIA.
 const mediaDir=process.argv[3]||process.env.EMBER_PREVIEW_MEDIA,media=mediaDir&&name.startsWith('/media/')?path.join(mediaDir,path.basename(name)):null;
 let file=media||(name==='/mock-bridge.js'?path.join(__dirname,'mock-bridge.js'):path.join(src,name.endsWith('/')?name+'index.html':name));
 if(!media&&!file.startsWith(src)&&file!==path.join(__dirname,'mock-bridge.js')){res.writeHead(403).end();return;}
 if(media){fs.stat(file,(error,stat)=>{if(error){res.writeHead(404).end();return;}const range=/bytes=(\d*)-(\d*)/.exec(req.headers.range||'');const type=TYPES[path.extname(file)]||'application/octet-stream';
  if(!range){res.writeHead(200,{'Content-Type':type,'Content-Length':stat.size,'Accept-Ranges':'bytes'});fs.createReadStream(file).pipe(res);return;}
  const start=Number(range[1]||0),end=range[2]?Number(range[2]):stat.size-1;res.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${start}-${end}/${stat.size}`,'Content-Length':end-start+1,'Accept-Ranges':'bytes'});fs.createReadStream(file,{start,end}).pipe(res);});return;}
 fs.readFile(file,(error,body)=>{
  if(error){res.writeHead(404).end('not found');return;}
  if(file===path.join(src,'ui','index.html'))body=Buffer.from(String(body).replace('<script src="../lucide.js">','<script src="/mock-bridge.js"></script>\n<script src="../lucide.js">'));
  res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
 });
}).listen(port,()=>console.log('New interface preview: http://localhost:'+port+'/ui/'));
