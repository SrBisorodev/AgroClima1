/* ==========================================================
   weather.js
   Busca o clima na Open-Meteo para o ponto central do terreno.
   Guarda o último resultado para uso sem internet.
   Não inventa dados: se a busca falhar e não houver nada
   salvo, o status informa isso.
   ========================================================== */

import { calcularLimites } from './geometry.js';
import { lerClima, salvarClima } from './storage.js';

const URL_OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';

const VARIAVEIS_ATUAIS = [
  'temperature_2m',
  'relative_humidity_2m',
  'precipitation',
  'wind_speed_10m',
  'wind_direction_10m',
  'shortwave_radiation',
];

const VARIAVEIS_HORARIAS = [
  'temperature_2m',
  'relative_humidity_2m',
  'precipitation_probability',
  'precipitation',
  'wind_speed_10m',
  'wind_direction_10m',
  'shortwave_radiation',
  'et0_fao_evapotranspiration',
];

const VARIAVEIS_DIARIAS = [
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_sum',
  'precipitation_probability_max',
  'et0_fao_evapotranspiration',
  'wind_speed_10m_max',
  'shortwave_radiation_sum',
];

/**
 * Ponto central da área do terreno (centro da caixa que envolve os polígonos).
 * @param {Object} terreno
 * @returns {{lat: number, lng: number}|null}
 */
export function pontoCentral(terreno) {
  const features = (terreno.poligonos ?? []).map((p) => p.geojson);
  const limites = calcularLimites(features);
  if (!limites) return null;

  return {
    lat: (limites[1] + limites[3]) / 2,
    lng: (limites[0] + limites[2]) / 2,
  };
}

/** Faz a requisição à Open-Meteo e devolve o JSON. */
async function buscarNaRede(lat, lng) {
  const parametros = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    current: VARIAVEIS_ATUAIS.join(','),
    hourly: VARIAVEIS_HORARIAS.join(','),
    daily: VARIAVEIS_DIARIAS.join(','),
    timezone: 'auto',
    forecast_days: '7',
  });

  const resposta = await fetch(`${URL_OPEN_METEO}?${parametros}`);
  if (!resposta.ok) {
    throw new Error(`Open-Meteo respondeu com status ${resposta.status}`);
  }
  return resposta.json();
}

/**
 * Obtém o clima de um terreno.
 *
 * Status possíveis:
 * - 'sem-area': o terreno ainda não tem polígono.
 * - 'ok': dados novos, buscados agora.
 * - 'desatualizado': sem conexão; mostra os últimos dados salvos.
 * - 'offline-sem-dados': sem conexão e nada salvo.
 * - 'erro': a busca falhou e não há dados salvos.
 *
 * @param {Object} terreno
 * @returns {Promise<{status: string, dados?: Object, atualizadoEm?: string}>}
 */
export async function obterClima(terreno) {
  const ponto = pontoCentral(terreno);
  if (!ponto) {
    return { status: 'sem-area' };
  }

  const salvo = lerClima(terreno.id);

  if (!navigator.onLine) {
    return salvo
      ? { status: 'desatualizado', dados: salvo.dados, atualizadoEm: salvo.atualizadoEm }
      : { status: 'offline-sem-dados' };
  }

  try {
    const dados = await buscarNaRede(ponto.lat, ponto.lng);
    const atualizadoEm = new Date().toISOString();

    salvarClima(terreno.id, { dados, atualizadoEm });
    return { status: 'ok', dados, atualizadoEm };
  } catch (erro) {
    console.error('Falha ao buscar o clima:', erro);

    return salvo
      ? { status: 'desatualizado', dados: salvo.dados, atualizadoEm: salvo.atualizadoEm }
      : { status: 'erro' };
  }
}