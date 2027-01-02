/** Étape 5 : transformer les cellules d'une table en données, selon les règles de config/connectors/google-sheets.yml. */

const isEmpty = (value) => value === undefined || value === null || value === "";
const formulaError = /^#(REF!|N\/A|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!|ERROR!|LOADING!)$/;
export const isMap = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Écrit une valeur dans des données. Deux maps sont réunies ; sinon la dernière valeur gagne.
 * @param {object} data Données modifiées sur place.
 * @param {string[]} path Clés successives, ex. ["tagListing", "tags"].
 * @param {any} value
 * @param {(message: string) => void} [warn] Reçoit les conflits.
 */
export function setPath(data, [key, ...rest], value, warn = () => {}) {
  if (rest.length > 0) {
    if (!isMap(data[key])) {
      if (data[key] !== undefined) warn(`« ${key} » est remplacé par une map`);
      data[key] = {};
    }
    setPath(data[key], rest, value, warn);
  } else if (isMap(data[key]) && isMap(value)) {
    for (const child of Object.keys(value)) setPath(data[key], [child], value[child], warn);
  } else {
    if (data[key] !== undefined && JSON.stringify(data[key]) !== JSON.stringify(value)) {
      warn(`valeurs différentes pour « ${key} », la dernière est gardée`);
    }
    data[key] = value;
  }
}

/**
 * Sépare « a, "b, c" » en textes, sans les éléments vides. Les guillemets protègent une virgule
 * s'ils s'ouvrent au début d'un mot : dans « tuyau 5", coude 6" », ce sont de simples caractères.
 */
function listValue(value) {
  // Table liée : une seule colonne donne une liste simple.
  if (Array.isArray(value)) {
    return value.every((item) => Object.keys(item).length === 1) ? value.flatMap(Object.values) : value;
  }
  if (isMap(value)) throw new Error("une colonne en [] ne peut recevoir qu'une liste, pas une table clé/valeur");
  const items = String(value ?? "").match(/(?:(?<![^\s,])"[^"]*"|[^,])+/g) ?? [];
  return items.map((item) => item.trim()).filter(Boolean).map((item) => item.replace(/^"([^"]*)"$/, "$1"));
}

/** Écrit une cellule. L'en-tête est un chemin à points ; [] annonce une liste, « null » une valeur nulle. */
function setCell(data, header, value, settings, warn) {
  if (isEmpty(header)) throw new Error(`« ${value} » n'a pas de clé ou d'en-tête`);
  if (settings.arrayRegex.test(header)) {
    setPath(data, header.replace(settings.arrayRegex, "").split(settings.splitRegex), listValue(value), warn);
  } else if (!isEmpty(value)) {
    setPath(data, header.split(settings.splitRegex), value === "null" ? null : value, warn);
  }
}

/**
 * Range les lignes enfants dans leur ligne parente.
 * Avec le chemin « title.submenu », la ligne va dans submenu de la ligne qui a ce title.
 */
function nestItems(items, parents, path, splitRegex, warn) {
  const [parentKey, ...field] = path.split(splitRegex);
  const children = new Map();
  const parentOf = new Map();
  items.forEach((item, index) => {
    if (isEmpty(parents[index])) return;
    const matches = items.filter((other) => other !== item && other[parentKey] === parents[index]);
    if (matches.length !== 1) {
      throw new Error(`${matches.length} ligne(s) avec ${parentKey} = « ${parents[index]} », il en faut une`);
    }
    parentOf.set(item, matches[0]);
    children.set(matches[0], [...(children.get(matches[0]) ?? []), item]);
  });
  for (const item of items) {
    const seen = new Set();
    for (let current = item; current; current = parentOf.get(current)) {
      if (seen.has(current)) throw new Error(`« ${current[parentKey]} » est son propre parent, directement ou non`);
      seen.add(current);
    }
  }
  for (const [parent, list] of children) setPath(parent, field, list, warn);
  return items.filter((_, index) => isEmpty(parents[index]));
}

/**
 * Convertit une table :
 * - deux colonnes, si keyValue est vrai : paires clé/valeur sans en-têtes ;
 * - colonne $_name : map, dont la valeur de la colonne donne les clés ;
 * - colonne $_title.submenu : liste, avec les lignes enfants rangées dans leur parent ;
 * - sinon : liste.
 * @param {any[][]} cells
 * @param {boolean} keyValue Autorise les paires clé/valeur.
 * @param {boolean} hasHeader La première ligne est un en-tête, même pour des paires clé/valeur.
 * @param {import("./settings.js").Settings} settings
 * @param {(message: string) => void} warn
 * @returns {object | object[] | undefined} undefined si la table est vide.
 */
export function tableData(cells, keyValue, hasHeader, settings, warn) {
  const rows = cells.filter((row) => !row.every(isEmpty));
  if (rows.length === 0) return undefined;
  const broken = rows.flat().find((value) => formulaError.test(value));
  if (broken) throw new Error(`une formule est en erreur : ${broken}`);

  const keys = [...rows[0], ...(keyValue ? rows.map(([key]) => key) : [])];
  if (keys.some((key) => typeof key === "object" && key !== null)) throw new Error("un lien vers un Google Sheet ne peut pas servir d'en-tête ou de clé");

  const [headers, ...lines] = rows.map((row, index) => (index === 0 ? row.map(String) : row));
  const special = headers.filter((header) => settings.keyRegex.test(header));
  if (special.length > 1) throw new Error(`une seule colonne spéciale par table : ${special.join(", ")}`);

  if (keyValue && special.length === 0 && Math.max(...rows.map((row) => row.findLastIndex((value) => !isEmpty(value)))) === 1) {
    const pairs = hasHeader ? lines : rows;
    const data = {};
    for (const [key, value] of pairs) setCell(data, String(key), value, settings, warn);
    return data;
  }

  const items = lines.map((line) => {
    const item = {};
    line.forEach((value, column) => {
      if (isEmpty(value) || special.includes(headers[column])) return;
      setCell(item, headers[column], value, settings, warn);
    });
    return item;
  });

  const [header] = special;
  if (!header) return items;
  const values = lines.map((line) => line[headers.indexOf(header)]);
  const parentPath = header.replace(settings.keyRegex, "");
  if (settings.splitRegex.test(parentPath)) {
    return nestItems(items, values, parentPath, settings.splitRegex, warn);
  }

  const data = {};
  values.forEach((key, index) => {
    if (isEmpty(key)) throw new Error(`une ligne n'a pas de valeur dans ${header}`);
    setPath(data, [key], items[index], warn);
  });
  return data;
}
