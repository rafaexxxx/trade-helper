// Acesso às APIs públicas (somente leitura): Roblox e Rolimon's.
const cfg = require('config');

function esperar(ms) {
  return new Promise((resolve) => Timer.schedule(ms, false, resolve));
}

function erroApi(mensagem, status, texto, url) {
  const e = new Error(mensagem);
  e.status = status;
  e.url = url;
  e.trecho = texto ? String(texto).slice(0, 300) : '';
  return e;
}

// ---------- v8.5.3: BLOQUEIO do Rolimon's (vale para o app inteiro) ----------
// 403 (Cloudflare), 429 ou 503 do rolimons.com = bloqueio por excesso de pedidos: todos os pedidos ao
// rolimons.com passam a falhar na hora (status 429, e.bloqueado) até "ate". A pausa cresce a cada
// bloqueio seguido: 5, 15, 30 min. Fica em dados/bloqueio.json (sobrevive a fechar o app).
const ESCADA_BLOQUEIO_MIN = [5, 15, 30];
let BLOQ = { ate: 0, seguidos: 0, em: 0, motivo: '' };
let ARM_BLOQ = null;

function ligarBloqueio(store) {
  if (ARM_BLOQ === store) return;
  ARM_BLOQ = store;
  try {
    const b = store.ler('bloqueio');
    if (b && typeof b === 'object') BLOQ = { ate: Number(b.ate) || 0, seguidos: Number(b.seguidos) || 0, em: Number(b.em) || 0, motivo: String(b.motivo || '') };
  } catch (e) {
    // sem arquivo: começa livre
  }
}

function gravarBloqueio() {
  try {
    if (ARM_BLOQ) ARM_BLOQ.gravar('bloqueio', BLOQ);
  } catch (e) {
    // sem gravar: vale só nesta execução
  }
}

function ehRolimons(url) {
  return /rolimons\.com/i.test(String(url));
}

// DD-8: o widget é outro processo: relê o arquivo (no máximo a cada 15 s) para
// enxergar o bloqueio que ele marcou com o app aberto. Vale sempre o mais longo.
let LIDO_BLOQ = 0;
function relerBloqueio() {
  if (!ARM_BLOQ || Date.now() - LIDO_BLOQ < 15000) return;
  LIDO_BLOQ = Date.now();
  try {
    const b = ARM_BLOQ.ler('bloqueio');
    if (b && Number(b.ate) > BLOQ.ate) BLOQ = { ate: Number(b.ate), seguidos: Number(b.seguidos) || 1, em: Number(b.em) || 0, motivo: String(b.motivo || '') };
  } catch (e) {
    // sem reler: vale o que está na memória
  }
}

// null = livre; senão { ate, seguidos, motivo }.
function estadoBloqueio() {
  relerBloqueio();
  return BLOQ.ate > Date.now() ? { ate: BLOQ.ate, seguidos: BLOQ.seguidos, motivo: BLOQ.motivo } : null;
}

function marcarBloqueio(motivo) {
  if (BLOQ.ate > Date.now()) return;
  BLOQ.seguidos = Math.min((BLOQ.seguidos || 0) + 1, ESCADA_BLOQUEIO_MIN.length);
  BLOQ.em = Date.now();
  BLOQ.ate = BLOQ.em + ESCADA_BLOQUEIO_MIN[BLOQ.seguidos - 1] * 60000;
  BLOQ.motivo = String(motivo || 'bloqueio');
  gravarBloqueio();
}

// Um pedido ao rolimons.com deu certo depois da pausa: o próximo bloqueio volta a começar em 5 min.
function sucessoRede(url) {
  if (ehRolimons(url) && BLOQ.seguidos && BLOQ.ate <= Date.now()) {
    BLOQ.seguidos = 0;
    gravarBloqueio();
  }
}

function erroBloqueio(url, motivo) {
  const e = erroApi("Rolimon's bloqueou (" + motivo + ')', 429, '', url);
  e.bloqueado = true;
  return e;
}

function checarBloqueio(url) {
  if (ehRolimons(url) && estadoBloqueio()) throw erroBloqueio(url, 'em pausa');
}

// Marca o bloqueio se a resposta for 403/429/503 do rolimons.com. Devolve true se marcou.
function notarResposta(url, status) {
  if (ehRolimons(url) && (status === 403 || status === 429 || status === 503)) {
    marcarBloqueio('HTTP ' + status);
    return true;
  }
  return false;
}

