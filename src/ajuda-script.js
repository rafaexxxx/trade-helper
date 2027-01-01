// RoUtility na fila de anúncios (motor: ajuda-base.js). O nome do arquivo é antigo: o loader só
// carrega o que está na lista do versao.json. O site não tem chave: o anúncio sai por uma página
// dele aberta aqui, com a sessão que ficou no iPhone. O código injetado só age em routility.io, e
// a página de entrar na conta é livre: nada entra nela nem é lido.
const MIN = 60000;
const HORA = 60 * MIN;
const ITEM_MS = 15 * MIN; // a espera do site é por item
const ENTRE_MS = 5 * MIN; // com itens diferentes, o mínimo entre dois anúncios
const SITE = 'https://routility.io';
// No widget a trava do motor dura 60 s: conferir os itens leva até 9 e o Rolimon's até 15. Aqui
// cabem 32: abrir até 14, ler a conta até os 22 e sempre 10 livres para postar (senão, não posta).
const W_MS = 30 * MIN; // falhou no widget: tenta de novo
const W_TOTAL = 32000;
const W_ABRIR = 14000;
const W_POSTAR = 10000;

const esperar = (ms) => new Promise((ok) => { Timer.schedule(ms, false, () => ok(null)); });

// Roda na página do site. P = { acao: 'eu' | 'meus' | 'postar', corpo }.
function naPagina(P, fim) {
  if (location.protocol !== 'https:' || location.hostname !== 'routility.io') {
    fim(JSON.stringify({ fora: true }));
    return;
  }
  function obj(x) { return x && typeof x === 'object' ? x : {}; }
  function chamar(metodo, caminho, corpo, csrf) {
    var corte = new AbortController();
    var relogio = setTimeout(function () { corte.abort(); }, 20000);
    var h = { Accept: 'application/json' };
    if (corpo) h['Content-Type'] = 'application/json';
    if (csrf) h['X-CSRF-Token'] = csrf;
    return fetch('https://routility.io/api' + caminho, {
      method: metodo, credentials: 'include', headers: h, cache: 'no-store', signal: corte.signal, body: corpo ? JSON.stringify(corpo) : undefined,
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        var json = true;
        try { j = JSON.parse(t); } catch (e) { json = false; }
        return { s: r.status, j: j, json: json, depois: r.headers.get('retry-after'), cab: r.headers.get('x-csrf-token') };
      });
    }).catch(function () { return { s: 0, j: null, json: false }; }).then(function (r) { clearTimeout(relogio); return r; });
  }
  function basico(r) {
    var j = obj(r.j);
    return {
      s: r.s, depois: r.depois, codigo: String(j.code || obj(j.detail).code || ''),
      desafio: /just a moment|attention required/i.test(document.title) || (!r.json && (r.s === 403 || r.s === 503)),
    };
  }
  function responder(x) { fim(JSON.stringify(x)); }
  if (P.acao === 'eu') {
    chamar('GET', '/auth/me').then(function (r) {
      var j = obj(r.j);
      var x = basico(r);
      x.conectado = r.s === 200 && Object.keys(j).length > 0 && !('user' in j && !j.user) && j.authenticated !== false && j.logged_in !== false;
      responder(x);
    });
  } else if (P.acao === 'meus') {
    chamar('GET', '/ads/mine').then(function (r) {
      var j = obj(r.j);
      var x = basico(r);
      x.valida = r.s === 200 && ('next_post_at' in j || typeof j.posted_24h === 'number');
      x.livre = j.next_post_at || null;
      x.feitos = typeof j.posted_24h === 'number' ? j.posted_24h : null;
      x.limite = typeof j.daily_limit === 'number' ? j.daily_limit : null;
      responder(x);
    });
  } else {
    chamar('POST', '/ads/', P.corpo).then(function (r) {
      var x = basico(r);
      if (r.s !== 403 || x.codigo !== 'csrf') { responder(x); return; }
      // Recusado antes de valer: repete uma única vez com o código do site.
      chamar('GET', '/auth/csrf').then(function (c) {
        var j = obj(c.j);
        var codigo = typeof c.j === 'string' ? c.j : j.csrf_token || j.csrfToken || j.csrf || j.token || c.cab;
        if (typeof codigo !== 'string' || !codigo) { responder(x); return; }
        chamar('POST', '/ads/', P.corpo, codigo).then(function (r2) { responder(basico(r2)); });
      });
    });
  }
}

