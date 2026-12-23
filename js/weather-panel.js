/* ==========================================================
   weather-panel.js
   Desenha o painel de clima na tela de detalhes do terreno.
   Mostra apenas valores recebidos da Open-Meteo.
   ========================================================== */

import { obterTerrenoPorId } from './fields.js';
import { obterClima } from './weather.js';

const bloco = document.getElementById('bloco-clima');

const parametros = new URLSearchParams(window.location.search);
const terreno = parametros.get('id') ? obterTerrenoPorId(parametros.get('id')) : null;

const DIRECOES = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];

/* ---------- Apoio ---------- */

function criarElemento(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Formata um número com a unidade informada pela própria API. */
function formatarValor(valor, unidade = '') {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) {
    return '—';
  }
  const numero = Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return unidade ? `${numero} ${unidade}` : numero;
}

/** Converte graus (0 a 360) em direção cardinal: N, NE, L... */
function direcaoCardeal(graus) {
  if (graus === null || graus === undefined) return '—';
  return DIRECOES[Math.round(Number(graus) / 45) % 8];
}

/** Lê "2026-12-22T18:00" como data e hora, sem depender do fuso do aparelho. */
function formatarDataHoraApi(texto) {
  return texto ? texto.replace('T', ' ').slice(5) : '—';
}

function formatarDiaSemana(textoDia) {
  const [ano, mes, dia] = textoDia.split('-').map(Number);
  const data = new Date(ano, mes - 1, dia);
  return data.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

function formatarMomentoLocal(isoTexto) {
  return new Date(isoTexto).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Posição, nas listas horárias, da hora atual. */
function indiceHoraAtual(dados) {
  const agora = dados.current?.time?.slice(0, 13);
  const indice = (dados.hourly?.time ?? []).findIndex((t) => t.startsWith(agora));
  return indice >= 0 ? indice : 0;
}

function criarMetrica(rotulo, valor) {
  const cartao = criarElemento('div', 'clima-metrica');
  cartao.append(
    criarElemento('span', 'clima-metrica-rotulo', rotulo),
    criarElemento('span', 'clima-metrica-valor', valor)
  );
  return cartao;
}

function mostrarEstado(texto, erro = false) {
  bloco.replaceChildren(criarElemento('p', erro ? 'clima-aviso erro' : 'clima-aviso', texto));
}

/* ---------- Desenho do painel ---------- */

function renderizarClima({ status, dados, atualizadoEm }) {
  const unidades = dados.current_units ?? {};
  const atual = dados.current ?? {};
  const horas = dados.hourly ?? {};
  const dias = dados.daily ?? {};
  const indice = indiceHoraAtual(dados);
  const blocos = [];

  // Cabeçalho e aviso de dados antigos
  const cabecalho = criarElemento('div', 'clima-cabecalho');
  cabecalho.append(
    criarElemento('p', 'clima-titulo', 'Clima agora'),
    criarElemento('p', 'clima-atualizacao', `Atualizado em ${formatarMomentoLocal(atualizadoEm)}`)
  );
  blocos.push(cabecalho);

  if (status === 'desatualizado') {
    blocos.push(
      criarElemento(
        'p',
        'clima-aviso alerta',
        'Sem conexão. Estes dados estão desatualizados e são da última vez que o app se conectou.'
      )
    );
  }

  // Valores atuais
  const grade = criarElemento('div', 'clima-grade');
  grade.append(
    criarMetrica('Temperatura', formatarValor(atual.temperature_2m, unidades.temperature_2m)),
    criarMetrica('Umidade do ar', formatarValor(atual.relative_humidity_2m, unidades.relative_humidity_2m)),
    criarMetrica('Chance de chuva', formatarValor(horas.precipitation_probability?.[indice], '%')),
    criarMetrica('Precipitação', formatarValor(atual.precipitation, unidades.precipitation)),
    criarMetrica(
      'Vento',
      `${formatarValor(atual.wind_speed_10m, unidades.wind_speed_10m)} · ${direcaoCardeal(atual.wind_direction_10m)}`
    ),
    criarMetrica('Radiação solar', formatarValor(atual.shortwave_radiation, unidades.shortwave_radiation)),
    criarMetrica(
      'Evapotranspiração de hoje',
      formatarValor(dias.et0_fao_evapotranspiration?.[0], dados.daily_units?.et0_fao_evapotranspiration)
    )
  );
  blocos.push(grade);

  blocos.push(
    criarElemento(
      'p',
      'clima-nota',
      'Evapotranspiração é a água que sai do solo e das plantas. O valor de hoje é uma estimativa.'
    )
  );

  // Próximas 24 horas
  if (horas.time?.length) {
    blocos.push(criarElemento('h3', 'clima-secao-titulo', 'Próximas 24 horas'));

    const linhaHoras = criarElemento('div', 'clima-horas');
    for (let k = indice; k < Math.min(indice + 24, horas.time.length); k++) {
      const hora = criarElemento('div', 'clima-hora');
      hora.append(
        criarElemento('strong', '', formatarDataHoraApi(horas.time[k]).slice(-5)),
        criarElemento('span', '', formatarValor(horas.temperature_2m?.[k], horas.temperature_2m ? unidades.temperature_2m : '')),
        criarElemento('span', '', `chuva ${formatarValor(horas.precipitation_probability?.[k], '%')}`)
      );
      linhaHoras.append(hora);
    }
    blocos.push(linhaHoras);
  }

  // Próximos dias
  if (dias.time?.length) {
    blocos.push(criarElemento('h3', 'clima-secao-titulo', 'Próximos dias'));

    const lista = criarElemento('div', 'clima-dias');
    dias.time.forEach((dia, k) => {
      const linha = criarElemento('div', 'clima-dia');
      linha.append(
        criarElemento('span', '', formatarDiaSemana(dia)),
        criarElemento(
          'span',
          '',
          `${formatarValor(dias.temperature_2m_min?.[k], '°')} a ${formatarValor(dias.temperature_2m_max?.[k], '°C')}`
        ),
        criarElemento(
          'span',
          '',
          `chuva ${formatarValor(dias.precipitation_probability_max?.[k], '%')} · ${formatarValor(dias.precipitation_sum?.[k], 'mm')}`
        )
      );
      lista.append(linha);
    });
    blocos.push(lista);
  }

  bloco.replaceChildren(...blocos);
}

/* ---------- Inicialização ---------- */

async function iniciar() {
  if (!terreno) {
    bloco.hidden = true;
    return;
  }

  mostrarEstado('Carregando clima...');

  const resultado = await obterClima(terreno);

  switch (resultado.status) {
    case 'sem-area':
      mostrarEstado('Marque uma área no mapa para ver o clima deste terreno.');
      break;
    case 'offline-sem-dados':
      mostrarEstado('Sem internet e nenhum dado salvo. Conecte-se para carregar o clima.', true);
      break;
    case 'erro':
      mostrarEstado('Não foi possível obter o clima agora. Tente de novo mais tarde.', true);
      break;
    default:
      renderizarClima(resultado);
  }
}

iniciar();