// GET/POST com novas tentativas para 429, 5xx e falhas de rede.
async function requisitar(url, opcoes) {
  opcoes = opcoes || {};
  checarBloqueio(url);
  let ultimoErro = null;
  for (let t = 1; t <= cfg.TENTATIVAS; t++) {
    const r = new Request(url);
    // No widget o iOS dá pouco tempo: sem resposta em 8 s, usa o guardado.
    r.timeoutInterval = config.runsInWidget ? 8 : 25;
    r.headers = { Accept: 'application/json' };
    if (opcoes.method) r.method = opcoes.method;
    if (opcoes.body) {
      r.body = JSON.stringify(opcoes.body);
      r.headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    }

    let texto;
    try {
      texto = await r.loadString();
    } catch (e) {
      ultimoErro = erroApi('Falha de rede: ' + (e.message || e), 0, '', url);
      if (t < cfg.TENTATIVAS) await esperar(1000 * t);
      continue;
    }

    const status = r.response ? r.response.statusCode : 0;
    if (status === 200) {
      try {
        const j = JSON.parse(texto);
        sucessoRede(url);
        return j;
      } catch (e) {
        // HTML no lugar do JSON (página do Cloudflare etc.) do rolimons.com também é bloqueio.
        if (ehRolimons(url) && /^\s*<|cloudflare|just a moment/i.test(String(texto || '').slice(0, 600))) {
          marcarBloqueio('HTML em vez de JSON');
          throw erroBloqueio(url, 'HTML');
        }
        throw erroApi('A resposta não veio em JSON', status, texto, url);
      }
    }
    if ((status === 403 || status === 429 || status === 503) && notarResposta(url, status)) throw erroBloqueio(url, 'HTTP ' + status);
    if (status === 429 || status >= 500) {
      ultimoErro = erroApi('HTTP ' + status + (status === 429 ? ' (muitas requisições)' : ''), status, texto, url);
      if (t < cfg.TENTATIVAS) await esperar(2500 * t);
      continue;
    }
    throw erroApi('HTTP ' + status, status, texto, url);
  }
  if (ultimoErro && notarResposta(url, ultimoErro.status)) throw erroBloqueio(url, 'HTTP ' + ultimoErro.status);
  throw ultimoErro;
}

// Usa o dado salvo se for recente; se a rede falhar, usa o salvo mesmo que antigo.
// DD-2: devolve também salvoEm (ms de quando o dado foi salvo = a hora DOS DADOS).
async function comCache(store, chave, minutos, buscar, avisos, rotulo) {
  const salvo = store.ler(chave);
  const idadeMin = salvo ? (Date.now() - salvo.salvoEm) / 60000 : Infinity;
  // idade negativa = o relógio do iPhone voltou: não confia no salvo.
  if (salvo && idadeMin >= 0 && idadeMin < minutos) return { dados: salvo.dados, origem: 'cache', salvoEm: Number(salvo.salvoEm) || 0 };
  try {
    const dados = await buscar();
    const agora = Date.now();
    try {
      store.gravar(chave, { salvoEm: agora, dados });
    } catch (e) {
      // sem gravar (iPhone cheio): o dado novo vale do mesmo jeito nesta abertura
    }
    return { dados, origem: 'rede', salvoEm: agora };
  } catch (e) {
    if (salvo) {
      avisos.push('Não consegui atualizar ' + rotulo + ' (' + e.message + '). Mostrando dados salvos de ' + Math.round(idadeMin) + ' min atrás.');
      return { dados: salvo.dados, origem: 'cache-antigo', salvoEm: Number(salvo.salvoEm) || 0 };
    }
    throw e;
  }
}

// DD-2: cache antigo com mais de 30 min = "dados velhos" (hora em vermelho com "!").
const DADOS_VELHOS_MIN = 30;

async function buscarUsuario(username) {
  const j = await requisitar('https://users.roblox.com/v1/usernames/users', {
    method: 'POST',
    body: { usernames: [username], excludeBannedUsers: false },
  });
  const u = j && j.data && j.data[0];
  if (!u) throw new Error('Username "' + username + '" não encontrado no Roblox.');
  return { id: u.id, nome: u.name };
}

async function buscarInventario(userId) {
  const itens = [];
  let cursor = null;
  let paginas = 0;
  do {
    let url = 'https://inventory.roblox.com/v1/users/' + userId + '/assets/collectibles?limit=100&sortOrder=Asc';
    if (cursor) url += '&cursor=' + encodeURIComponent(cursor);
    let j;
    try {
      j = await requisitar(url);
    } catch (e) {
      if (e.status === 403) {
        e.message = 'O Roblox recusou o acesso ao inventário (HTTP 403). Confira se o inventário está público nas configurações de privacidade.';
      }
      throw e;
    }
    for (const item of j.data || []) itens.push(item);
    cursor = j.nextPageCursor;
    paginas++;
    if (cursor) await esperar(400);
  } while (cursor && paginas < 50);
  return { itens, paginas };
}

// Itens do jogador segundo o Rolimon's.
// Formato esperado (a confirmar): { success, playerAssets: { assetId: [uaid, ...] }, holds: [...], playerPrivacyEnabled, ... }
async function buscarJogadorRolimons(userId) {
  const j = await requisitar('https://api.rolimons.com/players/v1/playerassets/' + userId);
  if (!j || !j.success || !j.playerAssets) {
    throw erroApi("Resposta inesperada do Rolimon's (jogador)", 200, JSON.stringify(j || {}).slice(0, 300), 'playerassets');
  }
  const resto = {};
  for (const k of Object.keys(j)) if (k !== 'playerAssets') resto[k] = j[k];
  return {
    assets: j.playerAssets,
    holds: Array.isArray(j.holds) ? j.holds : [],
    privado: !!j.playerPrivacyEnabled,
    amostra: JSON.stringify(resto).slice(0, 400),
  };
}

