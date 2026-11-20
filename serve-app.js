// Prévisualisation locale du widget (mode démo : core.js détecte l'absence de Creator et utilise mock.js).
// Déclarer dans .claude/launch.json : { "name":"<widget>", "runtimeExecutable":"node", "runtimeArgs":["widgets/<widget>/serve-app.js","4600"], "port":4600 }
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, 'app');
const port = process.env.PORT || process.argv[2] || 4600;
http.createServer((req, res) => {
  let p = req.url.split('?')[0];
  if (p === '/') p = '/widget.html';
  const file = path.join(root, p);
  if (!file.startsWith(root)) { res.writeHead(403); res.end('forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    const ext = path.extname(file);
    const ct = ext === '.html' ? 'text/html' : ext === '.js' ? 'text/javascript'
             : ext === '.css' ? 'text/css' : ext === '.json' ? 'application/json'
             : ext === '.svg' ? 'image/svg+xml' : ext === '.png' ? 'image/png'
             : ext === '.jpg' ? 'image/jpeg' : 'text/plain';
    res.writeHead(200, { 'Content-Type': ct + (ct.startsWith('image/') && ct !== 'image/svg+xml' ? '' : '; charset=utf-8') });
    res.end(data);
  });
}).listen(port, () => console.log('widget on http://localhost:' + port));
