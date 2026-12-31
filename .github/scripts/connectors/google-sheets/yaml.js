/** Étape 7 : écrire le YAML avec js-yaml, dans le même style que les fichiers de config/. */
import { dump, timestampTag, visit } from "js-yaml";

/** Vrai pour une date qui existe, ex. 2026-12-31 mais pas 2026-02-30. */
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toJSON()?.startsWith(value);

/** Google envoie les dates en texte : on les marque comme dates, sinon js-yaml ajoute des guillemets. */
function markDates(documents) {
  visit(documents, (node) => {
    if (node.kind === "scalar" && isDate(node.value)) node.tag = timestampTag.tagName;
  });
}

/**
 * @param {object | object[]} data
 * @returns {string} Document YAML : une valeur par ligne, guillemets doubles seulement si nécessaire.
 */
export function toYaml(data) {
  return dump(data, { lineWidth: -1, noRefs: true, quoteStyle: "double", transform: markDates });
}