// Catálogo de values do Rolimon's.
// v2 inclui itens novos/UGC; v1 só tem os limiteds clássicos e fica de reserva.
// Formato esperado nas duas:
// items[id] = [nome, sigla, rap, value, default_value, demanda, tendência, projected, hyped, rare]
const CATALOGOS = [
  { versao: 'v2', url: 'https://api.rolimons.com/items/v2/itemdetails' },
  { versao: 'v1', url: 'https://api.rolimons.com/items/v1/itemdetails' },
];

// Confere uma amostra para não mostrar dados embaralhados se o formato mudar.
function formatoValido(items) {
  const chaves = Object.keys(items);
  if (!chaves.length) return false;
  return chaves.slice(0, 25).every((k) => {
    const r = items[k];
    return Array.isArray(r) && r.length >= 10 && typeof r[0] === 'string' && typeof r[2] === 'number' && typeof r[3] === 'number';
  });
}

// A v1 não tem os itens novos: eles ficariam sem value, demanda e às vezes com RAP 0, e isso
// entraria no histórico e nos avisos. Se a v2 falhar e houver uma v2 salva há menos de 24 h,
// não usa a v1: o comCache mostra a salva.
function temV2Salva(store) {
  const s = store.ler('cache_catalogo');
  return !!(s && s.dados && s.dados.versao === 'v2' && Date.now() - Number(s.salvoEm) < GUARDADO_MAX_H * 3600000);
}

async function buscarItensRolimons(store) {
  const falhas = [];
  for (const c of CATALOGOS) {
    try {
      const j = await requisitar(c.url);
      if (!j || !j.success || !j.items) throw new Error('resposta sem items');
      if (!formatoValido(j.items)) {
        const primeiro = j.items[Object.keys(j.items)[0]];
        throw new Error('formato inesperado ' + JSON.stringify(primeiro).slice(0, 150));
      }
      return { items: j.items, qtd: j.item_count || Object.keys(j.items).length, versao: c.versao, falhas };
    } catch (e) {
      falhas.push(c.versao + ': ' + e.message);
      if (c.versao === 'v2' && temV2Salva(store)) break;
    }
  }
  throw new Error("Catálogo do Rolimon's indisponível (" + falhas.join(' | ') + ')');
}

// Endereços das miniaturas (API pública de thumbnails do Roblox), com cache.
// São opcionais: se falhar, o painel segue sem imagens.
// v7.0: as fotos ficam grandes nas telas novas (Vitrine, Anúncios), então o
// tamanho passou de 110x110 para 250x250. As guardadas no tamanho antigo (sem
// "t: 250") são buscadas de novo na próxima vez; até lá, servem as antigas.
// soGuardadas = true: não usa a rede (abertura rápida), devolve as que houver.
const MINIATURA_TAM = 250;
const MINIATURA_GUARDA_DIAS = 30;
async function buscarMiniaturas(store, assetIds, soGuardadas) {
  const cache = store.ler('miniaturas') || {};
  const validade = cfg.MINIATURAS_CACHE_HORAS * 3600000;
  const agora = Date.now();
  const novas = {};
  const faltando = soGuardadas ? [] : assetIds.filter((id, k) => assetIds.indexOf(id) === k && (!cache[id] || cache[id].t !== MINIATURA_TAM || agora - cache[id].em > validade));
  for (let i = 0; i < faltando.length; i += 100) {
    const lote = faltando.slice(i, i + 100);
    try {
      const j = await requisitar(
        'https://thumbnails.roblox.com/v1/assets?assetIds=' + lote.join(',') +
          '&returnPolicy=PlaceHolder&size=' + MINIATURA_TAM + 'x' + MINIATURA_TAM + '&format=Png&isCircular=false'
      );
      for (const d of j.data || []) {
        if (d.imageUrl && d.state === 'Completed') cache[String(d.targetId)] = novas[String(d.targetId)] = { url: d.imageUrl, em: agora, t: MINIATURA_TAM };
      }
    } catch (e) {
      // sem miniaturas desta vez
    }
  }
  if (Object.keys(novas).length) {
    // Relê antes de gravar: outra busca pode ter gravado enquanto esta esperava a
    // rede. DD-16: as que não são renovadas há 30 dias saem do arquivo.
    try {
      const junto = Object.assign(store.ler('miniaturas') || {}, novas);
      for (const id of Object.keys(junto)) if (!junto[id] || !(agora - junto[id].em < MINIATURA_GUARDA_DIAS * 86400000)) delete junto[id];
      store.gravar('miniaturas', junto);
    } catch (e) {
      // sem guardar: busca de novo na próxima
    }
  }
  const r = {};
  for (const id of assetIds) if (cache[id]) r[id] = cache[id].url;
  return r;
}

// Todas as miniaturas ainda válidas no cache (sem rede). Usado pelo avaliador.
function miniaturasEmCache(store) {
  const cache = store.ler('miniaturas') || {};
  const validade = cfg.MINIATURAS_CACHE_HORAS * 3600000;
  const agora = Date.now();
  const r = {};
  for (const id of Object.keys(cache)) {
    if (cache[id] && cache[id].url && agora - cache[id].em <= validade) r[id] = cache[id].url;
  }
  return r;
}

