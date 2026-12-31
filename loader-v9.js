// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-green; icon-glyph: chart-line;

/*
 * Trade Helper v9 (TESTE) — LOADER
 * ---------------------------------------------------------------
 * Cópia do loader.js para testar a branch v9 ao lado do app normal. Cole UMA vez
 * num script novo do Scriptable (nome sugerido: "Trade Helper v9").
 * Só mudam 3 coisas: BRANCH, a pasta (DIR_BASE) e as notificações desligadas (GLOBAIS).
 * Este arquivo NÃO se atualiza sozinho: mudou aqui, cole de novo no iPhone.
 *
 * Repositório: https://github.com/rafaexxxx/trade-helper
 * Somente leitura: não usa login, cookie nem envia trades.
 */

// ===== Ajustes do loader =====
// true = pergunta o username de novo (rode uma vez e volte para false)
const TROCAR_USERNAME = false;
// =============================

const REPO = 'rafaexxxx/trade-helper';
const BRANCH = 'v9';
// v2 (16/12): guarda a última versão que abriu (codigo_anterior/) e volta para
// ela se a nova falhar antes da tela abrir; o widget não baixa código novo.
// v3 (28/12): abre NA HORA com o código salvo e baixa o novo por trás, com a tela já
// aberta (vale na próxima abertura). Antes baixava tudo antes de abrir: com internet
// fraca a tela ficava preta.
const LOADER_VERSAO = 3;
const INICIO = Date.now();

const fm = FileManager.local();
const DIR_BASE = fm.joinPath(fm.libraryDirectory(), 'trade-helper-v9');
const DIR_CODIGO = fm.joinPath(DIR_BASE, 'codigo');
// O download por trás grava na pasta que NÃO está em uso (codigo/ ou codigo_b/) e só no fim
// aponta o codigo.json (meta.pasta) para ela: se o app fechar no meio, a versão salva
// continua inteira.
const PASTA_B = 'codigo_b';
const DIR_DADOS = fm.joinPath(DIR_BASE, 'dados');
const ARQ_META = fm.joinPath(DIR_BASE, 'codigo.json');
// Cópia da última versão que chegou a abrir a tela (ou montar o widget)
const DIR_ANTERIOR = fm.joinPath(DIR_BASE, 'codigo_anterior');
const ARQ_META_ANT = fm.joinPath(DIR_BASE, 'codigo_anterior.json');
// Existe só enquanto uma versão tenta abrir. Se ainda está aqui na abertura seguinte,
// aquela versão não chegou a mostrar a tela.
const ARQ_TENTANDO = fm.joinPath(DIR_BASE, 'tentando.json');

function garantirPasta(p) {
  if (!fm.fileExists(p)) fm.createDirectory(p, true);
}

async function baixar(url, comoJSON) {
  const r = new Request(url);
  r.timeoutInterval = 20;
  r.headers = { Accept: comoJSON ? 'application/json' : 'text/plain' };
  const texto = await r.loadString();
  const status = r.response ? r.response.statusCode : 0;
  if (status !== 200) throw new Error('HTTP ' + status + ' em ' + url);
  return comoJSON ? JSON.parse(texto) : texto;
}

function lerJSON(p) {
  try {
    return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null;
  } catch (e) {
    return null;
  }
}

function lerMeta() {
  return lerJSON(ARQ_META);
}

