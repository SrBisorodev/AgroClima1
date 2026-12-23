/* ==========================================================
   preview.js
   Prévia leve dos polígonos em SVG (sem baixar mapas) e
   paleta de cores usada também no mapa da tela de detalhes.
   ========================================================== */

import { calcularLimites } from './geometry.js';

export const CORES_POLIGONOS = [
  '#26734D',
  '#D98C1F',
  '#3B6EA8',
  '#B5563F',
  '#7A4FA3',
  '#1F8A8A',
];

/**
 * Cor de um polígono, pelo seu índice na lista do terreno.
 * @param {number} indice
 * @returns {string}
 */
export function corDoPoligono(indice) {
  return CORES_POLIGONOS[indice % CORES_POLIGONOS.length];
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const LARGURA = 300;
const ALTURA = 160;
const MARGEM = 12;

/**
 * Cria a função que converte [lng, lat] em [x, y] no SVG.
 * Corrige a proporção: um grau de longitude é mais curto
 * que um grau de latitude, dependendo da latitude.
 */
function criarProjecao(limites) {
  const [minLng, minLat, maxLng, maxLat] = limites;
  const fatorLng = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);

  const larguraReal = Math.max((maxLng - minLng) * fatorLng, 1e-9);
  const alturaReal = Math.max(maxLat - minLat, 1e-9);

  const escala = Math.min(
    (LARGURA - MARGEM * 2) / larguraReal,
    (ALTURA - MARGEM * 2) / alturaReal
  );

  const deslocamentoX = (LARGURA - larguraReal * escala) / 2;
  const deslocamentoY = (ALTURA - alturaReal * escala) / 2;

  return ([lng, lat]) => [
    deslocamentoX + (lng - minLng) * fatorLng * escala,
    deslocamentoY + (maxLat - lat) * escala,
  ];
}

/**
 * Monta o contorno de um polígono no formato "d" do SVG.
 */
function caminhoDoPoligono(feature, projetar) {
  const anel = feature.geometry.coordinates[0];

  const partes = anel.map((ponto, indice) => {
    const [x, y] = projetar(ponto);
    return `${indice === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });

  return `${partes.join(' ')} Z`;
}

/**
 * Cria um SVG com todos os polígonos de um terreno.
 * @param {Array<Object>} features - Features GeoJSON dos polígonos.
 * @returns {SVGSVGElement}
 */
export function criarPreviaSvg(features) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${LARGURA} ${ALTURA}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Prévia da área do terreno');

  const limites = calcularLimites(features);
  if (!limites) return svg;

  const projetar = criarProjecao(limites);

  features.forEach((feature, indice) => {
    const cor = corDoPoligono(indice);
    const caminho = document.createElementNS(SVG_NS, 'path');

    caminho.setAttribute('d', caminhoDoPoligono(feature, projetar));
    caminho.setAttribute('fill', cor);
    caminho.setAttribute('fill-opacity', '0.35');
    caminho.setAttribute('stroke', cor);
    caminho.setAttribute('stroke-width', '2');
    caminho.setAttribute('stroke-linejoin', 'round');

    svg.appendChild(caminho);
  });

  return svg;
}