// v7.5: imagem da skin (corpo inteiro) para o topo do Perfil, pela mesma API de
// thumbnails do Roblox das miniaturas. Opcional: se falhar, o Perfil segue sem a
// skin (e usa a última guardada, se houver). Guardada por AVATAR_CACHE_H horas.
// Retorna { url, origem } (origem vai para o Diagnóstico).
// Depois de uma falha, só tenta de novo em AVATAR_ESPERA_FALHA_H (para a abertura
// não ficar lenta com as novas tentativas toda vez).
// v7.10.2: 0 = busca a skin a cada abertura do painel (antes 24h: a skin nova
// demorava até um dia para aparecer). A guardada fica só como reserva.
const AVATAR_CACHE_H = 0;
const AVATAR_ESPERA_FALHA_H = 1;
async function buscarAvatar(store, userId, soGuardada) {
  if (!userId) return { url: null, origem: 'sem id da conta' };
  const k = String(userId);
  const c = (store.ler('avatares') || {})[k];
  const agora = Date.now();
  // Abertura rápida: só a guardada, sem rede.
  if (soGuardada) return { url: (c && c.url) || null, origem: 'guardada (atualiza por trás)' };
  // Relê antes de gravar: o Sniper grava no mesmo arquivo enquanto a rede responde.
  const guardar = (reg) => {
    const cache = store.ler('avatares') || {};
    cache[k] = reg;
    store.gravar('avatares', cache);
  };
  if (c && c.url && agora - c.em < AVATAR_CACHE_H * 3600000) return { url: c.url, origem: 'guardada' };
  if (c && c.falhaEm && agora - c.falhaEm < AVATAR_ESPERA_FALHA_H * 3600000) {
    return { url: c.url || null, origem: 'falhou há pouco (' + (c.motivo || '?') + '); tenta de novo em até 1h' };
  }
  let motivo;
  try {
    const j = await requisitar(
      'https://thumbnails.roblox.com/v1/users/avatar?userIds=' + encodeURIComponent(k) +
        '&size=420x420&format=Png&isCircular=false'
    );
    const d = j && j.data && j.data[0];
    if (d && d.imageUrl && d.state === 'Completed') {
      try {
        guardar({ url: d.imageUrl, em: agora });
      } catch (e) {
        // sem guardar: a skin nova vale do mesmo jeito
      }
      return { url: d.imageUrl, origem: 'buscada agora' };
    }
    motivo = 'sem imagem (estado ' + (d ? d.state : 'vazio') + ')';
  } catch (e) {
    motivo = 'falhou (' + (e.message || String(e)) + ')';
  }
  try {
    guardar(Object.assign({}, c || {}, { falhaEm: agora, motivo: String(motivo).slice(0, 160) }));
  } catch (e) {
    // sem guardar a falha: tenta de novo na próxima abertura
  }
  if (c && c.url) return { url: c.url, origem: 'guardada antiga; ' + motivo };
  return { url: null, origem: motivo };
}

// Anúncios de trade recentes do Rolimon's (aba Anúncios).
// Formato esperado (fontes de terceiros, conferido no Diagnóstico):
// { success, trade_ad_count, trade_ads: [[id, criado, userId, username, {items, robux}, {items, tags}], ...] }
// Aqui só se confere o envelope; cada anúncio é lido em anuncios.js.
async function buscarAnunciosRecentes() {
  const url = 'https://api.rolimons.com/tradeads/v1/getrecentads';
  const j = await requisitar(url);
  if (!j || j.success === false) {
    throw erroApi("O Rolimon's recusou a lista de anúncios", 200, JSON.stringify(j || {}).slice(0, 300), url);
  }
  const lista = Array.isArray(j.trade_ads) ? j.trade_ads : null;
  if (!lista) throw erroApi('Resposta sem trade_ads', 200, JSON.stringify(j).slice(0, 300), url);
  const resto = {};
  for (const k of Object.keys(j)) if (k !== 'trade_ads') resto[k] = j[k];
  return { lista, resto: JSON.stringify(resto).slice(0, 200) };
}

// Descobre o id do username (users.roblox.com) só quando o username muda.
// conta = { username, userId, nomeReal, userIdDe }. Retorna true se mudou algo
// (quem chama grava os ajustes).
async function garantirId(conta) {
  if (conta.userId && conta.userIdDe === conta.username) return false;
  const u = await buscarUsuario(conta.username);
  conta.userId = u.id;
  conta.nomeReal = u.nome;
  conta.userIdDe = conta.username;
  return true;
}

