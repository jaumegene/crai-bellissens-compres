import { useEffect, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { AlertCircle, Check, Link2, Pencil, Plus, Sparkles, X } from 'lucide-react';
import {
  EMPTY_BOOK_FORM,
  type BasicBibliography,
  type BookFormData,
  type BookFormErrors,
  type BookRequest,
  type Priority,
  type Purpose,
} from '../types/book';
import { hasFormErrors, validateBookForm } from '../utils/validation';

interface BookFormProps {
  editingBook: BookRequest | null;
  onAddBook: (book: Omit<BookRequest, 'id'>) => void;
  onUpdateBook: (book: BookRequest) => void;
  onCancelEdit: () => void;
  formContainerRef: RefObject<HTMLElement | null>;
}

const PRIORITY_OPTIONS: readonly Priority[] = ['Alta', 'Mitjana', 'Baixa'];
const PURPOSE_OPTIONS: readonly Purpose[] = ['Docència', 'Recerca'];
const BIBLIOGRAPHY_OPTIONS: readonly BasicBibliography[] = ['Sí', 'No'];

function bookToFormData(book: BookRequest): BookFormData {
  return {
    prioritat: book.prioritat,
    enllac: book.enllac,
    isbn: book.isbn,
    autor: book.autor,
    titol: book.titol,
    editorial: book.editorial,
    any: book.any,
    preu: book.preu,
    observacions: book.observacions,
    docenciaRecerca: book.docenciaRecerca,
    bibliografiaBasica: book.bibliografiaBasica,
    ensenyament: book.bibliografiaBasica === 'Sí' ? book.ensenyament : '',
    assignatura: book.bibliografiaBasica === 'Sí' ? book.assignatura : '',
  };
}

function buildBookPayload(data: BookFormData): Omit<BookRequest, 'id'> | null {
  if (
    data.prioritat === '' ||
    data.docenciaRecerca === '' ||
    data.bibliografiaBasica === ''
  ) {
    return null;
  }

  const isBasicBib = data.bibliografiaBasica === 'Sí';

  return {
    prioritat: data.prioritat,
    enllac: data.enllac.trim(),
    isbn: data.isbn.trim(),
    autor: data.autor.trim(),
    titol: data.titol.trim(),
    editorial: data.editorial.trim(),
    any: data.any.trim(),
    preu: data.preu.trim(),
    observacions: data.observacions.trim(),
    docenciaRecerca: data.docenciaRecerca,
    bibliografiaBasica: data.bibliografiaBasica,
    ensenyament: isBasicBib ? data.ensenyament.trim() : '',
    assignatura: isBasicBib ? data.assignatura.trim() : '',
  };
}

interface FieldErrorProps {
  id: string;
  message?: string;
}

function FieldError({ id, message }: FieldErrorProps) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-[#D70015]"
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export function BookForm({
  editingBook,
  onAddBook,
  onUpdateBook,
  onCancelEdit,
  formContainerRef,
}: BookFormProps) {
  const [formData, setFormData] = useState<BookFormData>(EMPTY_BOOK_FORM);
  const [errors, setErrors] = useState<BookFormErrors>({});

  useEffect(() => {
    if (editingBook) {
      setFormData(bookToFormData(editingBook));
      setErrors({});
    } else {
      setFormData(EMPTY_BOOK_FORM);
      setErrors({});
    }
  }, [editingBook]);

  const hasLink = formData.enllac.trim().length > 0;
  const isEditing = editingBook !== null;

  function updateField<K extends keyof BookFormData>(field: K, value: BookFormData[K]) {
    setFormData((prev) => {
      const next: BookFormData = { ...prev, [field]: value };

      if (field === 'bibliografiaBasica' && value !== 'Sí') {
        next.ensenyament = '';
        next.assignatura = '';
      }

      return next;
    });

    setErrors((prev) => {
      if (!prev[field] && !(field === 'enllac' && prev.titol) && !(field === 'bibliografiaBasica' && (prev.ensenyament || prev.assignatura))) {
        return prev;
      }

      const nextErrors: BookFormErrors = { ...prev };
      delete nextErrors[field];

      if (field === 'enllac' && typeof value === 'string' && value.trim().length > 0) {
        delete nextErrors.titol;
      }

      if (field === 'bibliografiaBasica' && value !== 'Sí') {
        delete nextErrors.ensenyament;
        delete nextErrors.assignatura;
      }

      return nextErrors;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationErrors = validateBookForm(formData);
    if (hasFormErrors(validationErrors)) {
      setErrors(validationErrors);
      window.requestAnimationFrame(() => {
        const firstAlert = formContainerRef.current?.querySelector('[role="alert"]');
        firstAlert?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    const payload = buildBookPayload(formData);
    if (!payload) return;

    if (editingBook) {
      onUpdateBook({ id: editingBook.id, ...payload });
    } else {
      onAddBook(payload);
    }

    setFormData(EMPTY_BOOK_FORM);
    setErrors({});
  }

  function handleCancel() {
    setFormData(EMPTY_BOOK_FORM);
    setErrors({});
    onCancelEdit();
  }

  const editingLabel =
    editingBook?.titol.trim() || editingBook?.enllac.trim() || 'llibre seleccionat';

  return (
    <section
      ref={formContainerRef}
      aria-labelledby="book-form-title"
      className="mx-auto max-w-[980px] px-4 pb-6 sm:px-6 sm:pb-8 lg:px-8"
    >
      <div className="apple-card p-5 sm:p-8">
        <div className="flex flex-col gap-3 border-b border-black/[0.06] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="book-form-title"
              className="text-[21px] font-semibold tracking-[-0.02em] text-[#1D1D1F] sm:text-[24px]"
            >
              {isEditing ? 'Editar sol·licitud de llibre' : 'Afegir un llibre'}
            </h2>
            <p className="mt-1 text-[14px] text-[#6E6E73]">
              Omple les dades del document que vols incorporar a la llista de compra.
            </p>
          </div>

          {isEditing && (
            <div className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-full border border-[#0071E3]/25 bg-[#0071E3]/[0.08] px-3.5 py-1.5 text-[12.5px] font-medium text-[#0071E3]">
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 truncate">Editant: {editingLabel}</span>
            </div>
          )}
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-x-5 gap-y-5 md:grid-cols-12">
            {/* 1. Prioritat */}
            <div className="md:col-span-12">
              <fieldset aria-describedby={errors.prioritat ? 'error-prioritat' : undefined}>
                <legend className="mb-2 flex items-center gap-2 text-[13px] font-medium text-[#1D1D1F]">
                  <span>Prioritat</span>
                  <span className="rounded-full bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-medium text-[#0071E3]">
                    Obligatori
                  </span>
                </legend>
                <div
                  role="group"
                  aria-label="Prioritat"
                  className={`grid w-full grid-cols-3 gap-1 rounded-full p-1 sm:inline-grid sm:min-w-[320px] ${
                    errors.prioritat
                      ? 'bg-[#FFF5F5] ring-1 ring-[#D70015]'
                      : 'border border-black/[0.05] bg-[#F2F2F7]'
                  }`}
                >
                  {PRIORITY_OPTIONS.map((option) => {
                    const selected = formData.prioritat === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => updateField('prioritat', option)}
                        className={`cursor-pointer rounded-full px-4 py-2 text-[13.5px] font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] ${
                          selected
                            ? 'bg-[#0071E3] text-white shadow-[0_2px_8px_rgba(0,113,227,0.28)]'
                            : 'text-[#424245] hover:bg-white/70 hover:text-[#1D1D1F]'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                <FieldError id="error-prioritat" message={errors.prioritat} />
              </fieldset>
            </div>

            {/* 2. Enllaç a les dades del document */}
            <div className="md:col-span-12">
              <label
                htmlFor="book-enllac"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>Enllaç a les dades del document</span>
                <span className="text-[11.5px] font-normal text-[#86868B]">Opcional</span>
              </label>
              <div className="relative">
                <Link2
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                  aria-hidden="true"
                />
                <input
                  id="book-enllac"
                  name="enllac"
                  type="url"
                  value={formData.enllac}
                  onChange={(event) => updateField('enllac', event.target.value)}
                  placeholder="https://editorial.exemple/llibre"
                  aria-invalid={Boolean(errors.enllac)}
                  aria-describedby={errors.enllac ? 'error-enllac' : 'hint-enllac'}
                  className={`apple-input h-[44px] pr-3.5 pl-10 ${
                    errors.enllac ? 'apple-input-error' : ''
                  }`}
                />
              </div>
              {hasLink ? (
                <div
                  id="hint-enllac"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#0071E3]/20 bg-[#0071E3]/[0.06] px-3 py-1 text-[12px] font-medium text-[#0066CC]"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Enllaç detectat: ISBN, Autor, Títol, Editorial i Any passen a ser opcionals.
                  </span>
                </div>
              ) : (
                <p id="hint-enllac" className="mt-1.5 text-[12px] text-[#6E6E73]">
                  Si introdueixes un enllaç web del llibre, no caldrà omplir el títol obligatòriament.
                </p>
              )}
              <FieldError id="error-enllac" message={errors.enllac} />
            </div>

            {/* 3. ISBN */}
            <div className="md:col-span-6">
              <label
                htmlFor="book-isbn"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>ISBN</span>
                <span className="text-[11.5px] font-normal text-[#86868B]">Opcional</span>
              </label>
              <input
                id="book-isbn"
                name="isbn"
                type="text"
                value={formData.isbn}
                onChange={(event) => updateField('isbn', event.target.value)}
                placeholder="978-84-9022-..."
                aria-invalid={Boolean(errors.isbn)}
                aria-describedby={errors.isbn ? 'error-isbn' : undefined}
                className={`apple-input h-[44px] px-3.5 ${
                  errors.isbn ? 'apple-input-error' : ''
                }`}
              />
              <FieldError id="error-isbn" message={errors.isbn} />
            </div>

            {/* 4. Autor */}
            <div className="md:col-span-6">
              <label
                htmlFor="book-autor"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>Autor</span>
                <span className="text-[11.5px] font-normal text-[#86868B]">Opcional</span>
              </label>
              <input
                id="book-autor"
                name="autor"
                type="text"
                value={formData.autor}
                onChange={(event) => updateField('autor', event.target.value)}
                placeholder="Cognoms, Nom"
                aria-invalid={Boolean(errors.autor)}
                aria-describedby={errors.autor ? 'error-autor' : undefined}
                className={`apple-input h-[44px] px-3.5 ${
                  errors.autor ? 'apple-input-error' : ''
                }`}
              />
              <FieldError id="error-autor" message={errors.autor} />
            </div>

            {/* 5. Títol */}
            <div className="md:col-span-12">
              <label
                htmlFor="book-titol"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>Títol</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    hasLink
                      ? 'bg-[#F2F2F7] text-[#6E6E73]'
                      : 'bg-[#0071E3]/10 text-[#0071E3]'
                  }`}
                >
                  {hasLink ? 'Opcional' : 'Obligatori'}
                </span>
              </label>
              <input
                id="book-titol"
                name="titol"
                type="text"
                value={formData.titol}
                onChange={(event) => updateField('titol', event.target.value)}
                placeholder="Títol complet de l'obra"
                aria-invalid={Boolean(errors.titol)}
                aria-describedby={errors.titol ? 'error-titol' : undefined}
                className={`apple-input h-[44px] px-3.5 ${
                  errors.titol ? 'apple-input-error' : ''
                }`}
              />
              <FieldError id="error-titol" message={errors.titol} />
            </div>

            {/* 6. Editorial */}
            <div className="md:col-span-5">
              <label
                htmlFor="book-editorial"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>Editorial</span>
                <span className="text-[11.5px] font-normal text-[#86868B]">Opcional</span>
              </label>
              <input
                id="book-editorial"
                name="editorial"
                type="text"
                value={formData.editorial}
                onChange={(event) => updateField('editorial', event.target.value)}
                placeholder="Nom de l'editorial"
                aria-invalid={Boolean(errors.editorial)}
                aria-describedby={errors.editorial ? 'error-editorial' : undefined}
                className={`apple-input h-[44px] px-3.5 ${
                  errors.editorial ? 'apple-input-error' : ''
                }`}
              />
              <FieldError id="error-editorial" message={errors.editorial} />
            </div>

            {/* 7. Any */}
            <div className="md:col-span-3">
              <label
                htmlFor="book-any"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>Any</span>
                <span className="text-[11.5px] font-normal text-[#86868B]">Opcional</span>
              </label>
              <input
                id="book-any"
                name="any"
                type="text"
                inputMode="numeric"
                value={formData.any}
                onChange={(event) => updateField('any', event.target.value)}
                placeholder="2025"
                aria-invalid={Boolean(errors.any)}
                aria-describedby={errors.any ? 'error-any' : undefined}
                className={`apple-input h-[44px] px-3.5 tabular-nums ${
                  errors.any ? 'apple-input-error' : ''
                }`}
              />
              <FieldError id="error-any" message={errors.any} />
            </div>

            {/* 8. Preu amb 4% IVA (paper) */}
            <div className="md:col-span-4">
              <label
                htmlFor="book-preu"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>Preu amb 4% IVA (paper)</span>
                <span className="text-[11.5px] font-normal text-[#86868B]">Opcional</span>
              </label>
              <div className="relative">
                <input
                  id="book-preu"
                  name="preu"
                  type="text"
                  inputMode="decimal"
                  value={formData.preu}
                  onChange={(event) => updateField('preu', event.target.value)}
                  placeholder="24,50"
                  aria-invalid={Boolean(errors.preu)}
                  aria-describedby={errors.preu ? 'error-preu' : undefined}
                  className={`apple-input h-[44px] pr-10 pl-3.5 tabular-nums ${
                    errors.preu ? 'apple-input-error' : ''
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[14px] font-medium text-[#6E6E73]"
                >
                  €
                </span>
              </div>
              <FieldError id="error-preu" message={errors.preu} />
            </div>

            {/* 9. Observacions */}
            <div className="md:col-span-12">
              <label
                htmlFor="book-observacions"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>Observacions</span>
                <span className="text-[11.5px] font-normal text-[#86868B]">Opcional</span>
              </label>
              <textarea
                id="book-observacions"
                name="observacions"
                rows={3}
                value={formData.observacions}
                onChange={(event) => updateField('observacions', event.target.value)}
                placeholder="Edició concreta, format, exemplar addicional o qualsevol anotació per al CRAI..."
                aria-invalid={Boolean(errors.observacions)}
                aria-describedby={errors.observacions ? 'error-observacions' : undefined}
                className={`apple-input min-h-[88px] resize-y px-3.5 py-2.5 ${
                  errors.observacions ? 'apple-input-error' : ''
                }`}
              />
              <FieldError id="error-observacions" message={errors.observacions} />
            </div>

            {/* 10. Docència / Recerca */}
            <div className="md:col-span-6">
              <fieldset
                aria-describedby={errors.docenciaRecerca ? 'error-docencia-recerca' : undefined}
              >
                <legend className="mb-2 flex items-center gap-2 text-[13px] font-medium text-[#1D1D1F]">
                  <span>Docència / Recerca</span>
                  <span className="rounded-full bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-medium text-[#0071E3]">
                    Obligatori
                  </span>
                </legend>
                <div
                  role="group"
                  aria-label="Docència / Recerca"
                  className={`grid w-full grid-cols-2 gap-1 rounded-full p-1 ${
                    errors.docenciaRecerca
                      ? 'bg-[#FFF5F5] ring-1 ring-[#D70015]'
                      : 'border border-black/[0.05] bg-[#F2F2F7]'
                  }`}
                >
                  {PURPOSE_OPTIONS.map((option) => {
                    const selected = formData.docenciaRecerca === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => updateField('docenciaRecerca', option)}
                        className={`cursor-pointer rounded-full px-4 py-2 text-[13.5px] font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] ${
                          selected
                            ? 'bg-[#0071E3] text-white shadow-[0_2px_8px_rgba(0,113,227,0.28)]'
                            : 'text-[#424245] hover:bg-white/70 hover:text-[#1D1D1F]'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                <FieldError id="error-docencia-recerca" message={errors.docenciaRecerca} />
              </fieldset>
            </div>

            {/* 11. Bibliografia bàsica */}
            <div className="md:col-span-6">
              <fieldset
                aria-describedby={
                  errors.bibliografiaBasica ? 'error-bibliografia-basica' : undefined
                }
              >
                <legend className="mb-2 flex items-center gap-2 text-[13px] font-medium text-[#1D1D1F]">
                  <span>Bibliografia bàsica</span>
                  <span className="rounded-full bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-medium text-[#0071E3]">
                    Obligatori
                  </span>
                </legend>
                <div
                  role="group"
                  aria-label="Bibliografia bàsica"
                  className={`grid w-full grid-cols-2 gap-1 rounded-full p-1 ${
                    errors.bibliografiaBasica
                      ? 'bg-[#FFF5F5] ring-1 ring-[#D70015]'
                      : 'border border-black/[0.05] bg-[#F2F2F7]'
                  }`}
                >
                  {BIBLIOGRAPHY_OPTIONS.map((option) => {
                    const selected = formData.bibliografiaBasica === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => updateField('bibliografiaBasica', option)}
                        className={`cursor-pointer rounded-full px-4 py-2 text-[13.5px] font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] ${
                          selected
                            ? 'bg-[#0071E3] text-white shadow-[0_2px_8px_rgba(0,113,227,0.28)]'
                            : 'text-[#424245] hover:bg-white/70 hover:text-[#1D1D1F]'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                <FieldError
                  id="error-bibliografia-basica"
                  message={errors.bibliografiaBasica}
                />
              </fieldset>
            </div>

            {/* 12. Ensenyament & 13. Assignatura (NOMÉS renderitzats quan Bibliografia bàsica === 'Sí') */}
            {formData.bibliografiaBasica === 'Sí' && (
              <>
                <div className="md:col-span-6">
                  <label
                    htmlFor="book-ensenyament"
                    className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
                  >
                    <span>Ensenyament</span>
                    <span className="rounded-full bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-medium text-[#0071E3]">
                      Obligatori
                    </span>
                  </label>
                  <input
                    id="book-ensenyament"
                    name="ensenyament"
                    type="text"
                    value={formData.ensenyament}
                    onChange={(event) => updateField('ensenyament', event.target.value)}
                    placeholder="p. ex. Grau en Enginyeria Informàtica"
                    aria-invalid={Boolean(errors.ensenyament)}
                    aria-describedby={errors.ensenyament ? 'error-ensenyament' : undefined}
                    className={`apple-input h-[44px] px-3.5 ${
                      errors.ensenyament ? 'apple-input-error' : ''
                    }`}
                  />
                  <FieldError id="error-ensenyament" message={errors.ensenyament} />
                </div>

                <div className="md:col-span-6">
                  <label
                    htmlFor="book-assignatura"
                    className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
                  >
                    <span>Assignatura</span>
                    <span className="rounded-full bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-medium text-[#0071E3]">
                      Obligatori
                    </span>
                  </label>
                  <input
                    id="book-assignatura"
                    name="assignatura"
                    type="text"
                    value={formData.assignatura}
                    onChange={(event) => updateField('assignatura', event.target.value)}
                    placeholder="p. ex. Estructura de Dades"
                    aria-invalid={Boolean(errors.assignatura)}
                    aria-describedby={errors.assignatura ? 'error-assignatura' : undefined}
                    className={`apple-input h-[44px] px-3.5 ${
                      errors.assignatura ? 'apple-input-error' : ''
                    }`}
                  />
                  <FieldError id="error-assignatura" message={errors.assignatura} />
                </div>
              </>
            )}
          </div>

          {hasFormErrors(errors) && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-[#FF3B30]/25 bg-[#FFF5F5] px-4 py-3 text-[13px] font-medium text-[#D70015]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Revisa els camps marcats en vermell abans de continuar.
              </span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-black/[0.06] pt-5 sm:flex-row sm:items-center sm:justify-end">
            {isEditing ? (
              <>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#D2D2D7] bg-white px-6 text-[14.5px] font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Cancel·lar edició</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0071E3] px-7 text-[14.5px] font-medium text-white shadow-[0_2px_10px_rgba(0,113,227,0.28)] transition-all hover:bg-[#0077ED] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3]"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Guardar canvis</span>
                </button>
              </>
            ) : (
              <button
                type="submit"
                className="inline-flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0071E3] px-7 text-[14.5px] font-medium text-white shadow-[0_2px_10px_rgba(0,113,227,0.28)] transition-all hover:bg-[#0077ED] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] sm:w-auto"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Afegir llibre</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
