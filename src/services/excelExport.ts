import JSZip from 'jszip';
import type { BookRequest } from '../types/book';
import {
  buildExcelFilename,
  formatBasicBibliographyForExcel,
  formatDateDDMMYYYY,
  isValidHttpUrl,
  parsePriceNumber,
  parseYearNumber,
} from '../utils/validation';

export const TEMPLATE_PUBLIC_PATH = './templates/plantilla-crai-bellissens.xlsx';

export interface ExcelExportOptions {
  requesterName: string;
  requestDate: Date;
  books: BookRequest[];
}

interface XmlElementSlice {
  raw: string;
  openTag: string;
  inner: string;
  isSelfClosing: boolean;
  start: number;
  end: number;
}

const CANONICAL_EXPANDED_ROW_CELLS: ReadonlyArray<readonly [string, number]> = [
  ['A', 29],
  ['B', 74],
  ['C', 75],
  ['D', 76],
  ['E', 77],
  ['F', 76],
  ['G', 76],
  ['H', 78],
  ['I', 79],
  ['J', 76],
  ['K', 76],
  ['L', 76],
  ['M', 76],
  ['N', 76],
  ['O', 76],
  ['P', 76],
  ['Q', 76],
  ['R', 77],
  ['S', 76],
  ['T', 77],
  ['U', 76],
  ['V', 76],
  ['W', 76],
  ['X', 76],
  ['Y', 11],
  ['Z', 11],
];

const BOOK_COLUMN_STYLES: Readonly<Record<string, number>> = {
  A: 29,
  B: 74,
  C: 75,
  D: 76,
  E: 77,
  F: 76,
  G: 76,
  H: 78,
  I: 79,
  J: 76,
  K: 76,
};

