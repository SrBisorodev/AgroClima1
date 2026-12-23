/* ==========================================================
   terreno.js
   Detalhes do terreno: mostra as áreas no mapa, permite
   selecionar uma área e apagá-la (com confirmação em dois
   toques). Se a última área for apagada, o terreno inteiro
   é removido.
   ========================================================== */

import { irPara } from './navigation.js';
import { obterTerrenoPorId, nomeDaCultura, removerPoligono, removerTerreno } from './fields.js';
import { calcularLimites } from './geometry.js';
import { corDoPoligono } from './preview.js';
import { formatarHectares } from './utils.js';

/** Mesmo estilo de satélite usado em mapa.html. */
const ESTILO_SATELITE = {
  version: 8,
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

const CENTRO_INICIAL = [-41.0, -20.3];
const TEMPO_CONFIRMACAO_MS = 4000;

const parametros = new URLSearchParams(window.location.search);
const terreno = parametros.get('id') ? obterTerrenoPorId(parametros.get('id')) : null;

if (terreno && !Array.isArray(terreno.poligonos)) {
  terreno.poligonos = [];
}

const el = {
  titulo: document.getElementById('titulo-terreno'),
  areaTotal: document.getElementById('area-total'),
  mensagem: document.getElementById('mensagem-terreno'),
  detalhes: document.getElementById('painel-detalhes'),
  btnExpandir: document.getElementById('btn-expandir'),
  lista: document.getElementById('lista-poligonos'),
  btnZoom: document.getElementById('btn-zoom-terreno'),
  btnApagar: document.getElementById('btn-apagar-area'),
  btnAdicionar: document.getElementById('btn-adicionar-area'),
};

const estado = {
  selecionadoId: null,
  aguardandoConfirmacao: false,
};

let mapa = null;
let temporizadorConfirmacao = null;

/* ---------- Apoio ---------- */

function mostrarMensagem(texto, erro = false) {
  el.mensagem.textContent = texto;
  el.mensagem.classList.toggle('erro', erro);
}

/**
 * Monta as features do mapa a partir das áreas do terreno.
 * A propriedade "selecionado" controla o destaque.
 */
function featuresDoTerreno() {
  return terreno.poligonos.map((poligono, indice) => ({
    type: 'Feature',
    properties: {
      id: poligono.id,
      cor: corDoPoligono(indice),
      selecionado: poligono.id === estado.selecionadoId,
    },
    geometry: poligono.geojson.geometry,
  }));
}

function atualizarMapa() {
  if (!mapa || !mapa.getSource('poligonos')) return;

  mapa.getSource('poligonos').setData({
    type: 'FeatureCollection',
    features: featuresDoTerreno(),
  });
}

/** Destaca o item selecionado na lista. */
function atualizarListaSelecao() {
  el.lista.querySelectorAll('.polygon-item').forEach((botao) => {
    const ativo = botao.dataset.id === estado.selecionadoId;
    botao.classList.toggle('selecionado', ativo);
    botao.setAttribute('aria-pressed', String(ativo));
  });
}

/** Ativa o botão de apagar só quando há uma área selecionada. */
function atualizarBotaoApagar() {
  el.btnApagar.disabled = !estado.selecionadoId;
  el.btnApagar.textContent = estado.aguardandoConfirmacao
    ? 'Toque de novo para confirmar'
    : 'Apagar área selecionada';
}

/** Cancela a confirmação pendente e volta o botão ao normal. */
function cancelarConfirmacao() {
  estado.aguardandoConfirmacao = false;
  clearTimeout(temporizadorConfirmacao);
  temporizadorConfirmacao = null;
  atualizarBotaoApagar();
}

/**
 * Enquadra o mapa em uma ou em todas as áreas.
 * @param {Array<Object>} features
 */
function enquadrar(features) {
  const limites = calcularLimites(features);
  if (!limites) return;

  mapa.fitBounds(
    [[limites[0], limites[1]], [limites[2], limites[3]]],
    { padding: 60, maxZoom: 18, duration: 600 }
  );
}


function centralizarNoTerreno() {
  if (!mapa) return;

  const features = featuresDoTerreno();

  // Com áreas marcadas: enquadra o terreno
  if (features.length > 0) {
    enquadrar(features);
    mostrarMensagem('Mapa centralizado no terreno.');
    return;
  }

  // Sem áreas: centraliza na sua posição atual
  if (!navigator.geolocation) {
    mostrarMensagem('Este terreno ainda não tem área marcada, e este aparelho não oferece localização.', true);
    return;
  }

  mostrarMensagem('Este terreno ainda não tem área marcada. Procurando sua localização...');

  navigator.geolocation.getCurrentPosition(
    (posicao) => {
      mapa.flyTo({
        center: [posicao.coords.longitude, posicao.coords.latitude],
        zoom: 16,
      });
      mostrarMensagem('Centralizado na sua posição. Marque uma área para ver o terreno aqui.');
    },
    () => {
      mostrarMensagem('Este terreno ainda não tem área marcada, e não foi possível obter sua localização.', true);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
  );
}

/* ---------- Seleção ---------- */

/**
 * Seleciona uma área. Tocar de novo na mesma desmarca.
 * @param {string} id
 */
function selecionarPoligono(id) {
  estado.selecionadoId = estado.selecionadoId === id ? null : id;

  atualizarMapa();
  atualizarListaSelecao();
  cancelarConfirmacao();

  const poligono = terreno.poligonos.find((p) => p.id === estado.selecionadoId);
  mostrarMensagem(
    poligono
      ? `Área selecionada: ${formatarHectares(poligono.areaHectares)}.`
      : 'Toque em uma área no mapa para ver os detalhes.'
  );
}

/** Enquadra o mapa em uma área específica. */
function irParaPoligono(id) {
  const feature = featuresDoTerreno().find((f) => f.properties.id === id);
  if (feature) enquadrar([feature]);
}

/* ---------- Apagar ---------- */

/**
 * Primeiro toque: pede confirmação.
 * Segundo toque (dentro do tempo limite): apaga a área.
 */
function apagarSelecionado() {
  if (!estado.selecionadoId) return;

  if (!estado.aguardandoConfirmacao) {
    estado.aguardandoConfirmacao = true;
    atualizarBotaoApagar();
    mostrarMensagem('Toque de novo para apagar esta área. Não é possível desfazer.', true);
    temporizadorConfirmacao = setTimeout(() => {
      cancelarConfirmacao();
      mostrarMensagem('Exclusão cancelada.');
    }, TEMPO_CONFIRMACAO_MS);
    return;
  }

  const resultado = removerPoligono(terreno.id, estado.selecionadoId);

  if (!resultado.ok) {
    cancelarConfirmacao();
    mostrarMensagem(resultado.erro, true);
    return;
  }

  cancelarConfirmacao();

  // Se não sobrou nenhuma área, o terreno inteiro é removido
  const terrenoAtual = obterTerrenoPorId(terreno.id);
  if (!terrenoAtual || terrenoAtual.poligonos.length === 0) {
    removerTerreno(terreno.id);
    mostrarMensagem('Terreno removido, pois não tinha mais áreas. Voltando...');
    setTimeout(() => irPara('inicio'), 700);
    return;
  }

  mostrarMensagem('Área apagada. Atualizando a tela...');
  window.location.reload();
}

/* ---------- Lista ---------- */

function renderizarLista() {
  const itens = terreno.poligonos.map((poligono, indice) => {
    const li = document.createElement('li');

    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'polygon-item';
    botao.dataset.id = poligono.id;
    botao.setAttribute('aria-pressed', 'false');

    const swatch = document.createElement('span');
    swatch.className = 'polygon-swatch';
    swatch.style.background = corDoPoligono(indice);

    const texto = document.createElement('span');
    texto.textContent = `Área ${indice + 1}: ${formatarHectares(poligono.areaHectares)}`;

    botao.append(swatch, texto);

    botao.addEventListener('click', () => {
      selecionarPoligono(poligono.id);
      irParaPoligono(poligono.id);
    });

    li.append(botao);
    return li;
  });

  el.lista.replaceChildren(...itens);
  el.lista.hidden = itens.length === 0;
}

/* ---------- Painel expansível ---------- */

function alternarDetalhes() {
  const estaRecolhido = el.detalhes.hidden;

  el.detalhes.hidden = !estaRecolhido;
  el.btnExpandir.setAttribute('aria-expanded', String(estaRecolhido));
  el.btnExpandir.textContent = estaRecolhido ? 'Ocultar' : 'Detalhes';
}

/* ---------- Mapa ---------- */

function criarMapa() {
  mapa = new maplibregl.Map({
    container: 'mapa',
    style: ESTILO_SATELITE,
    center: CENTRO_INICIAL,
    zoom: 11,
    maxZoom: 19,
    dragRotate: false,
    pitchWithRotate: false,
  });

  mapa.on('error', (erro) => console.error('Erro no mapa:', erro));

  mapa.on('load', () => {
    mapa.addSource('poligonos', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: featuresDoTerreno() },
    });

    mapa.addLayer({
      id: 'poligonos-preenchimento',
      type: 'fill',
      source: 'poligonos',
      paint: {
        'fill-color': ['get', 'cor'],
        'fill-opacity': ['case', ['get', 'selecionado'], 0.6, 0.3],
      },
    });

    mapa.addLayer({
      id: 'poligonos-contorno',
      type: 'line',
      source: 'poligonos',
      paint: {
        'line-color': '#FFFFFF',
        'line-width': ['case', ['get', 'selecionado'], 4, 2],
      },
    });

    mapa.on('click', 'poligonos-preenchimento', (evento) => {
      const feature = evento.features?.[0];
      if (feature) selecionarPoligono(feature.properties.id);
    });

    mapa.on('mouseenter', 'poligonos-preenchimento', () => {
      mapa.getCanvas().style.cursor = 'pointer';
    });

    mapa.on('mouseleave', 'poligonos-preenchimento', () => {
      mapa.getCanvas().style.cursor = '';
    });

    enquadrar(featuresDoTerreno());
  });
}

