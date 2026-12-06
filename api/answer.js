import { handler, studentToken } from '../lib/http.js';
import { submitAnswer } from '../lib/exam.js';

export default handler('POST', async (req, res) => {
  const b = req.body || {};
  res.json(await submitAnswer(studentToken(req), b.step, b.selected));
});
