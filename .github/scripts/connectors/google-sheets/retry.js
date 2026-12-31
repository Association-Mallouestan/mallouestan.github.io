/** Réessaie une requête Google après une panne passagère. */

/** Coupure réseau (TypeError de fetch), quota dépassé (429) ou panne de Google (5xx). */
const isTemporary = (error) => error instanceof TypeError || /returned (429|5\d\d):/.test(error.message);

/**
 * Lance une action, et recommence au plus six fois en une minute environ si la panne est passagère.
 * @template T
 * @param {() => Promise<T>} action
 * @returns {Promise<T>}
 */
export async function retry(action) {
  for (let delay = 1000; ; delay *= 2) {
    try {
      return await action();
    } catch (error) {
      if (delay > 32_000 || !isTemporary(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
