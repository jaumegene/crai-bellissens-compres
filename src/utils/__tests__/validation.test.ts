import { describe, expect, it } from 'vitest';
import { EMPTY_BOOK_FORM, type BookFormData, type BookRequest } from '../../types/book';
import {
  buildExcelFilename,
  formatBasicBibliographyForExcel,
  formatDateDDMMYYYY,
  formatDateYYYYMMDD,
  hasFormErrors,
  isValidHttpUrl,
  parsePriceNumber,
  parseYearNumber,
  validateBookForm,
  validateDownload,
} from '../validation';

function makeValidBook(overrides: Partial<BookRequest> = {}): BookRequest {
  return {
    id: 'book-1',
    prioritat: 'Alta',
    enllac: '',
    isbn: '9788491819387',
    autor: 'Jaume Cabré',
    titol: 'Jo confesso',
    editorial: 'Proa',
    any: '2011',
    preu: '24,90',
    observacions: '',
    docenciaRecerca: 'Docència',
    bibliografiaBasica: 'No',
    ensenyament: '',
    assignatura: '',
    ...overrides,
  };
}

describe('validation utilities', () => {
  describe('date and filename helpers', () => {
    it('formats dates in DD/MM/AAAA and YYYYMMDD with zero padding', () => {
      const earlyDate = new Date(2026, 0, 5, 9, 30, 0);
      expect(formatDateDDMMYYYY(earlyDate)).toBe('05/01/2026');
      expect(formatDateYYYYMMDD(earlyDate)).toBe('20260105');

      const decDate = new Date(2026, 11, 13, 18, 0, 0);
      expect(formatDateDDMMYYYY(decDate)).toBe('13/12/2026');
      expect(formatDateYYYYMMDD(decDate)).toBe('20261213');
    });

    it('builds the expected CRAI Excel filename', () => {
      const date = new Date(2026, 11, 13);
      expect(buildExcelFilename(date)).toBe('Sollicitud_compra_llibres_CRAI_20261213.xlsx');
    });
  });

  describe('formatBasicBibliographyForExcel', () => {
    it('returns "No" when bibliografiaBasica is No', () => {
      expect(
        formatBasicBibliographyForExcel({
          bibliografiaBasica: 'No',
          ensenyament: 'Ignored',
          assignatura: 'Ignored',
        }),
      ).toBe('No');
    });

    it('formats Sí with trimmed Ensenyament and Assignatura', () => {
      expect(
        formatBasicBibliographyForExcel({
          bibliografiaBasica: 'Sí',
          ensenyament: '  Grau en Enginyeria Informàtica  ',
          assignatura: '  Sistemes Operatius ',
        }),
      ).toBe('Sí — Ensenyament: Grau en Enginyeria Informàtica — Assignatura: Sistemes Operatius');
    });
  });

  describe('isValidHttpUrl', () => {
    it('accepts valid http and https URLs with optional surrounding spaces', () => {
      expect(isValidHttpUrl('https://www.urv.cat/ca/')).toBe(true);
      expect(isValidHttpUrl('  http://example.com/book?id=42&lang=ca  ')).toBe(true);
    });

    it('rejects empty strings, non-http schemes, and malformed URLs', () => {
      expect(isValidHttpUrl('')).toBe(false);
      expect(isValidHttpUrl('   ')).toBe(false);
      expect(isValidHttpUrl('ftp://files.example.com/book.pdf')).toBe(false);
      expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
      expect(isValidHttpUrl('www.urv.cat')).toBe(false);
      expect(isValidHttpUrl('no és una url')).toBe(false);
    });
  });

  describe('parseYearNumber', () => {
    it('parses valid 4-digit years between 1000 and 2100', () => {
      expect(parseYearNumber('2024')).toBe(2024);
      expect(parseYearNumber(' 1999 ')).toBe(1999);
      expect(parseYearNumber('1000')).toBe(1000);
      expect(parseYearNumber('2100')).toBe(2100);
    });

    it('returns null for invalid or out-of-range years', () => {
      expect(parseYearNumber('')).toBeNull();
      expect(parseYearNumber('24')).toBeNull();
      expect(parseYearNumber('999')).toBeNull();
      expect(parseYearNumber('2101')).toBeNull();
      expect(parseYearNumber('202a')).toBeNull();
      expect(parseYearNumber('2024.0')).toBeNull();
    });
  });

  describe('parsePriceNumber', () => {
    it('parses comma or dot decimal prices with up to 2 decimal places', () => {
      expect(parsePriceNumber('24,50')).toBe(24.5);
      expect(parsePriceNumber('24.50')).toBe(24.5);
      expect(parsePriceNumber(' 120 ')).toBe(120);
      expect(parsePriceNumber('0')).toBe(0);
      expect(parsePriceNumber('19,9')).toBe(19.9);
    });

    it('returns null for negative, non-numeric, or over-precision values', () => {
      expect(parsePriceNumber('')).toBeNull();
      expect(parsePriceNumber('-10')).toBeNull();
      expect(parsePriceNumber('24,555')).toBeNull();
      expect(parsePriceNumber('24,50 €')).toBeNull();
      expect(parsePriceNumber('gratis')).toBeNull();
      expect(parsePriceNumber('12..5')).toBeNull();
    });
  });

  describe('validateBookForm & hasFormErrors', () => {
    it('reports Catalan field errors for an empty form', () => {
      const errors = validateBookForm(EMPTY_BOOK_FORM);
      expect(hasFormErrors(errors)).toBe(true);
      expect(errors.prioritat).toBe('Selecciona una prioritat.');
      expect(errors.titol).toBe("El títol és obligatori si no s'introdueix un enllaç.");
      expect(errors.docenciaRecerca).toBe('Selecciona Docència o Recerca.');
      expect(errors.bibliografiaBasica).toBe('Indica si és bibliografia bàsica.');
      expect(errors.enllac).toBeUndefined();
      expect(errors.any).toBeUndefined();
      expect(errors.preu).toBeUndefined();
      expect(errors.ensenyament).toBeUndefined();
      expect(errors.assignatura).toBeUndefined();
    });

    it('makes ISBN, Autor, Títol, Editorial and Any optional when a valid URL is provided', () => {
      const form: BookFormData = {
        ...EMPTY_BOOK_FORM,
        prioritat: 'Mitjana',
        enllac: 'https://www.editorial.cat/llibre/123',
        docenciaRecerca: 'Recerca',
        bibliografiaBasica: 'No',
      };
      const errors = validateBookForm(form);
      expect(hasFormErrors(errors)).toBe(false);
      expect(errors).toEqual({});
    });

    it('requires Títol when Enllaç is empty and accepts Títol without Enllaç', () => {
      const missingTitle: BookFormData = {
        ...EMPTY_BOOK_FORM,
        prioritat: 'Baixa',
        docenciaRecerca: 'Docència',
        bibliografiaBasica: 'No',
      };
      expect(validateBookForm(missingTitle).titol).toBe(
        "El títol és obligatori si no s'introdueix un enllaç.",
      );

      const withTitle: BookFormData = {
        ...missingTitle,
        titol: 'La plaça del Diamant',
      };
      expect(hasFormErrors(validateBookForm(withTitle))).toBe(false);
    });

    it('validates invalid URL, year, and price formats when provided', () => {
      const form: BookFormData = {
        ...EMPTY_BOOK_FORM,
        prioritat: 'Alta',
        enllac: 'notaurl',
        titol: 'Un títol',
        any: '99',
        preu: '12,345',
        docenciaRecerca: 'Docència',
        bibliografiaBasica: 'No',
      };
      const errors = validateBookForm(form);
      expect(errors.enllac).toBe('Introdueix un enllaç vàlid (començant per https:// o http://).');
      expect(errors.any).toBe('Introdueix un any vàlid de 4 xifres.');
      expect(errors.preu).toBe('Introdueix un preu numèric vàlid (p. ex. 24,50).');
    });

    it('dynamically requires Ensenyament and Assignatura only when Bibliografia bàsica is Sí', () => {
      const missingDetails: BookFormData = {
        ...EMPTY_BOOK_FORM,
        prioritat: 'Alta',
        titol: 'Algoritmes',
        docenciaRecerca: 'Docència',
        bibliografiaBasica: 'Sí',
        ensenyament: '   ',
        assignatura: '',
      };
      const errors = validateBookForm(missingDetails);
      expect(errors.ensenyament).toBe("Indica l'ensenyament.");
      expect(errors.assignatura).toBe("Indica l'assignatura.");

      const validWithDetails: BookFormData = {
        ...missingDetails,
        ensenyament: 'Grau en ADE',
        assignatura: 'Estadística',
      };
      expect(hasFormErrors(validateBookForm(validWithDetails))).toBe(false);
    });
  });

  describe('validateDownload', () => {
    it('requires both requester name and at least one book', () => {
      const result = validateDownload('   ', []);
      expect(result.isValid).toBe(false);
      expect(result.requesterNameError).toBe('Introdueix el nom de la persona sol·licitant.');
      expect(result.booksError).toBe("Afegeix almenys un llibre abans de descarregar l'Excel.");
    });

    it('reports only missing requester name when books exist', () => {
      const result = validateDownload('', [makeValidBook()]);
      expect(result.isValid).toBe(false);
      expect(result.requesterNameError).toBe('Introdueix el nom de la persona sol·licitant.');
      expect(result.booksError).toBeUndefined();
    });

    it('reports only missing books when requester name is provided', () => {
      const result = validateDownload('Marta Puig', []);
      expect(result.isValid).toBe(false);
      expect(result.requesterNameError).toBeUndefined();
      expect(result.booksError).toBe("Afegeix almenys un llibre abans de descarregar l'Excel.");
    });

    it('passes when requester name and at least one book are present', () => {
      const result = validateDownload('Marta Puig', [makeValidBook()]);
      expect(result).toEqual({ isValid: true });
    });
  });
});
