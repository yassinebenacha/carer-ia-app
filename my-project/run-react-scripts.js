const command = process.argv[2];

if (command !== 'start' && command !== 'build') {
  throw new Error('Usage: node run-react-scripts.js <start|build>');
}

const mode = command === 'build' ? 'production' : 'development';
process.env.NODE_ENV = mode;
process.env.BABEL_ENV = mode;

// Load CRA's .env files before mapping the requested VITE_API_URL variable.
require('react-scripts/config/env');

const configuredApiUrl = process.env.VITE_API_URL?.trim();
if (command === 'build' && !configuredApiUrl) {
  throw new Error('VITE_API_URL must be set for production builds.');
}

const apiUrl = configuredApiUrl || 'http://127.0.0.1:8000';
let parsedApiUrl;
try {
  parsedApiUrl = new URL(apiUrl);
} catch {
  throw new Error('VITE_API_URL must be an absolute HTTP(S) URL.');
}

if (parsedApiUrl.protocol !== 'http:' && parsedApiUrl.protocol !== 'https:') {
  throw new Error('VITE_API_URL must use HTTP or HTTPS.');
}
if (parsedApiUrl.username || parsedApiUrl.password) {
  throw new Error('VITE_API_URL must not contain credentials.');
}
if (command === 'build' && parsedApiUrl.protocol !== 'https:') {
  throw new Error('Production VITE_API_URL must use HTTPS.');
}

process.env.REACT_APP_API_URL = apiUrl.replace(/\/+$/, '');
if (command === 'build') {
  process.env.GENERATE_SOURCEMAP = 'false';
}
require(`react-scripts/scripts/${command}`);
