import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AISearchAgent from './AISearchAgent';

const originalFetch = global.fetch;

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: jest.fn().mockResolvedValue(body),
});

beforeEach(() => {
  global.fetch = jest.fn();
  window.localStorage.clear();
});

afterEach(() => {
  if (originalFetch === undefined) {
    delete global.fetch;
  } else {
    global.fetch = originalFetch;
  }
});

test('searches the selected category and renders returned resources', async () => {
  global.fetch
    .mockResolvedValueOnce(response({ status: 'ok' }))
    .mockResolvedValueOnce(response({
      total_found: 1,
      analysis_summary: 'Une ressource adaptée au sujet.',
      results: [{
        title: 'Cours de biologie cellulaire',
        url: 'https://resources.example.test/cell-biology',
        source: 'resources.example.test',
        fileType: 'PDF',
        description: 'Introduction aux cellules.',
        relevanceScore: 0.92,
      }],
    }));

  render(<AISearchAgent />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

  fireEvent.change(screen.getByRole('searchbox', { name: 'Que souhaitez-vous trouver ?' }), {
    target: { value: 'biologie cellulaire' },
  });
  fireEvent.click(screen.getByRole('button', { name: /Rechercher/ }));

  expect(await screen.findByRole('link', { name: /Cours de biologie cellulaire/ }))
    .toHaveAttribute('href', 'https://resources.example.test/cell-biology');
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(global.fetch.mock.calls[1][0]).toContain('/api/search');
  expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toMatchObject({
    query: 'biologie cellulaire',
    search_type: 'courses',
    max_results: 5,
  });
  expect(JSON.parse(window.localStorage.getItem('searchHistory'))[0].query)
    .toBe('biologie cellulaire');
});

test('shows a readable error when the search service fails', async () => {
  global.fetch
    .mockResolvedValueOnce(response({ status: 'ok' }))
    .mockResolvedValueOnce(response({ detail: 'Unavailable' }, 503));

  render(<AISearchAgent />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));

  fireEvent.change(screen.getByRole('searchbox', { name: 'Que souhaitez-vous trouver ?' }), {
    target: { value: 'cours de mathématiques' },
  });
  fireEvent.click(screen.getByRole('button', { name: /Rechercher/ }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Une erreur est survenue');
  expect(screen.getByRole('searchbox')).toHaveValue('cours de mathématiques');
});
