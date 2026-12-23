/* ==========================================================
   maps.js
   Tela do mapa: marcação do perímetro do terreno sobre
   imagem de satélite, com alfinete de GPS, camadas de
   referência (países, estados, municípios e capitais),
   desfazer, remover pontos, reabrir, área calculada e
   confirmação.
   ========================================================== */

import { pontosParaPoligono, calcularAreaHectares, validarPoligono } from './geometry.js';
import { obterTerrenoPorId, adicionarPoligono } from './fields.js';
import { irPara } from './navigation.js';
import { adicionarLimites } from './limites-mapa.js';
import { criarAlfinete } from './gps-alfinete.js';

/** Imagem de satélite (ESRI World Imagery, sem chave de API). */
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

const CENTRO_INICIAL = [-41.0, -20.3]; // [longitude, latitude]: região do Espírito Santo
const ZOOM_INICIAL = 11;
const ZOOM_MAXIMO = 17;
const MARGEM_TOQUE = 14; // pixels de tolerância para tocar em um vértice
const VAZIO = { type: 'FeatureCollection', features: [] };

const parametros = new URLSearchParams(window.location.search);
const terreno = parametros.get('id') ? obterTerrenoPorId(parametros.get('id')) : null;

const el = {
  tela: document.getElementById('tela-mapa'),
  titulo: document.getElementById('titulo-terreno'),
  area: document.getElementById('area-valor'),
  mensagem: document.getElementById('mensagem-mapa'),
  gps: document.getElementById('btn-gps'),
  zoomMais: document.getElementById('btn-zoom-mais'),
  zoomMenos: document.getElementById('btn-zoom-menos'),
  desenhar: document.getElementById('btn-desenhar'),
  desfazer: document.getElementById('btn-desfazer'),
  limpar: document.getElementById('btn-limpar'),
  fechar: document.getElementById('btn-fechar'),
  confirmar: document.getElementById('btn-confirmar'),
};

const estado = {
  pontos: [],        // [{lng, lat}, ...]
  fechado: false,    // true quando o polígono foi fechado
  modoDesenho: true, // true = toques adicionam ou removem pontos
  salvando: false,
};

let mapa = null;
let alfinete = null;
let camadasProntas = false;

/* ---------- Apoio ---------- */

