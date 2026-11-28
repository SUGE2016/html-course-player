const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = __dirname;
const routes = new Map([
  ['/', 'index.html'], ['/index.html', 'index.html'], ['/app.js','app.js'],
  ['/player.html','index.html'], ['/player-host.html','player-host.html'],
  ['/player-host.js','player-host.js'], ['/player-host.css','player-host.css'],
  ['/player-settings.js','player-settings.js'], ['/shared-player.js','shared-player.js'],
  ['/zip-guard.js','zip-guard.js'], ['/player-keys.js','player-keys.js'],
  ['/styles.css','styles.css'], ['/worker.js','worker.js'], ['/sample.js','sample.js'],
  ['/animation-plan.js','animation-plan.js'], ['/animation-player.js','animation-player.js'],
  ['/fly-motion.js','fly-motion.js'],
  ['/media-player.js','media-player.js'], ['/sample-video.js','sample-video.js'],
  ['/vendor/pptxjs.umd.js','node_modules/@meshesha/pptxjs/dist/pptxjs.umd.js'],
  ['/vendor/fflate.js','node_modules/fflate/esm/browser.js'],
  ['/vendor/PPTXjs-LICENSE','node_modules/@meshesha/pptxjs/LICENSE'],
  ['/vendor/fflate-LICENSE','node_modules/fflate/LICENSE']
]);
// Explicit public assets only: no course directory or service data is exposed.
for (const asset of ['player.js','theme.css','controls.css','adapters/pptx.mjs','plugins/zoom-controls.js','plugins/classroom.js','vendor/reveal/reset.css','vendor/reveal/reveal.css','vendor/reveal/monokai.css','vendor/reveal/reveal.js','vendor/reveal/highlight.js']) {
  routes.set('/player/'+asset,'../../player/'+asset);
}
const CSP = "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src blob: data:; font-src data:; connect-src 'none'; frame-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
function createServer() {
  return http.createServer((req,res)=>{
    const port = req.socket.localPort;
    if (![ '127.0.0.1:'+port, 'localhost:'+port ].includes(req.headers.host)) {
      res.writeHead(403); return res.end('Loopback host required');
    }
    const pathname = req.url.split('?')[0];
    res.setHeader('Content-Security-Policy', pathname === '/player-host.html' ? CSP.replace("frame-src 'self' blob:","frame-src 'self' blob: http://127.0.0.1:* http://localhost:*") : CSP);
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    res.setHeader('Cache-Control','no-store');
    if (!['GET','HEAD'].includes(req.method)) {
      res.writeHead(405); return res.end('Read only');
    }
    const relative = routes.get(pathname);
    if (!relative) { res.writeHead(404); return res.end('Not found'); }
    const file = path.join(ROOT,relative);
    if (!fs.existsSync(file)) { res.writeHead(503); return res.end('Run npm ci in examples/pptx-lab first'); }
    const ext = path.extname(file);
    res.setHeader('Content-Type', {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'}[ext] || 'text/plain; charset=utf-8');
    res.setHeader('Content-Length',fs.statSync(file).size);
    if (req.method==='HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}
if(require.main===module) {
 const port=Number(process.env.PPTX_LAB_PORT || 4198);
 const server=createServer();
 server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'PPTX lab port is occupied; existing services left untouched.':e.message);process.exitCode=1;});
 server.listen(port,'127.0.0.1',()=>console.log('Local PPTX lab: http://127.0.0.1:'+port+'/'));
}
module.exports={createServer,CSP};
