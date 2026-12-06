const mockDb = {};
const mockFirestore = {
  addDoc: jest.fn(),
  collection: jest.fn(),
  deleteDoc: jest.fn(),
  doc: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  orderBy: jest.fn(),
  query: jest.fn(),
  updateDoc: jest.fn(),
  where: jest.fn(),
};

jest.mock('firebase/firestore', () => ({
  addDoc: (...args) => mockFirestore.addDoc(...args),
  collection: (...args) => mockFirestore.collection(...args),
  deleteDoc: (...args) => mockFirestore.deleteDoc(...args),
  doc: (...args) => mockFirestore.doc(...args),
  getDoc: (...args) => mockFirestore.getDoc(...args),
  getDocs: (...args) => mockFirestore.getDocs(...args),
  orderBy: (...args) => mockFirestore.orderBy(...args),
  query: (...args) => mockFirestore.query(...args),
  updateDoc: (...args) => mockFirestore.updateDoc(...args),
  where: (...args) => mockFirestore.where(...args),
}));

jest.mock('../components/firebase', () => ({ db: mockDb }));

const {
  addResume,
  deleteResume,
  getResumes,
  updateResume,
} = require('./resumeService');

beforeEach(() => {
  jest.clearAllMocks();
  mockFirestore.collection.mockReturnValue({ collectionName: 'resumes' });
  mockFirestore.doc.mockReturnValue({ documentId: 'resume-1' });
  mockFirestore.query.mockReturnValue({ query: 'resumes-by-user' });
  mockFirestore.where.mockReturnValue({ filter: 'userId' });
  mockFirestore.orderBy.mockReturnValue({ ordering: 'createdAt' });
});

test('requires an owner UID before creating a résumé', async () => {
  await expect(addResume({ title: 'CV', content: 'Résumé' }, null))
    .rejects.toThrow("L'ID utilisateur est requis");

  expect(mockFirestore.addDoc).not.toHaveBeenCalled();
});

test('creates résumé documents with the supplied owner UID and timestamps', async () => {
  mockFirestore.addDoc.mockResolvedValue({ id: 'resume-1' });

  const result = await addResume(
    { title: 'CV', content: 'Résumé', source: 'text' },
    'user-1'
  );

  expect(mockFirestore.collection).toHaveBeenCalledWith(mockDb, 'resumes');
  expect(mockFirestore.addDoc).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      title: 'CV',
      content: 'Résumé',
      userId: 'user-1',
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
    })
  );
  expect(result).toEqual(expect.objectContaining({ id: 'resume-1', userId: 'user-1' }));
});

test('queries only the requested UID and filters returned records defensively', async () => {
  const ownResume = { id: 'own', data: () => ({ userId: 'user-1', title: 'Mine' }) };
  const otherResume = { id: 'other', data: () => ({ userId: 'user-2', title: 'Not mine' }) };
  mockFirestore.getDocs.mockResolvedValue({
    forEach: (callback) => [ownResume, otherResume].forEach(callback),
  });

  const resumes = await getResumes('user-1');

  expect(mockFirestore.where).toHaveBeenCalledWith('userId', '==', 'user-1');
  expect(resumes).toEqual([{ id: 'own', userId: 'user-1', title: 'Mine' }]);
});

test('refuses to delete a résumé owned by a different UID', async () => {
  mockFirestore.getDoc.mockResolvedValue({
    exists: () => true,
    data: () => ({ userId: 'user-1' }),
  });

  await expect(deleteResume('resume-1', 'user-2'))
    .rejects.toThrow('Vous n\'êtes pas autorisé à supprimer ce résumé');

  expect(mockFirestore.deleteDoc).not.toHaveBeenCalled();
});

test('deletes a résumé after confirming the requesting UID owns it', async () => {
  mockFirestore.getDoc.mockResolvedValue({
    exists: () => true,
    data: () => ({ userId: 'user-1' }),
  });
  mockFirestore.deleteDoc.mockResolvedValue(undefined);

  await deleteResume('resume-1', 'user-1');

  expect(mockFirestore.deleteDoc).toHaveBeenCalledWith(expect.anything());
});

test('updates only an owned résumé and does not allow changing its owner UID', async () => {
  mockFirestore.getDoc.mockResolvedValue({
    exists: () => true,
    data: () => ({ userId: 'user-1' }),
  });

  await updateResume('resume-1', { title: 'Updated', userId: 'user-2' }, 'user-1');

  expect(mockFirestore.updateDoc).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ title: 'Updated', updatedAt: expect.any(Date) })
  );
  expect(mockFirestore.updateDoc.mock.calls[0][1]).not.toHaveProperty('userId');
});
