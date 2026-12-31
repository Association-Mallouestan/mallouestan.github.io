/** Étape 3 : lire les tables d'un classeur avec l'API Google Sheets. */

/**
 * @typedef {object} Table
 * @property {string} name Nom de la plage nommée, ou de la feuille.
 * @property {string} sheet Feuille qui contient la table.
 * @property {boolean} named Vrai pour une plage nommée.
 * @property {any[][]} cells Lignes de cellules ; nombres et booléens gardent leur type.
 */

/** Avertit si une cellule remplie touche le bas ou la droite d'une plage sans être dans une autre. */
function warnAround({ name, area }, areas, rows, warn) {
  const isForgotten = (row, column) => (rows[row]?.[column] ?? "") !== ""
    && !areas.some(({ top, bottom, left, right }) => row >= top && row < bottom && column >= left && column < right);

  const { top, bottom, left, right } = area;
  if (rows[bottom]?.some((_, column) => column >= left && column < right && isForgotten(bottom, column))) {
    warn(`la ligne ${bottom + 1} touche la plage « ${name} » sans en faire partie, elle est ignorée`);
  }
  if (rows.some((_, row) => row >= top && row < bottom && isForgotten(row, right))) {
    warn(`une colonne touche la droite de la plage « ${name} » sans en faire partie, elle est ignorée`);
  }
}

/**
 * Renvoie les plages nommées, et chaque feuille qui n'en contient aucune comme une seule table.
 * @param {{ request: (url: string) => Promise<Response> }} drive Connexion Google.
 * @param {string} id Identifiant du classeur.
 * @param {(message: string) => void} warn
 * @returns {Promise<Table[]>}
 */
export async function readTables(drive, id, warn) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${id}`;
  const fields = "sheets.properties(sheetId,title),namedRanges(name,range)";
  const book = await (await drive.request(`${url}?fields=${fields}`)).json();

  // Les feuilles sont lues en entier, puis découpées : on voit ainsi ce qui dépasse des plages.
  const parameters = new URLSearchParams({
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "FORMATTED_STRING",
  });
  for (const { properties } of book.sheets) parameters.append("ranges", `'${properties.title.replaceAll("'", "''")}'`);
  const { valueRanges } = await (await drive.request(`${url}/values:batchGet?${parameters}`)).json();

  // Google n'envoie pas le contenu de range si la table a été supprimée.
  const namedRanges = (book.namedRanges ?? []).filter(({ name, range = {} }) => {
    const valid = Object.keys(range).length > 0;
    if (!valid) warn(`plage nommée « ${name} » invalide, ignorée`);
    return valid;
  });

  return book.sheets.flatMap(({ properties: { sheetId = 0, title } }, index) => {
    const rows = valueRanges[index].values ?? [];
    // Google n'envoie pas non plus les valeurs à 0, ni les limites d'une plage ouverte (ex. A:C).
    const ranges = namedRanges.filter(({ range }) => (range.sheetId ?? 0) === sheetId).map(({ name, range }) => ({
      name,
      area: {
        top: range.startRowIndex ?? 0,
        bottom: range.endRowIndex ?? Infinity,
        left: range.startColumnIndex ?? 0,
        right: range.endColumnIndex ?? Infinity,
      },
    }));
    console.debug(`[feuille] « ${title} » : ${rows.length} ligne(s), ${ranges.length
      ? `plages ${ranges.map(({ name }) => name).join(", ")}` : "aucune plage, prise comme une seule table"}`);
    if (ranges.length === 0) return [{ name: title, sheet: title, named: false, cells: rows }];

    const areas = ranges.map(({ area }) => area);
    return ranges.map((range) => {
      warnAround(range, areas, rows, warn);
      const { top, bottom, left, right } = range.area;
      const cells = rows.slice(top, bottom).map((row) => row.slice(left, right));
      return { name: range.name, sheet: title, named: true, cells };
    });
  });
}
