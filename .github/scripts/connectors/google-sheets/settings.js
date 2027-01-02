/** Étape 1 : préparer les réglages, avec les mêmes noms que dans config/connectors/google-sheets. */
import { readFile } from "node:fs/promises";
import { load } from "js-yaml";

/** @typedef {Record<string, string | boolean | RegExp>} Settings Réglages d'un dossier. */

/** Classeur des réglages dans le dossier config du Drive, et fichier local lu à défaut. */
export const settingsSheet = "connectors/google-sheets";
const settingsFile = `config/${settingsSheet}.yml`;

/** @type {Settings} Valeurs utilisées pour tout réglage absent. */
export const defaultSettings = {
  fileBy: "file",
  arrayRegex: /\[\]$/,
  keyRegex: /^\$_/,
  keyMapRegex: /\{\}$/,
  parentScoped: false,
  rootRegex: /^root(_.*)?$/,
  splitRegex: /[._]/,
  ignoreRegex: / /,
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
  const legacyKeys = Object.keys(settings).filter((key) => !/^[a-z][a-zA-Z0-9]*$/.test(key));
  if (legacyKeys.length > 0) {
    throw new Error(`Google Sheets settings must use camelCase: ${legacyKeys.join(", ")}`);
  }

  const allowed = {
    fileBy: ["file", "sheet", "named", "folder"],
    format: ["yaml", "json"],
    parentScoped: [true, false],
  };
  for (const [key, values] of Object.entries(allowed)) {
    if (!values.includes(settings[key])) {
      throw new Error(`Réglages Google Sheets : ${key} vaut « ${settings[key]} », valeurs possibles : ${values.join(", ")}`);
    }
  }
  for (const key of ["arrayRegex", "keyRegex", "keyMapRegex", "rootRegex", "splitRegex", "ignoreRegex"]) {
    if (!(settings[key] instanceof RegExp)) throw new Error(`Réglages Google Sheets : ${key} doit s'écrire /regex/, sans option après`);
  }
  return settings;
}

/** Lit le fichier local de réglages, s'il existe. */
export async function readSettingsFile() {
  try {
    return load(await readFile(settingsFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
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
    const folderValues = folders?.[folder] ?? {};
    const configured = { ...values, ...folderValues };
    const {
      pathSplitRegex,
      tableNameSplitRegex,
      ...current
    } = configured;
    const settings = Object.entries({
      ...defaultSettings,
      ...current,
      splitRegex: folderValues.splitRegex ?? folderValues.pathSplitRegex
        ?? values.splitRegex ?? values.pathSplitRegex ?? pathSplitRegex ?? defaultSettings.splitRegex,
      ignoreRegex: folderValues.ignoreRegex ?? folderValues.tableNameSplitRegex
        ?? values.ignoreRegex ?? values.tableNameSplitRegex ?? tableNameSplitRegex ?? defaultSettings.ignoreRegex,
    });
    return checkSettings(Object.fromEntries(settings.map(([key, value]) => [key, settingValue(value)])));
  };
}
