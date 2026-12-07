// v8.3.0: aba "Sniper" (era o Spam trade da v8.1). Duas abas: "Caçando" (os alvos do
// Rafael, que moram aqui agora) e "Muito bons pra você" (trades prontas que fecham
// com os itens dele). Em cada uma, "Caçar" percorre os donos Premium do item (lista
// da página do item no Rolimon's), leigos primeiro, com a trade sugerida no topo.
// Só leitura: o app nunca manda a trade; o botão abre o Roblox e ele manda na mão.
//
// Dois lados neste arquivo:
//  - Scriptable (responder, paraPagina...): busca a página do item, o playerinfo de
//    cada dono e as skins, e guarda tudo em dados/spam.json (o localStorage do
//    WebView não persiste). O saldo de Robux fica em dados/robux.json.
//  - Página (paginaSpam): o motor "Muito bons" (0 pedidos, só catálogo + inventário),
//    as telas do protótipo N2 e o cartão "Robux para trade" do Perfil.
//
// Pedidos de uma caça: 1 página do item (~850 KB, guardada por 6 h) + no máximo
// 30 playerinfo por rodada (pausa de 700 ms; teto de 150 por item por abertura;
// guardados por 30 min) + 1 pedido de skins por vez (até 5 donos). Os filtros
// grátis ("já mandei", hold de 3 dias) cortam antes de gastar pedido.
const avaliador = require('avaliador');
const api = require('api');
const cartao = require('cartao');

const ARQ = 'spam';
const PAGINA_HORAS = 6;
const INFO_MIN = 30;
const FILA_DIAS = 3;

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
    paginas: objeto(d.paginas),
    info: objeto(d.info),
    invs: objeto(d.invs),
    diag: objeto(d.diag),
  };
  fn(n);
  store.gravar(ARQ, n);
}

// ---------- "já mandei" e fila parada (dados/spam.json) ----------
// enviados: { 'userId|assetId': ms }   (saem depois de ANUNCIO_JA_ABRI_DIAS dias)
// filas: { assetId: { em, vistos: [userId], total } }   (a fila parada de cada alvo)
// paginas: { assetId: { em, donos } }   (donos Premium, guardados por 6 h)
// info: { userId: { em, p, v, r, l, x, m, a, ve } }   (playerinfo, guardado por 30 min)
// invs: { userId: { em, a: { assetId: cópias fora do hold } } }   (playerassets, 30 min)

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
  return { enviados, filas, contagens, dias, robux: lerRobux(store) };
}

// Saldo de Robux para trade (dados/robux.json). 0 = sem saldo.
function lerRobux(store) {
  try {
    const n = Math.floor(Number(objeto(store.ler('robux')).saldo));
    return n > 0 && n < 1e9 ? n : 0;
  } catch (e) {
    return 0;
  }
}

function gravarRobux(store, v) {
  const n = Math.floor(Number(v));
  store.gravar('robux', { v: 1, saldo: n > 0 && n < 1e9 ? n : 0 });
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

// rolibadges pode vir como lista (de nomes ou de objetos) ou como objeto; procura "trade_ad".
function medalhaAnuncios(j) {
  const rb = j && j.rolibadges;
  if (rb == null) return -1;
  const quer = /trade_?ads?/i;
  if (Array.isArray(rb)) return rb.some((x) => quer.test(String(x && typeof x === 'object' ? x.name || x.id || JSON.stringify(x) : x))) ? 1 : 0;
  if (typeof rb === 'object') return Object.keys(rb).some((k) => quer.test(k)) ? 1 : 0;
  return -1;
}

function resumo(v) {
  try {
    return JSON.stringify(v === undefined ? null : v).slice(0, 200);
  } catch (e) {
    return '?';
  }
}

// playerinfo de cada dono: pausa de 700 ms entre pedidos de verdade; o que está
// guardado (30 min) não gasta pedido. Para no primeiro "muitos pedidos" (429).
async function buscarInfo(store, ids) {
  const mapa = {};
  const falhou = [];
  const novos = {};
  let pedidos = 0;
  let erro = null;
  let diag = null;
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
    await api.pausarRede();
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
        // v8.3 ("leigo primeiro"): a: 1 tem a medalha de anúncios (create_10_trade_ads),
        // 0 não tem, -1 o Rolimon's não mandou o campo. ve: selo verificado (mesma ideia).
        a: medalhaAnuncios(j),
        ve: j.verified === true || j.verified === 1 ? 1 : j.verified === false || j.verified === 0 ? 0 : -1,
      };
      if (!diag) diag = { em: Date.now(), chaves: Object.keys(j).slice(0, 40), rolibadges: resumo(j.rolibadges), verified: resumo(j.verified) };
      mapa[u] = i;
      novos[u] = i;
    } catch (e) {
      falhou.push(u);
      erro = { msg: e.message || String(e), parar: e.status === 429 };
    }
  }
  if (Object.keys(novos).length) {
    mudar(store, (n) => {
      // Lista de campos do playerinfo (para conferir depois se rolibadges/verified existem).
      if (diag) n.diag = diag;
      for (const u of Object.keys(novos)) n.info[u] = novos[u];
      const ks = Object.keys(n.info).sort((a, b) => n.info[b].em - n.info[a].em);
      for (const k of ks.slice(400)) delete n.info[k];
    });
  }
  return { mapa, falhou, pedidos, erro: erro ? erro.msg : null, parou: !!(erro && erro.parar) };
}

