import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('./pages/HomePage', () => () => <div>Home route loaded</div>);
jest.mock('./pages/Resume', () => () => <div>Résumé route loaded</div>);
jest.mock('./pages/QCM', () => () => <div>QCM route loaded</div>);
jest.mock('./pages/AISearchAgent', () => () => <div>Search route loaded</div>);
jest.mock('./components/ChatInterface', () => () => <div>Chat route loaded</div>);

test('renders the application home route', () => {
  render(<App />);

  expect(screen.getByText('Home route loaded')).toBeInTheDocument();
});
