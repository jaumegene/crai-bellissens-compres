import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookRequest } from '../../types/book';
import {
  exportBooksToExcel,
  generateExcelFromTemplate,
  TEMPLATE_PUBLIC_PATH,
} from '../excelExport';

const TEMPLATE_DISK_PATH = path.resolve(
  process.cwd(),
  'public/templates/plantilla-crai-bellissens.xlsx',
);

const UNMODIFIED_WHEN_HYPERLINKS = new Set<string>([
  'xl/sharedStrings.xml',
  'xl/worksheets/sheet1.xml',
  'xl/worksheets/_rels/sheet1.xml.rels',
]);

const MODIFIED_WITHOUT_HYPERLINKS = new Set<string>([
  'xl/sharedStrings.xml',
  'xl/worksheets/sheet1.xml',
]);

function loadTemplateBytes(): Uint8Array {
  return new Uint8Array(fs.readFileSync(TEMPLATE_DISK_PATH));
}

function assertWellFormedXml(xml: string, filename: string): Document {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  expect(parserError, `${filename} should be well-formed XML`).toBeNull();
  return doc;
}

function colRefToNumber(col: string): number {
  let num = 0;
  for (let i = 0; i < col.length; i += 1) {
    num = num * 26 + (col.charCodeAt(i) - 64);
  }
  return num;
}

function assertAscendingRowAndCellOrder(sheetDoc: Document): void {
  const rowNodes = Array.from(sheetDoc.getElementsByTagName('row'));
  let prevRow = 0;
  for (const rowNode of rowNodes) {
    const rowNum = Number(rowNode.getAttribute('r'));
    expect(Number.isInteger(rowNum)).toBe(true);
    expect(rowNum).toBeGreaterThan(prevRow);
    prevRow = rowNum;

    const cellNodes = Array.from(rowNode.getElementsByTagName('c'));
    let prevCol = 0;
    for (const cellNode of cellNodes) {
      const ref = cellNode.getAttribute('r') ?? '';
      const match = ref.match(/^([A-Z]+)(\d+)$/);
      expect(match).not.toBeNull();
      expect(Number(match![2])).toBe(rowNum);
      const colNum = colRefToNumber(match![1]);
      expect(colNum).toBeGreaterThan(prevCol);
      prevCol = colNum;
    }
  }
}

function makeBook(overrides: Partial<BookRequest> = {}): BookRequest {
  return {
    id: 'book-1',
    prioritat: 'Alta',
    enllac: 'https://www.casadellibro.com/llibre?id=1&lang=ca',
    isbn: '9788491819387',
    autor: 'Jaume Cabré',
    titol: 'Jo confesso',
    editorial: 'Proa',
    any: '2011',
    preu: '24,90',
    observacions: 'Edició rústica',
    docenciaRecerca: 'Docència',
    bibliografiaBasica: 'Sí',
    ensenyament: 'Filologia Catalana',
    assignatura: 'Literatura Contemporània',
    ...overrides,
  };
}

