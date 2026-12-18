import express from 'express';
import request from 'supertest';

process.env.AI_CORE_URL = 'http://core.test';
process.env.INTERNAL_API_TOKEN = 'internal-token-for-tests-0123456789';
const router = require('../../routes/ai');
const app = express();
app.use(express.json());
app.use('/api/ai', router);

test('передаёт сообщение и допустимую историю в ИИ-ядро и возвращает ответ', async () => {
  const fetchMock = jest.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ reply: 'Ответ модели' }), {
    status: 200, headers: { 'content-type': 'application/json' },
  }));
  (global as any).fetch = fetchMock;
  const res = await request(app).post('/api/ai/chat').send({ message: ' Вопрос ', history: [{ role: 'user', content: 'Привет' }] });
  expect(res.body.reply).toBe('Ответ модели');
  expect(fetchMock.mock.calls[0][0]).toBe('http://core.test/api/v1/chat');
  const init = fetchMock.mock.calls[0][1] as RequestInit;
  expect(JSON.parse(String(init.body))).toEqual({ message: 'Вопрос', history: [{ role: 'user', content: 'Привет' }] });
  expect((init.headers as Record<string, string>)['X-Internal-Token']).toBe(process.env.INTERNAL_API_TOKEN);
});

test('отклоняет пустые сообщения и попытку передать системную инструкцию в истории', async () => {
  const fetchMock = jest.fn();
  (global as any).fetch = fetchMock;
  expect((await request(app).post('/api/ai/chat').send({ message: ' ' })).status).toBe(400);
  expect((await request(app).post('/api/ai/chat').send({ message: 'Вопрос', history: [{ role: 'system', content: '...' }] })).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});
