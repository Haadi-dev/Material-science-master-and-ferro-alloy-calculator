// Returns the JSON body of a request as an object ({} if missing or invalid).
// Vercel usually parses JSON already; this also covers raw string/stream bodies.
module.exports = async function readBody(req) {
  let b = req.body;
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  if (b == null) {
    b = await new Promise(resolve => {
      let s = '';
      req.on('data', c => { s += c; if (s.length > 1e6) req.destroy(); });
      req.on('end', () => resolve(s));
      req.on('error', () => resolve(''));
    });
  }
  try { const o = JSON.parse(Buffer.isBuffer(b) ? b.toString('utf8') : String(b)); return o && typeof o === 'object' ? o : {}; }
  catch { return {}; }
};
