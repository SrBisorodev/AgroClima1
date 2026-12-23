/* ==========================================================
   utils.js
   Funções auxiliares usadas em vários módulos.
   ========================================================== */

/**
 * Gera um identificador único para cada terreno.
 * @returns {string}
 */
export function gerarId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Alternativa para navegadores antigos
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Formata um valor em hectares no padrão brasileiro.
 * Exemplo: 12.5 vira "12,50 ha".
 * @param {number} valor
 * @returns {string}
 */
export function formatarHectares(valor) {
  const numero = Number(valor ?? 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${numero} ha`;
}