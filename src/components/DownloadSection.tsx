import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
} from 'lucide-react';
import type { BookRequest } from '../types/book';
import { validateDownload } from '../utils/validation';
import { exportBooksToExcel } from '../services/excelExport';

interface DownloadSectionProps {
  requesterName: string;
  requestDate: Date;
  books: BookRequest[];
  onRequesterNameValidationFail: (errorMessage: string) => void;
}

function triggerBrowserDownload(bytes: Uint8Array, filename: string): void {
  const safeBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(safeBuffer).set(bytes);

  const blob = new Blob([safeBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function DownloadSection({
  requesterName,
  requestDate,
  books,
  onRequesterNameValidationFail,
}: DownloadSectionProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFilename, setLastFilename] = useState<string | null>(null);

  useEffect(() => {
    setErrorMessage(null);
    setLastFilename(null);
  }, [requesterName, books]);

  async function handleDownload() {
    if (isExporting) return;

    setLastFilename(null);
    const validation = validateDownload(requesterName, books);

    if (!validation.isValid) {
      if (validation.requesterNameError) {
        onRequesterNameValidationFail(validation.requesterNameError);
      }

      const messages = [validation.requesterNameError, validation.booksError].filter(
        (msg): msg is string => Boolean(msg),
      );
      setErrorMessage(messages.join(' '));
      return;
    }

    setErrorMessage(null);
    setIsExporting(true);

    try {
      const { filename, bytes } = await exportBooksToExcel({
        requesterName,
        requestDate,
        books,
      });
      triggerBrowserDownload(bytes, filename);
      setLastFilename(filename);
    } catch {
      setErrorMessage(
        "No s'ha pogut generar el fitxer Excel. Comprova les dades i torna-ho a provar.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  const bookCountSummary =
    books.length === 0
      ? 'Cap llibre afegit encara'
      : books.length === 1
        ? '1 llibre preparat per exportar'
        : `${books.length} llibres preparats per exportar`;

  return (
    <section
      aria-labelledby="download-section-title"
      className="mx-auto max-w-[980px] px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8"
    >
      <div className="apple-card p-5 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0071E3]/10 text-[#0071E3]"
              aria-hidden="true"
            >
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="download-section-title"
                className="text-[19px] font-semibold tracking-[-0.015em] text-[#1D1D1F]"
              >
                Exportar sol·licitud oficial
              </h2>
              <p className="mt-1 text-[14px] text-[#6E6E73]">
                {bookCountSummary} · Plantilla oficial CRAI Bellissens (.xlsx)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownload}
            disabled={isExporting}
            className="inline-flex h-[46px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0071E3] px-7 text-[15px] font-medium text-white shadow-[0_2px_12px_rgba(0,113,227,0.3)] transition-all hover:bg-[#0077ED] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] sm:w-auto"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Generant Excel...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Descarregar Excel</span>
              </>
            )}
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#FF3B30]/25 bg-[#FFF5F5] px-4 py-3 text-[13.5px] font-medium text-[#D70015]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{errorMessage}</span>
          </div>
        )}

        {lastFilename && !errorMessage && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#34C759]/30 bg-[#EEF9F0] px-4 py-3 text-[13.5px] font-medium text-[#1D6B33]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              Fitxer <strong className="font-semibold break-all">{lastFilename}</strong> descarregat
              correctament.
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
