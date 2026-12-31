/** Étape 5 : réunir les tables d'un classeur dans un ou plusieurs fichiers, selon file-by. */
import { isMap, setPath, tableData } from "./tables.js";

/**
 * Traduit le nom d'une plage en chemin. Google n'y accepte que « _ » : on cherche donc
 * la plus longue clé déjà connue, et le reste devient une nouvelle clé.
 * « tag_listing_tags » donne ["tag-listing", "tags"] si « tag-listing » existe.
 * @param {string} name
 * @param {object} known Données déjà lues.
 * @returns {string[]}
 */
export function rangePath(name, known) {
  const words = name.split("_");
  const findKey = (size) => Object.keys(known)
    .find((key) => key.replaceAll("_", "-") === words.slice(0, size).join("-"));
  for (let size = words.length - 1; size > 0; size -= 1) {
    const key = findKey(size);
    if (isMap(known[key])) return [key, ...rangePath(words.slice(size).join("_"), known[key])];
  }
  return [findKey(words.length) ?? words.join("-")];
}

/**
 * Convertit un classeur. Le chemin d'une table est celui de sa feuille, puis celui de sa plage
 * nommée ; un nom reconnu par root-regex n'ajoute rien.
 * @param {string} name Chemin du classeur, ex. « mappings/events ».
 * @param {import("./spreadsheet.js").Table[]} tables
 * @param {import("./settings.js").Settings} settings
 * @param {(message: string) => void} warn
 * @returns {Record<string, object | object[]>} Données par fichier de sortie, sans extension.
 */
export function convert(name, tables, settings, warn) {
  const isRoot = (title) => settings["root-regex"].test(title) !== settings["parent-scoped"];
  const sheetPath = (title) => (isRoot(title) ? [] : title
    .replace(settings["array-regex"], "").replace(settings["key-map-regex"], "").split("."));
  // Un parent doit être lu avant ses enfants : root d'abord, puis les noms les plus courts.
  const order = (table) => (isRoot(table.name) ? 0 : table.name.split("_").length);
  const known = { data: {} };
  const outputs = {};

  for (const table of tables.toSorted((a, b) => order(a) - order(b))) {
    const warnTable = (message) => warn(`${table.name} : ${message}`);
    const keyValue = isRoot(table.name) || settings["key-map-regex"].test(table.name);
    const data = tableData(table.cells, keyValue, table.hasHeader, settings, warnTable);
    if (data === undefined) {
      warnTable("table vide, ignorée");
      continue;
    }

    const parent = sheetPath(table.sheet);
    const siblings = parent.reduce((value, key) => value?.[key], known.data) ?? {};
    const local = table.named && !isRoot(table.name) ? rangePath(table.name, siblings) : [];
    if (settings["array-regex"].test(table.sheet) && (local.length > 0 || !Array.isArray(data))) {
      throw new Error(`la feuille « ${table.sheet} » doit contenir une seule liste`);
    }
    setPath(known, ["data", ...parent, ...local], structuredClone(data));

    // Avec sheet et named, le nom du fichier porte déjà le chemin : il n'est pas répété dedans.
    // folder extrait comme file ; la réunion des fichiers est l'étape de merge, séparée.
    const output = {
      sheet: [`${name}/${table.sheet}`, ...local],
      named: [`${name}/${[...parent, ...local].join(".") || table.name}`],
    }[settings["file-by"]] ?? [name, ...parent, ...local];
    setPath(outputs, output, data, warnTable);
    console.debug(`[placement] table « ${table.name} » dans ${output[0]}, ${output.length > 1 ? `sous ${output.slice(1).join(".")}` : "à la racine"}`);
  }
  return outputs;
}
