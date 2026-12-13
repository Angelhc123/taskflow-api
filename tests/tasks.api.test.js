'use strict';

const request = require('supertest');
const { createApp } = require('../src/app');
const store = require('../src/store');

const app = createApp();

beforeEach(() => store.seed());

describe('GET /api/tasks', () => {
  test('returns the seeded tasks with pagination metadata', async () => {
    const res = await request(app).get('/api/tasks');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 1, limit: 10, total: 3 });
    expect(res.body.data).toHaveLength(3);
  });

  test('filters by status and priority', async () => {
    const res = await request(app).get('/api/tasks?status=todo&priority=high');
    expect(res.status).toBe(200);
    expect(res.body.data.every((t) => t.status === 'todo' && t.priority === 'high')).toBe(true);
  });

  test('paginates results', async () => {
    const res = await request(app).get('/api/tasks?page=2&limit=2');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body).toMatchObject({ page: 2, limit: 2, total: 3 });
  });

  test.each([
    ['status=blocked'],
    ['priority=urgent'],
    ['page=0'],
    ['limit=100'],
    ['page=abc'],
  ])('rejects invalid query %s with 400', async (qs) => {
    const res = await request(app).get(`/api/tasks?${qs}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });
});

describe('POST /api/tasks', () => {
  test('creates a task with defaults and a Location header', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Learn Newman' });
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/tasks/${res.body.id}`);
    expect(res.body).toMatchObject({ title: 'Learn Newman', status: 'todo', priority: 'medium', dueDate: null });
  });

  test('trims the title', async () => {
    const res = await request(app).post('/api/tasks').send({ title: '   Spaced title   ' });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Spaced title');
  });

  test.each([
    [{}, 'title is required'],
    [{ title: 'ab' }, 'title is required'],
    [{ title: 'x'.repeat(121) }, 'title is required'],
    [{ title: 'Valid', status: 'blocked' }, 'status must be one of'],
    [{ title: 'Valid', priority: 'urgent' }, 'priority must be one of'],
    [{ title: 'Valid', dueDate: '2026-02-30' }, 'dueDate must be a valid date'],
    [{ title: 'Valid', description: 'x'.repeat(501) }, 'description must be a string'],
    [{ title: 'Valid', isAdmin: true }, 'Unknown field(s): isAdmin'],
  ])('rejects invalid payload %j', async (payload, message) => {
    const res = await request(app).post('/api/tasks').send(payload);
    expect(res.status).toBe(400);
    expect(res.body.details.join(' ')).toContain(message);
  });

  test('rejects a JSON array body', async () => {
    const res = await request(app).post('/api/tasks').send([{ title: 'Nope' }]);
    expect(res.status).toBe(400);
    expect(res.body.details).toContain('Body must be a JSON object');
  });

  test('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Content-Type', 'application/json')
      .send('{"title": "broken"');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Malformed JSON body');
  });

  test('returns 413 for payloads over 10kb', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Big', description: 'x'.repeat(20000) });
    expect(res.status).toBe(413);
  });
});

describe('GET/PATCH/DELETE /api/tasks/:id', () => {
  let id;

  beforeEach(async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Task under test', dueDate: '2026-12-31' });
    id = res.body.id;
  });

  test('gets a task by id', async () => {
    const res = await request(app).get(`/api/tasks/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, title: 'Task under test', dueDate: '2026-12-31' });
  });

  test('returns 404 for unknown or malformed ids', async () => {
    expect((await request(app).get('/api/tasks/00000000-0000-4000-8000-000000000000')).status).toBe(404);
    expect((await request(app).get('/api/tasks/not-a-uuid')).status).toBe(404);
  });

  test('partially updates a task', async () => {
    const res = await request(app).patch(`/api/tasks/${id}`).send({ status: 'done', dueDate: null });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, status: 'done', dueDate: null, title: 'Task under test' });
  });

  test('rejects an empty PATCH', async () => {
    const res = await request(app).patch(`/api/tasks/${id}`).send({});
    expect(res.status).toBe(400);
    expect(res.body.details).toContain('Provide at least one field to update');
  });

  test('cannot overwrite id or createdAt through PATCH', async () => {
    const res = await request(app).patch(`/api/tasks/${id}`).send({ id: 'hacked', createdAt: 'x' });
    expect(res.status).toBe(400);
  });

  test('returns 404 when patching a missing task', async () => {
    const res = await request(app).patch('/api/tasks/00000000-0000-4000-8000-000000000000').send({ status: 'done' });
    expect(res.status).toBe(404);
  });

  test('deletes a task and then 404s', async () => {
    expect((await request(app).delete(`/api/tasks/${id}`)).status).toBe(204);
    expect((await request(app).get(`/api/tasks/${id}`)).status).toBe(404);
    expect((await request(app).delete(`/api/tasks/${id}`)).status).toBe(404);
  });
});
