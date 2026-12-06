const DEFAULT_API_URL = 'http://127.0.0.1:8000';

export const API_BASE_URL = (process.env.REACT_APP_API_URL || DEFAULT_API_URL)
  .replace(/\/+$/, '');

export const apiUrl = (path) => `${API_BASE_URL}/${path.replace(/^\/+/, '')}`;
