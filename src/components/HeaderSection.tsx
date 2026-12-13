import type { RefObject } from 'react';
import { AlertCircle, BookOpen, Calendar, User } from 'lucide-react';
import { formatDateDDMMYYYY } from '../utils/validation';

interface HeaderSectionProps {
  requesterName: string;
  onRequesterNameChange: (value: string) => void;
  requesterNameError?: string;
  requesterInputRef: RefObject<HTMLInputElement | null>;
  requestDate: Date;
  bookCount: number;
}

export function HeaderSection({
  requesterName,
  onRequesterNameChange,
  requesterNameError,
  requesterInputRef,
  requestDate,
  bookCount,
}: HeaderSectionProps) {
  const formattedDate = formatDateDDMMYYYY(requestDate);
  const countLabel = bookCount === 1 ? '1 llibre' : `${bookCount} llibres`;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-[#F5F5F7]/80 backdrop-blur-xl supports-[backdrop-filter]:bg-[#F5F5F7]/75">
        <div className="mx-auto flex h-14 max-w-[980px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1D1D1F] text-white shadow-xs"
              aria-hidden="true"
            >
              <BookOpen className="h-3.5 w-3.5" />
            </span>
            <span className="truncate text-[13px] font-medium tracking-[-0.01em] text-[#1D1D1F]">
              CRAI Bellissens · Universitat Rovira i Virgili
            </span>
          </div>

          <div
            aria-live="polite"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black/[0.07] bg-white/90 px-3.5 py-1 text-[12px] font-semibold tracking-[-0.01em] text-[#1D1D1F] shadow-2xs tabular-nums"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                bookCount > 0 ? 'bg-[#0071E3]' : 'bg-[#86868B]/60'
              }`}
              aria-hidden="true"
            />
            <span>{countLabel}</span>
          </div>
        </div>
      </header>

      <section aria-labelledby="page-title" className="mx-auto max-w-[980px] px-4 pt-8 pb-6 sm:px-6 sm:pt-12 sm:pb-8 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-[12px] font-semibold tracking-[0.06em] text-[#0071E3] uppercase">
            Gestió d&apos;adquisicions
          </p>
          <h1
            id="page-title"
            className="mt-2 text-[32px] leading-[1.12] font-semibold tracking-[-0.028em] text-[#1D1D1F] sm:text-[42px]"
          >
            Sol·licitud de compra de llibres
          </h1>
          <p className="mt-3 text-[16px] leading-[1.5] text-[#6E6E73] sm:text-[17px]">
            Afegeix els llibres que vols sol·licitar per a docència o recerca i descarrega el
            full oficial del CRAI Bellissens en format Excel.
          </p>
        </div>

        <div className="apple-card mt-7 p-5 sm:p-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F]">
              Dades de la persona sol·licitant
            </h2>
            <span className="text-[12px] text-[#6E6E73]">
              Sessió temporal sense desament automàtic
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:gap-5">
            <div className="sm:col-span-8">
              <label
                htmlFor="requester-name"
                className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1D1D1F]"
              >
                <span>Nom de la persona sol·licitant</span>
                <span className="text-[11px] font-medium text-[#0071E3]">Obligatori per exportar</span>
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                  aria-hidden="true"
                />
                <input
                  ref={requesterInputRef}
                  id="requester-name"
                  name="requesterName"
                  type="text"
                  autoComplete="name"
                  value={requesterName}
                  onChange={(event) => onRequesterNameChange(event.target.value)}
                  placeholder="Nom i cognoms"
                  aria-invalid={Boolean(requesterNameError)}
                  aria-describedby={requesterNameError ? 'requester-name-error' : undefined}
                  className={`apple-input h-[44px] pr-3.5 pl-10 ${
                    requesterNameError ? 'apple-input-error' : ''
                  }`}
                />
              </div>
              {requesterNameError && (
                <p
                  id="requester-name-error"
                  role="alert"
                  className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium text-[#D70015]"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{requesterNameError}</span>
                </p>
              )}
            </div>

            <div className="sm:col-span-4">
              <span
                id="request-date-label"
                className="mb-1.5 block text-[13px] font-medium text-[#1D1D1F]"
              >
                Data de la sol·licitud
              </span>
              <div
                id="request-date"
                role="textbox"
                aria-readonly="true"
                aria-labelledby="request-date-label"
                className="flex h-[44px] items-center gap-2.5 rounded-xl border border-black/[0.08] bg-[#F5F5F7]/85 px-3.5 text-[15px] font-medium text-[#1D1D1F] tabular-nums"
              >
                <Calendar className="h-4 w-4 shrink-0 text-[#6E6E73]" aria-hidden="true" />
                <span>{formattedDate}</span>
                <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#6E6E73] ring-1 ring-black/[0.05]">
                  Avui
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