describe('excelExport service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generates a complete single-book workbook preserving all 32 non-target ZIP entries byte-for-byte', async () => {
    const templateBytes = loadTemplateBytes();
    expect(templateBytes.byteLength).toBe(154867);

    const requestDate = new Date(2026, 11, 13);
    const book = makeBook({
      observacions: 'Línia 1\nLínia 2 amb detall',
    });

    const outputBytes = await generateExcelFromTemplate(templateBytes, {
      requesterName: '  Dra. Montserrat Rovira  ',
      requestDate,
      books: [book],
    });

    const origZip = await JSZip.loadAsync(templateBytes);
    const outZip = await JSZip.loadAsync(outputBytes);

    const origEntries = Object.keys(origZip.files).filter((k) => !origZip.files[k].dir).sort();
    const outEntries = Object.keys(outZip.files).filter((k) => !outZip.files[k].dir).sort();

    expect(origEntries.length).toBe(35);
    expect(outEntries).toEqual(origEntries);
    expect(outEntries).toEqual(
      expect.arrayContaining([
        'xl/media/image1.png',
        'xl/drawings/drawing1.xml',
        'xl/comments1.xml',
        'xl/threadedComments/threadedComment1.xml',
        'xl/drawings/vmlDrawing1.vml',
        'xl/persons/person.xml',
        'xl/worksheets/sheet2.xml',
        'xl/worksheets/sheet3.xml',
        'xl/styles.xml',
        'xl/workbook.xml',
      ]),
    );

    for (const entryName of origEntries) {
      if (!UNMODIFIED_WHEN_HYPERLINKS.has(entryName)) {
        const origData = await origZip.file(entryName)!.async('uint8array');
        const outData = await outZip.file(entryName)!.async('uint8array');
        expect(outData, `${entryName} must be byte-identical`).toEqual(origData);
      }
    }

    const sharedStringsXml = await outZip.file('xl/sharedStrings.xml')!.async('string');
    const sheet1Xml = await outZip.file('xl/worksheets/sheet1.xml')!.async('string');
    const sheet1RelsXml = await outZip.file('xl/worksheets/_rels/sheet1.xml.rels')!.async('string');

    const sstDoc = assertWellFormedXml(sharedStringsXml, 'xl/sharedStrings.xml');
    const sheet1Doc = assertWellFormedXml(sheet1Xml, 'xl/worksheets/sheet1.xml');
    const relsDoc = assertWellFormedXml(sheet1RelsXml, 'xl/worksheets/_rels/sheet1.xml.rels');

    assertAscendingRowAndCellOrder(sheet1Doc);

    // Existing shared strings 0..55 preserved verbatim
    const origSharedStringsXml = await origZip.file('xl/sharedStrings.xml')!.async('string');
    const origFirstSi = origSharedStringsXml.slice(
      origSharedStringsXml.indexOf('<si>'),
      origSharedStringsXml.lastIndexOf('</sst>'),
    );
    const outFirstSi = sharedStringsXml.slice(
      sharedStringsXml.indexOf('<si>'),
      sharedStringsXml.lastIndexOf('</sst>'),
    );
    expect(outFirstSi.startsWith(origFirstSi)).toBe(true);

    const sstRoot = sstDoc.documentElement;
    const siCount = sstDoc.getElementsByTagName('si').length;
    expect(Number(sstRoot.getAttribute('uniqueCount'))).toBe(siCount);

    // Preserved template metadata in sheet1.xml
    expect(sheet1Xml).toContain('ySplit="9"');
    expect(sheet1Xml).toContain('hidden="1"');
    expect(sheet1Xml).toContain('J10:J732');
    expect(sheet1Xml).toContain('L10:L216');
    expect(sheet1Xml).toContain('M10:M1123');
    expect(sheet1Xml).toContain('O65:O163 O10:O56');

    // Hyperlink and relationship added starting at rId14
    const hyperlinks = Array.from(sheet1Doc.getElementsByTagName('hyperlink'));
    const b10Link = hyperlinks.find((node) => node.getAttribute('ref') === 'B10');
    expect(b10Link).toBeDefined();
    expect(b10Link!.getAttribute('r:id')).toBe('rId14');

    const relNodes = Array.from(relsDoc.getElementsByTagName('Relationship'));
    const rId14 = relNodes.find((node) => node.getAttribute('Id') === 'rId14');
    expect(rId14).toBeDefined();
    expect(rId14!.getAttribute('Target')).toBe(
      'https://www.casadellibro.com/llibre?id=1&lang=ca',
    );
    expect(rId14!.getAttribute('TargetMode')).toBe('External');

    // Verify A10 style switched from 120 to 29 and H10 uses currency style 78
    const allCells = Array.from(sheet1Doc.getElementsByTagName('c'));
    const a10Node = allCells.find((c) => c.getAttribute('r') === 'A10');
    const h10Node = allCells.find((c) => c.getAttribute('r') === 'H10');
    expect(a10Node?.getAttribute('s')).toBe('29');
    expect(h10Node?.getAttribute('s')).toBe('78');

    const workbookXml = await outZip.file('xl/workbook.xml')!.async('string');
    const stylesXml = await outZip.file('xl/styles.xml')!.async('string');
    expect(workbookXml).toContain('_xlnm.Print_Titles');
    expect(workbookXml).toContain('Peticions!$9:$9');
    expect(stylesXml).toContain('numFmtId="164"');

    // Independent read-back via SheetJS
    const workbook = XLSX.read(outputBytes, { type: 'array' });
    expect(workbook.SheetNames).toEqual(['Peticions', 'Desplegables', ' ']);

    const sheet = workbook.Sheets['Peticions'];
    expect(sheet['B5']?.v).toBe('Nom: Dra. Montserrat Rovira');
    expect(sheet['B6']?.v).toBe('Data: 13/12/2026');

    expect(sheet['A10']?.v).toBe('Alta');
    expect(sheet['B10']?.v).toBe('https://www.casadellibro.com/llibre?id=1&lang=ca');
    expect(sheet['C10']?.t).toBe('s');
    expect(sheet['C10']?.v).toBe('9788491819387');
    expect(sheet['D10']?.v).toBe('Jaume Cabré');
    expect(sheet['E10']?.v).toBe('Jo confesso');
    expect(sheet['F10']?.v).toBe('Proa');
    expect(sheet['G10']?.t).toBe('n');
    expect(sheet['G10']?.v).toBe(2011);
    expect(sheet['H10']?.t).toBe('n');
    expect(sheet['H10']?.v).toBe(24.9);
    expect(sheet['I10']?.v).toBe('Línia 1\nLínia 2 amb detall');
    expect(sheet['J10']?.v).toBe('Docència');
    expect(sheet['K10']?.v).toBe(
      'Sí — Ensenyament: Filologia Catalana — Assignatura: Literatura Contemporània',
    );

    // Columns L..AA in row 10 must be empty
    for (const col of ['L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'AA']) {
      expect(sheet[`${col}10`]).toBeUndefined();
    }

    // Leftover template sample values must be completely cleared
    expect(sheet['J13']).toBeUndefined();
    expect(sheet['J14']).toBeUndefined();
    expect(sheet['B273']).toBeUndefined();
  });

  it('handles multiple books, XML special chars, Catalan diacritics, ISBN string preservation, URL-only rows, and Bibliografia bàsica No', async () => {
    const templateBytes = loadTemplateBytes();
    const requestDate = new Date(2026, 0, 5);

    const books: BookRequest[] = [
      // Book 1: URL-only (optional title/author/isbn/editorial/year/price omitted) + Bibliografia bàsica No
      makeBook({
        id: '1',
        prioritat: 'Mitjana',
        enllac: 'https://exemple.cat/item?x=1&y="2"',
        isbn: '',
        autor: '',
        titol: '',
        editorial: '',
        any: '',
        preu: '',
        observacions: '',
        docenciaRecerca: 'Recerca',
        bibliografiaBasica: 'No',
        ensenyament: '',
        assignatura: '',
      }),
      // Book 2: XML special chars + Catalan diacritics + leading-zero ISBN + illegal XML control char + price 0
      makeBook({
        id: '2',
        prioritat: 'Baixa',
        enllac: '',
        isbn: '0123456789012',
        autor: "O'Connor & Co. <Dept.>",
        titol: 'Col·lecció d\'Estudis "Àgils" i ï/ü/ç/é/ò\u0007',
        editorial: 'Edicions 62 & Associats',
        any: '2025',
        preu: '0',
        observacions: "Preu < 10 € & 'sense IVA'",
        docenciaRecerca: 'Docència',
        bibliografiaBasica: 'Sí',
        ensenyament: 'Economia',
        assignatura: 'Macroeconomia I',
      }),
    ];

    const outputBytes = await generateExcelFromTemplate(templateBytes, {
      requesterName: "Pere d'Alòs & Puig",
      requestDate,
      books,
    });

    const outZip = await JSZip.loadAsync(outputBytes);
    const sharedStringsXml = await outZip.file('xl/sharedStrings.xml')!.async('string');
    const sheet1Xml = await outZip.file('xl/worksheets/sheet1.xml')!.async('string');
    const sheet1RelsXml = await outZip.file('xl/worksheets/_rels/sheet1.xml.rels')!.async('string');

    assertWellFormedXml(sharedStringsXml, 'xl/sharedStrings.xml');
    const sheet1Doc = assertWellFormedXml(sheet1Xml, 'xl/worksheets/sheet1.xml');
    assertWellFormedXml(sheet1RelsXml, 'xl/worksheets/_rels/sheet1.xml.rels');
    assertAscendingRowAndCellOrder(sheet1Doc);

    // Reuses existing Docència (29) and Recerca (33) instead of duplicating them
    const j10Val = Array.from(sheet1Doc.getElementsByTagName('c'))
      .find((c) => c.getAttribute('r') === 'J10')
      ?.getElementsByTagName('v')[0]?.textContent;
    const j11Val = Array.from(sheet1Doc.getElementsByTagName('c'))
      .find((c) => c.getAttribute('r') === 'J11')
      ?.getElementsByTagName('v')[0]?.textContent;
    expect(j10Val).toBe('33');
    expect(j11Val).toBe('29');

    const workbook = XLSX.read(outputBytes, { type: 'array' });
    const sheet = workbook.Sheets['Peticions'];

    expect(sheet['B5']?.v).toBe("Nom: Pere d'Alòs & Puig");
    expect(sheet['B6']?.v).toBe('Data: 05/01/2026');

    // Row 10 (URL-only)
    expect(sheet['A10']?.v).toBe('Mitjana');
    expect(sheet['B10']?.v).toBe('https://exemple.cat/item?x=1&y="2"');
    expect(sheet['C10']).toBeUndefined();
    expect(sheet['D10']).toBeUndefined();
    expect(sheet['E10']).toBeUndefined();
    expect(sheet['F10']).toBeUndefined();
    expect(sheet['G10']).toBeUndefined();
    expect(sheet['H10']).toBeUndefined();
    expect(sheet['I10']).toBeUndefined();
    expect(sheet['J10']?.v).toBe('Recerca');
    expect(sheet['K10']?.v).toBe('No');

    // Row 11 (XML special chars, Catalan diacritics, leading-zero ISBN as string, numeric 0 price)
    expect(sheet['A11']?.v).toBe('Baixa');
    expect(sheet['B11']).toBeUndefined();
    expect(sheet['C11']?.t).toBe('s');
    expect(sheet['C11']?.v).toBe('0123456789012');
    expect(sheet['D11']?.v).toBe("O'Connor & Co. <Dept.>");
    expect(sheet['E11']?.v).toBe('Col·lecció d\'Estudis "Àgils" i ï/ü/ç/é/ò');
    expect(sheet['F11']?.v).toBe('Edicions 62 & Associats');
    expect(sheet['G11']?.t).toBe('n');
    expect(sheet['G11']?.v).toBe(2025);
    expect(sheet['H11']?.t).toBe('n');
    expect(sheet['H11']?.v).toBe(0);
    expect(sheet['I11']?.v).toBe("Preu < 10 € & 'sense IVA'");
    expect(sheet['J11']?.v).toBe('Docència');
    expect(sheet['K11']?.v).toBe('Sí — Ensenyament: Economia — Assignatura: Macroeconomia I');
  });

  it('leaves xl/worksheets/_rels/sheet1.xml.rels byte-identical when no books have valid URLs', async () => {
    const templateBytes = loadTemplateBytes();
    const book = makeBook({ enllac: '' });

    const outputBytes = await generateExcelFromTemplate(templateBytes, {
      requesterName: 'Joan Martí',
      requestDate: new Date(2026, 4, 20),
      books: [book],
    });

    const origZip = await JSZip.loadAsync(templateBytes);
    const outZip = await JSZip.loadAsync(outputBytes);

    for (const entryName of Object.keys(origZip.files)) {
      if (!origZip.files[entryName].dir && !MODIFIED_WITHOUT_HYPERLINKS.has(entryName)) {
        const origData = await origZip.file(entryName)!.async('uint8array');
        const outData = await outZip.file(entryName)!.async('uint8array');
        expect(outData, `${entryName} should be byte-identical`).toEqual(origData);
      }
    }
  });

  it('expands rows cleanly past row 44 (50 books including rows 14..22 and 45..59)', async () => {
    const templateBytes = loadTemplateBytes();
    const books: BookRequest[] = Array.from({ length: 50 }, (_, idx) =>
      makeBook({
        id: `book-${idx + 1}`,
        prioritat: idx % 3 === 0 ? 'Alta' : idx % 3 === 1 ? 'Mitjana' : 'Baixa',
        enllac: idx % 2 === 0 ? `https://example.org/book/${idx + 1}` : '',
        isbn: `978840000${String(idx + 1).padStart(4, '0')}`,
        autor: `Autor ${idx + 1}`,
        titol: `Títol del llibre ${idx + 1}`,
        editorial: `Editorial ${idx + 1}`,
        any: String(2000 + (idx % 26)),
        preu: `${15 + idx},50`,
        observacions: `Obs ${idx + 1}`,
        docenciaRecerca: idx % 2 === 0 ? 'Docència' : 'Recerca',
        bibliografiaBasica: idx % 5 === 0 ? 'Sí' : 'No',
        ensenyament: idx % 5 === 0 ? `Grau ${idx + 1}` : '',
        assignatura: idx % 5 === 0 ? `Assignatura ${idx + 1}` : '',
      }),
    );

    const outputBytes = await generateExcelFromTemplate(templateBytes, {
      requesterName: 'Coordinació Acadèmica',
      requestDate: new Date(2026, 8, 1),
      books,
    });

    const outZip = await JSZip.loadAsync(outputBytes);
    const sheet1Xml = await outZip.file('xl/worksheets/sheet1.xml')!.async('string');
    const sharedStringsXml = await outZip.file('xl/sharedStrings.xml')!.async('string');
    const sheet1RelsXml = await outZip.file('xl/worksheets/_rels/sheet1.xml.rels')!.async('string');

    assertWellFormedXml(sharedStringsXml, 'xl/sharedStrings.xml');
    const sheet1Doc = assertWellFormedXml(sheet1Xml, 'xl/worksheets/sheet1.xml');
    assertWellFormedXml(sheet1RelsXml, 'xl/worksheets/_rels/sheet1.xml.rels');
    assertAscendingRowAndCellOrder(sheet1Doc);

    // Check row 45 uses canonical expanded row height & styles
    const row45 = Array.from(sheet1Doc.getElementsByTagName('row')).find(
      (r) => r.getAttribute('r') === '45',
    );
    expect(row45?.getAttribute('ht')).toBe('40.5');
    expect(row45?.getAttribute('s')).toBe('12');

    // Read back all 50 rows (rows 10..59) via SheetJS
    const workbook = XLSX.read(outputBytes, { type: 'array' });
    const sheet = workbook.Sheets['Peticions'];

    for (let i = 0; i < 50; i += 1) {
      const r = 10 + i;
      expect(sheet[`A${r}`]?.v).toBe(books[i].prioritat);
      if (books[i].enllac) {
        expect(sheet[`B${r}`]?.v).toBe(books[i].enllac);
      } else {
        expect(sheet[`B${r}`]).toBeUndefined();
      }
      expect(sheet[`C${r}`]?.t).toBe('s');
      expect(sheet[`C${r}`]?.v).toBe(books[i].isbn);
      expect(sheet[`D${r}`]?.v).toBe(books[i].autor);
      expect(sheet[`E${r}`]?.v).toBe(books[i].titol);
      expect(sheet[`F${r}`]?.v).toBe(books[i].editorial);
      expect(sheet[`G${r}`]?.t).toBe('n');
      expect(sheet[`G${r}`]?.v).toBe(Number(books[i].any));
      expect(sheet[`H${r}`]?.t).toBe('n');
      expect(sheet[`H${r}`]?.v).toBe(15 + i + 0.5);
      expect(sheet[`I${r}`]?.v).toBe(books[i].observacions);
      expect(sheet[`J${r}`]?.v).toBe(books[i].docenciaRecerca);
      expect(sheet[`L${r}`]).toBeUndefined();
      expect(sheet[`AA${r}`]).toBeUndefined();
    }

    // Leftover B273 cleared
    expect(sheet['B273']).toBeUndefined();
  });

  it('updates x14 dataValidation sqref past row 732 and dimension past row 1328 when exceeding template bounds', async () => {
    const templateBytes = loadTemplateBytes();
    const books: BookRequest[] = Array.from({ length: 1325 }, (_, idx) =>
      makeBook({
        id: `bulk-${idx + 1}`,
        enllac: '',
        isbn: `978000000${String(idx + 1).padStart(4, '0')}`,
        autor: 'Autor Comú',
        titol: `Llibre ${idx + 1}`,
        editorial: 'Editorial Comuna',
        any: '2026',
        preu: '10',
        observacions: '',
        docenciaRecerca: 'Docència',
        bibliografiaBasica: 'No',
        ensenyament: '',
        assignatura: '',
      }),
    );

    const outputBytes = await generateExcelFromTemplate(templateBytes, {
      requesterName: 'Test Massiu',
      requestDate: new Date(2026, 11, 13),
      books,
    });

    const outZip = await JSZip.loadAsync(outputBytes);
    const sheet1Xml = await outZip.file('xl/worksheets/sheet1.xml')!.async('string');
    const sharedStringsXml = await outZip.file('xl/sharedStrings.xml')!.async('string');

    assertWellFormedXml(sharedStringsXml, 'xl/sharedStrings.xml');
    const sheet1Doc = assertWellFormedXml(sheet1Xml, 'xl/worksheets/sheet1.xml');

    const lastRow = 9 + 1325; // 1334
    expect(sheet1Xml).toContain(`<dimension ref="A1:AH${lastRow}"/>`);
    expect(sheet1Xml).toContain(`J10:J${lastRow}`);
    expect(sheet1Xml).not.toContain('J10:J732');

    const row1334 = Array.from(sheet1Doc.getElementsByTagName('row')).find(
      (r) => r.getAttribute('r') === String(lastRow),
    );
    expect(row1334).toBeDefined();

    const workbook = XLSX.read(outputBytes, { type: 'array' });
    const sheet = workbook.Sheets['Peticions'];
    expect(sheet[`E${lastRow}`]?.v).toBe('Llibre 1325');
  });

  it('exportBooksToExcel fetches TEMPLATE_PUBLIC_PATH and returns filename + valid bytes', async () => {
    const templateBytes = loadTemplateBytes();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => templateBytes.buffer.slice(0),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await exportBooksToExcel({
      requesterName: 'Anna Soler',
      requestDate: new Date(2026, 11, 13),
      books: [makeBook({ enllac: '' })],
    });

    expect(fetchMock).toHaveBeenCalledWith(TEMPLATE_PUBLIC_PATH);
    expect(result.filename).toBe('Sollicitud_compra_llibres_CRAI_20261213.xlsx');

    const workbook = XLSX.read(result.bytes, { type: 'array' });
    expect(workbook.Sheets['Peticions']['B5']?.v).toBe('Nom: Anna Soler');
    expect(workbook.Sheets['Peticions']['E10']?.v).toBe('Jo confesso');
  });

  it('exportBooksToExcel throws a clear Catalan error if template fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      }),
    );

    await expect(
      exportBooksToExcel({
        requesterName: 'Anna Soler',
        requestDate: new Date(2026, 11, 13),
        books: [makeBook()],
      }),
    ).rejects.toThrow("No s'ha pogut carregar la plantilla oficial");
  });
});
