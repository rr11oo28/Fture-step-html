import { handler, studentToken } from '../lib/http.js';
import { startExam } from '../lib/exam.js';

export default handler('POST', async (req, res) => {
  const b = req.body || {};
  res.json(await startExam(studentToken(req), b.first, b.last));
});
