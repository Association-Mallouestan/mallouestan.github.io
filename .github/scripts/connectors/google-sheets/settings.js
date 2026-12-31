/** Étape 1 : préparer les réglages, avec les mêmes noms que dans config/connectors/google-sheets. */
import { readFile } from "node:fs/promises";
import { load } from "js-yaml";

/** @typedef {Record<string, string | boolean | RegExp>} Settings Réglages d'un dossier. */

/** Classeur des réglages dans le dossier config du Drive, et fichier local lu à défaut. */
export const settingsSheet = "connectors/google-sheets";
const settingsFile = `config/${settingsSheet}.yml`;

/** @type {Settings} Valeurs utilisées pour tout réglage absent. */
export const defaultSettings = {
  "file-by": "file",
  "array-regex": /\[\]$/,
  "key-regex": /^\$_/,
  "key-map-regex": /\{\}$/,
  "parent-scoped": false,
  "root-regex": /^root(_.*)?$/,
  format: "yaml",
  extension: "yml",
};

/** Transforme le texte « /regex/ » en regex ; les autres valeurs ne changent pas. */
function settingValue(value) {
  const regex = String(value).match(/^\/(.*)\/$/);
  return regex ? new RegExp(regex[1]) : value;
}

/** Refuse un réglage absent ou mal écrit, au lieu de l'ignorer. */
function checkSettings(settings) {
  const allowed = {
    "file-by": ["file", "sheet", "named", "folder"],
    format: ["yaml", "json"],
    "parent-scoped": [true, false],
  };
  for (const [key, values] of Object.entries(allowed)) {
    if (!values.includes(settings[key])) {
      throw new Error(`Réglages Google Sheets : ${key} vaut « ${settings[key]} », valeurs possibles : ${values.join(", ")}`);
    }
  }
  for (const key of ["array-regex", "key-regex", "key-map-regex", "root-regex"]) {
    if (!(settings[key] instanceof RegExp)) throw new Error(`Réglages Google Sheets : ${key} doit s'écrire /regex/, sans option après`);
  }
  return settings;
}

/** Lit le fichier local de réglages, s'il existe. */
export async function readSettingsFile() {
  try {
    const values = load(await readFile(settingsFile, "utf8"));
    console.debug(`[réglages] lus dans le fichier ${settingsFile}`);
    return values;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    console.debug("[réglages] aucun Sheet ni fichier, valeurs par défaut");
    return {};
  }
}

/**
 * Complète les réglages lus avec les valeurs par défaut, puis avec ceux de la section « folders ».
 * @param {object} values Contenu du Sheet ou du fichier de réglages.
 * @returns {(folder: string) => Settings} Donne les réglages d'un dossier situé dans config.
 */
export function settingsByFolder({ folders, ...values }) {
  return (folder) => {
    const settings = Object.entries({ ...defaultSettings, ...values, ...folders?.[folder] });
    return checkSettings(Object.fromEntries(settings.map(([key, value]) => [key, settingValue(value)])));
  };
}
