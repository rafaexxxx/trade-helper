// v8.1.0: aba "Spam trade". Escolhe um item que o Rafael quer e percorre, um por
// vez, os donos Premium dele (lista da página do item no Rolimon's), com filtros.
// Só leitura: o app nunca manda a trade; o botão abre o Roblox e ele manda na mão.
//
// Dois lados neste arquivo:
//  - Scriptable (responder, paraPagina...): busca a página do item, o playerinfo de
//    cada dono e as skins, e guarda tudo em dados/spam.json (o localStorage do
//    WebView não persiste).
//  - Página (paginaSpam): as 4 telas do protótipo "S2 final", dentro do WebView.
//
// Pedidos de uma fila típica: 1 página do item (~850 KB, guardada por 6 h) + no
// máximo 30 playerinfo por rodada (pausa de 700 ms; para quando há ~10 aprovados;
// guardados por 30 min) + 1 pedido de skins por vez (até 5 donos). Os filtros
// grátis (anúncios, "já mandei", hold) cortam antes de gastar pedido.
const avaliador = require('avaliador');
const api = require('api');
const cartao = require('cartao');

const ARQ = 'spam';
const PAGINA_HORAS = 6;
const INFO_MIN = 30;
const FILA_DIAS = 3;
const PAUSA_MS = 700;
let ultimoPedido = 0;

function esperar(ms) {
  return new Promise((resolve) => Timer.schedule(ms, false, resolve));
}

function objeto(x) {
  return x && typeof x === 'object' && !Array.isArray(x) ? x : {};
}

function diasEnviado(cfg) {
  return cfg && cfg.ANUNCIO_JA_ABRI_DIAS > 0 ? cfg.ANUNCIO_JA_ABRI_DIAS : 4;
}

function lerArq(store) {
  let d = null;
  try {
    d = store.ler(ARQ);
  } catch (e) {
    d = null;
  }
  return objeto(d);
}

// Lê, muda e grava na mesma hora (síncrono): as marcas "já mandei" gravadas
// enquanto uma busca esperava a rede não se perdem.
function mudar(store, fn) {
  const d = lerArq(store);
  const n = {
    v: 1,
    enviados: objeto(d.enviados),
    filas: objeto(d.filas),
    filtros: objeto(d.filtros),
    paginas: objeto(d.paginas),
    info: objeto(d.info),
  };
  fn(n);
  store.gravar(ARQ, n);
}

// ---------- "já mandei", fila parada e filtros (dados/spam.json) ----------
// enviados: { 'userId|assetId': ms }   (saem depois de ANUNCIO_JA_ABRI_DIAS dias)
// filas: { assetId: { em, vistos: [userId], total } }   (a fila parada de cada alvo)
// filtros: { on, pouco, valor, hold }
// paginas: { assetId: { em, donos } }   (donos Premium, guardados por 6 h)
// info: { userId: { em, p, v, r, l, x, m } }   (playerinfo, guardado por 30 min)
function filtrosPadrao(f) {
  const o = objeto(f);
  const pega = (k, padrao) => (k in o ? !!o[k] : padrao);
  return { on: pega('on', true), pouco: pega('pouco', true), valor: pega('valor', true), hold: pega('hold', false) };
}

function paraPagina(store, cfg) {
  const d = lerArq(store);
  const agora = Date.now();
  const dias = diasEnviado(cfg);
  const enviados = {};
  const env = objeto(d.enviados);
  for (const k of Object.keys(env)) if (Number(env[k]) >= agora - dias * 86400000) enviados[k] = Number(env[k]);
  const filas = {};
  const fl = objeto(d.filas);
  for (const id of Object.keys(fl)) {
    const f = objeto(fl[id]);
    if (Array.isArray(f.vistos) && f.vistos.length && agora - Number(f.em) < FILA_DIAS * 86400000) {
      filas[id] = { em: Number(f.em), vistos: f.vistos.slice(0, 400).map(String), total: Number(f.total) || 0 };
    }
  }
  const contagens = {};
  const pg = objeto(d.paginas);
  for (const id of Object.keys(pg)) {
    const p = objeto(pg[id]);
    if (Array.isArray(p.donos) && agora - Number(p.em) < PAGINA_HORAS * 3600000) contagens[id] = p.donos.length;
  }
  return { enviados, filas, contagens, filtros: filtrosPadrao(d.filtros), dias };
}

// chave = 'spam|<userId>|<assetId>' (a mesma que a página manda no abrirtrade).
function lerChave(chave) {
  const m = /^spam\|(\d+)\|(\d+)$/.exec(String(chave || ''));
  return m ? { u: m[1], i: m[2], k: m[1] + '|' + m[2] } : null;
}

function ehChaveSpam(chave) {
  return String(chave || '').indexOf('spam|') === 0;
}

// Grava NA HORA, antes de abrir o Roblox (igual aos Anúncios).
function marcarEnviado(store, cfg, chave, ms) {
  const c = lerChave(chave);
  if (!c) return;
  const lim = Date.now() - diasEnviado(cfg) * 86400000;
  mudar(store, (n) => {
    for (const k of Object.keys(n.enviados)) if (Number(n.enviados[k]) < lim) delete n.enviados[k];
    n.enviados[c.k] = ms;
  });
}

function desmarcarEnviado(store, cfg, chave) {
  const c = lerChave(chave);
  if (!c) return;
  mudar(store, (n) => {
    delete n.enviados[c.k];
  });
}

function salvarFila(store, assetId, vistos, total, fim) {
  mudar(store, (n) => {
    if (fim) {
      delete n.filas[assetId];
      return;
    }
    n.filas[assetId] = { em: Date.now(), vistos: vistos.slice(0, 400), total: total };
    const ids = Object.keys(n.filas).sort((a, b) => n.filas[b].em - n.filas[a].em);
    for (const id of ids.slice(20)) delete n.filas[id];
  });
}

// ---------- Rede ----------
async function pegarJSON(url, segundos) {
  const r = new Request(url);
  r.timeoutInterval = segundos || 15;
  r.headers = { Accept: 'application/json' };
  let texto;
  try {
    texto = await r.loadString();
  } catch (e) {
    const er = new Error('falha de rede');
    er.status = 0;
    throw er;
  }
  const status = r.response ? r.response.statusCode : 0;
  if (status !== 200) {
    const er = new Error('HTTP ' + status + (status === 429 ? ' (muitos pedidos; espere um pouco)' : ''));
    er.status = status;
    throw er;
  }
  try {
    return JSON.parse(texto);
  } catch (e) {
    throw new Error('resposta ilegível');
  }
}

