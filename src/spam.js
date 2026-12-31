// "Ver donos" (v9): quem tem um item que ele não tem. A janela é a da ficha do item
// (cartao.js, quemHtml); aqui saem as pessoas. Só leitura: o app nunca manda a trade; o botão
// Abrir trade abre o Roblox e ele manda na mão.
//
// Pedidos de uma lista: a página do item no Rolimon's (~850 KB, guardada por 6 h) traz
// bc_copies_data (donos Premium, nomes, quando pegaram o item) e os trade ads recentes dizem
// quem está anunciando. 403/429/503/HTML = bloqueio global (api.js).
//
// Dois lados neste arquivo:
//  - Scriptable (responder, paraPagina...): guarda em dados/spam.json (o localStorage do
//    WebView não persiste). O saldo de Robux fica em dados/robux.json.
//  - Página (paginaDonos): escolhe quem aparece e o campo "Robux para trade" dos Ajustes.
const avaliador = require('avaliador');
const api = require('api');
const cartao = require('cartao');
const anunciosDados = require('anuncios-dados');

const ARQ = 'spam';
const PAGINA_HORAS = 6;

function objeto(x) {
  return x && typeof x === 'object' && !Array.isArray(x) ? x : {};
}

function diasEnviado(cfg) {
  return cfg && cfg.ANUNCIO_JA_ABRI_DIAS > 0 ? cfg.ANUNCIO_JA_ABRI_DIAS : 4;
}

function lerArq(store) {
  try {
    return objeto(store.ler(ARQ));
  } catch (e) {
    return {};
  }
}

// Lê, muda e grava na mesma hora (síncrono): as marcas "já abri" gravadas enquanto uma
// busca esperava a rede não se perdem. Quem apaga a conta (painel.js) apaga este arquivo.
function mudar(store, fn) {
  const d = lerArq(store);
  const n = Object.assign({}, d, { v: 1, enviados: objeto(d.enviados), paginas: objeto(d.paginas) });
  fn(n);
  store.gravar(ARQ, n);
}

// ---------- "já abri" (dados/spam.json) ----------
// enviados: { 'userId|assetId': ms }   (saem depois de ANUNCIO_JA_ABRI_DIAS dias)
// paginas: { assetId: { em, donos } }   (donos Premium, guardados por 6 h)
function paraPagina(store, cfg) {
  const lim = Date.now() - diasEnviado(cfg) * 86400000;
  const env = objeto(lerArq(store).enviados);
  const enviados = {};
  for (const k of Object.keys(env)) if (Number(env[k]) >= lim) enviados[k] = Number(env[k]);
  return { enviados, robux: lerRobux(store) };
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
  return m ? m[1] + '|' + m[2] : null;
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
    n.enviados[c] = ms;
  });
}

function desmarcarEnviado(store, cfg, chave) {
  const c = lerChave(chave);
  if (!c) return;
  mudar(store, (n) => {
    delete n.enviados[c];
  });
}

// ---------- Rede ----------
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

// bc_copies_data = { owner_ids, owner_names, bc_updated, ... } (listas paralelas).
function lerDonos(bc) {
  const ids = Array.isArray(bc.owner_ids) ? bc.owner_ids : [];
  const nomes = Array.isArray(bc.owner_names) ? bc.owner_names : [];
  const upd = Array.isArray(bc.bc_updated) ? bc.bc_updated : [];
  const mapa = {};
  for (let i = 0; i < ids.length; i++) {
    const u = String(ids[i]);
    if (!/^\d+$/.test(u)) continue;
    const b = msDe(upd[i]);
    // O mesmo dono com várias cópias: fica a mais recente.
    if (!mapa[u] || b > mapa[u].b) mapa[u] = { u, n: String(nomes[i] || ''), b };
  }
  return Object.keys(mapa).map((k) => mapa[k]);
}

// Donos Premium do item (1 pedido de ~850 KB; guardado por 6 h).
async function carregarPagina(store, assetId) {
  const g = objeto(objeto(lerArq(store).paginas)[assetId]);
  if (Array.isArray(g.donos) && Date.now() - Number(g.em) < PAGINA_HORAS * 3600000) return g.donos;
  const r = await api.buscarPaginaItem(assetId);
  const bc = cartao.extrairVar(r.texto, 'bc_copies_data');
  if (!bc || typeof bc !== 'object') throw new Error('a página do item não trouxe a lista de donos');
  const donos = lerDonos(bc);
  mudar(store, (n) => {
    n.paginas[assetId] = { em: Date.now(), donos };
    const ids = Object.keys(n.paginas).sort((a, b) => n.paginas[b].em - n.paginas[a].em);
    for (const id of ids.slice(6)) delete n.paginas[id];
  });
  return donos;
}

