'use strict';

const express = require('express');
const helmet = require('helmet');
const tasksRouter = require('./routes/tasks');
const buildInfo = require('./build-info');
const openapi = require('../docs/openapi.json');

function securityHeaders() {
  // A JSON API never needs to load scripts, styles or frames, so the CSP is "deny everything".
  const helmetMiddleware = helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'none'"],
        baseUri: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: { policy: 'require-corp' },
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true },
  });

  return (req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    // API responses should never be cached by browsers or shared proxies.
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    helmetMiddleware(req, res, next);
  };
}

function publicBaseUrl(req) {
  // Railway injects RAILWAY_PUBLIC_DOMAIN for services that have a public domain.
  if (process.env.RAILWAY_PUBLIC_DOMAIN) return `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Railway (and most PaaS) terminate TLS at a proxy; trust it so req.protocol is "https".
  app.set('trust proxy', 1);

  app.use(securityHeaders());
  app.use(express.json({ limit: '10kb' }));

  app.get('/', (req, res) => {
    res.json({
      name: 'TaskFlow API',
      version: buildInfo.version,
      docs: '/openapi.json',
      health: '/health',
      resources: ['/api/tasks'],
    });
  });

  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      version: buildInfo.version,
      commit: buildInfo.commit,
      pipeline: buildInfo.pipeline,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  // OpenAPI definition - used by the ZAP API scan to discover every endpoint.
  app.get('/openapi.json', (req, res) => {
    res.json({ ...openapi, servers: [{ url: publicBaseUrl(req) }] });
  });

  app.use('/api/tasks', tasksRouter);

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON body' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Payload too large' });
    }
    if (err.status && err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: 'Bad request' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
