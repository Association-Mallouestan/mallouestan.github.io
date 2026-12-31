/** Étape 4 : remplacer les liens vers un autre Google Sheet, ou une autre feuille, par leurs données. */
import { cutArea, findArea, gidOf, loadBook } from "./book.js";
import { linkedData } from "./convert.js";
import { readSheet } from "./imports.js";
import { readTables } from "./spreadsheet.js";

/** Lit les tables visées par un lien : une plage, une feuille ou tout le classeur. */
async function linkedTables(drive, { spreadsheet, gid, range }, warn) {
  if (range === undefined) {
    const tables = await readTables(drive, spreadsheet, warn);
    return gid === undefined ? tables : tables.filter((table) => table.gid === gid);
  }
  const { sheets } = await loadBook(drive, spreadsheet);
  const sheet = gid === undefined ? sheets[0] : sheets.find((candidate) => gidOf(candidate) === gid);
  const found = sheet && findArea({ sheets: [sheet] }, range);
  if (!found) return [];
  const { rows } = await readSheet(drive, spreadsheet, sheet);
  const { title } = sheet.properties;
  return [{ name: title, sheet: title, spreadsheet, gid: gidOf(sheet), named: false, hasHeader: false, cells: cutArea(rows, found.area) }];
}

/**
 * @param {{ request: (url: string) => Promise<Response> }} drive Connexion Google.
 * @param {import("./spreadsheet.js").Table[]} tables Tables dont les cellules peuvent contenir un lien.
 * @param {import("./settings.js").Settings} settings
 * @param {(message: string) => void} warn
 * @param {string[]} [chain] Liens déjà suivis pour arriver ici, afin de refuser une boucle.
 * @returns {Promise<import("./spreadsheet.js").Table[]>} Les mêmes tables, avec les données à la place des liens.
 */
export async function resolveLinks(drive, tables, settings, warn, chain = []) {
  async function resolve(value, table) {
    if (typeof value !== "object") return value;
    const { text, spreadsheet = table.spreadsheet, gid, range } = value;
    // Un lien vers sa propre feuille sert seulement à s'y déplacer.
    if (spreadsheet === table.spreadsheet && gid === table.gid) {
      console.debug(`[lien] « ${text} » : mène à sa propre feuille, reste du texte`);
      return text;
    }

    const target = `${spreadsheet}#${gid ?? ""}${range ? `!${range}` : ""}`;
    if (chain.includes(target)) throw new Error(`le lien « ${text} » tourne en boucle`);
    const log = (message) => console.debug(`[lien] « ${text} », table « ${table.name} » : ${message}`);
    log(`lecture ${range ? `de la plage ${range}` : gid === undefined ? "du classeur" : "de la feuille"}`);

    let linked;
    try {
      linked = await linkedTables(drive, { spreadsheet, gid, range }, warn);
    } catch (error) {
      throw new Error(`lien « ${text} » illisible, le classeur est-il partagé avec le compte de service ? ${error.message}`, { cause: error });
    }
    if (linked.length === 0) throw new Error(`le lien « ${text} » mène à une feuille ou une plage qui n'existe pas`);
    log(`${linked.length} table(s) lue(s) : ${linked.map(({ name }) => name).join(", ")}`);

    const data = linkedData(await resolveLinks(drive, linked, settings, warn, [...chain, target]), settings, warn);
    log(`données mises à la place du lien${Array.isArray(data) ? `, ${data.length} élément(s)` : ""}`);
    return data;
  }

  const resolved = [];
  for (const table of tables) {
    const cells = [];
    for (const row of table.cells) {
      const values = [];
      for (const value of row) values.push(await resolve(value, table));
      cells.push(values);
    }
    resolved.push({ ...table, cells });
  }
  return resolved;
}
