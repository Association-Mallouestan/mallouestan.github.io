/** Lit les cellules d'une feuille, avec les données d'origine de ses formules IMPORTRANGE. */
import { cutArea, findArea, gidOf, loadBook } from "./book.js";
import { cellValue } from "./cells.js";

const importFormula = /^=\s*IMPORTRANGE\(\s*"([^"]+)"\s*[;,]\s*"([^"]+)"\s*\)\s*$/i;
const isFilled = (value) => value !== undefined && value !== "";

/** Feuilles en cours de lecture, pour ne pas suivre des imports en boucle. */
const reading = new Set();

/** Lit la plage d'origine. Elle se termine à sa dernière ligne remplie. */
async function readSource(drive, address, rangeText) {
  const id = address.match(/\/d\/([\w-]+)/)?.[1] ?? address;
  const book = await loadBook(drive, id);
  const found = findArea(book, rangeText);
  if (!found) throw new Error(`plage « ${rangeText} » introuvable`);
  const key = `${id}#${gidOf(found.sheet)}`;
  if (reading.has(key)) throw new Error("imports en boucle");

  const { rows } = await readSheet(drive, id, found.sheet);
  const cells = cutArea(rows, found.area);
  // Un lien « #gid=… » de la source mène à une feuille du classeur source.
  const ownLinks = (value) => (typeof value === "object" ? { ...value, spreadsheet: value.spreadsheet ?? id } : value);
  return cells.slice(0, cells.findLastIndex((row) => row.some(isFilled)) + 1).map((row) => row.map(ownLinks));
}

/**
 * Taille des données affichées par un import. La plage de la formule donne sa largeur et sa hauteur ;
 * une plage sans fin (A:C) va jusqu'au bas de la feuille, une plage nommée jusqu'à la première ligne vide.
 */
function shownSize(rows, top, left, rangeText) {
  const area = findArea({ sheets: [{}] }, rangeText.slice(rangeText.lastIndexOf("!") + 1))?.area;
  let width = area ? area.right - area.left : Infinity;
  if (width === Infinity) {
    width = 1;
    while (isFilled(rows[top][left + width])) width += 1;
  }
  let height = area ? area.bottom - area.top : Infinity;
  if (!area) {
    height = 1;
    while (rows[top + height]?.slice(left, left + width).some(isFilled)) height += 1;
  }
  return { width, height: Math.min(height, rows.length - top) };
}

/**
 * Si la source d'un IMPORTRANGE est lisible, ses cellules remplacent celles affichées : chips et dates
 * sont alors complètes. Sinon, les valeurs affichées sont gardées ; aucun partage n'est obligatoire.
 * @param {{ request: (url: string) => Promise<Response> }} drive Connexion Google.
 * @param {string} id Identifiant du classeur.
 * @param {object} sheet Sheet de l'API.
 * @returns {Promise<{ rows: any[][], imports: { top: number, bottom: number, left: number, right: number }[] }>}
 */
export async function readSheet(drive, id, sheet) {
  const rowData = sheet.data?.[0]?.rowData ?? [];
  const rows = rowData.map(({ values = [] }) => values.map(cellValue));
  const imports = [];
  const key = `${id}#${gidOf(sheet)}`;
  reading.add(key);

  for (const [top, { values = [] }] of rowData.entries()) {
    for (const [left, cell] of values.entries()) {
      const [, address, rangeText] = cell.userEnteredValue?.formulaValue?.match(importFormula) ?? [];
      if (!address) continue;
      const log = (message) => console.debug(`[import] « ${rangeText} », feuille « ${sheet.properties.title} » ligne ${top + 1} : ${message}`);
      log("formule IMPORTRANGE trouvée, lecture de la source");
      let { width, height } = shownSize(rows, top, left, rangeText);
      try {
        const source = await readSource(drive, address, rangeText);
        const sourceWidth = Math.max(1, ...source.map((row) => row.length));
        // Import en erreur parce que des cellules remplies le gênent : on ne les écrase pas.
        const blocked = cell.effectiveValue?.errorValue && source.some((row, i) => row.some((_, j) => (
          i + j > 0 && isFilled(rows[top + i]?.[left + j]))));
        if (!blocked && source.length > 0) {
          source.forEach((row, i) => {
            const target = rows[top + i] ??= [];
            while (target.length < left + sourceWidth) target.push("");
            for (let j = 0; j < sourceWidth; j += 1) target[left + j] = row[j] ?? "";
          });
          [width, height] = [sourceWidth, source.length];
        }
        if (blocked) log("import bloqué par des cellules remplies, valeurs affichées gardées");
        else if (source.length === 0) log("source vide, valeurs affichées gardées");
        else log(`source lue, ${height} ligne(s) et ${width} colonne(s) prises dans la source`);
      } catch (error) {
        log(`source non lue, valeurs affichées gardées (${error.message.slice(0, 80)})`);
      }
      imports.push({ top, bottom: top + height, left, right: left + width });
    }
  }
  reading.delete(key);
  return { rows, imports };
}