// unix em segundos, em ms ou texto de data -> ms (0 = desconhecido).
function msDe(v) {
  if (typeof v === 'number' && isFinite(v) && v > 0) return v > 1e11 ? v : v * 1000;
  if (typeof v === 'string' && v) {
    if (/^\d+(\.\d+)?$/.test(v)) return msDe(Number(v));
    const t = Date.parse(v);
    return isFinite(t) ? t : 0;
  }
  return 0;
}

// bc_copies_data = { owner_ids, owner_names, bc_serials, bc_updated, ... } (listas paralelas).
function lerDonos(bc) {
  const ids = Array.isArray(bc.owner_ids) ? bc.owner_ids : [];
  const nomes = Array.isArray(bc.owner_names) ? bc.owner_names : [];
  const seriais = Array.isArray(bc.bc_serials) ? bc.bc_serials : [];
  const upd = Array.isArray(bc.bc_updated) ? bc.bc_updated : [];
  const mapa = {};
  for (let i = 0; i < ids.length; i++) {
    const u = String(ids[i]);
    if (!/^\d+$/.test(u)) continue;
    const b = msDe(upd[i]);
    let s = seriais[i];
    if (Array.isArray(s)) s = s[0];
    s = Number(s) > 0 ? Number(s) : null;
    // O mesmo dono com várias cópias: fica a mais recente.
    if (!mapa[u] || b > mapa[u].b) mapa[u] = { u, n: String(nomes[i] || ''), s, b };
  }
  return Object.keys(mapa).map((k) => mapa[k]);
}

// Donos Premium do item (1 pedido de ~850 KB; guardado por 6 h).
async function carregarPagina(store, assetId, forcar) {
  const agora = Date.now();
  const d = lerArq(store);
  const g = objeto(objeto(d.paginas)[assetId]);
  if (!forcar && Array.isArray(g.donos) && agora - Number(g.em) < PAGINA_HORAS * 3600000) {
    return { donos: g.donos, origem: 'guardada', pedidos: 0 };
  }
  const r = await api.buscarPaginaItem(assetId);
  const bc = cartao.extrairVar(r.texto, 'bc_copies_data');
  if (bc === undefined) throw new Error("a página do item não trouxe a lista de donos Premium");
  if (!bc || typeof bc !== 'object') throw new Error('não consegui ler a lista de donos Premium');
  const donos = lerDonos(bc);
  mudar(store, (n) => {
    n.paginas[assetId] = { em: Date.now(), donos };
    const ids = Object.keys(n.paginas).sort((a, b) => n.paginas[b].em - n.paginas[a].em);
    for (const id of ids.slice(6)) delete n.paginas[id];
  });
  return { donos, origem: 'rede', pedidos: 1 };
}

// Contagem de anúncios por dono nos anúncios guardados pelo app (dados/anuncios.json).
function contarAnuncios(store, uids) {
  const r = {};
  try {
    const lista = objeto(store.ler('anuncios')).lista;
    if (!Array.isArray(lista)) return r;
    const quer = {};
    for (const u of uids) quer[u] = 1;
    for (const ad of lista) {
      const u = ad && ad[2] != null ? String(ad[2]) : '';
      if (u && quer[u]) r[u] = (r[u] || 0) + 1;
    }
  } catch (e) {
    // sem a contagem: a página trata como 0 anúncios
  }
  return r;
}

// playerinfo de cada dono: pausa de 700 ms entre pedidos de verdade; o que está
// guardado (30 min) não gasta pedido. Para no primeiro "muitos pedidos" (429).
async function buscarInfo(store, ids) {
  const mapa = {};
  const falhou = [];
  const novos = {};
  let pedidos = 0;
  let erro = null;
  const cache = objeto(lerArq(store).info);
  for (const u of ids) {
    if (!/^\d+$/.test(u)) continue;
    const c = cache[u];
    if (c && Date.now() - Number(c.em) < INFO_MIN * 60000) {
      mapa[u] = c;
      continue;
    }
    if (erro && erro.parar) continue;
    // Pausa de 700 ms entre pedidos de verdade, também de um lote para o outro.
    const espera = PAUSA_MS - (Date.now() - ultimoPedido);
    if (espera > 0) await esperar(espera);
    ultimoPedido = Date.now();
    pedidos++;
    try {
      const j = await pegarJSON('https://api.rolimons.com/players/v1/playerinfo/' + u, 15);
      if (!j || typeof j !== 'object' || j.success === false) throw new Error('resposta sem dados');
      const i = {
        em: Date.now(),
        p: j.premium ? 1 : 0,
        v: Number(j.value) || 0,
        r: Number(j.rap) || 0,
        l: Number(j.last_online) || 0,
        x: j.privacy_enabled ? 1 : 0,
        m: j.terminated ? 1 : 0,
      };
      mapa[u] = i;
      novos[u] = i;
    } catch (e) {
      falhou.push(u);
      erro = { msg: e.message || String(e), parar: e.status === 429 };
    }
  }
  if (Object.keys(novos).length) {
    mudar(store, (n) => {
      for (const u of Object.keys(novos)) n.info[u] = novos[u];
      const ks = Object.keys(n.info).sort((a, b) => n.info[b].em - n.info[a].em);
      for (const k of ks.slice(400)) delete n.info[k];
    });
  }
  return { mapa, falhou, pedidos, erro: erro ? erro.msg : null, parou: !!(erro && erro.parar) };
}

// Skins (corpo inteiro) em lote: 1 pedido para até 30 donos. Usa o mesmo arquivo
// de skins do app (dados/avatares.json).
async function buscarAvatares(store, ids) {
  const mapa = {};
  const agora = Date.now();
  const cache = objeto(store.ler('avatares'));
  const faltam = [];
  for (const u of ids.slice(0, 30)) {
    if (!/^\d+$/.test(u)) continue;
    const c = objeto(cache[u]);
    if (c.url && agora - Number(c.em) < 24 * 3600000) mapa[u] = c.url;
    else faltam.push(u);
  }
  if (!faltam.length) return mapa;
  try {
    const j = await pegarJSON(
      'https://thumbnails.roblox.com/v1/users/avatar?userIds=' + faltam.join(',') + '&size=420x420&format=Png&isCircular=false',
      15
    );
    const novos = {};
    const dados = j && Array.isArray(j.data) ? j.data : [];
    for (const d of dados) {
      if (d && d.imageUrl && d.state === 'Completed') {
        mapa[String(d.targetId)] = d.imageUrl;
        novos[String(d.targetId)] = d.imageUrl;
      }
    }
    if (Object.keys(novos).length) {
      const c2 = objeto(store.ler('avatares'));
      for (const u of Object.keys(novos)) c2[u] = { url: novos[u], em: Date.now() };
      store.gravar('avatares', c2);
    }
  } catch (e) {
    // sem skin: a página mostra o quadro vazio
  }
  return mapa;
}

