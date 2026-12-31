/** Étape 3 : lire les tables d'un classeur avec l'API Google Sheets. */
import { areaOf, cutArea, gidOf, loadBook } from "./book.js";
import { readSheet } from "./imports.js";

/**
 * @typedef {object} Table
 * @property {string} name Nom du tableau ou de la plage nommée, sinon de la feuille.
 * @property {string} sheet Feuille qui contient la table.
 * @property {string} spreadsheet Identifiant du classeur.
 * @property {number} gid Identifiant de la feuille.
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

const overlaps = (a, b) => a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right;

/** Nom donné par Google à un tableau que personne n'a renommé, en français ou en anglais. */
const defaultName = /^(tableau|table)_?\d+$/i;

/** Agrandit une table pour contenir en entier les IMPORTRANGE qui commencent dedans. */
function withImports(name, area, imports) {
  const inside = imports.filter(({ top, left }) => top >= area.top && top < area.bottom && left >= area.left && left < area.right);
  const bottom = Math.max(area.bottom, ...inside.map((shown) => shown.bottom));
  const right = Math.max(area.right, ...inside.map((shown) => shown.right));
  if (bottom > area.bottom || right > area.right) {
    console.debug(`[import] table « ${name} » agrandie de ${bottom - area.bottom || 0} ligne(s) et ${right - area.right || 0} colonne(s)`);
  }
  return { ...area, bottom, right };
}

/**
 * Renvoie les tableaux et les plages nommées, et chaque feuille qui n'en contient aucun comme une seule table.
 * Si un tableau et une plage nommée se recouvrent, la plage nommée est gardée.
 * Un tableau jamais renommé prend le nom de sa feuille, s'il y est seul.
 * @param {{ request: (url: string) => Promise<Response> }} drive Connexion Google.
 * @param {string} id Identifiant du classeur.
 * @param {(message: string) => void} warn
 * @returns {Promise<Table[]>}
 */
export async function readTables(drive, id, warn) {
  const book = await loadBook(drive, id);

  // Google n'envoie pas le contenu de range si la table a été supprimée.
  const namedRanges = (book.namedRanges ?? []).filter(({ name, range = {} }) => {
    const valid = Object.keys(range).length > 0;
    if (!valid) warn(`plage nommée « ${name} » invalide, ignorée`);
    return valid;
  });

  const result = [];
  for (const sheet of book.sheets) {
    // Les feuilles sont lues en entier, puis découpées : on voit ainsi ce qui dépasse des tables.
    const { rows, imports } = await readSheet(drive, id, sheet);
    result.push(...sheetTables(id, sheet, namedRanges, rows, imports, warn));
  }
  return result;
}

/** Découpe une feuille en tables. */
function sheetTables(id, sheet, namedRanges, rows, imports, warn) {
  const { properties: { title }, tables: nativeTables = [] } = sheet;
  const sheetId = gidOf(sheet);
  const ranges = namedRanges.filter(({ range }) => (range.sheetId ?? 0) === sheetId)
    .map(({ name, range }) => ({ name, area: withImports(name, areaOf(range), imports), footer: 0, hasHeader: false }));
  const natives = nativeTables
    .map(({ name, range, rowsProperties }) => ({
      name,
      area: withImports(name, areaOf(range), imports),
      footer: rowsProperties?.footerColorStyle ? 1 : 0, // ligne de totaux, à ignorer
      hasHeader: true,
    }))
    .filter(({ area }) => !ranges.some((range) => overlaps(range.area, area)));
  const tables = [...ranges, ...natives];

  const origin = { sheet: title, spreadsheet: id, gid: sheetId };
  if (tables.length === 0) return [{ ...origin, name: title, named: false, hasHeader: false, cells: rows }];

  const unnamed = natives.find(({ name }) => defaultName.test(name));
  if (unnamed && tables.length > 1) {
    throw new Error(`feuille « ${title} » : renomme le tableau « ${unnamed.name} », son nom dit où ranger ses données`);
  }

  const areas = tables.map(({ area }) => area);
  return tables.map(({ name, area, footer, hasHeader }) => {
    warnAround({ name, area }, areas, rows, warn);
    const cells = cutArea(rows, { ...area, bottom: area.bottom - footer });
    return { ...origin, name: unnamed ? title : name, named: !unnamed, hasHeader, cells };
  });
}
