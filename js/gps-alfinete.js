/* ==========================================================
   gps-alfinete.js
   Alfinete da sua posição (GPS) para qualquer mapa do app.
   O alfinete e o círculo de precisão são camadas do próprio
   mapa, então ficam presos à coordenada quando o mapa se move.
   ========================================================== */

const ID_ICONE = 'alfinete-gps';
const VAZIO = { type: 'FeatureCollection', features: [] };
const OPCOES_GPS = { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 };

/**
 * Desenha o alfinete: cabeça com gradiente verde, borda branca,
 * sombra suave e um ponto central. A ponta fica na parte de baixo.
 * @returns {ImageData}
 */
function desenharIcone() {
  const tamanho = 96;
  const canvas = document.createElement('canvas');
  canvas.width = tamanho;
  canvas.height = tamanho;
  const ctx = canvas.getContext('2d');

  // Forma do alfinete: começa na ponta, sobe pelo lado esquerdo,
  // faz a cabeça redonda e desce pelo lado direito até a ponta
  const desenharContorno = () => {
    ctx.beginPath();
    ctx.moveTo(48, 92);
    ctx.bezierCurveTo(30, 68, 22, 54, 22, 36);
    ctx.arc(48, 36, 26, Math.PI, 2 * Math.PI);
    ctx.bezierCurveTo(74, 54, 66, 68, 48, 92);
    ctx.closePath();
  };

  // Preenchimento em gradiente, com sombra suave
  ctx.shadowColor = 'rgba(12, 34, 26, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const gradiente = ctx.createLinearGradient(0, 10, 0, 92);
  gradiente.addColorStop(0, '#3A9A68');
  gradiente.addColorStop(1, '#173E32');
  ctx.fillStyle = gradiente;
  desenharContorno();
  ctx.fill();

  // Borda branca, sem sombra
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FFFFFF';
  desenharContorno();
  ctx.stroke();

  // Círculo branco com ponto verde no centro da cabeça
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(48, 36, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#26734D';
  ctx.beginPath();
  ctx.arc(48, 36, 5.5, 0, Math.PI * 2);
  ctx.fill();

  return ctx.getImageData(0, 0, tamanho, tamanho);
}

/**
 * Círculo aproximado em volta de um ponto, com raio em metros.
 * Mostra a margem de erro do GPS.
 */
function circuloNaTerra(lng, lat, raioMetros, passos = 48) {
  const raioLat = raioMetros / 111320;
  const raioLng = raioMetros / (111320 * Math.cos((lat * Math.PI) / 180));

  const pontos = [];
  for (let i = 0; i <= passos; i++) {
    const angulo = (i / passos) * Math.PI * 2;
    pontos.push([lng + raioLng * Math.cos(angulo), lat + raioLat * Math.sin(angulo)]);
  }
  return [pontos];
}

function mensagemDoErro(erro) {
  switch (erro.code) {
    case 1:
      return 'Permissão de localização negada. Libere o acesso à localização nas configurações do navegador.';
    case 2:
      return 'Não foi possível determinar sua posição. Tente de novo em um lugar com céu aberto.';
    case 3:
      return 'A busca pela sua posição demorou demais. Tente de novo.';
    default:
      return 'Não foi possível obter sua localização.';
  }
}

/**
 * Cria o alfinete de GPS para um mapa.
 * Chame `ativar()` depois que o mapa carregar.
 *
 * @param {maplibregl.Map} mapa
 * @param {{aoErro?: (texto: string) => void, aoPosicionar?: (p: {lng: number, lat: number, precisao: number}) => void}} [opcoes]
 */
export function criarAlfinete(mapa, { aoErro = () => {}, aoPosicionar = () => {} } = {}) {
  let idWatch = null;
  let ultimaPosicao = null;
  let centralizarNaProxima = false;

  /** Move o alfinete e o círculo para a posição recebida. */
  function atualizarVisual(lng, lat, precisao) {
    mapa.getSource('gps-precisao').setData({
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: circuloNaTerra(lng, lat, precisao) },
      }],
    });

    mapa.getSource('gps-ponto').setData({
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        properties: {},
        geometry: { type: 'Point', coordinates: [lng, lat] },
      }],
    });
  }

  function aoReceber(posicao) {
    const { latitude: lat, longitude: lng, accuracy } = posicao.coords;

    ultimaPosicao = [lng, lat];
    atualizarVisual(lng, lat, accuracy);
    aoPosicionar({ lng, lat, precisao: accuracy });

    if (centralizarNaProxima) {
      centralizarNaProxima = false;
      mapa.flyTo({ center: ultimaPosicao, zoom: 16 });
    }
  }

  /** Liga o acompanhamento contínuo do GPS, se ainda não estiver ligado. */
  function iniciar() {
    if (!navigator.geolocation) {
      aoErro('Este aparelho não oferece localização.');
      return;
    }
    if (idWatch !== null) return;

    idWatch = navigator.geolocation.watchPosition(
      aoReceber,
      (erro) => aoErro(mensagemDoErro(erro)),
      OPCOES_GPS
    );
  }

  /** Desliga o GPS, para economizar bateria. */
  function parar() {
    if (idWatch === null) return;
    navigator.geolocation.clearWatch(idWatch);
    idWatch = null;
  }

  /**
   * Centraliza o mapa na sua posição.
   * @returns {boolean} true se já havia posição; false se ainda está buscando.
   */
  function centralizar() {
    if (ultimaPosicao) {
      mapa.flyTo({ center: ultimaPosicao, zoom: 16 });
      return true;
    }
    centralizarNaProxima = true;
    iniciar();
    return false;
  }

  /** Cria as camadas do alfinete e começa a acompanhar o GPS. */
  function ativar() {
    mapa.addImage(ID_ICONE, desenharIcone(), { pixelRatio: 2 });

    mapa.addSource('gps-precisao', { type: 'geojson', data: VAZIO });
    mapa.addSource('gps-ponto', { type: 'geojson', data: VAZIO });

    mapa.addLayer({
      id: 'gps-precisao-preenchimento',
      type: 'fill',
      source: 'gps-precisao',
      paint: { 'fill-color': '#26734D', 'fill-opacity': 0.15 },
    });

    mapa.addLayer({
      id: 'gps-precisao-borda',
      type: 'line',
      source: 'gps-precisao',
      paint: { 'line-color': '#26734D', 'line-width': 1.5, 'line-opacity': 0.6 },
    });

    // Por último, para o alfinete ficar por cima de tudo
    mapa.addLayer({
      id: 'gps-alfinete',
      type: 'symbol',
      source: 'gps-ponto',
      layout: {
        'icon-image': ID_ICONE,
        'icon-anchor': 'bottom',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
      },
    });

    iniciar();
  }

  // Desliga o GPS ao sair da página
  window.addEventListener('pagehide', parar);

  return {
    ativar,
    iniciar,
    parar,
    centralizar,
    ultimaPosicao: () => ultimaPosicao,
  };
}