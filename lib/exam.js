import crypto from 'crypto';
import { redis } from './redis.js';
import { HttpError } from './http.js';
import { QUESTIONS } from '../server/questions.js';

const EXAM_MS = 30 * 60 * 1000;
const TOTAL = QUESTIONS.length;
const key = (t) => 'attempt:' + t;

export async function getAttempt(token) {
  const raw = await redis('GET', key(token));
  return raw ? JSON.parse(raw) : null;
}
const save = (a) => redis('SET', key(a.token), JSON.stringify(a));

function finalize(a, status) {
  if (a.status !== 'in_progress') return;
  a.status = status;
  a.finishedAt = status === 'timeout' ? a.expiresAt : Date.now();
  a.score = a.answers.filter((x) => x.correct).length;
}

export async function stateOf(a) {
  const now = Date.now();
  if (!a) return { status: 'none', server_now: now };
  if (a.status === 'in_progress' && now >= a.expiresAt) { finalize(a, 'timeout'); await save(a); }
  if (a.status !== 'in_progress') {
    return { status: a.status, score: a.score, total: a.total, started_at: a.startedAt, finished_at: a.finishedAt, server_now: now };
  }
  const q = QUESTIONS[a.step - 1];
  return {
    status: 'in_progress', expires_at: a.expiresAt, server_now: now, position: a.step, total: a.total,
    question: { id: a.step, body: q.body, options: q.options },   // to‘g‘ri javob yo‘q
  };
}

export async function startExam(token, first, last) {
  let a = await getAttempt(token);
  if (!a) {
    const f = String(first ?? '').trim();
    const l = String(last ?? '').trim();
    if (f.length < 2 || f.length > 60 || l.length < 2 || l.length > 60) throw new HttpError(400, 'invalid_name');
    const nameKey = `${f} ${l}`.toLowerCase();
    const ok = await redis('HSETNX', 'names', nameKey, token);   // bitta ism = bitta urinish
    if (!ok) throw new HttpError(409, 'name_taken');
    const now = Date.now();
    a = {
      id: crypto.randomUUID(), token, first: f, last: l, nameKey,
      status: 'in_progress', startedAt: now, expiresAt: now + EXAM_MS, finishedAt: null,
      step: 1, score: 0, total: TOTAL, answers: [],
    };
    await save(a);
    await redis('SADD', 'attempts', token);
  }
  return stateOf(a);
}

export async function submitAnswer(token, step, selected) {
  const sel = Number(selected);
  if (!Number.isInteger(sel) || sel < 0 || sel > 3) throw new HttpError(400, 'invalid_answer');
  const locked = await redis('SET', 'lock:' + token, '1', 'NX', 'EX', 5);
  if (!locked) return stateOf(await getAttempt(token));          // bir vaqtda ikkinchi so‘rov
  try {
    const a = await getAttempt(token);
    if (!a) throw new HttpError(404, 'no_attempt');
    if (a.status !== 'in_progress') return stateOf(a);
    if (Date.now() >= a.expiresAt) { finalize(a, 'timeout'); await save(a); return stateOf(a); }
    if (Number(step) !== a.step) return stateOf(a);              // eski/takroriy so‘rov
    const ok = QUESTIONS[a.step - 1].correct === sel;
    a.answers.push({ q: a.step, selected: sel, correct: ok, at: Date.now() });
    if (ok) a.score += 1;
    a.step += 1;
    if (a.step > a.total) finalize(a, 'finished');
    await save(a);
    return stateOf(a);
  } finally {
    await redis('DEL', 'lock:' + token);
  }
}

export async function listAttempts() {
  const tokens = await redis('SMEMBERS', 'attempts');
  if (!tokens.length) return [];
  const raws = await redis('MGET', ...tokens.map(key));
  const now = Date.now();
  const rows = [];
  for (const raw of raws) {
    if (!raw) continue;
    const a = JSON.parse(raw);
    if (a.status === 'in_progress' && now >= a.expiresAt) { finalize(a, 'timeout'); await save(a); }
    rows.push({
      id: a.id, status: a.status, started_at: a.startedAt, expires_at: a.expiresAt,
      finished_at: a.finishedAt, score: a.score, total: a.total,
      students: { first_name: a.first, last_name: a.last },
    });
  }
  return rows.sort((x, y) => y.started_at - x.started_at);
}
