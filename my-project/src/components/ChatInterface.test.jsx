import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TextDecoder, TextEncoder } from 'util';
import ChatInterface from './ChatInterface';

jest.mock('../services/api', () => ({
  apiUrl: (path) => path,
}));

const originalFetch = global.fetch;

global.TextDecoder = TextDecoder;

const streamResponse = (frames) => {
  const chunks = frames.map((frame) => new TextEncoder().encode(frame));
  return {
    ok: true,
    body: {
      getReader: () => ({
        read: jest.fn(async () => (
          chunks.length ? { done: false, value: chunks.shift() } : { done: true }
        )),
      }),
    },
  };
};

const clickSend = () => {
  fireEvent.change(screen.getByRole('textbox', { name: /votre message/i }), {
    target: { value: 'hello' },
  });
  fireEvent.click(screen.getByRole('button', { name: /envoyer le message/i }));
};

beforeEach(() => {
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
  jest.clearAllMocks();
});

test('streams the assistant final answer and creates no empty session on open', async () => {
  let finishRequest;
  global.fetch.mockImplementation(() => new Promise((resolve) => {
    finishRequest = resolve;
  }));

  render(<ChatInterface standalone />);
  expect(global.fetch).not.toHaveBeenCalled();

  clickSend();
  expect(screen.getByRole('status')).toHaveTextContent('Génération de votre réponse');
  expect(global.fetch).toHaveBeenCalledWith('/api/chat/stream', expect.objectContaining({
    method: 'POST',
    headers: expect.objectContaining({ Accept: 'text/event-stream' }),
  }));

  finishRequest(streamResponse([
    'event: session\ndata: {"session_id":"session-1"}\n\n',
    'event: token\ndata: {"token":"Hello! Welcome"}\n\n',
    'event: token\ndata: {"token":" to PrepGenius."}\n\n',
    'event: done\ndata: {"session_id":"session-1","timestamp":"2026-01-01T12:00:00Z","latency_ms":4}\n\n',
  ]));

  expect(await screen.findByText('Hello! Welcome to PrepGenius.')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
});

test('shows a friendly error when the stream fails', async () => {
  global.fetch.mockResolvedValue(streamResponse([
    'event: session\ndata: {"session_id":"session-2"}\n\n',
    'event: error\ndata: {"message":"Désolé, le service de chat ne répond pas pour le moment. Réessayez dans quelques instants."}\n\n',
  ]));

  render(<ChatInterface standalone />);
  clickSend();

  expect(await screen.findByText(/service de chat ne répond pas pour le moment/i)).toBeInTheDocument();
});

test('shows a retry message when the request is aborted or times out', async () => {
  const timeoutError = new Error('aborted');
  timeoutError.name = 'AbortError';
  global.fetch.mockResolvedValue({
    ok: true,
    body: { getReader: () => ({ read: jest.fn().mockRejectedValue(timeoutError) }) },
  });

  render(<ChatInterface standalone />);
  clickSend();

  expect(await screen.findByText(/réponse prend trop de temps/i)).toBeInTheDocument();
});

test('prevents concurrent sends while one response is in progress', async () => {
  let finishRequest;
  global.fetch.mockImplementation(() => new Promise((resolve) => {
    finishRequest = resolve;
  }));

  render(<ChatInterface standalone />);
  clickSend();
  expect(screen.getByRole('button', { name: /envoyer le message/i })).toBeDisabled();
  expect(global.fetch).toHaveBeenCalledTimes(1);

  finishRequest(streamResponse([
    'event: token\ndata: {"token":"Done."}\n\n',
    'event: done\ndata: {"session_id":"session-3","timestamp":"2026-01-01T12:00:00Z","latency_ms":2}\n\n',
  ]));
  expect(await screen.findByText('Done.')).toBeInTheDocument();
});
