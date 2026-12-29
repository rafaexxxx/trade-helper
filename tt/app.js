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
  overpay: ['Quer só o seu Silverthorn Antlers', 'Você recebe Radioactive Beast Mode + Sapphire Gaze. Ganho: +900 (+10,0%). Exemplo.'],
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

// Sem internet ou com a nova quebrada, vale a cópia; sem cópia, dá erro.
async function obterPrevia(ctx) {
  const arq = fm.joinPath(DIR, 'previa.html');
  const copia = fm.fileExists(arq) ? fm.readString(arq) : '';
  const temCopia = previaBoa(copia);
  const sha = SHA.test(ctx.sha) ? ctx.sha : 'trade-test';
  if (temCopia && sha === objeto(ler('previa')).sha) return copia;
  try {
    const r = await baixar(PREVIA_URL + sha + '/tt/previa.html', temCopia ? 6 : 20);
    if (r.status !== 200) throw new Error('o GitHub respondeu HTTP ' + r.status);
    if (!previaBoa(r.texto)) throw new Error('a página veio incompleta');
    const tmp = fm.joinPath(DIR, 'previa-nova.html');
    fm.writeString(tmp, r.texto);
    // A versão sai antes e volta por último: parou no meio, a próxima vez baixa de novo.
    gravar('previa', {});
    if (fm.fileExists(arq)) fm.remove(arq);
    fm.move(tmp, arq);
    gravar('previa', { sha, em: Date.now() });
    return r.texto;
  } catch (e) {
    if (!temCopia) throw new Error('Não deu para baixar o app novo: ' + ((e && e.message) || e));
    anotarErro('app novo', e);
    return copia;
  }
}

// Roda DENTRO da página (injetada por toString), antes dos scripts dela.
function moldura(PONTE, FOTOS, CATALOGO, ESTADO, MAX, EXEMPLOS) {
  var seq = 0;
  var toque = 0;
  // Só dois pedidos existem: 'salvar' (o TT vem buscar o texto) e 'aviso' (o exemplo).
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
}

// A política fecha a rede da página, menos as fotos públicas.
function montarPrevia(pagina) {
  const s = lerItens();
  const itens = lista(s.itens);
  const fotos = {};
  for (const i of itens) if (FOTO_BOA.test(objeto(s.fotos)[i.id])) fotos[i.nome] = s.fotos[i.id];
  const politica = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; frame-src " + PONTE + '; img-src data: blob: https://*.rbxcdn.com';
  const topo = '<meta http-equiv="Content-Security-Policy" content="' + politica + '">' +
    '<script>(' + moldura.toString() + ')(' + [PONTE, fotos, itens.length ? itens : null, ler('previa-estado'), PREVIA_ESTADO_MAX, Object.keys(EXEMPLOS)].map(serializar).join(',') + ');</script>';
  return pagina.replace(/<head(\s[^>]*)?>/i, (m) => m + topo);
}

async function abrirTela(ctx) {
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
  // Com cópia, abre com ela e a atualização vale na próxima abertura. Sem cópia, espera um pouco.
  const itens = atualizarItens().catch((e) => anotarErro('itens', e));
  const pagina = await obterPrevia(ctx);
  if (!lista(lerItens().itens).length) await noMaximo(itens, 15000);

  const wv = new WebView();
  let salvando = false;
  // O texto vem por aqui, e não pelo endereço do pedido, que tem limite de tamanho.
  async function guardarEstado() {
    salvando = false;
    const s = await noMaximo(Promise.resolve(wv.evaluateJavaScript('window.__estadoTT || ""', false)).catch(() => null), 2000);
    if (typeof s === 'string' && s && s.length <= PREVIA_ESTADO_MAX) gravar('previa-estado', JSON.parse(s));
  }
  const salvar = () => {
    if (salvando) return; // vários pedidos juntos viram uma gravação só, com o último texto
    salvando = true;
    fila = fila.then(guardarEstado).catch((e) => anotarErro('salvar o estado', e));
  };

  let mostrada = false; // nada de evaluateJavaScript antes do present
  wv.shouldAllowRequest = (req) => {
    const url = (req && req.url) || '';
    if (url.indexOf(PONTE) === 0) {
      const p = url.slice(PONTE.length).split(/[/?]/);
      if (p[0] === 'salvar' && mostrada) salvar();
      if (p[0] === 'aviso' && mostrada) fila = fila.then(() => mandarExemplo(p[1])).catch((e) => anotarErro('aviso de exemplo', e));
      return false;
    }
    return !/^[a-z][a-z0-9+.-]*:/i.test(url) || /^(about|applewebdata|data|blob):/i.test(url); // não navega para lugar nenhum
  };
  // Foto lenta não segura a tela.
  await noMaximo(Promise.resolve(wv.loadHTML(montarPrevia(pagina))).catch((e) => anotarErro('loadHTML', e)), 4000);
  const tela = wv.present(true);
  mostrada = true;
  salvar(); // o que a página salvou ao carregar
  await tela;
  await noMaximo(Promise.all([fila, itens]), 8000); // termina de gravar o que faltou
}

