import { handler, studentToken } from '../lib/http.js';
import { getAttempt, stateOf } from '../lib/exam.js';

export default handler('GET', async (req, res) => {
  res.json(await stateOf(await getAttempt(studentToken(req))));
});
