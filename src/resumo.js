// v8.18: linha "Resumo" no Perfil (entre o cartão do avatar e o "Robux para trade") que abre a folha:
// (a) o que mudou desde a última vez que ele ABRIU a folha (retrato dados/resumo_visto.json,
// uaid -> [rap, value, demanda, 1 se tem value], gravado pela ponte `resumovisto` só quando a folha abre);
// (b) totais e variação em 24 h e 7 dias (7 dias: série própria dados/resumo_total.json);
// (c) hold, riscos (projected / disparo) e Best abaixo do RAP.
const avaliador = require('avaliador');
const analise = require('analise');
const { periodoReal } = require('html-item');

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
        // temV: o item tem value de verdade (sem ele, "value" é só o RAP repetido).
        temV: num(i.value) > 0, demanda: i.demanda != null ? num(i.demanda) : -1, projected: !!i.projected, uaids: [], n: 0, hold: 0,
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
    mapa[String(i.uaid)] = [num(i.rap), num(i.valorEfetivo != null ? i.valorEfetivo : i.value), i.demanda != null ? num(i.demanda) : -1, num(i.value) > 0 ? 1 : 0];
  }
  store.gravar(ARQ, { data: agora, itens: mapa });
}

// Série própria dos totais ([t, rap, value], 1 ponto a cada 3 h, 8 dias) para a variação de 7 dias.
// Só com a lista do Rolimon's: a do Roblox pode trazer item a mais e inflar o total.
function pct7d(store, totais, agora, fonte) {
  if (fonte !== 'rolimons') return { rap: null, value: null };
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
  const r = { nome: o.nome || '', desde: visto ? visto.data : null, mudou: [], totais: null, hold: [], risco: [], best: [] };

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
      // Retrato antigo (sem o 4º campo): value diferente do RAP = tinha value.
      const tinhaV = r0.length > 3 ? !!num(r0[3]) : num(r0[1]) !== num(r0[0]) || a.temV;
      const dv = tinhaV && a.temV ? pct(num(r0[1]), a.value) : 0;
      const trocouV = tinhaV !== a.temV;
      const d0 = r0.length > 2 ? num(r0[2]) : -1;
      const mudouDem = d0 >= 0 && a.demanda >= 0 && d0 !== a.demanda;
      const forca = Math.max(Math.abs(dr), Math.abs(dv));
      if (forca < 0.05 && !mudouDem && !trocouV) continue;
      r.mudou.push({
        nome: a.nome, img: mini[k] || null, n: a.n, rap0: num(r0[0]), rap1: a.rap, v0: num(r0[1]), v1: a.value, pr: dr, pv: dv,
        // 1 = ganhou value, -1 = ficou sem value, 0 = igual.
        gv: trocouV ? (a.temV ? 1 : -1) : 0,
        forca: forca + (mudouDem ? 0.01 : 0) + (trocouV ? 100 : 0), sinal: Math.abs(dr) >= Math.abs(dv) ? dr : dv,
        dem: mudouDem ? [analise.rotuloDemanda(d0), analise.rotuloDemanda(a.demanda)] : null,
      });
    }
    r.mudou.sort((x, y) => y.forca - x.forca);
    r.mudouN = r.mudou.length; // o total; a folha mostra só os MAX maiores
    r.mudou = r.mudou.slice(0, MAX);
  }

  // (b) totais, 24 h e 7 dias
  const p7 = pct7d(store, totais, agora, o.fonte);
  const per = periodoReal(dia && dia.base, agora);
  const vr = dia && dia.var && dia.var.rap;
  r.totais = {
    value: num(totais.value),
    rap: num(totais.rap),
    // Nenhum item com value: o total de Value é só o RAP repetido (a folha não mostra).
    temV: num(totais.comValue) > 0,
    // Período de verdade da comparação ("em 24h", "em 6h", "desde 13/11 14:05") e a diferença do RAP.
    per: per ? per.curto : 'em 24h',
    d24: vr ? num(vr.depois) - num(vr.antes) : 0,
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
    if (motivos.length) r.risco.push({ id: k, nome: a.nome, img: mini[k] || null, txt: motivos.join(' · ') });
    const l = linhas[k];
    // Só a partir de 1% abaixo (a mesma régua da tela do item): menos que isso é ruído.
    if (l && l.b > 0 && a.rap > 0 && l.b <= a.rap * 0.99) r.best.push({ id: k, nome: a.nome, img: mini[k] || null, rap: a.rap, best: l.b, p: pct(a.rap, l.b) });
  }
  r.best.sort((x, y) => x.p - y.p);
  r.best = r.best.slice(0, MAX);
  return r;
}

