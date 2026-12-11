import http from 'k6/http';
import { check, group } from 'k6';

const base = __ENV.API_URL || 'http://localhost:3000/api';
const origin = __ENV.APP_ORIGIN || 'http://localhost:3000';
const headers = { 'Content-Type': 'application/json', Origin: origin };

export const options = {
  scenarios: {
    auth_flow: {
      executor: 'ramping-vus',
      startVUs: Number(__ENV.START_VUS || 1),
      stages: [
        {
          duration: __ENV.DURATION || '30s',
          target: Number(__ENV.TARGET_VUS || 5),
        },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1000'],
  },
};

export default function () {
  const flow = __ENV.AUTH_FLOW || 'login';
  group(`auth:${flow}`, () => {
    if (flow === 'register') {
      const response = http.post(
        `${base}/auth/register`,
        JSON.stringify({
          fullName: __ENV.K6_FULL_NAME,
          email: __ENV.K6_EMAIL,
          phone: __ENV.K6_PHONE,
          password: __ENV.K6_PASSWORD,
        }),
        { headers },
      );
      check(response, { 'registration accepted': (r) => r.status === 201 });
    } else if (flow === 'otp') {
      const response = http.post(
        `${base}/auth/verify-otp`,
        JSON.stringify({ email: __ENV.K6_EMAIL, otp: __ENV.K6_OTP }),
        { headers },
      );
      check(response, { 'OTP accepted': (r) => r.status === 200 });
    } else if (flow === 'login') {
      const response = http.post(
        `${base}/auth/login`,
        JSON.stringify({ email: __ENV.K6_EMAIL, password: __ENV.K6_PASSWORD }),
        { headers },
      );
      check(response, {
        'login accepted': (r) =>
          r.status === 200 && Boolean(r.json('data.accessToken')),
      });
    } else if (flow === 'access') {
      const login = http.post(
        `${base}/auth/login`,
        JSON.stringify({ email: __ENV.K6_EMAIL, password: __ENV.K6_PASSWORD }),
        { headers },
      );
      const accessToken = login.json('data.accessToken');
      const response = http.get(`${base}/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      check(response, {
        'authenticated request accepted': (r) => r.status === 200,
      });
    } else if (flow === 'refresh') {
      const login = http.post(
        `${base}/auth/login`,
        JSON.stringify({ email: __ENV.K6_EMAIL, password: __ENV.K6_PASSWORD }),
        { headers },
      );
      const response = http.post(`${base}/auth/refresh`, null, { headers });
      check(response, {
        'refresh rotated': (r) =>
          r.status === 200 && Boolean(r.json('data.accessToken')),
      });
      check(login, {
        'login established refresh cookie': (r) =>
          Boolean(r.cookies.perrydice_refresh?.length),
      });
    } else {
      throw new Error(
        'AUTH_FLOW must be register, otp, login, access, or refresh',
      );
    }
  });
}
