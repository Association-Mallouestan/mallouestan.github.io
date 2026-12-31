/** Lit une cellule renvoyée par l'API Google Sheets, chips et dates comprises. */

const isChip = ({ chip = {} }) => Object.keys(chip).length > 0;

/** Google compte les dates en jours depuis le 30 décembre 1899. */
const isoDate = (days) => new Date(Date.UTC(1899, 11, 30) + Math.round(days * 86_400) * 1000).toISOString();

/**
 * - chip de fichier ou de lien : son adresse ;
 * - chip de personne : le nom affiché, jamais l'adresse e-mail ajoutée par l'API ;
 * - date : 2026-12-31, ou 2026-12-31T10:00:00 avec une heure, quel que soit l'affichage ;
 * - heure seule : le texte affiché ;
 * - menu déroulant, note, case à cocher, nombre, texte : la valeur elle-même.
 * @param {object} cell CellData de l'API.
 * @returns {string | number | boolean} "" si la cellule est vide.
 */
export function cellValue({ effectiveValue = {}, formattedValue = "", effectiveFormat, chipRuns = [] }) {
  if (chipRuns.some(isChip)) {
    // Chaque morceau va de son début à celui du suivant ; le texte autour des chips est gardé.
    return chipRuns.map(({ startIndex = 0, chip }, index) => (
      chip?.richLinkProperties?.uri ?? formattedValue.slice(startIndex, chipRuns[index + 1]?.startIndex))).join("");
  }
  const { numberValue, stringValue, boolValue } = effectiveValue;
  if (numberValue === undefined) return stringValue ?? boolValue ?? formattedValue;

  const type = effectiveFormat?.numberFormat?.type;
  if (type === "DATE") return isoDate(numberValue).slice(0, 10);
  if (type === "DATE_TIME") return isoDate(numberValue).slice(0, 19);
  return type === "TIME" ? formattedValue : numberValue;
}