function css() {
  return `
/* v8.29 (protótipo Mosaico P2): a linha do Perfil é um bloco de 60px (16px de canto, sem degrau) com
   ícone redondo cheio; a folha usa blocos de 22px com mosaicos internos de 14px (gap 6px).
   Sem margem própria: o espaço entre os cartões do Perfil é só o gap de 12px do .inv.aba. */
.inv.aba>.rs-linha,.inv.aba>.rb-card{margin:0}
.rs-ic{display:inline-grid;place-items:center;flex:none;width:26px;height:26px;border-radius:50%;background:var(--card2);color:var(--on-status)}
.rs-ic svg,.rs-ic .rs-lk{width:60%;height:60%;margin:0;stroke:currentColor;fill:none;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;vertical-align:0}
.rs-ic.b{background:var(--rap)}.rs-ic.p{background:var(--neg)}.rs-ic.g{background:var(--pos)}.rs-ic.l{background:var(--hold);color:var(--on-hold,var(--on-status))}
.rs-linha{box-sizing:border-box;display:flex;align-items:center;gap:12px;min-height:60px;margin:0;padding:0 14px;border-radius:16px;background:var(--card);border:1px solid var(--borda);color:var(--fg);font-size:16px;font-weight:800;line-height:1.2;cursor:pointer;-webkit-tap-highlight-color:transparent}
.rs-linha:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.rs-linha .rs-seta{flex:none;color:var(--sub);font-size:24px;font-weight:600;line-height:1;margin-top:-2px}
.rs-linha .rs-ico{position:relative;width:36px;height:36px}
.rs-nv{position:absolute;top:-2px;right:-2px;width:11px;height:11px;border-radius:50%;background:var(--neg);box-shadow:0 0 0 2.5px var(--card)}
.rs-linha .rs-pill{margin-left:auto}
.rs-linha .rs-pill+.rs-seta{margin-left:2px}
.rs-linha .rs-ico+span+.rs-seta{margin-left:auto}
.rs-pill{display:inline-block;border-radius:999px;padding:3px 9px;font-size:12px;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}
.rs-pill.pos{background:var(--pos);color:var(--on-status)}
.rs-pill.neg{background:var(--neg);color:var(--on-status)}
.rs-pill.mut{background:var(--card2);color:var(--sub)}
#rs-fundo{position:fixed;inset:0;z-index:69;background:rgba(0,0,0,.4)}
#rs-folha{position:fixed;left:0;right:0;bottom:0;height:auto;max-height:88%;box-sizing:border-box;z-index:70;background:var(--folha);border-top:1px solid var(--heroi-borda,var(--borda));border-radius:var(--r-folha,22px) var(--r-folha,22px) 0 0;padding:12px 16px calc(env(safe-area-inset-bottom,0px) + 20px);overflow:auto;overscroll-behavior:contain;transform:translateY(105%);transition:transform .3s;color:var(--fg)}
#rs-folha.v{transform:none}
#rs-fundo.oculto{display:none}
/* v8.23 (protótipo R-A): frase no topo, blocos empilhados, ritmo de 12px. */
.rs-topo{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.rs-topo h4{margin:0;padding-top:0;font-family:var(--f-grifo);font-weight:800;font-size:var(--fs-5);color:var(--fg)}
.rs-x{flex:none;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid var(--borda);background:var(--card2);color:var(--fg);font-size:18px;font-weight:500;cursor:pointer}
#rs-corpo{display:flex;flex-direction:column;gap:12px}
.rs-fr{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;font-size:27px;line-height:1.12;letter-spacing:-.01em}
.rs-fr em{font-style:normal;color:var(--pos)}
.rs-fr s{text-decoration:none;color:var(--neg)}
.rs-bl{border:1px solid var(--borda);border-radius:22px;padding:12px;background:var(--card)}
.rs-bt{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 2px 10px;font-size:13px;font-weight:700;color:var(--sub)}
.rs-bl1{display:inline-flex;align-items:center;gap:8px;color:var(--fg);font-weight:800}
.rs-tt{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.rs-tt>div{min-width:0;padding:12px;border-radius:14px;background:var(--card2)}
.rs-tt>div:only-child{grid-column:1/-1}
.rs-tt .k{font-size:12.5px;font-weight:700;color:var(--sub)}
.rs-tt .n{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;font-size:30px;line-height:1.05;letter-spacing:-.01em;margin:3px 0 8px;font-variant-numeric:tabular-nums}
.rs-tt .n.rap{color:var(--rap)}
.rs-tt .d7{display:flex;align-items:center;gap:6px;margin-top:6px;font-size:12px;font-weight:700;color:var(--sub)}
.rs-alb{border-color:color-mix(in srgb,var(--neg) 35%,var(--borda));background:linear-gradient(180deg,var(--neg-bg),var(--card) 60%)}
.rs-al{display:flex;gap:12px;align-items:flex-start;padding:10px;border-radius:14px;background:var(--card2)}
.rs-al+.rs-al{margin-top:6px}
.rs-al .rs-tl{width:64px;height:64px}
.rs-al b.nm{display:block;font-size:14.5px;font-weight:800}
.rs-al p{margin:4px 0 0;font-size:12.5px;font-weight:600;line-height:1.4;color:var(--sub)}
.rs-al p strong{color:var(--fg);font-weight:800}
.rs-al .pos{color:var(--pos);font-weight:800}
.rs-al .neg{color:var(--neg);font-weight:800}
.rs-it{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:14px;background:var(--card2)}
.rs-it+.rs-it{margin-top:6px}
.rs-tl{width:52px;height:52px;border-radius:12px;flex:none;display:grid;place-items:center;font-weight:800;font-size:18px;background:var(--bg);color:var(--sub);overflow:hidden;position:relative}
.rs-tl img{position:absolute;inset:0;width:100%;height:100%;box-sizing:border-box;padding:5px;object-fit:contain;display:block;background:var(--bg)}
.rs-fl{flex:1;min-width:0}
.rs-nm{font-size:13.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rs-nm small{display:block;font-weight:600;color:var(--sub);font-size:11.5px;line-height:1.4;margin-top:3px;white-space:normal}
.rs-nm small b{color:var(--rap)}
.rs-chips{display:flex;flex-wrap:wrap;gap:6px}
.rs-hc{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 14px;border-radius:14px;background:var(--hold);color:var(--on-hold,var(--on-status));font-weight:800;font-size:13px}
.rs-lk{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:2.6;flex:none}
.rs-quieto{display:flex;align-items:center;gap:10px;min-height:48px;padding:0 14px;border-radius:16px;background:var(--card);border:1px solid var(--borda);font-size:13px;font-weight:700;color:var(--sub)}
.rs-quieto .rs-ic{width:24px;height:24px}
`;
}

