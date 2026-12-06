import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('./pages/HomePage', () => ({
  __esModule: true,
  default: () => <div>Home route loaded</div>,
  AuthModal: () => null,
}));
jest.mock('./pages/Resume', () => () => <div>Résumé route loaded</div>);
jest.mock('./pages/QCM', () => () => <div>QCM route loaded</div>);
jest.mock('./pages/AISearchAgent', () => () => <div>Search route loaded</div>);
jest.mock('./components/ChatInterface', () => () => <div>Chat route loaded</div>);
jest.mock('./components/firebase', () => ({ auth: {} }));
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth, onChange) => {
    onChange(null);
    return () => {};
  },
  signOut: jest.fn(),
}));

test('renders the application home route', () => {
  render(<App />);

  expect(screen.getByText('Home route loaded')).toBeInTheDocument();
});
