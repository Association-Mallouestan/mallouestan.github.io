/** Lit une cellule renvoyée par l'API Google Sheets, chips et dates comprises. */

const isChip = ({ chip = {} }) => Object.keys(chip).length > 0;

/** Google compte les dates en jours depuis le 30 décembre 1899. */
const isoDate = (days) => new Date(Date.UTC(1899, 11, 30) + Math.round(days * 86_400) * 1000).toISOString();

/**
 * Reconnaît un lien vers un Google Sheet, ou vers une feuille du même classeur (#gid=…).
 * Une adresse écrite en toutes lettres reste un texte : c'est un lien à afficher, pas des données à importer.
 * @returns {{ text: string, spreadsheet?: string, gid?: number, range?: string } | undefined}
 */
function sheetLink({ formattedValue: text = "", hyperlink = "", chipRuns = [] }) {
  const chips = chipRuns.filter(isChip);
  if (chips.length > 0 && chipRuns.length > 1) return undefined;
  const url = chips[0]?.chip.richLinkProperties?.uri ?? (/^https?:/.test(text) ? "" : hyperlink);
  const spreadsheet = url.match(/^https:\/\/docs\.google\.com\/spreadsheets(?:\/u\/\d+)?\/d\/([\w-]{20,})/)?.[1];
  const gid = url.match(/[?#&]gid=(\d+)/)?.[1];
  if (!spreadsheet && !url.startsWith("#gid=")) return undefined;
  // « range=A1:C20 » limite l'import ; « range=A1 » est seulement un endroit où aller.
  const range = decodeURIComponent(url.match(/[?#&]range=([^&#]*)/)?.[1] ?? "");
  return { text, spreadsheet, gid: gid === undefined ? undefined : Number(gid), range: range.includes(":") ? range : undefined };
}

/**
 * - lien ou chip vers un Google Sheet : objet de sheetLink, remplacé ensuite par les données ;
 * - chip de fichier ou de lien : son adresse ;
 * - chip de personne : le nom affiché, jamais l'adresse e-mail ajoutée par l'API ;
 * - date : 2026-12-31, ou 2026-12-31T10:00:00 avec une heure, quel que soit l'affichage ;
 * - heure seule : le texte affiché ;
 * - menu déroulant, note, case à cocher, nombre, texte : la valeur elle-même.
 * @param {object} cell CellData de l'API.
 * @returns {string | number | boolean | object} "" si la cellule est vide.
 */
export function cellValue(cell) {
  const { effectiveValue = {}, formattedValue = "", effectiveFormat, chipRuns = [] } = cell;
  const link = sheetLink(cell);
  if (link) return link;
  if (chipRuns.some(isChip)) {
    // Chaque morceau va de son début à celui du suivant ; le texte autour des chips est gardé.
    return chipRuns.map(({ startIndex = 0, chip }, index) => (
      chip?.richLinkProperties?.uri ?? formattedValue.slice(startIndex, chipRuns[index + 1]?.startIndex))).join("");
  }
  const { numberValue, stringValue, boolValue, errorValue } = effectiveValue;
  // Un IMPORTRANGE pas encore chargé affiche un simple texte, traduit : on le signale comme une erreur.
  if (errorValue?.type === "LOADING") return "#LOADING!";
  if (numberValue === undefined) return stringValue ?? boolValue ?? formattedValue;

  const type = effectiveFormat?.numberFormat?.type;
  if (type === "DATE") return isoDate(numberValue).slice(0, 10);
  if (type === "DATE_TIME") return isoDate(numberValue).slice(0, 19);
  return type === "TIME" ? formattedValue : numberValue;
}
