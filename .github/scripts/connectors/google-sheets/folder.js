/** Étape 2 : trouver les Google Sheets d'un dossier Drive et de ses sous-dossiers. */

const folderType = "application/vnd.google-apps.folder";
const sheetType = "application/vnd.google-apps.spreadsheet";

/**
 * Trouve un sous-dossier par son nom.
 * @returns {Promise<string>} Identifiant du sous-dossier.
 */
export async function findFolder(drive, parentId, name) {
  const folders = (await drive.listFolder(parentId)).filter(({ mimeType }) => mimeType === folderType);
  const folder = folders.find((candidate) => candidate.name === name);
  if (!folder) {
    const names = folders.map((candidate) => candidate.name).join(", ") || "aucun";
    throw new Error(`Pas de dossier « ${name} » dans le dossier Drive. Dossiers visibles par le compte de service : ${names}`);
  }
  return folder.id;
}

/**
 * Liste les Google Sheets, sous-dossiers compris. Les autres fichiers sont ignorés.
 * @param {{ listFolder: (id: string) => Promise<object[]> }} drive Connexion Google.
 * @param {string} id Identifiant du dossier.
 * @param {string} [parent] Chemin du dossier, vide au départ.
 * @returns {Promise<{ id: string, name: string }[]>} name est le chemin, ex. « mappings/events ».
 */
export async function listSheets(drive, id, parent = "") {
  const sheets = [];
  for (const file of await drive.listFolder(id)) {
    const name = parent + file.name.replaceAll("/", "-");
    if (file.mimeType === sheetType) sheets.push({ id: file.id, name });
    if (file.mimeType === folderType) sheets.push(...(await listSheets(drive, file.id, `${name}/`)));
  }
  return sheets;
}
