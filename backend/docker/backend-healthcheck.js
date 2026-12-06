'use strict';

const http = require('node:http');
const { Pool } = require('pg');

const requestTimeoutMs = 3000;

function checkApi() {
  return new Promise((resolve, reject) => {
    const request = http.get(
      {
        host: '127.0.0.1',
        port: Number(process.env.PORT || 4000),
        path: '/api/health',
        timeout: requestTimeoutMs,
      },
      (response) => {
        response.resume();
        if (response.statusCode === 200) {
          resolve();
          return;
        }
        reject(new Error(`API health returned HTTP ${response.statusCode}.`));
      },
    );

    request.on('timeout', () => {
      request.destroy(new Error('API health request timed out.'));
    });
    request.on('error', reject);
  });
}

async function checkDatabase() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: requestTimeoutMs,
    max: 1,
  });

  try {
    await pool.query('SELECT 1');
  } finally {
    await pool.end();
  }
}

async function main() {
  await checkApi();
  await checkDatabase();
}

main().catch((error) => {
  console.error(`Backend health check failed: ${error.message}`);
  process.exit(1);
});
