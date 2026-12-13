'use strict';

const store = require('../src/store');
const { validateTask, validateListQuery, isUuid } = require('../src/validation');

describe('store', () => {
  beforeEach(() => store.seed());

  test('keeps memory bounded by evicting the oldest task', () => {
    for (let i = 0; i < store.MAX_TASKS + 25; i += 1) store.create({ title: `Task ${i}` });
    expect(store.size()).toBe(store.MAX_TASKS);
  });

  test('update keeps id and createdAt and bumps updatedAt', async () => {
    const task = store.create({ title: 'Immutable fields' });
    await new Promise((r) => setTimeout(r, 5));
    const updated = store.update(task.id, { status: 'done' });
    expect(updated.id).toBe(task.id);
    expect(updated.createdAt).toBe(task.createdAt);
    expect(updated.updatedAt > task.updatedAt).toBe(true);
  });

  test('update and remove return null/false for unknown ids', () => {
    expect(store.update('missing', { status: 'done' })).toBeNull();
    expect(store.remove('missing')).toBe(false);
  });
});

describe('validation', () => {
  test('accepts a full valid task', () => {
    const { value, errors } = validateTask({
      title: 'Full', description: 'All fields', status: 'in_progress', priority: 'low', dueDate: '2028-02-29',
    });
    expect(errors).toEqual([]);
    expect(value).toMatchObject({ title: 'Full', priority: 'low', dueDate: '2028-02-29' });
  });

  test('rejects non-leap-year Feb 29 and wrong formats', () => {
    expect(validateTask({ title: 'Date', dueDate: '2027-02-29' }).errors).toHaveLength(1);
    expect(validateTask({ title: 'Date', dueDate: '31/12/2026' }).errors).toHaveLength(1);
    expect(validateTask({ title: 'Date', dueDate: 20261231 }).errors).toHaveLength(1);
  });

  test('partial validation does not require a title', () => {
    expect(validateTask({ priority: 'high' }, { partial: true }).errors).toEqual([]);
  });

  test('rejects non-object bodies', () => {
    expect(validateTask(null).errors).toEqual(['Body must be a JSON object']);
    expect(validateTask('text').errors).toEqual(['Body must be a JSON object']);
  });

  test('list query defaults and bounds', () => {
    expect(validateListQuery({}).value).toEqual({ page: 1, limit: 10 });
    expect(validateListQuery({ page: '3', limit: '50' }).value).toMatchObject({ page: 3, limit: 50 });
    expect(validateListQuery({ limit: '1.5' }).errors).toHaveLength(1);
  });

  test('isUuid', () => {
    expect(isUuid('3f2b8c1e-9a4d-4c3b-8e2f-1a2b3c4d5e6f')).toBe(true);
    expect(isUuid("1' OR '1'='1")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
});
