// Painel: helpers de texto, alertas e mudanças de cada item (a ficha mostra). Parte de html.js (v8.3.6).
const a = require('analise');

function esc(s) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => mapa[c]);
}

const COR_GRAVIDADE = { alta: 'neg', media: 'warn', baixa: 'sub' };
const PESO_GRAVIDADE = { alta: 3, media: 2, baixa: 1 };
const COR_DIRECAO = { sobe: 'pos', desce: 'neg', neutro: 'sub' };

function maiuscula(s) {
  s = String(s || '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Período real da comparação (a base é o retrato mais perto de 24h atrás):
// "em 24h" quase sempre; "em 6h" no começo do histórico; "desde 13/11 14:05"
// quando o painel ficou dias sem ser aberto.
function periodoReal(base, agora) {
  if (!base) return null;
  const h = (agora - base.data) / 3600000;
  if (h >= 20 && h <= 30) return { curto: 'em 24h', longo: 'Em 24 horas' };
  if (h < 20) {
    const n = Math.max(1, Math.round(h));
    return { curto: 'em ' + n + 'h', longo: 'Em ' + n + (n === 1 ? ' hora' : ' horas') };
  }
  const q = quando(base.data, agora);
  return { curto: 'desde ' + q, longo: 'Desde ' + q };
}

// Alertas de encontrarRiscos por uaid, do mais grave para o mais leve.
// As quedas de value/RAP ganham o período ("value caiu 6,3% em 24h").
function alertasPorUaid(riscos, per) {
  const m = {};
  for (const r of riscos) {
    m[r.item.uaid] = r.motivos
      .map((x) => Object.assign({}, x, { texto: x.texto + (x.queda && per ? ' ' + per.curto : '') }))
      .sort((x, y) => PESO_GRAVIDADE[y.grav] - PESO_GRAVIDADE[x.grav]);
  }
  return m;
}

// Texto de uma mudança: "Value subiu 6,8% (25.749 → 27.500)".
function textoMudanca(y) {
  if (y.campo === 'value' || y.campo === 'rap') {
    return (y.campo === 'value' ? 'Value ' : 'RAP ') + (y.pct > 0 ? 'subiu ' : 'caiu ') + a.fmtPct(Math.abs(y.pct)) +
      ' (' + a.fmtNum(y.antes) + ' → ' + a.fmtNum(y.depois) + ')';
  }
  return y.texto;
}

// Dados da ficha de cada item: a = alertas [texto, cor]; m = mudanças em 24h [texto, cor].
function dadosDoMenu(alertas, c) {
  const m = {};
  const pegar = (uaid) => (m[uaid] = m[uaid] || { a: [], m: [] });
  for (const uaid of Object.keys(alertas)) {
    // v6.3: queda de preço fica só em "Mudanças" (com antes → depois).
    pegar(uaid).a = alertas[uaid].filter((x) => !x.queda).map((x) => [maiuscula(x.texto), COR_GRAVIDADE[x.grav]]);
  }
  for (const x of c.mudancas || []) {
    pegar(x.item.uaid).m = x.mudancas.map((y) => [textoMudanca(y), COR_DIRECAO[y.dir]]);
  }
  return m;
}

// Hora curta ("13:35"); com a data na frente quando não for o mesmo dia.
function quando(ms, agora) {
  const x = new Date(ms);
  const y = new Date(agora);
  const mesmoDia = x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
  return mesmoDia ? a.fmtData(ms).slice(6) : a.fmtData(ms);
}

module.exports = { esc, periodoReal, alertasPorUaid, dadosDoMenu, quando };
