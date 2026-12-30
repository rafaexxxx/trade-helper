// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: purple; icon-glyph: flask;

/*
 * Trade Test (TT) — LOADER
 * Cole este arquivo UMA vez num script novo do Scriptable chamado "Trade Test".
 * Ao abrir, espera até 3 s pelo tt/app.js novo do branch trade-test. Passou disso ou sem
 * internet, abre com a cópia salva, e o novo fica para a próxima vez. No widget e no app Atalhos só usa a cópia salva (sem rede).
 * Não usa login, cookie, senha nem token. Tudo fica em Library/trade-test/.
 */

const REPO = 'rafaexxxx/trade-helper';
const BRANCH = 'trade-test';
const ARQUIVO = 'tt/app.js';
const LOADER_VERSAO = 3;
const ESPERA_MS = 3000; // com cópia salva, nunca mais que isto antes de abrir a tela
const INICIO = Date.now();

const fm = FileManager.local();
const DIR = fm.joinPath(fm.libraryDirectory(), 'trade-test');
const ARQ_CODIGO = fm.joinPath(DIR, 'app.js');
const ARQ_META = fm.joinPath(DIR, 'codigo.json');
const ARQ_ERROS = fm.joinPath(DIR, 'erros.json');

// Passados explicitamente ao código baixado (ele não enxerga este escopo).
const GLOBAIS = {
  config, args, Request, FileManager, Timer, WebView, ListWidget, Color, Font, Image, SFSymbol,
  DrawContext, LinearGradient, Path, Size, Point, Rect, Alert, Script, Pasteboard, Notification, Safari, Device,
};

// 'widget', 'atalhos' ou null (aberto por você, com tela).
function descobrirOrigem() {
  if (config.runsInWidget || config.runsInAccessoryWidget) return 'widget';
  // Caminho extra: a palavra "pulso" vinda do Atalhos vale até com o app aberto.
  try {
    if (/pulso/i.test(JSON.stringify([args.shortcutParameter, args.plainTexts]))) return 'atalhos';
  } catch (e) {
    // sem parâmetro
  }
  // Abrir pelo Scriptable, pelo ícone, pelo toque no aviso ou no widget roda dentro do app: mostra a tela.
  if (config.runsInApp || config.runsFromHomeScreen || config.runsInNotification) return null;
  return 'atalhos';
}
const ORIGEM = descobrirOrigem();

function lerJSON(p) {
  try {
    return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null;
  } catch (e) {
    return null;
  }
}

async function baixar(url, segundos) {
  const r = new Request(url);
  r.timeoutInterval = segundos;
  const texto = await r.loadString();
  const status = r.response ? r.response.statusCode : 0;
  if (status !== 200) throw new Error('HTTP ' + status + ' em ' + url);
  return texto;
}

function compilar(codigo) {
  return new Function('module', ...Object.keys(GLOBAIS), codigo + '\n//# sourceURL=' + ARQUIVO);
}

// Devolve { codigo, sha, aviso }.
async function obterCodigo() {
  const meta = lerJSON(ARQ_META);
  const copia = fm.fileExists(ARQ_CODIGO) ? fm.readString(ARQ_CODIGO) : null;
  const salvo = copia ? { codigo: copia, sha: (meta && meta.sha) || '?', aviso: null } : null;
  if (ORIGEM) {
    if (!salvo) throw new Error('Abra o Trade Test uma vez pelo Scriptable.');
    return salvo;
  }
  if (!salvo) return baixarCodigo(null);
  salvo.aviso = 'Sem conferir o GitHub: usando a cópia salva';
  // O que não chegar a tempo continua baixando com o TT aberto e vale na próxima vez.
  return Promise.race([
    baixarCodigo(salvo).catch(() => salvo),
    new Promise((ok) => { Timer.schedule(ESPERA_MS, false, () => ok(salvo)); }),
  ]);
}

async function baixarCodigo(salvo) {
  let sha = BRANCH;
  try {
    sha = JSON.parse(await baixar('https://api.github.com/repos/' + REPO + '/commits/' + BRANCH, 20)).sha || BRANCH;
  } catch (e) {
    if (salvo) throw e;
    // 1ª vez sem a API: tenta direto pelo nome do branch
  }
  if (salvo && salvo.sha === sha) return Object.assign({}, salvo, { aviso: null });
  const codigo = await baixar('https://raw.githubusercontent.com/' + REPO + '/' + sha + '/' + ARQUIVO, 20);
  compilar(codigo); // veio quebrado ou pela metade: não troca a cópia boa
  // O meta sai antes e volta por último: parou no meio, a próxima abertura baixa de novo.
  if (fm.fileExists(ARQ_META)) fm.remove(ARQ_META);
  fm.writeString(ARQ_CODIGO, codigo);
  fm.writeString(ARQ_META, JSON.stringify({ sha, em: Date.now() }));
  return { codigo, sha, aviso: null };
}

async function mostrarErro(e) {
  const msg = (e && e.message) || String(e);
  try {
    const l = lerJSON(ARQ_ERROS);
    const lista = (Array.isArray(l) ? l : []).concat([{ t: Date.now(), o: ORIGEM || 'tela', m: msg.slice(0, 300) }]);
    fm.writeString(ARQ_ERROS, JSON.stringify(lista.slice(-20)));
  } catch (e2) {
    // sem anotar
  }
  if (ORIGEM === 'widget') {
    const w = new ListWidget();
    w.backgroundColor = new Color('#000000');
    const t = w.addText('Trade Test');
    t.font = Font.boldSystemFont(14);
    t.textColor = new Color('#ff8fa3');
    w.addSpacer(4);
    const m = w.addText(msg);
    m.font = Font.systemFont(12);
    m.textColor = new Color('#f5f5f7');
    m.minimumScaleFactor = 0.6;
    Script.setWidget(w);
    return;
  }
  if (ORIGEM === 'atalhos') {
    // Sem Alert: não há tela, e ele travaria a automação.
    Script.setShortcutOutput('Trade Test, erro: ' + msg);
    return;
  }
  Pasteboard.copyString(['Trade Test, erro', 'Loader v' + LOADER_VERSAO, 'Mensagem: ' + msg, e && e.stack ? 'Stack:\n' + e.stack : ''].filter(Boolean).join('\n'));
  const a = new Alert();
  a.title = 'Trade Test: erro';
  a.message = msg + '\n\nOs detalhes foram copiados. Cole na conversa com o Claude.';
  a.addAction('OK');
  await a.presentAlert();
}

try {
  if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
  const c = await obterCodigo();
  const mod = { exports: {} };
  compilar(c.codigo)(mod, ...Object.values(GLOBAIS));
  await mod.exports.executar({ dir: DIR, sha: c.sha, aviso: c.aviso, origem: ORIGEM, loaderVersao: LOADER_VERSAO, inicio: INICIO });
} catch (e) {
  await mostrarErro(e);
}
Script.complete();
