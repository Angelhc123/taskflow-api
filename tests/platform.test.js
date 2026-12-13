'use strict';

const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();

describe('health, docs and fallbacks', () => {
  test('GET / describes the API', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'TaskFlow API', docs: '/openapi.json', health: '/health' });
  });

  test('GET /health reports status, version and commit', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body).toHaveProperty('version');
    expect(res.body).toHaveProperty('commit');
  });

  test('GET /openapi.json returns the definition with a server URL', async () => {
    const res = await request(app).get('/openapi.json').set('Host', 'example.test');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.body.servers[0].url).toBe('http://example.test');
    expect(Object.keys(res.body.paths)).toEqual(expect.arrayContaining(['/api/tasks', '/api/tasks/{id}']));
  });

  test('uses RAILWAY_PUBLIC_DOMAIN for the OpenAPI server URL when present', async () => {
    process.env.RAILWAY_PUBLIC_DOMAIN = 'taskflow.up.railway.app';
    try {
      const res = await request(app).get('/openapi.json');
      expect(res.body.servers[0].url).toBe('https://taskflow.up.railway.app');
    } finally {
      delete process.env.RAILWAY_PUBLIC_DOMAIN;
    }
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });
});

describe('security headers (the issues a DAST scan like ZAP checks for)', () => {
  let headers;

  beforeAll(async () => {
    headers = (await request(app).get('/api/tasks')).headers;
  });

  test('does not leak the framework via X-Powered-By', () => {
    expect(headers['x-powered-by']).toBeUndefined();
  });

  test('sets a restrictive Content-Security-Policy', () => {
    expect(headers['content-security-policy']).toContain("default-src 'none'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  test('prevents MIME sniffing and clickjacking', () => {
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  test('sets HSTS, Permissions-Policy and no-store caching', () => {
    expect(headers['strict-transport-security']).toContain('max-age=31536000');
    expect(headers['permissions-policy']).toContain('camera=()');
    expect(headers['cache-control']).toBe('no-store, no-cache, must-revalidate');
  });

  test('sets cross-origin isolation headers', () => {
    expect(headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(headers['cross-origin-embedder-policy']).toBe('require-corp');
  });
});
