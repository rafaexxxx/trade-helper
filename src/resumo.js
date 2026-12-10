// v8.17 (protótipo R1): faixa rápida ao entrar pelo widget + resumo completo no toque.
// Parte 1: o que mudou desde a última vez que ele ABRIU o resumo (retrato dados/resumo_visto.json,
// uaid -> [rap, value], gravado só quando o resumo completo abre). Parte 2: hoje (historico_horario,
// só o que houver). Parte 3: quando chegou -> agora (chegada.js + valor da época se o histórico alcança).
const avaliador = require('avaliador');

const ARQ = 'resumo_visto';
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
    if (!m[k]) m[k] = { assetId: k, nome: i.nome || 'Item ' + k, rap: num(i.rap), value: num(i.valorEfetivo != null ? i.valorEfetivo : i.value), uaids: [], n: 0 };
    m[k].uaids.push(String(i.uaid));
    m[k].n++;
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

// Chamado pela ponte quando o resumo completo abre.
function gravarVisto(store, itens, agora) {
  const mapa = {};
  for (const i of itens || []) {
    mapa[String(i.uaid)] = [num(i.rap), num(i.valorEfetivo != null ? i.valorEfetivo : i.value)];
  }
  store.gravar(ARQ, { data: agora, itens: mapa });
}

function passo(a, b) {
  return a > 0 ? ((b - a) / a) * 100 : 0;
}

// Série por hora de um item (uaid): [{t, rap}] das últimas 24 h do histórico por hora.
function hoje(store, atual, fonte, agora) {
  let h = [];
  try {
    h = (store.ler('historico_horario') || []).filter((s) => s.fonte === fonte && s.data >= agora - 24 * 3600000);
  } catch (e) {
    h = [];
  }
  if (h.length < 3) return { dados: false };
  const itens = [];
  for (const k of Object.keys(atual)) {
    const a = atual[k];
    const serie = [];
    for (const s of h) {
      let r = null;
      for (const u of a.uaids) {
        if (s.itens && s.itens[u]) {
          r = s.itens[u].rap;
          break;
        }
      }
      if (r > 0) serie.push([s.data, r]);
    }
    if (serie.length < 3) continue;
    serie.push([agora, a.rap]);
    let alta = null;
    let queda = null;
    for (let x = 1; x < serie.length; x++) {
      const p = passo(serie[x - 1][1], serie[x][1]);
      if (p >= 1 && (!alta || p > alta.p)) alta = { p, t: serie[x][0] };
      if (p <= -1 && (!queda || p < queda.p)) queda = { p, t: serie[x][0] };
    }
    if (!alta && !queda) continue;
    itens.push({ nome: a.nome, assetId: a.assetId, alta, queda, forca: Math.max(alta ? alta.p : 0, queda ? -queda.p : 0), rap: a.rap, pts: serie.map((s) => s[1]) });
  }
  itens.sort((x, y) => y.forca - x.forca);
  // total: soma do RAP do que existe nos retratos
  const tot = [];
  for (const s of h) {
    let soma = 0;
    for (const k of Object.keys(atual)) {
      for (const u of atual[k].uaids) {
        if (s.itens && s.itens[u]) soma += num(s.itens[u].rap);
      }
    }
    if (soma > 0) tot.push(soma);
  }
  let totalPct = null;
  if (tot.length) {
    let agoraSoma = 0;
    for (const k of Object.keys(atual)) agoraSoma += atual[k].rap * atual[k].n;
    totalPct = pct(tot[0], agoraSoma);
  }
  return { dados: true, desde: h[0].data, totalPct, itens: itens.slice(0, 6) };
}

// Valor da época: o 1º retrato por hora depois da chegada (só se o histórico alcança).
function epoca(store, a, chegadaMs, fonte, agora) {
  let h = [];
  try {
    h = (store.ler('historico_horario') || []).filter((s) => s.fonte === fonte);
  } catch (e) {
    h = [];
  }
  if (!h.length || chegadaMs < h[0].data - 3600000) return null;
  for (const s of h) {
    if (s.data < chegadaMs) continue;
    for (const u of a.uaids) {
      if (s.itens && s.itens[u]) return { rap: num(s.itens[u].rap), value: num(s.itens[u].valorEfetivo) };
    }
    return null;
  }
  return null;
}

