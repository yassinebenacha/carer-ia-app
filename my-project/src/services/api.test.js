const originalApiUrl = process.env.REACT_APP_API_URL;

const loadApi = () => {
  let api;
  jest.isolateModules(() => {
    api = require('./api');
  });
  return api;
};

afterEach(() => {
  if (originalApiUrl === undefined) {
    delete process.env.REACT_APP_API_URL;
  } else {
    process.env.REACT_APP_API_URL = originalApiUrl;
  }
});

test('uses the local backend URL supplied by the development script', () => {
  process.env.REACT_APP_API_URL = 'http://127.0.0.1:8000';

  const { API_BASE_URL, apiUrl } = loadApi();

  expect(API_BASE_URL).toBe('http://127.0.0.1:8000');
  expect(apiUrl('/api/chat')).toBe('http://127.0.0.1:8000/api/chat');
});

test('uses the configured backend URL and normalizes endpoint paths', () => {
  process.env.REACT_APP_API_URL = 'https://api.example.test///';

  const { API_BASE_URL, apiUrl } = loadApi();

  expect(API_BASE_URL).toBe('https://api.example.test');
  expect(apiUrl('api/generate-qcm')).toBe('https://api.example.test/api/generate-qcm');
});
