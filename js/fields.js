/* ==========================================================
   fields.js
   Regras dos terrenos: culturas, validação, criação, edição,
   áreas (polígonos) e remoção.
   ========================================================== */

import { gerarId } from './utils.js';
import {
  listarTerrenos,
  salvarTerreno,
  atualizarTerreno,
  apagarTerreno,
} from './storage.js';

/** Culturas aceitas. A chave é gravada; o valor é mostrado ao usuário. */
export const CULTURAS = {
  'cafe-conilon': 'Café Conilon',
  'pimenta-do-reino': 'Pimenta-do-reino',
};

const TAMANHO_MAXIMO_NOME = 60;

/* ---------- Validação e criação ---------- */

/**
 * Confere os dados do formulário.
 * @param {{nome: string, cultura: string}} dados
 * @returns {{valido: boolean, erros: Object, nome: string}}
 */
export function validarTerreno({ nome, cultura }) {
  const erros = {};
  const nomeLimpo = (nome ?? '').trim();

  if (!nomeLimpo) {
    erros.nome = 'Informe o nome do terreno.';
  } else if (nomeLimpo.length > TAMANHO_MAXIMO_NOME) {
    erros.nome = `Use no máximo ${TAMANHO_MAXIMO_NOME} caracteres.`;
  }

  if (!CULTURAS[cultura]) {
    erros.cultura = 'Escolha a cultura do terreno.';
  }

  return {
    valido: Object.keys(erros).length === 0,
    erros,
    nome: nomeLimpo,
  };
}

/**
 * Valida e salva um novo terreno.
 * @param {{nome: string, cultura: string}} dados
 * @returns {{ok: boolean, terreno?: Object, erros?: Object}}
 */
export function criarTerreno({ nome, cultura }) {
  const validacao = validarTerreno({ nome, cultura });

  if (!validacao.valido) {
    return { ok: false, erros: validacao.erros };
  }

  const terreno = {
    id: gerarId(),
    nome: validacao.nome,
    cultura,
    criadoEm: new Date().toISOString(),
    poligonos: [],
    areaHectares: 0,
  };

  salvarTerreno(terreno);
  return { ok: true, terreno };
}

/* ---------- Leitura ---------- */

/**
 * Retorna os terrenos salvos, do mais recente para o mais antigo.
 * @returns {Array<Object>}
 */
export function obterTerrenos() {
  return listarTerrenos().sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

/**
 * Busca um terreno pelo id.
 * @param {string} id
 * @returns {Object|null}
 */
export function obterTerrenoPorId(id) {
  return listarTerrenos().find((t) => t.id === id) ?? null;
}

/**
 * Nome legível da cultura.
 * @param {string} chave
 * @returns {string}
 */
export function nomeDaCultura(chave) {
  return CULTURAS[chave] ?? 'Cultura não informada';
}

/* ---------- Áreas (polígonos) ---------- */

/**
 * Adiciona um polígono confirmado ao terreno e recalcula a área total.
 * @param {string} terrenoId
 * @param {Object} geojson - Feature GeoJSON do polígono.
 * @param {number} areaHectares
 * @returns {{ok: boolean, erro?: string}}
 */
export function adicionarPoligono(terrenoId, geojson, areaHectares) {
  const terreno = obterTerrenoPorId(terrenoId);
  if (!terreno) {
    return { ok: false, erro: 'Terreno não encontrado.' };
  }

  const poligonos = [
    ...(terreno.poligonos ?? []),
    { id: gerarId(), geojson, areaHectares, criadoEm: new Date().toISOString() },
  ];

  const areaTotal = poligonos.reduce((soma, p) => soma + p.areaHectares, 0);

  const atualizado = {
    ...terreno,
    poligonos,
    areaHectares: Math.round(areaTotal * 100) / 100,
  };

  const salvo = atualizarTerreno(atualizado);
  return salvo
    ? { ok: true }
    : { ok: false, erro: 'Não foi possível salvar o polígono.' };
}

/**
 * Remove uma área do terreno e recalcula a área total.
 * @param {string} terrenoId
 * @param {string} poligonoId
 * @returns {{ok: boolean, erro?: string}}
 */
export function removerPoligono(terrenoId, poligonoId) {
  const terreno = obterTerrenoPorId(terrenoId);
  if (!terreno) {
    return { ok: false, erro: 'Terreno não encontrado.' };
  }

  const poligonosAtuais = terreno.poligonos ?? [];
  const poligonos = poligonosAtuais.filter((p) => p.id !== poligonoId);

  if (poligonos.length === poligonosAtuais.length) {
    return { ok: false, erro: 'Área não encontrada.' };
  }

  const areaTotal = poligonos.reduce((soma, p) => soma + p.areaHectares, 0);

  const atualizado = {
    ...terreno,
    poligonos,
    areaHectares: Math.round(areaTotal * 100) / 100,
  };

  const salvo = atualizarTerreno(atualizado);
  return salvo
    ? { ok: true }
    : { ok: false, erro: 'Não foi possível apagar a área.' };
}

/* ---------- Edição e remoção do terreno ---------- */

/**
 * Muda o nome de um terreno.
 * @param {string} terrenoId
 * @param {string} novoNome
 * @returns {{ok: boolean, erro?: string}}
 */
export function renomearTerreno(terrenoId, novoNome) {
  const nome = (novoNome ?? '').trim();

  if (!nome) {
    return { ok: false, erro: 'Informe um nome para o terreno.' };
  }
  if (nome.length > TAMANHO_MAXIMO_NOME) {
    return { ok: false, erro: `Use no máximo ${TAMANHO_MAXIMO_NOME} caracteres.` };
  }

  const terreno = obterTerrenoPorId(terrenoId);
  if (!terreno) {
    return { ok: false, erro: 'Terreno não encontrado.' };
  }

  const salvo = atualizarTerreno({ ...terreno, nome });
  return salvo
    ? { ok: true }
    : { ok: false, erro: 'Não foi possível salvar o nome.' };
}

/**
 * Remove um terreno inteiro, com todas as suas áreas.
 * @param {string} terrenoId
 * @returns {boolean}
 */
export function removerTerreno(terrenoId) {
  return apagarTerreno(terrenoId);
}