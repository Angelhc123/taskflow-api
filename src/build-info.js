'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { version } = require('../package.json');

// CI writes build-info.json right before deploying (see scripts/write-build-info.sh),
// so /health can report which commit is live. Falls back to env vars or "local".
function loadBuildInfo() {
  const file = path.join(__dirname, '..', 'build-info.json');
  let fromFile = {};
  try {
    fromFile = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    // No build-info.json (local run) - that's fine.
  }
  return {
    version,
    commit: fromFile.commit || process.env.RAILWAY_GIT_COMMIT_SHA || process.env.GIT_COMMIT || 'local',
    pipeline: fromFile.pipeline || 'local',
    builtAt: fromFile.builtAt || null,
  };
}

module.exports = loadBuildInfo();
