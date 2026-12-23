/* ==========================================================
   limites-mapa.js
   Camadas de referência para qualquer mapa do app: países do
   mundo, estados e municípios do Brasil (carregados conforme o
   mapa é movido), capitais e nomes.
   ========================================================== */

import { calcularLimites } from './geometry.js';
import { carregarEstados, carregarMunicipiosDaUf } from './limites.js';
import { carregarPaises } from './paises.js';

const FONTE_NOMES = ['Open Sans Regular', 'Arial Unicode MS Regular'];
const VAZIO = { type: 'FeatureCollection', features: [] };

/* Zooms das camadas. Ajuste aqui se quiser outro alcance. */
export const ZOOM_NOMES_PAISES = 6;        // nomes dos países até este zoom
export const ZOOM_CARREGAR_MUNICIPIOS = 6; // divisas dos municípios a partir daqui
export const ZOOM_NOMES_MUNICIPIOS = 8;    // nomes dos municípios a partir daqui; capitais até aqui

/**
 * Capitais dos estados brasileiros (coordenadas aproximadas do centro da cidade).
 * Ficam no código porque o IBGE não marca quais municípios são capitais.
 */
const CAPITAIS = [
  { nome: 'Rio Branco', lng: -67.81, lat: -9.97 },
  { nome: 'Maceió', lng: -35.73, lat: -9.67 },
  { nome: 'Macapá', lng: -51.07, lat: 0.03 },
  { nome: 'Manaus', lng: -60.02, lat: -3.12 },
  { nome: 'Salvador', lng: -38.51, lat: -12.97 },
  { nome: 'Fortaleza', lng: -38.54, lat: -3.73 },
  { nome: 'Brasília', lng: -47.93, lat: -15.78 },
  { nome: 'Vitória', lng: -40.31, lat: -20.32 },
  { nome: 'Goiânia', lng: -49.25, lat: -16.68 },
  { nome: 'São Luís', lng: -44.3, lat: -2.53 },
  { nome: 'Cuiabá', lng: -56.1, lat: -15.6 },
  { nome: 'Campo Grande', lng: -54.62, lat: -20.46 },
  { nome: 'Belo Horizonte', lng: -43.94, lat: -19.92 },
  { nome: 'Belém', lng: -48.5, lat: -1.46 },
  { nome: 'João Pessoa', lng: -34.86, lat: -7.12 },
  { nome: 'Curitiba', lng: -49.27, lat: -25.43 },
  { nome: 'Recife', lng: -34.88, lat: -8.05 },
  { nome: 'Teresina', lng: -42.8, lat: -5.09 },
  { nome: 'Rio de Janeiro', lng: -43.17, lat: -22.91 },
  { nome: 'Natal', lng: -35.21, lat: -5.79 },
  { nome: 'Porto Alegre', lng: -51.23, lat: -30.03 },
  { nome: 'Porto Velho', lng: -63.9, lat: -8.76 },
  { nome: 'Boa Vista', lng: -60.67, lat: 2.82 },
  { nome: 'Florianópolis', lng: -48.55, lat: -27.59 },
  { nome: 'São Paulo', lng: -46.63, lat: -23.55 },
  { nome: 'Aracaju', lng: -37.07, lat: -10.91 },
  { nome: 'Palmas', lng: -48.33, lat: -10.18 },
];

function capitaisComoFeatures() {
  return {
    type: 'FeatureCollection',
    features: CAPITAIS.map((capital) => ({
      type: 'Feature',
      properties: { nome: capital.nome },
      geometry: { type: 'Point', coordinates: [capital.lng, capital.lat] },
    })),
  };
}

/** Lista todos os pares [lng, lat] de uma geometria, inclusive MultiPolygon. */
function pontosDaGeometria(coordenadas) {
  if (typeof coordenadas[0] === 'number') return [coordenadas];
  return coordenadas.flatMap(pontosDaGeometria);
}

