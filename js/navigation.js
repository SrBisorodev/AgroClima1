/* ==========================================================
   navigation.js
   Centraliza os caminhos das telas. Mostra o aviso "Abrindo..."
   enquanto a próxima página carrega e ignora toques repetidos.
   ========================================================== */

export const ROTAS = {
  inicio: 'index.html',
  novoTerreno: 'novo-terreno.html',
  mapa: 'mapa.html',
  terreno: 'terreno.html',
};

const TEMPO_LIMITE_MS = 15000;

let navegando = false;
let temporizador = null;

function mostrarAviso() {
  if (document.getElementById('aviso-navegacao')) return;

  const aviso = document.createElement('div');
  aviso.id = 'aviso-navegacao';
  aviso.className = 'aviso-navegacao';
  aviso.setAttribute('role', 'status');

  const pilula = document.createElement('div');
  pilula.className = 'aviso-navegacao-pilula';

  const bolinha = document.createElement('span');
  bolinha.className = 'aviso-navegacao-bolinha';

  const texto = document.createElement('span');
  texto.textContent = 'Abrindo...';

  pilula.append(bolinha, texto);
  aviso.append(pilula);
  document.body.append(aviso);
}

function esconderAviso() {
  navegando = false;
  clearTimeout(temporizador);
  document.getElementById('aviso-navegacao')?.remove();
}

// Quando o usuário volta pelo botão do navegador, a página pode reaparecer
// já com o aviso ligado. Esta linha o remove.
window.addEventListener('pageshow', (evento) => {
  if (evento.persisted) esconderAviso();
});

/**
 * Leva o usuário para outra tela do app.
 * @param {keyof typeof ROTAS} nome
 * @param {Record<string, string>} [parametros]
 */
export function irPara(nome, parametros = {}) {
  if (navegando) return;

  const caminho = ROTAS[nome];
  if (!caminho) {
    console.error(`Rota desconhecida: ${nome}`);
    return;
  }

  navegando = true;
  mostrarAviso();

  // Se a página não abrir em 15 segundos, libera o aviso para tentar de novo
  temporizador = setTimeout(esconderAviso, TEMPO_LIMITE_MS);

  const query = new URLSearchParams(parametros).toString();
  window.location.href = query ? `${caminho}?${query}` : caminho;
}