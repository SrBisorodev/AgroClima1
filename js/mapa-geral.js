/* ==========================================================
   mapa-geral.js
   Mapa da tela "Meus terrenos": áreas marcadas, alfinete de
   GPS (gps-alfinete.js) e camadas de referência (limites-mapa.js).
   ========================================================== */

import { obterTerrenos } from './fields.js';
import { calcularLimites } from './geometry.js';
import { corDoPoligono } from './preview.js';
import { irPara } from './navigation.js';
import { adicionarLimites } from './limites-mapa.js';
import { criarAlfinete } from './gps-alfinete.js';

/** Satélite e servidor de fontes para os textos do mapa. */
const ESTILO_SATELITE = {
  version: 8,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    satelite: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Imagens © Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [{ id: 'satelite', type: 'raster', source: 'satelite' }],
};

const CENTRO_PADRAO = [-40.9, -20.0]; // [longitude, latitude]: Espírito Santo

/* Limites de zoom. Ajuste aqui se quiser outro alcance. */
const ZOOM_MINIMO = 0;   // sem limite de afastamento: o mundo inteiro
const ZOOM_MAXIMO = 17;  // zoom útil para contornar um terreno

const el = {
  coordenadas: document.getElementById('coordenadas-pino'),
  mensagem: document.getElementById('mensagem-mapa-geral'),
  btnGps: document.getElementById('btn-meu-gps'),
  btnVerTodos: document.getElementById('btn-ver-terrenos'),
};

let mapa = null;
let alfinete = null;
let terrenos = [];

/* ---------- Apoio ---------- */

function mostrarMensagem(texto, erro = false) {
  el.mensagem.textContent = texto;
  el.mensagem.classList.toggle('erro', erro);
}

function atualizarCoordenadas(lng, lat) {
  el.coordenadas.textContent = `Alfinete: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

/** Features de todas as áreas de todos os terrenos. */
function featuresDeTodosOsTerrenos() {
  return terrenos.flatMap((terreno) =>
    (terreno.poligonos ?? []).map((poligono, indice) => ({
      type: 'Feature',
      properties: {
        terrenoId: terreno.id,
        cor: corDoPoligono(indice),
      },
      geometry: poligono.geojson.geometry,
    }))
  );
}

/**
 * Enquadra o mapa em todas as áreas dos terrenos.
 * @returns {boolean} false se não houver nenhuma área marcada.
 */
function enquadrarTodos() {
  const limites = calcularLimites(featuresDeTodosOsTerrenos());

  if (!limites) {
    mostrarMensagem('Você ainda não tem áreas marcadas no mapa.');
    return false;
  }

  mapa.fitBounds(
    [[limites[0], limites[1]], [limites[2], limites[3]]],
    { padding: 40, maxZoom: ZOOM_MAXIMO, duration: 600 }
  );
  return true;
}

/** Botão "Usar meu GPS": centraliza na sua posição. */
function centralizarNoGps() {
  if (!alfinete) return;

  const pronto = alfinete.centralizar();
  mostrarMensagem(pronto ? 'Mapa centralizado na sua posição.' : 'Procurando sua localização...');
}

/* ---------- Mapa ---------- */

function criarMapa() {
  mapa = new maplibregl.Map({
    container: 'mapa-geral',
    style: ESTILO_SATELITE,
    center: CENTRO_PADRAO,
    zoom: 11,
    minZoom: ZOOM_MINIMO,
    maxZoom: ZOOM_MAXIMO,
    dragRotate: false,
    pitchWithRotate: false,
  });

  mapa.on('error', (erro) => console.error('Erro no mapa:', erro));

  mapa.on('load', () => {
    mapa.addSource('terrenos', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: featuresDeTodosOsTerrenos() },
    });

    mapa.addLayer({
      id: 'terrenos-preenchimento',
      type: 'fill',
      source: 'terrenos',
      paint: {
        'fill-color': ['get', 'cor'],
        'fill-opacity': 0.4,
      },
    });

    mapa.addLayer({
      id: 'terrenos-contorno',
      type: 'line',
      source: 'terrenos',
      paint: {
        'line-color': '#FFFFFF',
        'line-width': 2,
      },
    });

    // Países, estados, municípios e capitais: ficam abaixo dos terrenos
    adicionarLimites(mapa, {
      antesDe: 'terrenos-preenchimento',
      aoFalhar: (texto) => mostrarMensagem(texto, true),
    });

    // Alfinete de GPS: por cima de tudo
    alfinete = criarAlfinete(mapa, {
      aoErro: (texto) => mostrarMensagem(texto, true),
      aoPosicionar: ({ lng, lat, precisao }) => {
        atualizarCoordenadas(lng, lat);
        mostrarMensagem(`Sua posição, com precisão de cerca de ${Math.round(precisao)} m.`);
      },
    });
    alfinete.ativar();

    mapa.on('click', 'terrenos-preenchimento', (evento) => {
      const id = evento.features?.[0]?.properties?.terrenoId;
      if (id) irPara('terreno', { id });
    });

    mapa.on('mouseenter', 'terrenos-preenchimento', () => {
      mapa.getCanvas().style.cursor = 'pointer';
    });

    mapa.on('mouseleave', 'terrenos-preenchimento', () => {
      mapa.getCanvas().style.cursor = '';
    });

    // Com áreas: enquadra todas. Sem áreas: vai até a sua posição.
    const temAreas = enquadrarTodos();
    if (!temAreas) {
      centralizarNoGps();
    }
  });
}

/* ---------- Inicialização ---------- */

function iniciar() {
  if (typeof maplibregl === 'undefined') {
    mostrarMensagem('Não foi possível carregar o mapa. Verifique a internet e recarregue a página.', true);
    return;
  }

  terrenos = obterTerrenos();

  el.btnGps.addEventListener('click', centralizarNoGps);
  el.btnVerTodos.addEventListener('click', enquadrarTodos);

  criarMapa();
}

iniciar();