// A linha entra pelo script (logo depois do cartão do avatar), então o html fixo só traz a folha.
function html() {
  return '<div id="rs-fundo" class="oculto"></div><div id="rs-folha"><div class="rs-topo"><h4 id="rs-sub">Resumo</h4><button type="button" class="rs-x" id="rs-x" aria-label="Fechar">✕</button></div><div id="rs-corpo"></div></div>';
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
  var AVISO = '<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.01"/></svg>';
  function quieto(txt){ return '<div class="rs-quieto"><span class="rs-ic g">' + OK + '</span>' + txt + '</div>'; }
  function foto(nome, img){ return '<div class="rs-tl"><span>' + esc(String(nome).charAt(0).toUpperCase()) + '</span>' + (img ? '<img src="' + esc(img) + '" alt="" onerror="this.remove()">' : '') + '</div>'; }
  function tem(p){ return p != null && Math.abs(p) >= 0.05; }
  function linha(nome, sub, dir, img){ return '<div class="rs-it">' + foto(nome, img) + '<div class="rs-fl"><div class="rs-nm">' + esc(nome) + (sub ? '<small>' + sub + '</small>' : '') + '</div></div>' + (dir || '') + '</div>'; }
  function pil(p){ return p == null ? '<span class="rs-pill mut">—</span>' : Math.abs(p) < 0.05 ? '<span class="rs-pill mut">estável</span>' :'<span class="rs-pill ' + cl(p) + '">' + sg(p) + '</span>'; }

  function parteA(){
    if (!R.desde) return quieto('Primeira vez: na próxima você vê o que mudou.');
    if (!R.mudou.length) return quieto('Nada mudou desde ' + dia(R.desde) + '.');
    var h = '<div class="rs-bl"><div class="rs-bt"><span class="rs-bl1">Mudou desde ' + dia(R.desde) + '</span><span>' + (R.mudouN > R.mudou.length ? R.mudou.length + ' de ' : '') + R.mudouN + (R.mudouN === 1 ? ' item' : ' itens') + '</span></div><div>';
    for (var i = 0; i < R.mudou.length; i++) {
      var m = R.mudou[i];
      // Só o que mudou de verdade (o Value de item sem value é o RAP: não repete).
      var ps = [];
      if (tem(m.pr)) ps.push('RAP ' + f(m.rap0) + ' → <b>' + f(m.rap1) + '</b>');
      if (m.gv > 0) ps.push('Ganhou value: ' + f(m.v1));
      else if (m.gv < 0) ps.push('Ficou sem value (era ' + f(m.v0) + ')');
      else if (tem(m.pv)) ps.push('Value ' + f(m.v0) + ' → ' + f(m.v1));
      if (m.dem) ps.push('Demanda: ' + esc(m.dem[0]) + ' → ' + esc(m.dem[1]));
      h += linha(m.nome + (m.n > 1 ? ' ×' + m.n : ''), ps.join('<br>'),Math.abs(m.sinal) >= 0.05 ? pil(m.sinal) : '', m.img);
    }
    return h + '</div></div>';
  }
  // Atenção: um item por linha, com o que o risco significa e o que fazer.
  function alertas(){
    var m = {}, ordem = [], i;
    function pega(x){
      var k = x.id || x.nome;
      if (!m[k]) { m[k] = { nome: x.nome, img: x.img, frases: [] }; ordem.push(m[k]); }
      return m[k];
    }
    for (i = 0; i < R.risco.length; i++) {
      var x = R.risco[i], a = pega(x), t = x.txt;
      var pc = /(\\d+)% RAP/.exec(t);
      if (t.indexOf('projected') >= 0) a.frases.push('<span class="neg">Projected</span>: o RAP foi inflado de propósito. <strong>Deve cair.</strong> Não conte com esse preço.');
      else if (pc) a.frases.push('O RAP <span class="pos">subiu ' + pc[1] + '% em 24h</span> (disparado). <strong>Pode voltar a cair.</strong> Vale olhar ofertas agora, mas evite pagar esse preço.');
      else if (t.indexOf('value') >= 0) a.frases.push('O value <span class="pos">subiu</span> (disparado). <strong>Pode voltar a cair.</strong> Vale olhar ofertas agora, mas evite pagar esse preço.');
      else a.frases.push('A demanda <span class="pos">subiu</span>: está mais fácil de trocar. <strong>Bom momento para olhar ofertas.</strong>');
    }
    for (i = 0; i < R.best.length; i++) {
      var b = R.best[i];
      pega(b).frases.push('Há quem venda por <strong>' + f(b.best) + '</strong>, abaixo do RAP (' + f(b.rap) + '). <strong>O RAP pode cair.</strong> Se for trocar, não deixe para depois.');
    }
    return ordem;
  }
  function frase(lista){
    // A frase diz quanto (em número); a % fica no bloco "Quanto vale", sem repetir.
    var T = R.totais, p = T ? T.r24 : null, h;
    if (p == null) h = 'Ainda sem comparação';
    else if (!tem(p)) h = 'Seu inventário está estável ' + esc(T.per);
    else h = 'Seu inventário ' + (p > 0 ? '<em>subiu ' : '<s>caiu ') + f(Math.abs(T.d24)) + (p > 0 ? '</em> ' : '</s> ') + esc(T.per);
    if (lista.length) h += ' · <s>' + lista.length + (lista.length === 1 ? ' alerta' : ' alertas') + '</s>';
    return '<div class="rs-fr">' + h + '</div>';
  }
  function parteB(){
    var T = R.totais;
    function col(k, n, cls, p24, p7){
      return '<div><div class="k">' + k + '</div><div class="n ' + cls + '">' + f(n) + '</div>' +
        (tem(p24) ? pil(p24) : '') + (tem(p7) ? '<div class="d7">7 dias ' + pil(p7) + '</div>' : '') + '</div>';
    }
    return '<div class="rs-bl"><div class="rs-bt"><span class="rs-bl1">Quanto vale</span>' + (tem(T.r24) || (T.temV && tem(T.v24)) ? '<span>' + esc(T.per) + '</span>' : '') + '</div>' +
      '<div class="rs-tt">' + col('RAP', T.rap, 'rap', T.r24, T.r7) + (T.temV ? col('Value', T.value, '', T.v24, T.v7) : '') + '</div></div>';
  }
  function atencao(lista){
    if (!lista.length) return quieto('Sem riscos agora.');
    var h = '<div class="rs-bl rs-alb"><div class="rs-bt"><span class="rs-bl1"><span class="rs-ic p">' + AVISO + '</span>Atenção · ' + lista.length + (lista.length === 1 ? ' item' : ' itens') + '</span></div>';
    for (var i = 0; i < lista.length; i++) {
      var a = lista[i];
      h += '<div class="rs-al">' + foto(a.nome, a.img) + '<div class="rs-fl"><b class="nm">' + esc(a.nome) + '</b><p>' + a.frases.join('</p><p>') + '</p></div></div>';
    }
    return h + '</div>';
  }
  function hold(){
    if (!R.hold.length) return '';
    var h = '', n = 0, i;
    for (i = 0; i < R.hold.length; i++) {
      n += R.hold[i].n;
      h += '<span class="rs-hc">' + LK + esc(R.hold[i].nome) + (R.hold[i].n > 1 ? ' ×' + R.hold[i].n : '') + '</span>';
    }
    return '<div class="rs-bl"><div class="rs-bt"><span class="rs-bl1"><span class="rs-ic l">' + LK + '</span>Em hold</span><span>' + n + (n === 1 ? ' item' : ' itens') + '</span></div><div class="rs-chips">' + h + '</div></div>';
  }

  var fo = $('rs-folha'), fu = $('rs-fundo');
  function fechar(){ fo.classList.remove('v'); fu.classList.add('oculto'); }
  function abrir(){
    var d0 = new Date(), hm = (d0.getHours() < 10 ? '0' : '') + d0.getHours() + ':' + (d0.getMinutes() < 10 ? '0' : '') + d0.getMinutes();
    $('rs-sub').textContent = 'Resumo · ' + (R.nome || 'agora ' + hm);
    var lista = alertas();
    $('rs-corpo').innerHTML = frase(lista) + parteB() + atencao(lista) + hold() + parteA();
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
    el.setAttribute('tabindex', '0');
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
    var p24 = R.totais ? R.totais.r24 : null;
    el.innerHTML = '<div class="rs-ico rs-ic b"><svg viewBox="0 0 24 24"><path d="M5 20V11M12 20V5M19 20v-7"/></svg>' + (R.desde && R.mudou.length ? '<i class="rs-nv"></i>' : '') + '</div><span>Resumo</span>' +
      (p24 != null && Math.abs(p24) >= 0.05 ? pil(p24) : '') + '<span class="rs-seta">›</span>';
    el.addEventListener('click', abrir);
    ref.parentNode.insertBefore(el, ref.nextSibling);
  }
})();
</script>`;
}

module.exports = { paraPagina, gravarVisto, css, html, script };
