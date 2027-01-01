// Ponto de entrada: decide entre painel completo (no app) e widget (tela inicial).
const cfg = require('config');
const hist = require('historico');
const analise = require('analise');
const widget = require('widget');
const motor = require('ajuda-base'); // a fila de anúncios (leve: também roda no modo leve do widget)

// O resto só é carregado em executar(), DEPOIS de o widget decidir se roda no modo
// leve (que não usa nada disto): carregar tudo pesa e o iOS corta o widget por isso.
let api, avaliador, anuncios, diario, notificacoes, disparos, cartao, chegada, velho;
let resumo;
let html, spam; // só o app
function carregarModulos(noWidget) {
  api = require('api');
  avaliador = require('avaliador');
  anuncios = require('anuncios');
  diario = require('diario');
  notificacoes = require('notificacoes');
  disparos = require('disparos');
  cartao = require('cartao');
  chegada = require('chegada');
  velho = require('velho');
  resumo = require('resumo');
  if (noWidget) return;
  html = require('html');
  spam = require('spam');
}

// v6.2: o que abrir pelo toque na notificação: { aba, anuncio, item } (?aba=&anuncio=&item=
// no scriptable:///run/..., ou o userInfo da notificação). args é global do
// Scriptable (como o Safari): se não existir, abre como sempre.
function pedidoDeAbertura() {
  const r = { aba: null, anuncio: null, item: null };
  try {
    if (typeof args === 'undefined' || !args) return r;
    const q = args.queryParameters || {};
    const n = args.notification;
    const de = q.aba ? q : (n && n.userInfo) || {};
    if (de.aba) r.aba = String(de.aba);
    if (/^[\w-]{1,40}$/.test(String(de.anuncio || ''))) r.anuncio = String(de.anuncio);
    if (/^\d{1,20}$/.test(String(de.item || ''))) r.item = String(de.item);
  } catch (e) {
    // abre como sempre
  }
  return r;
}

// v8.27.4: conta fixa (a do Rafael). userIdDe = username faz o api.garantirId
// não buscar o id de novo.
const CONTA_FIXA = { username: 'obsory', userId: 466264969, nomeReal: 'obsory', userIdDe: 'obsory' };

// ---------- Funções que rodam DENTRO da página (injetadas por toString) ----------
// Não usam nada de fora delas. Chamadas por naPagina(), em executar.

// Avisa a aba Itens que a atualização corre ("Buscando seus itens…", se ela não tem nada).
function pgPreparar(buscando) {
  if (window.thItens) window.thItens.buscando(!!buscando);
  return 1;
}

// "0|inv" = tela parada (thParada, html-script.js), na aba Itens. "1|..." = em uso.
function pgEstado() {
  return (window.thParada && window.thParada() ? '0' : '1') + '|' + (document.body.getAttribute('data-aba') || 'inv');
}

// Os dados da tela já são os de agora: o Início pode mostrar o resultado.
function pgDados() {
  if (window.thInicioDados) window.thInicioDados();
  return 1;
}
// O que o Início mostra, para a página nova não voltar ao carregando (texto JSON).
function pgInicio() {
  return JSON.stringify((window.thInicioTela && window.thInicioTela()) || null);
}

// Toque na notificação de um item: abre a ficha dele.
function pgAbrirItem(o) {
  if (window.thItem) window.thItem.abrir({ id: o.id, nome: o.nome });
  return 1;
}

// Toque na notificação de um anúncio: quem acha e abre o cartão é a aba Anúncios.
function pgAbrirAnuncio(id) {
  if (!window.thAbrirAnuncio) return 0;
  window.thAbrirAnuncio(id);
  return 1;
}

// A troca de conta (Ajustes) não deu certo, ou deu (era = a conta de antes, para o Desfazer).
function pgConta(r) {
  if (window.receberConta) window.receberConta(r);
  return 1;
}
function pgFila(x) {
  if (window.receberFila) window.receberFila(x[0], x[1]);
  return 1;
}
function pgContaTrocada(era) {
  window.thMsg('Conta trocada', function () { window.thTrocarConta(era); });
  return 1;
}

// ---------- Abertura: nunca ficar preto em silêncio ----------
// Pergunta da vigia à página (thVida está no html.js). Sem thVida = página vazia ou morta.
const PERGUNTA_VIDA = 'window.thVida ? window.thVida() : "0|0||vazia|"';

// Tela sem nada pesado: "Abrindo de novo…" ou o motivo da falha com o botão.
function telaLeve(titulo, motivo, ponte) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<script>window.thVida=function(){return "leve"}</script></head>' +
    '<body style="margin:0;min-height:100vh;box-sizing:border-box;padding:24px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#000;color:#fff;font:17px/1.4 -apple-system,sans-serif;text-align:center">' +
    '<b>' + esc(titulo) + '</b>' +
    (motivo ? '<span style="color:#aaa;font-size:15px">' + esc(motivo) + '</span>' +
      '<button type="button" id="tentar" style="min-height:48px;padding:0 24px;border:0;border-radius:14px;background:#fff;color:#000;font:700 17px -apple-system,sans-serif">Tentar de novo</button>' +
      '<script>document.getElementById("tentar").addEventListener("click",function(){this.disabled=true;this.textContent="Abrindo…";' +
      'var f=document.createElement("iframe");f.style.display="none";f.src=' + JSON.stringify(ponte + 'tentar?t=') + '+Date.now();document.body.appendChild(f)})</script>' : '') +
    '</body></html>';
}

// Cada abertura anota em dados/abertura.json a etapa e o tempo (ms desde o começo). Se a
// seguinte achar uma sem "respondeu", aquela não chegou a mostrar a página.
const ABERTURA = 'abertura';
function comecarAbertura(store, inicioEm) {
  let ant = null;
  try {
    ant = store.ler(ABERTURA);
  } catch (e) {
    // sem a anterior
  }
  if (ant) delete ant.anterior;
  return { ini: inicioEm || Date.now(), passos: [], quedas: [], kb: 0, anterior: ant };
}
function resumoAbertura(a) {
  const passos = a.passos || [];
  const quedas = a.quedas || [];
  return analise.fmtData(a.ini) + (a.kb ? ' · ' + a.kb + ' KB' : '') +
    passos.map((p) => ' · ' + p[0] + ' ' + (p[1] / 1000).toFixed(1) + ' s').join('') +
    quedas.map((q) => ' · PROBLEMA aos ' + (q[0] / 1000).toFixed(1) + ' s (' + q[1] + ')').join('');
}
function textoAbertura(a) {
  const ant = a.anterior;
  let t = 'Abertura: ' + resumoAbertura(a);
  if (ant) {
    const passos = ant.passos || [];
    const respondeu = passos.some((p) => p[0] === 'respondeu');
    t += ' | Anterior ' + (respondeu ? 'abriu' : 'NÃO ABRIU, parou depois de: ' + (passos.length ? passos[passos.length - 1][0] : 'começar')) + ': ' + resumoAbertura(ant);
  }
  return t;
}

// DD-7: o que é de uma conta só (retratos, resumo, disparos, avisos, Robux, Alvos, "já
// abri", chegadas...). O Diário (já separa por conta) e os caches ficam de fora.
const DA_CONTA = ['snapshot', 'historico_horario', 'resumo_visto', 'resumo_total', 'disparos', 'notificacoes', 'spam', 'robux', 'alvos', 'abertos', 'meusitens', 'chegadas', 'avatares', 'salvas', 'fila'];
// v9: guarda os arquivos da conta "de" em dados/conta_<id>.json e põe os da conta "para" no
// lugar (os que ela não tem saem). Nada se perde: voltar para a conta traz tudo de volta.
function trocarArquivos(store, de, para) {
  if (typeof store.segurar === 'function') store.segurar([]);
  const era = {};
  for (const nome of DA_CONTA) {
    const d = store.ler(nome);
    if (d != null) era[nome] = d;
  }
  // Sem conseguir guardar, dá erro aqui e nada muda.
  store.gravar('conta_' + de, era);
  const novos = store.ler('conta_' + para) || {};
  for (const nome of DA_CONTA) {
    try {
      if (novos[nome] != null) store.gravar(nome, novos[nome]);
      else if (era[nome] != null) store.apagar(nome);
    } catch (e) {
      // este fica como está: segue com os outros
    }
  }
}

// v8.14.0: tira dos ajustes a conta 2 e limpa o que ela deixou (chegadas2.json e
// avisos pendentes "hold2-").
function limparConta2(store, ajustes) {
  delete ajustes.conta2;
  try {
    store.gravar('ajustes', ajustes);
  } catch (e) {
    // sem gravar: tenta de novo na próxima abertura
  }
  chegada.limparConta2(store).catch(() => {});
}

// Variação dos totais + mudanças por item em relação a um retrato base.
// v8.11.0: Best guardado de cada item, para o aviso "pode cair" (sem rede).
function linhasParaRisco(store, itens) {
  try {
    return cartao.linhas(cartao.lerGuardados(store), itens);
  } catch (e) {
    return {};
  }
}

function comparar(itens, totais, base) {
  return {
    base,
    var: analise.compararTotais(totais, base),
    mudancas: analise.encontrarMudancas(itens, base, cfg),
  };
}

// Imagens para o widget: baixa uma vez e guarda no iPhone.
async function imagensParaWidget(dirDados, itens, miniaturas, limite) {
  const fm = FileManager.local();
  const pasta = fm.joinPath(dirDados, 'imagens');
  if (!fm.fileExists(pasta)) fm.createDirectory(pasta, true);
  const r = {};
  for (const i of itens.slice(0, limite)) {
    const id = String(i.assetId);
    const p = fm.joinPath(pasta, id + '.png');
    try {
      if (fm.fileExists(p)) {
        r[id] = fm.readImage(p);
      } else if (miniaturas[id]) {
        const req = new Request(miniaturas[id]);
        req.timeoutInterval = 8; // o padrão (60 s) fazia o iOS cortar o widget
        const img = await req.loadImage();
        fm.writeImage(p, img);
        r[id] = img;
      }
    } catch (e) {
      // segue sem a imagem deste item
    }
  }
  return r;
}

