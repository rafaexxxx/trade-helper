// v8.18: linha "Resumo" no Perfil (entre o cartão do avatar e o "Robux para trade") que abre a folha:
// (a) o que mudou desde a última vez que ele ABRIU a folha (retrato dados/resumo_visto.json,
// uaid -> [rap, value, demanda], gravado pela ponte `resumovisto` só quando a folha abre);
// (b) totais e variação em 24 h e 7 dias (7 dias: série própria dados/resumo_total.json);
// (c) hold, riscos (projected / disparo) e Best abaixo do RAP.
const avaliador = require('avaliador');
const analise = require('analise');

const ARQ = 'resumo_visto';
const ARQ_TOTAL = 'resumo_total';
const MAX = 8;

function num(x) {
  const n = Number(x);
  return isFinite(n) ? n : 0;
}

function pct(a, b) {
  return a > 0 ? ((b - a) / a) * 100 : 0;
}

// Um item por assetId (cópias repetidas têm o mesmo preço), com a quantidade.
function porAsset(itens) {
  const m = {};
  for (const i of itens || []) {
    const k = String(i.assetId);
    if (!m[k]) {
      m[k] = {
        assetId: k, nome: i.nome || 'Item ' + k, rap: num(i.rap), value: num(i.valorEfetivo != null ? i.valorEfetivo : i.value),
        demanda: i.demanda != null ? num(i.demanda) : -1, projected: !!i.projected, uaids: [], n: 0, hold: 0,
      };
    }
    m[k].uaids.push(String(i.uaid));
    m[k].n++;
    if (i.hold) m[k].hold++;
  }
  return m;
}

function lerVisto(store) {
  let d = null;
  try {
    d = store.ler(ARQ);
  } catch (e) {
    d = null;
  }
  return d && d.itens && typeof d.itens === 'object' ? d : null;
}

// Chamado pela ponte quando a folha abre.
function gravarVisto(store, itens, agora) {
  const mapa = {};
  for (const i of itens || []) {
    mapa[String(i.uaid)] = [num(i.rap), num(i.valorEfetivo != null ? i.valorEfetivo : i.value), i.demanda != null ? num(i.demanda) : -1];
  }
  store.gravar(ARQ, { data: agora, itens: mapa });
}

// Série própria dos totais ([t, rap, value], 1 ponto a cada 3 h, 8 dias) para a variação de 7 dias.
function pct7d(store, totais, agora) {
  let s = [];
  try {
    const d = store.ler(ARQ_TOTAL);
    if (Array.isArray(d)) s = d;
  } catch (e) {
    s = [];
  }
  const ult = s[s.length - 1];
  if (!ult || agora - ult[0] >= 3 * 3600000) s.push([agora, num(totais.rap), num(totais.value)]);
  s = s.filter((p) => p[0] >= agora - 8 * 86400000);
  try {
    store.gravar(ARQ_TOTAL, s);
  } catch (e) {
    // sem gravar: tenta na próxima
  }
  let melhor = null;
  for (const p of s) {
    const dist = Math.abs(p[0] - (agora - 7 * 86400000));
    if (dist <= 12 * 3600000 && (!melhor || dist < melhor.dist)) melhor = { p, dist };
  }
  if (!melhor) return { rap: null, value: null };
  return { rap: pct(melhor.p[1], num(totais.rap)), value: pct(melhor.p[2], num(totais.value)) };
}

// 24 h vem de dia.var (compararTotais): { value: {antes, depois, pct}, rap: {...} }. Sem base ou antes 0 → null ("—").
function pct24(dia, campo) {
  const v = dia && dia.var && dia.var[campo];
  if (!v || !(num(v.antes) > 0) || !isFinite(Number(v.pct))) return null;
  return Number(v.pct);
}

