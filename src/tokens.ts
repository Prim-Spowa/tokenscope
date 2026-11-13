/**
 * Estimation du nombre de tokens d'un texte.
 *
 * TokenScope fonctionne hors ligne : il n'appelle pas le tokenizer d'Anthropic.
 * On utilise donc une règle simple (nombre de caractères / ratio). Le ratio par
 * défaut (3,5 caractères par token) est une approximation raisonnable pour des
 * sorties de terminal ; il se règle avec --chars-per-token.
 *
 * Ce qui compte pour l'outil est la comparaison avant/après : les deux mesures
 * utilisent la même règle, donc le pourcentage d'économie reste fiable même si
 * la valeur absolue est approximative.
 */
export const DEFAULT_CHARS_PER_TOKEN = 3.5;

export function estimateTokens(text: string, charsPerToken: number = DEFAULT_CHARS_PER_TOKEN): number {
  if (!text) return 0;
  if (!(charsPerToken > 0)) throw new Error('charsPerToken doit être un nombre positif');
  return Math.ceil(text.length / charsPerToken);
}