function paraPagina(store, itens, chegadas, fonte, agora, deWidget) {
  const atual = porAsset(itens);
  const visto = lerVisto(store);
  const r = { agora, desde: visto ? visto.data : null, mudou: [], hoje: { dados: false }, pegou: [], faixa: null };

  // 1) mudou desde que viu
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
      const forca = Math.max(Math.abs(dr), Math.abs(dv));
      if (forca < 0.05) continue;
      r.mudou.push({ nome: a.nome, assetId: a.assetId, n: a.n, rap0: num(r0[0]), rap1: a.rap, v0: num(r0[1]), v1: a.value, pr: dr, pv: dv, forca, sinal: Math.abs(dr) >= Math.abs(dv) ? dr : dv });
    }
    r.mudou.sort((x, y) => y.forca - x.forca);
    r.mudou = r.mudou.slice(0, MAX);
  }
  if (deWidget && r.mudou.length) {
    const m = r.mudou[0];
    r.faixa = {
      n: r.mudou.length,
      nome: m.nome,
      pct: Math.round(m.sinal * 10) / 10,
    };
  }

  // 2) hoje
  try {
    r.hoje = hoje(store, atual, fonte, agora);
  } catch (e) {
    r.hoje = { dados: false };
  }

  // 3) quando pegou -> agora
  const lista = [];
  for (const k of Object.keys(atual)) {
    const a = atual[k];
    let t = 0;
    for (const u of a.uaids) {
      if (chegadas && chegadas['~' + u]) continue; // data estimada (1º visto) não vale
      const c = num(chegadas && chegadas[u]);
      if (c > 0 && (!t || c < t)) t = c;
    }
    if (!t) continue;
    lista.push({ nome: a.nome, assetId: a.assetId, t, rap: a.rap, value: a.value, ep: epoca(store, a, t, fonte, agora) });
  }
  lista.sort((x, y) => y.t - x.t);
  r.pegou = lista.slice(0, 10);
  return r;
}

function css() {
  return `
.rs-faixa{position:fixed;left:10px;right:10px;top:calc(max(env(safe-area-inset-top,0px),47px) + 56px);z-index:65;border-radius:14px;background:var(--folha,var(--card));border:1px solid var(--heroi-borda,var(--borda));padding:9px 12px;display:flex;gap:10px;align-items:center;cursor:pointer;transform:translateY(-300px);opacity:0;visibility:hidden;pointer-events:none;transition:transform .35s,opacity .35s,visibility .35s;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.7);min-height:44px}
.rs-faixa.v{transform:none;opacity:1;visibility:visible;pointer-events:auto}
.rs-faixa .rs-bar{position:absolute;left:0;bottom:0;height:3px;background:var(--acc);width:100%}
.rs-faixa.v .rs-bar{animation:rsenc 6s linear forwards}
@keyframes rsenc{to{width:0}}
.rs-faixa .rs-t{font-size:12.5px;font-weight:700;flex:1;color:var(--fg)}
.rs-faixa .rs-t small{display:block;color:var(--sub);font-weight:500;font-size:11px}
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
.rs-bol{width:34px;height:34px;border-radius:9px;flex:none;display:grid;place-items:center;font-weight:800;font-size:12px;background:var(--card2);color:var(--fg);border:1px solid var(--borda)}
.rs-fl{flex:1;min-width:0}
.rs-nm{font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rs-nm small{display:block;font-weight:500;color:var(--sub);font-size:11px;white-space:normal}
.rs-nm .p{color:var(--pos)}.rs-nm .n{color:var(--neg)}.rs-nm .r{color:var(--rap)}
.rs-vazio{font-size:12px;color:var(--sub);padding:6px 0}
`;
}

