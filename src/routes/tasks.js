'use strict';

const express = require('express');
const store = require('../store');
const { validateTask, validateListQuery, isUuid } = require('../validation');

const router = express.Router();

function notFound(res) {
  return res.status(404).json({ error: 'Task not found' });
}

// GET /api/tasks?status=&priority=&page=&limit=
router.get('/', (req, res) => {
  const { value, errors } = validateListQuery(req.query);
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  return res.json(store.list(value));
});

// GET /api/tasks/:id
router.get('/:id', (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res);
  const task = store.get(req.params.id);
  return task ? res.json(task) : notFound(res);
});

// POST /api/tasks
router.post('/', (req, res) => {
  const { value, errors } = validateTask(req.body);
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  const task = store.create(value);
  return res.status(201).location(`/api/tasks/${task.id}`).json(task);
});

// PATCH /api/tasks/:id (partial update)
router.patch('/:id', (req, res) => {
  if (!isUuid(req.params.id) || !store.get(req.params.id)) return notFound(res);
  const { value, errors } = validateTask(req.body, { partial: true });
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  return res.json(store.update(req.params.id, value));
});

// DELETE /api/tasks/:id
router.delete('/:id', (req, res) => {
  if (!isUuid(req.params.id) || !store.remove(req.params.id)) return notFound(res);
  return res.status(204).end();
});

module.exports = router;