function formatarHectares(valor) {
  const numero = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${numero} ha`;
}

function mostrarMensagem(texto, erro = false) {
  el.mensagem.textContent = texto;
  el.mensagem.classList.toggle('erro', erro);
}

/* ---------- Atualização da tela ---------- */

function atualizarBotoes() {
  const temPontos = estado.pontos.length > 0;

  el.desenhar.classList.toggle('ativo', estado.modoDesenho);
  el.desenhar.setAttribute('aria-pressed', String(estado.modoDesenho));

  el.desfazer.disabled = !terreno || estado.fechado || !temPontos;
  el.limpar.disabled = !terreno || !temPontos;
  el.fechar.disabled = !terreno || (!estado.fechado && estado.pontos.length < 3);
  el.fechar.textContent = estado.fechado ? 'Reabrir' : 'Fechar polígono';
  el.confirmar.disabled = !terreno || !estado.fechado || estado.salvando;
}

function atualizarArea() {
  const area = estado.pontos.length >= 3
    ? calcularAreaHectares(pontosParaPoligono(estado.pontos))
    : 0;
  el.area.textContent = formatarHectares(area);
}

function atualizarDesenho() {
  if (!camadasProntas) return;

  const coordenadas = estado.pontos.map((p) => [p.lng, p.lat]);

  // Vértices: cada um guarda sua posição na lista, para poder ser removido
  mapa.getSource('desenho-pontos').setData({
    type: 'FeatureCollection',
    features: estado.pontos.map((p, idx) => ({
      type: 'Feature',
      properties: { idx },
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    })),
  });

  // Linha que une os pontos (fecha o contorno quando o polígono está fechado)
  let linha = VAZIO;
  if (coordenadas.length >= 2) {
    const coordenadasLinha = estado.fechado ? [...coordenadas, coordenadas[0]] : coordenadas;
    linha = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: coordenadasLinha },
    };
  }
  mapa.getSource('desenho-linha').setData(linha);

  // Área preenchida: só aparece com o polígono fechado
  const area = estado.fechado && estado.pontos.length >= 3
    ? pontosParaPoligono(estado.pontos)
    : VAZIO;
  mapa.getSource('desenho-area').setData(area);
}

function atualizarTela() {
  atualizarBotoes();
  atualizarArea();
  atualizarDesenho();
}

/* ---------- Ações de marcação ---------- */

function adicionarPonto(ponto) {
  estado.pontos.push(ponto);

  const faltam = 3 - estado.pontos.length;
  mostrarMensagem(
    faltam > 0
      ? `Marque mais ${faltam} ponto(s) para poder fechar.`
      : 'Continue contornando o terreno ou toque em "Fechar polígono".'
  );
  atualizarTela();
}

function removerPonto(indice) {
  estado.pontos.splice(indice, 1);
  mostrarMensagem('Ponto removido.');
  atualizarTela();
}

function desfazerUltimo() {
  if (estado.fechado || estado.pontos.length === 0) return;

  estado.pontos.pop();
  mostrarMensagem('Última ação desfeita.');
  atualizarTela();
}

function reiniciar() {
  estado.pontos = [];
  estado.fechado = false;
  mostrarMensagem('Marcação reiniciada. Toque no mapa para começar de novo.');
  atualizarTela();
}

function alternarFechamento() {
  // Se já estiver fechado, reabre para ajustar os pontos
  if (estado.fechado) {
    estado.fechado = false;
    mostrarMensagem('Polígono reaberto. Você pode ajustar os pontos.');
    atualizarTela();
    return;
  }

  const validacao = validarPoligono(estado.pontos);
  if (!validacao.valido) {
    mostrarMensagem(validacao.motivo, true);
    return;
  }

  estado.fechado = true;
  mostrarMensagem('Polígono fechado. Confira a área e toque em Confirmar.');
  atualizarTela();
}

function confirmarMarcacao() {
  if (!terreno || !estado.fechado) return;

  const feicao = pontosParaPoligono(estado.pontos);
  const area = calcularAreaHectares(feicao);
  const resultado = adicionarPoligono(terreno.id, feicao, area);

  if (!resultado.ok) {
    mostrarMensagem(resultado.erro, true);
    return;
  }

  estado.salvando = true;
  atualizarBotoes();
  mostrarMensagem(`Área de ${formatarHectares(area)} salva. Voltando para o terreno...`);
  setTimeout(() => irPara('terreno', { id: terreno.id }), 900);
}

/* ---------- Mapa e toques ---------- */

function aoClicarNoMapa(evento) {
  if (!terreno || !estado.modoDesenho) return;

  if (estado.fechado) {
    mostrarMensagem('Toque em "Reabrir" para ajustar os pontos.');
    return;
  }

  // Se o toque estiver sobre um ponto existente, remove esse ponto
  const { x, y } = evento.point;
  const vertices = mapa.queryRenderedFeatures(
    [[x - MARGEM_TOQUE, y - MARGEM_TOQUE], [x + MARGEM_TOQUE, y + MARGEM_TOQUE]],
    { layers: ['vertices'] }
  );

  if (vertices.length > 0) {
    removerPonto(Number(vertices[0].properties.idx));
    return;
  }

  adicionarPonto({ lng: evento.lngLat.lng, lat: evento.lngLat.lat });
}

/** Botão ◎: centraliza o mapa na sua posição do GPS. */
function centralizarNoGps() {
  if (!alfinete) return;

  const pronto = alfinete.centralizar();
  mostrarMensagem(pronto ? 'Mapa centralizado na sua posição.' : 'Procurando sua localização...');
}

function alternarModoDesenho() {
  estado.modoDesenho = !estado.modoDesenho;
  el.tela.classList.toggle('mapa-modo-desenho', estado.modoDesenho);

  mostrarMensagem(
    estado.modoDesenho
      ? 'Modo de marcação ligado. Toque no mapa para adicionar pontos.'
      : 'Modo de marcação desligado. Você pode mover o mapa livremente.'
  );
  atualizarBotoes();
}

function adicionarCamadas() {
  mapa.addSource('desenho-area', { type: 'geojson', data: VAZIO });
  mapa.addSource('desenho-linha', { type: 'geojson', data: VAZIO });
  mapa.addSource('desenho-pontos', { type: 'geojson', data: VAZIO });

  mapa.addLayer({
    id: 'area-preenchimento',
    type: 'fill',
    source: 'desenho-area',
    paint: { 'fill-color': '#26734D', 'fill-opacity': 0.3 },
  });

  mapa.addLayer({
    id: 'area-contorno',
    type: 'line',
    source: 'desenho-area',
    paint: { 'line-color': '#173E32', 'line-width': 2 },
  });

  mapa.addLayer({
    id: 'linha-desenho',
    type: 'line',
    source: 'desenho-linha',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#B5E6A8', 'line-width': 3 },
  });

  mapa.addLayer({
    id: 'vertices',
    type: 'circle',
    source: 'desenho-pontos',
    paint: {
      'circle-radius': 7,
      'circle-color': '#26734D',
      'circle-stroke-color': '#FFFFFF',
      'circle-stroke-width': 2,
    },
  });
}

function criarMapa() {
  mapa = new maplibregl.Map({
    container: 'mapa',
    style: ESTILO_SATELITE,
    center: CENTRO_INICIAL,
    zoom: ZOOM_INICIAL,
    minZoom: 0,
    maxZoom: ZOOM_MAXIMO,
    doubleClickZoom: false, // evita que dois toques rápidos criem dois pontos
    dragRotate: false,
    pitchWithRotate: false,
  });

  mapa.on('error', (erro) => console.error('Erro no mapa:', erro));

  mapa.on('load', () => {
    adicionarCamadas();

    // Países, estados, municípios e capitais: ficam abaixo da marcação
    adicionarLimites(mapa, {
      antesDe: 'area-preenchimento',
      aoFalhar: (texto) => console.warn(texto),
    });

    // Alfinete de GPS: por cima de tudo, para não atrapalhar a marcação
    alfinete = criarAlfinete(mapa, {
      aoErro: (texto) => mostrarMensagem(texto, true),
    });
    alfinete.ativar();

    camadasProntas = true;
    atualizarTela();
  });

  mapa.on('click', aoClicarNoMapa);
}

/* ---------- Inicialização ---------- */

function ligarEventos() {
  el.gps.addEventListener('click', centralizarNoGps);
  el.zoomMais.addEventListener('click', () => mapa?.zoomIn());
  el.zoomMenos.addEventListener('click', () => mapa?.zoomOut());
  el.desenhar.addEventListener('click', alternarModoDesenho);
  el.desfazer.addEventListener('click', desfazerUltimo);
  el.limpar.addEventListener('click', reiniciar);
  el.fechar.addEventListener('click', alternarFechamento);
  el.confirmar.addEventListener('click', confirmarMarcacao);
}

function iniciar() {
  el.tela.classList.toggle('mapa-modo-desenho', estado.modoDesenho);

  if (terreno) {
    el.titulo.textContent = terreno.nome;
    mostrarMensagem('Toque no mapa para começar a marcar o perímetro.');
  } else {
    el.titulo.textContent = 'Terreno não encontrado';
    mostrarMensagem('Volte para Meus terrenos e escolha um terreno.', true);
  }

  ligarEventos();

  if (typeof maplibregl === 'undefined') {
    mostrarMensagem('Não foi possível carregar o mapa. Verifique a internet e recarregue a página.', true);
    atualizarBotoes();
    return;
  }

  criarMapa();
  atualizarTela();
}

iniciar();