// Página presa ao site (o segundo endereço é o quadro de verificação do próprio site).
async function abrir(ms) {
  const wv = new WebView();
  wv.shouldAllowRequest = (req) => {
    const url = String((req && req.url) || '');
    return /^about:/.test(url) || /^https:\/\/(routility\.io|challenges\.cloudflare\.com)([\/?#]|$)/i.test(url);
  };
  await Promise.race([Promise.resolve(wv.loadURL(SITE + '/trade-ads')).catch(() => null), esperar(ms)]);
  return wv;
}
async function chamarPagina(wv, P, ms) {
  const arg = JSON.stringify(P).replace(/</g, '\\u003c');
  const t = await Promise.race([
    Promise.resolve(wv.evaluateJavaScript('(' + naPagina.toString() + ')(' + arg + ', function (t) { completion(t); }); 0;', true)).catch(() => null),
    esperar(ms),
  ]);
  try {
    return JSON.parse(t) || { s: 0 };
  } catch (e) {
    return { s: 0 };
  }
}
// Hora do site (segundos, ms ou texto; sem fuso = UTC) em ms.
function msDe(v) {
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(v);
  if (n > 0) return n < 1e12 ? n * 1000 : n;
  const s = String(v);
  return Date.parse(/(z|[+-]\d\d:?\d\d)$/i.test(s) ? s : s.replace(' ', 'T') + 'Z') || 0;
}
// Retry-After: segundos ou uma data.
function depoisDe(r) {
  const n = Number(r.depois);
  return n > 0 ? Date.now() + n * 1000 : Date.parse(r.depois || '') || 0;
}

// O que a resposta do site quer dizer (só para o motivo do widget).
function motivo(r) {
  if (r.s >= 200 && r.s < 300) return 'funcionou';
  if (r.s === 401) return 'sem login no widget';
  if (r.fora || r.desafio || r.s === 403) return 'site bloqueou';
  if (r.s === 429) return 'site pediu espera';
  return r.s >= 300 && r.s < 500 ? 'site recusou' : 'site não abriu a tempo';
}

// m = { mudar, marcar, anotar } do motor.
module.exports = function (m) {
  const muda = (store, fn) => m.mudar(store, (d) => fn(d.sites.rout));
  // O que a situação da conta diz: guarda o uso, o limite e a hora em que libera.
  function guardar(store, r, min) {
    return muda(store, (x) => {
      if (r.limite > 0) x.limite = r.limite;
      if (r.feitos !== null) Object.assign(x, { feitos: r.feitos, feitosEm: Date.now() });
      const cheio = r.limite !== null && r.feitos !== null && r.feitos >= r.limite ? Date.now() + HORA : 0;
      x.livre = Math.max(msDe(r.livre), cheio, min || 0);
      return x.livre;
    });
  }
  return {
    entre: ITEM_MS, // vale se não der para ler a hora do site depois do envio
    tem: (x, u) => x.conta === u,
    // No widget a sessão do site pode não existir: se não deu, só tenta de novo em 30 min (espera
    // maior que isso é da versão antiga, de 12 h: não vale mais).
    noWidget: (x) => !(x.wAte > Date.now() && x.wAte <= Date.now() + W_MS),
    // ms em que o anúncio pode ir: 15 min depois de cada item dele. soTags = o site não aceitou pedir item.
    quando: (a, x) => (x.soTags && a.quer.length ? Infinity
      : Math.max(0, ...x.saidas.filter((y) => (y.dou || []).some((id) => a.dou.indexOf(id) >= 0)).map((y) => y.t + ITEM_MS))),
    async enviar(store, u, a, trava, segundos) {
      const app = segundos > 20;
      const ini = Date.now();
      const resta = () => ini + W_TOTAL - Date.now();
      // w = a última tentativa do widget: { t: quando, m: motivo, h: HTTP }. Sem nada do acesso.
      const nota = (t, h) => { if (!app) muda(store, (x) => { x.w = { t: ini, m: t, h: h || 0 }; }); };
      if (!app) {
        // Antes de tentar: se o iOS matar no meio, a espera e o motivo já valem.
        muda(store, (x) => { x.wAte = ini + W_MS; });
        nota('cortado pelo iPhone');
      }
      const wv = await abrir(app ? 25000 : W_ABRIR).catch(() => null);
      if (!wv) return nota('site não abriu a tempo');
      const demorou = Date.now() - ini >= W_ABRIR;
      const s = await chamarPagina(wv, { acao: 'meus' }, app ? 25000 : Math.max(1000, resta() - W_POSTAR));
      if (!s.valida) {
        // Não conectado no widget não é acesso perdido. Página que nem carregou não é bloqueio.
        if (!app) return nota(s.s === 200 || (demorou && s.fora) ? 'site não abriu a tempo' : motivo(s), s.s);
        muda(store, (x) => {
          if (s.s === 401) x.parou = 'acesso';
          else if (s.fora || s.desafio || s.s === 403) x.parou = 'bloqueio';
          else x.livre = depoisDe(s) || Date.now() + 5 * MIN;
        });
        return;
      }
      const deu = () => {
        muda(store, (x) => { x.wAte = 0; });
        nota('funcionou', 200);
      };
      if (app) deu();
      if (guardar(store, s) > Date.now()) return deu(); // conectado, mas o site ainda pede espera
      if (!app && resta() < W_POSTAR - 500) return nota('site não abriu a tempo', s.s);

      const era = m.marcar(store, 'rout', a, trava);
      const r = await chamarPagina(wv, {
        acao: 'postar',
        corpo: {
          offering: a.dou.map((id) => ({ asset_id: id })),
          looking_for: a.quer.map((id) => ({ type: 'item', asset_id: id })).concat(a.tags.map((t) => ({ type: 'tag', tag: t }))),
          note: '',
          show_as: 'roblox',
        },
      }, app ? 70000 : Math.max(1000, resta()));
      // Falha no widget não desliga a conta: quem decide isso é o app aberto.
      const fim = (como, x) => m.anotar(store, 'rout', a, era, como, Object.assign({ msg: 'HTTP ' + (r.s || 0) }, x, app ? {} : { parou: '', falha: false }));
      nota(motivo(r), r.s);
      if (r.s >= 200 && r.s < 300) {
        fim('sim', {});
        deu();
        if (!app && resta() < 3000) return;
        const s2 = await chamarPagina(wv, { acao: 'meus' }, app ? 25000 : Math.min(5000, resta()));
        if (s2.valida) guardar(store, s2, Date.now() + ENTRE_MS);
      } else if (r.s === 401) fim('nao', { parou: 'acesso' });
      else if (r.fora || r.desafio || r.s === 403) fim('nao', { parou: 'bloqueio' });
      else if (r.s === 429) fim('nao', { livre: depoisDe(r) });
      else if ((r.s === 400 || r.s === 422) && a.quer.length) {
        // O formato do pedido por item não foi visto no site: recusou, segue só com as tags.
        fim('nao', { livre: Date.now() + MIN });
        muda(store, (x) => { x.soTags = true; });
      } else if (r.s >= 300 && r.s < 500) fim('nao', { falha: true, livre: Date.now() + MIN });
      else fim('talvez', {});
    },
    // Ele entra com a mão e fecha a página; depois confere se ficou conectado.
    async entrar(store, u) {
      const wv = new WebView();
      await Promise.race([Promise.resolve(wv.loadURL(SITE + '/')).catch(() => null), esperar(20000)]);
      await wv.present(true);
      const r = await chamarPagina(await abrir(25000), { acao: 'eu' }, 25000);
      if (!r.conectado) return { falhou: true, aviso: 'O RoUtility não conectou' };
      muda(store, (x) => { Object.assign(x, { conta: u, fora: false, parou: '', falhas: 0, wAte: 0 }); });
      return { aviso: 'RoUtility conectado' };
    },
  };
};
