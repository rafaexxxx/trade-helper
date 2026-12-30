// Trade Test (TT): o "Trade Helper teste". Carregado por tt/colar.js.
// Abre o app novo (tt/previa.html) com um usuário inventado. Nada aqui é da conta dele: não lê conta, inventário,
// acesso nem arquivo do Trade Helper, e não publica nem envia nada. De verdade, só dados públicos dos itens.
// Os arquivos antigos da fila (Library/trade-test/) ficam parados no iPhone para a v9.1: não ler nem apagar.

const PONTE = 'https://trade-test.invalid/';
const MIN = 60000;
const DIA = 24 * 60 * MIN;

const fm = FileManager.local();
let DIR = '';

// ---------- Arquivos ----------
function ler(nome) {
  for (const fim of ['.json', '.tmp', '.bak']) {
    const p = fm.joinPath(DIR, nome + fim);
    try {
      if (fm.fileExists(p)) return JSON.parse(fm.readString(p));
    } catch (e) {
      // quebrado: tenta o próximo
    }
  }
  return null;
}

// Escreve à parte e só depois troca: se o iOS matar no meio, sobra o .tmp ou o .bak.
function gravar(nome, dados) {
  const p = fm.joinPath(DIR, nome + '.json');
  const tmp = fm.joinPath(DIR, nome + '.tmp');
  const bak = fm.joinPath(DIR, nome + '.bak');
  fm.writeString(tmp, JSON.stringify(dados));
  if (fm.fileExists(p)) {
    if (fm.fileExists(bak)) fm.remove(bak);
    fm.move(p, bak);
  }
  fm.move(tmp, p);
}

function anotarErro(onde, e) {
  try {
    const novo = { t: Date.now(), o: onde, m: String((e && e.message) || e).slice(0, 300) };
    gravar('erros', lista(ler('erros')).concat([novo]).slice(-20));
  } catch (e2) {
    // sem anotar
  }
}

const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const lista = (x) => (Array.isArray(x) ? x : []);
const numero = (x) => typeof x === 'number' && isFinite(x);
const esperar = (ms) => new Promise((ok) => { Timer.schedule(ms, false, () => ok(null)); });
const noMaximo = (p, ms) => Promise.race([p, esperar(ms)]);
const serializar = (x) => JSON.stringify(x === undefined ? null : x)
  .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// Pedido público, sem login. { status, texto }; sem resposta, dá erro.
async function baixar(url, segundos) {
  const r = new Request(url);
  r.timeoutInterval = segundos;
  const texto = await noMaximo(r.loadString(), (segundos + 5) * 1000);
  if (texto === null || texto === undefined) throw new Error('sem resposta da internet');
  return { status: r.response ? r.response.statusCode : 0, texto };
}

// ---------- Avisos ----------
const enderecoTT = () => 'scriptable:///run/' + encodeURIComponent(Script.name());

// Os avisos que versões antigas do TT deixaram marcados. O filtro protege os do Trade Helper.
async function tirarAvisosAntigos() {
  const ids = lista(await noMaximo(Notification.allPending(), 3000)).map((n) => String((n && n.identifier) || '')).filter((id) => id.indexOf('tt-') === 0);
  if (ids.length) await noMaximo(Notification.removePending(ids), 3000);
}

const EXEMPLO_ESPERA_MS = 5000; // dá tempo de bloquear o iPhone e ver chegar
const EXEMPLOS = {
  overpay: ['Quer só o seu Ruby Sparkle Fedora', 'Você recebe Radioactive Beast Mode + Sapphire Gaze. Ganho: +900 (+10,0%). Exemplo.'],
  item: ['Blizzard Beast Mode subiu', 'O value foi de 4.800 para 5.200. Exemplo.'],
  limite: ['Limite de 60 anúncios', 'Você bateu o limite de 24 h. A fila continua sozinha quando abrir vaga. Exemplo.'],
};
async function mandarExemplo(tipo) {
  if (!Object.prototype.hasOwnProperty.call(EXEMPLOS, tipo)) return;
  const n = new Notification();
  n.identifier = 'tt-exemplo-' + tipo; // repetir o toque troca o aviso, não acumula
  n.threadIdentifier = 'trade-test';
  n.title = EXEMPLOS[tipo][0];
  n.body = EXEMPLOS[tipo][1];
  n.openURL = enderecoTT();
  n.setTriggerDate(new Date(Date.now() + EXEMPLO_ESPERA_MS));
  await n.schedule();
}

