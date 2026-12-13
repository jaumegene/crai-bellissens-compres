import { useEffect, useRef } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import type { BookRequest } from '../types/book';

interface ConfirmDeleteModalProps {
  book: BookRequest | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({ book, onConfirm, onCancel }: ConfirmDeleteModalProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!book) return;

    cancelButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCancel();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [book, onCancel]);

  if (!book) return null;

  const displayTitle =
    book.titol.trim() || book.enllac.trim() || 'Aquest llibre sense títol';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        aria-describedby="confirm-delete-description"
        className="w-full max-w-[440px] rounded-[22px] border border-black/[0.08] bg-white p-6 shadow-[0_24px_60px_rgba(0,0,0,0.18)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF2F2] text-[#D70015]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Tancar el diàleg"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#6E6E73] transition-colors hover:bg-[#F2F2F7] hover:text-[#1D1D1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h3
          id="confirm-delete-title"
          className="mt-4 text-[19px] font-semibold tracking-[-0.015em] text-[#1D1D1F]"
        >
          Eliminar llibre de la sol·licitud?
        </h3>

        <p
          id="confirm-delete-description"
          className="mt-2 break-words [overflow-wrap:anywhere] text-[14.5px] leading-[1.5] text-[#6E6E73]"
        >
          Estàs a punt d&apos;eliminar{' '}
          <span className="font-medium break-words [overflow-wrap:anywhere] text-[#1D1D1F]">
            «{displayTitle}»
          </span>{' '}
          de la llista actual. Aquesta acció no es pot desfer.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className="inline-flex h-[42px] cursor-pointer items-center justify-center rounded-full border border-[#D2D2D7] bg-white px-5 text-[14px] font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3]"
          >
            Cancel·lar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#D70015] px-5 text-[14px] font-medium text-white shadow-[0_2px_8px_rgba(215,0,21,0.25)] transition-colors hover:bg-[#BF0013] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70015]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Eliminar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