// v8.30.1: o iOS corta o widget que gasta memória ou tempo demais, e a tela antiga fica
// parada. Cada rodada anota em que etapa está (dados, desenho, avisos, fim). Se a
// anterior morreu nos avisos (a parte pesada), eles ficam de fora por 6 h; se morreu
// antes do desenho, esta não grava o retrato do catálogo.
// Depois de uma rodada que morreu, a seguinte usa o MODO LEVE: desenha só com
// dados/widget_pronto.json (gravado pelo app e pelo widget a cada carga), sem rede de
// dados, catálogo nem os módulos do painel. Se morre várias vezes seguidas, o modo leve
// dura mais (30 min por queda, até 3 h) antes de tentar a rodada completa de novo.
const ETAPAS_WIDGET = 'widget_passos';
const WIDGET_PRONTO = 'widget_pronto';
function comecarWidget(store) {
  const agora = Date.now();
  let p = {};
  try {
    p = store.ler(ETAPAS_WIDGET) || {};
  } catch (e) {
    // sem o arquivo: rodada normal
  }
  // Menos de 2 min: pode ser outro widget ainda rodando, não uma rodada que morreu.
  // 'fila' (publicar anúncio) vem depois do desenho: cortado ali, o widget já estava pronto.
  const morreu = p.ini && p.etapa !== 'fim' && p.etapa !== 'fila' && agora - p.ini > 120000 ? p.etapa : null;
  const quedas = (Number(p.quedas) || 0) + (morreu ? 1 : 0);
  // Se o próprio modo leve morreu, tenta a rodada completa.
  const leveAte = morreu === 'leve' ? 0 : morreu ? agora + Math.min(quedas, 6) * 30 * 60000 : Number(p.leveAte) || 0;
  return {
    ini: agora,
    etapa: 'dados',
    quedas,
    leveAte,
    // Fica anotado até uma rodada completa terminar (a seguinte à queda é a do modo leve).
    leve: morreu && morreu !== 'leve' ? morreu === 'dados' : !!p.leve,
    semAvisosAte: morreu === 'avisos' ? agora + 6 * 3600000 : Number(p.semAvisosAte) || 0,
    corte: morreu ? { em: p.ini, etapa: morreu } : p.corte || null,
    desenhouEm: p.desenhouEm || 0,
  };
}
function etapaWidget(store, passos, etapa) {
  if (!passos) return;
  passos.etapa = etapa;
  if (etapa === 'fila' || etapa === 'avisos' || etapa === 'fim') passos.desenhouEm = passos.ini;
  try {
    store.gravar(ETAPAS_WIDGET, passos);
  } catch (e) {
    // sem anotar: a rodada segue igual
  }
}
// Só o que widget.montar usa, para o modo leve.
function guardarWidget(store, r) {
  const dia = r.comparacoes.dia;
  const base = dia.base && dia.base.itens ? { data: dia.base.data, itens: {} } : null;
  if (base) {
    for (const i of r.itens) {
      const b = dia.base.itens[i.uaid];
      if (b) base.itens[i.uaid] = { valorEfetivo: b.valorEfetivo };
    }
  }
  try {
    store.gravar(WIDGET_PRONTO, {
      itens: r.itens.map((i) => ({ assetId: i.assetId, uaid: i.uaid, valorEfetivo: i.valorEfetivo, hold: i.hold ? 1 : 0 })),
      totais: r.totais,
      riscos: r.riscos.map(() => 1), // só a conta (tela bloqueada)
      dia: { base, var: dia.var },
      base30: r.base30,
      dadosEm: r.diag.origem.dadosEm || r.agora,
    });
  } catch (e) {
    // sem guardar: o modo leve usa o anterior
  }
}
// A fila de anúncios no widget, sempre depois do desenho. Erro nela não mexe no widget.
async function filaNoWidget(store, passos, u, cat) {
  etapaWidget(store, passos, 'fila');
  try {
    await motor.rodar(store, u, false, cat);
  } catch (e) {
    // tenta na próxima atualização
  }
}
function minutosDaFila(store, u) {
  try {
    return motor.minutosWidget(store, u);
  } catch (e) {
    return null;
  }
}
// true = desenhou. A hora mostrada é a dos dados guardados (em vermelho se velhos).
async function desenharLeve(store, dirDados, u) {
  const g = store.ler(WIDGET_PRONTO);
  if (!g || !g.itens || !g.dia || !g.totais) return false;
  // Guardado por uma versão antiga (sem o value do item): faz a rodada completa.
  if (g.itens.length && g.itens[0].valorEfetivo == null) return false;
  const agora = Date.now();
  Script.setWidget(widget.montar({
    itens: g.itens,
    totais: g.totais,
    riscos: g.riscos || [],
    comparacoes: { dia: g.dia },
    base30: g.base30,
    // Só as fotos já salvas: baixar aqui (8 s cada) podia fazer o iOS cortar o modo leve.
    imagens: await imagensParaWidget(dirDados, widget.agrupar(g.itens), {}, widget.MAX_ITENS),
    agora,
    minutos: minutosDaFila(store, u),
    diag: { origem: { dadosEm: g.dadosEm } },
  }, cfg));
  return true;
}
function textoWidget(store) {
  const p = store.ler(ETAPAS_WIDGET);
  if (!p || !p.ini) return 'nunca rodou nesta versão';
  return 'última rodada ' + analise.fmtData(p.ini) + ' (parou em: ' + p.etapa + ')' +
    ' · último desenho ' + (p.desenhouEm ? analise.fmtData(p.desenhouEm) : 'nenhum') +
    (p.corte ? ' · último corte ' + analise.fmtData(p.corte.em) + ' em ' + p.corte.etapa : '') +
    (p.leveAte > Date.now() ? ' · modo leve até ' + analise.fmtData(p.leveAte) + ' (' + p.quedas + ' cortes seguidos)' : '') +
    (p.semAvisosAte > Date.now() ? ' · avisos pausados até ' + analise.fmtData(p.semAvisosAte) : '');
}