// ---------- Itens de verdade: só dados públicos ----------
// previa-itens.json: { tentou, itens, fotosEm, fotos: { id: endereço } }.
const URL_ITENS = 'https://api.rolimons.com/items/v2/itemdetails';
const URL_FOTOS = 'https://thumbnails.roblox.com/v1/assets?returnPolicy=PlaceHolder&size=250x250&format=Png&isCircular=false&assetIds=';
const FOTO_BOA = /^https:\/\/[a-z0-9-]+\.rbxcdn\.com\//i;
// [de, até, quantos], pelo value (sem value, pelo RAP).
const FAIXAS = [[0, 1000, 55], [1000, 3000, 65], [3000, 8000, 60], [8000, 20000, 50], [20000, 60000, 40], [60000, Infinity, 20]];
const INFLADOS = 10;
const ITENS_MIN = 250; // com menos que isto da escolha antiga, completa
const ID_ANTIGO = 1e10; // sem value e com id maior: quase sempre item de criador, que não entra em trade

const lerItens = () => objeto(ler('previa-itens'));
const juntarItens = (x) => gravar('previa-itens', Object.assign(lerItens(), x));
const venceu = (t) => !(Math.abs(Date.now() - Number(t)) < DIA);

// items[id] = [nome, sigla, rap, value, default_value, demanda, tendência, projected, hyped, rare]
// A escolha fica a mesma de um dia para o outro, senão os itens do usuário inventado sumiriam.
function escolherItens(items, antes) {
  const itens = {};
  const nomes = {};
  for (const id of antes.concat(Object.keys(items))) {
    const l = items[id];
    if (itens[id] || !Array.isArray(l) || !l[0] || nomes[l[0]] || !(l[2] > 0) || !(l[3] > 0 || Number(id) < ID_ANTIGO)) continue;
    nomes[l[0]] = 1; // PREVIA_FOTOS usa o nome: sem repetidos
    itens[id] = {
      id, nome: String(l[0]), sigla: String(l[1] || ''), rap: l[2], value: l[3] > 0 ? l[3] : null,
      demanda: Number(l[5]), tendencia: Number(l[6]), inflado: l[7] === 1, moda: l[8] === 1,
    };
  }
  const base = (i) => (i.value != null ? i.value : i.rap);
  const ids = new Set(antes.filter((id) => itens[id]));
  if (ids.size < ITENS_MIN) {
    const todos = Object.keys(itens).map((id) => itens[id]).sort((a, b) => base(a) - base(b));
    // Espalhados pela faixa, do mais barato ao mais caro.
    const pegar = (l, n) => { for (let k = 0; k < n && l.length; k++) ids.add(l[Math.floor(((k + 0.5) * l.length) / n)].id); };
    pegar(todos.filter((i) => i.inflado), INFLADOS);
    for (const f of FAIXAS) pegar(todos.filter((i) => base(i) >= f[0] && base(i) < f[1]), f[2]);
  }
  return Array.from(ids).map((id) => itens[id]);
}

// Uma vez por dia. Sem resposta da internet não conta como tentativa; bloqueio ou erro do site, conta.
async function atualizarItens() {
  if (venceu(lerItens().tentou)) {
    const r = await baixar(URL_ITENS, 15);
    juntarItens({ tentou: Date.now() });
    if (r.status !== 200) throw new Error('catálogo: HTTP ' + r.status);
    const items = objeto(objeto(JSON.parse(r.texto)).items);
    const amostra = Object.keys(items).slice(0, 25).map((id) => items[id]);
    if (!amostra.length || !amostra.every((l) => Array.isArray(l) && l.length >= 10 && typeof l[0] === 'string' && typeof l[2] === 'number' && typeof l[3] === 'number')) {
      throw new Error('o catálogo veio em outro formato');
    }
    const itens = escolherItens(items, lista(lerItens().itens).map((i) => String(i.id)));
    if (itens.length) juntarItens({ itens });
  }
  const s = lerItens();
  const ids = lista(s.itens).map((i) => i.id);
  if (!ids.length || !venceu(s.fotosEm)) return;
  const fotos = {};
  for (const id of ids) if (objeto(s.fotos)[id]) fotos[id] = s.fotos[id];
  for (let k = 0; k < ids.length; k += 100) {
    const r = await baixar(URL_FOTOS + ids.slice(k, k + 100).join(','), 10);
    juntarItens({ fotosEm: Date.now() });
    if (r.status !== 200) throw new Error('fotos: HTTP ' + r.status);
    for (const d of lista(objeto(JSON.parse(r.texto)).data)) {
      if (d && d.state === 'Completed' && FOTO_BOA.test(d.imageUrl)) fotos[String(d.targetId)] = d.imageUrl;
    }
    juntarItens({ fotos });
  }
}

// ---------- App novo ----------
// tt/previa.html, do mesmo commit do app.js. previa.html guarda a última cópia boa; previa.json, { sha, em }.
// previa-estado.json: o estado falso que a página salva.
const PREVIA_URL = 'https://raw.githubusercontent.com/rafaexxxx/trade-helper/';
const PREVIA_ESTADO_MAX = 200000; // caracteres
const previaBoa = (t) => /<head(\s[^>]*)?>/i.test(t) && /<\/html>\s*$/i.test(t);
const SHA = /^[0-9a-f]{40}$/;