// opcoes.widget = true quando roda no widget (v6.13.1: widget mais leve).
// v8.7.1: opcoes.forcar = true (↻ do Perfil) ignora os caches (minutos 0): busca
// de novo o inventário, o do Roblox e os values; se a rede falhar, o comCache
// ainda cai no salvo, com aviso. O bloqueio do Rolimon's continua valendo.
// opcoes.ritmo = true (atualização por trás da tela): os pedidos ao Rolimon's entram
// no ritmo global, para não somar com a fila das linhas que já está rodando.
async function carregarTudo(store, ajustes, opcoes) {
  const noWidget = !!(opcoes && opcoes.widget);
  const forcar = !!(opcoes && opcoes.forcar);
  const comRitmo = forcar || !!(opcoes && opcoes.ritmo);
  const minInv = forcar ? 0 : cfg.CACHE_INVENTARIO_MIN;
  const minRol = forcar ? 0 : cfg.CACHE_ROLIMONS_MIN;
  const avisos = [];

  if (await garantirId(ajustes)) store.gravar('ajustes', ajustes);
  const usuario = { id: ajustes.userId, nome: ajustes.nomeReal || ajustes.username };

  // Fonte principal dos itens: Rolimon's. Conferência: Roblox.
  let jogador = null;
  let roblox = null;
  let erroJogador = null;
  let erroRoblox = null;
  // DD-6: o salvo de antes, para voltar a ele se o Rolimon's responder a lista vazia.
  const chaveJogador = 'cache_jogador_' + usuario.id;
  const jogadorAntes = store.ler(chaveJogador);
  // No app, o inventário do Roblox é buscado AO MESMO TEMPO que o do Rolimon's (são
  // sites diferentes): a abertura não espera um para começar o outro.
  const buscarRoblox = () => comCache(
    store, 'cache_inventario_' + usuario.id, minInv,
    () => buscarInventario(usuario.id), avisos, 'o inventário no Roblox'
  ).then((x) => ({ x }), (e) => ({ e }));
  const robloxJunto = noWidget ? null : buscarRoblox();
  try {
    jogador = await comCache(
      store, chaveJogador, minInv,
      async () => {
        // v8.7.1: recarga forçada segue o ritmo global do Rolimon's.
        if (comRitmo) await pausarRede('rolimons');
        return buscarJogadorRolimons(usuario.id);
      }, avisos, "o inventário no Rolimon's"
    );
  } catch (e) {
    erroJogador = e;
  }
  // Os values saem logo depois do inventário (um pedido por vez ao Rolimon's), sem
  // esperar as páginas do Roblox.
  const rolJunto = comCache(
    store, 'cache_catalogo', minRol,
    async () => {
      if (comRitmo) await pausarRede('rolimons');
      return buscarItensRolimons(store);
    }, avisos, "os values do Rolimon's"
  ).then((x) => ({ x }), (e) => ({ e }));
  // v6.13.1: no widget, com os itens do Rolimon's em mãos, o inventário do Roblox
  // não é baixado (são várias páginas): usa o que o painel salvou, de qualquer
  // idade, só para completar os holds. Sem Rolimon's, busca normalmente (reserva).
  const salvoRoblox = noWidget && jogador ? store.ler('cache_inventario_' + usuario.id) : null;
  if (salvoRoblox && salvoRoblox.dados) {
    roblox = { dados: salvoRoblox.dados, origem: 'cache-widget', salvoEm: Number(salvoRoblox.salvoEm) || 0 };
  } else {
    const rb = await (robloxJunto || buscarRoblox());
    if (rb.x) roblox = rb.x;
    else erroRoblox = rb.e;
  }
  // DD-6: "playerAssets" vazio enquanto o Roblox tem coletáveis = falha parcial do
  // Rolimon's, não verdade. Volta ao salvo anterior (se tinha itens) ou fica só com o Roblox.
  const robloxQtd = roblox && roblox.dados && Array.isArray(roblox.dados.itens) ? roblox.dados.itens.length : 0;
  // Também sem o Roblox para conferir: uma lista que tinha itens e veio vazia não é aceita.
  const vazio = !!jogador && !Object.keys(jogador.dados.assets || {}).length;
  const antesOk = vazio && jogador.origem === 'rede' && jogadorAntes && jogadorAntes.dados && Object.keys(jogadorAntes.dados.assets || {}).length;
  if (vazio && (robloxQtd || (!roblox && antesOk))) {
    if (antesOk) {
      try {
        store.gravar(chaveJogador, jogadorAntes);
      } catch (e) {
        // sem regravar: o próximo pedido corrige
      }
      jogador = { dados: jogadorAntes.dados, origem: 'cache-antigo', salvoEm: Number(jogadorAntes.salvoEm) || 0 };
      avisos.push("O Rolimon's devolveu o inventário vazio" + (robloxQtd ? ', mas o Roblox tem ' + robloxQtd + ' itens' : ' e o Roblox não respondeu para conferir') + '. Mostrando a lista salva.');
    } else {
      erroJogador = new Error("o Rolimon's devolveu o inventário vazio, mas o Roblox tem " + robloxQtd + ' itens');
      jogador = null;
    }
  }
  if (!jogador && !roblox) throw erroJogador || erroRoblox;
  if (!jogador) avisos.push("Rolimon's indisponível (" + erroJogador.message + '). Itens vindos só do Roblox.');
  if (!roblox) avisos.push('Não deu para conferir com o Roblox (' + erroRoblox.message + ').');
  if (jogador && jogador.dados.privado) avisos.push("O Rolimon's marca o inventário como privado. A lista pode estar incompleta.");

  const rl = await rolJunto;
  if (!rl.x) throw rl.e;
  const rol = rl.x;
  if (rol.dados.versao !== 'v2') {
    avisos.push("Catálogo novo do Rolimon's indisponível, usando o antigo. Itens recentes podem ficar sem dados.");
  }
  return empacotar(store, usuario, jogador, roblox, rol, avisos);
}