function lerQuery(url) {
  const r = {};
  const i = String(url).indexOf('?');
  if (i < 0) return r;
  for (const par of String(url).slice(i + 1).split('&')) {
    const j = par.indexOf('=');
    if (j < 0) continue;
    let v = par.slice(j + 1);
    try {
      v = decodeURIComponent(v);
    } catch (e) {
      // fica como veio
    }
    r[par.slice(0, j)] = v;
  }
  return r;
}

// Atende um pedido da página (PONTE + 'spam?a=...'). Devolve o que a página
// recebe em window.receberSpam, ou null (pedidos que só gravam).
async function responder(store, cfg, q) {
  const a = q.a;
  const lista = (s) => String(s || '').split(',').filter((x) => /^\d+$/.test(x)).slice(0, 400);
  if (a === 'pagina') {
    if (!/^\d+$/.test(q.i || '')) throw new Error('item inválido');
    const r = await carregarPagina(store, q.i, q.forcar === '1');
    return { a, q: q.q, i: q.i, donos: r.donos, an: contarAnuncios(store, r.donos.map((d) => d.u)), origem: r.origem, pedidos: r.pedidos };
  }
  if (a === 'info') {
    const ids = lista(q.ids).slice(0, 5);
    const r = await buscarInfo(store, ids);
    return { a, q: q.q, i: q.i, ids, mapa: r.mapa, falhou: r.falhou, pedidos: r.pedidos, erro: r.erro, parou: r.parou };
  }
  if (a === 'avatar') {
    return { a, q: q.q, mapa: await buscarAvatares(store, lista(q.ids).slice(0, 30)) };
  }
  if (a === 'fila') {
    if (!/^\d+$/.test(q.i || '')) return null;
    salvarFila(store, q.i, lista(q.v), Number(q.n) || 0, q.fim === '1');
    return null;
  }
  if (a === 'filtros') {
    const b = String(q.f || '');
    mudar(store, (n) => {
      n.filtros = { on: b.charAt(0) === '1', pouco: b.charAt(1) === '1', valor: b.charAt(2) === '1', hold: b.charAt(3) === '1' };
    });
    return null;
  }
  return null;
}

// ---------- Página (WebView) ----------
function secao(cfg, erro) {
  const dentro = erro
    ? '<p class="aviso">A aba Spam trade precisa dos dados do avaliador (' + String(erro).replace(/[<>&]/g, '') + ').</p>'
    : '<div id="sp-raiz"></div>';
  return '<div id="aba-spam" class="aba oculto">' + dentro + '</div>';
}

function css() {
  return `
/* ===== Spam trade (v8.1.0, G1) ===== */
#aba-spam{gap:12px}
#sp-raiz{display:flex;flex-direction:column;gap:12px}
.sp-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 4px}
.sp-volta{display:flex;align-items:center;gap:6px;border:0;background:none;color:var(--sub);font-weight:600;font-size:15px;padding:6px 0;min-width:0}
.sp-volta svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.sp-volta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sp-n{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:20px;white-space:nowrap}
.sp-n i{font-style:normal;color:var(--sub)}
.sp-ref{flex:none;width:44px;height:44px;border-radius:50%;border:0;background:var(--card2);color:var(--fg);display:grid;place-items:center;padding:0}
.sp-ref svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}
.sp-busca{display:flex;align-items:center;gap:10px;height:48px;padding:0 14px;border-radius:8px;border:1px solid var(--borda);background:var(--card)}
.sp-busca svg{flex:none;width:18px;height:18px;fill:none;stroke:var(--sub);stroke-width:2.4;stroke-linecap:round}
.sp-busca input{flex:1;min-width:0;background:none;border:0;color:var(--fg);font:500 16px/1.2 var(--f-ui);outline:none}
.sp-sec{display:flex;align-items:baseline;gap:10px;padding:6px 8px 0}
.sp-sec b{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:17px}
.sp-k{font-size:12.5px;color:var(--sub);font-weight:500}
.sp-v{font-weight:600;font-size:15px}
.sp-pc{box-sizing:border-box;padding:14px;border-radius:10px;background:var(--card);border:1px solid var(--borda);border-bottom:4px solid var(--degrau)}
.sp-card{display:flex;flex-direction:column;gap:10px;padding:0}
.sp-card>button.sp-lin{display:flex;align-items:center;gap:12px;width:100%;padding:14px;border:0;background:none;color:var(--fg);text-align:left}
.sp-img{flex:none;width:64px;height:64px;border-radius:8px;background:var(--card2);object-fit:cover;display:grid;place-items:center;font-weight:800;color:var(--sub)}
.sp-meio{flex:1;min-width:0}
.sp-nome{display:flex;align-items:center;gap:6px}
.sp-nome svg{flex:none;width:14px;height:14px;fill:none;stroke:var(--acc-t);stroke-width:2.6}
.sp-nome span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sp-dir{text-align:right}
.sp-gx{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;letter-spacing:-.01em;line-height:1}
.sp-cont{display:flex;align-items:center;gap:8px;width:100%;margin:0;padding:12px 14px;border:0;border-top:1px solid var(--borda);background:none;color:var(--fg);text-align:left}
.sp-cont span{flex:1;font-size:13.5px;color:var(--sub)}
.sp-cont b{font-size:14px}
.sp-cont svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.sp-it{display:flex;align-items:center;gap:12px;padding:0 8px}
.sp-flt{padding:4px 14px}
.sp-flt>div{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--borda)}
.sp-flt>div:first-child{border-top:0}
.sp-flt>div>div{flex:1;min-width:0}
.sp-sw{flex:none;width:50px;height:30px;border-radius:15px;border:0;padding:3px;display:flex;justify-content:flex-start;background:var(--card2)}
.sp-sw span{width:24px;height:24px;border-radius:50%;background:var(--sub)}
.sp-sw.on{background:var(--fg);justify-content:flex-end}
.sp-sw.on span{background:var(--bg)}
.sp-cnt{display:flex;align-items:center;justify-content:space-between}
.sp-cnt .sp-gx{font-size:28px;margin-top:4px}
.sp-cnt svg{width:22px;height:22px;fill:none;stroke:var(--sub);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.sp-btn{height:56px;border:0;border-radius:4px;background:var(--fg);color:var(--bg);font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:17px}
.sp-btn.esc{background:var(--card2);color:var(--fg)}
.sp-btn:disabled{opacity:.45}
.sp-botoes{display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:6px}
.sp-prog{display:flex;gap:4px}
.sp-prog span{flex:1;min-width:2px;height:5px;border-radius:2px;background:var(--card2)}
.sp-prog span.f{background:var(--sub)}
.sp-prog span.a{background:var(--fg)}
.sp-dono{padding:18px 16px}
.sp-dono .sp-l{display:flex;gap:16px}
.sp-skin{display:block;flex:none;width:136px;height:214px;border-radius:8px;background:var(--card2);object-fit:cover;object-position:50% 12%}
.sp-dono .sp-cx{flex:1;min-width:0}
.sp-dono .sp-u{font-size:24px;overflow:hidden;text-overflow:ellipsis}
.sp-dono .mk{font-size:30px;margin-top:3px}
.sp-tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:16px;padding-top:14px;border-top:1px solid var(--borda)}
.sp-tres b{font-size:18px}
.sp-feito{display:flex;align-items:center;gap:12px;background:var(--fg);color:var(--bg);border-color:var(--fg)}
.sp-feito svg{flex:none;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.sp-feito div{flex:1;font-size:15px;line-height:1.35}
.sp-peq{display:flex;align-items:center;gap:14px}
.sp-peq .sp-skin{width:62px;height:98px}
.sp-prox{display:flex;align-items:center;gap:12px;padding:10px 14px}
.sp-av{flex:none;width:40px;height:40px;border-radius:50%;overflow:hidden;background:var(--card2)}
.sp-av img{display:block;width:92px;height:92px;max-width:none;margin:-4px 0 0 -26px}
.sp-msg{margin:0;padding:0 8px;color:var(--sub);font-size:13.5px;line-height:1.4}
.sp-msg.cen{text-align:center}
`;
}