/** Ponto médio simples de um município, onde o nome é escrito. */
function pontoDoRotulo(feature) {
  const pontos = pontosDaGeometria(feature.geometry.coordinates);
  const soma = pontos.reduce(
    (acumulado, [lng, lat]) => [acumulado[0] + lng, acumulado[1] + lat],
    [0, 0]
  );
  return [soma[0] / pontos.length, soma[1] / pontos.length];
}

function rotuloDoMunicipio(feature) {
  const nome = feature.properties.nome;
  if (!nome) return null;

  return {
    type: 'Feature',
    properties: { nome },
    geometry: { type: 'Point', coordinates: pontoDoRotulo(feature) },
  };
}

/**
 * Adiciona as camadas de referência a um mapa já carregado.
 * As linhas ficam abaixo da camada indicada em `antesDe`, para que
 * os terrenos e a marcação continuem por cima.
 *
 * @param {maplibregl.Map} mapa
 * @param {{antesDe?: string, aoFalhar?: (texto: string) => void}} [opcoes]
 */
export async function adicionarLimites(mapa, { antesDe, aoFalhar = () => {} } = {}) {
  const caixasEstados = new Map();
  const municipiosPorUf = new Map();
  const ufsEmCarregamento = new Set();

  /* 1) Capitais: não dependem da internet, então entram logo */
  mapa.addSource('capitais', { type: 'geojson', data: capitaisComoFeatures() });

  mapa.addLayer({
    id: 'capitais-pontos',
    type: 'circle',
    source: 'capitais',
    maxzoom: ZOOM_NOMES_MUNICIPIOS,
    paint: {
      'circle-radius': 6,
      'circle-color': '#FFD54F',
      'circle-stroke-color': '#173E32',
      'circle-stroke-width': 2,
    },
  });

  mapa.addLayer({
    id: 'capitais-nomes',
    type: 'symbol',
    source: 'capitais',
    maxzoom: ZOOM_NOMES_MUNICIPIOS,
    layout: {
      'text-field': ['get', 'nome'],
      'text-font': FONTE_NOMES,
      'text-size': 13,
      'text-offset': [0, 1],
      'text-anchor': 'top',
      'text-allow-overlap': false,
    },
    paint: {
      'text-color': '#FFD54F',
      'text-halo-color': 'rgba(0, 0, 0, 0.9)',
      'text-halo-width': 2,
    },
  });

  /* 2) Municípios: fontes vazias, preenchidas conforme o mapa se move */
  mapa.addSource('municipios', { type: 'geojson', data: VAZIO });
  mapa.addSource('municipios-rotulos', { type: 'geojson', data: VAZIO });

  mapa.addLayer({
    id: 'municipios-linha',
    type: 'line',
    source: 'municipios',
    minzoom: ZOOM_CARREGAR_MUNICIPIOS,
    paint: {
      'line-color': '#B5E6A8',
      'line-width': 1,
      'line-opacity': 0.85,
    },
  }, antesDe);

  mapa.addLayer({
    id: 'municipios-nomes',
    type: 'symbol',
    source: 'municipios-rotulos',
    minzoom: ZOOM_NOMES_MUNICIPIOS,
    layout: {
      'text-field': ['get', 'nome'],
      'text-font': FONTE_NOMES,
      'text-size': 12,
      'text-allow-overlap': false,
      'text-padding': 2,
    },
    paint: {
      'text-color': '#FFFFFF',
      'text-halo-color': 'rgba(0, 0, 0, 0.85)',
      'text-halo-width': 1.5,
    },
  });

  /* 3) Países do mundo */
  try {
    const { contornos, rotulos } = await carregarPaises();

    mapa.addSource('paises', { type: 'geojson', data: contornos });
    mapa.addSource('paises-rotulos', { type: 'geojson', data: rotulos });

    mapa.addLayer({
      id: 'paises-linha',
      type: 'line',
      source: 'paises',
      paint: {
        'line-color': '#E8EEF9',
        'line-width': 1.2,
        'line-opacity': 0.8,
      },
    }, antesDe);

    mapa.addLayer({
      id: 'paises-nomes',
      type: 'symbol',
      source: 'paises-rotulos',
      maxzoom: ZOOM_NOMES_PAISES,
      layout: {
        'text-field': ['get', 'nome'],
        'text-font': FONTE_NOMES,
        'text-size': 13,
        'text-allow-overlap': false,
        'text-padding': 4,
      },
      paint: {
        'text-color': '#FFFFFF',
        'text-halo-color': 'rgba(0, 0, 0, 0.9)',
        'text-halo-width': 2,
      },
    });
  } catch (erro) {
    console.error('Não foi possível carregar os países:', erro);
    aoFalhar('Não foi possível carregar os países. Verifique a internet.');
  }

  /* 4) Estados do Brasil */
  try {
    const estados = await carregarEstados();

    estados.features.forEach((feature) => {
      caixasEstados.set(String(feature.properties.codarea), calcularLimites([feature]));
    });

    mapa.addSource('estados', { type: 'geojson', data: estados });

    mapa.addLayer({
      id: 'estados-linha',
      type: 'line',
      source: 'estados',
      paint: {
        'line-color': '#FFD54F',
        'line-width': 2,
      },
    }, antesDe);
  } catch (erro) {
    console.error('Não foi possível carregar os estados:', erro);
    aoFalhar('Não foi possível carregar as divisas dos estados.');
  }

  /* 5) Municípios sob demanda */

  /** Atualiza as fontes de municípios com tudo o que já foi carregado. */
  function atualizarFontesMunicipios() {
    const todos = [...municipiosPorUf.values()].flat();

    mapa.getSource('municipios').setData({ type: 'FeatureCollection', features: todos });
    mapa.getSource('municipios-rotulos').setData({
      type: 'FeatureCollection',
      features: todos.map(rotuloDoMunicipio).filter(Boolean),
    });
  }

  /** Estados cuja caixa se sobrepõe à área que o mapa está mostrando. */
  function ufsVisiveis() {
    const area = mapa.getBounds();
    const oeste = area.getWest();
    const leste = area.getEast();
    const sul = area.getSouth();
    const norte = area.getNorth();

    const visiveis = [];
    caixasEstados.forEach(([minLng, minLat, maxLng, maxLat], uf) => {
      const sobrepoe = !(maxLng < oeste || minLng > leste || maxLat < sul || minLat > norte);
      if (sobrepoe) visiveis.push(uf);
    });
    return visiveis;
  }

  /** Baixa os municípios dos estados visíveis que ainda não foram carregados. */
  async function carregarMunicipiosVisiveis() {
    if (caixasEstados.size === 0) return;
    if (mapa.getZoom() < ZOOM_CARREGAR_MUNICIPIOS) return;

    const pendentes = ufsVisiveis().filter(
      (uf) => !municipiosPorUf.has(uf) && !ufsEmCarregamento.has(uf)
    );
    if (pendentes.length === 0) return;

    pendentes.forEach((uf) => ufsEmCarregamento.add(uf));

    let algumCarregou = false;

    await Promise.all(
      pendentes.map(async (uf) => {
        try {
          municipiosPorUf.set(uf, await carregarMunicipiosDaUf(uf));
          algumCarregou = true;
        } catch (erro) {
          console.error(`Não foi possível carregar os municípios da UF ${uf}:`, erro);
          aoFalhar('Alguns municípios não carregaram. Mova o mapa para tentar de novo.');
        } finally {
          ufsEmCarregamento.delete(uf);
        }
      })
    );

    if (algumCarregou) atualizarFontesMunicipios();
  }

  mapa.on('moveend', carregarMunicipiosVisiveis);
  carregarMunicipiosVisiveis();
}