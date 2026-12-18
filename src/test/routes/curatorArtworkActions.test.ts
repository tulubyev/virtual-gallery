import express from 'express';
import request from 'supertest';

jest.mock('../../config/database', () => ({ query: jest.fn() }));
jest.mock('../../config/s3', () => ({ s3Client: { send: jest.fn() }, S3_BUCKET: 'test' }));
const pool = require('../../config/database');
const app = express();
app.use(express.json());
app.use('/api/artworks', require('../../routes/artworks'));
const server = app.listen(0, '127.0.0.1');
beforeAll(done => { if (server.listening) done(); else server.once('listening', done); });
afterAll(done => { if (server.listening) server.close(done); else done(); });

beforeEach(() => {
  pool.query.mockReset();
  pool.query.mockResolvedValue({ rows: [{ id: 1 }] });
});

test('curator edit persists period, medium and dimensions', async () => {
  const res = await request(server).patch('/api/artworks/1').send({
    period: 'XX век', medium: 'Холст, масло', dimensions: '120 × 90',
  });
  expect(res.status).toBe(200);
  expect(pool.query).toHaveBeenCalledWith(
    expect.stringMatching(/epoch = \$1.*medium = \$2.*dimensions = \$3/s),
    ['XX век', 'Холст, масло', '120 × 90', '1'],
  );
});

test.each(['draft', 'archived'])('curator can set existing status %s', async status => {
  const res = await request(server).patch('/api/artworks/1/status').send({ status });
  expect(res.status).toBe(200);
  expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE artworks'), [status, '1']);
});