/* ---------- Inicialização ---------- */

function iniciar() {
  if (!terreno) {
    el.titulo.textContent = 'Terreno não encontrado';
    mostrarMensagem('Volte para Meus terrenos e escolha um terreno.', true);
    el.btnAdicionar.hidden = true;
    el.btnApagar.hidden = true;
    el.btnZoom.disabled = true;
    el.areaTotal.textContent = formatarHectares(0);
    return;
  }

  el.titulo.textContent = terreno.nome;
  el.areaTotal.textContent = formatarHectares(terreno.areaHectares);
  el.btnAdicionar.textContent = terreno.poligonos.length > 0
    ? 'Adicionar outra área'
    : 'Marcar área no mapa';

  el.btnAdicionar.addEventListener('click', () => {
    irPara('mapa', { id: terreno.id });
  });
  el.btnZoom.addEventListener('click', centralizarNoTerreno);
  el.btnExpandir.addEventListener('click', alternarDetalhes);
  el.btnApagar.addEventListener('click', apagarSelecionado);

  renderizarLista();
  atualizarBotaoApagar();

  if (terreno.poligonos.length === 0) {
    mostrarMensagem(`${nomeDaCultura(terreno.cultura)}: este terreno ainda não tem área marcada.`);
  } else {
    mostrarMensagem('Toque em uma área no mapa ou escolha pela lista.');
  }

  if (typeof maplibregl === 'undefined') {
    mostrarMensagem('Não foi possível carregar o mapa. Verifique a internet e recarregue a página.', true);
    return;
  }

  criarMapa();
}

iniciar();