// A última página boa, sem rede. '' se não houver. previa-nova.html só sobra se o iOS matou no meio da troca.
function copiaPrevia() {
  for (const nome of ['previa.html', 'previa-nova.html']) {
    try {
      const p = fm.joinPath(DIR, nome);
      const t = fm.fileExists(p) ? fm.readString(p) : '';
      if (previaBoa(t)) return t;
    } catch (e) {
      // ilegível: tenta a outra
    }
  }
  return '';
}

// Baixa e guarda a página deste commit. '' se a cópia já é ela; sem internet ou incompleta, dá erro.
async function baixarPrevia(ctx) {
  const sha = SHA.test(ctx.sha) ? ctx.sha : 'trade-test';
  if (sha === objeto(ler('previa')).sha && copiaPrevia()) return '';
  const r = await baixar(PREVIA_URL + sha + '/tt/previa.html', 20);
  if (r.status !== 200) throw new Error('o GitHub respondeu HTTP ' + r.status);
  if (!previaBoa(r.texto)) throw new Error('a página veio incompleta');
  const arq = fm.joinPath(DIR, 'previa.html');
  const tmp = fm.joinPath(DIR, 'previa-nova.html');
  fm.writeString(tmp, r.texto);
  // A versão sai antes e volta por último: parou no meio, a próxima vez baixa de novo.
  gravar('previa', {});
  if (fm.fileExists(arq)) fm.remove(arq);
  fm.move(tmp, arq);
  gravar('previa', { sha, em: Date.now() });
  return r.texto;
}

// Roda DENTRO da página (injetada por toString), antes dos scripts dela.
function moldura(PONTE, FOTOS, CATALOGO, ESTADO, MAX, EXEMPLOS, TELA, ABERTURA) {
  var seq = 0;
  var toque = 0;
  var erro = '';
  var pintou = 0;
  // Pedidos: 'salvar' (o TT vem buscar o texto), 'aviso' (o exemplo), 'viva' (a página montou) e 'nova' (abrir a versão nova).
  function pedir(acao, tipo) {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + acao + '/' + (tipo || '') + '?t=' + Date.now() + '-' + (++seq);
    document.documentElement.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 3000);
  }
  window.PREVIA_FOTOS = FOTOS;
  window.PREVIA_CATALOGO = CATALOGO;
  window.PREVIA_ESTADO = ESTADO;
  window.PREVIA_TELA = TELA; // 'agora', 'anuncios' ou null: de onde veio o toque no widget
  window.PREVIA_ABERTURA = ABERTURA; // tempos da abertura anterior, para "Copiar minhas escolhas"
  window.salvarPrevia = function (estado) {
    var s;
    try {
      s = JSON.stringify(estado === undefined ? null : estado);
    } catch (e) {
      return false;
    }
    if (typeof s !== 'string' || s.length > MAX) return false;
    window.__estadoTT = s;
    pedir('salvar');
    return true;
  };
  // Só no toque dele: fora de um toque de verdade, devolve false.
  document.addEventListener('click', function (ev) { if (ev.isTrusted) toque = Date.now(); }, true);
  window.avisoExemplo = function (tipo) {
    if (EXEMPLOS.indexOf(tipo) < 0 || Date.now() - toque > 1000) return false;
    toque = 0;
    pedir('aviso', tipo);
    return true;
  };
  // Sinal de vida, para a vigia: "montou|desenhou|estado|primeiro erro".
  window.addEventListener('error', function (ev) { if (!erro && ev.message) erro = String(ev.message).replace(/\|/g, ' ').slice(0, 160); });
  requestAnimationFrame(function () { requestAnimationFrame(function () { pintou = 1; }); });
  window.vidaTT = function () {
    var a = document.getElementById('app');
    return [document.readyState !== 'loading' && a && a.textContent.trim().length > 20 ? 1 : 0, pintou, document.readyState, erro].join('|');
  };
  document.addEventListener('DOMContentLoaded', function () { if (window.vidaTT().charAt(0) === '1') pedir('viva'); });
  // Baixou uma versão nova com esta aberta: ele escolhe quando trocar.
  window.avisarNovaTT = function () {
    if (document.getElementById('tt-nova')) return 1;
    var d = document.createElement('div');
    d.id = 'tt-nova';
    d.style.cssText = 'position:fixed;left:16px;right:16px;bottom:104px;z-index:99;display:flex;align-items:center;max-width:398px;margin:auto;border-radius:16px;overflow:hidden;background:#fff;color:#000;font:700 16px -apple-system,sans-serif';
    d.innerHTML = '<span style="flex:1;padding:0 16px">Versão nova pronta</span><button type="button" style="min-height:52px;padding:0 14px;border:0;background:none;color:#000;font:inherit;font-weight:500">Depois</button><button type="button" style="min-height:52px;padding:0 20px;border:0;background:#0b57d0;color:#fff;font:inherit">Abrir</button>';
    var bs = d.querySelectorAll('button');
    bs[0].addEventListener('click', function () { d.parentNode.removeChild(d); });
    bs[1].addEventListener('click', function () { this.textContent = 'Abrindo…'; this.disabled = true; pedir('nova'); });
    document.body.appendChild(d);
    return 1;
  };
}

