import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { BookRequest, Priority } from '../types/book';

interface BookListProps {
  books: BookRequest[];
  editingBookId: string | null;
  onEditBook: (book: BookRequest) => void;
  onRequestDeleteBook: (book: BookRequest) => void;
}

const PRIORITY_BADGE_CLASSES: Record<Priority, string> = {
  Alta: 'bg-[#FFEBEB] text-[#C91C1C] border-[#FF3B30]/20',
  Mitjana: 'bg-[#FFF4E5] text-[#9A5B00] border-[#FF9500]/25',
  Baixa: 'bg-[#EEF7F0] text-[#1D6B33] border-[#34C759]/25',
};

function formatPriceDisplay(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const normalized = trimmed.replace(',', '.');
  const parsed = Number(normalized);
  if (Number.isFinite(parsed)) {
    return `${parsed.toFixed(2).replace('.', ',')} €`;
  }
  return `${trimmed} €`;
}

function matchesSearch(book: BookRequest, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;

  const haystack = [
    book.prioritat,
    book.titol,
    book.autor,
    book.isbn,
    book.editorial,
    book.any,
    book.enllac,
    book.observacions,
    book.docenciaRecerca,
    book.bibliografiaBasica,
    book.ensenyament,
    book.assignatura,
  ]
    .join(' ')
    .toLowerCase();

  return haystack.includes(needle);
}

function hasSecondaryDetails(book: BookRequest): boolean {
  return Boolean(
    book.editorial.trim() ||
      book.any.trim() ||
      book.preu.trim() ||
      book.enllac.trim() ||
      book.observacions.trim(),
  );
}

