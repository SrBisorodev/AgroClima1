/* ==========================================================
   novo-terreno.js
   Liga o formulário de cadastro à lógica dos terrenos.
   Evita salvar duas vezes se o botão for tocado de novo.
   ========================================================== */

import { criarTerreno } from './fields.js';
import { irPara } from './navigation.js';

const formulario = document.getElementById('form-terreno');
const campoNome = document.getElementById('campo-nome');
const erroNome = document.getElementById('erro-nome');
const erroCultura = document.getElementById('erro-cultura');
const mensagemSucesso = document.getElementById('mensagem-sucesso');
const botaoSalvar = document.getElementById('btn-salvar');

let jaSalvou = false;

/** Mostra ou esconde a mensagem de erro de um campo. */
function mostrarErro(elementoErro, campoEntrada, mensagem) {
  elementoErro.textContent = mensagem ?? '';
  elementoErro.hidden = !mensagem;

  if (campoEntrada) {
    campoEntrada.setAttribute('aria-invalid', mensagem ? 'true' : 'false');
  }
}

function limparErros() {
  mostrarErro(erroNome, campoNome, '');
  mostrarErro(erroCultura, null, '');
}

function lerFormulario() {
  const dados = new FormData(formulario);
  return {
    nome: dados.get('nome') ?? '',
    cultura: dados.get('cultura') ?? '',
  };
}

formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  if (jaSalvou) return;

  limparErros();
  const resultado = criarTerreno(lerFormulario());

  if (!resultado.ok) {
    mostrarErro(erroNome, campoNome, resultado.erros.nome);
    mostrarErro(erroCultura, null, resultado.erros.cultura);

    if (resultado.erros.nome) {
      campoNome.focus();
    }
    return;
  }

  jaSalvou = true;
  botaoSalvar.disabled = true;
  mensagemSucesso.hidden = false;
  setTimeout(() => irPara('mapa', { id: resultado.terreno.id }), 900);
});