function caminhoLocal(arq, dir) {
  return fm.joinPath(dir || DIR_CODIGO, arq.replace(/\//g, '__'));
}

function pastaDe(meta) {
  return meta && meta.pasta === PASTA_B ? fm.joinPath(DIR_BASE, PASTA_B) : DIR_CODIGO;
}

// Copia a versão que acabou de abrir para codigo_anterior/. O .json da cópia é
// apagado antes e gravado por último: se parar no meio, não há cópia pela metade.
function guardarComoBoa(meta) {
  try {
    const ant = lerJSON(ARQ_META_ANT);
    if (ant && ant.sha === meta.sha) return;
    if (fm.fileExists(ARQ_META_ANT)) fm.remove(ARQ_META_ANT);
    if (fm.fileExists(DIR_ANTERIOR)) fm.remove(DIR_ANTERIOR);
    garantirPasta(DIR_ANTERIOR);
    for (const arq of meta.arquivos || []) {
      const p = caminhoLocal(arq, pastaDe(meta));
      if (fm.fileExists(p)) fm.writeString(caminhoLocal(arq, DIR_ANTERIOR), fm.readString(p));
    }
    fm.writeString(ARQ_META_ANT, JSON.stringify(Object.assign({}, meta, { boaEm: Date.now() })));
  } catch (e) {
    // sem cópia desta vez: tenta de novo na próxima abertura
  }
}

// Descobre o commit mais recente (URL fixa por commit = sem cache velho do GitHub)
async function ultimoCommit() {
  const c = await baixar('https://api.github.com/repos/' + REPO + '/commits/' + BRANCH, true);
  if (!c || !c.sha) throw new Error('Resposta do GitHub sem sha');
  return c.sha;
}

async function atualizarCodigo() {
  const local = lerMeta();
  const avisos = [];
  // No widget não baixa código novo (o iOS corta o widget e a rede é cara lá):
  // quem atualiza é o app. Só baixa no widget se ainda não houver cópia salva.
  if (config.runsInWidget && local) return { meta: local, avisos };
  let ref;
  try {
    ref = await ultimoCommit();
  } catch (e) {
    if (local) {
      avisos.push('Não consegui consultar o GitHub (' + e.message + '). Usando a cópia salva (v' + local.versao + ').');
      return { meta: local, avisos };
    }
    ref = BRANCH; // primeira execução sem API: tenta direto pelo branch
  }
  if (local && local.sha === ref) return { meta: local, avisos };

  try {
    const base = 'https://raw.githubusercontent.com/' + REPO + '/' + ref + '/';
    const manifesto = await baixar(base + 'versao.json', true);
    const arquivos = {};
    // De 8 em 8 (um por um demorava muito com internet fraca)
    for (let k = 0; k < manifesto.arquivos.length; k += 8) {
      await Promise.all(manifesto.arquivos.slice(k, k + 8).map(async (arq) => {
        arquivos[arq] = await baixar(base + arq, false);
      }));
    }
    // Só grava depois de baixar tudo, para nunca ficar com uma cópia pela metade
    const meta = { sha: ref, versao: manifesto.versao, arquivos: manifesto.arquivos, atualizadoEm: Date.now() };
    if (local && local.pasta !== PASTA_B) meta.pasta = PASTA_B;
    const destino = pastaDe(meta);
    garantirPasta(destino);
    for (const arq of Object.keys(arquivos)) fm.writeString(caminhoLocal(arq, destino), arquivos[arq]);
    fm.writeString(ARQ_META, JSON.stringify(meta));
    return { meta, avisos };
  } catch (e) {
    if (local) {
      avisos.push('Falha ao baixar a versão nova (' + e.message + '). Usando a cópia salva (v' + local.versao + ').');
      return { meta: local, avisos };
    }
    throw new Error('Não consegui baixar o código do GitHub e ainda não há cópia salva.\n' + e.message);
  }
}

// Objetos do Scriptable repassados explicitamente para cada módulo
// (garante que existam dentro do código carregado, seja qual for o escopo).
// TESTE: Notification vai vazio, então os módulos não avisam nada (quem avisa é o app normal).
const GLOBAIS = {
  config, Request, FileManager, Timer, WebView, ListWidget,
  Color, Font, Alert, Script, Pasteboard, Notification: undefined,
};

// Mesmos objetos, mas WebView.present() e Script.setWidget() avisam o loader que
// a tela abriu (ou o widget foi montado). Sem mexer em src/.
function globaisVigiados(aoAbrir) {
  let avisou = false;
  function marcar() {
    if (avisou) return;
    avisou = true;
    aoAbrir();
  }
  function WebViewVigiado() {
    const wv = new WebView();
    try {
      const original = wv.present;
      wv.present = function () {
        marcar();
        return original.apply(wv, arguments);
      };
      // Também ao carregar a página: se a troca do present não pegar no iPhone,
      // a tela já montada não volta para a versão anterior por engano.
      const originalHTML = wv.loadHTML;
      wv.loadHTML = function () {
        marcar();
        return originalHTML.apply(wv, arguments);
      };
    } catch (e) {
      // sem vigiar: a versão é marcada como boa quando o painel terminar
    }
    return wv;
  }
  const ScriptVigiado = {
    setWidget: (w) => {
      marcar();
      return Script.setWidget(w);
    },
    name: () => Script.name(),
    complete: () => Script.complete(),
    setShortcutOutput: (v) => Script.setShortcutOutput(v),
  };
  return Object.assign({}, GLOBAIS, { WebView: WebViewVigiado, Script: ScriptVigiado });
}

// Mini "require": carrega os módulos de src/ salvos no iPhone (na pasta dir)
function criarRequire(dir, globais) {
  const cache = {};
  function exigir(nome) {
    const arq = 'src/' + nome + '.js';
    if (cache[arq]) return cache[arq].exports;
    const p = caminhoLocal(arq, dir);
    if (!fm.fileExists(p)) throw new Error('Módulo não encontrado: ' + arq);
    const mod = { exports: {} };
    cache[arq] = mod;
    try {
      const nomes = Object.keys(globais);
      const valores = nomes.map((n) => globais[n]);
      const fn = new Function('module', 'exports', 'require', ...nomes, fm.readString(p) + '\n//# sourceURL=' + arq);
      fn(mod, mod.exports, exigir, ...valores);
    } catch (e) {
      if (e && e.message && e.message.indexOf('[src/') !== 0) e.message = '[' + arq + '] ' + e.message;
      throw e;
    }
    return mod.exports;
  }
  return exigir;
}

async function mostrarErro(e) {
  if (e && e.cancelado) return;
  const msg = e && e.message ? e.message : String(e);
  const detalhes = [
    'Trade Helper — erro',
    'Loader v' + LOADER_VERSAO,
    'Mensagem: ' + msg,
    e && e.url ? 'URL: ' + e.url : '',
    e && e.status ? 'HTTP: ' + e.status : '',
    e && e.trecho ? 'Resposta: ' + e.trecho : '',
    e && e.stack ? 'Stack:\n' + e.stack : '',
  ].filter(Boolean).join('\n');

  if (config.runsInWidget) {
    const w = new ListWidget();
    const t = w.addText('⚠️ Trade Helper');
    t.font = Font.boldSystemFont(12);
    w.addSpacer(4);
    const m = w.addText(msg);
    m.font = Font.systemFont(10);
    m.minimumScaleFactor = 0.6;
    Script.setWidget(w);
    return;
  }
  Pasteboard.copy(detalhes);
  const a = new Alert();
  a.title = '⚠️ Trade Helper: erro';
  a.message = msg + '\n\nOs detalhes foram copiados. Cole na conversa com o Claude.';
  a.addAction('OK');
  await a.presentAlert();
}

// Carrega e executa uma versão. estado.abriu vira true quando a tela abre (ou o
// widget é montado); só então a versão é guardada como "boa".
async function rodar(dir, meta, avisos, estado, aoAbrir) {
  const globais = globaisVigiados(() => {
    estado.abriu = true;
    if (aoAbrir) aoAbrir();
  });
  const exigir = criarRequire(dir, globais);
  const painel = exigir('painel');
  await painel.executar({
    dirDados: DIR_DADOS,
    versao: meta.versao,
    sha: meta.sha,
    avisos,
    trocarUsername: TROCAR_USERNAME,
    loaderVersao: LOADER_VERSAO,
    inicioEm: INICIO,
  });
  if (!estado.abriu) {
    estado.abriu = true;
    if (aoAbrir) aoAbrir();
  }
}

async function principal() {
  garantirPasta(DIR_DADOS);
  const local = lerMeta();
  const noApp = !config.runsInWidget;
  // A versão salva não abriu da última vez: busca a mais nova antes, como o loader v2.
  const travou = noApp && !!local && (lerJSON(ARQ_TENTANDO) || {}).sha === local.sha;
  const porTras = noApp && !!local && !travou;
  let { meta, avisos } = porTras ? { meta: local, avisos: [] } : await atualizarCodigo();
  let estado = { abriu: false };
  let novo = null; // o download por trás
  const tentar = async (baixarDepois) => {
    const m = meta;
    try {
      if (noApp) fm.writeString(ARQ_TENTANDO, JSON.stringify({ sha: m.sha, em: Date.now() }));
    } catch (e) {
      // sem anotar (iPhone cheio): abre do mesmo jeito
    }
    await rodar(pastaDe(m), m, avisos, estado, () => {
      try {
        if (noApp && fm.fileExists(ARQ_TENTANDO)) fm.remove(ARQ_TENTANDO);
      } catch (e) {
        // sem apagar: a próxima abertura só baixa antes de abrir
      }
      guardarComoBoa(m);
      if (baixarDepois) novo = atualizarCodigo().catch(() => null);
    });
  };
  try {
    try {
      await tentar(porTras);
    } catch (e) {
      if (!porTras || estado.abriu || (e && e.cancelado)) throw e;
      // A versão salva falhou antes de abrir: vê se o GitHub já tem outra.
      const r = await atualizarCodigo();
      if (r.meta.sha === meta.sha) throw e;
      meta = r.meta;
      avisos = r.avisos;
      estado = { abriu: false };
      await tentar(false);
    }
    // Fechou a tela com o download no meio: dá só 5 s (abrir de novo não pode esperar por
    // ele). Se não der, a próxima abertura baixa outra vez.
    if (novo) await Promise.race([novo, new Promise((ok) => { Timer.schedule(5000, false, ok); })]);
  } catch (e) {
    // Erro depois da tela abrir, cancelado, ou sem outra versão guardada: erro normal.
    const ant = lerJSON(ARQ_META_ANT);
    if (estado.abriu || (e && e.cancelado) || !ant || ant.sha === meta.sha) throw e;
    const msg = e && e.message ? e.message : String(e);
    const avisosAnt = avisos.concat([
      'Versão nova falhou, usando a anterior (v' + ant.versao + '). Erro da v' + meta.versao + ': ' + msg,
    ]);
    const estadoAnt = { abriu: false };
    try {
      await rodar(DIR_ANTERIOR, ant, avisosAnt, estadoAnt, null);
    } catch (e2) {
      // A anterior também falhou antes de abrir: mostra o erro da versão nova.
      throw estadoAnt.abriu ? e2 : e;
    }
  }
}

try {
  await principal();
} catch (e) {
  await mostrarErro(e);
}
Script.complete();
