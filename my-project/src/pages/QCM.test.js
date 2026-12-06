const mockReact = require('react');
const { fireEvent, render, screen, waitFor } = require('@testing-library/react');

jest.mock('framer-motion', () => {
  const MotionDiv = ({ children, ...props }) => mockReact.createElement('div', props, children);
  return {
    AnimatePresence: ({ children }) => mockReact.createElement(mockReact.Fragment, null, children),
    motion: { div: MotionDiv },
  };
});
jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../components/ChatInterface', () => () => null);

const QCM = require('./QCM').default;
const originalFetch = global.fetch;

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: jest.fn().mockResolvedValue(body),
});

const uploadPdf = async () => {
  const file = new File([new Uint8Array(1200)], 'chapter.pdf', {
    type: 'application/pdf',
  });
  fireEvent.change(screen.getByLabelText(/Importer un document PDF pour créer un QCM/), {
    target: { files: [file] },
  });
  await screen.findByText(/chapter\.pdf/);
  fireEvent.click(screen.getByRole('button', { name: /Générer le QCM/i }));
};

beforeEach(() => {
  global.fetch = jest.fn();
});

afterEach(() => {
  if (originalFetch === undefined) {
    delete global.fetch;
  } else {
    global.fetch = originalFetch;
  }
});

test('uploads a PDF, renders generated questions, and reveals the correct answer', async () => {
  global.fetch
    .mockResolvedValueOnce(response({ status: 'ok' }))
    .mockResolvedValueOnce(response({
      qcm: [{
        question: 'What is the capital of France?',
        options: { a: 'Paris', b: 'Rome', c: 'Madrid', d: 'Berlin' },
        correct_answer: 'a',
        explanation: 'Paris is the capital of France.',
      }],
    }));

  render(mockReact.createElement(QCM));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
  await uploadPdf();

  expect(await screen.findByText('Question 1: What is the capital of France?'))
    .toBeInTheDocument();
  expect(global.fetch.mock.calls[1][0]).toContain('/api/generate-qcm');

  fireEvent.click(screen.getByRole('button', { name: 'Voir la réponse' }));
  expect(screen.getByText(/Bonne réponse : A\) Paris/)).toBeInTheDocument();
});

test('shows a useful error when QCM generation fails', async () => {
  global.fetch
    .mockResolvedValueOnce(response({ status: 'ok' }))
    .mockResolvedValueOnce(response({ detail: 'Backend temporarily unavailable' }, 503));

  render(mockReact.createElement(QCM));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
  await uploadPdf();

  expect(await screen.findByText(/Backend temporarily unavailable/))
    .toBeInTheDocument();
});