// Abertura rápida: monta o mesmo resultado de carregarTudo só com o que está
// guardado, sem rede. null = falta algum dado ou ele tem mais de GUARDADO_MAX_H
// (aí o app espera a rede, como sempre). O que passou do prazo do cache sai como
// 'cache-antigo': a hora aparece certa e nada disso é gravado no histórico.
const GUARDADO_MAX_H = 24;
function carregarGuardado(store, ajustes) {
  const id = ajustes.userId;
  if (!id) return null;
  const agora = Date.now();
  const abrir = (chave, minutos) => {
    const s = store.ler(chave);
    const idade = s && s.dados ? agora - Number(s.salvoEm) : NaN;
    if (!(idade >= 0)) return null;
    return { dados: s.dados, origem: idade < minutos * 60000 ? 'cache' : 'cache-antigo', salvoEm: Number(s.salvoEm) };
  };
  const serve = (x) => !!x && agora - x.salvoEm < GUARDADO_MAX_H * 3600000;
  const jogador = abrir('cache_jogador_' + id, cfg.CACHE_INVENTARIO_MIN);
  if (!serve(jogador) || !jogador.dados.assets) return null;
  const rol = abrir('cache_catalogo', cfg.CACHE_ROLIMONS_MIN);
  if (!serve(rol) || !rol.dados.items) return null;
  let roblox = abrir('cache_inventario_' + id, cfg.CACHE_INVENTARIO_MIN);
  if (roblox && !Array.isArray(roblox.dados.itens)) roblox = null;
  return empacotar(store, { id, nome: ajustes.nomeReal || ajustes.username }, jogador, roblox, rol, []);
}

// Junta as três fontes no formato que o resto do app usa.
function empacotar(store, usuario, jogador, roblox, rol, avisos) {
  // DD-2: hora DOS DADOS = a mais antiga entre a lista de itens (Rolimon's; sem ele, Roblox)
  // e os values. "Velhos" = alguma das duas veio de cache antigo com mais de 30 min.
  const fonteItens = jogador || roblox;
  const agora = Date.now();
  const dadosEm = Math.min(fonteItens.salvoEm || agora, rol.salvoEm || agora);
  const velhoDe = (x) => !!x && x.origem === 'cache-antigo' && agora - (x.salvoEm || 0) > DADOS_VELHOS_MIN * 60000;
  const dadosVelhos = velhoDe(fonteItens) || velhoDe(rol);

  // DD-14: itens ou values de cache antigo não entram no histórico por hora, no
  // retrato da "última consulta" nem na série de 7 dias (dados com a data errada).
  // A trava fica no store (historico.js) e vale até a próxima carga (o ↻ recarrega).
  const deCacheAntigo = fonteItens.origem === 'cache-antigo' || rol.origem === 'cache-antigo';
  const pausados = deCacheAntigo ? ['historico_horario', 'snapshot', 'resumo_total'] : [];
  if (typeof store.segurar === 'function') store.segurar(pausados);

  return {
    usuario,
    jogador: jogador ? jogador.dados : null,
    roblox: roblox ? roblox.dados : null,
    rolimons: rol.dados.items,
    rolimonsQtd: rol.dados.qtd,
    catalogo: { versao: rol.dados.versao, falhas: rol.dados.falhas || [] },
    origem: {
      jogador: jogador ? jogador.origem : 'falhou',
      roblox: roblox ? roblox.origem : 'falhou',
      values: rol.origem,
      // DD-2/DD-6/DD-17: quando cada dado foi salvo (ms) e o resumo para a tela.
      jogadorEm: jogador ? jogador.salvoEm || 0 : 0,
      robloxEm: roblox ? roblox.salvoEm || 0 : 0,
      valuesEm: rol.salvoEm || 0,
      dadosEm,
      dadosVelhos,
      gravacaoPausada: pausados.length ? pausados.join(', ') + ' (cache antigo)' : '',
    },
    avisos,
  };
}

// v8.2.1: pausa ÚNICA entre pedidos de rede em segundo plano (spam, chegada,
// anúncio velho): nunca mais de 1 pedido a cada 700 ms, somando todos. Os
// chamadores entram numa fila, então dois ao mesmo tempo não furam a pausa.
// v8.5.3: ritmo GLOBAL do rolimons.com: no mínimo 3 s entre pedidos e no máximo 15 por minuto
// (RITMO: ajuste aqui). Em bloqueio não espera (o pedido falha na hora em checarBloqueio).
const RITMO = { entreMs: 3000, porMin: 15 };
let filaPausa = Promise.resolve();
let ultimoPedidoRede = 0;
let ultimoRol = 0;
let marcasRede = [];
function ritmoPorMin() {
  const lim = Date.now() - 60000;
  return marcasRede.filter((t) => t > lim).length;
}
// pausarRede(): 700 ms entre pedidos (Roblox e outros, como antes). pausarRede('rolimons'): além
// disso aplica o ritmo do Rolimon's (RITMO) e, em bloqueio, não espera (o pedido falha na hora).
function pausarRede(alvo) {
  const p = filaPausa.then(async () => {
    const rol = alvo === 'rolimons';
    if (rol && estadoBloqueio()) return;
    const agora = Date.now();
    let falta = 700 - (agora - ultimoPedidoRede);
    if (rol) {
      marcasRede = marcasRede.filter((t) => t > agora - 60000);
      falta = Math.max(falta, RITMO.entreMs - (agora - ultimoRol));
      if (marcasRede.length >= RITMO.porMin) falta = Math.max(falta, marcasRede[0] + 60000 - agora);
    }
    if (falta > 0) await esperar(falta);
    ultimoPedidoRede = Date.now();
    if (rol) {
      ultimoRol = ultimoPedidoRede;
      marcasRede.push(ultimoRol);
    }
  });
  filaPausa = p.catch(() => {});
  return p;
}

