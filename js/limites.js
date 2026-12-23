/* ==========================================================
   limites.js
   Divisas de países (mundo inteiro), estados e municípios
   do Brasil, carregadas sob demanda para não pesar no celular.
   ========================================================== */

const IBGE_MALHAS = 'https://servicodados.ibge.gov.br/api/v3/malhas';
const IBGE_LOCALIDADES = 'https://servicodados.ibge.gov.br/api/v1/localidades';

/**
 * Países do mundo, da Natural Earth (domínio público).
 * Versão 110m: leve e rápida. Para mais detalhe, troque por
 * ne_50m_admin_0_countries.geojson, mas o arquivo fica bem maior.
 */
const URL_PAISES =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson';

/** Códigos IBGE dos 27 estados brasileiros. */
export const CODIGOS_UF = [
  '11', '12', '13', '14', '15', '16', '17',
  '21', '22', '23', '24', '25', '26', '27', '28', '29',
  '31', '32', '33', '35',
  '41', '42', '43',
  '50', '51', '52', '53',
];

/**
 * Qualidade "intermediaria" equilibra detalhe e tamanho.
 * Se o mapa ficar lento no celular, troque por "minima".
 */
const OPCOES = 'formato=application/vnd.geo+json&qualidade=intermediaria';

async function buscarJson(url) {
  const resposta = await fetch(url);
  if (!resposta.ok) {
    throw new Error(`Resposta ${resposta.status} para ${url}`);
  }
  return resposta.json();
}

/**
 * Divisas de todos os países. Cada feature traz NAME e NAME_PT.
 * @returns {Promise<Object>} FeatureCollection GeoJSON.
 */
export function carregarPaises() {
  return buscarJson(URL_PAISES);
}

/**
 * Divisas dos 27 estados do Brasil. Cada feature tem properties.codarea.
 * @returns {Promise<Object>} FeatureCollection GeoJSON.
 */
export function carregarEstados() {
  return buscarJson(`${IBGE_MALHAS}/paises/BR?${OPCOES}&intrarregiao=UF`);
}

/**
 * Divisas dos municípios de um estado, com o nome em properties.nome.
 * @param {string} codigoUf - Código IBGE do estado, por exemplo '32'.
 * @returns {Promise<Array<Object>>} Lista de features GeoJSON.
 */
export async function carregarMunicipiosDaUf(codigoUf) {
  const [malha, localidades] = await Promise.all([
    buscarJson(`${IBGE_MALHAS}/estados/${codigoUf}?${OPCOES}&intrarregiao=municipio`),
    buscarJson(`${IBGE_LOCALIDADES}/estados/${codigoUf}/municipios`),
  ]);

  const nomes = new Map(localidades.map((municipio) => [String(municipio.id), municipio.nome]));

  return malha.features.map((feature) => ({
    ...feature,
    properties: {
      ...feature.properties,
      nome: nomes.get(String(feature.properties.codarea)) ?? '',
    },
  }));
}