function paraPagina(o) {
  const { store, itens, totais, dia, agora } = o;
  const atual = porAsset(itens);
  const visto = lerVisto(store);
  const r = { desde: visto ? visto.data : null, mudou: [], totais: null, hold: [], risco: [], best: [] };

  // (a) mudou desde que viu
  if (visto) {
    for (const k of Object.keys(atual)) {
      const a = atual[k];
      let r0 = null;
      for (const u of a.uaids) {
        if (visto.itens[u]) {
          r0 = visto.itens[u];
          break;
        }
      }
      if (!r0) continue;
      const dr = pct(num(r0[0]), a.rap);
      const dv = num(r0[1]) > 0 && a.value > 0 ? pct(num(r0[1]), a.value) : 0;
      const d0 = r0.length > 2 ? num(r0[2]) : -1;
      const mudouDem = d0 >= 0 && a.demanda >= 0 && d0 !== a.demanda;
      const forca = Math.max(Math.abs(dr), Math.abs(dv));
      if (forca < 0.05 && !mudouDem) continue;
      r.mudou.push({
        nome: a.nome, n: a.n, rap0: num(r0[0]), rap1: a.rap, v0: num(r0[1]), v1: a.value, pr: dr, pv: dv,
        forca: forca + (mudouDem ? 0.01 : 0), sinal: Math.abs(dr) >= Math.abs(dv) ? dr : dv,
        dem: mudouDem ? [analise.rotuloDemanda(d0), analise.rotuloDemanda(a.demanda)] : null,
      });
    }
    r.mudou.sort((x, y) => y.forca - x.forca);
    r.mudou = r.mudou.slice(0, MAX);
  }

  // (b) totais, 24 h e 7 dias
  const p7 = pct7d(store, totais, agora);
  r.totais = {
    value: num(totais.value),
    rap: num(totais.rap),
    v24: pct24(dia, 'value'),
    r24: pct24(dia, 'rap'),
    v7: p7.value,
    r7: p7.rap,
  };

  // (c) hold, riscos e Best abaixo do RAP
  const sel = o.disparos && o.disparos.por ? o.disparos.por : {};
  const linhas = o.linhas || {};
  for (const k of Object.keys(atual)) {
    const a = atual[k];
    if (a.hold > 0) r.hold.push({ nome: a.nome, n: a.hold });
    const motivos = [];
    if (a.projected) motivos.push('projected');
    if (sel[k]) motivos.push(String(sel[k]));
    if (motivos.length) r.risco.push({ nome: a.nome, txt: motivos.join(' · ') });
    const l = linhas[k];
    if (l && l.b > 0 && a.rap > 0 && l.b < a.rap) r.best.push({ nome: a.nome, rap: a.rap, best: l.b, p: pct(a.rap, l.b) });
  }
  r.best.sort((x, y) => x.p - y.p);
  r.best = r.best.slice(0, MAX);
  return r;
}

