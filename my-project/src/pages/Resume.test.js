const mockOnAuthStateChanged = jest.fn();
const mockGetResumes = jest.fn();
const mockAddResume = jest.fn();

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args) => mockOnAuthStateChanged(...args),
}));
jest.mock('../components/firebase', () => ({ auth: {} }));
jest.mock('../services/resumeService', () => ({
  addResume: (...args) => mockAddResume(...args),
  deleteResume: jest.fn(),
  getResumes: (...args) => mockGetResumes(...args),
}));
jest.mock('axios', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));
jest.mock('react-markdown', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({ children }) => React.createElement('div', null, children),
  };
});
jest.mock('framer-motion', () => {
  const React = require('react');
  const MotionDiv = ({ children, ...props }) => React.createElement('div', props, children);
  return {
    motion: { div: MotionDiv },
  };
});
jest.mock('../components/Navbar', () => () => null);
jest.mock('../components/Footer', () => () => null);
jest.mock('../components/ChatInterface', () => () => null);

const React = require('react');
const { fireEvent, render, screen, waitFor } = require('@testing-library/react');
const { MemoryRouter } = require('react-router-dom');
const Resume = require('./Resume').default;
const axios = require('axios').default;
const renderResume = () => render(
  React.createElement(MemoryRouter, null, React.createElement(Resume, { onOpenAuth: jest.fn() }))
);

let mockCurrentUser;

beforeEach(() => {
  jest.clearAllMocks();
  mockCurrentUser = null;
  mockGetResumes.mockResolvedValue([]);
  mockAddResume.mockResolvedValue({ id: 'resume-1', title: 'Generated résumé', content: 'Generated summary' });
  axios.post.mockResolvedValue({ data: { summary: 'Generated summary' } });
  mockOnAuthStateChanged.mockImplementation((_auth, onChange) => {
    onChange(mockCurrentUser);
    return jest.fn();
  });
});

test('shows the sign-in requirement when Firebase reports no authenticated user', async () => {
  renderResume();

  expect(await screen.findByRole('heading', { name: 'Connectez-vous pour créer votre résumé' }))
    .toBeInTheDocument();
  expect(mockGetResumes).not.toHaveBeenCalled();
});

test('generates and saves a résumé from entered text using the existing API', async () => {
  mockCurrentUser = {
    uid: 'user-123',
    email: 'student@example.test',
    displayName: 'Student',
  };

  renderResume();
  const textInput = await screen.findByLabelText('Ou collez le texte à résumer');
  fireEvent.change(textInput, { target: { value: 'Professional experience and skills' } });
  fireEvent.click(screen.getByRole('button', { name: 'Générer le résumé' }));

  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(
    expect.stringContaining('/api/summarize/generate'),
    { text: 'Professional experience and skills' },
  ));
  await waitFor(() => expect(mockAddResume).toHaveBeenCalledWith(
    expect.objectContaining({ content: 'Generated summary', source: 'text' }),
    'user-123',
  ));
});

test('loads résumé history for the UID reported by the Firebase auth listener', async () => {
  mockCurrentUser = {
    uid: 'user-123',
    email: 'student@example.test',
    displayName: 'Student',
  };
  mockGetResumes.mockResolvedValue([
    {
      id: 'resume-1',
      title: 'Saved résumé',
      content: 'Résumé content',
      source: 'text',
      createdAt: new Date(),
    },
  ]);

  renderResume();

  await waitFor(() => expect(mockGetResumes).toHaveBeenCalledWith('user-123'));
  expect(await screen.findAllByText('Saved résumé')).toHaveLength(2);
});