export function BookList({
  books,
  editingBookId,
  onEditBook,
  onRequestDeleteBook,
}: BookListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const showSearch = books.length >= 3;
  const activeQuery = showSearch ? searchQuery : '';
  const filteredBooks = books.filter((book) => matchesSearch(book, activeQuery));

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }

  return (
    <section
      aria-labelledby="book-list-title"
      className="mx-auto max-w-[980px] px-4 pb-6 sm:px-6 sm:pb-8 lg:px-8"
    >
      <div className="apple-card p-5 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-black/[0.06] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="book-list-title"
              className="text-[21px] font-semibold tracking-[-0.02em] text-[#1D1D1F] sm:text-[24px]"
            >
              Llibres a la sol·licitud
            </h2>
            <p className="mt-1 text-[14px] text-[#6E6E73]">
              Nombre total de llibres:{' '}
              <span className="font-semibold text-[#1D1D1F] tabular-nums">{books.length}</span>
            </p>
          </div>

          {showSearch && (
            <div className="relative w-full sm:w-80">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                aria-hidden="true"
              />
              <input
                id="book-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Cercar per títol, autor, ISBN..."
                aria-label="Cercar llibres a la sol·licitud"
                className="apple-input h-[40px] pr-9 pl-9 text-[14px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Netejar la cerca"
                  className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#6E6E73] transition-colors hover:bg-[#F2F2F7] hover:text-[#1D1D1F]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        {books.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F5F7] text-[#6E6E73]">
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-4 text-[16px] font-medium text-[#1D1D1F]">
              Encara no has afegit cap llibre
            </p>
            <p className="mt-1 max-w-md text-[14px] text-[#6E6E73]">
              Completa el formulari superior i prem «Afegir llibre» per incorporar els títols que
              necessites sol·licitar.
            </p>
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <p className="text-[15.5px] font-medium text-[#1D1D1F]">
              Cap llibre coincideix amb la cerca «{activeQuery.trim()}».
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 inline-flex h-[36px] cursor-pointer items-center justify-center rounded-full border border-[#D2D2D7] bg-white px-4 text-[13.5px] font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7]"
            >
              Netejar cerca
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="mt-5 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-black/[0.06] text-[11.5px] font-semibold tracking-[0.04em] text-[#6E6E73] uppercase">
                    <th scope="col" className="py-3 pr-3">
                      Prioritat
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Document
                    </th>
                    <th scope="col" className="px-3 py-3">
                      ISBN
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Finalitat
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Bibliografia bàsica
                    </th>
                    <th scope="col" className="py-3 pl-3 text-right">
                      Accions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05]">
                  {filteredBooks.map((book) => {
                    const isEditing = book.id === editingBookId;
                    const isExpanded = Boolean(expandedIds[book.id]);
                    const hasDetails = hasSecondaryDetails(book);
                    const priceText = formatPriceDisplay(book.preu);
                    const secondaryParts = [book.editorial, book.any, priceText].filter(
                      (item) => item.trim().length > 0,
                    );

                    return (
                      <tr
                        key={book.id}
                        className={`align-top transition-colors ${
                          isEditing ? 'bg-[#0071E3]/[0.04]' : 'hover:bg-[#F5F5F7]/55'
                        }`}
                      >
                        <td className="py-4 pr-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${PRIORITY_BADGE_CLASSES[book.prioritat]}`}
                          >
                            {book.prioritat}
                          </span>
                        </td>

                        <td className="px-3 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            {book.titol ? (
                              <span className="text-[14.5px] font-semibold text-[#1D1D1F]">
                                {book.titol}
                              </span>
                            ) : (
                              <span className="text-[14.5px] font-medium text-[#6E6E73] italic">
                                Sense títol (amb enllaç)
                              </span>
                            )}

                            {isEditing && (
                              <span className="rounded-full bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0071E3]">
                                En edició
                              </span>
                            )}
                          </div>

                          {book.autor && (
                            <p className="mt-0.5 text-[13.5px] text-[#424245]">{book.autor}</p>
                          )}

                          {(secondaryParts.length > 0 || book.enllac) && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-[#6E6E73]">
                              {secondaryParts.length > 0 && (
                                <span>{secondaryParts.join(' · ')}</span>
                              )}
                              {book.enllac && (
                                <a
                                  href={book.enllac}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-[#0071E3] hover:underline"
                                >
                                  <span>Enllaç</span>
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          )}

                          {hasDetails && (
                            <button
                              type="button"
                              onClick={() => toggleExpanded(book.id)}
                              aria-expanded={isExpanded}
                              className="mt-2 inline-flex cursor-pointer items-center gap-1 text-[12px] font-medium text-[#0071E3] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3]"
                            >
                              {isExpanded ? (
                                <>
                                  <span>Amagar detalls</span>
                                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                </>
                              ) : (
                                <>
                                  <span>Veure detalls</span>
                                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                </>
                              )}
                            </button>
                          )}

                          {isExpanded && (
                            <dl className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-xl border border-black/[0.05] bg-[#F5F5F7]/80 p-3 text-[12.5px]">
                              {book.editorial && (
                                <div className="flex gap-2">
                                  <dt className="font-medium text-[#6E6E73]">Editorial:</dt>
                                  <dd className="text-[#1D1D1F]">{book.editorial}</dd>
                                </div>
                              )}
                              {book.any && (
                                <div className="flex gap-2">
                                  <dt className="font-medium text-[#6E6E73]">Any:</dt>
                                  <dd className="text-[#1D1D1F] tabular-nums">{book.any}</dd>
                                </div>
                              )}
                              {priceText && (
                                <div className="flex gap-2">
                                  <dt className="font-medium text-[#6E6E73]">
                                    Preu amb 4% IVA:
                                  </dt>
                                  <dd className="text-[#1D1D1F] tabular-nums">{priceText}</dd>
                                </div>
                              )}
                              {book.enllac && (
                                <div className="flex gap-2">
                                  <dt className="shrink-0 font-medium text-[#6E6E73]">Enllaç:</dt>
                                  <dd className="min-w-0 break-all">
                                    <a
                                      href={book.enllac}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[#0071E3] hover:underline"
                                    >
                                      {book.enllac}
                                    </a>
                                  </dd>
                                </div>
                              )}
                              {book.observacions && (
                                <div className="flex gap-2">
                                  <dt className="shrink-0 font-medium text-[#6E6E73]">
                                    Observacions:
                                  </dt>
                                  <dd className="whitespace-pre-wrap text-[#1D1D1F]">
                                    {book.observacions}
                                  </dd>
                                </div>
                              )}
                            </dl>
                          )}
                        </td>

                        <td className="px-3 py-4 font-mono text-[12.5px] whitespace-nowrap text-[#424245]">
                          {book.isbn || '—'}
                        </td>

                        <td className="px-3 py-4 whitespace-nowrap">
                          <span className="inline-flex rounded-full bg-[#F5F5F7] px-2.5 py-0.5 text-[12.5px] font-medium text-[#1D1D1F]">
                            {book.docenciaRecerca}
                          </span>
                        </td>

                        <td className="px-3 py-4 text-[13px] text-[#1D1D1F]">
                          <span className="font-medium">{book.bibliografiaBasica}</span>
                          {book.bibliografiaBasica === 'Sí' && (
                            <div className="mt-1 space-y-0.5 text-[12px] text-[#6E6E73]">
                              <p>
                                <span className="font-medium text-[#424245]">Ensenyament:</span>{' '}
                                {book.ensenyament}
                              </p>
                              <p>
                                <span className="font-medium text-[#424245]">Assignatura:</span>{' '}
                                {book.assignatura}
                              </p>
                            </div>
                          )}
                        </td>

                        <td className="py-4 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onEditBook(book)}
                              className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D2D2D7] bg-white px-3.5 text-[12.5px] font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteBook(book)}
                              className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#FF3B30]/25 bg-[#FFF5F5] px-3.5 text-[12.5px] font-medium text-[#D70015] transition-colors hover:bg-[#FFEBEB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D70015]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Eliminar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="mt-5 space-y-3.5 md:hidden">
              {filteredBooks.map((book) => {
                const isEditing = book.id === editingBookId;
                const isExpanded = Boolean(expandedIds[book.id]);
                const hasDetails = hasSecondaryDetails(book);
                const priceText = formatPriceDisplay(book.preu);

                return (
                  <article
                    key={book.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isEditing
                        ? 'border-[#0071E3]/40 bg-[#0071E3]/[0.03]'
                        : 'border-black/[0.07] bg-[#FBFBFD]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${PRIORITY_BADGE_CLASSES[book.prioritat]}`}
                        >
                          {book.prioritat}
                        </span>
                        <span className="inline-flex rounded-full bg-white px-2.5 py-0.5 text-[12px] font-medium text-[#1D1D1F] ring-1 ring-black/[0.06]">
                          {book.docenciaRecerca}
                        </span>
                        {isEditing && (
                          <span className="rounded-full bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0071E3]">
                            En edició
                          </span>
                        )}
                      </div>

                      <span className="text-[12px] font-medium text-[#6E6E73]">
                        Bibliografia bàsica:{' '}
                        <strong className="text-[#1D1D1F]">{book.bibliografiaBasica}</strong>
                      </span>
                    </div>

                    <h3 className="mt-3 text-[16px] leading-[1.35] font-semibold text-[#1D1D1F]">
                      {book.titol || (
                        <span className="font-medium text-[#6E6E73] italic">
                          Sense títol (amb enllaç)
                        </span>
                      )}
                    </h3>

                    {book.autor && (
                      <p className="mt-0.5 text-[14px] text-[#424245]">{book.autor}</p>
                    )}

                    <div className="mt-2.5 space-y-1 text-[13px] text-[#6E6E73]">
                      {book.isbn && (
                        <p>
                          <span className="font-medium text-[#424245]">ISBN:</span>{' '}
                          <span className="font-mono text-[12.5px]">{book.isbn}</span>
                        </p>
                      )}
                      {book.bibliografiaBasica === 'Sí' && (
                        <>
                          <p>
                            <span className="font-medium text-[#424245]">Ensenyament:</span>{' '}
                            {book.ensenyament}
                          </p>
                          <p>
                            <span className="font-medium text-[#424245]">Assignatura:</span>{' '}
                            {book.assignatura}
                          </p>
                        </>
                      )}
                    </div>

                    {hasDetails && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => toggleExpanded(book.id)}
                          aria-expanded={isExpanded}
                          className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-medium text-[#0071E3] hover:underline"
                        >
                          {isExpanded ? (
                            <>
                              <span>Amagar detalls</span>
                              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              <span>Veure detalls</span>
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          )}
                        </button>

                        {isExpanded && (
                          <dl className="mt-2 space-y-1.5 rounded-xl border border-black/[0.05] bg-white p-3 text-[12.5px]">
                            {book.editorial && (
                              <div>
                                <dt className="inline font-medium text-[#6E6E73]">Editorial: </dt>
                                <dd className="inline text-[#1D1D1F]">{book.editorial}</dd>
                              </div>
                            )}
                            {book.any && (
                              <div>
                                <dt className="inline font-medium text-[#6E6E73]">Any: </dt>
                                <dd className="inline text-[#1D1D1F] tabular-nums">{book.any}</dd>
                              </div>
                            )}
                            {priceText && (
                              <div>
                                <dt className="inline font-medium text-[#6E6E73]">
                                  Preu amb 4% IVA:{' '}
                                </dt>
                                <dd className="inline text-[#1D1D1F] tabular-nums">{priceText}</dd>
                              </div>
                            )}
                            {book.enllac && (
                              <div className="break-all">
                                <dt className="inline font-medium text-[#6E6E73]">Enllaç: </dt>
                                <dd className="inline">
                                  <a
                                    href={book.enllac}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[#0071E3] hover:underline"
                                  >
                                    <span>{book.enllac}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  </a>
                                </dd>
                              </div>
                            )}
                            {book.observacions && (
                              <div>
                                <dt className="font-medium text-[#6E6E73]">Observacions:</dt>
                                <dd className="mt-0.5 whitespace-pre-wrap text-[#1D1D1F]">
                                  {book.observacions}
                                </dd>
                              </div>
                            )}
                          </dl>
                        )}
                      </div>
                    )}

                    <div className="mt-4 flex items-center gap-2 border-t border-black/[0.06] pt-3">
                      <button
                        type="button"
                        onClick={() => onEditBook(book)}
                        className="inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#D2D2D7] bg-white px-3 text-[13px] font-medium text-[#1D1D1F] transition-colors hover:bg-[#F5F5F7]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteBook(book)}
                        className="inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#FF3B30]/25 bg-[#FFF5F5] px-3 text-[13px] font-medium text-[#D70015] transition-colors hover:bg-[#FFEBEB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