function css() {
  return `
/* v8.19.1: da família do cartão "Robux para trade" (.sp-pc): mesmo raio, borda, degrau, recuo (14px)
   e rótulo (.sp-k: 12.5px, --sub, 500). Sem margem própria: o espaço entre os cartões do Perfil é
   só o gap de 12px do .inv.aba (o Robux também perde a margem dele aqui, senão somavam). */
.inv.aba>.rs-linha,.inv.aba>.rb-card{margin:0}
.rs-linha{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;min-height:48px;margin:0;padding:0 14px;border-radius:10px;background:var(--card);border:1px solid var(--borda);border-bottom:4px solid var(--degrau);color:var(--sub);font-size:12.5px;font-weight:500;line-height:1.2;cursor:pointer;-webkit-tap-highlight-color:transparent}
.rs-linha .rs-seta{flex:none;color:var(--sub);font-size:20px;font-weight:500;line-height:1;margin-top:-2px}
.rs-pill{display:inline-block;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800;white-space:nowrap}
.rs-pill.pos{background:var(--pos-bg);color:var(--pos)}
.rs-pill.neg{background:var(--neg-bg);color:var(--neg)}
.rs-pill.mut{background:var(--card2);color:var(--sub)}
#rs-fundo{position:fixed;inset:0;z-index:69;background:rgba(0,0,0,.55)}
#rs-folha{position:fixed;left:0;right:0;bottom:0;height:80%;z-index:70;background:var(--folha);border-top:1px solid var(--heroi-borda,var(--borda));border-radius:22px 22px 0 0;padding:12px 12px calc(env(safe-area-inset-bottom,0px) + 16px);overflow:auto;transform:translateY(105%);transition:transform .3s;color:var(--fg)}
#rs-folha.v{transform:none}
#rs-fundo.oculto{display:none}
.rs-topo{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}
.rs-topo b{font-size:15px}
.rs-x{min-width:44px;min-height:44px;border-radius:999px;border:1px solid var(--borda);background:var(--card2);color:var(--fg);font-size:18px;cursor:pointer}
.rs-sec{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--sub);margin:14px 0 6px}
.rs-it{display:flex;align-items:center;gap:9px;padding:8px 0;border-top:1px solid var(--borda)}
.rs-it:first-of-type{border-top:0}
.rs-fl{flex:1;min-width:0}
.rs-nm{font-size:12.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis}
.rs-nm small{display:block;font-weight:500;color:var(--sub);font-size:11px;white-space:normal}
.rs-vazio{font-size:12px;color:var(--sub);padding:6px 0}
.rs-tot{display:grid;grid-template-columns:auto 1fr 1fr 1fr;gap:6px 10px;font-size:12px;align-items:center}
.rs-tot .h{color:var(--sub);font-size:10.5px;font-weight:700;text-align:right}
.rs-tot .l{color:var(--sub);font-weight:700}
.rs-tot .n{font-weight:800;text-align:right;color:var(--rap)}
.rs-tot .q{text-align:right}
`;
}

// A linha entra pelo script (logo depois do cartão do avatar), então o html fixo só traz a folha.
function html() {
  return '<div id="rs-fundo" class="oculto"></div><div id="rs-folha"><div class="rs-topo"><b>Resumo</b><button type="button" class="rs-x" id="rs-x" aria-label="Fechar">✕</button></div><div id="rs-corpo"></div></div>';
}