// v8.3.1: inventário de cada dono (players/v1/playerassets/{id}): { assetId: cópias
// fora do hold dele }. 30 min guardado; pausa compartilhada; para no 429.
// Formato: { success, playerAssets: { assetId: [uaid...] }, holds: [uaid...] }.
async function buscarInventarios(store, ids) {
  const mapa = {};
  const falhou = [];
  const novos = {};
  let pedidos = 0;
  let erro = null;
  const cache = objeto(lerArq(store).invs);
  for (const u of ids) {
    if (!/^\d+$/.test(u)) continue;
    const c = objeto(cache[u]);
    if (c.a && Date.now() - Number(c.em) < INFO_MIN * 60000) {
      mapa[u] = c.a;
      continue;
    }
    if (erro && erro.parar) continue;
    await api.pausarRede();
    pedidos++;
    try {
      const j = await pegarJSON('https://api.rolimons.com/players/v1/playerassets/' + u, 20);
      if (!j || !j.success || !j.playerAssets || typeof j.playerAssets !== 'object') throw new Error('inventário indisponível');
      const holds = {};
      for (const h of Array.isArray(j.holds) ? j.holds : []) holds[String(h)] = 1;
      const inv = {};
      for (const id of Object.keys(j.playerAssets)) {
        const l = Array.isArray(j.playerAssets[id]) ? j.playerAssets[id] : [j.playerAssets[id]];
        const n = l.filter((x) => !holds[String(x)]).length;
        if (n > 0) inv[id] = n;
      }
      mapa[u] = inv;
      novos[u] = { em: Date.now(), a: inv };
    } catch (e) {
      falhou.push(u);
      erro = { msg: e.message || String(e), parar: e.status === 429 };
    }
  }
  if (Object.keys(novos).length) {
    mudar(store, (n) => {
      for (const u of Object.keys(novos)) n.invs[u] = novos[u];
      const ks = Object.keys(n.invs).sort((x, y) => n.invs[y].em - n.invs[x].em);
      for (const k of ks.slice(150)) delete n.invs[k];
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
  if (a === 'robux') {
    gravarRobux(store, q.v);
    return null;
  }
  if (a === 'inv') {
    const ids = lista(q.ids).slice(0, 3);
    const r = await buscarInventarios(store, ids);
    return { a, q: q.q, ids, mapa: r.mapa, falhou: r.falhou, pedidos: r.pedidos, erro: r.erro, parou: r.parou };
  }
  return null;
}

// ---------- Página (WebView) ----------
function secao(cfg, erro) {
  const dentro = erro
    ? '<p class="aviso">A aba Sniper precisa dos dados do avaliador (' + String(erro).replace(/[<>&]/g, '') + ').</p>'
    : '<div id="sp-raiz"></div>';
  return '<div id="aba-spam" class="aba oculto">' + dentro + '</div>';
}

function css() {
  return `
/* ===== Sniper (v8.3.0, G1; era Spam trade) ===== */
#aba-spam{gap:12px}
#sp-raiz{display:flex;flex-direction:column;gap:12px}
.sp-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 4px}
.sp-volta{display:flex;align-items:center;gap:6px;border:0;background:none;color:var(--sub);font-weight:600;font-size:15px;padding:6px 0;min-width:0}
.sp-volta svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.sp-volta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sp-n{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:20px;white-space:nowrap}
.sp-n i{font-style:normal;color:var(--sub)}
.sp-seg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.sp-seg button{height:46px;border-radius:8px;border:1px solid var(--borda);background:var(--card);color:var(--sub);font-weight:700;font-size:15px}
.sp-seg button.on{background:var(--fg);color:var(--bg);border-color:var(--fg)}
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
.sp-btn{height:56px;border:0;border-radius:4px;background:var(--fg);color:var(--bg);font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:17px}
.sp-btn.esc{background:var(--card2);color:var(--fg)}
.sp-btn.peq{height:46px;font-size:15px;width:100%;margin-top:12px}
.sp-btn:disabled{opacity:.45}
.sp-botoes{display:grid;grid-template-columns:1fr 2fr;gap:10px;margin-top:6px}
.sp-prog{display:flex;gap:4px}
.sp-prog span{flex:1;min-width:2px;height:5px;border-radius:2px;background:var(--card2)}
.sp-prog span.f{background:var(--sub)}
.sp-prog span.a{background:var(--fg)}
.sp-skin{display:block;flex:none;width:70px;height:110px;border-radius:8px;background:var(--card2);object-fit:cover;object-position:50% 12%}
.sp-dono{display:flex;gap:12px;align-items:center}
.sp-dono .sp-cx{flex:1;min-width:0}
.sp-dono .sp-u{font-size:20px;overflow:hidden;text-overflow:ellipsis}
.sp-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
.sp-tag{font-size:12px;font-weight:600;color:var(--fg);border:1px solid var(--borda);border-radius:4px;padding:1px 6px}
.sp-trd-h{display:flex;align-items:flex-start;gap:10px}
.sp-trd-h>div{flex:1;min-width:0}
.sp-trd-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:10px;padding-top:10px;border-top:1px solid var(--borda)}
.sp-trd-g>div+div{border-left:1px solid var(--borda);padding-left:12px}
.sp-trd-g b{color:var(--fg)}
.sp-li{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;margin-top:6px}
.sp-li .sp-im{flex:none;width:32px;height:32px;border-radius:6px;background:var(--card2);object-fit:cover;display:grid;place-items:center;font-size:12px;color:var(--sub)}
.sp-big .sp-li .sp-im{width:40px;height:40px}
.sp-rbx{display:inline-flex;align-items:center;gap:4px;margin-top:8px;font-size:12.5px;font-weight:700;border:1.5px solid var(--sub);border-radius:4px;padding:1px 6px;color:var(--fg)}
.sp-nota{margin-top:10px;padding-top:8px;border-top:1px solid var(--borda);font-size:13px;color:var(--sub)}
.sp-nota b{color:var(--fg)}
.sp-feito{display:flex;align-items:center;gap:12px;background:var(--fg);color:var(--bg);border-color:var(--fg)}
.sp-feito svg{flex:none;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.sp-feito div{flex:1;font-size:15px;line-height:1.35}
.sp-prox{display:flex;align-items:center;gap:12px;padding:10px 14px}
.sp-av{flex:none;width:40px;height:40px;border-radius:50%;overflow:hidden;background:var(--card2)}
.sp-av img{display:block;width:92px;height:92px;max-width:none;margin:-4px 0 0 -26px}
.sp-msg{margin:0;padding:0 8px;color:var(--sub);font-size:13.5px;line-height:1.4}
.sp-msg.cen{text-align:center}
.sp-x{flex:none;border:0;background:var(--card2);color:var(--sub);border-radius:6px;font-size:12.5px;font-weight:700;padding:6px 10px}
.sp-hold{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--borda);font-size:14px}
.sp-hold:first-of-type{border-top:0}
.sp-hold span{color:var(--rap);font-weight:700;font-size:13px;white-space:nowrap}
/* Perfil: Robux para trade (v8.3.0) */
.rb-card{display:flex;align-items:center;gap:12px;margin:10px 0}
.rb-card .rb-t{flex:1;min-width:0}
.rb-card .rb-n{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:22px;margin-top:3px}
.rb-card input{width:100%;box-sizing:border-box;height:44px;border-radius:8px;border:1px solid var(--borda);background:var(--bg);color:var(--fg);font:600 17px/1.2 var(--f-ui);padding:0 12px}
.rb-card button{flex:none;border:0;border-radius:6px;background:var(--card2);color:var(--fg);font-weight:700;font-size:14px;padding:10px 14px}
.rb-card button.pri{background:var(--fg);color:var(--bg)}
`;
}

// Roda no WebView (vem depois do script do avaliador: usa TH_D e TH_P).
// D = dados do avaliador; P = parâmetros dele (P.ponte); PS = parâmetros da aba.
function paginaSpam(D, P, PS) {
  var C = D.catalogo || {};
  var THUMBS = D.miniaturas || {};
  var raiz = document.getElementById('sp-raiz');
  var MEU = String(PS.meuId || '');
  var MEUV = Number(PS.meuValue) || 0;
  var DIA = 86400000;
  var ENV = {};
  var FILAS = PS.filas || {};
  var CONT = PS.contagens || {};
  var ROBUX = Number(PS.robux) || 0;
  var CHEG = PS.chegadas || {};
  var ALV = (PS.alvos || []).map(String);
  var MAXI = Math.min(4, Number(P.maxItens) || 4);
  var INFO = {};
  // Teto de playerinfo por item, por abertura do app (conta só pedidos de rede).
  var TETO = 150;
  var USADOS = {};
  var AV = {};
  var AVPED = {};
  var ABA = 'bons';
  var BONS = null;
  var BUSCA = { aberta: false, termo: '' };
  var RB_EDITA = false;
  var S = null;
  (function () {
    var lim = Date.now() - (PS.dias || 4) * DIA;
    for (var k in PS.enviados || {}) if (Number(PS.enviados[k]) >= lim) ENV[k] = Number(PS.enviados[k]);
  })();
  var ICONES = {
    volta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    seta: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    certo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    mira: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>'
  };

  function novoEstado() {
    return {
      tela: 1, sessao: 0, item: null, trade: null, donos: [], an: {}, vistos: {}, fila: [], pos: 0,
      aprov: [], inv: {}, real: {}, falhouInv: {},
      carregando: false, donosOk: false, erro: null, buscando: false, rodada: 0,
      erroInfo: null, falhou: {}, continuar: false, depois: null, stamp: 0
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
  function dec1(n) { return (Math.round(Math.abs(n) * 10) / 10).toFixed(1).replace('.', ','); }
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
  // v8.3: contagem regressiva do hold ("libera em 1d 4h", "libera em 40min").
  function liberaTxt(t) {
    var min = Math.max(1, Math.ceil((t - Date.now()) / 60000));
    var dd = Math.floor(min / 1440), hh = Math.floor((min % 1440) / 60), mm = min % 60;
    if (dd >= 1) return 'libera em ' + dd + 'd' + (hh ? ' ' + hh + 'h' : '');
    if (hh >= 1) return 'libera em ' + hh + 'h' + (mm ? ' ' + mm + 'min' : '');
    return 'libera em ' + mm + 'min';
  }
  function vv(c) { return c[3] > 0 ? c[3] : (c[2] > 0 ? c[2] : 0); }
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

  // ---------- Alvos (moram aqui desde a v8.3; a lista é a mesma dos Anúncios) ----------
  function alvos() {
    var l;
    try { l = window.thAlvos && window.thAlvos.lista ? window.thAlvos.lista() : ALV; } catch (e) { l = ALV; }
    ALV = (l || []).map(String);
    return ALV.filter(function (id) { return !!C[id]; });
  }
  function ehAlvo(id) {
    try { if (window.thAlvos && window.thAlvos.tem) return !!window.thAlvos.tem(id); } catch (e) {}
    return ALV.indexOf(String(id)) >= 0;
  }
  function trocarAlvo(id, quer) {
    try {
      if (window.thAlvos && window.thAlvos.alternar && ehAlvo(id) !== quer) window.thAlvos.alternar(id);
    } catch (e) {}
  }

  // ---------- Motor "Muito bons pra você" (0 pedidos: catálogo + inventário) ----------
  // Item seguro para RECEBER: as mesmas regras dos Anúncios (projected, demanda
  // terrível, RAP subindo demais em 24h) + giro vermelho (vendas/dia; sem vendas,
  // demanda baixa já conta como vermelho).
  function giroNeg(id, c) {
    var ln = D.linhas ? D.linhas[id] : null;
    if (ln && ln.v != null && typeof giroCor === 'function') {
      try { return giroCor(ln.v, vv(c), P.giro) === 'neg'; } catch (e) {}
    }
    var lim = P.giro && P.giro.demVermelha != null ? P.giro.demVermelha : 1;
    return c[4] >= 0 && c[4] <= lim;
  }
  function seguroRec(id) {
    var c = C[id];
    if (!c) return false;
    if ((c[6] & 1) || c[4] === 0) return false;
    if (c[7] != null && c[7] >= P.alertaRap24) return false;
    if (vv(c) <= 0) return false;
    return !giroNeg(id, c);
  }
  function meusLivres() {
    var inv = D.inventario || [], r = [];
    for (var k = 0; k < inv.length; k++) {
      var x = inv[k];
      if (x[3]) continue; // em hold
      var c = C[String(x[1])];
      if (!c) continue;
      var v = vv(c);
      if (v <= 0) continue;
      r.push({ id: String(x[1]), uaid: String(x[0]), v: v });
    }
    return r;
  }
  function pctDe(td, tr) { return td > 0 ? ((tr - td) / td) * 100 : 0; }

  // Robux sugerido: sai do saldo, o dono fica com 70%, no máximo 50% do valor que
  // eu dou, e a trade já fecha sem ele. Aproxima a vantagem do meio entre a atual
  // e o mínimo (+9,5% no downgrade, -5% no upgrade).
  // v8.3.1: no upgrade, "paga" é sempre sobre a base do que ELE dá (tr), então 1% nunca vira 0,99%.
  function pagaDe(td, tr) { return tr > 0 ? ((td - tr) / tr) * 100 : 0; }
  function sugerirRobux(tipo, td, tr, pct) {
    if (ROBUX < 50) return null;
    var r;
    if (tipo === 'down') r = (tr / (1 + ((pct + 9.5) / 2) / 100) - td) / 0.7;
    else r = (tr * (1 + ((pagaDe(td, tr) + 5) / 2) / 100) - td) / 0.7;
    r = Math.min(r, ROBUX, td * 0.5);
    r = Math.floor(r / 50) * 50;
    while (r >= 50) {
      if (tipo === 'down') {
        var com = pctDe(td + 0.7 * r, tr);
        if (com >= 9.5) return { r: r, ele: Math.floor(0.7 * r), com: com };
      } else {
        var pg = pagaDe(td + 0.7 * r, tr);
        if (pg <= 5) return { r: r, ele: Math.floor(0.7 * r), com: pg };
      }
      r -= 50;
    }
    return null;
  }

  function achaDown(m, seguros) {
    var pool = seguros.filter(function (s) { return s.id !== m.id && s.v >= 0.15 * m.v && s.v <= 0.9 * m.v; });
    pool.sort(function (a, b) { return (b.dem - a.dem) || (b.v - a.v); });
    pool = pool.slice(0, 110);
    pool.sort(function (a, b) { return a.v - b.v; });
    var lo = 1.095 * m.v, hi = 1.12 * m.v, n = pool.length;
    var melhor = null, melhorSc = -1e9;
    function considera(set) {
      var soma = 0, dm = 0, mn = 9;
      for (var q = 0; q < set.length; q++) { soma += set[q].v; dm += set[q].dem; if (set[q].dem < mn) mn = set[q].dem; }
      dm = dm / set.length;
      var sc = 10 * dm + 5 * mn - 4 * (set.length - 1) - Math.abs(pctDe(m.v, soma) - 10.5) * 0.5 - (mn < 2 ? 15 : 0);
      if (sc > melhorSc) { melhorSc = sc; melhor = set.slice(); }
    }
    for (var a = 0; a < n; a++) {
      for (var b = a + 1; b < n; b++) {
        var s2 = pool[a].v + pool[b].v;
        if (s2 > hi) break;
        if (s2 >= lo) considera([pool[a], pool[b]]);
        if (MAXI >= 3) {
          for (var c3 = b + 1; c3 < n; c3++) {
            var s3 = s2 + pool[c3].v;
            if (s3 > hi) break;
            if (s3 >= lo) considera([pool[a], pool[b], pool[c3]]);
          }
        }
      }
    }
    if (!melhor) return null;
    var tr = 0, i;
    for (i = 0; i < melhor.length; i++) tr += melhor[i].v;
    var lead = melhor.slice().sort(function (x, y) { return y.v - x.v; })[0].id;
    return {
      tipo: 'down', sc: melhorSc, td: m.v, tr: tr, pct: pctDe(m.v, tr), lead: lead,
      dou: [{ id: m.id, v: m.v }], rec: melhor.map(function (s) { return { id: s.id, v: s.v }; })
    };
  }

  // v8.3.1: a trade REAL de um downgrade para um dono: 2 ou 3 peças que ELE tem (fora
  // do hold dele), seguras, o item caçado entre elas, somando +9,5% a +12% do que eu dou.
  function montarReal(u) {
    var t = S.trade, inv = S.inv[u];
    if (!t || t.tipo !== 'down' || !inv || !C[t.lead] || !inv[t.lead] || !seguroRec(t.lead)) return null;
    var td = t.td, lo = 1.095 * td, hi = 1.12 * td, meuId = t.dou[0].id;
    var lead = { id: t.lead, v: vv(C[t.lead]), dem: C[t.lead][4] };
    var pool = [];
    for (var id in inv) {
      if (id === lead.id || id === meuId || !seguroRec(id)) continue;
      var v = vv(C[id]);
      if (lead.v + v > hi) continue;
      pool.push({ id: id, v: v, dem: C[id][4] });
    }
    var melhor = null, melhorSc = -1e9;
    function considera(set) {
      var soma = 0, dm = 0, mn = 9;
      for (var q = 0; q < set.length; q++) { soma += set[q].v; dm += set[q].dem; if (set[q].dem < mn) mn = set[q].dem; }
      dm = dm / set.length;
      var sc = 10 * dm + 5 * mn - 4 * (set.length - 1) - Math.abs(pctDe(td, soma) - 10.5) * 0.5 - (mn < 2 ? 15 : 0);
      if (sc > melhorSc) { melhorSc = sc; melhor = set.slice(); }
    }
    for (var a = 0; a < pool.length; a++) {
      var s2 = lead.v + pool[a].v;
      if (s2 >= lo && s2 <= hi) considera([lead, pool[a]]);
      if (MAXI < 3) continue;
      for (var b = a + 1; b < pool.length; b++) {
        var s3 = s2 + pool[b].v;
        if (s3 >= lo && s3 <= hi) considera([lead, pool[a], pool[b]]);
      }
    }
    if (!melhor) return null;
    var tr = 0;
    melhor.forEach(function (s) { tr += s.v; });
    var pct = pctDe(td, tr);
    return {
      tipo: 'down', td: td, tr: tr, pct: pct, lead: t.lead, dou: t.dou,
      rec: melhor.map(function (s) { return { id: s.id, v: s.v }; }), rbx: sugerirRobux('down', td, tr, pct)
    };
  }
  function tradeDe(u) {
    var t = S.trade;
    if (!t) return null;
    return t.tipo === 'down' && S.real[u] ? S.real[u] : t;
  }
  function precisaInv() { return !!(S.trade && S.trade.tipo === 'down'); }
  function semInv() {
    if (!precisaInv()) return [];
    return S.aprov.filter(function (u) { return S.inv[u] === undefined && !S.falhouInv[u]; });
  }
  function pendentes() { return faltando().length + semInv().length; }

  function achaUp(meus, seguros) {
    // Até 40 itens meus, os mais caros primeiro; todas as combinações de 2 a MAXI.
    var base = meus.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 40);
    if (!seguros.length || base.length < 2) return [];
    var maxY = seguros[seguros.length - 1].v;
    var porY = {};
    var visitas = 0;
    function lower(v) {
      var lo = 0, hi = seguros.length;
      while (lo < hi) { var md = (lo + hi) >> 1; if (seguros[md].v < v) lo = md + 1; else hi = md; }
      return lo;
    }
    function testa(set, td) {
      var ids = {};
      for (var q = 0; q < set.length; q++) ids[set[q].id] = 1;
      for (var k = lower(td / 1.05); k < seguros.length && seguros[k].v <= td / 1.01; k++) {
        var y = seguros[k];
        if (ids[y.id] || y.dem < 2) continue;
        var paga = pagaDe(td, y.v);
        if (paga < 1 || paga > 5) continue;
        var sc = 10 * y.dem - 3 * set.length - paga;
        var at = porY[y.id];
        if (!at || sc > at.sc) porY[y.id] = { sc: sc, set: set.slice(), td: td, y: y, paga: paga };
      }
    }
    function rec(ini, set, td) {
      if (visitas > 150000) return;
      if (set.length >= 2) testa(set, td);
      if (set.length >= MAXI) return;
      for (var k = ini; k < base.length; k++) {
        if (td + base[k].v > maxY * 1.05) continue;
        visitas++;
        set.push(base[k]);
        rec(k + 1, set, td + base[k].v);
        set.pop();
      }
    }
    rec(0, [], 0);
    var r = [];
    for (var id in porY) {
      var o = porY[id];
      r.push({
        tipo: 'up', sc: o.sc, td: o.td, tr: o.y.v, pct: pctDe(o.td, o.y.v), paga: o.paga, lead: o.y.id,
        dou: o.set.map(function (s) { return { id: s.id, v: s.v }; }), rec: [{ id: o.y.id, v: o.y.v }]
      });
    }
    return r;
  }

  function calcularBons() {
    var meus = meusLivres();
    var seguros = [];
    for (var id in C) {
      if (seguroRec(id)) seguros.push({ id: id, v: vv(C[id]), dem: C[id][4] });
    }
    seguros.sort(function (a, b) { return a.v - b.v; });
    var downs = [], vistos = {};
    meus.forEach(function (m) {
      if (vistos[m.id]) return;
      vistos[m.id] = 1;
      var r = achaDown(m, seguros);
      if (r) downs.push(r);
    });
    var ups = achaUp(meus, seguros);
    downs.sort(function (a, b) { return b.sc - a.sc; });
    ups.sort(function (a, b) { return b.sc - a.sc; });
    var todos = downs.slice(0, 6).concat(ups.slice(0, 6));
    // Cada dono de item só aparece em uma trade (sem repetir o item que eu receberia).
    var usado = {}, fim = [];
    todos.forEach(function (t) {
      if (usado[t.lead]) return;
      usado[t.lead] = 1;
      t.rbx = sugerirRobux(t.tipo, t.td, t.tr, t.pct);
      fim.push(t);
    });
    // Melhor primeiro: downgrade pela vantagem; upgrade (depois) por quem paga menos.
    fim.sort(function (a, b) { return (b.tipo === 'down' ? b.pct : -b.paga) - (a.tipo === 'down' ? a.pct : -a.paga); });
    return fim;
  }

  function garantirBons() {
    if (BONS) return true;
    try { BONS = calcularBons(); } catch (e) { BONS = []; }
    return true;
  }

  // ---------- Filtros e fila (dono) ----------
  function enviado(u) { return !!ENV[u + '|' + S.item]; }
  // Fora do hold há 3+ dias, sem trade sua nos últimos dias, e não é você.
  function livre(d, agora) {
    if (enviado(d.u) || S.vistos[d.u] || d.u === MEU) return false;
    if (d.b && agora - d.b < 3 * DIA) return false;
    return true;
  }
  function faixa() { return { de: Math.round(MEUV * 0.7), ate: Math.round(MEUV * 1.33) }; }
  // true / false / null (ainda sem o playerinfo). Online recente e value parecido ficam.
  function passa(d) {
    var i = INFO[d.u];
    if (!i) return null;
    if (!i.p || i.m) return false;
    if (!(i.l > 0 && Date.now() - ms(i.l) <= 2 * 3600000)) return false;
    if (MEUV) { var fx = faixa(); if (!(i.v >= fx.de && i.v <= fx.ate)) return false; }
    return true;
  }
  // "Leigo primeiro": sem medalha de anúncios, não verificado, 0 anúncios recentes, value baixo.
  function pontos(u) {
    var i = INFO[u] || {}, p = 0, an = S.an[u] || 0;
    if (i.a === 0) p += 3;
    if (i.ve === 0) p += 2;
    if (an === 0) p += 3; else if (an <= 2) p += 1;
    if (MEUV && i.v && i.v < MEUV) p += 1;
    return p;
  }
  function tagsDe(u) {
    var i = INFO[u] || {}, an = S.an[u] || 0, t = [];
    if (i.a === 0) t.push('sem medalha');
    if (i.ve === 0) t.push('não verificado');
    t.push(an === 0 ? '0 anúncios' : an + (an === 1 ? ' anúncio' : ' anúncios'));
    if (MEUV && i.v && i.v < MEUV) t.push('value baixo');
    return t;
  }
  function candidatos() {
    var agora = Date.now(), r = [];
    for (var k = 0; k < S.donos.length; k++) if (livre(S.donos[k], agora)) r.push(S.donos[k]);
    // Quem anuncia menos é conferido primeiro (grátis: vem dos anúncios guardados).
    r.sort(function (a, b) { return ((S.an[a.u] || 0) - (S.an[b.u] || 0)) || ((b.b || 0) - (a.b || 0)); });
    return r;
  }
  function limiteBateu() { return (USADOS[S.item] || 0) >= TETO; }
  function faltando() {
    return candidatos().filter(function (d) { return !INFO[d.u] && !S.falhou[d.u]; });
  }
  function ordenar(de) {
    var cab = S.fila.slice(0, de);
    var cau = S.fila.slice(de).map(function (u, k) { return { u: u, k: k, p: pontos(u) }; });
    cau.sort(function (a, b) { return (b.p - a.p) || (a.k - b.k); });
    S.fila = cab.concat(cau.map(function (x) { return x.u; }));
  }
  function atualizarFila(refazer) {
    var ordem = [];
    candidatos().forEach(function (d) { if (passa(d) === true) ordem.push(d.u); });
    S.aprov = ordem.slice();
    // v8.3.1: no downgrade só entra na fila quem tem uma trade real montada.
    if (precisaInv()) ordem = ordem.filter(function (u) { return !!S.real[u]; });
    if (refazer) { S.fila = ordem; S.pos = 0; }
    else ordem.forEach(function (u) { if (S.fila.indexOf(u) < 0) S.fila.push(u); });
    ordenar(S.tela === 3 || S.tela === 4 ? S.pos + 1 : S.pos);
  }
  function dono(u) {
    for (var k = 0; k < S.donos.length; k++) if (S.donos[k].u === u) return S.donos[k];
    return { u: u, n: u, s: null, b: 0 };
  }

  // Confere o playerinfo aos poucos: 4 por pedido, no máximo 30 pedidos de rede por
  // rodada; para quando há ~10 aprovados à frente (na fila: a partir da posição).
  function buscarMais() {
    if (S.buscando || !S.donosOk) return;
    var aprovados = S.fila.length - S.pos;
    var falta = faltando();
    var restam = TETO - (USADOS[S.item] || 0);
    var sem = semInv();
    if (aprovados >= 10 || S.rodada >= 30 || restam <= 0 || (!falta.length && !sem.length) || S.erroInfo) { depoisDeBuscar(); return; }
    var lote;
    var acao = 'info';
    if (sem.length) { acao = 'inv'; lote = sem.slice(0, Math.min(3, restam)); }
    else lote = falta.slice(0, Math.min(4, restam)).map(function (d) { return d.u; });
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
    pedir(acao, 'i=' + S.item + '&ids=' + lote.join(','));
    desenhar();
  }
  function depoisDeBuscar() {
    // Parou de buscar: se já há alguém aprovado, começa a fila.
    if (S.tela === 2 && S.continuar && S.fila.length - S.pos >= 1) { S.continuar = false; irParaFila(); return; }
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
    if (r.a === 'inv') {
      S.buscando = false;
      S.rodada += Number(r.pedidos) || 0;
      USADOS[S.item] = (USADOS[S.item] || 0) + (Number(r.pedidos) || 0);
      for (var iu in r.mapa || {}) { S.inv[iu] = r.mapa[iu]; S.real[iu] = montarReal(iu); }
      (r.falhou || []).forEach(function (x) { S.falhouInv[x] = 1; });
      if (r.parou) S.erroInfo = r.erro || 'muitos pedidos; espere um pouco e toque em tentar de novo';
      atualizarFila(false);
      if (S.continuar && S.tela === 2 && S.fila.length - S.pos >= 3) { S.continuar = false; irParaFila(); return; }
      desenhar();
      if (S.tela === 3 || S.tela === 4) pedirAvatares();
      buscarMais();
      return;
    }
    if (r.a === 'info') {
      S.buscando = false;
      S.rodada += Number(r.pedidos) || 0;
      USADOS[S.item] = (USADOS[S.item] || 0) + (Number(r.pedidos) || 0);
      if (r.erro && !r.mapa) { S.erroInfo = r.erro; desenhar(); return; }
      for (var id in r.mapa || {}) INFO[id] = r.mapa[id];
      (r.falhou || []).forEach(function (id) { S.falhou[id] = 1; });
      if (r.parou) S.erroInfo = r.erro || 'muitos pedidos; espere um pouco e toque em tentar de novo';
      atualizarFila(false);
      // Espera ~3 aprovados para ordenar "leigo primeiro" antes de mostrar o primeiro.
      if (S.continuar && S.tela === 2 && S.fila.length - S.pos >= 3) { S.continuar = false; irParaFila(); return; }
      desenhar();
      if (S.tela === 3 || S.tela === 4) pedirAvatares();
      buscarMais();
      return;
    }
  };

  // ---------- Telas ----------
  function itemLinha(x, big) {
    var it = itemDe(x.id);
    return '<div class="sp-li">' + imagem(x.id, 'sp-im') + '<span>' + esc(it.nome) + '</span></div>';
  }
  function pctTxt(t) { return t.tipo === 'down' ? '+' + dec1(t.pct) + '%' : 'paga ' + dec1(t.paga) + '%'; }
  function tradeGrade(t, big) {
    return '<div class="sp-trd-g' + (big ? ' sp-big' : '') + '"><div class="sp-big"><div class="sp-k">dou <b>' + num(t.td) + '</b></div>' +
      t.dou.map(function (x) { return itemLinha(x); }).join('') +
      (t.rbx ? '<div><span class="sp-rbx">+ R$ ' + num(t.rbx.r) + '</span></div>' : '') + '</div>' +
      '<div class="sp-big"><div class="sp-k">recebo <b>' + num(t.tr) + '</b></div>' + t.rec.map(function (x) { return itemLinha(x); }).join('') + '</div></div>';
  }
  function notaRobux(t) {
    if (!t.rbx) return '';
    var txt = t.tipo === 'down'
      ? 'Com o add, sua vantagem fica <b>+' + dec1(t.rbx.com) + '%</b>.'
      : 'Com o add, você paga <b>' + dec1(t.rbx.com) + '%</b>.';
    return '<div class="sp-nota">' + txt + ' Ele recebe ' + num(t.rbx.ele) + ' dos R$ ' + num(t.rbx.r) + '.</div>';
  }
  function resumoTrade(t) {
    var nomes = function (l) { return l.map(function (x) { return itemDe(x.id).nome; }).join(' + '); };
    return nomes(t.dou) + (t.rbx ? ' + R$ ' + num(t.rbx.r) : '') + ' por ' + nomes(t.rec);
  }

  function cartaBom(t, k) {
    var n = CONT[t.lead];
    var it = itemDe(t.lead);
    return '<div class="sp-pc"><div class="sp-trd-h"><div><div class="sp-v">' + esc(it.nome) + '</div>' +
      '<div class="sp-k">' + (t.tipo === 'down' ? 'seu downgrade' : 'seu upgrade') + (n != null ? ' · ' + num(n) + ' donos' : '') + '</div></div>' +
      '<span class="sp-gx" style="font-size:22px"><span class="mk">' + esc(pctTxt(t)) + '</span></span></div>' +
      tradeGrade(t, false) +
      '<button type="button" class="sp-btn peq" data-sp="cacar" data-k="' + k + '">Caçar ' + (n != null ? num(n) + ' donos' : 'donos') + '</button></div>';
  }

  function cartaAlvo(id) {
    var it = itemDe(id);
    var n = CONT[id];
    var fi = FILAS[id];
    var h = '<div class="sp-pc sp-card"><button type="button" class="sp-lin" data-sp="alvo" data-id="' + esc(id) + '">' +
      imagem(id, 'sp-img') +
      '<span class="sp-meio"><span class="sp-nome">' + ICONES.mira + '<span class="sp-v">' + esc(it.nome) + '</span></span>' +
      '<span class="sp-k" style="display:block;margin-top:3px">Value ' + (it.value ? num(it.value) : 'sem value') + ' · RAP ' + num(it.rap) + '</span></span>' +
      (n != null ? '<span class="sp-dir"><span class="sp-gx" style="font-size:22px;display:block">' + num(n) + '</span><span class="sp-k">donos Premium</span></span>' : '') +
      '</button>';
    if (fi) {
      var quanto = fi.total ? ' no ' + (fi.vistos.length + 1) + ' de ' + fi.total : ' depois de ' + fi.vistos.length;
      var dias = Math.floor((Date.now() - fi.em) / DIA);
      var quando2 = dias < 1 ? 'hoje' : (dias === 1 ? 'ontem' : 'há ' + dias + ' dias');
      h += '<button type="button" class="sp-cont" data-sp="continuar" data-id="' + esc(id) + '"><span>Fila parada' + quanto + ', ' + quando2 + '</span><b>Continuar</b>' + ICONES.seta + '</button>';
    }
    h += '<button type="button" class="sp-cont" data-sp="tirar" data-id="' + esc(id) + '"><span>Tirar dos alvos</span></button>';
    return h + '</div>';
  }

  function telaBons() {
    garantirBons();
    var h = '<div class="sp-msg">Trades que fecham com seus itens livres. Melhor % primeiro. No downgrade, a trade final é montada com o que cada dono tem.</div>';
    if (!BONS.length) h += '<p class="sp-msg">Nenhuma trade segura agora com seus itens livres.</p>';
    h += BONS.map(function (t, k) { return cartaBom(t, k); }).join('');
    // Itens em hold: não entram nas trades; mostra quando liberam.
    var inv = D.inventario || [], hold = [];
    for (var k2 = 0; k2 < inv.length; k2++) {
      var x = inv[k2];
      if (!x[3]) continue;
      var ch = CHEG[String(x[0])];
      if (!ch) continue;
      var lib = ch + 2 * DIA;
      if (lib > Date.now()) hold.push({ nome: String(x[4] || (C[String(x[1])] || [])[0] || 'Item'), lib: lib });
    }
    hold.sort(function (a, b) { return a.lib - b.lib; });
    if (hold.length) {
      h += '<div class="sp-sec"><b>Em hold</b><span class="sp-k">fora das trades até liberar</span></div><div class="sp-pc">' +
        hold.slice(0, 6).map(function (o) { return '<div class="sp-hold"><b class="sp-v">' + esc(o.nome) + '</b><span>' + esc(liberaTxt(o.lib)) + '</span></div>'; }).join('') + '</div>';
    }
    return h;
  }

  function telaCacando() {
    var ids = alvos();
    var h = '<div class="sp-msg">Itens que você quer. Toque para caçar os donos.</div>';
    if (!ids.length) h += '<p class="sp-msg">Você ainda não marcou alvos. Use o botão abaixo.</p>';
    h += ids.map(function (id) { return cartaAlvo(id); }).join('');
    h += '<button type="button" class="sp-btn esc" data-sp="addbusca">' + (BUSCA.aberta ? 'Fechar busca' : '+ Adicionar alvo') + '</button>';
    if (BUSCA.aberta) {
      h += '<label class="sp-busca">' + ICONES.lupa + '<input id="sp-q" type="search" placeholder="Nome ou sigla do item" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(BUSCA.termo) + '"></label><div id="sp-res"></div>';
    }
    return h;
  }
  function listaBusca() {
    var box = document.getElementById('sp-res');
    if (!box) return;
    var q = String(BUSCA.termo || '').toLowerCase().replace(/^\s+|\s+$/g, '');
    var h = '', ids = [];
    if (q.length >= 2) {
      var achados = [];
      for (var id in C) {
        var c = C[id];
        if ((String(c[0]) + ' ' + String(c[1] || '')).toLowerCase().indexOf(q) >= 0) achados.push(id);
      }
      achados.sort(function (a, b) { return ef(itemDe(b)) - ef(itemDe(a)); });
      ids = achados.slice(0, 12);
      if (!ids.length) h += '<p class="sp-msg">Nenhum item com esse nome.</p>';
      ids.forEach(function (id2) {
        var it = itemDe(id2), ja = ehAlvo(id2);
        h += '<div class="sp-pc sp-prox" style="margin-top:8px">' + imagem(id2, 'sp-av') + '<div style="flex:1;min-width:0"><div class="sp-v">' + esc(it.nome) + '</div><div class="sp-k">Value ' + (it.value ? num(it.value) : 'sem value') + '</div></div>' +
          '<button type="button" class="sp-x" data-sp="' + (ja ? 'tirar2' : 'pegar') + '" data-id="' + esc(id2) + '">' + (ja ? 'Tirar' : 'Adicionar') + '</button></div>';
      });
    }
    box.innerHTML = h;
    pedirMini(ids.filter(function (id3) { return !THUMBS[id3]; }));
  }

  function telaHome() {
    var nAlvos = alvos().length;
    garantirBons();
    var h = '<div class="sp-seg"><button type="button" data-sp="aba" data-k="cacando" class="' + (ABA === 'cacando' ? 'on' : '') + '">Caçando ' + nAlvos + '</button>' +
      '<button type="button" data-sp="aba" data-k="bons" class="' + (ABA === 'bons' ? 'on' : '') + '">Muito bons ' + BONS.length + '</button></div>';
    return h + (ABA === 'bons' ? telaBons() : telaCacando());
  }

  function topoBase() {
    return '<div class="sp-top"><button type="button" class="sp-volta" data-sp="sair">' + ICONES.volta + '<span>' + esc(itemDe(S.item).nome) + '</span></button>';
  }
  function telaCarregando() {
    var it = itemDe(S.item);
    var h = topoBase() + '</div><div class="sp-it">' + imagem(S.item, 'sp-img') + '<div style="flex:1;min-width:0"><div class="sp-gx" style="font-size:22px">' + esc(it.nome) + '</div>' +
      '<div class="sp-k" style="margin-top:4px">Value ' + (it.value ? num(it.value) : 'sem value') + ' · RAP ' + num(it.rap) + '</div></div></div>';
    if (S.erro) {
      return h + '<p class="sp-msg">Não consegui ler os donos: ' + esc(S.erro) + '</p><button type="button" class="sp-btn" data-sp="atualizar">Tentar de novo</button>';
    }
    var pass = S.fila.length;
    var status = '';
    if (S.carregando) status = 'Lendo os donos do item…';
    else if (S.buscando) status = 'Conferindo os donos (online e value)… ' + S.rodada + ' de até 30 conferências';
    else if (limiteBateu()) status = 'Limite de conferências por agora (' + TETO + ' por item). Volte mais tarde.';
    else if (S.erroInfo) status = 'Parou: ' + S.erroInfo;
    else if (S.donosOk && !pass) status = 'Ninguém passou (online, value parecido e fora do hold). Tente mais tarde.';
    if (status) h += '<p class="sp-msg">' + esc(status) + '</p>';
    if (S.donosOk && !S.buscando && !limiteBateu() && pendentes() && !pass) h += '<button type="button" class="sp-btn" data-sp="mais">Buscar mais donos</button>';
    if (S.erroInfo && !S.buscando) h += '<button type="button" class="sp-btn esc" data-sp="mais">Tentar de novo</button>';
    return h;
  }

  function progresso(feitos) {
    var n = Math.max(S.fila.length, 1), h = '<div class="sp-prog">';
    for (var k = 0; k < n; k++) h += '<span class="' + (k < feitos ? 'f' : (k === feitos ? 'a' : '')) + '"></span>';
    return h + '</div>';
  }
  function topoFila() {
    return topoBase() + '<span class="sp-n">' + Math.min(S.pos + 1, Math.max(S.fila.length, 1)) + ' <i>de ' + S.fila.length + (S.buscando || pendentes() ? '+' : '') + '</i></span></div>';
  }
  function fotoDono(u, cls) {
    return AV[u] ? '<img class="' + cls + '" src="' + esc(AV[u]) + '" alt="Skin de ' + esc(dono(u).n) + '">' : '<span class="' + cls + '" aria-hidden="true"></span>';
  }

  function telaSemDono() {
    var h = topoBase() + '</div>';
    if (S.erroInfo) return h + '<p class="sp-msg">Parou: ' + esc(S.erroInfo) + '</p><button type="button" class="sp-btn" data-sp="mais">Tentar de novo</button>';
    if (S.buscando) return h + '<p class="sp-msg cen">Procurando mais donos que passam nos filtros…</p>';
    if (limiteBateu() && pendentes()) return h + '<div class="sp-pc"><div class="sp-gx" style="font-size:22px">Limite de conferências por agora</div><p class="sp-msg" style="padding:8px 0 0">Já foram ' + TETO + ' conferências neste item. Tente de novo mais tarde (ou feche e abra o app).</p></div><button type="button" class="sp-btn" data-sp="sair">Voltar ao Sniper</button>';
    if (pendentes()) return h + '<div class="sp-pc"><div class="sp-gx" style="font-size:22px">Fila acabou</div><p class="sp-msg" style="padding:8px 0 0">Ainda há donos sem conferir. Buscar mais gasta conferências (restam ' + Math.max(0, TETO - (USADOS[S.item] || 0)) + ' neste item).</p></div><button type="button" class="sp-btn" data-sp="mais">Buscar mais donos</button>';
    return h + '<div class="sp-pc"><div class="sp-gx" style="font-size:22px">Fila terminada</div><p class="sp-msg" style="padding:8px 0 0">Passou por todos os donos que passam nos filtros. Volte mais tarde para ver quem entrou ou ficou online.</p></div>' +
      '<button type="button" class="sp-btn" data-sp="sair">Voltar ao Sniper</button>';
  }

  function telaDono() {
    var u = S.fila[S.pos];
    if (!u) return telaSemDono();
    var d = dono(u), i = INFO[u] || {};
    var h = topoFila() + progresso(S.pos);
    h += '<div class="sp-msg">' + num(S.donos.length) + ' donos Premium · ' + num(candidatos().length) + ' fora do hold há 3+ dias · leigo primeiro</div>';
    var t = tradeDe(u);
    if (t) {
      h += '<div class="sp-pc"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="sp-k">' + (t.tipo === 'down' ? 'seu downgrade' : 'seu upgrade') + '</span>' +
        '<span class="sp-gx" style="font-size:26px"><span class="mk">' + esc(pctTxt(t)) + '</span></span></div>' + tradeGrade(t, true) + notaRobux(t) + '</div>';
    }
    h += '<div class="sp-pc sp-dono">' + fotoDono(u, 'sp-skin') + '<div class="sp-cx">' +
      '<div class="sp-gx sp-u">' + esc(d.n || u) + '</div>' +
      '<div class="sp-k" style="margin-top:4px">' + esc(quando(i.l)) + '</div>' +
      '<div style="display:flex;align-items:baseline;gap:8px;margin-top:8px"><span class="sp-gx" style="font-size:20px">' + num(i.v) + '</span><span style="font-size:12.5px;color:var(--sub)">o seu: ' + num(MEUV) + '</span></div>' +
      '<div class="sp-tags">' + tagsDe(u).map(function (g) { return '<span class="sp-tag">' + esc(g) + '</span>'; }).join('') + '</div>' +
      '</div></div>';
    h += '<div class="sp-botoes"><button type="button" class="sp-btn esc" data-sp="pular">Pular</button><button type="button" class="sp-btn" data-sp="abrir">Abrir trade</button></div>' +
      '<p class="sp-msg cen">Pular tira da fila de hoje</p>';
    return h;
  }

  function telaDepois() {
    var u = S.depois;
    var d = dono(u);
    var h = topoFila() + progresso(S.pos + 1);
    h += '<div class="sp-pc sp-prox" style="opacity:.55"><span class="sp-av">' + (AV[u] ? '<img src="' + esc(AV[u]) + '" alt="">' : '') + '</span><div style="flex:1;min-width:0"><div class="sp-v">' + esc(d.n || u) + '</div>' +
      '<div class="sp-k">' + esc(tradeDe(u) ? resumoTrade(tradeDe(u)) : 'trade aberta') + '</div></div></div>';
    h += '<div class="sp-pc sp-feito">' + ICONES.certo + '<div><b>Mandei agora.</b> Fica marcado por ' + (PS.dias || 4) + ' dias e não volta para a fila.</div></div>';
    var prox = [S.fila[S.pos + 1], S.fila[S.pos + 2]].filter(function (x) { return !!x; });
    if (prox.length) {
      h += '<div class="sp-sec"><b>A seguir</b></div>';
      prox.forEach(function (p) {
        var dp = dono(p), ip = INFO[p] || {};
        h += '<div class="sp-pc sp-prox"><span class="sp-av">' + (AV[p] ? '<img src="' + esc(AV[p]) + '" alt="">' : '') + '</span><div style="flex:1;min-width:0"><div class="sp-v">' + esc(dp.n || p) + '</div>' +
          '<div class="sp-tags" style="margin-top:4px">' + tagsDe(p).map(function (g) { return '<span class="sp-tag">' + esc(g) + '</span>'; }).join('') + '</div></div><b>' + num(ip.v) + '</b></div>';
      });
    } else if (S.buscando) {
      h += '<p class="sp-msg">Procurando mais donos para a seguir…</p>';
    }
    h += '<div class="sp-botoes"><button type="button" class="sp-btn esc" data-sp="desfazer">Desfazer</button><button type="button" class="sp-btn" data-sp="proximo">Próximo</button></div>';
    return h;
  }

  function desenhar() {
    try {
      var h = S.tela === 1 ? telaHome() : (S.tela === 2 ? telaCarregando() : (S.tela === 3 ? telaDono() : telaDepois()));
      var foco = document.activeElement && document.activeElement.id === 'sp-q';
      var pos = foco ? document.activeElement.selectionStart : 0;
      raiz.innerHTML = h;
      if (S.tela === 1 && ABA === 'cacando') {
        listaBusca();
        if (foco) { var q = document.getElementById('sp-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) {} } }
        pedirMini(alvos().filter(function (id) { return !THUMBS[id]; }));
      }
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
    ordenar(0);
    desenhar();
    pedirAvatares();
    window.scrollTo(0, 0);
    salvarFila();
    buscarMais();
  }
  function avancar() {
    var u = S.fila[S.pos];
    if (u) S.vistos[u] = 1;
    S.pos++;
    salvarFila();
    if (S.fila.length - S.pos < 4 && !S.buscando && pendentes()) { S.rodada = 0; S.erroInfo = null; }
    S.tela = 3;
    desenhar();
    pedirAvatares();
    buscarMais();
    if (!S.fila[S.pos] && !S.buscando && !pendentes()) {
      delete FILAS[S.item];
      pedir('fila', 'i=' + S.item + '&fim=1');
    }
    window.scrollTo(0, 0);
  }
  // Caça os donos do item (direto, sem tela de filtros). trade = a trade sugerida (ou null).
  function cacar(id, retomar, trade) {
    var vistos = {};
    if (retomar && FILAS[id]) FILAS[id].vistos.forEach(function (u) { vistos[u] = 1; });
    var sessao = S.sessao + 1;
    S = novoEstado();
    S.sessao = sessao;
    S.item = String(id);
    S.trade = trade || null;
    S.vistos = vistos;
    S.tela = 2;
    S.carregando = true;
    S.continuar = true;
    desenhar();
    pedir('pagina', 'i=' + S.item);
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
    S.sessao++;
    var s = S.sessao;
    S = novoEstado();
    S.sessao = s;
    desenhar();
    window.scrollTo(0, 0);
  }

  raiz.addEventListener('click', function (ev) {
    var el = ev.target;
    while (el && el !== raiz && !(el.getAttribute && el.getAttribute('data-sp'))) el = el.parentNode;
    if (!el || el === raiz) return;
    var a = el.getAttribute('data-sp');
    var id = el.getAttribute('data-id');
    if (a === 'alvo') cacar(id, false, null);
    else if (a === 'continuar') cacar(id, true, null);
    else if (a === 'cacar') { var t = BONS && BONS[Number(el.getAttribute('data-k'))]; if (t) cacar(t.lead, true, t); }
    else if (a === 'aba') { ABA = el.getAttribute('data-k') === 'cacando' ? 'cacando' : 'bons'; desenhar(); }
    else if (a === 'tirar' || a === 'tirar2') { trocarAlvo(id, false); desenhar(); }
    else if (a === 'pegar') { trocarAlvo(id, true); desenhar(); }
    else if (a === 'addbusca') { BUSCA.aberta = !BUSCA.aberta; desenhar(); if (BUSCA.aberta) { var qi = document.getElementById('sp-q'); if (qi) qi.focus(); } }
    else if (a === 'sair') sair();
    else if (a === 'pular') { if (S.tela === 3) avancar(); }
    else if (a === 'abrir') { if (S.tela === 3) abrirTrade(); }
    else if (a === 'proximo') { if (S.tela === 4) avancar(); }
    else if (a === 'desfazer') { if (S.tela === 4) desfazer(); }
    else if (a === 'mais') { S.erroInfo = null; S.rodada = 0; S.falhouInv = {}; S.falhou = {}; buscarMais(); }
    else if (a === 'atualizar') {
      var item = S.item, tr = S.trade, vistos = S.vistos;
      INFO = {};
      cacar(item, false, tr);
      S.vistos = vistos;
      S.sessao++;
      pedir('pagina', 'i=' + S.item + '&forcar=1');
    }
  });
  raiz.addEventListener('input', function (ev) {
    if (ev.target && ev.target.id === 'sp-q') { BUSCA.termo = ev.target.value; listaBusca(); }
  });

  var antes = window.thAoReceberMiniaturas;
  window.thAoReceberMiniaturas = function () {
    if (antes) { try { antes(); } catch (e) {} }
    if (S.tela === 1 && !(document.activeElement && document.activeElement.id === 'sp-q')) desenhar();
  };
  window.thAbrirSpam = function () {
    // Recalcula ao abrir a aba (os itens ou o hold podem ter mudado).
    if (S.tela === 1) { BONS = null; desenhar(); }
    else desenhar();
  };

  // ---------- Perfil: cartão "Robux para trade" ----------
  function rbHtml() {
    if (RB_EDITA) {
      return '<div class="rb-t"><div class="sp-k">Robux para trade</div><input id="rb-in" type="text" inputmode="numeric" value="' + (ROBUX || '') + '" placeholder="0" autocomplete="off"></div>' +
        '<button type="button" data-rb="cancelar">Cancelar</button><button type="button" class="pri" data-rb="salvar">Salvar</button>';
    }
    return '<div class="rb-t"><div class="sp-k">Robux para trade</div><div class="rb-n">R$ ' + num(ROBUX) + '</div></div><button type="button" data-rb="editar">Editar</button>';
  }
  function garantirRobux() {
    try {
      var ref = document.querySelector('#inv-1 .faixa.pf');
      if (!ref || !ref.parentNode) return;
      var el = document.getElementById('rb-card');
      if (el) return;
      el = document.createElement('div');
      el.id = 'rb-card';
      el.className = 'sp-pc rb-card';
      el.innerHTML = rbHtml();
      ref.parentNode.insertBefore(el, ref.nextSibling);
      el.addEventListener('click', function (ev) {
        var b = ev.target;
        while (b && b !== el && !(b.getAttribute && b.getAttribute('data-rb'))) b = b.parentNode;
        if (!b || b === el) return;
        var k = b.getAttribute('data-rb');
        if (k === 'editar') { RB_EDITA = true; el.innerHTML = rbHtml(); var i = document.getElementById('rb-in'); if (i) i.focus(); }
        else if (k === 'cancelar') { RB_EDITA = false; el.innerHTML = rbHtml(); }
        else if (k === 'salvar') {
          var inp = document.getElementById('rb-in');
          var n = Math.floor(Number(String(inp ? inp.value : '').replace(/\D/g, '')));
          ROBUX = n > 0 && n < 1e9 ? n : 0;
          RB_EDITA = false;
          el.innerHTML = rbHtml();
          pedir('robux', 'v=' + ROBUX);
          BONS = null;
          if (S.tela === 1) desenhar();
        }
      });
    } catch (e) {}
  }
  var espera = null;
  function depois() {
    clearTimeout(espera);
    espera = setTimeout(garantirRobux, 200);
  }
  try {
    var alvoInv = document.getElementById('inv-1');
    if (alvoInv && window.MutationObserver) new MutationObserver(depois).observe(alvoInv, { childList: true });
  } catch (e) {}
  garantirRobux();
  // A contagem do hold anda a cada minuto, se a tela inicial estiver aberta.
  setInterval(function () { if (S.tela === 1 && ABA === 'bons' && document.getElementById('aba-spam') && !document.getElementById('aba-spam').classList.contains('oculto')) desenhar(); }, 60000);
  desenhar();
}

// <script> da aba (depois do script do avaliador).
// estado = paraPagina(); alvos = [assetIds]; meuValue = value total do Perfil;
// chegadas = { uaid: ms } (para a contagem do hold).
function script(cfg, meuId, meuValue, estado, alvos, chegadas) {
  const PS = Object.assign({}, estado || { enviados: {}, filas: {}, contagens: {}, dias: 4, robux: 0 });
  PS.meuId = meuId == null ? '' : String(meuId);
  PS.meuValue = Number(meuValue) || 0;
  PS.alvos = Array.isArray(alvos) ? alvos.map(String) : [];
  PS.chegadas = chegadas && typeof chegadas === 'object' ? chegadas : {};
  return (
    '<script>\n' +
    'if (typeof TH_D !== "undefined" && document.getElementById("sp-raiz")) { try { (' + paginaSpam.toString() + ')(TH_D, TH_P, ' + avaliador.serializar(PS) + '); } catch (e) {} }\n' +
    '</script>'
  );
}

module.exports = {
  secao, css, script, paraPagina, responder, lerQuery,
  marcarEnviado, desmarcarEnviado, ehChaveSpam,
};
