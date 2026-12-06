const mockOnAuthStateChanged = jest.fn();
const mockGetResumes = jest.fn();

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (...args) => mockOnAuthStateChanged(...args),
}));
jest.mock('../components/firebase', () => ({ auth: {} }));
jest.mock('../services/resumeService', () => ({
  addResume: jest.fn(),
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
const { render, screen, waitFor } = require('@testing-library/react');
const Resume = require('./Resume').default;

let mockCurrentUser;

beforeEach(() => {
  jest.clearAllMocks();
  mockCurrentUser = null;
  mockGetResumes.mockResolvedValue([]);
  mockOnAuthStateChanged.mockImplementation((_auth, onChange) => {
    onChange(mockCurrentUser);
    return jest.fn();
  });
});

test('shows the sign-in requirement when Firebase reports no authenticated user', async () => {
  render(React.createElement(Resume));

  expect(await screen.findByRole('heading', { name: 'Connexion requise' }))
    .toBeInTheDocument();
  expect(mockGetResumes).not.toHaveBeenCalled();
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

  render(React.createElement(Resume));

  await waitFor(() => expect(mockGetResumes).toHaveBeenCalledWith('user-123'));
  expect(await screen.findAllByText('Saved résumé')).toHaveLength(2);
});
