export type Priority = 'Alta' | 'Mitjana' | 'Baixa';
export type Purpose = 'Docència' | 'Recerca';
export type BasicBibliography = 'Sí' | 'No';

export interface BookRequest {
  id: string;
  prioritat: Priority;
  enllac: string;
  isbn: string;
  autor: string;
  titol: string;
  editorial: string;
  any: string;
  preu: string;
  observacions: string;
  docenciaRecerca: Purpose;
  bibliografiaBasica: BasicBibliography;
  ensenyament: string;
  assignatura: string;
}

export interface BookFormData {
  prioritat: Priority | '';
  enllac: string;
  isbn: string;
  autor: string;
  titol: string;
  editorial: string;
  any: string;
  preu: string;
  observacions: string;
  docenciaRecerca: Purpose | '';
  bibliografiaBasica: BasicBibliography | '';
  ensenyament: string;
  assignatura: string;
}

export type BookFormErrors = Partial<Record<keyof BookFormData, string>>;

export const EMPTY_BOOK_FORM: BookFormData = {
  prioritat: '',
  enllac: '',
  isbn: '',
  autor: '',
  titol: '',
  editorial: '',
  any: '',
  preu: '',
  observacions: '',
  docenciaRecerca: '',
  bibliografiaBasica: '',
  ensenyament: '',
  assignatura: '',
};
