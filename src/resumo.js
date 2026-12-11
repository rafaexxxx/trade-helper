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
  const mini = o.miniaturas || {};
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
        nome: a.nome, img: mini[k] || null, n: a.n, rap0: num(r0[0]), rap1: a.rap, v0: num(r0[1]), v1: a.value, pr: dr, pv: dv,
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
    if (motivos.length) r.risco.push({ nome: a.nome, img: mini[k] || null, txt: motivos.join(' · ') });
    const l = linhas[k];
    if (l && l.b > 0 && a.rap > 0 && l.b < a.rap) r.best.push({ nome: a.nome, img: mini[k] || null, rap: a.rap, best: l.b, p: pct(a.rap, l.b) });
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
.rs-linha{box-sizing:border-box;display:flex;align-items:center;gap:10px;min-height:48px;margin:0;padding:0 14px;border-radius:10px;background:var(--card);border:1px solid var(--borda);border-bottom:4px solid var(--degrau);color:var(--fg);font-size:12.5px;font-weight:600;line-height:1.2;cursor:pointer;-webkit-tap-highlight-color:transparent}
.rs-linha .rs-seta{flex:none;color:var(--sub);font-size:20px;font-weight:500;line-height:1;margin-top:-2px}
.rs-linha .rs-ico{position:relative;width:26px;height:26px;border-radius:8px;background:var(--card2);display:grid;place-items:center;flex:none}
.rs-linha .rs-ico svg{width:15px;height:15px;stroke:var(--sub);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.rs-nv{position:absolute;top:-2px;right:-2px;width:9px;height:9px;border-radius:50%;background:#3bd61a;box-shadow:0 0 0 2px var(--card),0 0 8px rgba(59,214,26,.7)}
.rs-linha .rs-pill{margin-left:auto}
.rs-linha .rs-pill+.rs-seta{margin-left:2px}
.rs-linha .rs-ico+span+.rs-seta{margin-left:auto}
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
.rs-topo b{font-family:var(--f-grifo,inherit);font-weight:800;font-size:20px}
.rs-topo small{display:block;color:var(--sub);font-size:11.5px;font-weight:500;margin-top:1px}
.rs-sec{font-size:12px;font-weight:700;color:var(--sub);margin:16px 0 8px;display:flex;justify-content:space-between;align-items:baseline}
.rs-sec i{font-style:normal;font-weight:500;font-size:11px}
.rs-it{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--borda)}
.rs-it:first-of-type{border-top:0}
.rs-tl{width:42px;height:42px;border-radius:11px;flex:none;display:grid;place-items:center;font-weight:800;background:var(--card2);color:var(--fg);overflow:hidden;position:relative}
.rs-tl img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;background:var(--card2)}
.rs-fl{flex:1;min-width:0}
.rs-nm{font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis}
.rs-nm small{display:block;font-weight:500;color:var(--sub);font-size:11.5px;margin-top:2px;white-space:normal}
.rs-nm small b{color:var(--rap)}
.rs-vazio{font-size:12px;color:var(--sub);padding:6px 0}
.rs-tt{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.rs-tile{border:1px solid var(--borda);border-radius:14px;padding:12px;background:var(--card)}
.rs-tile .k{font-size:11.5px;font-weight:700;color:var(--sub)}
.rs-tile .n{font-family:var(--f-grifo,inherit);font-weight:800;font-size:28px;line-height:1.1;margin:4px 0 10px;letter-spacing:-.01em}
.rs-tile .n.rap{color:var(--rap)}
.rs-tile .v{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--sub);padding-top:6px;border-top:1px solid var(--borda);margin-top:6px}
.rs-chips{display:flex;flex-wrap:wrap;gap:6px}
.rs-hc{display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:0 12px;border-radius:999px;background:var(--card2);border:1px solid var(--borda);color:var(--hold,var(--sub));font-weight:700;font-size:12.5px}
.rs-hc svg,.rs-lk{width:12px;height:12px;stroke:var(--hold,var(--sub));fill:none;stroke-width:2.2;flex:none}
.rs-ok{display:flex;gap:10px;align-items:center;margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--pos-bg);color:var(--pos);font-size:12.5px;font-weight:600}
.rs-ok svg{width:18px;height:18px;flex:none;stroke:currentColor;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.rs-rl{font-size:11.5px;font-weight:700;color:var(--fg);margin:10px 0 2px}
`;
}

// A linha entra pelo script (logo depois do cartão do avatar), então o html fixo só traz a folha.
function html() {
  return '<div id="rs-fundo" class="oculto"></div><div id="rs-folha"><div class="rs-topo"><div><b>Resumo</b><small id="rs-sub"></small></div><button type="button" class="rs-x" id="rs-x" aria-label="Fechar">✕</button></div><div id="rs-corpo"></div></div>';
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
  function sg(p){ return (p >= 0 ? '▲ ' : '▼ ') + Math.abs(p).toFixed(1).replace('.', ',') + '%'; }
  function cl(p){ return p > 0.05 ? 'pos' : p < -0.05 ? 'neg' : 'mut'; }
  function dia(t){ var d = new Date(t); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  var LK = '<svg class="rs-lk" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var OK = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>';
  function linha(nome, sub, dir, img){ return '<div class="rs-it"><div class="rs-tl">' + '<span>' + esc(String(nome).charAt(0).toUpperCase()) + '</span>' + (img ? '<img src="' + esc(img) + '" alt="" onerror="this.remove()">' : '') + '</div><div class="rs-fl"><div class="rs-nm">' + esc(nome) + (sub ? '<small>' + sub + '</small>' : '') + '</div></div>' + (dir || '') + '</div>'; }
  function pil(p){ return p == null ? '<span class="rs-pill mut">—</span>' : Math.abs(p) < 0.05 ? '<span class="rs-pill mut">estável</span>' :'<span class="rs-pill ' + cl(p) + '">' + sg(p) + '</span>'; }

  function parteA(){
    var h = '<div class="rs-sec">' + (R.desde ? 'Mudou desde ' + dia(R.desde) : 'O que mudou') + (R.desde && R.mudou.length ? '<i>' + R.mudou.length + (R.mudou.length === 1 ? ' item' : ' itens') + '</i>' : '') + '</div>';
    if (!R.desde) return h + '<div class="rs-vazio">Primeira vez: guardei o retrato de agora. Na próxima você vê o que mudou.</div>';
    if (!R.mudou.length) return h + '<div class="rs-vazio">Nada mudou desde então.</div>';
    for (var i = 0; i < R.mudou.length; i++) {
      var m = R.mudou[i];
      var sub = 'RAP ' + f(m.rap0) + ' → <b>' + f(m.rap1) + '</b>';
      if (m.v0 > 0 && m.v1 > 0) sub += ' · Value ' + f(m.v0) + ' → ' + f(m.v1);
      if (m.dem) sub += '<br>Demanda: ' + esc(m.dem[0]) + ' → ' + esc(m.dem[1]);
      h += linha(m.nome + (m.n > 1 ? ' ×' + m.n : ''), sub, Math.abs(m.sinal) >= 0.05 ? pil(m.sinal) : '', m.img);
    }
    return h;
  }
  function parteB(){
    var T = R.totais;
    function tile(k, n, cls, p24, p7){
      return '<div class="rs-tile"><div class="k">' + k + '</div><div class="n ' + cls + '">' + f(n) + '</div>' +
        '<div class="v"><span>24h</span>' + pil(p24) + '</div><div class="v"><span>7d</span>' + pil(p7) + '</div></div>';
    }
    return '<div class="rs-tt">' + tile('RAP total', T.rap, 'rap', T.r24, T.r7) + tile('Value total', T.value, '', T.v24, T.v7) + '</div>';
  }
  function parteC(){
    var h = '<div class="rs-sec">Hold e riscos</div>', i;
    if (R.hold.length) {
      h += '<div class="rs-chips">';
      for (i = 0; i < R.hold.length; i++) h += '<span class="rs-hc">' + LK + esc(R.hold[i].nome) + (R.hold[i].n > 1 ? ' ×' + R.hold[i].n : '') + '</span>';
      h += '</div>';
    }
    if (R.risco.length) {
      h += '<div class="rs-rl">Disparado ou projected</div>';
      for (i = 0; i < R.risco.length; i++) h += linha(R.risco[i].nome, esc(R.risco[i].txt), '', R.risco[i].img);
    }
    if (R.best.length) {
      h += '<div class="rs-rl">Best abaixo do RAP</div>';
      for (i = 0; i < R.best.length; i++) { var b = R.best[i]; h += linha(b.nome, 'RAP ' + f(b.rap) + ' · Best <b>' + f(b.best) + '</b>', pil(b.p), b.img); }
    }
    if (!R.risco.length && !R.best.length) h += '<div class="rs-ok">' + OK + 'Sem riscos: nada disparado, nenhum projected e o Best não está abaixo do RAP.</div>';
    return h;
  }

  var fo = $('rs-folha'), fu = $('rs-fundo');
  function fechar(){ fo.classList.remove('v'); fu.classList.add('oculto'); }
  function abrir(){
    var d0 = new Date(), hm = (d0.getHours() < 10 ? '0' : '') + d0.getHours() + ':' + (d0.getMinutes() < 10 ? '0' : '') + d0.getMinutes();
    $('rs-sub').textContent = 'agora ' + hm;
    $('rs-corpo').innerHTML = parteB() + parteA() + parteC();
    var nv = document.querySelector('#rs-linha .rs-nv');
    if (nv && nv.parentNode) nv.parentNode.removeChild(nv);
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
    var p24 = R.totais ? R.totais.r24 : null;
    el.innerHTML = '<div class="rs-ico"><svg viewBox="0 0 24 24"><path d="M5 20V11M12 20V5M19 20v-7"/></svg>' + (R.desde && R.mudou.length ? '<i class="rs-nv"></i>' : '') + '</div><span>Resumo</span>' +
      (p24 != null && Math.abs(p24) >= 0.05 ? pil(p24) : '') + '<span class="rs-seta">›</span>';
    el.addEventListener('click', abrir);
    ref.parentNode.insertBefore(el, ref.nextSibling);
  }
})();
</script>`;
}

module.exports = { paraPagina, gravarVisto, css, html, script };