// Roda no WebView (vem depois do script do avaliador: usa TH_D e TH_P).
// D = dados do avaliador; P = parâmetros dele (P.ponte); PS = parâmetros da aba.
function paginaSpam(D, P, PS) {
  var C = D.catalogo || {};
  var THUMBS = D.miniaturas || {};
  var raiz = document.getElementById('sp-raiz');
  if (!raiz) return;
  var MEU = String(PS.meuId || '');
  var MEUV = Number(PS.meuValue) || 0;
  var DIA = 86400000;
  var ENV = {};
  var FILAS = PS.filas || {};
  var CONT = PS.contagens || {};
  var F = { on: !!PS.filtros.on, pouco: !!PS.filtros.pouco, valor: !!PS.filtros.valor, hold: !!PS.filtros.hold };
  var INFO = {};
  // Teto de playerinfo por item, por abertura do app (conta só pedidos de rede).
  var TETO = 150;
  var USADOS = {};
  var AV = {};
  var AVPED = {};
  var S = null;
  (function () {
    var lim = Date.now() - (PS.dias || 4) * DIA;
    for (var k in PS.enviados || {}) if (Number(PS.enviados[k]) >= lim) ENV[k] = Number(PS.enviados[k]);
  })();
  var ICONES = {
    volta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    ref: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/></svg>',
    seta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    ir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    certo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    mira: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>'
  };

  function novoEstado() {
    return {
      tela: 1, sessao: 0, item: null, donos: [], an: {}, vistos: {}, fila: [], pos: 0,
      carregando: false, donosOk: false, erro: null, buscando: false, rodada: 0, pedidosTotal: 0,
      erroInfo: null, falhou: {}, continuar: false, depois: null, termo: '', stamp: 0
    };
  }
  S = novoEstado();

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function num(n) {
    n = Math.round(Number(n) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function mil(n) {
    return num(Math.round(n / 1000)) + ' mil';
  }
  function ms(v) {
    v = Number(v) || 0;
    return v > 1e11 ? v : v * 1000;
  }
  function quando(l) {
    var t = ms(l);
    if (!t) return 'sem data de acesso';
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return 'online agora';
    if (m < 60) return 'online há ' + m + ' min';
    var h = Math.floor(m / 60);
    if (h < 24) return 'online há ' + h + ' h' + (m % 60 ? ' ' + (m % 60) : '');
    var d = Math.floor(h / 24);
    return 'online há ' + d + (d === 1 ? ' dia' : ' dias');
  }
  function itemDe(id) {
    var c = C[id];
    if (!c) return { id: String(id), nome: 'Item ' + id, sigla: '', value: 0, rap: 0 };
    return { id: String(id), nome: String(c[0] || ''), sigla: String(c[1] || ''), value: c[3] > 0 ? c[3] : 0, rap: c[2] >= 0 ? c[2] : 0 };
  }
  function ef(i) { return i.value > 0 ? i.value : i.rap; }
  function imagem(id, cls) {
    var u = THUMBS[id];
    if (u) return '<img class="' + cls + '" src="' + esc(u) + '" alt="">';
    var it = itemDe(id);
    return '<span class="' + cls + '" aria-hidden="true">' + esc((it.sigla || it.nome || '?').charAt(0).toUpperCase()) + '</span>';
  }
  function pedir(a, params) {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'spam?a=' + a + '&q=' + S.sessao + (params ? '&' + params : '') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  function pedirMini(ids) {
    if (window.thPedirMiniaturas && ids.length) { try { window.thPedirMiniaturas(ids); } catch (e) {} }
  }
  function alvos() {
    var l = [];
    try { l = window.thAlvos ? window.thAlvos() : (PS.alvos || []); } catch (e) { l = PS.alvos || []; }
    return l.map(String).filter(function (id) { return !!C[id]; });
  }

  // ---------- Filtros e fila ----------
  function enviado(u) { return !!ENV[u + '|' + S.item]; }
  function livre(d, agora) {
    if (enviado(d.u) || S.vistos[d.u] || d.u === MEU) return false;
    if (F.pouco && (S.an[d.u] || 0) > 3) return false;
    if (F.hold && d.b && agora - d.b < 3 * DIA) return false;
    return true;
  }
  function faixa() { return { de: Math.round(MEUV * 0.7), ate: Math.round(MEUV * 1.33) }; }
  // true / false / null (ainda sem o playerinfo)
  function passa(d) {
    var i = INFO[d.u];
    if (!i) return null;
    if (!i.p || i.m) return false;
    if (F.on && !(i.l > 0 && Date.now() - ms(i.l) <= 2 * 3600000)) return false;
    if (F.valor) { var fx = faixa(); if (!(i.v >= fx.de && i.v <= fx.ate)) return false; }
    return true;
  }
  function candidatos() {
    var agora = Date.now(), r = [];
    for (var k = 0; k < S.donos.length; k++) if (livre(S.donos[k], agora)) r.push(S.donos[k]);
    r.sort(function (a, b) { return (b.b || 0) - (a.b || 0); });
    return r;
  }
  function limiteBateu() { return (USADOS[S.item] || 0) >= TETO; }
  function faltando() {
    return candidatos().filter(function (d) { return !INFO[d.u] && !S.falhou[d.u]; });
  }
  function atualizarFila(refazer) {
    var ordem = [];
    candidatos().forEach(function (d) { if (passa(d) === true) ordem.push(d.u); });
    if (refazer) { S.fila = ordem; S.pos = 0; }
    else ordem.forEach(function (u) { if (S.fila.indexOf(u) < 0) S.fila.push(u); });
  }
  function dono(u) {
    for (var k = 0; k < S.donos.length; k++) if (S.donos[k].u === u) return S.donos[k];
    return { u: u, n: u, s: null, b: 0 };
  }
  function jaReceberam() {
    var n = 0;
    S.donos.forEach(function (d) { if (enviado(d.u)) n++; });
    return n;
  }

  // Confere o playerinfo aos poucos: 4 por pedido, no máximo 30 pedidos de rede por
  // rodada; para quando há ~10 aprovados à frente (na fila: a partir da posição).
  function buscarMais() {
    if (S.buscando || !S.donosOk) return;
    var aprovados = S.fila.length - S.pos;
    var falta = faltando();
    var restam = TETO - (USADOS[S.item] || 0);
    if (aprovados >= 10 || S.rodada >= 30 || restam <= 0 || !falta.length || S.erroInfo) { depoisDeBuscar(); return; }
    var lote = falta.slice(0, Math.min(4, restam)).map(function (d) { return d.u; });
    S.buscando = true;
    S.stamp = Date.now();
    var meu = S.sessao, st = S.stamp;
    setTimeout(function () {
      if (S.sessao === meu && S.buscando && S.stamp === st) {
        S.buscando = false;
        S.erroInfo = 'sem resposta do Scriptable';
        desenhar();
      }
    }, 120000);
    pedir('info', 'i=' + S.item + '&ids=' + lote.join(','));
    desenhar();
  }
  function depoisDeBuscar() {
    desenhar();
    if (S.tela === 3 || S.tela === 4) pedirAvatares();
  }
  function pedirAvatares() {
    var ids = [];
    for (var k = S.pos; k < S.pos + 5 && k < S.fila.length; k++) {
      var u = S.fila[k];
      if (u && !AV[u] && !AVPED[u]) { ids.push(u); AVPED[u] = 1; }
    }
    if (ids.length) pedir('avatar', 'ids=' + ids.join(','));
  }

  window.receberSpam = function (r) {
    if (!r || !r.a) return;
    if (r.a === 'avatar') {
      for (var u in r.mapa || {}) AV[u] = r.mapa[u];
      if (S.tela === 3 || S.tela === 4) desenhar();
      return;
    }
    if (Number(r.q) !== S.sessao) return;
    if (r.a === 'pagina') {
      S.carregando = false;
      if (r.erro) { S.erro = r.erro; desenhar(); return; }
      S.donos = r.donos || [];
      S.an = r.an || {};
      S.donosOk = true;
      CONT[S.item] = S.donos.length;
      S.rodada = 0;
      atualizarFila(true);
      desenhar();
      buscarMais();
      return;
    }
    if (r.a === 'info') {
      S.buscando = false;
      S.rodada += Number(r.pedidos) || 0;
      S.pedidosTotal += Number(r.pedidos) || 0;
      USADOS[S.item] = (USADOS[S.item] || 0) + (Number(r.pedidos) || 0);
      if (r.erro && !r.mapa) { S.erroInfo = r.erro; desenhar(); return; }
      for (var id in r.mapa || {}) INFO[id] = r.mapa[id];
      (r.falhou || []).forEach(function (id) { S.falhou[id] = 1; });
      if (r.parou) S.erroInfo = r.erro || 'muitos pedidos; espere um pouco e toque em tentar de novo';
      atualizarFila(false);
      if (S.continuar && S.tela === 2 && S.fila.length - S.pos >= 1) { S.continuar = false; irParaFila(); return; }
      desenhar();
      if (S.tela === 3 || S.tela === 4) pedirAvatares();
      buscarMais();
      return;
    }
  };

  // ---------- Telas ----------
  function cartaAlvo(id, comContinuar) {
    var it = itemDe(id);
    var n = CONT[id];
    var fi = comContinuar ? FILAS[id] : null;
    var h = '<div class="sp-pc sp-card"><button type="button" class="sp-lin" data-sp="alvo" data-id="' + esc(id) + '">' +
      imagem(id, 'sp-img') +
      '<span class="sp-meio"><span class="sp-nome">' + (comContinuar ? ICONES.mira : '') + '<span class="sp-v">' + esc(it.nome) + '</span></span>' +
      '<span class="sp-k" style="display:block;margin-top:3px">Value ' + (it.value ? num(it.value) : 'sem value') + ' · RAP ' + num(it.rap) + '</span></span>' +
      (n != null ? '<span class="sp-dir"><span class="sp-gx" style="font-size:22px;display:block">' + num(n) + '</span><span class="sp-k">donos Premium</span></span>' : '') +
      '</button>';
    if (fi) {
      var quanto = fi.total ? ' no ' + (fi.vistos.length + 1) + ' de ' + fi.total : ' depois de ' + fi.vistos.length;
      var dias = Math.floor((Date.now() - fi.em) / DIA);
      var quando2 = dias < 1 ? 'hoje' : (dias === 1 ? 'ontem' : 'há ' + dias + ' dias');
      h += '<button type="button" class="sp-cont" data-sp="continuar" data-id="' + esc(id) + '"><span>Fila parada' + quanto + ', ' + quando2 + '</span><b>Continuar</b>' + ICONES.seta + '</button>';
    }
    return h + '</div>';
  }

  function telaBusca() {
    S.tela = 1;
    raiz.innerHTML =
      '<label class="sp-busca">' + ICONES.lupa + '<input id="sp-q" type="search" placeholder="Buscar no catálogo de Limiteds" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(S.termo) + '"></label>' +
      '<div id="sp-lista"></div>';
    listaBusca();
  }
  function listaBusca() {
    var box = document.getElementById('sp-lista');
    if (!box) return;
    var q = String(S.termo || '').toLowerCase().replace(/^\s+|\s+$/g, '');
    var h = '', ids = [];
    if (q.length >= 2) {
      var achados = [];
      for (var id in C) {
        var c = C[id];
        if ((String(c[0]) + ' ' + String(c[1] || '')).toLowerCase().indexOf(q) >= 0) achados.push(id);
      }
      achados.sort(function (a, b) { return ef(itemDe(b)) - ef(itemDe(a)); });
      ids = achados.slice(0, 15);
      h += '<div class="sp-sec"><b>Resultados</b><span class="sp-k">' + (achados.length > 15 ? 'os 15 de maior value' : achados.length + (achados.length === 1 ? ' item' : ' itens')) + '</span></div>';
      if (!ids.length) h += '<p class="sp-msg">Nenhum item com esse nome.</p>';
      h += '<div style="display:flex;flex-direction:column;gap:12px;margin-top:12px">' + ids.map(function (id) { return cartaAlvo(id, true); }).join('') + '</div>';
    } else {
      ids = alvos();
      h += '<div class="sp-sec"><b>Seus alvos</b><span class="sp-k">toque para montar a fila</span></div>';
      if (!ids.length) h += '<p class="sp-msg">Você ainda não marcou alvos. Marque na aba Anúncios (ou use a busca).</p>';
      h += '<div style="display:flex;flex-direction:column;gap:12px;margin-top:12px">' + ids.map(function (id) { return cartaAlvo(id, true); }).join('') + '</div>' +
        '<p class="sp-msg" style="margin-top:12px">Item fora dos alvos? Use a busca.</p>';
    }
    box.innerHTML = h;
    pedirMini(ids.filter(function (id) { return !THUMBS[id]; }));
  }

  function abrirItem(id, continuar) {
    var vistos = {};
    if (continuar && FILAS[id]) FILAS[id].vistos.forEach(function (u) { vistos[u] = 1; });
    var termo = S.termo;
    var sessao = S.sessao + 1;
    S = novoEstado();
    S.sessao = sessao;
    S.termo = termo;
    S.item = String(id);
    S.vistos = vistos;
    S.tela = 2;
    S.carregando = true;
    S.continuar = !!continuar;
    desenhar();
    pedir('pagina', 'i=' + S.item);
    window.scrollTo(0, 0);
  }

  function faixaFiltros() {
    var fx = faixa();
    return [
      ['on', 'Online recente', 'nas últimas 2 horas'],
      ['pouco', 'Anunciou pouco', 'de 0 a 3 anúncios recentes'],
      ['valor', 'Value parecido com o seu', MEUV ? mil(fx.de) + ' a ' + mil(fx.ate) + ' · o seu é ' + mil(MEUV) : 'não achei o seu value'],
      ['hold', 'Fora do hold', 'pegou a cópia há 3 dias ou mais']
    ];
  }

  function telaFiltros() {
    var it = itemDe(S.item);
    var h = '<div class="sp-top"><button type="button" class="sp-volta" data-sp="sair">' + ICONES.volta + '<span>Spam trade</span></button>' +
      '<button type="button" class="sp-ref" data-sp="atualizar" aria-label="Atualizar">' + ICONES.ref + '</button></div>' +
      '<div class="sp-it">' + imagem(S.item, 'sp-img') + '<div style="flex:1;min-width:0"><div class="sp-gx" style="font-size:22px">' + esc(it.nome) + '</div>' +
      '<div class="sp-k" style="margin-top:4px">Value ' + (it.value ? num(it.value) : 'sem value') + ' · RAP ' + num(it.rap) + '</div></div></div>';
    if (S.erro) {
      return h + '<p class="sp-msg">Não consegui ler os donos: ' + esc(S.erro) + '</p><button type="button" class="sp-btn" data-sp="atualizar">Tentar de novo</button>';
    }
    h += '<div class="sp-sec"><b>Quem entra na fila</b></div><div class="sp-pc sp-flt">';
    faixaFiltros().forEach(function (f) {
      h += '<div><div><div class="sp-v">' + esc(f[1]) + '</div><div class="sp-k" style="margin-top:2px">' + esc(f[2]) + '</div></div>' +
        '<button type="button" class="sp-sw' + (F[f[0]] ? ' on' : '') + '" data-sp="sw" data-k="' + f[0] + '" aria-pressed="' + (F[f[0]] ? 'true' : 'false') + '" aria-label="' + esc(f[1]) + '"><span></span></button></div>';
    });
    h += '</div>';
    var total = S.donos.length;
    var pass = S.fila.length;
    h += '<div class="sp-pc sp-cnt"><div><div class="sp-k">donos Premium do item</div><div class="sp-gx">' + (S.donosOk ? num(total) : '…') + '</div></div>' + ICONES.ir +
      '<div style="text-align:right"><div class="sp-k">passam nos filtros</div><div class="sp-gx"><span class="mk">' + num(pass) + '</span></div></div></div>';
    var status = '';
    if (S.carregando) status = 'Lendo os donos do item…';
    else if (S.buscando) status = 'Conferindo os donos (online e value)… ' + S.rodada + ' de até 30 conferências';
    else if (limiteBateu()) status = 'Limite de conferências por agora (' + TETO + ' por item). Volte mais tarde.';
    else if (S.erroInfo) status = 'Parou: ' + S.erroInfo;
    else if (S.donosOk && !pass) status = 'Ninguém passou. Desligue um filtro.';
    else if (S.donosOk && !faltando().length) status = 'Todos os donos foram conferidos.';
    else if (S.donosOk) status = pass >= 10 ? 'Já tem donos de sobra; o resto é conferido conforme a fila anda.' : 'Pausa na conferência; o resto é conferido conforme a fila anda.';
    var jr = jaReceberam();
    if (status) h += '<p class="sp-msg">' + esc(status) + '</p>';
    if (jr) h += '<p class="sp-msg">' + jr + (jr === 1 ? ' dono já recebeu' : ' donos já receberam') + ' trade sua nos últimos ' + (PS.dias || 4) + ' dias e saem da fila.</p>';
    if (S.erroInfo && !S.buscando) h += '<button type="button" class="sp-btn esc" data-sp="mais">Tentar de novo</button>';
    h += '<button type="button" class="sp-btn" data-sp="comecar"' + (pass ? '' : ' disabled') + '>Começar a fila</button>';
    return h;
  }

  function progresso(feitos) {
    var n = Math.max(S.fila.length, 1), h = '<div class="sp-prog">';
    for (var k = 0; k < n; k++) h += '<span class="' + (k < feitos ? 'f' : (k === feitos ? 'a' : '')) + '"></span>';
    return h + '</div>';
  }
  function topoFila() {
    return '<div class="sp-top"><button type="button" class="sp-volta" data-sp="sair">' + ICONES.volta + '<span>' + esc(itemDe(S.item).nome) + '</span></button>' +
      '<span class="sp-n">' + Math.min(S.pos + 1, Math.max(S.fila.length, 1)) + ' <i>de ' + S.fila.length + (S.buscando || faltando().length ? '+' : '') + '</i></span></div>';
  }
  function fotoDono(u, cls) {
    return AV[u] ? '<img class="' + cls + '" src="' + esc(AV[u]) + '" alt="Skin de ' + esc(dono(u).n) + '">' : '<span class="' + cls + '" aria-hidden="true"></span>';
  }

  function telaSemDono() {
    var h = '<div class="sp-top"><button type="button" class="sp-volta" data-sp="sair">' + ICONES.volta + '<span>' + esc(itemDe(S.item).nome) + '</span></button></div>';
    if (S.erroInfo) return h + '<p class="sp-msg">Parou: ' + esc(S.erroInfo) + '</p><button type="button" class="sp-btn" data-sp="mais">Tentar de novo</button>';
    if (S.buscando) return h + '<p class="sp-msg cen">Procurando mais donos que passam nos filtros…</p>';
    if (limiteBateu() && faltando().length) return h + '<div class="sp-pc"><div class="sp-gx" style="font-size:22px">Limite de conferências por agora</div><p class="sp-msg" style="padding:8px 0 0">Já foram ' + TETO + ' conferências neste item. Tente de novo mais tarde (ou feche e abra o app).</p></div><button type="button" class="sp-btn" data-sp="sair">Voltar aos alvos</button>';
    if (faltando().length) return h + '<div class="sp-pc"><div class="sp-gx" style="font-size:22px">Fila acabou</div><p class="sp-msg" style="padding:8px 0 0">Ainda há donos sem conferir. Buscar mais gasta conferências (restam ' + Math.max(0, TETO - (USADOS[S.item] || 0)) + ' neste item).</p></div><button type="button" class="sp-btn" data-sp="mais">Buscar mais donos</button>';
    return h + '<div class="sp-pc"><div class="sp-gx" style="font-size:22px">Fila terminada</div><p class="sp-msg" style="padding:8px 0 0">Passou por todos os donos que passam nos filtros. Volte mais tarde para ver quem entrou ou ficou online.</p></div>' +
      '<button type="button" class="sp-btn" data-sp="sair">Voltar aos alvos</button>';
  }

  function telaDono() {
    var u = S.fila[S.pos];
    if (!u) return telaSemDono();
    var d = dono(u), i = INFO[u] || {};
    var dias = d.b ? Math.floor((Date.now() - d.b) / DIA) : null;
    var h = topoFila() + progresso(S.pos);
    h += '<div class="sp-pc sp-dono"><div class="sp-l">' + fotoDono(u, 'sp-skin') + '<div class="sp-cx">' +
      '<div class="sp-gx sp-u">' + esc(d.n || u) + '</div>' +
      '<div class="sp-k" style="margin-top:6px">' + esc(quando(i.l)) + '</div>' +
      '<div class="sp-k" style="margin-top:18px">Value total</div>' +
      '<div class="sp-gx" style="margin-top:3px"><span class="mk" style="font-size:30px">' + num(i.v) + '</span></div>' +
      '<div style="font-size:13px;margin-top:6px;color:var(--sub)">o seu: ' + num(MEUV) + '</div>' +
      '<div class="sp-k" style="margin-top:14px">RAP total</div><div class="sp-gx" style="font-size:19px;margin-top:3px">' + num(i.r) + '</div>' +
      '</div></div><div class="sp-tres">' +
      '<div><div class="sp-k">Anúncios</div><b>' + (S.an[u] || 0) + '</b></div>' +
      '<div><div class="sp-k">Pegou há</div><b>' + (dias == null ? '—' : dias + (dias === 1 ? ' dia' : ' dias')) + '</b></div>' +
      '<div><div class="sp-k">Serial</div><b>' + (d.s ? '#' + d.s : '—') + '</b></div></div></div>';
    h += '<div class="sp-botoes"><button type="button" class="sp-btn esc" data-sp="pular">Pular</button><button type="button" class="sp-btn" data-sp="abrir">Abrir trade</button></div>' +
      '<p class="sp-msg cen">Pular tira da fila de hoje</p>';
    return h;
  }

  function telaDepois() {
    var u = S.depois;
    var d = dono(u), i = INFO[u] || {};
    var h = topoFila() + progresso(S.pos + 1);
    h += '<div class="sp-pc sp-peq" style="opacity:.55">' + fotoDono(u, 'sp-skin') + '<div style="flex:1;min-width:0"><div class="sp-gx" style="font-size:22px">' + esc(d.n || u) + '</div>' +
      '<div class="sp-k" style="margin-top:6px">Value ' + num(i.v) + ' · RAP ' + num(i.r) + '</div></div></div>';
    h += '<div class="sp-pc sp-feito">' + ICONES.certo + '<div><b>Mandei agora.</b> Fica marcado por ' + (PS.dias || 4) + ' dias e não volta para a fila.</div></div>';
    var prox = [S.fila[S.pos + 1], S.fila[S.pos + 2]].filter(function (x) { return !!x; });
    if (prox.length) {
      h += '<div class="sp-sec"><b>A seguir</b></div>';
      prox.forEach(function (p) {
        var dp = dono(p), ip = INFO[p] || {};
        h += '<div class="sp-pc sp-prox"><span class="sp-av">' + (AV[p] ? '<img src="' + esc(AV[p]) + '" alt="">' : '') + '</span><div style="flex:1;min-width:0"><div class="sp-v">' + esc(dp.n || p) + '</div><div class="sp-k">' + esc(quando(ip.l)) + '</div></div><b>' + num(ip.v) + '</b></div>';
      });
    } else if (S.buscando) {
      h += '<p class="sp-msg">Procurando mais donos para a seguir…</p>';
    }
    h += '<div class="sp-botoes"><button type="button" class="sp-btn esc" data-sp="desfazer">Desfazer</button><button type="button" class="sp-btn" data-sp="proximo">Próximo</button></div>';
    return h;
  }

  function desenhar() {
    try {
      if (S.tela === 1) { if (!document.getElementById('sp-q')) telaBusca(); else listaBusca(); return; }
      var h = S.tela === 2 ? telaFiltros() : (S.tela === 3 ? telaDono() : telaDepois());
      raiz.innerHTML = h;
    } catch (e) {
      raiz.innerHTML = '<p class="sp-msg">Erro ao desenhar a tela: ' + esc(e && e.message || e) + '</p><button type="button" class="sp-btn" data-sp="sair">Voltar</button>';
    }
  }

  // ---------- Ações ----------
  function vistosLista() { return Object.keys(S.vistos); }
  function salvarFila() {
    var v = vistosLista();
    FILAS[S.item] = { em: Date.now(), vistos: v, total: S.fila.length };
    pedir('fila', 'i=' + S.item + '&n=' + S.fila.length + '&v=' + v.slice(-300).join(','));
  }
  function irParaFila() {
    S.tela = 3;
    desenhar();
    pedirAvatares();
    window.scrollTo(0, 0);
    buscarMais();
  }
  function avancar() {
    var u = S.fila[S.pos];
    if (u) S.vistos[u] = 1;
    S.pos++;
    salvarFila();
    if (S.fila.length - S.pos < 4 && !S.buscando && faltando().length) { S.rodada = 0; S.erroInfo = null; }
    S.tela = 3;
    desenhar();
    pedirAvatares();
    buscarMais();
    if (!S.fila[S.pos] && !S.buscando && !faltando().length) {
      delete FILAS[S.item];
      pedir('fila', 'i=' + S.item + '&fim=1');
    }
    window.scrollTo(0, 0);
  }
  function abrirTrade() {
    var u = S.fila[S.pos];
    if (!u) return;
    var chave = 'spam|' + u + '|' + S.item;
    ENV[u + '|' + S.item] = Date.now();
    S.depois = u;
    S.tela = 4;
    desenhar();
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'abrirtrade?u=' + encodeURIComponent(u) + '&k=' + encodeURIComponent(chave) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    pedirAvatares();
    window.scrollTo(0, 0);
  }
  function desfazer() {
    var u = S.depois;
    if (!u) return;
    delete ENV[u + '|' + S.item];
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'desmarcartrade?k=' + encodeURIComponent('spam|' + u + '|' + S.item) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    S.tela = 3;
    desenhar();
  }
  function sair() {
    var termo = S.termo;
    S.sessao++;
    var s = S.sessao;
    S = novoEstado();
    S.sessao = s;
    S.termo = termo;
    telaBusca();
    window.scrollTo(0, 0);
  }
  function alternar(k) {
    F[k] = !F[k];
    pedir('filtros', 'f=' + [F.on, F.pouco, F.valor, F.hold].map(function (x) { return x ? '1' : '0'; }).join(''));
    S.erroInfo = null;
    S.rodada = 0;
    atualizarFila(true);
    desenhar();
    buscarMais();
  }

  raiz.addEventListener('click', function (ev) {
    var el = ev.target;
    while (el && el !== raiz && !(el.getAttribute && el.getAttribute('data-sp'))) el = el.parentNode;
    if (!el || el === raiz) return;
    var a = el.getAttribute('data-sp');
    var id = el.getAttribute('data-id');
    if (a === 'alvo') abrirItem(id, false);
    else if (a === 'continuar') abrirItem(id, true);
    else if (a === 'sair') sair();
    else if (a === 'sw') alternar(el.getAttribute('data-k'));
    else if (a === 'comecar') { if (S.fila.length) { S.vistos = {}; S.pos = 0; irParaFila(); salvarFila(); } }
    else if (a === 'pular') { if (S.tela === 3) avancar(); }
    else if (a === 'abrir') { if (S.tela === 3) abrirTrade(); }
    else if (a === 'proximo') { if (S.tela === 4) avancar(); }
    else if (a === 'desfazer') { if (S.tela === 4) desfazer(); }
    else if (a === 'mais') { S.erroInfo = null; S.rodada = 0; buscarMais(); }
    else if (a === 'atualizar') {
      var item = S.item, vistos = S.vistos;
      INFO = {};
      abrirItem(item, false);
      S.vistos = vistos;
      S.sessao++;
      pedir('pagina', 'i=' + S.item + '&forcar=1');
    }
  });
  raiz.addEventListener('input', function (ev) {
    if (ev.target && ev.target.id === 'sp-q') { S.termo = ev.target.value; listaBusca(); }
  });

  var antes = window.thAoReceberMiniaturas;
  window.thAoReceberMiniaturas = function () {
    if (antes) { try { antes(); } catch (e) {} }
    if (S.tela === 1) listaBusca();
  };
  window.thAbrirSpam = function () {
    if (S.tela === 1) { telaBusca(); }
    else desenhar();
  };
  telaBusca();
}

// <script> da aba (depois do script do avaliador).
// estado = paraPagina(); alvos = [assetIds]; meuValue = value total do Perfil.
function script(cfg, meuId, meuValue, estado, alvos) {
  const PS = Object.assign({}, estado || { enviados: {}, filas: {}, contagens: {}, filtros: filtrosPadrao(null), dias: 4 });
  PS.meuId = meuId == null ? '' : String(meuId);
  PS.meuValue = Number(meuValue) || 0;
  PS.alvos = Array.isArray(alvos) ? alvos.map(String) : [];
  return (
    '<script>\n' +
    'if (typeof TH_D !== "undefined") { try { (' + paginaSpam.toString() + ')(TH_D, TH_P, ' + avaliador.serializar(PS) + '); } catch (e) {} }\n' +
    '</script>'
  );
}

module.exports = {
  secao, css, script, paraPagina, responder, lerQuery,
  marcarEnviado, desmarcarEnviado, ehChaveSpam,
};
