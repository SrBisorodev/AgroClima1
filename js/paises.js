/* ==========================================================
   paises.js
   Contornos e nomes de todos os países do mundo.
   Fonte: johan/world.geo.json (GitHub), um arquivo único com
   todos os países. Os nomes vêm em inglês.
   ========================================================== */

const URL_PAISES =
  'https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json';

/** Anéis externos de um Polygon ou de um MultiPolygon. */
function aneisExternos(geometria) {
  if (geometria.type === 'Polygon') return [geometria.coordinates[0]];
  return geometria.coordinates.map((poligono) => poligono[0]);
}

/**
 * Ponto onde o nome do país é escrito: o centro da parte mais
 * extensa do território. Assim o nome não cai em uma ilha distante.
 * @param {Object} feature
 * @returns {[number, number]|null} [lng, lat]
 */
export function pontoDeRotuloPais(feature) {
  let melhor = null;
  let maiorArea = -1;

  for (const anel of aneisExternos(feature.geometry)) {
    const lngs = anel.map((p) => p[0]);
    const lats = anel.map((p) => p[1]);
    const oeste = Math.min(...lngs);
    const leste = Math.max(...lngs);
    const sul = Math.min(...lats);
    const norte = Math.max(...lats);
    const area = (leste - oeste) * (norte - sul);

    if (area > maiorArea) {
      maiorArea = area;
      melhor = [(oeste + leste) / 2, (sul + norte) / 2];
    }
  }

  return melhor;
}

/**
 * Baixa os contornos de todos os países e prepara os pontos dos nomes.
 * @returns {Promise<{contornos: Object, rotulos: Object}>}
 */
export async function carregarPaises() {
  const resposta = await fetch(URL_PAISES);
  if (!resposta.ok) {
    throw new Error(`Não foi possível baixar os países (status ${resposta.status})`);
  }

  const colecao = await resposta.json();
  const features = colecao.features.filter((feature) => feature.geometry);

  const rotulos = features.flatMap((feature) => {
    const nome = feature.properties?.name;
    const ponto = pontoDeRotuloPais(feature);
    if (!nome || !ponto) return [];

    return [{
      type: 'Feature',
      properties: { nome },
      geometry: { type: 'Point', coordinates: ponto },
    }];
  });

  return {
    contornos: { type: 'FeatureCollection', features },
    rotulos: { type: 'FeatureCollection', features: rotulos },
  };
}