// ---------- v6.9: card do item (só ao tocar no item) ----------
// Uma tentativa só, sem esperar e repetir: o card mostra o que veio.
// Retorna { status, texto, ms }; erro de rede ou HTTP diferente de 200 lança erroApi.
async function buscarTexto(url, aceita, segundos) {
  checarBloqueio(url);
  const r = new Request(url);
  r.timeoutInterval = segundos;
  r.headers = { Accept: aceita };
  const inicio = Date.now();
  let texto;
  try {
    texto = await r.loadString();
  } catch (e) {
    throw erroApi('Falha de rede: ' + (e.message || e), 0, '', url);
  }
  const status = r.response ? r.response.statusCode : 0;
  if (status !== 200) {
    if (notarResposta(url, status)) throw erroBloqueio(url, 'HTTP ' + status);
    throw erroApi('HTTP ' + status + (status === 429 ? ' (muitas requisições)' : ''), status, texto, url);
  }
  // DD-5: página de desafio do Cloudflare com status 200 ("Just a moment..."): é bloqueio.
  // Olha só o <title> (a página real do item cita cloudflare nos scripts).
  if (ehRolimons(url)) {
    const mt = /<title[^>]*>([^<]*)<\/title>/i.exec(String(texto || '').slice(0, 8000));
    if (mt && /just a moment|cloudflare|attention required/i.test(mt[1])) {
      marcarBloqueio('desafio do Cloudflare');
      throw erroBloqueio(url, 'Cloudflare');
    }
  }
  sucessoRede(url);
  return { status, texto: texto || '', ms: Date.now() - inicio };
}

// Página do item no Rolimon's (HTML de ~850 KB). É dela que saem o histórico
// do RAP, o best price e as vendas por dia (testado no iPhone na v6.8.2).
// Não é uma API oficial: o formato pode mudar sem aviso (cartao.js lê com cuidado).
// DD-4: passa SEMPRE pelo ritmo do Rolimon's aqui (um lugar só: Perfil, tela do item, Sniper).
async function buscarPaginaItem(assetId) {
  await pausarRede('rolimons');
  return buscarTexto('https://www.rolimons.com/item/' + encodeURIComponent(assetId), 'text/html', 20);
}

// Reserva do Best Price: Roblox v2 details (sem login, ~1 KB).
// CollectiblesItemDetails.CollectibleLowestResalePrice = menor preço à venda.
async function buscarMenorPreco(assetId) {
  const url = 'https://economy.roblox.com/v2/assets/' + encodeURIComponent(assetId) + '/details';
  const r = await buscarTexto(url, 'application/json', 12);
  let j;
  try {
    j = JSON.parse(r.texto);
  } catch (e) {
    throw erroApi('A resposta não veio em JSON', r.status, r.texto, url);
  }
  const d = j && j.CollectiblesItemDetails;
  const preco = d ? Number(d.CollectibleLowestResalePrice) : NaN;
  if (!(preco > 0)) throw erroApi('Sem CollectibleLowestResalePrice', r.status, r.texto, url);
  return { preco, ms: r.ms };
}

// ---------- v7.9.8: TESTE (Diagnóstico) — dá para saber há quanto tempo um item está em hold? ----------
// Só leitura. Nada aqui muda o app: devolve texto simples para o Diagnóstico.
function escolherUaids(jogador, robloxItens, max) {
  const out = [];
  const poe = (u) => {
    if (u && typeof u === 'object') u = u.uaid || u.userAssetId || u.id || JSON.stringify(u).slice(0, 40);
    u = String(u == null ? '' : u);
    if (u && out.indexOf(u) < 0 && out.length < max) out.push(u);
  };
  let origem = 'holds do Rolimon\'s';
  for (const h of (jogador && jogador.holds) || []) poe(h);
  if (!out.length) {
    origem = 'primeiros do inventário (holds vazio)';
    for (const k of Object.keys((jogador && jogador.assets) || {})) {
      const lista = jogador.assets[k];
      for (const u of Array.isArray(lista) ? lista : [lista]) poe(u);
      if (out.length >= max) break;
    }
    if (!out.length) for (const x of robloxItens || []) poe(x.userAssetId);
  }
  return { uaids: out, origem };
}

// Nome do tipo (para o endpoint sem o tipo no caminho).
const NOMES_TIPO = { 8: 'Hat', 41: 'HairAccessory', 42: 'FaceAccessory', 43: 'NeckAccessory', 44: 'ShoulderAccessory', 45: 'FrontAccessory', 46: 'BackAccessory', 47: 'WaistAccessory', 17: 'Head', 18: 'Face', 19: 'Gear', 2: 'TShirt', 11: 'Shirt', 12: 'Pants' };

