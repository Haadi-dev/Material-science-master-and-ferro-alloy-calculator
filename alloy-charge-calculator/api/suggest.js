// POST /api/suggest -> suggested master alloys for a target composition
const engine = require('../engine.js');
const readBody = require('../lib/read-body.js');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Use POST.' }); }
  try {
    res.status(200).json(engine.handleSuggest(await readBody(req)));
  } catch (e) {
    res.status(500).json({ error: 'Engine error: ' + (e.message || e) });
  }
};