function telaPedida() {
  const t = objeto(args.queryParameters).tela;
  return t === 'agora' || t === 'anuncios' ? t : null;
}

// A política fecha a rede da página, menos as fotos públicas.
function montarPrevia(pagina, tela, abertura) {
  const s = lerItens();
  const itens = lista(s.itens);
  const fotos = {};
  for (const i of itens) if (FOTO_BOA.test(objeto(s.fotos)[i.id])) fotos[i.nome] = s.fotos[i.id];
  const politica = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; frame-src " + PONTE + '; img-src data: blob: https://*.rbxcdn.com';
  const topo = '<meta http-equiv="Content-Security-Policy" content="' + politica + '">' +
    '<script>(' + moldura.toString() + ')(' + [PONTE, fotos, itens.length ? itens : null, ler('previa-estado'), PREVIA_ESTADO_MAX, Object.keys(EXEMPLOS), tela, abertura].map(serializar).join(',') + ');<\/script>';
  return pagina.replace(/<head(\s[^>]*)?>/i, (m) => m + topo);
}

// ---------- Abertura: nunca ficar preto em silêncio ----------
// A mesma proteção do Trade Helper (src/painel.js, v8.32.x): espera com limite, uma recarga e, se falhar, o motivo na tela.
const PERGUNTA_VIDA = 'window.vidaTT ? window.vidaTT() : "0|0||"';

// Tela sem nada pesado: um recado ou o motivo da falha com o botão.
function telaLeve(titulo, motivo) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
    '<body style="margin:0;min-height:100vh;box-sizing:border-box;padding:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#000;color:#fff;font:17px/1.4 -apple-system,sans-serif;text-align:center">' +
    '<b>' + esc(titulo) + '</b>' +
    (motivo ? '<span style="color:#b9b9c2;font-size:16px">' + esc(motivo) + '</span>' +
      '<button type="button" id="tentar" style="min-height:48px;padding:0 24px;border:0;border-radius:14px;background:#fff;color:#000;font:700 17px -apple-system,sans-serif">Tentar de novo</button>' +
      '<script>document.getElementById("tentar").addEventListener("click",function(){this.disabled=true;this.textContent="Abrindo…";' +
      'var f=document.createElement("iframe");f.style.display="none";f.src=' + JSON.stringify(PONTE + 'tentar/?t=') + '+Date.now();document.body.appendChild(f)})<\/script>' : '') +
    '</body></html>';
}

// abertura.json: { ini, passos: [[etapa, ms]], quedas: [[ms, motivo]] }. Sem "respondeu", aquela vez não abriu.
function textoAbertura(a) {
  const passos = lista(objeto(a).passos).map((p) => p[0] + ' ' + (p[1] / 1000).toFixed(1).replace('.', ',') + ' s');
  const quedas = lista(objeto(a).quedas).map((p) => p[1]);
  return passos.length ? passos.join(', ') + (quedas.length ? '. Quedas: ' + quedas.join('; ') : '') : '';
}

