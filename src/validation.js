'use strict';

const STATUSES = ['todo', 'in_progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];
const ALLOWED_FIELDS = ['title', 'description', 'status', 'priority', 'dueDate'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidDate(value) {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

/**
 * Validates a task payload.
 * @param {unknown} body request body
 * @param {{ partial?: boolean }} options partial=true for PATCH (no required fields)
 * @returns {{ value: object, errors: string[] }}
 */
function validateTask(body, { partial = false } = {}) {
  const errors = [];
  if (!isPlainObject(body)) {
    return { value: {}, errors: ['Body must be a JSON object'] };
  }

  const unknown = Object.keys(body).filter((k) => !ALLOWED_FIELDS.includes(k));
  if (unknown.length) errors.push(`Unknown field(s): ${unknown.join(', ')}`);

  const value = {};

  if (body.title !== undefined || !partial) {
    if (typeof body.title !== 'string' || body.title.trim().length < 3 || body.title.trim().length > 120) {
      errors.push('title is required and must be a string between 3 and 120 characters');
    } else {
      value.title = body.title.trim();
    }
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || body.description.length > 500) {
      errors.push('description must be a string of at most 500 characters');
    } else {
      value.description = body.description.trim();
    }
  }

  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) errors.push(`status must be one of: ${STATUSES.join(', ')}`);
    else value.status = body.status;
  }

  if (body.priority !== undefined) {
    if (!PRIORITIES.includes(body.priority)) errors.push(`priority must be one of: ${PRIORITIES.join(', ')}`);
    else value.priority = body.priority;
  }

  if (body.dueDate !== undefined && body.dueDate !== null) {
    if (typeof body.dueDate !== 'string' || !isValidDate(body.dueDate)) {
      errors.push('dueDate must be a valid date in YYYY-MM-DD format');
    } else {
      value.dueDate = body.dueDate;
    }
  } else if (body.dueDate === null) {
    value.dueDate = null;
  }

  if (partial && errors.length === 0 && Object.keys(value).length === 0) {
    errors.push('Provide at least one field to update');
  }

  return { value, errors };
}

/**
 * Validates list query params (?status=&priority=&page=&limit=).
 */
function validateListQuery(query) {
  const errors = [];
  const value = { page: 1, limit: 10 };

  if (query.status !== undefined) {
    if (!STATUSES.includes(query.status)) errors.push(`status must be one of: ${STATUSES.join(', ')}`);
    else value.status = query.status;
  }
  if (query.priority !== undefined) {
    if (!PRIORITIES.includes(query.priority)) errors.push(`priority must be one of: ${PRIORITIES.join(', ')}`);
    else value.priority = query.priority;
  }
  if (query.page !== undefined) {
    const page = Number(query.page);
    if (!Number.isInteger(page) || page < 1 || page > 1000) errors.push('page must be an integer between 1 and 1000');
    else value.page = page;
  }
  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) errors.push('limit must be an integer between 1 and 50');
    else value.limit = limit;
  }
  return { value, errors };
}

function isUuid(id) {
  return typeof id === 'string' && UUID_RE.test(id);
}

module.exports = { validateTask, validateListQuery, isUuid, STATUSES, PRIORITIES };
