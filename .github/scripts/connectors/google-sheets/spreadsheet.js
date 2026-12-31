/** Étape 3 : lire les tables d'un classeur avec l'API Google Sheets. */
import { cellValue } from "./cells.js";

/**
 * @typedef {object} Table
 * @property {string} name Nom du tableau ou de la plage nommée, sinon de la feuille.
 * @property {string} sheet Feuille qui contient la table.
 * @property {boolean} named Faux si la table est la feuille entière.
 * @property {boolean} hasHeader Vrai pour un tableau Google Sheets : sa première ligne est toujours un en-tête.
 * @property {any[][]} cells Lignes de cellules ; nombres et booléens gardent leur type.
 */

/** Avertit si une cellule remplie touche le bas ou la droite d'une plage sans être dans une autre. */
function warnAround({ name, area }, areas, rows, warn) {
  const isForgotten = (row, column) => (rows[row]?.[column] ?? "") !== ""
    && !areas.some(({ top, bottom, left, right }) => row >= top && row < bottom && column >= left && column < right);

  const { top, bottom, left, right } = area;
  if (rows[bottom]?.some((_, column) => column >= left && column < right && isForgotten(bottom, column))) {
    warn(`la ligne ${bottom + 1} touche la plage « ${name} » sans en faire partie, elle est ignorée`);
  }
  if (rows.some((_, row) => row >= top && row < bottom && isForgotten(row, right))) {
    warn(`une colonne touche la droite de la plage « ${name} » sans en faire partie, elle est ignorée`);
  }
}

/** Limites d'une plage. Google n'envoie ni les valeurs à 0, ni les limites d'une plage ouverte (ex. A:C). */
const areaOf = (range) => ({
  top: range.startRowIndex ?? 0,
  bottom: range.endRowIndex ?? Infinity,
  left: range.startColumnIndex ?? 0,
  right: range.endColumnIndex ?? Infinity,
});

const overlaps = (a, b) => a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right;

/** Un tableau Google Sheets, sans son éventuelle ligne de pied (totaux). */
function nativeTable({ name, range, rowsProperties }) {
  const area = areaOf(range);
  return { name, area, hasHeader: true, end: rowsProperties?.footerColorStyle ? area.bottom - 1 : area.bottom };
}

/**
 * Renvoie les tableaux et les plages nommées, et chaque feuille qui n'en contient aucun comme une seule table.
 * Si un tableau et une plage nommée se recouvrent, la plage nommée est gardée.
 * @param {{ request: (url: string) => Promise<Response> }} drive Connexion Google.
 * @param {string} id Identifiant du classeur.
 * @param {(message: string) => void} warn
 * @returns {Promise<Table[]>}
 */
export async function readTables(drive, id, warn) {
  // Les feuilles sont lues en entier, puis découpées : on voit ainsi ce qui dépasse des tables.
  const parameters = new URLSearchParams({
    fields: "namedRanges(name,range),sheets(properties(sheetId,title),tables(name,range,rowsProperties.footerColorStyle),"
      + "data.rowData.values(effectiveValue,formattedValue,effectiveFormat.numberFormat.type,chipRuns))",
  });
  const book = await (await drive.request(`https://sheets.googleapis.com/v4/spreadsheets/${id}?${parameters}`)).json();

  // Google n'envoie pas le contenu de range si la table a été supprimée.
  const namedRanges = (book.namedRanges ?? []).filter(({ name, range = {} }) => {
    const valid = Object.keys(range).length > 0;
    if (!valid) warn(`plage nommée « ${name} » invalide, ignorée`);
    return valid;
  });

  return book.sheets.flatMap(({ properties: { sheetId = 0, title }, tables: nativeTables = [], data = [] }) => {
    const rows = (data[0]?.rowData ?? []).map(({ values = [] }) => values.map(cellValue));
    const ranges = namedRanges.filter(({ range }) => (range.sheetId ?? 0) === sheetId)
      .map(({ name, range }) => ({ name, area: areaOf(range), hasHeader: false, end: areaOf(range).bottom }));
    const natives = nativeTables.map(nativeTable)
      .filter(({ area }) => !ranges.some((range) => overlaps(range.area, area)));
    const tables = [...ranges, ...natives];

    const names = (list) => list.map(({ name }) => name).join(", ") || "aucun(e)";
    console.debug(`[feuille] « ${title} » : ${rows.length} ligne(s), plages : ${names(ranges)}, tableaux : ${names(natives)}`);
    if (tables.length === 0) return [{ name: title, sheet: title, named: false, hasHeader: false, cells: rows }];

    const areas = tables.map(({ area }) => area);
    return tables.map(({ name, area, hasHeader, end }) => {
      warnAround({ name, area }, areas, rows, warn);
      const cells = rows.slice(area.top, end).map((row) => row.slice(area.left, area.right));
      return { name, sheet: title, named: true, hasHeader, cells };
    });
  });
}
