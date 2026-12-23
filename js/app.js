/* ==========================================================
   app.js
   Tela "Meus terrenos": lista os terrenos com prévia da área
   e leva para os detalhes ao tocar no cartão.
   ========================================================== */

import { irPara } from './navigation.js';
import { obterTerrenos, nomeDaCultura } from './fields.js';
import { formatarHectares } from './utils.js';
import { criarPreviaSvg } from './preview.js';

const elementos = {
  estadoVazio: document.getElementById('empty-state'),
  listaTerrenos: document.getElementById('field-list'),
  btnAdicionar: document.getElementById('btn-add-field'),
  btnPrimeiroTerreno: document.getElementById('btn-first-field'),
};

/**
 * Cria o cartão de um terreno.
 * Usa textContent, não innerHTML, para que nomes digitados
 * pelo usuário não sejam interpretados como código.
 * @param {Object} terreno
 * @returns {HTMLLIElement}
 */
function criarCartao(terreno) {
  const poligonos = terreno.poligonos ?? [];
  const quantidade = poligonos.length;

  const item = document.createElement('li');
  item.className = 'field-item';
  item.addEventListener('click', () => {
    irPara('terreno', { id: terreno.id });
  });

  const cabecalho = document.createElement('div');
  cabecalho.className = 'field-item-header';

  const nome = document.createElement('h2');
  nome.className = 'field-name';
  nome.textContent = terreno.nome;

  const cultura = document.createElement('span');
  cultura.className = 'field-culture';
  cultura.textContent = nomeDaCultura(terreno.cultura);

  cabecalho.append(nome, cultura);

  const area = document.createElement('p');
  area.className = 'field-meta';
  area.textContent = quantidade > 0
    ? `Área: ${formatarHectares(terreno.areaHectares)} · ${quantidade} polígono(s)`
    : 'Área: ainda não marcada';

  const previa = document.createElement('div');
  previa.className = 'field-map-preview';
  if (quantidade > 0) {
    previa.appendChild(criarPreviaSvg(poligonos.map((p) => p.geojson)));
  } else {
    previa.textContent = 'Sem área marcada';
  }

  item.append(cabecalho, area, previa);

  // Terreno sem marcação ganha um atalho direto para o mapa
  if (quantidade === 0) {
    const btnMarcar = document.createElement('button');
    btnMarcar.className = 'btn btn-primary btn-block';
    btnMarcar.type = 'button';
    btnMarcar.textContent = 'Marcar área no mapa';
    btnMarcar.addEventListener('click', (evento) => {
      evento.stopPropagation(); // impede de abrir também a tela de detalhes
      irPara('mapa', { id: terreno.id });
    });
    item.append(btnMarcar);
  }

  return item;
}

/**
 * Mostra a lista de terrenos ou a mensagem de lista vazia.
 * @param {Array<Object>} terrenos
 */
function renderizarTela(terrenos) {
  const temTerrenos = terrenos.length > 0;

  elementos.estadoVazio.hidden = temTerrenos;
  elementos.listaTerrenos.hidden = !temTerrenos;

  elementos.listaTerrenos.replaceChildren(...terrenos.map(criarCartao));
}

function ligarEventos() {
  elementos.btnAdicionar.addEventListener('click', () => {
    irPara('novoTerreno');
  });

  elementos.btnPrimeiroTerreno.addEventListener('click', () => {
    irPara('novoTerreno');
  });
}

function iniciar() {
  renderizarTela(obterTerrenos());
  ligarEventos();
}

iniciar();