async function abrirTela(ctx) {
  const anterior = textoAbertura(ler('abertura'));
  const abertura = { ini: numero(ctx.inicio) ? ctx.inicio : Date.now(), passos: [], quedas: [] };
  const gravarAbertura = () => {
    try {
      gravar('abertura', abertura);
    } catch (e) {
      // só o diagnóstico fica sem
    }
  };
  const anotar = (etapa) => {
    abertura.passos.push([etapa, Date.now() - abertura.ini]);
    gravarAbertura();
  };
  anotar('começou');

  // Um pedido por vez, na ordem. Começa cancelando os avisos antigos, sem segurar a abertura.
  let fila = tirarAvisosAntigos().catch((e) => anotarErro('avisos antigos', e));
  // Até o teste 3, os nomes guardados vinham das fotos do Trade Helper dele: saem uma vez. O resto (votos) fica.
  if (!lerItens().tentou) {
    const e = ler('previa-estado');
    if (objeto(e).nomes) {
      delete e.nomes;
      gravar('previa-estado', e);
    }
  }

  const wv = new WebView();
  let mostrada = false; // nada de evaluateJavaScript antes do present
  let fechada = false;
  let segurar = 0; // trocando de página: a vigia espera
  let avisouViva = false; // a página que está na tela chamou PONTE + 'viva'
  let desistiu = false; // a tela do motivo, com "Tentar de novo", está aberta
  let tentativas = 0; // recargas seguidas da vigia
  let telaInicial = telaPedida();

  // Abre com a cópia salva. A nova vem por trás; só com sinal bom (até 1,5 s) entra já nesta abertura.
  let pagina = copiaPrevia();
  let nova = '';
  const baixando = baixarPrevia(ctx).then((t) => { nova = t; }).catch((e) => anotarErro('app novo', e));
  let itens = null; // o catálogo é grande: só depois de a página responder, menos na primeira vez
  const buscarItens = () => itens || (itens = atualizarItens().catch((e) => anotarErro('itens', e)));

  // Foto lenta ou erro do loadHTML não seguram a tela: a vigia confere depois.
  async function carregar(html, ms) {
    segurar++;
    avisouViva = false;
    try {
      await noMaximo(Promise.resolve(wv.loadHTML(html)).catch((e) => anotarErro('loadHTML', e)), ms);
    } finally {
      segurar--;
    }
  }
  async function montar() {
    if (nova) {
      pagina = nova;
      nova = '';
    }
    if (!pagina) pagina = await baixarPrevia(ctx);
    if (!pagina) pagina = copiaPrevia();
    if (!pagina) throw new Error('sem a página salva');
    if (!lista(lerItens().itens).length) {
      await noMaximo(buscarItens(), 12000);
      itens = null; // se falhou, tenta de novo depois
    }
    await carregar(montarPrevia(pagina, telaInicial, anterior), 4000);
    telaInicial = null; // a recarga volta para onde ele estava
  }

  let salvando = false;
  // O texto vem por aqui, e não pelo endereço do pedido, que tem limite de tamanho.
  async function guardarEstado(fim) {
    salvando = false;
    const s = await noMaximo(Promise.resolve(wv.evaluateJavaScript((fim ? 'window.GUARDA && GUARDA.ja(); ' : '') + 'window.__estadoTT || ""', false)).catch(() => null), 2000);
    if (typeof s === 'string' && s && s.length <= PREVIA_ESTADO_MAX) {
      gravar('previa-estado', JSON.parse(s));
      pedirWidget();
    }
  }
  const salvar = () => {
    if (salvando) return; // vários pedidos juntos viram uma gravação só, com o último texto
    salvando = true;
    fila = fila.then(() => guardarEstado()).catch((e) => anotarErro('salvar o estado', e));
  };

  // 1ª vez: recarrega sozinha. De novo em seguida: mostra o motivo com o botão.
  async function recuperar(motivo) {
    segurar++;
    try {
      let porque = motivo;
      abertura.quedas = abertura.quedas.slice(-4).concat([[Date.now() - abertura.ini, motivo]]);
      gravarAbertura();
      if (!tentativas) {
        tentativas = 1;
        try {
          await carregar(telaLeve('Abrindo de novo…'), 3000);
          if (!fechada) await montar();
          return;
        } catch (e) {
          porque = (e && e.message) || String(e);
        }
      }
      if (fechada) return;
      desistiu = true;
      await carregar(telaLeve('O teste não abriu', 'Motivo: ' + porque + '. Se repetir, feche o Scriptable e abra de novo.'), 4000);
    } finally {
      segurar--;
    }
  }
  function tentar() {
    if (!desistiu) return;
    desistiu = false;
    tentativas = 0;
    recuperar('tocou em Tentar de novo').catch((e) => anotarErro('tentar de novo', e));
  }
  async function trocarPelaNova() {
    if (!nova || segurar) return;
    segurar++;
    try {
      fila = fila.then(() => guardarEstado(true)).catch((e) => anotarErro('salvar antes de trocar', e));
      await noMaximo(fila, 3000);
      if (!fechada) await montar();
    } finally {
      segurar--;
    }
  }

  // Pergunta à página se ela está viva: de 1 em 1 s até a primeira resposta boa e depois de 5 em 5 s
  // (o iPhone também mata a página com o app no fundo).
  async function vigiar(aoAbrir) {
    let abriu = false;
    let falhas = 0;
    let boas = 0;
    let semPintar = 0;
    let perguntaFunciona = false;
    let espera = 300;
    while (!fechada) {
      const t0 = Date.now();
      await esperar(espera);
      if (fechada) return;
      if (segurar || desistiu) {
        falhas = 0;
        abriu = false;
        espera = 1000;
        continue;
      }
      const r = await noMaximo(Promise.resolve(wv.evaluateJavaScript(PERGUNTA_VIDA, false)).catch(() => null), 3000);
      const vida = typeof r === 'string' ? r : null;
      if (fechada) return;
      // Trocou de página no meio, ou o iPhone pausou o app (o relógio pulou): não conta.
      if (segurar || desistiu || Date.now() - t0 > espera + 6000) {
        falhas = 0;
        espera = 1000;
        continue;
      }
      if (vida !== null) perguntaFunciona = true;
      const [montou, pintou, estado, erro] = vida === null ? [] : vida.split('|');
      let motivo = null;
      let limite = 3;
      if (vida === null) {
        // Se a pergunta nunca funcionou neste iPhone, vale o aviso que a página mandou.
        if (perguntaFunciona || !avisouViva) motivo = 'a página não respondeu';
      } else if (montou !== '1') {
        motivo = (estado === 'loading' ? 'a página não terminou de carregar' : 'a página ficou vazia') + (erro ? ' (' + erro + ')' : '');
        if (estado === 'loading') limite = 8;
      } else if (!abriu && pintou !== '1' && semPintar < 5) {
        // Montou, mas o iPhone não desenhou: recarrega uma vez; depois só segue.
        semPintar++;
        if (semPintar < 5 || tentativas) {
          espera = 1000;
          continue;
        }
        motivo = 'a página carregou, mas não foi desenhada';
        limite = 1;
      }
      if (motivo) {
        espera = 1000;
        if (++falhas < limite) continue;
        falhas = 0;
        boas = 0;
        abriu = false;
        await recuperar(motivo);
        continue;
      }
      falhas = 0;
      espera = 5000;
      if (++boas >= 3) tentativas = 0; // 15 s bem: a próxima queda ganha outra recarga
      if (!abriu) {
        abriu = true;
        const primeira = !abertura.passos.some((p) => p[0] === 'respondeu');
        anotar(primeira ? 'respondeu' : 'voltou');
        if (nova) avisarNova();
        if (primeira) aoAbrir();
      }
    }
  }
  // Quem abre a versão nova é o toque dele.
  const avisarNova = () => {
    if (!nova || !mostrada || fechada) return;
    Promise.resolve(wv.evaluateJavaScript('window.avisarNovaTT ? window.avisarNovaTT() : 0', false)).catch(() => null);
  };

  wv.shouldAllowRequest = (req) => {
    const url = (req && req.url) || '';
    if (url.indexOf(PONTE) === 0) {
      const p = url.slice(PONTE.length).split(/[/?]/);
      if (p[0] === 'viva') avisouViva = true;
      if (p[0] === 'tentar') tentar();
      if (p[0] === 'nova') trocarPelaNova().catch((e) => recuperar((e && e.message) || String(e)));
      if (p[0] === 'salvar' && mostrada) salvar();
      if (p[0] === 'aviso' && mostrada) fila = fila.then(() => mandarExemplo(p[1])).catch((e) => anotarErro('aviso de exemplo', e));
      return false;
    }
    return !/^[a-z][a-z0-9+.-]*:/i.test(url) || /^(about|applewebdata|data|blob):/i.test(url); // não navega para lugar nenhum
  };

  // Carrega antes de mostrar. Na primeira vez não há o que carregar: mostra um recado e baixa com a janela aberta.
  const primeiraVez = !pagina || !lista(lerItens().itens).length;
  if (primeiraVez) {
    await carregar(telaLeve('Preparando a primeira vez…'), 1500);
  } else {
    await noMaximo(baixando, 1500);
    await montar();
  }
  anotar('carregou');
  const janela = wv.present(true);
  mostrada = true;
  anotar('mostrou');
  if (primeiraVez) {
    segurar++;
    baixando.then(montar).catch((e) => { tentativas = 1; return recuperar((e && e.message) || String(e)); }).then(() => { segurar--; salvar(); });
  } else salvar(); // o que a página salvou ao carregar
  baixando.then(avisarNova);
  vigiar(() => {
    buscarItens();
    const txt = 'agora: ' + textoAbertura(abertura) + (anterior ? '. Antes: ' + anterior : '');
    Promise.resolve(wv.evaluateJavaScript('window.PREVIA_ABERTURA = ' + serializar(txt) + '; 1', false)).catch(() => null);
  }).catch((e) => anotarErro('vigia', e));
  await janela;
  mostrada = false;
  fechada = true;
  // Se a página ainda responder, guarda como ela estava ao fechar: é daí que o widget continua.
  fila = fila.then(() => guardarEstado(true)).catch((e) => anotarErro('salvar ao fechar', e));
  await noMaximo(fila, 2500); // pouco: enquanto isto não termina, abrir de novo encontra o TT ainda rodando
}

