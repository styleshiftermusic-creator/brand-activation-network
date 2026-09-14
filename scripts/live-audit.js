#!/usr/bin/env node

/**
 * Brand Activation Network — Automated Live Production Audit
 * Verifies uptime, SSL, funnel endpoints, asset delivery, and paywall security.
 */

const https = require('https');

const DOMAIN = process.env.AUDIT_DOMAIN || 'brandactivationnetwork.com';
const BASE_URL = `https://${DOMAIN}`;

const CHECKS = [
  {
    name: 'Homepage Uptime & SSL',
    path: '/',
    expectedStatus: [200],
    validate: (data, headers) => headers['content-type']?.includes('text/html'),
  },
  {
    name: 'Lead Magnet Blueprint Delivery',
    path: '/api/download/playbook',
    expectedStatus: [200],
    validate: (data) => data.includes('Credit Sweep') && !data.includes('Unauthorized'),
  },
  {
    name: 'Embedded BAN Credit Unions Engine',
    path: '/credit-unions/index.html',
    expectedStatus: [200],
    validate: (data, headers) => {
      const xfo = headers['x-frame-options'];
      return !xfo || xfo.toUpperCase() === 'SAMEORIGIN';
    },
  },
  {
    name: 'Paywall Edge Security (/audio/module-1.mp3)',
    path: '/audio/module-1.mp3',
    expectedStatus: [401], // Must reject unauthenticated requests
    validate: () => true,
  },
  {
    name: 'Paywall Edge Security (/blueprints/ban-credit-sweep.md)',
    path: '/blueprints/ban-credit-sweep.md',
    expectedStatus: [401], // Must reject unauthenticated requests
    validate: () => true,
  },
  {
    name: 'Public Visual Slide Asset',
    path: '/course-visuals/mod1_slide1_title_1772542021424.png',
    expectedStatus: [200],
    validate: (data, headers) => headers['content-type']?.includes('image'),
  },
  {
    name: 'Downloadable Module Resource Checklist',
    path: '/resources/pledge-loan-checklist.pdf',
    expectedStatus: [200],
    validate: (data, headers) => headers['content-type']?.includes('pdf') || headers['content-type']?.includes('octet-stream'),
  },
  {
    name: 'Production Sitemap',
    path: '/sitemap.xml',
    expectedStatus: [200],
    validate: (data) => data.includes('urlset') || data.includes('<url>'),
  },
];

function runCheck(check) {
  return new Promise((resolve) => {
    const url = `${BASE_URL}${check.path}`;
    const start = Date.now();

    const req = https.get(url, (res) => {
      const duration = Date.now() - start;
      let body = '';

      res.on('data', (chunk) => {
        if (body.length < 50000) body += chunk;
      });

      res.on('end', () => {
        const statusMatch = check.expectedStatus.includes(res.statusCode);
        const validationMatch = check.validate ? check.validate(body, res.headers) : true;
        const pass = statusMatch && validationMatch;

        resolve({
          name: check.name,
          url,
          status: res.statusCode,
          duration,
          pass,
          error: !pass ? `Status ${res.statusCode} (expected ${check.expectedStatus.join('/')}) or validation failed` : null,
        });
      });
    });

    req.on('error', (err) => {
      resolve({
        name: check.name,
        url,
        status: null,
        duration: Date.now() - start,
        pass: false,
        error: err.message,
      });
    });

    req.setTimeout(10000, () => {
      req.destroy();
      resolve({
        name: check.name,
        url,
        status: 408,
        duration: 10000,
        pass: false,
        error: 'Request timed out after 10,000ms',
      });
    });
  });
}

async function main() {
  console.log(`====================================================`);
  console.log(`🔍 STARTING PRODUCTION AUDIT: ${BASE_URL}`);
  console.log(`Time: ${new Date().toISOString()}`);
  console.log(`====================================================\n`);

  const results = [];
  let failures = 0;

  for (const check of CHECKS) {
    process.stdout.write(`Testing: ${check.name}... `);
    const result = await runCheck(check);
    results.push(result);

    if (result.pass) {
      console.log(`✅ PASS [${result.status}] (${result.duration}ms)`);
    } else {
      console.log(`❌ FAIL [${result.status || 'ERR'}] (${result.duration}ms)`);
      console.log(`   ↳ Issue: ${result.error}`);
      failures++;
    }
  }

  console.log(`\n====================================================`);
  console.log(`AUDIT SUMMARY: ${results.length - failures}/${results.length} Checks Passed`);
  console.log(`====================================================`);

  if (failures > 0) {
    console.error(`\n🚨 CRITICAL: ${failures} audit check(s) failed on ${BASE_URL}`);
    process.exit(1);
  } else {
    console.log(`\n🎉 All production routes and funnel endpoints operational.`);
    process.exit(0);
  }
}

main();
