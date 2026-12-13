'use strict';

const { randomUUID } = require('node:crypto');

// Simple in-memory store. Good enough for a demo API: data resets on every deploy.
// MAX_TASKS keeps memory bounded when scanners (e.g. ZAP active scan) create lots of records.
const MAX_TASKS = 500;

const tasks = new Map();

function now() {
  return new Date().toISOString();
}

function seed() {
  tasks.clear();
  create({ title: 'Set up CI pipeline', description: 'Unit tests + deploy to Railway', status: 'done', priority: 'high' });
  create({ title: 'Write API tests', description: 'Postman collection run with Newman', status: 'in_progress', priority: 'medium' });
  create({ title: 'Run DAST scan', description: 'OWASP ZAP baseline + API scan', status: 'todo', priority: 'high' });
}

function list({ status, priority, page = 1, limit = 10 } = {}) {
  let items = Array.from(tasks.values());
  if (status) items = items.filter((t) => t.status === status);
  if (priority) items = items.filter((t) => t.priority === priority);
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const total = items.length;
  const start = (page - 1) * limit;
  return { data: items.slice(start, start + limit), page, limit, total };
}

function get(id) {
  return tasks.get(id) || null;
}

function create(input) {
  if (tasks.size >= MAX_TASKS) {
    // Evict the oldest task to keep memory bounded.
    const oldest = Array.from(tasks.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    tasks.delete(oldest.id);
  }
  const timestamp = now();
  const task = {
    id: randomUUID(),
    title: input.title,
    description: input.description ?? '',
    status: input.status ?? 'todo',
    priority: input.priority ?? 'medium',
    dueDate: input.dueDate ?? null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  tasks.set(task.id, task);
  return task;
}

function update(id, changes) {
  const current = tasks.get(id);
  if (!current) return null;
  const updated = { ...current, ...changes, id: current.id, createdAt: current.createdAt, updatedAt: now() };
  tasks.set(id, updated);
  return updated;
}

function remove(id) {
  return tasks.delete(id);
}

function size() {
  return tasks.size;
}

seed();

module.exports = { list, get, create, update, remove, seed, size, MAX_TASKS };
