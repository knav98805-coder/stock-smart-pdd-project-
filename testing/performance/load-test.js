import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 100,
  duration: '1m',
  thresholds: {
    http_req_failed: ['rate<0.05'],      // Failure rate must be below 5%
    http_req_duration: ['p(95)<1500'],   // 95% of requests must complete below 1.5s
  },
};

export default function () {
  const baseUrl = (__ENV.BACKEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'StockSmart-k6-LoadTest/1.0',
  };

  // 1. Safe read-only healthcheck endpoint
  const healthRes = http.get(`${baseUrl}/api/health`, { headers });
  check(healthRes, {
    'health status is 200': (r) => r.status === 200,
    'health body contains status ok': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body && body.status === 'ok';
      } catch {
        return false;
      }
    },
  });

  // 2. Safe read-only readiness endpoint
  const readyRes = http.get(`${baseUrl}/api/ready`, { headers });
  check(readyRes, {
    'ready status is 200 or 503': (r) => r.status === 200 || r.status === 503,
  });

  // 3. Safe read-only SPA root page
  const rootRes = http.get(`${baseUrl}/`, { headers: { 'User-Agent': 'StockSmart-k6-LoadTest/1.0' } });
  check(rootRes, {
    'root status is 200': (r) => r.status === 200,
  });

  // Brief dynamic pause simulating user interaction
  sleep(0.5 + Math.random() * 0.5);
}
