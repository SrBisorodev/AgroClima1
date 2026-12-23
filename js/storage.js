/* ==========================================================
   storage.js
   Única camada que lê e grava os terrenos.
   Hoje usa localStorage. No futuro pode usar SQLite ou
   Supabase sem mudar os demais arquivos.
   ========================================================== */

const CHAVE_TERRENOS = 'agroclima:terrenos';

/**
 * Retorna todos os terrenos salvos.
 * Se os dados estiverem corrompidos, retorna lista vazia e registra o erro.
 * @returns {Array<Object>}
 */
export function listarTerrenos() {
  try {
    const bruto = localStorage.getItem(CHAVE_TERRENOS);
    return bruto ? JSON.parse(bruto) : [];
  } catch (erro) {
    console.error('Não foi possível ler os terrenos salvos:', erro);
    return [];
  }
}

/**
 * Adiciona um terreno à lista salva.
 * @param {Object} terreno
 * @returns {Object} O terreno salvo.
 */
export function salvarTerreno(terreno) {
  const terrenos = listarTerrenos();
  terrenos.push(terreno);
  localStorage.setItem(CHAVE_TERRENOS, JSON.stringify(terrenos));
  return terreno;
}

/**
 * Substitui um terreno salvo pelo mesmo id.
 * @param {Object} atualizado
 * @returns {boolean} true se o terreno foi encontrado e gravado.
 */
export function atualizarTerreno(atualizado) {
  const terrenos = listarTerrenos();
  const posicao = terrenos.findIndex((t) => t.id === atualizado.id);

  if (posicao === -1) return false;

  terrenos[posicao] = atualizado;
  localStorage.setItem(CHAVE_TERRENOS, JSON.stringify(terrenos));
  return true;
}

const CHAVE_PREFERENCIAS = 'agroclima:preferencias';

const PREFERENCIAS_PADRAO = {
  unidadeArea: 'hectares',
  idioma: 'pt-BR',
};

/**
 * Retorna as preferências do usuário, completando com os valores padrão.
 * @returns {Object}
 */
export function lerPreferencias() {
  try {
    const bruto = localStorage.getItem(CHAVE_PREFERENCIAS);
    return { ...PREFERENCIAS_PADRAO, ...(bruto ? JSON.parse(bruto) : {}) };
  } catch (erro) {
    console.error('Não foi possível ler as preferências:', erro);
    return { ...PREFERENCIAS_PADRAO };
  }
}

/**
 * Atualiza algumas preferências, mantendo as demais.
 * @param {Object} alteracoes - Exemplo: { idioma: 'pt-BR' }
 * @returns {Object} Preferências atualizadas.
 */
export function salvarPreferencias(alteracoes) {
  const novas = { ...lerPreferencias(), ...alteracoes };
  localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(novas));
  return novas;
}

const CHAVE_CLIMA = 'agroclima:clima';

/** Lê o mapa completo de climas salvos, indexado pelo id do terreno. */
function lerMapaClima() {
  try {
    const bruto = localStorage.getItem(CHAVE_CLIMA);
    return bruto ? JSON.parse(bruto) : {};
  } catch (erro) {
    console.error('Não foi possível ler o clima salvo:', erro);
    return {};
  }
}

/**
 * Retorna o último clima salvo de um terreno.
 * @param {string} terrenoId
 * @returns {{dados: Object, atualizadoEm: string}|null}
 */
export function lerClima(terrenoId) {
  return lerMapaClima()[terrenoId] ?? null;
}

/**
 * Salva o clima mais recente de um terreno.
 * @param {string} terrenoId
 * @param {{dados: Object, atualizadoEm: string}} registro
 */
export function salvarClima(terrenoId, registro) {
  const mapa = lerMapaClima();
  mapa[terrenoId] = registro;
  localStorage.setItem(CHAVE_CLIMA, JSON.stringify(mapa));
}

/**
 * Apaga um terreno e o clima salvo dele.
 * @param {string} id
 * @returns {boolean} true se o terreno existia.
 */
export function apagarTerreno(id) {
  const terrenos = listarTerrenos();
  const restantes = terrenos.filter((t) => t.id !== id);

  if (restantes.length === terrenos.length) return false;

  localStorage.setItem(CHAVE_TERRENOS, JSON.stringify(restantes));

  const mapaClima = lerMapaClima();
  delete mapaClima[id];
  localStorage.setItem(CHAVE_CLIMA, JSON.stringify(mapaClima));

  return true;
}