// Quem anuncia nos trade ads recentes (guardados pelo anuncios-dados), por dono da lista:
// { of: 1 se OFERECE este item em algum anúncio, t: ms do anúncio mais recente }.
// Anúncio = [id, criadoMs, userId, nome, oferta[], robux, pedido[], tags[]].
async function anunciantes(store, cfg, assetId, donos) {
  const r = {};
  let lista = [];
  try {
    lista = (await anunciosDados.carregar(store, cfg)).lista;
  } catch (e) {
    lista = objeto(store.ler('anuncios')).lista;
  }
  const quer = {};
  for (const d of donos) quer[d.u] = 1;
  for (const ad of Array.isArray(lista) ? lista : []) {
    const u = ad && ad[2] != null ? String(ad[2]) : '';
    if (!quer[u]) continue;
    const c = r[u] || (r[u] = { of: 0, t: 0 });
    if (Array.isArray(ad[4]) && ad[4].indexOf(String(assetId)) >= 0) c.of = 1;
    if (Number(ad[1]) > c.t) c.t = Number(ad[1]);
  }
  return r;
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

// Atende um pedido da página (PONTE + 'spam?a=...'): 'pagina' (os donos do item i) volta em
// window.receberSpam; 'robux' só grava. Erro vira resposta com o motivo.
async function responder(store, cfg, q) {
  api.ligarBloqueio(store);
  if (q.a === 'robux') {
    gravarRobux(store, q.v);
    return null;
  }
  if (q.a !== 'pagina' || !/^\d+$/.test(q.i || '')) return null;
  try {
    const donos = await carregarPagina(store, q.i);
    return { a: q.a, i: q.i, donos, an: await anunciantes(store, cfg, q.i, donos) };
  } catch (e) {
    return { a: q.a, i: q.i, erro: e.message || String(e) };
  }
}

// ---------- Página (WebView) ----------
// Injetada por toString: não pode usar nada de fora dela. PS = paraPagina() + meuId.
function paginaDonos(P, PS) {
  var DIA = 86400000;
  var ENV = PS.enviados || {};
  var LISTAS = {}; // { assetId: { lista, buscando, erro } }
  function pedir(a, params) {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'spam?a=' + a + '&' + params + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  // Fora: ele mesmo, contas oficiais (nunca respondem), cópia ainda em hold (2 dias) e quem
  // está parado (sem mexer no item há 30 dias e sem anúncio, ou há mais de 90 dias). Primeiro
  // quem oferece este item, depois quem anuncia, depois quem mexeu há menos tempo.
  function escolher(id, donos, an) {
    var agora = Date.now();
    function peso(d) { var a = an[d.u]; return a ? (a.of ? 2 : 1) : 0; }
    function em(d) { return Math.max(d.b || 0, an[d.u] ? an[d.u].t : 0); }
    return donos.filter(function (d) {
      if (d.u === PS.meuId || Number(d.u) < 100 || !(d.b > 0)) return false;
      var idade = agora - d.b;
      return idade >= 2 * DIA && idade <= 90 * DIA && (idade <= 30 * DIA || peso(d) > 0);
    }).sort(function (a, b) { return peso(b) - peso(a) || em(b) - em(a); }).slice(0, 40).map(function (d) {
      return { u: d.u, nome: d.n || 'Usuário ' + d.u, em: em(d), chave: 'spam|' + d.u + '|' + id };
    });
  }
  window.thDonos = {
    ver: function (id) {
      var x = LISTAS[id] || {};
      return {
        buscando: !!x.buscando, erro: !!x.erro,
        lista: (x.lista || []).map(function (p) {
          p.ja = window.thAN.aberta(p.chave) || !!ENV[p.chave.slice(5)];
          return p;
        }),
      };
    },
    pedir: function (id) {
      var x = LISTAS[id] || (LISTAS[id] = {});
      if (x.buscando || x.lista) return;
      x.buscando = true;
      x.erro = false;
      clearTimeout(x.t);
      x.t = setTimeout(function () { receber({ a: 'pagina', i: id, erro: 'sem resposta' }); }, 45000);
      pedir('pagina', 'i=' + id);
    },
    // "Desfazer" de uma trade aberta antes (thAN.desmarcar).
    esquecer: function (chave) { delete ENV[String(chave).slice(5)]; },
  };
  function receber(r) {
    if (!r || r.a !== 'pagina') return;
    var x = LISTAS[r.i];
    if (!x) return;
    clearTimeout(x.t);
    x.buscando = false;
    x.erro = !!r.erro;
    if (!r.erro) x.lista = escolher(String(r.i), r.donos || [], r.an || {});
    if (window.thItem) window.thItem.mudou();
  }
  window.receberSpam = receber;

  // ---------- Ajustes: "Robux para trade" ----------
  var campo = document.getElementById('rb-in');
  var salvar = 0;
  window.thSaldoRobux = Number(PS.robux) || 0;
  if (campo) {
    campo.value = window.thSaldoRobux ? fmtNum(window.thSaldoRobux) : '';
    campo.addEventListener('input', function () {
      var n = Number(campo.value.replace(/\D/g, '').slice(0, 9)) || 0;
      campo.value = n ? fmtNum(n) : '';
      window.thSaldoRobux = n;
      clearTimeout(salvar);
      salvar = setTimeout(gravar, 600);
    });
    campo.addEventListener('blur', function () { if (salvar) gravar(); });
  }
  function gravar() {
    clearTimeout(salvar);
    salvar = 0;
    pedir('robux', 'v=' + window.thSaldoRobux);
    if (window.thAnunciosSaldo) window.thAnunciosSaldo();
    if (window.thPlanoMudou) window.thPlanoMudou();
    if (window.thItensMudou) window.thItensMudou();
  }
}

// <script> (depois do script do avaliador). estado = paraPagina().
function script(cfg, meuId, estado) {
  const PS = Object.assign({ enviados: {}, robux: 0 }, estado, { meuId: meuId == null ? '' : String(meuId) });
  return '<script>\n(' + paginaDonos.toString() + ')(TH_P, ' + avaliador.serializar(PS) + ');\n</script>';
}

module.exports = {
  script, paraPagina, responder, lerQuery,
  marcarEnviado, desmarcarEnviado, ehChaveSpam,
};
