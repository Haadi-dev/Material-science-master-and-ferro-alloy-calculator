// Local test server (not used on Vercel): serves the page and the /api functions
// the same way Vercel does.   Run:  node dev-server.js   then open http://127.0.0.1:3000
const http = require('http'), fs = require('fs'), path = require('path');
const routes = { '/api/data': require('./api/data.js'), '/api/suggest': require('./api/suggest.js'), '/api/calculate': require('./api/calculate.js') };
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const PORT = process.env.PORT || 3000;

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (routes[url]) {   // minimal versions of Vercel's res.status() / res.json()
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); };
    return routes[url](req, res);
  }
  const file = url === '/' ? 'index.html' : url.slice(1);
  if (!['index.html', 'engine.js'].includes(file)) { res.statusCode = 404; return res.end('Not found'); }
  res.setHeader('Content-Type', types[path.extname(file)]);
  fs.createReadStream(path.join(__dirname, file)).pipe(res);
}).listen(PORT, () => console.log(`Alloy Charge Calculator: http://127.0.0.1:${PORT}  (Ctrl+C to stop)`));
