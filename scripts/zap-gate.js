#!/usr/bin/env node
'use strict';

/**
 * Security gate for OWASP ZAP results.
 *
 * Reads the JSON report produced by the ZAP GitHub Actions (report_json.json),
 * prints a summary, appends it to the GitHub job summary (if available) and
 * exits with code 1 when there are alerts at or above the configured risk.
 *
 * Usage: node scripts/zap-gate.js [report_json.json] [high|medium|low]
 *   or set ZAP_FAIL_ON=high|medium|low (default: high)
 */

const fs = require('node:fs');

const RISK = { 0: 'Informational', 1: 'Low', 2: 'Medium', 3: 'High' };
const THRESHOLDS = { high: 3, medium: 2, low: 1 };

const reportPath = process.argv[2] || 'report_json.json';
const failOn = (process.argv[3] || process.env.ZAP_FAIL_ON || 'high').toLowerCase();
const threshold = THRESHOLDS[failOn];

if (threshold === undefined) {
  console.error(`Unknown threshold "${failOn}". Use high, medium or low.`);
  process.exit(2);
}

if (!fs.existsSync(reportPath)) {
  console.error(`ZAP report not found: ${reportPath}`);
  process.exit(2);
}

const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const alerts = (report.site || []).flatMap((site) =>
  (site.alerts || []).map((a) => ({
    id: a.pluginid,
    name: a.alert || a.name,
    risk: Number(a.riskcode),
    count: Number(a.count || (a.instances || []).length || 1),
    site: site['@name'],
  })),
);

alerts.sort((a, b) => b.risk - a.risk || a.name.localeCompare(b.name));

const counts = [3, 2, 1, 0].map((r) => `${RISK[r]}: ${alerts.filter((a) => a.risk === r).length}`).join(' | ');
const rows = alerts.map((a) => `| ${RISK[a.risk]} | ${a.id} | ${a.name} | ${a.count} |`);
const blocking = alerts.filter((a) => a.risk >= threshold);

const markdown = [
  `### ZAP security gate (${reportPath})`,
  '',
  `**${counts}** — failing on **${failOn}** and above`,
  '',
  '| Risk | Rule | Alert | Instances |',
  '|------|------|-------|-----------|',
  ...(rows.length ? rows : ['| - | - | No alerts | - |']),
  '',
  blocking.length ? `❌ ${blocking.length} blocking alert(s)` : '✅ No blocking alerts',
  '',
].join('\n');

console.log(markdown);

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
}

process.exit(blocking.length ? 1 : 0);
