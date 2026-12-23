/* ==========================================================
   geometry.js
   Cálculos geográficos: polígonos em GeoJSON, área em
   hectares e validação. Não depende de bibliotecas externas.
   ========================================================== */

/** Raio médio da Terra, em metros. */
const RAIO_TERRA = 6378137;

/** Quantos metros quadrados existem em um hectare. */
const M2_POR_HECTARE = 10000;

/**
 * Converte os pontos desenhados no mapa em um polígono GeoJSON.
 * Atenção: GeoJSON usa [longitude, latitude], nessa ordem.
 * @param {Array<{lng: number, lat: number}>} pontos
 * @returns {Object} Feature GeoJSON do tipo Polygon.
 */
export function pontosParaPoligono(pontos) {
  if (!Array.isArray(pontos) || pontos.length < 3) {
    throw new Error('Um polígono precisa de pelo menos 3 pontos.');
  }

  // Coordenadas do anel: [lng, lat]
  const anel = pontos.map((p) => [p.lng, p.lat]);

  // O anel do GeoJSON precisa fechar no primeiro ponto
  const primeiro = anel[0];
  const ultimo = anel[anel.length - 1];
  if (primeiro[0] !== ultimo[0] || primeiro[1] !== ultimo[1]) {
    anel.push([...primeiro]);
  }

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [anel],
    },
  };
}

/**
 * Calcula a área de um polígono GeoJSON em hectares.
 * Usa a fórmula de área esférica, boa o suficiente para
 * terrenos rurais de tamanho comum.
 * @param {Object} feature - Feature GeoJSON do tipo Polygon.
 * @returns {number} Área em hectares, com 2 casas decimais.
 */
export function calcularAreaHectares(feature) {
  const anel = feature?.geometry?.coordinates?.[0];
  if (!anel || anel.length < 4) {
    return 0;
  }

  const rad = (graus) => (graus * Math.PI) / 180;
  let area = 0;

  for (let i = 0; i < anel.length - 1; i++) {
    const [lng1, lat1] = anel[i];
    const [lng2, lat2] = anel[i + 1];
    area += rad(lng2 - lng1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }

  area = Math.abs((area * RAIO_TERRA * RAIO_TERRA) / 2);
  const hectares = area / M2_POR_HECTARE;

  return Math.round(hectares * 100) / 100;
}

/**
 * Confere se o polígono é válido para salvar.
 * Regras: pelo menos 3 pontos distintos e nenhuma aresta
 * que cruze outra (polígono sem "laço" sobre si mesmo).
 * @param {Array<{lng: number, lat: number}>} pontos
 * @returns {{valido: boolean, motivo?: string}}
 */
export function validarPoligono(pontos) {
  if (!Array.isArray(pontos) || pontos.length < 3) {
    return { valido: false, motivo: 'Marque pelo menos 3 pontos.' };
  }

  if (poligonoAutoIntersecta(pontos)) {
    return {
      valido: false,
      motivo: 'As linhas se cruzam. Ajuste os pontos para contornar o terreno sem cruzamentos.',
    };
  }

  return { valido: true };
}

/* ---------- Funções internas ---------- */

/**
 * Verifica se duas arestas do polígono se cruzam.
 * Ignora arestas vizinhas, que sempre se encontram em um ponto.
 */
function poligonoAutoIntersecta(pontos) {
  const n = pontos.length;

  for (let i = 0; i < n; i++) {
    const a1 = pontos[i];
    const a2 = pontos[(i + 1) % n];

    for (let j = i + 2; j < n; j++) {
      // Pula a última aresta quando a primeira é vizinha dela
      if (i === 0 && j === n - 1) continue;

      const b1 = pontos[j];
      const b2 = pontos[(j + 1) % n];

      if (segmentosSeCruzam(a1, a2, b1, b2)) {
        return true;
      }
    }
  }

  return false;
}

/** Produto vetorial para saber a orientação de três pontos. */
function orientacao(p, q, r) {
  return (q.lng - p.lng) * (r.lat - p.lat) - (q.lat - p.lat) * (r.lng - p.lng);
}

/** Verifica se os segmentos p1-p2 e q1-q2 se cruzam. */
function segmentosSeCruzam(p1, p2, q1, q2) {
  const o1 = orientacao(p1, p2, q1);
  const o2 = orientacao(p1, p2, q2);
  const o3 = orientacao(q1, q2, p1);
  const o4 = orientacao(q1, q2, p2);

  return o1 * o2 < 0 && o3 * o4 < 0;
}

/**
 * Calcula a caixa que envolve uma lista de features GeoJSON.
 * @param {Array<Object>} features
 * @returns {[number, number, number, number]|null} [minLng, minLat, maxLng, maxLat]
 */
export function calcularLimites(features) {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  for (const feature of features) {
    for (const anel of feature?.geometry?.coordinates ?? []) {
      for (const [lng, lat] of anel) {
        minLng = Math.min(minLng, lng);
        minLat = Math.min(minLat, lat);
        maxLng = Math.max(maxLng, lng);
        maxLat = Math.max(maxLat, lat);
      }
    }
  }

  if (minLng === Infinity) return null;
  return [minLng, minLat, maxLng, maxLat];
}