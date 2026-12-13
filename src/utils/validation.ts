import type { BookFormData, BookFormErrors, BookRequest } from '../types/book';

export function formatDateDDMMYYYY(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear()).padStart(4, '0');
  return `${day}/${month}/${year}`;
}

export function formatDateYYYYMMDD(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export function buildExcelFilename(date: Date): string {
  return `Sollicitud_compra_llibres_CRAI_${formatDateYYYYMMDD(date)}.xlsx`;
}

export function formatBasicBibliographyForExcel(
  book: Pick<BookRequest, 'bibliografiaBasica' | 'ensenyament' | 'assignatura'>,
): string {
  if (book.bibliografiaBasica === 'Sí') {
    return `Sí — Ensenyament: ${book.ensenyament.trim()} — Assignatura: ${book.assignatura.trim()}`;
  }
  return 'No';
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseYearNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d{4}$/.test(trimmed)) {
    return null;
  }
  const year = Number(trimmed);
  if (!Number.isInteger(year) || year < 1000 || year > 2100) {
    return null;
  }
  return year;
}

export function parsePriceNumber(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

export function validateBookForm(data: BookFormData): BookFormErrors {
  const errors: BookFormErrors = {};

  if (!data.prioritat) {
    errors.prioritat = 'Selecciona una prioritat.';
  }

  const trimmedLink = data.enllac.trim();
  if (trimmedLink !== '' && !isValidHttpUrl(trimmedLink)) {
    errors.enllac = 'Introdueix un enllaç vàlid (començant per https:// o http://).';
  }

  if (trimmedLink === '' && data.titol.trim() === '') {
    errors.titol = "El títol és obligatori si no s'introdueix un enllaç.";
  }

  if (data.any.trim() !== '' && parseYearNumber(data.any) === null) {
    errors.any = 'Introdueix un any vàlid de 4 xifres.';
  }

  if (data.preu.trim() !== '' && parsePriceNumber(data.preu) === null) {
    errors.preu = 'Introdueix un preu numèric vàlid (p. ex. 24,50).';
  }

  if (!data.docenciaRecerca) {
    errors.docenciaRecerca = 'Selecciona Docència o Recerca.';
  }

  if (!data.bibliografiaBasica) {
    errors.bibliografiaBasica = 'Indica si és bibliografia bàsica.';
  } else if (data.bibliografiaBasica === 'Sí') {
    if (data.ensenyament.trim() === '') {
      errors.ensenyament = "Indica l'ensenyament.";
    }
    if (data.assignatura.trim() === '') {
      errors.assignatura = "Indica l'assignatura.";
    }
  }

  return errors;
}

export function hasFormErrors(errors: BookFormErrors): boolean {
  return Object.values(errors).some((message) => Boolean(message));
}

export function validateDownload(
  requesterName: string,
  books: BookRequest[],
): { requesterNameError?: string; booksError?: string; isValid: boolean } {
  const requesterNameError =
    requesterName.trim() === '' ? 'Introdueix el nom de la persona sol·licitant.' : undefined;
  const booksError =
    books.length === 0 ? "Afegeix almenys un llibre abans de descarregar l'Excel." : undefined;

  return {
    ...(requesterNameError ? { requesterNameError } : {}),
    ...(booksError ? { booksError } : {}),
    isValid: !requesterNameError && !booksError,
  };
}