// ---------- Widget: o usuário inventado ----------
// Sem rede. A página pode salvar, dentro do estado dela, widget: { rap, rap24, estado, proximo }. Sem isso, valem os números abaixo.
const ENTRE_ANUNCIOS = 15 * MIN;
function dadosWidget() {
  const d = objeto(objeto(ler('previa-estado')).widget);
  const agora = Date.now();
  let proximo = Number(d.proximo);
  if (!(proximo > 0) || proximo - agora > DIA) proximo = Math.ceil(agora / ENTRE_ANUNCIOS) * ENTRE_ANUNCIOS;
  if (proximo <= agora) proximo += Math.ceil((agora - proximo + 1) / ENTRE_ANUNCIOS) * ENTRE_ANUNCIOS;
  return {
    rap: Number(d.rap) > 0 ? Number(d.rap) : 128400,
    rap24: typeof d.rap24 === 'number' && isFinite(d.rap24) ? d.rap24 : 1.4,
    estado: ['on', 'off', 'lim', 'acc', 'nada'].indexOf(d.estado) >= 0 ? d.estado : 'on',
    proximo,
  };
}
function abreviar(n) {
  if (n < 1000) return String(Math.round(n));
  const m = n >= 999950;
  const v = n / (m ? 1e6 : 1e3);
  return v.toFixed(1).replace('.', ',') + (m ? 'M' : 'K');
}
function hora(ms) {
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// Desenho: guia-trade/redesign-sistema.md, "Widget pequeno".
function montarWidget() {
  const d = dadosWidget();
  const w = new ListWidget();
  w.url = enderecoTT();
  w.refreshAfterDate = new Date(d.estado === 'on' ? d.proximo + 5000 : Date.now() + 30 * MIN);
  const variacao = (d.rap24 > 0 ? '+' : d.rap24 < 0 ? '−' : '') + Math.abs(d.rap24).toFixed(1).replace('.', ',') + '%';
  const parou = d.estado === 'acc';
  if (config.runsInAccessoryWidget) {
    w.addText('Teste: ' + (parou ? 'anúncios pararam' : 'RAP ' + abreviar(d.rap)));
    return w;
  }
  const faixa = parou ? ['#ff8f4a', '#000000', 'Teste. Toque para', 'conectar']
    : d.estado === 'lim' ? ['#bda7ff', '#000000', 'Limite de 60', 'Continua sozinho']
      : d.estado === 'on' ? ['#1c1c1c', '#ffffff', 'Próximo anúncio', hora(d.proximo)]
        : ['#1c1c1c', '#ffffff', 'Anúncios', d.estado === 'nada' ? 'Nenhum pronto' : 'Desligados'];
  w.backgroundColor = new Color(parou ? '#ff8f4a' : '#7fa6ff');
  w.setPadding(0, 0, 0, 0);
  const texto = (pai, s, tamanho, cor, linhas) => {
    const t = pai.addText(s);
    t.font = new Font(tamanho > 16 ? 'AvenirNextCondensed-Heavy' : 'AvenirNextCondensed-DemiBold', tamanho);
    t.textColor = new Color(cor);
    t.lineLimit = linhas || 1;
    t.minimumScaleFactor = 0.6;
  };
  // Um campo de cor de lado a lado: o espaço no fim da linha estica até a borda.
  const campo = (topo, base) => {
    const linha = w.addStack();
    linha.setPadding(topo, 14, base, 14);
    const c = linha.addStack();
    c.layoutVertically();
    linha.addSpacer();
    return { linha, c };
  };
  const cima = campo(14, 0).c;
  if (parou) texto(cima, 'Anúncios pararam', 36, '#000000', 2);
  else {
    texto(cima, 'Teste. RAP, ' + variacao, 16, '#000000');
    texto(cima, abreviar(d.rap), 52, '#000000');
  }
  w.addSpacer();
  const baixo = campo(8, 14);
  baixo.linha.backgroundColor = new Color(faixa[0]);
  texto(baixo.c, faixa[2], 16, faixa[1]);
  texto(baixo.c, faixa[3], 16, faixa[1]);
  return w;
}

async function executar(ctx) {
  if (ctx.origem && ctx.origem !== 'widget') return; // automação antiga ainda ligada no iPhone: sai sem fazer nada
  DIR = ctx.dir;
  if (!ctx.origem) return abrirTela(ctx);
  Script.setWidget(montarWidget());
}

module.exports = { executar };
