// Serves src/ for looking at the new interface in a browser with the mock
// bridge: node tests/ui-preview/serve.js [port] then open /ui/
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..','..'),src=path.join(root,'src'),port=Number(process.argv[2])||5178;
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.wav':'audio/wav','.svg':'image/svg+xml','.json':'application/json'};
http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname);
 let file=name==='/mock-bridge.js'?path.join(__dirname,'mock-bridge.js'):path.join(src,name.endsWith('/')?name+'index.html':name);
 if(!file.startsWith(src)&&file!==path.join(__dirname,'mock-bridge.js')){res.writeHead(403).end();return;}
 fs.readFile(file,(error,body)=>{
  if(error){res.writeHead(404).end('not found');return;}
  if(file===path.join(src,'ui','index.html'))body=Buffer.from(String(body).replace('<script src="../lucide.js">','<script src="/mock-bridge.js"></script>\n<script src="../lucide.js">'));
  res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
 });
}).listen(port,()=>console.log('New interface preview: http://localhost:'+port+'/ui/'));
