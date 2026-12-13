import { useCallback, useRef, useState } from 'react';
import type { BookRequest } from './types/book';
import { HeaderSection } from './components/HeaderSection';
import { BookForm } from './components/BookForm';
import { BookList } from './components/BookList';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { DownloadSection } from './components/DownloadSection';

function createBookId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `book-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function App() {
  const [requesterName, setRequesterName] = useState('');
  const [requesterNameError, setRequesterNameError] = useState<string | undefined>(undefined);
  const [requestDate] = useState<Date>(() => new Date());
  const [books, setBooks] = useState<BookRequest[]>([]);
  const [editingBook, setEditingBook] = useState<BookRequest | null>(null);
  const [pendingDeleteBook, setPendingDeleteBook] = useState<BookRequest | null>(null);

  const requesterInputRef = useRef<HTMLInputElement | null>(null);
  const formContainerRef = useRef<HTMLElement | null>(null);

  const handleRequesterNameChange = useCallback((value: string) => {
    setRequesterName(value);
    if (value.trim().length > 0) {
      setRequesterNameError(undefined);
    }
  }, []);

  const handleAddBook = useCallback((payload: Omit<BookRequest, 'id'>) => {
    const newBook: BookRequest = {
      id: createBookId(),
      ...payload,
    };
    setBooks((prev) => [...prev, newBook]);
  }, []);

  const handleUpdateBook = useCallback((updatedBook: BookRequest) => {
    setBooks((prev) =>
      prev.map((item) => (item.id === updatedBook.id ? updatedBook : item)),
    );
    setEditingBook(null);
  }, []);

  const handleEditBook = useCallback((book: BookRequest) => {
    setEditingBook({ ...book });
    formContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingBook(null);
  }, []);

  const handleRequestDeleteBook = useCallback((book: BookRequest) => {
    setPendingDeleteBook(book);
  }, []);

  const handleConfirmDeleteBook = useCallback(() => {
    if (!pendingDeleteBook) return;

    const deletedId = pendingDeleteBook.id;
    setBooks((prev) => prev.filter((item) => item.id !== deletedId));
    setEditingBook((prev) => (prev?.id === deletedId ? null : prev));
    setPendingDeleteBook(null);
  }, [pendingDeleteBook]);

  const handleCancelDeleteBook = useCallback(() => {
    setPendingDeleteBook(null);
  }, []);

  const handleRequesterNameValidationFail = useCallback((errorMessage: string) => {
    setRequesterNameError(errorMessage);
    requesterInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    requesterInputRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F7] text-[#1D1D1F]">
      <HeaderSection
        requesterName={requesterName}
        onRequesterNameChange={handleRequesterNameChange}
        requesterNameError={requesterNameError}
        requesterInputRef={requesterInputRef}
        requestDate={requestDate}
        bookCount={books.length}
      />

      <main className="flex-1">
        <BookForm
          editingBook={editingBook}
          onAddBook={handleAddBook}
          onUpdateBook={handleUpdateBook}
          onCancelEdit={handleCancelEdit}
          formContainerRef={formContainerRef}
        />

        <BookList
          books={books}
          editingBookId={editingBook?.id ?? null}
          onEditBook={handleEditBook}
          onRequestDeleteBook={handleRequestDeleteBook}
        />

        <DownloadSection
          requesterName={requesterName}
          requestDate={requestDate}
          books={books}
          onRequesterNameValidationFail={handleRequesterNameValidationFail}
        />
      </main>

      <footer className="border-t border-black/[0.06] bg-white/60 py-5 text-center text-[12px] text-[#6E6E73]">
        <div className="mx-auto max-w-[980px] px-4 sm:px-6 lg:px-8">
          CRAI Bellissens · Universitat Rovira i Virgili · Les dades només es mantenen en
          memòria durant aquesta sessió.
        </div>
      </footer>

      <ConfirmDeleteModal
        book={pendingDeleteBook}
        onConfirm={handleConfirmDeleteBook}
        onCancel={handleCancelDeleteBook}
      />
    </div>
  );
}

export default App;