// ---------- Widget: o usuário inventado ----------
// Sem rede. A página salva, dentro do estado dela, op.estilo e widget: { value, value24, rap, rap24, estado, proximo, usados: [horas] }.
// Sem isso, valem os números de exemplo abaixo.
const ENTRE_ANUNCIOS = 15 * MIN;
const LIMITE = 60;
function dadosWidget() {
  const salvo = objeto(ler('previa-estado'));
  const d = objeto(salvo.widget);
  const agora = Date.now();
  const tem = numero(d.value) && d.value >= 0;
  const r = {
    value: tem ? d.value : 156990,
    value24: tem && numero(d.value24) ? d.value24 : tem ? 0 : 1240,
    estado: ['on', 'off', 'lim', 'acc', 'nada'].indexOf(d.estado) >= 0 ? d.estado : 'on',
    proximo: numero(d.proximo) && Math.abs(d.proximo - agora) < 30 * DIA ? d.proximo : Math.ceil((agora + 1) / ENTRE_ANUNCIOS) * ENTRE_ANUNCIOS,
    estilo: objeto(salvo.op).estilo,
  };
  if (r.estado !== 'on' && r.estado !== 'lim') return r;
  // A fila falsa andou enquanto o app estava fechado: mesma conta da página (volta, em previa.html).
  const usados = lista(d.usados).filter((t) => numero(t) && Math.abs(t - agora) < 30 * DIA).slice(-LIMITE);
  const vaga = () => (usados.length >= LIMITE ? usados[0] + DIA : 0);
  let sai = r.estado === 'on' ? Math.max(r.proximo, vaga()) : vaga() || r.proximo;
  while (sai <= agora) {
    while (usados.length && usados[0] <= sai - DIA) usados.shift();
    usados.push(sai);
    sai = Math.max(sai + ENTRE_ANUNCIOS, vaga());
  }
  while (usados.length && usados[0] <= agora - DIA) usados.shift();
  r.estado = usados.length >= LIMITE || (r.estado === 'lim' && !usados.length) ? 'lim' : 'on';
  r.proximo = sai;
  return r;
}
const pontos = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
function abreviar(n) {
  if (n < 1e4) return pontos(n);
  const m = n >= 999950;
  return (n / (m ? 1e6 : 1e3)).toFixed(m ? 2 : 1).replace('.', ',') + (m ? 'M' : 'K');
}
function hora(ms) {
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// As cores e letras dos estilos de tt/previa.html (ESTILOS). Estilo que não existe mais: o primeiro.
// letra: [forte, comum]; sem ela, a do iPhone.
const ESTILOS_W = {
  routility: { fundo: '#2b2e34', fila: '#3a3e46', tx: '#ecedf0', sub: '#aeb2bb', v: '#55b4ff', g: '#3ddc68', n: '#ff7b72', w: '#ff9140' },
  bilhete2: { fundo: '#1e1e21', fila: '#2d2d31', tx: '#f4f4f5', sub: '#b1b1b8', v: '#8fb8ff', g: '#3ddc68', n: '#ff7b72', w: '#ff9140', letra: ['AvenirNext-Heavy', 'AvenirNext-DemiBold'] },
  regua: { fundo: '#1c1e21', fila: '#2a2d31', tx: '#f1f3f5', sub: '#b0b5bd', v: '#63d9ea', g: '#3ddc68', n: '#ff7b72', w: '#ff9140', letra: ['DINCondensed-Bold', 'AvenirNextCondensed-DemiBold'] },
  cartas: { fundo: '#252328', fila: '#363339', tx: '#f7f4f8', sub: '#bdb8c2', v: '#7fd0ff', g: '#3ddc68', n: '#ff7d5e', w: '#ff9140', letra: ['Futura-CondensedExtraBold', 'GillSans-SemiBold'] },
  conversa: { fundo: '#1d1d22', fila: '#313139', tx: '#f5f4fa', sub: '#b4b3bf', v: '#8fd0ff', g: '#3ddc68', n: '#ff7b72', w: '#ff9140', letra: ['ArialRoundedMTBold', 'AvenirNext-DemiBold'] },
};
// Os mesmos textos da prévia do widget na página. Sem o segundo texto, entra o contador.
const FILA_W = {
  on: ['Próximo anúncio'],
  lim: ['Limite, volta em'],
  acc: ['Anúncios pararam', 'Conectar'],
  nada: ['Anúncios parados', 'Fila vazia'],
  off: ['Anúncios', 'Desligados'],
};

// Desenho: guia-trade/redesign-sistema.md, "Widget". O value em cima; a fila embaixo, em outro cinza.
function montarWidget() {
  const d = dadosWidget();
  const e = Object.prototype.hasOwnProperty.call(ESTILOS_W, d.estilo) ? ESTILOS_W[d.estilo] : ESTILOS_W.routility;
  const fila = FILA_W[d.estado];
  const conta = d.estado === 'on' || d.estado === 'lim';
  const w = new ListWidget();
  // O pequeno só tem um toque: vai para Anúncios quando a fila pede atenção.
  w.url = enderecoTT() + '?tela=' + (d.estado === 'on' ? 'agora' : 'anuncios');
  w.refreshAfterDate = new Date(conta ? Math.min(d.proximo + 5000, Date.now() + 30 * MIN) : Date.now() + 30 * MIN);
  if (config.runsInAccessoryWidget) {
    w.addText('Teste: ' + (d.estado === 'acc' ? 'anúncios pararam' : 'Value ' + abreviar(d.value)));
    return w;
  }
  const medio = config.widgetFamily === 'medium';
  w.setPadding(0, 0, 0, 0);

  const vestir = (t, tamanho, cor, forte) => {
    t.font = e.letra ? new Font(e.letra[forte ? 0 : 1], tamanho) : forte ? Font.heavySystemFont(tamanho) : Font.mediumSystemFont(tamanho);
    t.textColor = new Color(cor);
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.6;
  };
  const texto = (pai, s, tamanho, cor, forte) => vestir(pai.addText(s), tamanho, cor, forte);
  // O espaço no fim estica a linha até a borda.
  const linha = (pai, s, tamanho, cor, forte) => {
    const l = pai.addStack();
    texto(l, s, tamanho, cor, forte);
    l.addSpacer();
  };
  // O contador corre sozinho; se faltar, fica a hora. Ele já ocupa a linha toda.
  const contador = (pai, tamanho, cor) => {
    let t = null;
    try {
      t = pai.addDate(new Date(d.proximo));
      t.applyTimerStyle();
      vestir(t, tamanho, cor, true);
    } catch (erro) {
      if (!t) linha(pai, hora(d.proximo), tamanho, cor, true);
    }
  };
  const coluna = (pai, cor) => {
    const c = pai.addStack();
    c.layoutVertically();
    c.backgroundColor = new Color(cor);
    return c;
  };
  const parteValue = (c) => {
    const topo = c.addStack();
    texto(topo, 'Value', 13, e.tx, true);
    topo.addSpacer();
    texto(topo, 'Teste', 12, e.sub);
    linha(c, abreviar(d.value), 34, e.v, true);
    const n = Math.round(d.value24);
    const s = Math.abs(n) >= 1e6 ? abreviar(Math.abs(n)) : pontos(Math.abs(n));
    linha(c, (n ? (n > 0 ? '+' : '−') + s : 'Igual') + ' em 24 h', 13, n > 0 ? e.g : n < 0 ? e.n : e.sub);
  };
  const parteFila = (c, tamanho) => {
    linha(c, fila[0], 13, e.sub);
    if (fila[1]) linha(c, fila[1], tamanho, d.estado === 'off' ? e.tx : e.w, true);
    else contador(c, tamanho, e.tx);
  };

  if (medio) {
    w.backgroundColor = new Color(e.fila);
    const dois = w.addStack();
    const a = coluna(dois, e.fundo);
    a.setPadding(14, 16, 14, 14);
    a.url = enderecoTT() + '?tela=agora';
    parteValue(a);
    a.addSpacer();
    const b = coluna(dois, e.fila);
    b.setPadding(14, 16, 14, 14);
    b.url = enderecoTT() + '?tela=anuncios';
    parteFila(b, 28);
    linha(b, conta ? 'às ' + hora(d.proximo) : d.estado === 'off' ? 'Toque para ligar' : 'Toque para ver', 13, e.tx);
    b.addSpacer();
    return w;
  }

  w.backgroundColor = new Color(e.fundo);
  const cima = coluna(w, e.fundo);
  cima.setPadding(13, 14, 4, 14);
  parteValue(cima);
  w.addSpacer();
  const pe = coluna(w, e.fila);
  pe.setPadding(8, 14, 11, 14);
  parteFila(pe, 21);
  return w;
}

// Nunca em branco: se o desenho falhar, sai um texto simples.
function widgetSeguro() {
  try {
    return montarWidget();
  } catch (e) {
    anotarErro('widget', e);
    const w = new ListWidget();
    w.backgroundColor = new Color('#2b2e34');
    w.url = enderecoTT();
    const t = w.addText('Teste. Value 157,0K');
    t.textColor = new Color('#ffffff');
    return w;
  }
}

// O Scriptable não promete redesenhar com o app aberto: é só um pedido, e a página avisa que pode demorar.
let widgetVisto = '';
function pedirWidget() {
  const s = objeto(ler('previa-estado'));
  const x = objeto(s.widget);
  const agora = JSON.stringify([objeto(s.op).estilo, x.value, x.value24, x.estado, lista(x.usados).length]);
  if (agora === widgetVisto) return;
  widgetVisto = agora;
  Script.setWidget(widgetSeguro());
}

async function executar(ctx) {
  if (ctx.origem && ctx.origem !== 'widget') return; // automação antiga ainda ligada no iPhone: sai sem fazer nada
  DIR = ctx.dir;
  if (!ctx.origem) return abrirTela(ctx);
  Script.setWidget(widgetSeguro());
}

module.exports = { executar };