function stripIllegalXmlChars(value: string): string {
  // Strip XML 1.0 disallowed control chars and non-characters while keeping \t, \n, \r.
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

function escapeXml(value: string): string {
  return stripIllegalXmlChars(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeXmlEntities(value: string): string {
  return value.replace(/&(?:amp|lt|gt|quot|apos|#x[0-9a-fA-F]+|#\d+);/g, (entity) => {
    switch (entity) {
      case '&amp;':
        return '&';
      case '&lt;':
        return '<';
      case '&gt;':
        return '>';
      case '&quot;':
        return '"';
      case '&apos;':
        return "'";
      default: {
        if (entity.startsWith('&#x')) {
          const codePoint = Number.parseInt(entity.slice(3, -1), 16);
          return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : entity;
        }
        const codePoint = Number.parseInt(entity.slice(2, -1), 10);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : entity;
      }
    }
  });
}

function findTagEnd(xml: string, startIndex: number): number {
  let quote: '"' | "'" | null = null;
  for (let i = startIndex; i < xml.length; i += 1) {
    const ch = xml[i];
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  throw new Error(`Malformed XML: unclosed tag starting at index ${startIndex}.`);
}

function splitTopLevelElements(content: string, tagName: string): XmlElementSlice[] {
  const results: XmlElementSlice[] = [];
  const openPrefix = `<${tagName}`;
  const closeTag = `</${tagName}>`;
  let cursor = 0;

  while (cursor < content.length) {
    const idx = content.indexOf(openPrefix, cursor);
    if (idx === -1) {
      break;
    }

    const afterName = content[idx + openPrefix.length];
    if (afterName !== ' ' && afterName !== '\t' && afterName !== '\r' && afterName !== '\n' && afterName !== '>' && afterName !== '/') {
      cursor = idx + openPrefix.length;
      continue;
    }

    const gtIdx = findTagEnd(content, idx + openPrefix.length);
    const openTag = content.slice(idx, gtIdx + 1);
    const isSelfClosing = content[gtIdx - 1] === '/';

    if (isSelfClosing) {
      results.push({
        raw: openTag,
        openTag,
        inner: '',
        isSelfClosing: true,
        start: idx,
        end: gtIdx + 1,
      });
      cursor = gtIdx + 1;
    } else {
      const closeIdx = content.indexOf(closeTag, gtIdx + 1);
      if (closeIdx === -1) {
        throw new Error(`Malformed XML: missing closing </${tagName}>.`);
      }
      const end = closeIdx + closeTag.length;
      results.push({
        raw: content.slice(idx, end),
        openTag,
        inner: content.slice(gtIdx + 1, closeIdx),
        isSelfClosing: false,
        start: idx,
        end,
      });
      cursor = end;
    }
  }

  return results;
}

function getAttr(openTag: string, attrName: string): string | null {
  const regex = new RegExp(`\\s${attrName}="([^"]*)"`);
  const match = openTag.match(regex);
  return match ? match[1] : null;
}

function colNameToNumber(col: string): number {
  let num = 0;
  for (let i = 0; i < col.length; i += 1) {
    num = num * 26 + (col.charCodeAt(i) - 64);
  }
  return num;
}

function splitCellRef(ref: string): { col: string; row: number } {
  const match = ref.match(/^([A-Z]+)(\d+)$/);
  if (!match) {
    throw new Error(`Invalid cell reference: ${ref}`);
  }
  return { col: match[1], row: Number(match[2]) };
}

class SharedStringTable {
  private readonly xmlPrefix: string;
  private readonly sstOpenTag: string;
  private readonly existingRawInner: string;
  private readonly existingCount: number;
  private readonly stringToIndex = new Map<string, number>();
  private readonly appendedEntries: string[] = [];

  constructor(sharedStringsXml: string) {
    const sstStart = sharedStringsXml.indexOf('<sst');
    if (sstStart === -1) {
      throw new Error('Invalid sharedStrings.xml: missing <sst>.');
    }
    const sstTagEnd = findTagEnd(sharedStringsXml, sstStart);
    const sstClose = sharedStringsXml.lastIndexOf('</sst>');
    if (sstClose === -1) {
      throw new Error('Invalid sharedStrings.xml: missing </sst>.');
    }

    this.xmlPrefix = sharedStringsXml.slice(0, sstStart);
    this.sstOpenTag = sharedStringsXml.slice(sstStart, sstTagEnd + 1);
    this.existingRawInner = sharedStringsXml.slice(sstTagEnd + 1, sstClose);

    const existingItems = splitTopLevelElements(this.existingRawInner, 'si');
    this.existingCount = existingItems.length;

    existingItems.forEach((item, index) => {
      const simpleTextMatch = item.inner.match(/^<t(?:\s+xml:space="preserve")?>([\s\S]*)<\/t>$/);
      if (simpleTextMatch) {
        const decoded = decodeXmlEntities(simpleTextMatch[1]);
        if (!this.stringToIndex.has(decoded)) {
          this.stringToIndex.set(decoded, index);
        }
      }
    });
  }

  intern(rawText: string): number {
    const clean = stripIllegalXmlChars(rawText);
    const existing = this.stringToIndex.get(clean);
    if (existing !== undefined) {
      return existing;
    }

    const nextIndex = this.existingCount + this.appendedEntries.length;
    this.stringToIndex.set(clean, nextIndex);
    this.appendedEntries.push(`<si><t xml:space="preserve">${escapeXml(clean)}</t></si>`);
    return nextIndex;
  }

  serialize(totalStringCellRefs: number): string {
    const uniqueCount = this.existingCount + this.appendedEntries.length;
    let updatedOpenTag = this.sstOpenTag;

    if (/\bcount="\d+"/.test(updatedOpenTag)) {
      updatedOpenTag = updatedOpenTag.replace(/\bcount="\d+"/, `count="${totalStringCellRefs}"`);
    } else {
      updatedOpenTag = updatedOpenTag.replace(/>$/, ` count="${totalStringCellRefs}">`);
    }

    if (/\buniqueCount="\d+"/.test(updatedOpenTag)) {
      updatedOpenTag = updatedOpenTag.replace(/\buniqueCount="\d+"/, `uniqueCount="${uniqueCount}"`);
    } else {
      updatedOpenTag = updatedOpenTag.replace(/>$/, ` uniqueCount="${uniqueCount}">`);
    }

    return `${this.xmlPrefix}${updatedOpenTag}${this.existingRawInner}${this.appendedEntries.join('')}</sst>`;
  }
}

function buildClearedCellXml(cell: XmlElementSlice, rowNumber: number): { col: string; xml: string } {
  const ref = getAttr(cell.openTag, 'r');
  if (!ref) {
    throw new Error(`Cell missing r attribute in row ${rowNumber}.`);
  }
  const { col } = splitCellRef(ref);
  let style = getAttr(cell.openTag, 's');
  if (rowNumber === 10 && col === 'A' && style === '120') {
    style = '29';
  }
  const styleAttr = style !== null ? ` s="${style}"` : '';
  return { col, xml: `<c r="${ref}"${styleAttr}/>` };
}

function buildStringCellXml(ref: string, style: number, sharedStringIndex: number): string {
  return `<c r="${ref}" s="${style}" t="s"><v>${sharedStringIndex}</v></c>`;
}

function buildEmptyCellXml(ref: string, style: number): string {
  return `<c r="${ref}" s="${style}"/>`;
}

function buildNumericCellXml(ref: string, style: number, numericValue: number): string {
  return `<c r="${ref}" s="${style}"><v>${numericValue}</v></c>`;
}

function buildBookCellsMap(
  book: BookRequest,
  rowNumber: number,
  sst: SharedStringTable,
): Map<string, string> {
  const cells = new Map<string, string>();

  // A: PRIORITAT
  const priorityText = book.prioritat.trim();
  cells.set(
    'A',
    priorityText
      ? buildStringCellXml(`A${rowNumber}`, BOOK_COLUMN_STYLES.A, sst.intern(priorityText))
      : buildEmptyCellXml(`A${rowNumber}`, BOOK_COLUMN_STYLES.A),
  );

  // B: ENLLAÇ
  const linkText = book.enllac.trim();
  cells.set(
    'B',
    linkText
      ? buildStringCellXml(`B${rowNumber}`, BOOK_COLUMN_STYLES.B, sst.intern(linkText))
      : buildEmptyCellXml(`B${rowNumber}`, BOOK_COLUMN_STYLES.B),
  );

  // C: ISBN (always string, never numeric)
  const isbnText = book.isbn.trim();
  cells.set(
    'C',
    isbnText
      ? buildStringCellXml(`C${rowNumber}`, BOOK_COLUMN_STYLES.C, sst.intern(isbnText))
      : buildEmptyCellXml(`C${rowNumber}`, BOOK_COLUMN_STYLES.C),
  );

  // D: AUTOR
  const autorText = book.autor.trim();
  cells.set(
    'D',
    autorText
      ? buildStringCellXml(`D${rowNumber}`, BOOK_COLUMN_STYLES.D, sst.intern(autorText))
      : buildEmptyCellXml(`D${rowNumber}`, BOOK_COLUMN_STYLES.D),
  );

  // E: TÍTOL
  const titolText = book.titol.trim();
  cells.set(
    'E',
    titolText
      ? buildStringCellXml(`E${rowNumber}`, BOOK_COLUMN_STYLES.E, sst.intern(titolText))
      : buildEmptyCellXml(`E${rowNumber}`, BOOK_COLUMN_STYLES.E),
  );

  // F: EDITORIAL
  const editorialText = book.editorial.trim();
  cells.set(
    'F',
    editorialText
      ? buildStringCellXml(`F${rowNumber}`, BOOK_COLUMN_STYLES.F, sst.intern(editorialText))
      : buildEmptyCellXml(`F${rowNumber}`, BOOK_COLUMN_STYLES.F),
  );

  // G: ANY
  const yearNum = parseYearNumber(book.any);
  cells.set(
    'G',
    yearNum !== null
      ? buildNumericCellXml(`G${rowNumber}`, BOOK_COLUMN_STYLES.G, yearNum)
      : buildEmptyCellXml(`G${rowNumber}`, BOOK_COLUMN_STYLES.G),
  );

  // H: PREU AMB 4% IVA (paper)
  const priceNum = parsePriceNumber(book.preu);
  cells.set(
    'H',
    priceNum !== null
      ? buildNumericCellXml(`H${rowNumber}`, BOOK_COLUMN_STYLES.H, priceNum)
      : buildEmptyCellXml(`H${rowNumber}`, BOOK_COLUMN_STYLES.H),
  );

  // I: OBSERVACIONS
  const obsText = book.observacions.trim();
  cells.set(
    'I',
    obsText
      ? buildStringCellXml(`I${rowNumber}`, BOOK_COLUMN_STYLES.I, sst.intern(obsText))
      : buildEmptyCellXml(`I${rowNumber}`, BOOK_COLUMN_STYLES.I),
  );

  // J: DOCÈNCIA / RECERCA
  const purposeText = book.docenciaRecerca.trim();
  cells.set(
    'J',
    purposeText
      ? buildStringCellXml(`J${rowNumber}`, BOOK_COLUMN_STYLES.J, sst.intern(purposeText))
      : buildEmptyCellXml(`J${rowNumber}`, BOOK_COLUMN_STYLES.J),
  );

  // K: BIBLIOGRAFIA BÀSICA
  const bibText = formatBasicBibliographyForExcel(book);
  cells.set(
    'K',
    buildStringCellXml(`K${rowNumber}`, BOOK_COLUMN_STYLES.K, sst.intern(bibText)),
  );

  return cells;
}

function updateHeaderRowCell(
  row: XmlElementSlice,
  targetRef: string,
  style: number,
  sharedStringIndex: number,
): string {
  const cells = splitTopLevelElements(row.inner, 'c');
  const replacement = buildStringCellXml(targetRef, style, sharedStringIndex);
  const updatedCells = cells.map((cell) => {
    const ref = getAttr(cell.openTag, 'r');
    return ref === targetRef ? replacement : cell.raw;
  });
  return `${row.openTag}${updatedCells.join('')}</row>`;
}

function clearDataRow(row: XmlElementSlice, rowNumber: number): string {
  if (row.isSelfClosing) {
    return row.raw;
  }
  const cells = splitTopLevelElements(row.inner, 'c');
  const clearedCells = cells.map((cell) => buildClearedCellXml(cell, rowNumber).xml);
  return `${row.openTag}${clearedCells.join('')}</row>`;
}

function populateExistingDataRow(
  row: XmlElementSlice,
  rowNumber: number,
  book: BookRequest,
  sst: SharedStringTable,
): string {
  const existingCells = splitTopLevelElements(row.inner, 'c');
  const bookCells = buildBookCellsMap(book, rowNumber, sst);
  const mergedByCol = new Map<string, string>();

  for (const cell of existingCells) {
    const cleared = buildClearedCellXml(cell, rowNumber);
    mergedByCol.set(cleared.col, cleared.xml);
  }

  for (const [col, cellXml] of bookCells.entries()) {
    mergedByCol.set(col, cellXml);
  }

  const orderedCells = Array.from(mergedByCol.entries())
    .sort((a, b) => colNameToNumber(a[0]) - colNameToNumber(b[0]))
    .map(([, cellXml]) => cellXml);

  return `${row.openTag}${orderedCells.join('')}</row>`;
}

function buildExpandedBookRow(
  rowNumber: number,
  book: BookRequest,
  sst: SharedStringTable,
): string {
  const bookCells = buildBookCellsMap(book, rowNumber, sst);
  const rowCells = CANONICAL_EXPANDED_ROW_CELLS.map(([col, defaultStyle]) => {
    const bookCell = bookCells.get(col);
    return bookCell ?? buildEmptyCellXml(`${col}${rowNumber}`, defaultStyle);
  });

  return `<row r="${rowNumber}" spans="1:27" s="12" customFormat="1" ht="40.5" customHeight="1" x14ac:dyDescent="0.2">${rowCells.join('')}</row>`;
}

function countSharedStringCellRefs(worksheetXml: string): number {
  const matches = worksheetXml.match(/<c\b[^>]*\bt="s"[^>]*>/g);
  return matches ? matches.length : 0;
}

function findMaxRelationshipId(relsXml: string): number {
  let maxId = 0;
  const regex = /\bId="rId(\d+)"/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(relsXml)) !== null) {
    const idNum = Number.parseInt(match[1], 10);
    if (Number.isFinite(idNum) && idNum > maxId) {
      maxId = idNum;
    }
  }
  return maxId;
}

export async function generateExcelFromTemplate(
  templateBuffer: ArrayBuffer | Uint8Array,
  options: ExcelExportOptions,
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(templateBuffer);

  const sharedStringsFile = zip.file('xl/sharedStrings.xml');
  const sheet1File = zip.file('xl/worksheets/sheet1.xml');
  const sheet1RelsFile = zip.file('xl/worksheets/_rels/sheet1.xml.rels');

  if (!sharedStringsFile || !sheet1File || !sheet1RelsFile) {
    throw new Error('La plantilla Excel oficial no conté les parts XML esperades.');
  }

  const [sharedStringsXml, sheet1Xml, sheet1RelsXml] = await Promise.all([
    sharedStringsFile.async('string'),
    sheet1File.async('string'),
    sheet1RelsFile.async('string'),
  ]);

  const sst = new SharedStringTable(sharedStringsXml);

  const requesterNameTrimmed = stripIllegalXmlChars(options.requesterName.trim());
  const requesterCellStrIdx = sst.intern(`Nom: ${requesterNameTrimmed}`);
  const dateCellStrIdx = sst.intern(`Data: ${formatDateDDMMYYYY(options.requestDate)}`);

  const sheetDataOpenTag = '<sheetData>';
  const sheetDataCloseTag = '</sheetData>';
  const sdStart = sheet1Xml.indexOf(sheetDataOpenTag);
  const sdEnd = sheet1Xml.indexOf(sheetDataCloseTag);
  if (sdStart === -1 || sdEnd === -1 || sdEnd < sdStart) {
    throw new Error('Invalid sheet1.xml: missing <sheetData> block.');
  }

  let prefix = sheet1Xml.slice(0, sdStart);
  const sheetDataInner = sheet1Xml.slice(sdStart + sheetDataOpenTag.length, sdEnd);
  let suffix = sheet1Xml.slice(sdEnd + sheetDataCloseTag.length);

  const existingRows = splitTopLevelElements(sheetDataInner, 'row');
  const books = options.books;
  const lastBookRow = 9 + books.length;
  const existingMaxRow = existingRows.reduce((max, row) => {
    const rVal = Number(getAttr(row.openTag, 'r') ?? '0');
    return Math.max(max, rVal);
  }, 0);

  const outputRows: string[] = [];

  for (const row of existingRows) {
    const rowAttr = getAttr(row.openTag, 'r');
    if (!rowAttr) {
      outputRows.push(row.raw);
      continue;
    }
    const r = Number(rowAttr);

    if (r === 5) {
      outputRows.push(updateHeaderRowCell(row, 'B5', 111, requesterCellStrIdx));
    } else if (r === 6) {
      outputRows.push(updateHeaderRowCell(row, 'B6', 111, dateCellStrIdx));
    } else if (r < 10) {
      outputRows.push(row.raw);
    } else if (r <= lastBookRow) {
      const book = books[r - 10];
      if (r <= 44) {
        outputRows.push(populateExistingDataRow(row, r, book, sst));
      } else {
        outputRows.push(buildExpandedBookRow(r, book, sst));
      }
    } else {
      outputRows.push(clearDataRow(row, r));
    }
  }

  for (let r = existingMaxRow + 1; r <= lastBookRow; r += 1) {
    const book = books[r - 10];
    outputRows.push(buildExpandedBookRow(r, book, sst));
  }

  if (lastBookRow > 1328) {
    prefix = prefix.replace(
      /<dimension ref="A1:AH1328"\s*\/>/,
      `<dimension ref="A1:AH${lastBookRow}"/>`,
    );
  }

  if (lastBookRow > 732) {
    suffix = suffix.replace(
      /<(xm|x14):sqref>J10:J732<\/\1:sqref>/,
      `<$1:sqref>J10:J${lastBookRow}</$1:sqref>`,
    );
  }

  // Build hyperlink elements & relationships only for valid HTTP/HTTPS URLs.
  let nextRelId = findMaxRelationshipId(sheet1RelsXml) + 1;
  const newHyperlinkTags: string[] = [];
  const newRelationshipTags: string[] = [];

  for (let i = 0; i < books.length; i += 1) {
    const book = books[i];
    if (isValidHttpUrl(book.enllac)) {
      const r = 10 + i;
      const rId = `rId${nextRelId}`;
      nextRelId += 1;
      const cleanUrl = escapeXml(book.enllac.trim());
      newHyperlinkTags.push(`<hyperlink ref="B${r}" r:id="${rId}"/>`);
      newRelationshipTags.push(
        `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${cleanUrl}" TargetMode="External"/>`,
      );
    }
  }

  if (newHyperlinkTags.length > 0) {
    const hyperlinksCloseIdx = suffix.indexOf('</hyperlinks>');
    if (hyperlinksCloseIdx === -1) {
      throw new Error('Invalid sheet1.xml: missing </hyperlinks>.');
    }
    suffix =
      suffix.slice(0, hyperlinksCloseIdx) +
      newHyperlinkTags.join('') +
      suffix.slice(hyperlinksCloseIdx);

    const relsCloseIdx = sheet1RelsXml.lastIndexOf('</Relationships>');
    if (relsCloseIdx === -1) {
      throw new Error('Invalid sheet1.xml.rels: missing </Relationships>.');
    }
    const updatedRelsXml =
      sheet1RelsXml.slice(0, relsCloseIdx) +
      newRelationshipTags.join('') +
      sheet1RelsXml.slice(relsCloseIdx);
    zip.file('xl/worksheets/_rels/sheet1.xml.rels', updatedRelsXml);
  }

  const updatedSheet1Xml = `${prefix}${sheetDataOpenTag}${outputRows.join('')}${sheetDataCloseTag}${suffix}`;
  zip.file('xl/worksheets/sheet1.xml', updatedSheet1Xml);

  // Count all t="s" cell references across all sheets so <sst count="..."> stays exact.
  let totalStringRefs = countSharedStringCellRefs(updatedSheet1Xml);
  const sheetPaths = Object.keys(zip.files).filter(
    (name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name) && name !== 'xl/worksheets/sheet1.xml',
  );
  for (const sheetPath of sheetPaths) {
    const otherSheetFile = zip.file(sheetPath);
    if (otherSheetFile) {
      const otherSheetXml = await otherSheetFile.async('string');
      totalStringRefs += countSharedStringCellRefs(otherSheetXml);
    }
  }

  const updatedSharedStringsXml = sst.serialize(totalStringRefs);
  zip.file('xl/sharedStrings.xml', updatedSharedStringsXml);

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function exportBooksToExcel(
  options: ExcelExportOptions,
): Promise<{ filename: string; bytes: Uint8Array }> {
  const response = await fetch(TEMPLATE_PUBLIC_PATH);
  if (!response.ok) {
    throw new Error(
      `No s'ha pogut carregar la plantilla oficial (${response.status} ${response.statusText}).`,
    );
  }
  const templateBuffer = await response.arrayBuffer();
  const bytes = await generateExcelFromTemplate(templateBuffer, options);
  return {
    filename: buildExcelFilename(options.requestDate),
    bytes,
  };
}
