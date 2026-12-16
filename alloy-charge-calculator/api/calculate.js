// POST /api/calculate -> weights of base metal + master alloys, composition check, report
const engine = require('../engine.js');
const readBody = require('../lib/read-body.js');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false, errors: ['Use POST.'] }); }
  try {
    res.status(200).json(engine.handleCalculate(await readBody(req)));
  } catch (e) {
    res.status(500).json({ ok: false, errors: ['The calculation engine reported an error: ' + (e.message || e)] });
  }
};
