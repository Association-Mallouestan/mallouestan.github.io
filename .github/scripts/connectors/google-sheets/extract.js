#!/usr/bin/env node
/** Commande : extrait les Google Sheets du dossier config d'un Drive en YAML ou JSON. Voir README.md. */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { connectToGoogleDrive } from "../google-drive/google-api.mjs";
import { convert } from "./convert.js";
import { findFolder, listSheets } from "./folder.js";
import { retry } from "./retry.js";
import { defaultSettings, readSettingsFile, settingsByFolder, settingsSheet } from "./settings.js";
import { readTables } from "./spreadsheet.js";
import { toYaml } from "./yaml.js";

/** Seul ce dossier du Drive est transformé. */
const sourceFolder = "config";
const outputFolder = ".cache/google-sheets";
const usage = `Usage : node .github/scripts/connectors/google-sheets/extract.js [options]

  --list        afficher seulement les Google Sheets trouvés
  --only <nom>  extraire un seul classeur, ex. mappings/events
  --stdout      afficher le résultat au lieu de l'écrire dans ${outputFolder}/

Variables requises :
  GOOGLE_SERVICE_ACCOUNT_JSON  clé du compte de service (contenu JSON)
  GOOGLE_DRIVE_FOLDER_ID       identifiant du dossier Drive qui contient « ${sourceFolder} »

Variable facultative :
  GOOGLE_SHEETS_DEBUG=true     affiche chaque étape`;

const warnFor = (name) => (message) => console.error(`Attention, ${name} : ${message}`);

/** Lit les réglages dans leur Sheet, sinon dans le fichier local, sinon garde les valeurs par défaut. */
async function readSettings(drive, sheets) {
  const sheet = sheets.find(({ name }) => name === settingsSheet);
  if (!sheet) return readSettingsFile();
  const warn = warnFor(sheet.name);
  const { [settingsSheet]: values = {} } = convert(settingsSheet, await readTables(drive, sheet.id, warn), defaultSettings, warn);
  console.debug(`[réglages] lus dans le Sheet ${sourceFolder}/${settingsSheet}`);
  return values;
}

async function main() {
  // Les étapes utilisent console.debug, qui reste muet sans cette variable.
  if (process.env.GOOGLE_SHEETS_DEBUG !== "true") console.debug = () => {};

  const { values: options } = parseArgs({
    options: { list: { type: "boolean" }, only: { type: "string" }, stdout: { type: "boolean" } },
  });
  const { GOOGLE_SERVICE_ACCOUNT_JSON: serviceAccount, GOOGLE_DRIVE_FOLDER_ID: folderId } = process.env;
  if (!serviceAccount) throw new Error(`GOOGLE_SERVICE_ACCOUNT_JSON est vide.\n\n${usage}`);
  if (!folderId) throw new Error(`GOOGLE_DRIVE_FOLDER_ID est vide.\n\n${usage}`);

  const google = await retry(() => connectToGoogleDrive(serviceAccount));
  const drive = {
    listFolder: (id) => retry(() => google.listFolder(id)),
    request: (url) => retry(() => google.request(url)),
  };
  console.debug("[connexion] compte de service accepté par Google");
  const allSheets = await listSheets(drive, await findFolder(drive, folderId, sourceFolder));
  console.debug(`[dossier] ${allSheets.length} classeur(s) dans ${sourceFolder} : ${allSheets.map(({ name }) => name).join(", ")}`);
  const sheets = allSheets.filter(({ name }) => !options.only || name === options.only);
  if (sheets.length === 0) throw new Error(`Aucun Google Sheet${options.only ? ` nommé « ${options.only} »` : ""} dans le dossier ${sourceFolder} du Drive`);
  if (options.list) {
    for (const { name } of sheets) console.log(name);
    return;
  }

  // Tout est converti avant d'écrire : en cas d'erreur, les anciens fichiers restent intacts.
  const files = new Map();
  const settingsFor = settingsByFolder(await readSettings(drive, allSheets));
  for (const { id, name } of sheets) {
    const folder = path.dirname(name).split("/")[0];
    const settings = settingsFor(folder);
    const warn = warnFor(name);
    console.debug(`[classeur] lecture de ${name} ; dossier ${folder}, file-by ${settings["file-by"]}, format ${settings.format}`);
    try {
      const outputs = convert(name, await readTables(drive, id, warn), settings, warn);
      for (const [output, data] of Object.entries(outputs)) {
        const text = settings.format === "json" ? `${JSON.stringify(data, null, 2)}\n` : toYaml(data);
        const file = path.join(outputFolder, `${output}.${settings.extension}`);
        if (path.relative(outputFolder, file).startsWith("..")) throw new Error(`« ${file} » sort de ${outputFolder}/`);
        if (files.has(file)) throw new Error(`« ${file} » existe déjà : deux classeurs ou feuilles portent le même nom`);
        files.set(file, text);
        console.debug(`[classeur] ${name} donne ${file}`);
      }
    } catch (error) {
      throw new Error(`${name} : ${error.message}`, { cause: error });
    }
  }

  console.debug(`[extraction] terminée : ${files.size} fichier(s) prêts, le merge n'est pas encore fait`);
  if (options.stdout) {
    for (const [file, text] of files) console.log(`# ${file}\n${text}`);
    return;
  }
  // Une extraction complète repart d'un dossier vide, pour ne pas garder de fichiers périmés.
  if (!options.only) await rm(outputFolder, { recursive: true, force: true });
  for (const [file, text] of files) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
    console.log(file);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