async function executar(ctx) {
  const noWidget = config.runsInWidget;
  const store = hist.criarArmazenamento(ctx.dirDados);
  let passos = null;
  if (noWidget) {
    cfg.TENTATIVAS = 1; // sem repetir pedido no widget: falhou, usa o guardado
    passos = comecarWidget(store);
    if (passos.leveAte > Date.now()) {
      etapaWidget(store, passos, 'leve');
      let desenhou = false;
      const u = (store.ler('ajustes') || {}).userId;
      try {
        desenhou = await desenharLeve(store, ctx.dirDados, u);
      } catch (e) {
        // sem o modo leve: segue para a rodada completa
      }
      if (desenhou) {
        require('api').ligarBloqueio(store);
        await filaNoWidget(store, passos, u, null);
        etapaWidget(store, passos, 'fim');
        return;
      }
    }
    etapaWidget(store, passos, 'dados');
  }
  const abertura = noWidget ? null : comecarAbertura(store, ctx.inicioEm);
  function gravarAbertura() {
    try {
      store.gravar(ABERTURA, abertura);
    } catch (e) {
      // sem anotar: a abertura segue igual
    }
  }
  function anotar(passo) {
    if (!abertura) return;
    abertura.passos.push([passo, Date.now() - abertura.ini]);
    gravarAbertura();
  }
  anotar('começou');
  carregarModulos(noWidget);
  anotar('código');
  // v8.5.3: bloqueio do Rolimon's (dados/bloqueio.json) vale para o app inteiro.
  api.ligarBloqueio(store);
  // v8.0.6: o teste da chave Open Cloud saiu; apaga a chave que sobrou no arquivo.
  try {
    store.apagar('chaveoc');
  } catch (e) {
    // sem apagar: o arquivo fica parado, sem uso
  }
  let ajustes = store.ler('ajustes') || {};

  // v8.27.4: o app abre na conta do Rafael, em qualquer iPhone. v9: a conta escolhida nos
  // Ajustes (escolhida) fica; qualquer outra salva no celular é trocada pela dele.
  if (!(ajustes.escolhida && ajustes.userId && ajustes.username) && (ajustes.userId !== CONTA_FIXA.userId || ajustes.username !== CONTA_FIXA.username)) {
    if (ajustes.userId && String(ajustes.userId) !== String(CONTA_FIXA.userId)) {
      try {
        trocarArquivos(store, ajustes.userId, CONTA_FIXA.userId);
      } catch (e) {
        // sem guardar (iPhone cheio): segue com os arquivos que estão aí
      }
    }
    ajustes = Object.assign({}, CONTA_FIXA);
    try {
      store.gravar('ajustes', ajustes);
    } catch (e) {
      // sem gravar: troca de novo na próxima abertura
    }
  }
  // v8.14.0: a conta 2 saiu. Quem a tinha salva é limpo aqui.
  if (ajustes.conta2) limparConta2(store, ajustes);

  // v8.7.1: a carga de dados virou montarTudo(), para rodar de novo com a tela aberta
  // (atualizarPorTras). dados/itens/guardados/baseCatalogo ficam aqui fora
  // porque as pontes abaixo leem sempre o valor mais novo. O corpo não foi
  // reindentado de propósito (diff pequeno).
  // op.pronto = resultado do api já em mãos: monta a tela SEM rede e sem gravar
  // histórico, Diário nem "última consulta" (abertura rápida e troca da tela).
  // op.soDados = o contrário: busca e grava tudo, mas não prepara a página.
  const pedido = pedidoDeAbertura();
  // O aviso de saída do hold segue a chave "Item meu mudou" dos Ajustes.
  const cfgHold = () => Object.assign({}, cfg, { NOTIFICACOES_LIGADAS: cfg.NOTIFICACOES_LIGADAS && notificacoes.lerLigados(store).mudou });
  let dados;
  let itens;
  let guardados;
  let baseCatalogo = null;
  async function montarTudo(op) {
  const leve = !!op.pronto;
  const inicio = op.inicio || null;
  dados = op.pronto || await api.carregarTudo(store, ajustes, { widget: noWidget, ritmo: !!op.ritmo });
  const montado0 = analise.montarItens(dados);
  itens = montado0.itens;
  const { fonte, divergencia } = montado0;
  const totais = analise.calcularTotais(itens);
  const agora = Date.now();
  // Dado de cache antigo compara com 24h antes DELE, não de agora.
  const momento = dados.origem.gravacaoPausada ? dados.origem.dadosEm : agora;

  // v6.1: diário de trades (só a conta principal). Painel e widget comparam os
  // itens com a consulta anterior e guardam a pergunta; só o painel pergunta.
  // Se algo falhar aqui, o resto segue.
  let diarioResumo;
  try {
    diarioResumo = leve ? 'tela montada com os dados em mãos' : diario.detectar(store, dados, itens, fonte, agora, noWidget ? 'widget' : 'painel');
  } catch (e) {
    diarioResumo = 'erro: ' + (e.message || String(e));
  }

  // Só compara com retratos feitos a partir da mesma fonte de itens.
  const salvo = hist.lerSnapshot(store);
  const ultima = comparar(itens, totais, salvo && salvo.fonte === fonte ? salvo : null);
  const dia = comparar(itens, totais, hist.base24h(store, momento, fonte));

  // Painel e widget alimentam o histórico por hora (depois de calcular a base de 24h).
  const atual = analise.criarSnapshot(itens, totais, fonte);
  if (!leve) {
    try {
      hist.registrarHistorico(store, atual, cfg);
    } catch (e) {
      // sem gravar este retrato (iPhone cheio): a tela abre do mesmo jeito
    }
  }

  // Retrato do catálogo (variação de 24h no avaliador). Painel e widget gravam,
  // mas nunca a partir de um cache antigo (seria um retrato com data errada).
  const retratoCatalogo = { gravou: false, erro: null };
  if (!leve && !(passos && passos.leve) && dados.origem.values !== 'cache-antigo') {
    try {
      retratoCatalogo.gravou = hist.registrarRetratoCatalogo(ctx.dirDados, dados.rolimons, agora, cfg);
    } catch (e) {
      retratoCatalogo.erro = e.message || String(e);
    }
  }

  const miniaturas = await api.buscarMiniaturas(store, itens.map((i) => String(i.assetId)), leve);
  const avisos = (ctx.avisos || []).concat(dados.avisos);
  const robloxItens = dados.roblox ? dados.roblox.itens : [];

  const resultado = {
    usuario: dados.usuario,
    itens,
    fonte,
    totais,
    // v5.1: as quedas de value/RAP dos alertas contam em 24h (igual às setas da lista).
    riscos: analise.encontrarRiscos(itens, dia.base, cfg, linhasParaRisco(store, itens)),
    comparacoes: { ultima, dia },
    miniaturas,
    base30: resumo.base30(store, agora),
    imagens: {},
    avisos,
    agora,
    versao: ctx.versao,
    sha: ctx.sha,
    diag: {
      versao: ctx.versao,
      commit: String(ctx.sha || '').slice(0, 7),
      loader: ctx.loaderVersao,
      usuario: dados.usuario,
      fonteItens: fonte,
      origem: dados.origem,
      itensMostrados: itens.length,
      itensRoblox: dados.roblox ? robloxItens.length : null,
      catalogo: dados.catalogo,
      itensCatalogoRolimons: dados.rolimonsQtd,
      foraDoCatalogoRolimons: itens.filter((i) => i.semRolimons).length,
      miniaturas: Object.keys(miniaturas).length + '/' + itens.length,
      historico: {
        retratos: hist.tamanhoHistorico(store),
        base24h: dia.base ? analise.fmtData(dia.base.data) : null,
        ultimaConsulta: ultima.base ? analise.fmtData(ultima.base.data) : null,
      },
      divergencia,
      diario: diarioResumo,
      linhasDoCatalogo: itens.slice(0, 10).map((i) => ({
        assetId: i.assetId,
        linha: dados.rolimons[String(i.assetId)] || null,
      })),
      jogadorRolimons: dados.jogador
        ? { assets: dados.jogador.assets, holds: dados.jogador.holds, resto: dados.jogador.amostra }
        : null,
      robloxUaids: robloxItens.map((x) => x.userAssetId + ':' + x.assetId),
      avisos,
    },
  };

  if (!leve) guardarWidget(store, resultado);

  if (noWidget) {
    resultado.imagens = await imagensParaWidget(ctx.dirDados, widget.agrupar(itens), miniaturas, widget.MAX_ITENS);
    etapaWidget(store, passos, 'desenho');
    resultado.minutos = minutosDaFila(store, dados.usuario.id);
    Script.setWidget(widget.montar(resultado, cfg));
    const antesFila = Date.now();
    await filaNoWidget(store, passos, dados.usuario.id, dados.rolimons);
    // v6.2: notificação-resumo (anúncios "Vale muito a pena" e riscos dos seus
    // itens). Depois do widget pronto; se algo falhar, o widget segue igual.
    try {
      // Publicar demorou: os avisos ficam para a próxima atualização.
      if (passos.semAvisosAte <= Date.now() && Date.now() - antesFila < 8000) {
        etapaWidget(store, passos, 'avisos');
        await notificacoes.verificar({ store, cfg, dados, itens, dirDados: ctx.dirDados, agora });
      }
      // v8.10: o widget também reagenda o aviso "saiu do hold" (só o guardado).
      try {
        await chegada.agendarHold(cfgHold(), itens, chegada.ler(store, itens), true);
      } catch (e3) {
        // sem agendar: tenta na próxima vez
      }
    } catch (e) {
      // só fica sem a notificação desta vez (o erro aparece no Diagnóstico)
      try {
        notificacoes.registrarErro(store, e, agora);
      } catch (e2) {
        // nada
      }
    }
    passos.quedas = 0; // a rodada completa chegou ao fim
    passos.leve = false;
    etapaWidget(store, passos, 'fim');
    return;
  }
  resultado.abertura = textoAbertura(abertura);
  try {
    resultado.diag.widget = textoWidget(store);
  } catch (e) {
    resultado.diag.widget = 'erro: ' + (e.message || String(e));
  }

  // v6.2: aberto pelo toque na notificação -> começa na aba pedida; e o
  // Diagnóstico mostra o que o widget fez na última verificação.
  // v8.7.1: na troca da tela (inicio = { aba }) volta para a mesma aba.
  resultado.abaInicial = inicio ? inicio.aba : pedido.aba;
  try {
    resultado.diag.notificacoes = notificacoes.ultimaVerificacao(store) +
      (resultado.abaInicial && !inicio ? ' · aberto pela notificação (' + resultado.abaInicial + ')' : '');
  } catch (e) {
    resultado.diag.notificacoes = 'erro: ' + (e.message || String(e));
  }

  resultado.ligados = notificacoes.lerLigados(store);
  // v6.21: itens desmarcados em "Meus itens" (arquivo), por conta.
  resultado.meusItens = anuncios.lerMeusItens(store);
  resultado.diag.meusItens = 'desmarcados nesta conta: ' +
    (Object.keys(anuncios.ocultosDe(store, dados.usuario.id)).join(', ') || 'nenhum');
  // v7.8: alvos (dados/alvos.json) e anúncios "já abri" (dados/abertos.json, só os
  // dos últimos ANUNCIO_JA_ABRI_DIAS dias).
  try {
    resultado.alvos = anuncios.lerAlvos(store);
    resultado.abertos = anuncios.lerAbertos(store, cfg);
    resultado.diag.alvos = resultado.alvos.length + ' alvos · ' + Object.keys(resultado.abertos).length + ' anúncios "já abri"';
  } catch (e) {
    resultado.alvos = [];
    resultado.abertos = {};
    resultado.diag.alvos = 'erro: ' + (e.message || String(e));
  }
  // v9: fama da última busca de anúncios (dados/fama.json), para a nota do item nas Ideias
  // antes de a aba Anúncios ser aberta.
  try {
    resultado.fama = anuncios.lerFama(store, cfg);
  } catch (e) {
    resultado.fama = null;
  }

  // v8.7.0: itens seus disparando (faixa verde e selos no Perfil; o aviso na
  // notificação sai pelo widget). O painel também detecta ao abrir.
  try {
    resultado.disparos = disparos.paraPagina(disparos.atualizar({ store, cfg, dados, itens, dirDados: ctx.dirDados, agora }));
  } catch (e) {
    resultado.disparos = null;
    resultado.diag.disparos = 'erro: ' + (e.message || String(e));
  }

  // v8.1: aba Spam trade (Sniper; dados/spam.json: já mandei, fila parada, robux).
  try {
    resultado.spam = spam.paraPagina(store, cfg);
  } catch (e) {
    resultado.spam = null;
  }

  // v8.2: chegada de cada item (só o que já está guardado; o resto vem pela ponte).
  try {
    resultado.chegadas = chegada.ler(store, itens);
  } catch (e) {
    resultado.chegadas = {};
  }
  // v8.10: notificação local na hora em que cada item seu sai do hold.
  if (!leve) {
    try {
      resultado.diag.hold = await chegada.agendarHold(cfgHold(), itens, resultado.chegadas);
    } catch (e) {
      resultado.diag.hold = 'erro: ' + (e.message || String(e));
    }

    // Só o painel grava o retrato da "última consulta".
    try {
      hist.gravarSnapshot(store, atual);
    } catch (e) {
      // sem gravar: só o Diagnóstico usa
    }
  }

  // v6.11: vendas/dia e Best Price dos itens, do que ficou guardado no
  // iPhone (nada de rede aqui). A fila por trás atualiza depois que a tela abre.
  // Uma leitura por abertura: depois disso a memória é sempre a mais nova (a fila das
  // linhas grava no arquivo a cada mudança).
  if (!guardados) {
    try {
      guardados = cartao.lerGuardados(store);
    } catch (e) {
      guardados = { v: 1, itens: {} };
    }
  }

  // v9: o gráfico do total e o "Mudou" da aba Itens.
  try {
    resultado.resumo = resumo.paraPagina({ store, itens, totais, fonte, agora });
  } catch (e) {
    resultado.resumo = null;
    resultado.diag.resumo = 'erro: ' + (e.message || String(e));
  }

  // v7.5: skin da conta, nos Ajustes (só o painel; o widget não usa).
  try {
    const av = await api.buscarAvatar(store, dados.usuario.id, leve);
    resultado.avatar = av.url;
    resultado.diag.skin = (av.url ? 'ok' : 'sem skin') + ' · ' + av.origem;
  } catch (e) {
    resultado.avatar = null;
    resultado.diag.skin = 'erro: ' + (e.message || String(e));
  }

  // Avaliador de trade: catálogo enxuto + variação de 24h + miniaturas conhecidas.
  // Se algo falhar aqui, a página abre só com os itens dele no catálogo.
  if (op.soDados) return resultado;
  baseCatalogo = null;
  try {
    baseCatalogo = hist.baseCatalogo24h(ctx.dirDados, momento);
    const thumbs = Object.assign({}, api.miniaturasEmCache(store), miniaturas);
    // v6.12: o Avaliar recebe tudo o que está guardado (vendas/dia de qualquer
    // item já visto), para a linha da proposta aparecer na hora.
    const linhasAv = cartao.linhas(guardados, Object.keys(guardados.itens).map((id) => ({ assetId: id })));
    // v8.27: trades salvas "De olho" (dados/salvas.json; arquivo quebrado = sem salvas).
    let salvas = [];
    try {
      salvas = avaliador.limparSalvas(store.ler('salvas'), cfg.MAX_ITENS_POR_LADO);
    } catch (e) {
      salvas = [];
    }
    const json = avaliador.serializar(avaliador.prepararDados(dados.rolimons, itens, baseCatalogo, thumbs, linhasAv, salvas));
    resultado.avaliador = { json, base: baseCatalogo ? baseCatalogo.data : null, erro: null };
  } catch (e) {
    const meus = {};
    for (const i of itens) meus[i.assetId] = [i.nome, i.sigla, i.rap, i.value, i.value, i.demanda, i.tendencia, i.projected ? 1 : 0];
    resultado.avaliador = { json: avaliador.serializar(avaliador.prepararDados(meus, itens, null, miniaturas, {}, [])), base: null, erro: e.message || String(e) };
  }
  let retratos = null;
  try {
    retratos = hist.datasRetratosCatalogo(ctx.dirDados).length;
  } catch (e) {
    // só diagnóstico
  }
  resultado.diag.avaliador = {
    itensCatalogo: Object.keys(dados.rolimons).length,
    tamanhoDadosKB: resultado.avaliador.json ? Math.round(resultado.avaliador.json.length / 1024) : null,
    retratosCatalogo: retratos,
    retratoGravadoAgora: retratoCatalogo.gravou,
    erroRetrato: retratoCatalogo.erro,
    base24hCatalogo: baseCatalogo ? analise.fmtData(baseCatalogo.data) : null,
    erro: resultado.avaliador.erro,
  };

  // v6.1: perguntas e trades do diário, com o value de hoje e as miniaturas.
  try {
    const pag = diario.paraPagina(store, dados.rolimons, dados.usuario.id, itens);
    const ids = diario.idsDaPagina(pag);
    const mini = ids.length ? await api.buscarMiniaturas(store, ids, leve) : {};
    resultado.diario = { dados: pag, miniaturas: mini, erro: null };
  } catch (e) {
    resultado.diario = { dados: null, miniaturas: {}, erro: e.message || String(e) };
  }
  // A fila de anúncios (Anúncios > Meus).
  try {
    resultado.fila = motor.paraPagina(store, dados.usuario.id);
  } catch (e) {
    resultado.fila = { ligada: false, sites: { roli: {}, rout: {} }, itens: [], frase: '' };
  }
  return resultado;
  }

  // Abertura rápida: a tela sai na hora com o que está guardado (até 24 h, com a hora
  // DOS DADOS no canto) e atualizarPorTras busca o novo com ela já aberta. Sem nada
  // guardado (1ª vez) ou se algo falhar, espera a rede como sempre.
  // O widget termina dentro de montarTudo (sem resultado).
  let resultado = null;
  let rapida = false;
  if (!noWidget) {
    try {
      const pronto = api.carregarGuardado(store, ajustes);
      if (pronto) resultado = await montarTudo({ pronto });
      rapida = !!resultado;
    } catch (e) {
      resultado = null;
    }
  }
  if (!resultado) resultado = await montarTudo({});
  if (!resultado) return;
  anotar('dados');

  const wv = new WebView();
  let fechada = false; // a pessoa fechou a tela: as filas param de pedir
  const esperar = (ms) => new Promise((ok) => { Timer.schedule(ms, false, () => ok(null)); });

  // Roda uma das funções pg... na página. Devolve o que ela retornar, ou null (também se
  // a página não responder em 10 s: uma página travada não pode segurar a filaPonte).
  async function naPagina(fn, arg) {
    try {
      return await Promise.race([
        wv.evaluateJavaScript('(' + fn.toString() + ')(' + avaliador.serializar(arg == null ? null : arg) + ')', false),
        esperar(10000),
      ]);
    } catch (e) {
      return null;
    }
  }

  // Ponte das miniaturas: a página carrega um iframe em avaliador.PONTE com os ids;
  // aqui a navegação é barrada, as miniaturas são buscadas e devolvidas à página.
  // Uma fila evita duas buscas gravando o cache ao mesmo tempo.
  let filaPonte = Promise.resolve();
  function atenderPonte(url) {
    const m = /[?&]ids=([\d,]+)/.exec(url);
    const ids = m ? m[1].split(',').filter(Boolean).slice(0, 100) : [];
    filaPonte = filaPonte.then(async () => {
      let mapa = {};
      let erro = null;
      try {
        if (ids.length) mapa = await api.buscarMiniaturas(store, ids);
      } catch (e) {
        erro = e.message || String(e);
      }
      try {
        await wv.evaluateJavaScript(
          'window.receberMiniaturas && window.receberMiniaturas(' + JSON.stringify(mapa) + ',' + JSON.stringify(erro) + ')',
          false
        );
      } catch (e) {
        // página fechada ou sem a função: ignora
      }
    });
  }

  // Aba Anúncios: a página pede pela ponte (em PONTE + 'anuncios'); aqui os
  // anúncios são buscados (com cache), juntados aos guardados e devolvidos.
  function atenderAnuncios(url) {
    const manual = /[?&]m=1/.test(url || '');
    filaPonte = filaPonte.then(async () => {
      let res;
      try {
        res = await anuncios.carregar(store, cfg, manual);
      } catch (e) {
        res = { lista: [], origem: 'falhou', erro: e.message || String(e) };
      }
      try {
        await wv.evaluateJavaScript('window.receberAnuncios && window.receberAnuncios(' + avaliador.serializar(res) + ')', false);
      } catch (e) {
        // página fechada ou sem a função: ignora
      }
    });
  }

  // v6.21: ponte de "Meus itens": PONTE + 'meusitens?u=<userId>&ids=1,2&t=<ms>' grava
  // os itens desmarcados da conta (lista vazia = todos marcados). Um pedido mais
  // antigo que o último (toques rápidos) é ignorado.
  let ultimoMeus = 0;
  function atenderMeusItens(url) {
    const mu = /[?&]u=(\d+)/.exec(url);
    const mi = /[?&]ids=([\d,]*)/.exec(url);
    const mt = /[?&]t=(\d+)/.exec(url);
    const t = mt ? Number(mt[1]) : 0;
    if (!mu || !mi || t < ultimoMeus) return;
    ultimoMeus = t;
    filaPonte = filaPonte.then(() => {
      try {
        anuncios.gravarMeusItens(store, mu[1], mi[1].split(',').filter(Boolean));
      } catch (e) {
        // sem gravar: a escolha vale só até fechar o app
      }
    });
  }

  // v7.8: ponte dos alvos: PONTE + 'alvos?ids=1,2&t=<ms>' grava a lista inteira
  // (vazia = nenhum alvo). Um pedido mais antigo que o último é ignorado.
  let ultimoAlvos = 0;
  function atenderAlvos(url) {
    const mi = /[?&]ids=([\d,]*)/.exec(url);
    const mt = /[?&]t=(\d+)/.exec(url);
    const t = mt ? Number(mt[1]) : 0;
    if (!mi || t < ultimoAlvos) return;
    ultimoAlvos = t;
    filaPonte = filaPonte.then(() => {
      try {
        anuncios.gravarAlvos(store, mi[1].split(',').filter(Boolean));
      } catch (e) {
        // sem gravar: os alvos valem só até fechar o app
      }
    });
  }

  // v8.27: trades salvas "De olho" do Avaliar: PONTE + 'salvas?d=<JSON da lista
  // inteira, codificado>&t=<ms>' grava dados/salvas.json (lista vazia = nenhuma).
  // Um pedido mais antigo que o último é ignorado.
  let ultimoSalvas = 0;
  function atenderSalvas(url) {
    const md = /[?&]d=([^&]*)/.exec(url);
    const mt = /[?&]t=(\d+)/.exec(url);
    const t = mt ? Number(mt[1]) : 0;
    if (!md || t < ultimoSalvas) return;
    ultimoSalvas = t;
    let lista = null;
    try {
      lista = JSON.parse(decodeURIComponent(md[1]));
    } catch (e) {
      return;
    }
    filaPonte = filaPonte.then(() => {
      try {
        store.gravar('salvas', avaliador.limparSalvas(lista, cfg.MAX_ITENS_POR_LADO));
      } catch (e) {
        // sem gravar: as salvas valem só até fechar o app
      }
    });
  }

  // v7.8: "Abrir trade" dos Anúncios: PONTE + 'abrirtrade?u=<userId>&k=<chave>&t=<ms>'.
  // PRIMEIRO grava a marca "já abri" (FileManager é síncrono: já está no arquivo
  // quando a linha seguinte roda) e SÓ DEPOIS abre o Roblox. Assim a marca não se
  // perde se o iOS suspender o Scriptable logo depois que o Roblox abrir.
  let ultimoAbrir = '';
  function atenderAbrirTrade(url) {
    const mu = /[?&]u=(\d+)/.exec(url);
    const mk = /[?&]k=([^&]*)/.exec(url);
    const mt = /[?&]t=(\d+)/.exec(url);
    // O mesmo pedido duas vezes não abre o Roblox duas vezes.
    const id = (mt ? mt[1] : '') + '|' + (mk ? mk[1] : '');
    if (id === ultimoAbrir) return;
    ultimoAbrir = id;
    let chave = '';
    try {
      chave = mk ? decodeURIComponent(mk[1]) : '';
    } catch (e) {
      chave = '';
    }
    if (chave) {
      try {
        // v8.1: chave 'spam|<userId>|<assetId>' = aba Spam trade (dados/spam.json).
        if (spam.ehChaveSpam(chave)) spam.marcarEnviado(store, cfg, chave, Date.now());
        else anuncios.marcarAberto(store, cfg, chave, Date.now());
      } catch (e) {
        // sem gravar: a marca vale só até fechar o app (a página já marcou)
      }
    }
    if (mu && typeof Safari !== 'undefined') Safari.open('https://www.roblox.com/users/' + mu[1] + '/trade');
  }

  // v7.9 (AN-6): "Desmarcar" dos Anúncios: PONTE + 'desmarcartrade?k=<chave>&t=<ms>'.
  // Só apaga a marca "já abri" do arquivo (a página já tirou na hora).
  let ultimoDesmarcar = '';
  function atenderDesmarcarTrade(url) {
    const mk = /[?&]k=([^&]*)/.exec(url);
    const mt = /[?&]t=(\d+)/.exec(url);
    const id = (mt ? mt[1] : '') + '|' + (mk ? mk[1] : '');
    if (id === ultimoDesmarcar) return;
    ultimoDesmarcar = id;
    let chave = '';
    try {
      chave = mk ? decodeURIComponent(mk[1]) : '';
    } catch (e) {
      chave = '';
    }
    if (!chave) return;
    try {
      if (spam.ehChaveSpam(chave)) spam.desmarcarEnviado(store, cfg, chave);
      else anuncios.desmarcarAberto(store, cfg, chave);
    } catch (e) {
      // sem gravar: a marca volta na próxima abertura (a página já tirou)
    }
  }

  // v8.2: ponte da chegada dos itens do Perfil: PONTE + 'chegada?t=<ms>'. Busca só o
  // que falta (fila própria, devagar) e devolve { uaid: ms } em window.receberChegadas.
  let filaChegada = Promise.resolve();
  let chegadaPedida = false;
  function atenderChegada() {
    if (chegadaPedida) return;
    chegadaPedida = true;
    filaChegada = filaChegada.then(async () => {
      let mapa = null;
      try {
        mapa = await chegada.atualizar(store, itens, dados.roblox ? dados.roblox.itens : [], dados.usuario.id);
      } catch (e) {
        mapa = null;
      }
      if (!mapa) return;
      try {
        await chegada.agendarHold(cfgHold(), itens, mapa);
      } catch (e) {
        // sem agendar: tenta na próxima abertura
      }
      try {
        await wv.evaluateJavaScript('window.receberChegadas && window.receberChegadas(' + avaliador.serializar(mapa) + ')', false);
      } catch (e) {
        // página fechada: ignora
      }
    });
  }

  // v8.2: anúncio velho: PONTE + 'velho?p=<userId>:<assetId>,...&t=<ms>'. Cada pessoa
  // conferida volta em window.receberVelho({ k, own, inv, aid }); no fim, { fim: true }.
  let filaVelho = Promise.resolve();
  function atenderVelho(url) {
    const m = /[?&]p=([\d:,]*)/.exec(url);
    const mb = /[?&]b=(\d+)/.exec(url);
    const busca = mb ? mb[1] : '';
    const pares = m ? m[1].split(',').filter(Boolean).map((x) => x.split(':')).filter((x) => x.length === 2).slice(0, 15) : [];
    const mandar = async (x) => {
      try {
        await wv.evaluateJavaScript('window.receberVelho && window.receberVelho(' + avaliador.serializar(x) + ')', false);
      } catch (e) {
        // página fechada: ignora
      }
    };
    filaVelho = filaVelho.then(async () => {
      let fim = { fim: true };
      try {
        const r = await velho.verificar(store, pares, mandar, busca);
        if (r && r.parou) fim = { fim: true, parou: true };
      } catch (e) {
        fim = { fim: true, erro: e.message || String(e) };
      }
      await mandar(fim);
    });
  }

  // Ponte de "Ver donos" e do saldo de Robux (spam.js): PONTE + 'spam?a=<ação>&...'. Fila
  // própria (a página do item leva segundos e não pode segurar as outras pontes). A resposta volta em window.receberSpam; ações que só gravam não respondem.
  let filaSpam = Promise.resolve();
  function atenderSpam(url) {
    const q = spam.lerQuery(url);
    filaSpam = filaSpam.then(async () => {
      let r = null;
      try {
        r = await spam.responder(store, cfg, q);
      } catch (e) {
        r = { a: q.a, q: q.q, i: q.i, erro: e.message || String(e) };
      }
      if (!r) return;
      try {
        await wv.evaluateJavaScript('window.receberSpam && window.receberSpam(' + avaliador.serializar(r) + ')', false);
      } catch (e) {
        // página fechada ou sem a função: ignora
      }
    });
  }

  // v9: "Avisos no iPhone" (Ajustes): PONTE + 'avisos?q=over|mudou&v=0|1'.
  function atenderAvisos(url) {
    const m = /[?&]q=(over|mudou)&v=([01])/.exec(url);
    if (!m) return;
    filaPonte = filaPonte.then(async () => {
      try {
        notificacoes.gravarLigados(store, m[1], m[2] === '1');
        // O aviso de saída do hold já fica agendado no iPhone: entra ou sai na hora.
        if (m[1] === 'mudou') await chegada.agendarHold(cfgHold(), itens, chegada.ler(store, itens));
      } catch (e) {
        // sem gravar: a escolha vale só até fechar o app
      }
    });
  }

  // v9: a fila de anúncios: PONTE + 'fila?a=<ação>&u=<conta>&...' (ACOES, ajuda-base.js). Fila
  // própria, para não segurar as outras pontes; a página recebe receberFila(estado, resposta).
  let filaAds = Promise.resolve();
  function atenderFila(url) {
    const q = {};
    for (const par of url.slice(url.indexOf('?') + 1).split('&')) q[par.split('=')[0]] = decodeURIComponent(par.slice(par.indexOf('=') + 1));
    filaAds = filaAds.then(async () => {
      let r;
      try {
        r = await motor.atender(store, dados.usuario.id, q);
      } catch (e) {
        r = { falhou: true };
      }
      await mandarFila(r);
    }).catch(() => {});
  }
  function mandarFila(r) {
    return naPagina(pgFila, [motor.paraPagina(store, dados.usuario.id), r]);
  }
  // Com o app aberto: confere de 15 em 15 s (só o arquivo) e publica assim que libera.
  async function girarFila() {
    while (!fechada) {
      try {
        if (!carregando && !desistiu && !trocandoConta && await motor.rodar(store, dados.usuario.id, true, dados.rolimons)) await mandarFila({});
      } catch (e) {
        // tenta na próxima volta
      }
      await esperar(15000);
    }
  }

  // v9: trocar de conta (Ajustes): PONTE + 'conta?n=<nome no Roblox>'. Deu certo = a tela é
  // refeita com a conta nova; não deu = fica a de antes e a página recebe receberConta.
  let trocandoConta = false;
  function atenderConta(url) {
    const m = /[?&]n=(\w{3,20})(&|$)/.exec(url);
    trocandoConta = true;
    filaPonte = filaPonte.then(async () => {
      let r;
      try {
        // Espera a atualização por trás acabar (ela ainda é da conta de antes).
        for (let k = 0; k < 60 && (recarregando || carregando); k++) await esperar(1000);
        recarregando = true;
        r = m ? await trocarConta(m[1]) : { semNome: true };
      } catch (e) {
        r = { erro: e.message || String(e), semNome: /não encontrado/.test(String(e.message)) };
      }
      recarregando = false;
      trocandoConta = false;
      if (r) await naPagina(pgConta, r);
    }).catch(() => {});
  }
  async function trocarConta(nome) {
    const u = await api.buscarUsuario(nome);
    if (u.id === ajustes.userId) return { igual: true };
    const era = { ajustes, dados, itens };
    trocarArquivos(store, era.ajustes.userId, u.id);
    ajustes = { username: u.nome, userId: u.id, nomeReal: u.nome, userIdDe: u.nome, escolhida: 1 };
    try {
      store.gravar('ajustes', ajustes);
      await montarTudo({ soDados: true, inicio: { aba: null } });
    } catch (e) {
      ajustes = era.ajustes;
      dados = era.dados;
      itens = era.itens;
      trocarArquivos(store, u.id, ajustes.userId);
      store.gravar('ajustes', ajustes);
      throw e;
    }
    diarioAntes = null;
    ultimaRecarga = Date.now();
    await mostrarDados({ aba: 'ajustes' });
    await naPagina(pgContaTrocada, era.ajustes.nomeReal || era.ajustes.username);
    return null;
  }

  // v6.1: ponte do diário: PONTE + 'diario?acao=sim|nao|apagar&id=<n>&r=<robux>'.
  // Grava no arquivo do diário e devolve o estado salvo para a página.
  // v9: acao=desfazer volta a última mudança (diarioAntes = como estava antes dela).
  let diarioAntes = null;
  function atenderDiario(url) {
    const ma = /[?&]acao=([a-z]+)/.exec(url);
    const mi = /[?&]id=(\d+)/.exec(url);
    const mr = /[?&]r=(-?\d+)/.exec(url);
    const acao = ma ? ma[1] : '';
    const id = mi ? Number(mi[1]) : 0;
    const robux = mr ? Number(mr[1]) : 0;
    // v8.10: trade anotada à mão: acao=manual&d=<ms>&r=<robux>&s=<asset>:<v>,...&e=<asset>:<v>,...
    const lista = (chave) => {
      const m = new RegExp('[?&]' + chave + '=([0-9:,]*)').exec(url);
      if (!m || !m[1]) return [];
      return m[1].split(',').map((p) => p.split(':')).filter((p) => p.length === 2).map((p) => ({ a: p[0], v: Number(p[1]) }));
    };
    filaPonte = filaPonte.then(async () => {
      let res;
      try {
        const antes = acao === 'desfazer' ? null : diario.copiar(store);
        if (acao === 'desfazer') diario.voltar(store, diarioAntes);
        else if (acao === 'manual') {
          const md = /[?&]d=(\d+)/.exec(url);
          diario.adicionarManual(store, dados.rolimons, { data: md ? Number(md[1]) : 0, robux, saiu: lista('s'), entrou: lista('e') });
        } else if (!id) throw new Error('pedido sem id');
        else if (acao === 'sim' || acao === 'nao') diario.responder(store, id, acao === 'sim', robux);
        else if (acao === 'apagar') diario.apagar(store, id);
        else throw new Error('ação desconhecida: ' + acao);
        diarioAntes = antes;
        res = diario.paraPagina(store, dados.rolimons, dados.usuario.id);
      } catch (e) {
        res = { erro: e.message || String(e) };
      }
      try {
        await wv.evaluateJavaScript('window.receberDiario && window.receberDiario(' + avaliador.serializar(res) + ')', false);
      } catch (e) {
        // página fechada ou sem a função: ignora
      }
    });
  }

  // v6.11: o arquivo guardado (dados/cartoes.json) é gravado a cada mudança
  // (se o app fechar no meio da fila, nada do que já veio se perde).
  function gravarGuardados() {
    try {
      cartao.gravarGuardados(store, guardados);
    } catch (e) {
      // segue só na memória desta abertura
    }
  }

  // Página do item no Rolimon's, uma busca por item de cada vez (a tela do item
  // e a fila das linhas nunca buscam o mesmo item juntas). Guarda se respondeu.
  const paginasEmCurso = {};
  function buscarPagina(id) {
    if (!paginasEmCurso[id]) {
      paginasEmCurso[id] = cartao.lerPagina(id)
        .catch((e) => ({ id, em: Date.now(), paginaOk: false, status: e.status || 0, erroPagina: e.message || String(e), diag: [], faltou: [] }))
        .then((pag) => {
          delete paginasEmCurso[id];
          if (pag.paginaOk) {
            cartao.guardarPagina(guardados, pag);
            gravarGuardados();
          } else if ([0, 403, 429, 503].indexOf(pag.status) < 0) {
            // DD-5: a página veio sem vendas/dia nem Best: fica o guardado anterior e a
            // fila só tenta de novo daqui a CARTAO_FALHA_H. Bloqueio ou falta de rede
            // não é culpa do item: não marca (a pausa da fila já segura).
            cartao.marcarFalhaPagina(guardados, id);
            gravarGuardados();
          }
          return pag;
        });
    }
    return paginasEmCurso[id];
  }

  // Manda a linha nova de um item para a página (a página acha
  // as linhas pelo data-asset) e o resumo da fila para o Diagnóstico.
  // v6.12: semDado = manda null quando não há nada guardado (o Avaliar para de
  // mostrar "…/dia" naquele item).
  async function enviarLinha(id, semDado, fim) {
    const mapa = {};
    const l = cartao.linha(guardados, id);
    if (l) mapa[id] = l;
    else if (semDado) mapa[id] = null;
    // v8.23: sv = a página do item foi lida e não trouxe vendas/dia (não é falha de busca).
    const pg = guardados.itens[id] && guardados.itens[id].p;
    if (semDado && pg && typeof pg.vendasDia !== 'number') mapa[id] = Object.assign({ v: null, c: '', tv: null, tb: null, b: null }, l, { sv: 1 });
    try {
      // No máximo 10 s, como em naPagina: a página trocada no meio não pode parar a fila.
      await Promise.race([
        wv.evaluateJavaScript(
          'window.receberLinhas && window.receberLinhas(' + avaliador.serializar(mapa) + ',' + avaliador.serializar(resumoFila()) + (fim ? ',true' : '') + ')',
          false
        ),
        esperar(10000),
      ]);
    } catch (e) {
      // página fechada ou sem a função: ignora
    }
  }

  // v6.9: card do item. PONTE + 'cartao?id=<assetId>'. v6.11: usa a página que a
  // fila das linhas guardou há até CARTAO_CACHE_MIN; senão, busca agora. O que
  // vier atualiza também a linha do item. Fora da filaPonte: não segura as miniaturas.
  function atenderCartao(url) {
    const m = /[?&]id=(\d+)/.exec(url);
    if (!m) return;
    const id = m[1];
    (async () => {
      let res;
      try {
        let pag = cartao.paginaGuardada(guardados, id, cfg.CARTAO_CACHE_MIN);
        if (!pag) pag = await buscarPagina(id);
        res = await cartao.carregar(id, dados.rolimons, pag);
        if (res.best && res.bestFonte === 'Roblox') {
          cartao.guardarBest(guardados, id, res.best, 'Roblox');
          gravarGuardados();
        }
        // v8.8.0: o Best da tela do item é o MESMO dos Anúncios e do Perfil: o mais
        // recente guardado (e.b), e não o da página guardada, que pode ser mais velha.
        const gb = guardados.itens[id] && guardados.itens[id].b;
        if (gb && gb.preco > 0 && gb.preco !== res.best) {
          res.best = gb.preco;
          res.bestFonte = gb.fonte;
          if (res.rap != null) res.depois = Math.round(res.rap + (res.best - res.rap) / 10);
        }
      } catch (e) {
        res = { id, em: Date.now(), erro: e.message || String(e) };
      }
      try {
        await wv.evaluateJavaScript('window.receberCartao && window.receberCartao(' + avaliador.serializar(res) + ')', false);
      } catch (e) {
        // página fechada ou sem a função: ignora
      }
      enviarLinha(id);
    })();
  }

  // ---------- v6.11: fila das linhas (vendas/dia e Best Price) ----------
  // A página pede PONTE + 'linhas' uns segundos depois de abrir. Um item por vez, do maior value
  // para o menor: página do Rolimon's se as vendas guardadas tiverem mais de
  // CARTAO_LINHA_PAGINA_H; senão, só o Best do Roblox se tiver mais de
  // CARTAO_LINHA_BEST_MIN. Recusa (429/403) ou 3 falhas seguidas pausam aquela
  // fonte até o fim do bloqueio (ou 5 min). Falha = fica o último guardado.
  const fila = {
    ids: [],
    vistos: {},
    avisar: {},
    rodando: false,
    pausaRol: null,
    pausaRbx: null,
    ate: { rol: 0, rbx: 0 }, // quando cada pausa acaba (antes só acabava fechando o app)
    falhasRol: 0,
    falhasRbx: 0,
    n: { pagina: 0, best: 0, guardado: 0, semRbx: 0, falhas: 0, adiadas: 0 },
    ultimoErro: null,
    // DD-4: páginas do Rolimon's pedidas pela fila nesta abertura (máx. PAGINAS_POR_ABERTURA).
    paginasPedidas: 0,
  };
  // DD-4: no máximo 20 páginas por abertura (a lista vem do maior value para o menor);
  // o resto fica para a próxima. Os itens pedidos pelo Avaliar não entram na conta.
  const PAGINAS_POR_ABERTURA = cfg.CARTAO_LINHA_PAGINAS_MAX || 20;

  function resumoFila() {
    const n = fila.n;
    const p = [];
    if (n.pagina) p.push(n.pagina + (n.pagina === 1 ? " página do Rolimon's" : " páginas do Rolimon's"));
    if (n.best) p.push(n.best + ' Best pelo Roblox');
    if (n.guardado) p.push(n.guardado + ' já guardados');
    if (n.semRbx) p.push(n.semRbx + " sem preço no Roblox (usam o Best do Rolimon's)");
    if (n.falhas) p.push(n.falhas + ' falharam (último: ' + fila.ultimoErro + ')');
    if (n.adiadas) p.push(n.adiadas + ' páginas ficaram para a próxima abertura');
    if (fila.pausaRol) p.push("Rolimon's pausado (" + fila.pausaRol + ')');
    if (fila.pausaRbx) p.push('Roblox pausado (' + fila.pausaRbx + ')');
    p.push(fila.rodando ? 'na fila: ' + (fila.ids.length + 1) : 'terminado');
    return 'Linhas: ' + p.join(' · ');
  }

  function falhou(fonte, e) {
    const st = (e && e.status) || 0;
    const msg = (e && (e.message || e.erroPagina)) || String(e);
    fila.n.falhas++;
    fila.ultimoErro = (fonte === 'rol' ? "Rolimon's " : 'Roblox ') + msg;
    const k = fonte === 'rol' ? 'falhasRol' : 'falhasRbx';
    fila[k]++;
    if (st === 429 || st === 403 || fila[k] >= 3) {
      fila[fonte === 'rol' ? 'pausaRol' : 'pausaRbx'] = st ? 'HTTP ' + st : fila[k] + ' falhas seguidas';
      const bloq = fonte === 'rol' ? api.estadoBloqueio() : null;
      fila.ate[fonte] = bloq ? bloq.ate : Date.now() + 5 * 60000;
    }
  }

  function soltarPausas() {
    const agora = Date.now();
    if (fila.pausaRol && agora > fila.ate.rol) {
      fila.pausaRol = null;
      fila.falhasRol = 0;
    }
    if (fila.pausaRbx && agora > fila.ate.rbx) {
      fila.pausaRbx = null;
      fila.falhasRbx = 0;
    }
  }

  // A pausa entre as páginas agora é o ritmo do Rolimon's (api.pausarRede('rolimons'),
  // dentro de api.buscarPaginaItem): DD-4.
  async function atualizarLinha(id, doAvaliar) {
    soltarPausas();
    const agora = Date.now();
    const e0 = guardados.itens[id] || {};
    // DD-5: depois de uma falha, só tenta de novo daqui a CARTAO_FALHA_H horas.
    const falhouHaPouco = e0.pf && agora - e0.pf < cartao.CARTAO_FALHA_H * 3600000;
    let paginaVelha = (!e0.p || agora - e0.p.em > cfg.CARTAO_LINHA_PAGINA_H * 3600000) && !falhouHaPouco;
    let adiada = false;
    if (paginaVelha && !doAvaliar && fila.paginasPedidas >= PAGINAS_POR_ABERTURA) {
      fila.n.adiadas++;
      paginaVelha = false;
      adiada = true;
    }
    let mudou = false;
    if (paginaVelha && !fila.pausaRol) {
      if (!doAvaliar) fila.paginasPedidas++;
      const pag = await buscarPagina(id);
      if (pag.paginaOk) {
        fila.n.pagina++;
        fila.falhasRol = 0;
        mudou = true;
      } else {
        falhou('rol', { status: pag.status, message: pag.erroPagina });
      }
    }
    const e = guardados.itens[id] || {};
    const bestVelho = !e.b || Date.now() - e.b.em > cfg.CARTAO_LINHA_BEST_MIN * 60000;
    // Roblox sem preço para este item (clássico ou ninguém vendendo): não pergunta
    // de novo por CARTAO_LINHA_PAGINA_H; o Best fica o do Rolimon's.
    const semRbx = e.semRbx && Date.now() - e.semRbx < cfg.CARTAO_LINHA_PAGINA_H * 3600000;
    if (bestVelho && semRbx) fila.n.semRbx++;
    if (bestVelho && !semRbx && !fila.pausaRbx) {
      try {
        const r = await api.buscarMenorPreco(id);
        cartao.guardarBest(guardados, id, r.preco, 'Roblox');
        delete cartao.entrada(guardados, id).semRbx;
        fila.n.best++;
        fila.falhasRbx = 0;
        mudou = true;
      } catch (err) {
        if (err && err.status === 200) {
          // respondeu, mas sem preço
          cartao.entrada(guardados, id).semRbx = Date.now();
          fila.n.semRbx++;
          mudou = true;
        } else {
          falhou('rbx', err);
        }
      }
    }
    if (!mudou && !paginaVelha && !adiada && !bestVelho) fila.n.guardado++;
    if (mudou) {
      gravarGuardados();
      await enviarLinha(id);
    }
  }

  async function rodarFila() {
    if (fila.rodando) return;
    fila.rodando = true;
    while (fila.ids.length && !fechada) {
      const id = fila.ids.shift();
      try {
        await atualizarLinha(id, !!fila.avisar[id]);
      } catch (e) {
        fila.n.falhas++;
        fila.ultimoErro = e.message || String(e);
      }
      // v6.12: item pedido pelo Avaliar sempre tem resposta (mesmo sem dado).
      if (fila.avisar[id]) {
        delete fila.avisar[id];
        await enviarLinha(id, true);
      }
    }
    fila.rodando = false;
    await enviarLinha('0', false, true);
  }

  // Itens que as Ideias já pediram nesta abertura: a página trocada continua a conta (plano.js).
  let ideiasGasto = 0;
  function atenderLinhas(url) {
    // v6.12: PONTE + 'linhas?ids=1,2,3' = itens da proposta do Avaliar. Furam a
    // fila (vão para a frente); os que já estão guardados há menos de
    // CARTAO_LINHA_PAGINA_H não buscam nada de novo.
    const mi = /[?&]ids=([\d,]+)/.exec(url);
    if (mi) {
      const ids = [];
      for (const id of mi[1].split(',')) {
        if (!id || ids.indexOf(id) >= 0 || ids.length >= 2 * cfg.MAX_ITENS_POR_LADO) continue;
        ids.push(id);
        fila.vistos[id] = true;
        fila.avisar[id] = true;
        const k = fila.ids.indexOf(id);
        if (k >= 0) fila.ids.splice(k, 1);
      }
      if (/[?&]i=1/.test(url)) ideiasGasto += ids.length;
      fila.ids = ids.concat(fila.ids);
      rodarFila();
      return;
    }
    // A lista já vem do maior value para o menor (analise.montarItens).
    for (const i of itens || []) {
      const id = String(i.assetId);
      if (fila.vistos[id]) continue;
      fila.vistos[id] = true;
      fila.ids.push(id);
    }
    rodarFila();
  }

  // v9: os itens se atualizam sozinhos, ao abrir e ao voltar para o app (atualizarPorTras).
  // Um pedido por vez. Se der erro, a tela antiga fica e a página recebe receberRecarga({ erro }).
  let recarregando = false;
  let ultimaRecarga = Date.now(); // última busca, com ou sem sucesso
  let naTela = null; // o resultado que está na tela

  // Troca a página pelos dados que já estão em `dados` (sem rede). Entra na filaPonte
  // para vir DEPOIS do que a página mandou gravar (alvos, itens desmarcados, Diário).
  function trocarTela(aba) {
    const p = filaPonte.then(async () => {
      if (fechada) return;
      await mostrarDados({ aba }, JSON.parse((await naPagina(pgInicio)) || 'null'));
      await naPagina(pgPreparar, false);
    });
    filaPonte = p.catch(() => {});
    return p;
  }
  async function mostrarDados(inicio, telaInicio) {
    trocaEspera++; // a tela já sai com os dados mais novos
    const novo = await montarTudo({ pronto: dados, inicio });
    fila.ids = [];
    fila.vistos = {};
    fila.avisar = {};
    // DD-19: a página nova pede a chegada de novo.
    chegadaPedida = false;
    naTela = novo;
    novo.ideiasGasto = ideiasGasto;
    novo.inicioTela = telaInicio;
    await carregar(html.gerar(novo, cfg), 8000);
    desistiu = false;
  }

  // ---------- Vigia da página ----------
  // O loadHTML só termina depois das fotos da internet: com sinal fraco, segue sem ele
  // (a página já está montada). Erro dele também não derruba nada: a vigia recarrega.
  let carregando = 0;
  let avisouViva = false; // a página que está na tela chamou PONTE + 'viva'
  let desistiu = false; // a tela do motivo, com "Tentar de novo", está aberta
  let tentativas = 0; // recargas seguidas da vigia
  let abaViva = null; // última aba que a página disse
  async function carregar(texto, ms) {
    carregando++;
    avisouViva = false;
    try {
      await Promise.race([Promise.resolve(wv.loadHTML(texto)).catch(() => null), esperar(ms)]);
    } finally {
      carregando--;
    }
  }
  async function perguntarVida() {
    try {
      const r = await Promise.race([wv.evaluateJavaScript(PERGUNTA_VIDA, false), esperar(3000)]);
      return typeof r === 'string' ? r : null;
    } catch (e) {
      return null;
    }
  }
  function anotarQueda(motivo) {
    abertura.quedas = abertura.quedas.slice(-4).concat([[Date.now() - abertura.ini, motivo]]);
    gravarAbertura();
  }
  // 1ª vez: recarrega sozinha. De novo em seguida: mostra o motivo com o botão.
  async function recuperar(motivo) {
    carregando++; // a vigia espera a recuperação inteira
    try {
      await recarregarPagina(motivo);
    } finally {
      carregando--;
    }
  }
  async function recarregarPagina(motivo) {
    anotarQueda(motivo);
    let porque = motivo;
    if (!tentativas) {
      tentativas = 1;
      try {
        await carregar(telaLeve('Abrindo de novo…'), 3000);
        if (fechada) return;
        await mostrarDados(abaViva ? { aba: abaViva } : null);
        // Resposta que a página morta nunca deu não pode segurar os próximos pedidos.
        filaPonte = Promise.race([filaPonte, esperar(15000)]);
        return;
      } catch (e) {
        porque = 'erro ao montar: ' + (e.message || String(e));
        anotarQueda(porque);
      }
    }
    if (fechada) return;
    desistiu = true;
    await carregar(telaLeve('O Trade Helper não abriu', 'Motivo: ' + porque + '. Se repetir, feche o Scriptable e abra de novo.', avaliador.PONTE), 4000);
  }
  function atenderTentar() {
    if (!desistiu) return;
    desistiu = false;
    tentativas = 0;
    recuperar('tocou em Tentar de novo').catch(() => {});
  }
  // Pergunta à página se ela está viva: de 1 em 1 s até a primeira resposta boa e depois
  // de 5 em 5 s (o iPhone também mata a página com o app no fundo).
  async function vigiar(aoAbrir) {
    let abriu = false; // a página que está na tela já respondeu bem
    let falhas = 0;
    let boas = 0;
    let semPintar = 0;
    let perguntaFunciona = false;
    let espera = 300;
    while (!fechada) {
      const t0 = Date.now();
      await esperar(espera);
      if (fechada) return;
      if (carregando || desistiu) {
        falhas = 0;
        espera = 1000;
        continue;
      }
      const vida = await perguntarVida();
      if (fechada) return;
      // Trocou de página no meio, ou o iPhone pausou o app (o relógio pulou): não conta.
      if (carregando || desistiu || Date.now() - t0 > espera + 6000) {
        falhas = 0;
        espera = 1000;
        continue;
      }
      if (vida !== null) perguntaFunciona = true;
      const [pronta, pintou, aba, estado, erro] = vida === null ? [] : vida.split('|');
      let motivo = null;
      let limite = 3;
      if (vida === null) {
        // Se a pergunta nunca funcionou neste iPhone, vale o aviso que a página mandou.
        if (!perguntaFunciona && avisouViva) motivo = null;
        else motivo = 'a página não respondeu';
      } else if (pronta !== '1') {
        motivo = estado === 'loading' ? 'a página não terminou de carregar' : 'a página ficou vazia';
        if (estado === 'loading') limite = 8;
      } else if (!abriu && pintou !== '1' && semPintar < 5) {
        // Carregou, mas o iPhone não desenhou nada: recarrega uma vez; depois só anota.
        semPintar++;
        if (semPintar < 5 || tentativas) {
          espera = 1000;
          continue;
        }
        motivo = 'a página carregou, mas não foi desenhada';
        limite = 1;
      }
      if (!motivo) {
        falhas = 0;
        espera = 5000;
        if (aba) abaViva = aba;
        if (!abriu) {
          abriu = true;
          boas = 0;
          anotar(!abertura.passos.some((p) => p[0] === 'respondeu') ? 'respondeu' : 'voltou');
          if (erro) anotarQueda('erro na página: ' + erro);
          if (vida !== null && pintou !== '1') anotarQueda('respondeu sem desenhar');
          aoAbrir();
        }
        // Um minuto bem: outra queda, mais tarde, ganha nova recarga sozinha.
        if (++boas >= 12) tentativas = 0;
        continue;
      }
      falhas++;
      espera = 1000;
      if (falhas < limite) continue;
      falhas = 0;
      semPintar = 0;
      abriu = false;
      await recuperar(motivo + (erro ? ' (' + erro + ')' : ''));
    }
  }

  function textoBloqueio() {
    const bloq = api.estadoBloqueio();
    if (!bloq) return null;
    const ate = new Date(bloq.ate);
    return "O Rolimon's está em pausa até " + String(ate.getHours()).padStart(2, '0') + ':' + String(ate.getMinutes()).padStart(2, '0');
  }

  // O que muda a aba Itens: item por item, disparos e fotos encontradas.
  function assinatura(r) {
    return JSON.stringify([
      r.itens.map((i) => [i.uaid, i.rap, i.value, i.demanda, i.tendencia, i.projected, i.hold]),
      r.disparos && r.disparos.por, Object.keys(r.miniaturas).length, !!r.avatar,
    ]);
  }
  function perguntasDoDiario() {
    try {
      return ((store.ler('diario') || {}).pendentes || []).map((p) => p.id);
    } catch (e) {
      return [];
    }
  }

  // Dados novos com a tela em uso: espera ela ficar parada (no Início ou em Itens) e troca.
  let trocaEspera = 0;
  async function trocarQuandoParar() {
    const eu = ++trocaEspera;
    while (!fechada && eu === trocaEspera) {
      if (!carregando && !recarregando && !desistiu && !trocandoConta) {
        const est = String((await naPagina(pgEstado)) || '1|inv').split('|');
        if (fechada || eu !== trocaEspera) return;
        if (est[0] === '0' && (est[1] === 'inv' || est[1] === 'inicio') && !recarregando && !carregando) {
          recarregando = true;
          try {
            await trocarTela(est[1]);
          } catch (e) {
            // fica a tela antiga; a próxima busca tenta de novo
          }
          recarregando = false;
          return;
        }
      }
      await esperar(3000);
    }
  }

  // Depois da abertura rápida: busca tudo (o mesmo que a abertura fazia antes) com a tela
  // já aberta. Mudou = a tela troca sozinha assim que estiver parada. Falhou = fica a tela
  // e um aviso curto (na volta ao app, sem aviso).
  async function atualizarPorTras(primeiro, quieto) {
    let trocar = false;
    recarregando = true;
    ultimaRecarga = Date.now();
    try {
      await naPagina(pgPreparar, true);
      const antes = assinatura(primeiro);
      const perguntas = perguntasDoDiario();
      // Catálogo com mais de 30 min: o Avaliar e os Anúncios também precisam do novo.
      const catalogoVelho = Date.now() - primeiro.diag.origem.valuesEm > 30 * 60000;
      let novo = null;
      try {
        novo = await montarTudo({ soDados: true, ritmo: true, inicio: { aba: null } });
      } catch (e) {
        novo = null;
      }
      if (fechada) return;
      const og = novo ? novo.diag.origem : {};
      const falhou = !novo || og.jogador === 'cache-antigo' || og.values === 'cache-antigo';
      const mudou = !!novo && (assinatura(novo) !== antes || (catalogoVelho && og.values !== 'cache-antigo') ||
        perguntasDoDiario().some((id) => perguntas.indexOf(id) < 0));
      trocar = mudou;
      await naPagina(pgPreparar, false);
      if (!mudou && falhou && !quieto) avisarRecarga(textoBloqueio() || 'sem resposta');
    } catch (e) {
      if (!quieto) avisarRecarga(e.message || String(e));
    } finally {
      recarregando = false;
    }
    if (trocar) trocarQuandoParar();
    else await naPagina(pgDados);
  }
  // A pessoa voltou para o app (PONTE + 'voltou', html-script.js): busca de novo, com pelo
  // menos 5 min desde a última busca e nunca durante uma pausa do Rolimon's.
  function atenderVoltou() {
    if (recarregando || carregando || desistiu || !naTela || Date.now() - ultimaRecarga < 5 * 60000 || textoBloqueio()) return;
    atualizarPorTras(naTela, true);
  }

  function avisarRecarga(erro) {
    wv.evaluateJavaScript('window.receberRecarga && window.receberRecarga(' + JSON.stringify({ erro }) + ')', false).catch(() => {});
  }

  // Links do menu de toque abrem fora do painel (Safari ou app do Roblox).
  wv.shouldAllowRequest = (req) => {
    const url = (req && req.url) || '';
    if (url.indexOf(avaliador.PONTE + 'viva') === 0) {
      avisouViva = true;
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'tentar') === 0) {
      atenderTentar();
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'voltou') === 0) {
      atenderVoltou();
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'cartao') === 0) {
      atenderCartao(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'linhas') === 0) {
      atenderLinhas(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'diario') === 0) {
      atenderDiario(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'meusitens') === 0) {
      atenderMeusItens(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'alvos') === 0) {
      atenderAlvos(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'salvas?') === 0) {
      atenderSalvas(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'abrirtrade') === 0) {
      atenderAbrirTrade(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'desmarcartrade') === 0) {
      atenderDesmarcarTrade(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'resumovisto') === 0) {
      try {
        resumo.gravarVisto(store, naTela && naTela.resumo, Date.now());
      } catch (e) {
        // tenta na próxima vez que abrir
      }
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'chegada') === 0) {
      atenderChegada();
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'velho?') === 0) {
      atenderVelho(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'spam?') === 0) {
      atenderSpam(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'avisos?') === 0) {
      atenderAvisos(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'fila?') === 0) {
      atenderFila(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'conta?') === 0) {
      atenderConta(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE + 'anuncios') === 0) {
      atenderAnuncios(url);
      return false;
    }
    if (url.indexOf(avaliador.PONTE) === 0) {
      atenderPonte(url);
      return false;
    }
    if (/^https:\/\/www\.(rolimons|roblox)\.com\//.test(url) && typeof Safari !== 'undefined') {
      Safari.open(url);
      return false;
    }
    return true;
  };
  let pagina;
  resultado.esperaDados = rapida; // o Início espera os dados da rede (atualizarPorTras)
  try {
    pagina = html.gerar(resultado, cfg);
  } catch (e) {
    // Com os dados guardados a página não montou: tenta com os da rede antes de desistir.
    if (!rapida) throw e;
    rapida = false;
    resultado = await montarTudo({});
    pagina = html.gerar(resultado, cfg);
  }
  naTela = resultado;
  abertura.kb = Math.round(pagina.length / 1024);
  anotar('página montada');
  // Primeiro carrega (no máximo 4 s), depois mostra: mostrar antes deixava a janela preta.
  // Nada de evaluateJavaScript antes do present (já deixou a janela em branco no Scriptable).
  await carregar(pagina, 4000);
  anotar('carregou');
  const tela = wv.present(true);
  const fechou = () => { fechada = true; };
  tela.then(fechou, fechou);
  anotar('mostrou');
  // O resto espera a página responder: dados novos não podem trocar uma tela que não abriu.
  const respondeu = new Promise((ok) => { vigiar(ok).catch(ok); });
  await Promise.race([respondeu, tela, esperar(20000)]);
  // Aberto pelo toque num aviso: vai direto para o anúncio ou o item dele.
  if (fechada) rapida = false;
  else if (pedido.anuncio) await naPagina(pgAbrirAnuncio, pedido.anuncio);
  else if (pedido.item) {
    const linha = dados.rolimons[pedido.item];
    await naPagina(pgAbrirItem, {
      id: pedido.item,
      nome: (Array.isArray(linha) && linha[0]) || 'Item ' + pedido.item,
    });
  }
  if (rapida) atualizarPorTras(resultado);
  girarFila();
  await tela;
  fechada = true;
  anotar('fechou');
}

module.exports = { executar };
