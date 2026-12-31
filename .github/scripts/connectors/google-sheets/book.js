/** Lit un classeur avec l'API Google Sheets, et trouve une plage dedans. */

const fields = "namedRanges(name,range),sheets(properties(sheetId,title),tables(name,range,rowsProperties.footerColorStyle),"
  + "data.rowData.values(userEnteredValue.formulaValue,effectiveValue,formattedValue,effectiveFormat.numberFormat.type,hyperlink,chipRuns))";

/** Classeurs déjà lus : plusieurs liens peuvent mener au même. */
const books = new Map();

/**
 * @param {{ request: (url: string) => Promise<Response> }} drive Connexion Google.
 * @param {string} id Identifiant du classeur.
 * @returns {Promise<object>} Spreadsheet de l'API.
 */
export async function loadBook(drive, id) {
  if (!books.has(id)) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${id}?${new URLSearchParams({ fields })}`;
    books.set(id, await (await drive.request(url)).json());
  }
  return books.get(id);
}

/** Google n'envoie pas les valeurs à 0 : la première feuille peut ne pas avoir d'identifiant. */
export const gidOf = (sheet) => sheet.properties.sheetId ?? 0;

/** Limites d'une plage ; celles d'une plage ouverte (ex. A:C) sont infinies. */
export const areaOf = (range) => ({
  top: range.startRowIndex ?? 0,
  bottom: range.endRowIndex ?? Infinity,
  left: range.startColumnIndex ?? 0,
  right: range.endColumnIndex ?? Infinity,
});

/** Numéro d'une colonne, à partir de 0 : A donne 0, AA donne 26. */
const columnIndex = (letters) => [...letters.toUpperCase()]
  .reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;

/**
 * Trouve une plage écrite comme dans une formule : « root!A1:C3 », « A:C » ou le nom d'une plage nommée.
 * @returns {{ sheet: object, area: object } | undefined} undefined si elle n'existe pas.
 */
export function findArea(book, text) {
  const named = book.namedRanges?.find(({ name }) => name === text);
  if (named?.range) {
    return { sheet: book.sheets.find((sheet) => gidOf(sheet) === (named.range.sheetId ?? 0)), area: areaOf(named.range) };
  }
  const [, title, left, top, colon, right, bottom] = text.replaceAll("$", "")
    .match(/^(?:(.+)!)?([a-z]*)(\d*)(?:(:)([a-z]*)(\d*))?$/i) ?? [];
  if (!colon && !(left && top)) return undefined;
  const wanted = title?.replace(/^'(.*)'$/, "$1").replaceAll("''", "'");
  const sheet = wanted === undefined ? book.sheets[0] : book.sheets.find(({ properties }) => properties.title === wanted);
  if (!sheet) return undefined;
  const [lastColumn, lastRow] = colon ? [right, bottom] : [left, top];
  return {
    sheet,
    area: {
      top: top ? Number(top) - 1 : 0,
      bottom: lastRow ? Number(lastRow) : Infinity,
      left: left ? columnIndex(left) : 0,
      right: lastColumn ? columnIndex(lastColumn) + 1 : Infinity,
    },
  };
}

/** Découpe une plage dans des lignes de cellules. */
export const cutArea = (rows, { top, bottom, left, right }) => rows.slice(top, bottom).map((row) => row.slice(left, right));
