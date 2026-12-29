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
function moldura(PONTE, FOTOS, CATALOGO, ESTADO, MAX, EXEMPLOS, TELA) {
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
  window.PREVIA_TELA = TELA; // 'agora', 'anuncios' ou null: de onde veio o toque no widget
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

function telaPedida() {
  const t = objeto(args.queryParameters).tela;
  return t === 'agora' || t === 'anuncios' ? t : null;
}

// A política fecha a rede da página, menos as fotos públicas.
function montarPrevia(pagina) {
  const s = lerItens();
  const itens = lista(s.itens);
  const fotos = {};
  for (const i of itens) if (FOTO_BOA.test(objeto(s.fotos)[i.id])) fotos[i.nome] = s.fotos[i.id];
  const politica = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; frame-src " + PONTE + '; img-src data: blob: https://*.rbxcdn.com';
  const topo = '<meta http-equiv="Content-Security-Policy" content="' + politica + '">' +
    '<script>(' + moldura.toString() + ')(' + [PONTE, fotos, itens.length ? itens : null, ler('previa-estado'), PREVIA_ESTADO_MAX, Object.keys(EXEMPLOS), telaPedida()].map(serializar).join(',') + ');</script>';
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
  mostrada = false;
  // Se a página ainda responder, guarda como ela estava ao fechar: é daí que o widget continua.
  fila = fila.then(() => guardarEstado(true)).catch((e) => anotarErro('salvar ao fechar', e));
  await noMaximo(Promise.all([fila, itens]), 8000); // termina de gravar o que faltou
}

// ---------- Widget: o usuário inventado ----------
// Sem rede. A página salva, dentro do estado dela, op.estilo e widget: { rap, rap24, estado, proximo, usados: [horas] }.
// Sem isso, valem os números de exemplo abaixo.
const ENTRE_ANUNCIOS = 15 * MIN;
const LIMITE = 60;
const numero = (x) => typeof x === 'number' && isFinite(x);
function dadosWidget() {
  const salvo = objeto(ler('previa-estado'));
  const d = objeto(salvo.widget);
  const agora = Date.now();
  const r = {
    rap: numero(d.rap) && d.rap >= 0 ? d.rap : 128400,
    rap24: numero(d.rap24) ? d.rap24 : 1.4,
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
function abreviar(n) {
  if (n < 1e4) return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
  const m = n >= 999950;
  return (n / (m ? 1e6 : 1e3)).toFixed(m ? 2 : 1).replace('.', ',') + (m ? 'M' : 'K');
}
function hora(ms) {
  const d = new Date(ms);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// As cores e letras dos estilos de tt/previa.html (ESTILOS). escuro: a cor vai no texto, não no fundo.
const FUTURA = ['Futura-Bold', 'AvenirNext-DemiBold'];
const ESTILOS_W = {
  largo2: { cab: '#34343d', bloco: '#17171b', g: '#12e07f', w: '#ff7f33', h: '#a78bff', r: '#5b9dff', letra: FUTURA },
  largo2n: { cab: '#26262b', bloco: '#111113', g: '#3ddc97', w: '#ff8f4a', h: '#bda7ff', r: '#7fa6ff', letra: FUTURA, escuro: true },
  largo: { cab: '#19191d', bloco: '#19191d', g: '#12e07f', w: '#ff7421', h: '#a78bff', r: '#4d94ff', letra: FUTURA },
  cartaz: { cheio: true, bloco: '#1c1c1c', g: '#3ddc97', w: '#ff8f4a', h: '#bda7ff', r: '#7fa6ff', letra: ['AvenirNextCondensed-Heavy', 'AvenirNextCondensed-DemiBold'] },
  noite: { cab: '#141416', bloco: '#141416', g: '#3ddc97', w: '#ff8f4a', h: '#bda7ff', r: '#7fa6ff', letra: ['HelveticaNeue-CondensedBlack', 'HelveticaNeue-Medium'], escuro: true },
  // Os quatro abaixo usam a montagem do Cartaz. fundo e tinta: a parte do RAP. numCor: o número leva a cor do estado.
  // filaCor: a parte da fila fica neutra e só o número leva a cor. meio: tudo no centro. risco: linha entre as partes.
  vitrine: { cheio: true, fundo: '#000000', tinta: '#ffffff', numCor: true, filaCor: true, meio: true, luz: true, tam: 40, bloco: '#1a1a1d', w: '#ff8f4a', h: '#bda7ff', r: '#7fa6ff', letra: ['Didot-Bold', 'AvenirNext-DemiBold'] },
  placar: { cheio: true, fundo: '#0e1114', tinta: '#ffffff', numCor: true, filaCor: true, led: true, risco: '#39424c', tam: 38, bloco: '#0e1114', w: '#ff8f4a', h: '#bda7ff', r: '#7fa6ff', letra: ['DINAlternate-Bold', 'DINAlternate-Bold'] },
  bilhete: { cheio: true, fundo: '#e9e9ed', tinta: '#111111', tira: true, tintaFila: '#111111', risco: '#000000', tam: 36, bloco: '#bdbdc6', w: '#ff8f4a', h: '#bda7ff', r: '#7fa6ff', letra: ['AmericanTypewriter-Bold', 'AmericanTypewriter-Bold'] },
  balanca: { cheio: true, fundo: '#000000', tinta: '#ffffff', numCor: true, meio: true, base: true, redonda: true, tam: 40, bloco: '#2e2e33', w: '#ff8f4a', h: '#bda7ff', r: '#7fa6ff' },
};
ESTILOS_W.cartaz2 = ESTILOS_W.cartaz; // o Cartaz novo e o original usam o mesmo widget

// Número de painel do Placar: sete traços por algarismo, os mesmos pontos de TR7 em previa.html. Os apagados ficam de leve.
const TRACOS = {
  a: [3.2, 1, 16.8, 1, 13.6, 4.6, 6.4, 4.6],
  b: [18, 2.2, 14.6, 5.8, 14.6, 14.8, 18, 17],
  c: [18, 19, 14.6, 21.2, 14.6, 30.2, 18, 33.8],
  d: [6.4, 31.4, 13.6, 31.4, 16.8, 35, 3.2, 35],
  e: [2, 19, 5.4, 21.2, 5.4, 30.2, 2, 33.8],
  f: [2, 2.2, 5.4, 5.8, 5.4, 14.8, 2, 17],
  g: [5, 16.2, 15, 16.2, 17, 18, 15, 19.8, 5, 19.8, 3, 18],
};
const ACESOS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function painel(s, altura, cor) {
  const k = altura / 40;
  const largura = s.split('').reduce((x, c) => x + (/\d/.test(c) ? 23 : 6), 0) * k;
  const dc = new DrawContext();
  dc.size = new Size(largura, altura);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const forma = (x, p, alfa) => {
    const caminho = new Path();
    caminho.move(new Point((x + p[0]) * k, p[1] * k));
    for (let i = 2; i < p.length; i += 2) caminho.addLine(new Point((x + p[i]) * k, p[i + 1] * k));
    caminho.closeSubpath();
    dc.addPath(caminho);
    dc.setFillColor(new Color(cor, alfa));
    dc.fillPath();
  };
  let x = 0;
  for (const c of s) {
    if (/\d/.test(c)) {
      for (const t in TRACOS) forma(x, TRACOS[t], ACESOS[c].indexOf(t) >= 0 ? 1 : 0.13);
      x += 23;
    } else {
      forma(x, c === ',' ? [0, 31, 4, 31, 4, 35, 2, 39, 0, 39, 1, 35] : [0, 31, 4, 31, 4, 35, 0, 35], 1);
      x += 6;
    }
  }
  return { imagem: dc.getImage(), tamanho: new Size(largura, altura) };
}
// Os mesmos textos da prévia do widget na página. Sem o terceiro texto, entra o contador.
const FILA_W = {
  on: ['g', 'Próximo anúncio'],
  lim: ['h', 'Limite de 60, volta em'],
  acc: ['w', 'Anúncios pararam', 'Conectar'],
  nada: ['w', 'Anúncios parados', 'Fila vazia'],
  off: ['', 'Anúncios', 'Desligados'],
};

// Desenho: guia-trade/redesign-sistema.md, "Widget".
function montarWidget() {
  const d = dadosWidget();
  const e = Object.prototype.hasOwnProperty.call(ESTILOS_W, d.estilo) ? ESTILOS_W[d.estilo] : ESTILOS_W.cartaz;
  const fila = FILA_W[d.estado];
  const conta = d.estado === 'on' || d.estado === 'lim';
  const variacao = (d.rap24 > 0 ? '+' : d.rap24 < 0 ? '−' : '') + Math.abs(d.rap24).toFixed(1).replace('.', ',') + '%';
  const w = new ListWidget();
  // O pequeno só tem um toque: vai para Anúncios quando a fila pede atenção.
  w.url = enderecoTT() + '?tela=' + (d.estado === 'on' ? 'agora' : 'anuncios');
  w.refreshAfterDate = new Date(conta ? Math.min(d.proximo + 5000, Date.now() + 30 * MIN) : Date.now() + 30 * MIN);
  if (config.runsInAccessoryWidget) {
    w.addText('Teste: ' + (d.estado === 'acc' ? 'anúncios pararam' : 'RAP ' + abreviar(d.rap)));
    return w;
  }
  const medio = config.widgetFamily === 'medium';
  w.setPadding(0, 0, 0, 0);

  const vestir = (t, tamanho, cor, forte) => {
    t.font = e.redonda ? (forte ? Font.heavyRoundedSystemFont(tamanho) : Font.semiboldRoundedSystemFont(tamanho)) : new Font(e.letra[forte ? 0 : 1], tamanho);
    t.textColor = new Color(cor);
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.6;
  };
  const texto = (pai, s, tamanho, cor, forte) => vestir(pai.addText(s), tamanho, cor, forte);
  // O contador corre sozinho; se faltar, fica a hora.
  const contador = (pai, tamanho, cor) => {
    let t = null;
    try {
      t = pai.addDate(new Date(d.proximo));
      t.applyTimerStyle();
      vestir(t, tamanho, cor, true);
      if (e.meio) t.centerAlignText();
    } catch (erro) {
      if (!t) texto(pai, hora(d.proximo), tamanho, cor, true);
    }
  };
  // De lado a lado: o espaço no fim da linha estica até a borda.
  const faixa = (cor, topo, base) => {
    const linha = w.addStack();
    linha.backgroundColor = new Color(cor);
    linha.setPadding(topo, 12, base, 12);
    linha.centerAlignContent();
    return linha;
  };
  const costura = (cor) => {
    const s = w.addStack();
    s.backgroundColor = new Color(cor || '#000000');
    s.size = new Size(0, 2);
    s.addSpacer();
  };
  const coluna = (pai) => {
    const c = pai.addStack();
    c.layoutVertically();
    return c;
  };
  const mostrarFila = (c, titulo, forte) => {
    texto(c, fila[1], 12, titulo);
    if (fila[2]) texto(c, fila[2], medio ? 24 : 19, forte, true);
    else contador(c, medio ? 24 : 19, forte);
  };

  // Cartaz: campos de cor inteiros e um número grande. Com a fila parada, o laranja toma tudo.
  if (e.cheio) {
    const preto = '#000000';
    const parou = d.estado === 'acc';
    const corEstado = parou || d.estado === 'nada' ? e.w : d.estado === 'lim' ? e.h : '';
    const corFila = (!e.filaCor && corEstado) || e.bloco;
    const letraFila = corFila === e.bloco ? e.tintaFila || '#ffffff' : preto;
    const numFila = (e.filaCor && corEstado) || letraFila;
    const tinta = e.tinta || preto;
    const corRap = parou ? e.w : e.r; // a cor do campo, da tira ou do número, conforme o estilo
    const numRap = e.numCor ? corRap : tinta;
    const lados = e.tira ? 14 : 0; // com a tira do Bilhete, a margem vai em cada linha e não no campo
    // O espaço no fim estica o campo até a borda.
    const linha = (pai, s, tamanho, cor, forte, margem) => {
      const l = pai.addStack();
      if (margem) l.setPadding(0, margem, 0, margem);
      if (e.meio) l.addSpacer();
      texto(l, s, tamanho, cor, forte);
      l.addSpacer();
    };
    // O contador já ocupa a linha toda; com espaço ao lado, encolheria.
    const grandeFila = (pai, tamanho, tamanhoTexto) => (fila[2] ? linha(pai, fila[2], tamanhoTexto, numFila, true) : contador(pai, tamanho, numFila));
    const topoRap = (c, titulo) => {
      const t = c.addStack();
      if (e.tira) {
        t.backgroundColor = new Color(corRap);
        t.setPadding(9, 14, 5, 14);
      }
      if (titulo) texto(t, titulo, 15, tinta);
      t.addSpacer();
      texto(t, 'Teste', 15, tinta);
    };
    const numeroRap = (c) => {
      const s = abreviar(d.rap);
      let p = null;
      if (e.led) {
        try {
          p = painel(s.replace(/[KM]$/, ''), e.tam, numRap);
        } catch (erro) {
          anotarErro('painel do widget', erro);
        }
      }
      if (!p) return linha(c, s, e.tam || 44, numRap, true, lados);
      const l = c.addStack();
      l.bottomAlignContent();
      l.addImage(p.imagem).imageSize = p.tamanho;
      if (/[KM]$/.test(s)) texto(l, s.slice(-1), 32, numRap, true);
      l.addSpacer();
    };
    const campoRap = (c) => {
      topoRap(c, 'RAP');
      numeroRap(c);
      linha(c, variacao + ' em 24 h', 15, tinta, false, lados);
    };
    // Vitrine: a luz desce do alto na cor do estado.
    const acender = (c) => {
      if (!e.luz) return;
      const luz = new LinearGradient();
      luz.colors = [new Color(corRap, 0.35), new Color(corRap, 0)];
      luz.locations = [0, 1];
      c.backgroundGradient = luz;
    };
    if (medio) {
      w.backgroundColor = new Color(corFila);
      const dois = w.addStack();
      const lado = (cor, tela, tira) => {
        const c = coluna(dois);
        c.backgroundColor = new Color(cor);
        if (tira) c.setPadding(0, 0, 10, 0);
        else c.setPadding(10, 14, 10, 14);
        c.url = enderecoTT() + '?tela=' + tela;
        if (!tira) c.addSpacer();
        return c;
      };
      const a = lado(e.fundo || e.r, 'agora', e.tira);
      acender(a);
      campoRap(a);
      a.addSpacer();
      if (e.risco) {
        const r = coluna(dois);
        r.backgroundColor = new Color(e.risco);
        r.size = new Size(2, 0);
        r.addSpacer();
      }
      const b = lado(corFila, 'anuncios');
      linha(b, fila[1], 15, letraFila);
      grandeFila(b, 44, 30);
      linha(b, conta ? 'às ' + hora(d.proximo) : d.estado === 'off' ? 'Toque para ligar' : 'Toque para ver', 15, letraFila);
      b.addSpacer();
      return w;
    }
    w.backgroundColor = new Color(e.fundo || corRap);
    const cima = coluna(w);
    if (!e.tira) cima.setPadding(12, 14, 0, 14);
    acender(cima);
    if (parou) {
      const grande = e.tam ? 26 : 30;
      topoRap(cima, '');
      linha(cima, 'Anúncios', grande, numRap, true, lados);
      linha(cima, 'pararam', grande, numRap, true, lados);
    } else campoRap(cima);
    w.addSpacer();
    costura(e.luz ? corRap : e.risco);
    const pe = coluna(w);
    pe.backgroundColor = new Color(corFila);
    if (e.base) pe.cornerRadius = 22; // a base arredondada da Balança
    pe.setPadding(7, 14, 11, 14);
    linha(pe, parou ? 'Toque para' : fila[1], 14, letraFila);
    grandeFila(pe, 24, 24);
    return w;
  }

  const cab = faixa(e.cab, 8, 6);
  texto(cab, medio ? 'nico_trades' : 'RAP', 13, '#ffffff', true);
  cab.addSpacer();
  texto(cab, 'Teste', 11, '#d6d6dd');
  costura();

  if (medio) {
    w.backgroundColor = new Color(e.bloco);
    w.addSpacer();
    const meio = w.addStack();
    meio.setPadding(0, 12, 0, 12);
    const a = coluna(meio);
    a.url = enderecoTT() + '?tela=agora';
    texto(a, 'RAP', 12, '#b9b9c2');
    texto(a, abreviar(d.rap), 32, e.r, true);
    texto(a, 'Em 24 h ' + variacao, 13, '#ffffff');
    meio.addSpacer();
    const b = coluna(meio);
    b.url = enderecoTT() + '?tela=anuncios';
    if (conta) b.size = new Size(146, 0); // o contador ocupa todo o espaço que acha: sem isto, espremeria o RAP
    mostrarFila(b, '#b9b9c2', e[fila[0]] || '#ffffff');
    texto(b, conta ? 'Às ' + hora(d.proximo) : d.estado === 'off' ? 'Toque para ligar' : 'Toque para ver', 13, '#ffffff');
    w.addSpacer();
    return w;
  }

  w.backgroundColor = new Color(e.escuro ? e.bloco : e.r);
  w.addSpacer();
  const meio = w.addStack();
  meio.setPadding(0, 12, 0, 12);
  const a = coluna(meio);
  texto(a, abreviar(d.rap), 32, e.escuro ? e.r : '#000000', true);
  texto(a, 'Em 24 h ' + variacao, 13, e.escuro ? '#ffffff' : '#000000');
  meio.addSpacer();
  w.addSpacer();
  costura();
  const cor = e[fila[0]];
  const cheia = cor && !e.escuro;
  const baixo = faixa(cheia ? cor : e.bloco, 7, 10);
  mostrarFila(coluna(baixo), cheia ? '#000000' : '#b9b9c2', cheia ? '#000000' : cor || '#ffffff');
  baixo.addSpacer();
  return w;
}

// Nunca em branco: se o desenho falhar, sai um texto simples.
function widgetSeguro() {
  try {
    return montarWidget();
  } catch (e) {
    anotarErro('widget', e);
    const w = new ListWidget();
    w.backgroundColor = new Color('#17171b');
    w.url = enderecoTT();
    const t = w.addText('Teste. RAP 128,4K');
    t.textColor = new Color('#ffffff');
    return w;
  }
}

// O Scriptable não promete redesenhar com o app aberto: é só um pedido, e a página avisa que pode demorar.
let widgetVisto = '';
function pedirWidget() {
  const s = objeto(ler('previa-estado'));
  const x = objeto(s.widget);
  const agora = JSON.stringify([objeto(s.op).estilo, x.rap, x.rap24, x.estado, lista(x.usados).length]);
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
