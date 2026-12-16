// GET /api/data -> base metals, standard alloys, master alloys, notes
const engine = require('../engine.js');

module.exports = (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Use GET.' }); }
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate');
  res.status(200).json(engine.handleData());
};
