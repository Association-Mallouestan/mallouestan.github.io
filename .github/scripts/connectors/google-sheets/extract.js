#!/usr/bin/env node
/** Commande : extrait les Google Sheets des dossiers « config » et « data » d'un Drive en YAML ou JSON. Voir README.md. */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { connectToGoogleDrive } from "../google-drive/google-api.mjs";
import { convert } from "./convert.js";
import { findFolder, listSheets } from "./folder.js";
import { resolveLinks } from "./links.js";
import { retry } from "./retry.js";
import { defaultSettings, readSettingsFile, settingsByFolder, settingsSheet } from "./settings.js";
import { readTables } from "./spreadsheet.js";
import { toYaml } from "./yaml.js";

/** Dossiers du Drive extraits en dur pour le moment. */
const sourceFolders = ["config", "data"];
const outputFolder = ".cache/google-sheets";
const usage = `Usage : node .github/scripts/connectors/google-sheets/extract.js [options]

  --list        afficher seulement les Google Sheets trouvés
  --only <nom>  extraire un seul classeur, ex. mappings/events ou data/courses
  --stdout      afficher le résultat au lieu de l'écrire dans ${outputFolder}/

Variables requises :
  GOOGLE_SERVICE_ACCOUNT_JSON  clé du compte de service (contenu JSON)
  GOOGLE_DRIVE_FOLDER_ID       identifiant du dossier Drive qui contient ${sourceFolders.map((f) => `« ${f} »`).join(" et ")}

Variable facultative :
  GOOGLE_SHEETS_DEBUG=true     affiche chaque import et chaque lien vers un autre Sheet`;

const warnFor = (name) => (message) => console.error(`Attention, ${name} : ${message}`);

/** Lit un classeur, liens compris, et le convertit. */
async function readBook(drive, { id, name }, settings) {
  const warn = warnFor(name);
  const tables = await resolveLinks(drive, await readTables(drive, id, warn), settings, warn, [`${id}#`]);
  return convert(name, tables, settings, warn);
}

/** Lit les réglages dans leur Sheet, sinon dans le fichier local, sinon garde les valeurs par défaut. */
async function readSettings(drive, sheets) {
  const sheet = sheets.find(({ name }) => name === settingsSheet);
  if (!sheet) return readSettingsFile();
  const { [settingsSheet]: values = {} } = await readBook(drive, sheet, defaultSettings);
  return values;
}

async function main() {
  // Les imports et les liens utilisent console.debug, qui reste muet sans cette variable.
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

  const sheetsBySource = [];
  for (const sourceFolder of sourceFolders) {
    const folderSheets = await listSheets(drive, await findFolder(drive, folderId, sourceFolder));
    sheetsBySource.push({ sourceFolder, sheets: folderSheets });
  }

  const allSheets = sheetsBySource.flatMap(({ sourceFolder, sheets }) =>
    sheets.map((sheet) => ({ ...sheet, sourceFolder, fullName: `${sourceFolder}/${sheet.name}` }))
  );
  const selectedSheets = allSheets.filter(
    ({ name, fullName }) => !options.only || name === options.only || fullName === options.only
  );
  if (selectedSheets.length === 0) {
    throw new Error(`Aucun Google Sheet${options.only ? ` nommé « ${options.only} »` : ""} dans les dossiers ${sourceFolders.join(", ")} du Drive`);
  }
  if (options.list) {
    for (const { fullName } of selectedSheets) console.log(fullName);
    return;
  }

  // Tout est converti avant d'écrire : en cas d'erreur, les anciens fichiers restent intacts.
  const files = new Map();
  const configSheets = sheetsBySource.find(({ sourceFolder }) => sourceFolder === "config")?.sheets ?? [];
  const settingsFor = settingsByFolder(await readSettings(drive, configSheets));
  for (const { id, name, sourceFolder, fullName } of selectedSheets) {
    const folder = path.dirname(name).split("/")[0];
    const settings = settingsFor(folder);
    const targetDir = path.join(outputFolder, sourceFolder);
    try {
      const outputs = await readBook(drive, { id, name }, settings);
      for (const [output, data] of Object.entries(outputs)) {
        const text = settings.format === "json" ? `${JSON.stringify(data, null, 2)}\n` : toYaml(data);
        const file = path.join(targetDir, `${output}.${settings.extension}`);
        if (path.relative(targetDir, file).startsWith("..")) throw new Error(`« ${file} » sort de ${targetDir}/`);
        if (files.has(file)) throw new Error(`« ${file} » existe déjà : deux classeurs ou feuilles portent le même nom`);
        files.set(file, text);
      }
    } catch (error) {
      throw new Error(`${fullName} : ${error.message}`, { cause: error });
    }
  }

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