function html() {
  return '<div class="rs-faixa" id="rs-faixa" role="button"><div style="font-size:20px">🔔</div><div class="rs-t" id="rs-ft"></div><span class="rs-pill" id="rs-fp"></span><div class="rs-bar"></div></div>' +
    '<div id="rs-fundo" class="oculto"></div><div id="rs-folha"><div class="rs-topo"><b>Resumo dos itens</b><button type="button" class="rs-x" id="rs-x" aria-label="Fechar">✕</button></div><div id="rs-corpo"></div></div>';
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
  function hh(t){ var h = new Date(t).getHours(); return (h < 10 ? '0' : '') + h + 'h'; }
  function dia(t){ var d = new Date(t); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function bol(nome){ return '<div class="rs-bol">' + esc(String(nome).charAt(0).toUpperCase()) + '</div>'; }
  function linha(nome, sub, dir){ return '<div class="rs-it">' + bol(nome) + '<div class="rs-fl"><div class="rs-nm">' + esc(nome) + '<small>' + sub + '</small></div></div>' + (dir || '') + '</div>'; }

  function parte1(){
    var h = '<div class="rs-sec" style="margin-top:2px">' + (R.desde ? 'Mudou desde ' + dia(R.desde) : 'O que mudou') + '</div>';
    if (!R.desde) return h + '<div class="rs-vazio">Primeira vez: guardei o retrato de agora. Na próxima você vê o que mudou.</div>';
    if (!R.mudou.length) return h + '<div class="rs-vazio">Nada mudou desde então.</div>';
    for (var i = 0; i < R.mudou.length; i++) {
      var m = R.mudou[i];
      var sub = 'RAP ' + f(m.rap0) + ' → ' + f(m.rap1) + ' (' + sg(m.pr) + ')';
      if (m.v0 > 0 && m.v1 > 0) sub += '<br>Value ' + f(m.v0) + ' → ' + f(m.v1) + ' (' + sg(m.pv) + ')';
      h += linha(m.nome + (m.n > 1 ? ' ×' + m.n : ''), sub, '<span class="rs-pill ' + cl(m.sinal) + '">' + sg(m.sinal) + '</span>');
    }
    return h;
  }
  function parte2(){
    var h = '<div class="rs-sec">Hoje</div>', H = R.hoje;
    if (!H || !H.dados) return h + '<div class="rs-vazio">Ainda sem histórico por hora suficiente.</div>';
    if (H.totalPct != null) h += '<div class="rs-vazio" style="color:var(--fg)">Total do RAP desde ' + hh(H.desde) + ': <span class="rs-pill ' + cl(H.totalPct) + '">' + sg(H.totalPct) + '</span></div>';
    if (!H.itens.length) return h + '<div class="rs-vazio">Nenhuma subida ou queda forte (≥1% numa hora).</div>';
    for (var i = 0; i < H.itens.length; i++) {
      var x = H.itens[i], s = '';
      if (x.alta) s += '<span class="p">▲ subiu forte às ' + hh(x.alta.t) + ' (' + sg(x.alta.p) + ')</span> ';
      if (x.queda) s += '<span class="n">▼ queda às ' + hh(x.queda.t) + ' (' + sg(x.queda.p) + ')</span>';
      h += linha(x.nome, s, '<span class="rs-nm r" style="font-size:12px;font-weight:800">' + f(x.rap) + '</span>');
    }
    return h;
  }
  function parte3(){
    var h = '<div class="rs-sec">Quando peguei → agora</div>';
    if (!R.pegou.length) return h + '<div class="rs-vazio">Ainda sem data de chegada dos itens.</div>';
    for (var i = 0; i < R.pegou.length; i++) {
      var p = R.pegou[i], s, dir = '';
      if (p.ep && p.ep.rap > 0) {
        var base = p.ep.value > 0 && p.value > 0 ? [p.ep.value, p.value, 'Value'] : [p.ep.rap, p.rap, 'RAP'];
        var q = base[0] > 0 ? (base[1] - base[0]) / base[0] * 100 : 0;
        s = 'chegou ' + dia(p.t) + '<br>' + base[2] + ' ' + f(base[0]) + ' → ' + f(base[1]);
        dir = '<span class="rs-pill ' + cl(q) + '">' + sg(q) + '</span>';
      } else {
        s = 'chegou ' + dia(p.t) + '<br>agora: RAP ' + f(p.rap) + (p.value > 0 ? ' · Value ' + f(p.value) : '');
      }
      h += linha(p.nome, s, dir);
    }
    return h;
  }

  var fx = $('rs-faixa'), fo = $('rs-folha'), fu = $('rs-fundo'), tm = null;
  function fechar(){ fo.classList.remove('v'); fu.classList.add('oculto'); }
  function abrir(){
    fx.classList.remove('v');
    $('rs-corpo').innerHTML = parte1() + parte2() + parte3();
    fu.classList.remove('oculto');
    fo.classList.add('v');
    // só agora o retrato de "última vez que viu" é regravado (ponte, no Scriptable)
    var fr = document.createElement('iframe');
    fr.style.display = 'none';
    fr.src = PONTE + 'resumovisto?t=' + Date.now();
    document.body.appendChild(fr);
    setTimeout(function(){ if (fr.parentNode) fr.parentNode.removeChild(fr); }, 5000);
  }
  $('rs-x').addEventListener('click', fechar);
  fu.addEventListener('click', fechar);
  fx.addEventListener('click', abrir);
  window.thResumo = abrir;

  if (R.faixa) {
    var F = R.faixa;
    $('rs-ft').innerHTML = esc(F.n + (F.n === 1 ? ' item mudou' : ' itens mudaram')) + ' · maior: ' + esc(F.nome) + '<small>Toque para ver o resumo</small>';
    var fp = $('rs-fp');
    fp.className = 'rs-pill ' + cl(F.pct);
    fp.textContent = sg(F.pct);
    setTimeout(function(){
      if (document.body.getAttribute('data-aba') !== 'inv') return;
      fx.classList.add('v');
      clearTimeout(tm);
      tm = setTimeout(function(){ fx.classList.remove('v'); }, 6000);
    }, 700);
  }
})();
</script>`;
}

module.exports = { paraPagina, gravarVisto, css, html, script };