function trechoErro(e) {
  return 'status ' + (e.status != null ? e.status : '?') + ' · ' + (e.message || e) + (e.trecho ? ' · ' + String(e.trecho).slice(0, 150) : '');
}

// Pagina uma lista do inventário (até 10 páginas de 100) procurando o UAID.
async function acharCopia(urlBase, uaid) {
  let cursor = '';
  let paginas = 0;
  do {
    const r = await buscarTexto(urlBase + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''), 'application/json', 20);
    const j = JSON.parse(r.texto);
    paginas++;
    for (const x of j.data || []) if (String(x.userAssetId) === uaid) return { x, paginas };
    cursor = j.nextPageCursor || '';
    if (cursor) await esperar(600);
  } while (cursor && paginas < 10);
  return { x: null, paginas };
}

function descreverCopia(c) {
  if (!c.x) return 'não achei a cópia em ' + c.paginas + ' pág.';
  return 'ok (' + c.paginas + ' pág.) · created=' + (c.x.created || '—') + ' · updated=' + (c.x.updated || '—') + '\n  cru: ' + JSON.stringify(c.x).slice(0, 300);
}

// Um UAID: descobre o assetId e o tipo, depois busca pelo tipo exato (e sem o tipo, se falhar).
async function testarHoldUaid(uaid, userId, jogador, robloxItens) {
  const v1 = (robloxItens || []).filter((i) => String(i.userAssetId) === uaid)[0];
  let assetId = v1 && v1.assetId ? String(v1.assetId) : '';
  if (!assetId) {
    for (const k of Object.keys((jogador && jogador.assets) || {})) {
      const l = jogador.assets[k];
      if ((Array.isArray(l) ? l : [l]).map(String).indexOf(uaid) >= 0) { assetId = k; break; }
    }
  }
  if (!assetId) return 'erro: não achei o assetId desse UAID';
  let tipoId = v1 && v1.assetType != null && /^\d+$/.test(String(v1.assetType)) ? Number(v1.assetType) : 0;
  let origemTipo = tipoId ? 'v1 assetType' : '';
  if (!tipoId) {
    try {
      const r = await buscarTexto('https://economy.roblox.com/v2/assets/' + encodeURIComponent(assetId) + '/details', 'application/json', 12);
      tipoId = Number(JSON.parse(r.texto).AssetTypeId) || 0;
      origemTipo = 'economy details';
    } catch (e) {
      return 'assetId ' + assetId + ' · erro ao descobrir o tipo: ' + trechoErro(e);
    }
  }
  if (!tipoId) return 'assetId ' + assetId + ' · tipo desconhecido';
  let txt = 'assetId ' + assetId + ' · tipo ' + tipoId + ' (' + origemTipo + ')';
  try {
    const c = await acharCopia('https://inventory.roblox.com/v2/users/' + userId + '/inventory/' + tipoId + '?limit=100&sortOrder=Desc', uaid);
    txt += '\n  [por tipo] ' + descreverCopia(c);
    if (c.x) return txt;
  } catch (e) {
    txt += '\n  [por tipo] erro: ' + trechoErro(e);
  }
  const nome = NOMES_TIPO[tipoId];
  if (!nome) return txt + '\n  [sem tipo no caminho] pulado: sem nome para o tipo ' + tipoId;
  try {
    const c = await acharCopia('https://inventory.roblox.com/v2/users/' + userId + '/inventory?assetTypes=' + nome + '&limit=100&sortOrder=Desc', uaid);
    txt += '\n  [sem tipo no caminho, ' + nome + '] ' + descreverCopia(c);
  } catch (e) {
    txt += '\n  [sem tipo no caminho, ' + nome + '] erro: ' + trechoErro(e);
  }
  return txt;
}

// Retorna texto simples. aoProgresso(texto) é chamado a cada etapa (a tela mostra na hora).
async function testarHold(jogador, robloxItens, userId, aoProgresso) {
  const esc = escolherUaids(jogador, robloxItens, 3);
  let txt = 'Teste de hold (v7.9.9) · UAIDs de: ' + esc.origem + ' · ' + (esc.uaids.join(', ') || 'nenhum');
  const avisar = () => { try { aoProgresso(txt); } catch (e) { /* sem tela */ } };
  avisar();
  if (!esc.uaids.length) return txt + '\nSem UAID para testar.';
  for (const u of esc.uaids) {
    let r;
    try {
      r = await testarHoldUaid(u, userId, jogador, robloxItens);
    } catch (e) {
      r = 'erro inesperado: ' + (e.message || e);
    }
    txt += '\n[' + u + '] ' + r;
    avisar();
    await esperar(500);
  }
  return txt;
}

module.exports = { testarHold, carregarTudo, carregarGuardado, buscarMiniaturas, miniaturasEmCache, buscarAvatar, buscarAnunciosRecentes, buscarPaginaItem, buscarMenorPreco, buscarTexto, pausarRede, ligarBloqueio, estadoBloqueio, checarBloqueio, marcarBloqueio, notarResposta, sucessoRede, erroBloqueio, ritmoPorMin };