function script(res) {
  if (!res) return '';
  return `<script>
(function(){
  var R = ${avaliador.serializar(res)};
  var PONTE = ${avaliador.serializar(avaliador.PONTE)};
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function f(n){ return Math.round(n).toLocaleString('pt-BR'); }
  function sg(p){ return (p >= 0 ? '▲ +' : '▼ ') + p.toFixed(1).replace('.', ',') + '%'; }
  function cl(p){ return p > 0.05 ? 'pos' : p < -0.05 ? 'neg' : 'mut'; }
  function dia(t){ var d = new Date(t); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function linha(nome, sub, dir){ return '<div class="rs-it"><div class="rs-fl"><div class="rs-nm">' + esc(nome) + (sub ? '<small>' + sub + '</small>' : '') + '</div></div>' + (dir || '') + '</div>'; }
  function pil(p){ return p == null ? '<span class="rs-pill mut">—</span>' : '<span class="rs-pill ' + cl(p) + '">' + sg(p) + '</span>'; }

  function parteA(){
    var h = '<div class="rs-sec" style="margin-top:2px">' + (R.desde ? 'Mudou desde ' + dia(R.desde) : 'O que mudou') + '</div>';
    if (!R.desde) return h + '<div class="rs-vazio">Primeira vez: guardei o retrato de agora. Na próxima você vê o que mudou.</div>';
    if (!R.mudou.length) return h + '<div class="rs-vazio">Nada mudou desde então.</div>';
    for (var i = 0; i < R.mudou.length; i++) {
      var m = R.mudou[i];
      var sub = 'RAP ' + f(m.rap0) + ' → ' + f(m.rap1) + ' (' + sg(m.pr) + ')';
      if (m.v0 > 0 && m.v1 > 0) sub += '<br>Value ' + f(m.v0) + ' → ' + f(m.v1) + ' (' + sg(m.pv) + ')';
      if (m.dem) sub += '<br>Demanda: ' + esc(m.dem[0]) + ' → ' + esc(m.dem[1]);
      h += linha(m.nome + (m.n > 1 ? ' ×' + m.n : ''), sub, Math.abs(m.sinal) >= 0.05 ? pil(m.sinal) : '');
    }
    return h;
  }
  function parteB(){
    var T = R.totais;
    return '<div class="rs-sec">Totais e variação</div><div class="rs-tot">' +
      '<span></span><span class="h">Total</span><span class="h">24 h</span><span class="h">7 dias</span>' +
      '<span class="l">Value</span><span class="n">' + f(T.value) + '</span><span class="q">' + pil(T.v24) + '</span><span class="q">' + pil(T.v7) + '</span>' +
      '<span class="l">RAP</span><span class="n">' + f(T.rap) + '</span><span class="q">' + pil(T.r24) + '</span><span class="q">' + pil(T.r7) + '</span></div>';
  }
  function parteC(){
    var h = '<div class="rs-sec">Hold e riscos</div>', i;
    if (!R.hold.length && !R.risco.length && !R.best.length) return h + '<div class="rs-vazio">Nada em hold nem em risco agora.</div>';
    if (R.hold.length) {
      h += '<div class="rs-vazio" style="color:var(--fg);font-weight:700">Em hold</div>';
      for (i = 0; i < R.hold.length; i++) h += linha('🔒 ' + R.hold[i].nome + (R.hold[i].n > 1 ? ' ×' + R.hold[i].n : ''), '', '');
    }
    if (R.risco.length) {
      h += '<div class="rs-vazio" style="color:var(--fg);font-weight:700">Disparado ou projected</div>';
      for (i = 0; i < R.risco.length; i++) h += linha(R.risco[i].nome, esc(R.risco[i].txt), '');
    }
    if (R.best.length) {
      h += '<div class="rs-vazio" style="color:var(--fg);font-weight:700">Best abaixo do RAP</div>';
      for (i = 0; i < R.best.length; i++) { var b = R.best[i]; h += linha(b.nome, 'RAP ' + f(b.rap) + ' · Best ' + f(b.best), pil(b.p)); }
    }
    return h;
  }

  var fo = $('rs-folha'), fu = $('rs-fundo');
  function fechar(){ fo.classList.remove('v'); fu.classList.add('oculto'); }
  function abrir(){
    $('rs-corpo').innerHTML = parteA() + parteB() + parteC();
    fu.classList.remove('oculto');
    fo.classList.add('v');
    // o retrato de "última vez que viu" é regravado ao abrir (ponte, no Scriptable)
    var fr = document.createElement('iframe');
    fr.style.display = 'none';
    fr.src = PONTE + 'resumovisto?t=' + Date.now();
    document.body.appendChild(fr);
    setTimeout(function(){ if (fr.parentNode) fr.parentNode.removeChild(fr); }, 5000);
  }
  $('rs-x').addEventListener('click', fechar);
  fu.addEventListener('click', fechar);
  window.thResumo = abrir;

  // A linha entra logo depois do cartão do avatar (antes do "Robux para trade", que o spam.js
  // coloca depois dela).
  var ref = document.querySelector('#inv-1 .faixa.pf');
  if (ref && ref.parentNode && !$('rs-linha')) {
    var el = document.createElement('div');
    el.id = 'rs-linha';
    el.className = 'rs-linha';
    el.setAttribute('role', 'button');
    el.innerHTML = '<span>Resumo</span><span class="rs-seta">›</span>';
    el.addEventListener('click', abrir);
    ref.parentNode.insertBefore(el, ref.nextSibling);
  }
})();
</script>`;
}

module.exports = { paraPagina, gravarVisto, css, html, script };
