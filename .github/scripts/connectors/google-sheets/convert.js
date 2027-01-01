/** Étape 6 : réunir les tables d'un classeur dans un ou plusieurs fichiers, selon file-by. */
import path from "node:path";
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

/** Compare deux noms sans tenir compte de « _ » ou « - », ni d'un « s » final. */
const sameName = (a, b) => [a, b].map((name) => name.replaceAll("_", "-").replace(/s$/, "")).every((name, _, [first]) => name === first);

/**
 * Chemin d'une feuille dans les données déjà lues. Si une map existe presque sous le même nom, elle est
 * reprise : la feuille « tag-listings » complète « tag-listing », comme le ferait la plage « tag_listing_tags ».
 */
function existingPath(keys, known) {
  let level = known;
  return keys.map((wanted) => {
    const maps = Object.keys(level ?? {}).filter((key) => isMap(level[key]));
    const key = level?.[wanted] === undefined ? maps.find((candidate) => sameName(candidate, wanted)) ?? wanted : wanted;
    level = level?.[key];
    return key;
  });
}

/** Vrai si une table peut contenir des paires clé/valeur, d'après son nom. */
const allowsPairs = (name, settings) => settings["root-regex"].test(name) !== settings["parent-scoped"]
  || settings["key-map-regex"].test(name);

/**
 * Convertit les tables d'un lien pour les mettre à la place de la cellule.
 * Une table seule donne directement ses données ; plusieurs sont rangées selon leurs noms.
 * @param {import("./spreadsheet.js").Table[]} tables
 * @param {import("./settings.js").Settings} settings
 * @param {(message: string) => void} warn
 * @returns {object | object[]}
 */
export function linkedData(tables, settings, warn) {
  if (tables.length === 1) {
    const [{ name, cells, hasHeader }] = tables;
    return tableData(cells, allowsPairs(name, settings), hasHeader, settings, warn) ?? "";
  }
  const [data = "", ...others] = Object.values(convert("lien", tables, { ...settings, "file-by": "file" }, warn));
  if (others.length > 0) warn("le classeur lié contient une liste root : ses autres tables ne sont pas importées, fais un lien vers leur feuille");
  return data;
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
    const data = tableData(table.cells, allowsPairs(table.name, settings), table.hasHeader, settings, warnTable);
    if (data === undefined) {
      warnTable("table vide, ignorée");
      continue;
    }

    // Avec sheet et named, chaque feuille a son propre fichier : son nom est gardé tel quel.
    const ownFile = ["sheet", "named"].includes(settings["file-by"]) || settings["array-regex"].test(table.sheet);
    const title = sheetPath(table.sheet);
    const parent = ownFile ? title : existingPath(title, known.data);
    if (parent.join(".") !== title.join(".")) warnTable(`feuille « ${table.sheet} » rangée dans « ${parent.join(".")} », qui existe déjà`);
    const siblings = parent.reduce((value, key) => value?.[key], known.data) ?? {};
    const local = table.named && !isRoot(table.name) ? rangePath(table.name, siblings) : [];
    if (settings["array-regex"].test(table.sheet) && (local.length > 0 || !Array.isArray(data))) {
      throw new Error(`la feuille « ${table.sheet} » doit contenir une seule liste`);
    }
    setPath(known, ["data", ...parent, ...local], structuredClone(data));

    // Avec sheet et named, le nom du fichier porte déjà le chemin : il n'est pas répété dedans.
    // folder extrait comme file ; la réunion des fichiers est l'étape de merge, séparée.
    let output = {
      sheet: [`${name}/${table.sheet}`, ...local],
      named: [`${name}/${[...parent, ...local].join(".") || table.name}`],
    }[settings["file-by"]] ?? [name, ...parent, ...local];
    // Une liste à la racine d'un fichier ne peut rien contenir d'autre : la table a son propre fichier, à côté.
    if (output.length > 1 && Array.isArray(outputs[output[0]])) {
      output = [path.posix.join(path.posix.dirname(output[0]), output[1]), ...output.slice(2)];
    }
    setPath(outputs, output, data, warnTable);
  }
  return outputs;
}
