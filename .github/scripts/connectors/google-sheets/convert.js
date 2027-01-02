/** Étape 6 : réunir les tables d'un classeur dans un ou plusieurs fichiers, selon fileBy. */
import path from "node:path";
import { isMap, setPath, tableData } from "./tables.js";

/**
 * Traduit le nom d'une plage en chemin. Google n'y accepte que « _ » : on cherche donc
 * la plus longue clé déjà connue, et le reste devient une nouvelle clé.
 * « tagListing_tags » donne ["tagListing", "tags"] si « tagListing » existe.
 * @param {string} name
 * @param {object} known Données déjà lues.
 * @returns {string[]}
 */
export function rangePath(name, known, splitRegex = /[._]/) {
  const toCamelCase = (parts) => parts
    .flatMap((part) => part.split("-"))
    .filter(Boolean)
    .map((part, index) => index === 0
      ? `${part[0].toLowerCase()}${part.slice(1)}`
      : `${part[0].toUpperCase()}${part.slice(1)}`)
    .join("");
  const resolve = (words, data) => {
    const findKey = (size) => Object.keys(data)
      .find((key) => key.replaceAll("_", "").toLowerCase() === words.slice(0, size).join("").toLowerCase());
    for (let size = words.length - 1; size > 0; size -= 1) {
      const key = findKey(size);
      if (isMap(data[key])) return [key, ...resolve(words.slice(size), data[key])];
    }
    return [findKey(words.length) ?? toCamelCase(words)];
  };
  return resolve(name.split(splitRegex).filter(Boolean), known);
}

/** Vrai si une table peut contenir des paires clé/valeur, d'après son nom. */
const allowsPairs = (name, settings) => settings.rootRegex.test(name) !== settings.parentScoped
  || settings.keyMapRegex.test(name);
const baseTableName = (title, settings) => title.split(settings.ignoreRegex)[0];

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
    return tableData(cells, allowsPairs(baseTableName(name, settings), settings), hasHeader, settings, warn) ?? "";
  }
  const [data = "", ...others] = Object.values(convert("lien", tables, { ...settings, fileBy: "file" }, warn));
  if (others.length > 0) warn("le classeur lié contient une liste root : ses autres tables ne sont pas importées, fais un lien vers leur feuille");
  return data;
}

/**
 * Convertit un classeur. Le chemin d'une table est celui de sa feuille, puis celui de sa plage
 * nommée ; un nom reconnu par rootRegex n'ajoute rien.
 * @param {string} name Chemin du classeur, ex. « mappings/events ».
 * @param {import("./spreadsheet.js").Table[]} tables
 * @param {import("./settings.js").Settings} settings
 * @param {(message: string) => void} warn
 * @returns {Record<string, object | object[]>} Données par fichier de sortie, sans extension.
 */
export function convert(name, tables, settings, warn) {
  const isRoot = (title) => settings.rootRegex.test(title) !== settings.parentScoped;
  const sheetPath = (title) => (isRoot(title) ? [] : title
    .replace(settings.arrayRegex, "").replace(settings.keyMapRegex, "").split(settings.splitRegex).filter(Boolean));
  // Un parent doit être lu avant ses enfants : root d'abord, puis les noms les plus courts.
  const order = (table) => {
    const tableName = baseTableName(table.name, settings);
    return isRoot(tableName) ? 0 : tableName.split(settings.splitRegex).length;
  };
  const known = { data: {} };
  const outputs = {};

  for (const table of tables.toSorted((a, b) => order(a) - order(b))) {
    const tableName = baseTableName(table.name, settings);
    const warnTable = (message) => warn(`${table.name} : ${message}`);
    const data = tableData(table.cells, allowsPairs(tableName, settings), table.hasHeader, settings, warnTable);
    if (data === undefined) {
      warnTable("table vide, ignorée");
      continue;
    }

    const parent = sheetPath(table.sheet);
    const siblings = parent.reduce((value, key) => value?.[key], known.data) ?? {};
    const local = table.named && !isRoot(tableName) ? rangePath(tableName, siblings, settings.splitRegex) : [];
    if (settings.arrayRegex.test(table.sheet) && (local.length > 0 || !Array.isArray(data))) {
      throw new Error(`la feuille « ${table.sheet} » doit contenir une seule liste`);
    }
    setPath(known, ["data", ...parent, ...local], structuredClone(data));

    // Avec sheet et named, le nom du fichier porte déjà le chemin : il n'est pas répété dedans.
    // folder extrait comme file ; la réunion des fichiers est l'étape de merge, séparée.
    let output = {
      sheet: [`${name}/${table.sheet}`, ...local],
      named: [`${name}/${[...parent, ...local].join(".") || tableName}`],
    }[settings.fileBy] ?? [name, ...parent, ...local];
    // Une liste à la racine d'un fichier ne peut rien contenir d'autre : la table a son propre fichier, à côté.
    if (output.length > 1 && Array.isArray(outputs[output[0]])) {
      output = [path.posix.join(path.posix.dirname(output[0]), output[1]), ...output.slice(2)];
    }
    setPath(outputs, output, data, warnTable);
  }
  return outputs;
}
