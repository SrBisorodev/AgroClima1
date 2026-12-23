/* ==========================================================
   edicao-terreno.js
   Editar o nome do terreno e excluí-lo, na tela de detalhes.
   Excluir pede confirmação em dois toques.
   ========================================================== */

import { obterTerrenoPorId, renomearTerreno, removerTerreno } from './fields.js';
import { irPara } from './navigation.js';

const TEMPO_CONFIRMACAO_MS = 4000;

const parametros = new URLSearchParams(window.location.search);
const terreno = parametros.get('id') ? obterTerrenoPorId(parametros.get('id')) : null;

const el = {
  secao: document.getElementById('secao-edicao'),
  btnEditar: document.getElementById('btn-editar-nome'),
  form: document.getElementById('form-nome'),
  input: document.getElementById('input-nome'),
  erro: document.getElementById('erro-nome-terreno'),
  btnCancelar: document.getElementById('btn-cancelar-nome'),
  titulo: document.getElementById('titulo-terreno'),
  mensagem: document.getElementById('mensagem-terreno'),
  btnExcluir: document.getElementById('btn-excluir-terreno'),
};

let aguardandoExclusao = false;
let temporizador = null;

function mostrarMensagem(texto, erro = false) {
  el.mensagem.textContent = texto;
  el.mensagem.classList.toggle('erro', erro);
}

function mostrarErroNome(texto) {
  el.erro.textContent = texto;
  el.erro.hidden = !texto;
}

function abrirEdicao() {
  el.input.value = terreno.nome;
  el.form.hidden = false;
  el.btnEditar.hidden = true;
  mostrarErroNome('');
  el.input.focus();
}

function fecharEdicao() {
  el.form.hidden = true;
  el.btnEditar.hidden = false;
  mostrarErroNome('');
}

function salvarNome(evento) {
  evento.preventDefault();

  const resultado = renomearTerreno(terreno.id, el.input.value);
  if (!resultado.ok) {
    mostrarErroNome(resultado.erro);
    return;
  }

  terreno.nome = el.input.value.trim();
  el.titulo.textContent = terreno.nome;
  fecharEdicao();
  mostrarMensagem('Nome atualizado.');
}

function cancelarExclusao() {
  aguardandoExclusao = false;
  clearTimeout(temporizador);
  el.btnExcluir.textContent = 'Excluir terreno';
}

/** Primeiro toque pede confirmação; o segundo, dentro do tempo, exclui. */
function excluirTerreno() {
  if (!aguardandoExclusao) {
    aguardandoExclusao = true;
    el.btnExcluir.textContent = 'Toque de novo para excluir';
    mostrarMensagem('Isso apaga o terreno e todas as suas áreas. Não é possível desfazer.', true);

    temporizador = setTimeout(() => {
      cancelarExclusao();
      mostrarMensagem('Exclusão cancelada.');
    }, TEMPO_CONFIRMACAO_MS);
    return;
  }

  cancelarExclusao();
  removerTerreno(terreno.id);
  mostrarMensagem('Terreno excluído. Voltando...');
  setTimeout(() => irPara('inicio'), 600);
}

function iniciar() {
  if (!terreno) {
    el.secao.hidden = true;
    return;
  }

  el.btnEditar.addEventListener('click', abrirEdicao);
  el.btnCancelar.addEventListener('click', fecharEdicao);
  el.form.addEventListener('submit', salvarNome);
  el.btnExcluir.addEventListener('click', excluirTerreno);
}

iniciar();