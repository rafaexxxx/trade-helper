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

// GET/POST com novas tentativas para 429, 5xx e falhas de rede.
async function requisitar(url, opcoes) {
  opcoes = opcoes || {};
  let ultimoErro = null;
  for (let t = 1; t <= cfg.TENTATIVAS; t++) {
    const r = new Request(url);
    r.timeoutInterval = 25;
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
      await esperar(1000 * t);
      continue;
    }

    const status = r.response ? r.response.statusCode : 0;
    if (status === 200) {
      try {
        return JSON.parse(texto);
      } catch (e) {
        throw erroApi('A resposta não veio em JSON', status, texto, url);
      }
    }
    if (status === 429 || status >= 500) {
      ultimoErro = erroApi('HTTP ' + status + (status === 429 ? ' (muitas requisições)' : ''), status, texto, url);
      await esperar(2500 * t);
      continue;
    }
    throw erroApi('HTTP ' + status, status, texto, url);
  }
  throw ultimoErro;
}

// Usa o dado salvo se for recente; se a rede falhar, usa o salvo mesmo que antigo.
async function comCache(store, chave, minutos, buscar, avisos, rotulo) {
  const salvo = store.ler(chave);
  const idadeMin = salvo ? (Date.now() - salvo.salvoEm) / 60000 : Infinity;
  if (salvo && idadeMin < minutos) return { dados: salvo.dados, origem: 'cache' };
  try {
    const dados = await buscar();
    store.gravar(chave, { salvoEm: Date.now(), dados });
    return { dados, origem: 'rede' };
  } catch (e) {
    if (salvo) {
      avisos.push('Não consegui atualizar ' + rotulo + ' (' + e.message + '). Mostrando dados salvos de ' + Math.round(idadeMin) + ' min atrás.');
      return { dados: salvo.dados, origem: 'cache-antigo' };
    }
    throw e;
  }
}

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

async function buscarItensRolimons() {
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
    }
  }
  throw new Error("Catálogo do Rolimon's indisponível (" + falhas.join(' | ') + ')');
}

// Endereços das miniaturas (API pública de thumbnails do Roblox), com cache.
// São opcionais: se falhar, o painel segue sem imagens.
// v7.0: as fotos ficam grandes nas telas novas (Vitrine, Anúncios), então o
// tamanho passou de 110x110 para 250x250. As guardadas no tamanho antigo (sem
// "t: 250") são buscadas de novo na próxima vez; até lá, servem as antigas.
const MINIATURA_TAM = 250;
async function buscarMiniaturas(store, assetIds) {
  const cache = store.ler('miniaturas') || {};
  const validade = cfg.MINIATURAS_CACHE_HORAS * 3600000;
  const agora = Date.now();
  const faltando = assetIds.filter((id) => !cache[id] || cache[id].t !== MINIATURA_TAM || agora - cache[id].em > validade);
  for (let i = 0; i < faltando.length; i += 100) {
    const lote = faltando.slice(i, i + 100);
    try {
      const j = await requisitar(
        'https://thumbnails.roblox.com/v1/assets?assetIds=' + lote.join(',') +
          '&returnPolicy=PlaceHolder&size=' + MINIATURA_TAM + 'x' + MINIATURA_TAM + '&format=Png&isCircular=false'
      );
      for (const d of j.data || []) {
        if (d.imageUrl && d.state === 'Completed') cache[String(d.targetId)] = { url: d.imageUrl, em: agora, t: MINIATURA_TAM };
      }
    } catch (e) {
      // sem miniaturas desta vez
    }
  }
  if (faltando.length) store.gravar('miniaturas', cache);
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
async function buscarAvatar(store, userId) {
  if (!userId) return { url: null, origem: 'sem id da conta' };
  const k = String(userId);
  const cache = store.ler('avatares') || {};
  const c = cache[k];
  const agora = Date.now();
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
      cache[k] = { url: d.imageUrl, em: agora };
      store.gravar('avatares', cache);
      return { url: d.imageUrl, origem: 'buscada agora' };
    }
    motivo = 'sem imagem (estado ' + (d ? d.state : 'vazio') + ')';
  } catch (e) {
    motivo = 'falhou (' + (e.message || String(e)) + ')';
  }
  try {
    cache[k] = Object.assign({}, c || {}, { falhaEm: agora, motivo: String(motivo).slice(0, 160) });
    store.gravar('avatares', cache);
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

// v5.2: itens da conta 2 (só pelo Rolimon's, sem a conferência do Roblox,
// para gastar uma chamada a menos). Cache próprio por id.
async function carregarJogador(store, conta, minutos) {
  const avisos = [];
  const nome = conta.nomeReal || conta.username;
  const j = await comCache(
    store, 'cache_jogador_' + conta.userId, minutos,
    () => buscarJogadorRolimons(conta.userId), avisos, 'os itens de ' + nome + " no Rolimon's"
  );
  if (j.dados.privado) avisos.push("O Rolimon's marca o inventário de " + nome + ' como privado. A lista pode estar incompleta.');
  return { usuario: { id: conta.userId, nome }, jogador: j.dados, origem: j.origem, avisos };
}

// opcoes.widget = true quando roda no widget (v6.13.1: widget mais leve).
async function carregarTudo(store, ajustes, opcoes) {
  const noWidget = !!(opcoes && opcoes.widget);
  const avisos = [];

  if (await garantirId(ajustes)) store.gravar('ajustes', ajustes);
  const usuario = { id: ajustes.userId, nome: ajustes.nomeReal || ajustes.username };

  // Fonte principal dos itens: Rolimon's. Conferência: Roblox.
  let jogador = null;
  let roblox = null;
  let erroJogador = null;
  let erroRoblox = null;
  try {
    jogador = await comCache(
      store, 'cache_jogador_' + usuario.id, cfg.CACHE_INVENTARIO_MIN,
      () => buscarJogadorRolimons(usuario.id), avisos, "o inventário no Rolimon's"
    );
  } catch (e) {
    erroJogador = e;
  }
  // v6.13.1: no widget, com os itens do Rolimon's em mãos, o inventário do Roblox
  // não é baixado (são várias páginas): usa o que o painel salvou, de qualquer
  // idade, só para completar os holds. Sem Rolimon's, busca normalmente (reserva).
  const salvoRoblox = noWidget && jogador ? store.ler('cache_inventario_' + usuario.id) : null;
  if (salvoRoblox && salvoRoblox.dados) {
    roblox = { dados: salvoRoblox.dados, origem: 'cache-widget' };
  } else {
    try {
      roblox = await comCache(
        store, 'cache_inventario_' + usuario.id, cfg.CACHE_INVENTARIO_MIN,
        () => buscarInventario(usuario.id), avisos, 'o inventário no Roblox'
      );
    } catch (e) {
      erroRoblox = e;
    }
  }
  if (!jogador && !roblox) throw erroJogador || erroRoblox;
  if (!jogador) avisos.push("Rolimon's indisponível (" + erroJogador.message + '). Itens vindos só do Roblox.');
  if (!roblox) avisos.push('Não deu para conferir com o Roblox (' + erroRoblox.message + ').');
  if (jogador && jogador.dados.privado) avisos.push("O Rolimon's marca o inventário como privado. A lista pode estar incompleta.");

  const rol = await comCache(
    store, 'cache_catalogo', cfg.CACHE_ROLIMONS_MIN,
    buscarItensRolimons, avisos, "os values do Rolimon's"
  );
  if (rol.dados.versao !== 'v2') {
    avisos.push("Catálogo novo do Rolimon's indisponível, usando o antigo. Itens recentes podem ficar sem dados.");
  }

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
    },
    avisos,
  };
}

// ---------- v6.9: card do item (só ao tocar no item) ----------
// Uma tentativa só, sem esperar e repetir: o card mostra o que veio.
// Retorna { status, texto, ms }; erro de rede ou HTTP diferente de 200 lança erroApi.
async function buscarTexto(url, aceita, segundos) {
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
  if (status !== 200) throw erroApi('HTTP ' + status + (status === 429 ? ' (muitas requisições)' : ''), status, texto, url);
  return { status, texto: texto || '', ms: Date.now() - inicio };
}

// Página do item no Rolimon's (HTML de ~850 KB). É dela que saem o histórico
// do RAP, o best price e as vendas por dia (testado no iPhone na v6.8.2).
// Não é uma API oficial: o formato pode mudar sem aviso (cartao.js lê com cuidado).
async function buscarPaginaItem(assetId) {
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

// ---------- v8.0.4: TESTE (Diagnóstico) — Inventory API do Open Cloud (addTime e hold) ----------
// Só leitura. A chave (x-api-key) nunca entra no texto: só "chave: sim/não".
async function chamarInv(url, chave) {
  const r = new Request(url);
  r.timeoutInterval = 20;
  const h = { Accept: 'application/json' };
  if (chave) h['x-api-key'] = chave;
  r.headers = h;
  const inicio = Date.now();
  let texto = '';
  let erro = '';
  try {
    texto = (await r.loadString()) || '';
  } catch (e) {
    erro = 'falha de rede: ' + (e.message || e);
  }
  const status = r.response ? r.response.statusCode : 0;
  let json = null;
  try {
    json = JSON.parse(texto);
  } catch (e) {
    json = null;
  }
  if (!erro && status !== 200) erro = 'HTTP ' + status + ' · corpo: ' + String(texto).slice(0, 300);
  return { status, ms: Date.now() - inicio, texto, json, erro };
}

function listaInv(j) {
  if (!j || typeof j !== 'object') return [];
  if (Array.isArray(j.inventoryItems)) return j.inventoryItems;
  for (const k of Object.keys(j)) if (Array.isArray(j[k])) return j[k];
  return [];
}

function resumoInvItem(x) {
  const a = (x && x.assetDetails) || {};
  const c = a.collectibleDetails || x.collectibleDetails || null;
  return 'assetId=' + (a.assetId != null ? a.assetId : x.assetId != null ? x.assetId : '—') +
    ' · addTime=' + (x.addTime || '—') +
    ' · coletável=' + (c ? 'sim' : 'não') +
    (c ? ' · instanceId=' + (c.instanceId || '—') + ' · serial=' + (c.serialNumber != null ? c.serialNumber : '—') + ' · estado=' + (c.instanceState || c.state || '—') : '');
}

async function testarInventario(jogador, robloxItens, userId, chave, aoProgresso) {
  let txt = 'Teste do inventário novo (v8.0.4) · chave: ' + (chave ? 'sim' : 'não') + ' · conta ' + userId;
  const avisar = () => { try { aoProgresso(txt); } catch (e) { /* sem tela */ } };
  avisar();
  const base = 'https://apis.roblox.com/cloud/v2/users/' + encodeURIComponent(userId) + '/inventory-items';
  const filtros = ['onlyCollectibles=true', 'onlyCollectibles==true', 'collectibleOnly=true'];
  const rodar = async (rotulo, url, k) => {
    let r;
    try {
      r = await chamarInv(url, k);
    } catch (e) {
      r = { status: 0, ms: 0, json: null, erro: 'erro inesperado: ' + (e.message || e) };
    }
    const lista = listaInv(r.json);
    txt += '\n\n[' + rotulo + '] HTTP ' + r.status + ' · ' + r.ms + ' ms · itens: ' + lista.length +
      ' · nextPageToken: ' + (r.json && r.json.nextPageToken ? 'sim' : 'não');
    if (r.erro) txt += '\n  erro: ' + r.erro;
    avisar();
    return { r, lista };
  };
  const rodarTudo = async (k, sufixo) => {
    const a = await rodar('1 sem filtro' + sufixo, base + '?maxPageSize=100', k);
    for (const x of a.lista.slice(0, 2)) txt += '\n  cru: ' + JSON.stringify(x).slice(0, 400);
    let b = null;
    let usado = '';
    for (const f of filtros) {
      const url = base + '?maxPageSize=100&filter=' + encodeURIComponent(f.replace(/^filter=/, ''));
      b = await rodar('2 colecionáveis' + sufixo + ' filtro "' + f + '"', url, k);
      if (!b.r.erro) { usado = f; break; }
      await esperar(700);
    }
    if (b && !b.r.erro) {
      txt += '\n  filtro que respondeu: ' + usado;
      let comColetavel = 0;
      let comAdd = 0;
      for (const x of b.lista) {
        if (((x.assetDetails || {}).collectibleDetails) || x.collectibleDetails) comColetavel++;
        if (x.addTime) comAdd++;
      }
      txt += '\n  com collectibleDetails: ' + comColetavel + ' · com addTime: ' + comAdd;
      for (const x of b.lista.slice(0, 3)) txt += '\n  ' + resumoInvItem(x);
    }
    avisar();
    return b;
  };
  const semChave = await rodarTudo('', ' (sem chave)');
  let ref = semChave;
  if (chave) {
    await esperar(700);
    const comChave = await rodarTudo(chave, ' (COM chave)');
    if (comChave && !comChave.r.erro) ref = comChave;
  }
  // 3. cruzar com o que o app já tem (holds / sem hold)
  try {
    const lista = ref && !ref.r.erro ? ref.lista : [];
    txt += '\n\n[3 cruzamento] itens colecionáveis da API: ' + lista.length;
    const holds = [];
    for (const h of (jogador && jogador.holds) || []) {
      const u = h && typeof h === 'object' ? h.uaid || h.userAssetId || h.id : h;
      if (u != null) holds.push(String(u));
    }
    const assetDoUaid = (u) => {
      const v1 = (robloxItens || []).filter((i) => String(i.userAssetId) === u)[0];
      if (v1 && v1.assetId) return { assetId: String(v1.assetId), nome: v1.name || v1.Name || '', serial: v1.serialNumber };
      for (const k of Object.keys((jogador && jogador.assets) || {})) {
        const l = jogador.assets[k];
        if ((Array.isArray(l) ? l : [l]).map(String).indexOf(u) >= 0) return { assetId: k, nome: '', serial: null };
      }
      return null;
    };
    const casar = (u, rotulo) => {
      const d = assetDoUaid(u);
      if (!d) { txt += '\n  ' + rotulo + ' uaid ' + u + ': assetId não achado'; return; }
      const cands = lista.filter((x) => String(((x.assetDetails || {}).assetId) != null ? x.assetDetails.assetId : x.assetId) === d.assetId);
      let achou = cands;
      if (d.serial != null) {
        const porSerial = cands.filter((x) => String((((x.assetDetails || {}).collectibleDetails) || {}).serialNumber) === String(d.serial));
        if (porSerial.length) achou = porSerial;
      }
      txt += '\n  ' + rotulo + ' uaid ' + u + ' · ' + (d.nome || 'asset ' + d.assetId) + ' (serial ' + (d.serial != null ? d.serial : '—') + ') · na API: ' + cands.length + ' cópia(s)';
      for (const x of achou.slice(0, 3)) txt += '\n    ' + resumoInvItem(x);
    };
    for (const u of holds.slice(0, 5)) casar(u, 'EM HOLD');
    const sem = [];
    for (const k of Object.keys((jogador && jogador.assets) || {})) {
      const l = jogador.assets[k];
      for (const u of Array.isArray(l) ? l : [l]) if (holds.indexOf(String(u)) < 0 && sem.length < 3) sem.push(String(u));
      if (sem.length >= 3) break;
    }
    for (const u of sem) casar(u, 'SEM hold');
    if (!holds.length) txt += '\n  nenhum hold no Rolimon\'s agora';
  } catch (e) {
    txt += '\n[3 cruzamento] erro: ' + (e.message || e);
  }
  return txt;
}

// ---------- v8.0.5: TESTE (Diagnóstico) — donos do item, Premium, anúncios e is-owned ----------
// Só leitura, no máximo ~14 pedidos. ctx = { alvos, itens, anuncios (lista guardada), extrairVar }.
// A chave (x-api-key) nunca entra no texto.
async function testarDonos(ctx, chave, aoProgresso) {
  let txt = 'Teste dos donos do item (v8.0.5) · chave: ' + (chave ? 'sim' : 'não');
  const avisar = () => { try { aoProgresso(txt); } catch (e) { /* sem tela */ } };
  const itens = (ctx && ctx.itens) || [];
  const alvos = (ctx && ctx.alvos) || [];
  let assetId = '';
  let origem = '';
  if (alvos.length) {
    assetId = String(alvos[0]);
    origem = 'primeiro alvo';
  } else if (itens.length) {
    assetId = String(itens[0].assetId);
    origem = 'item mais caro do inventário';
  }
  if (!assetId) return txt + '\nSem alvo e sem inventário para escolher o item.';
  const it = itens.filter((i) => String(i.assetId) === assetId)[0];
  txt += '\nItem: ' + assetId + (it ? ' · ' + it.nome : '') + ' (' + origem + ')';
  avisar();
  const donos = [];
  let nulos = 0;
  const donosUrl = 'https://inventory.roblox.com/v2/assets/' + encodeURIComponent(assetId) + '/owners?limit=100&sortOrder=Desc';
  for (const k of chave ? ['', chave] : ['']) {
    let r;
    try {
      r = await chamarInv(donosUrl, k);
    } catch (e) {
      r = { status: 0, ms: 0, json: null, erro: 'erro inesperado: ' + (e.message || e) };
    }
    const lista = r.json && Array.isArray(r.json.data) ? r.json.data : [];
    let nl = 0;
    for (const x of lista) if (!x || !x.owner || x.owner.id == null) nl++;
    txt += '\n\n[b donos ' + (k ? 'COM chave' : 'sem chave') + '] HTTP ' + r.status + ' · ' + r.ms + ' ms · itens: ' + lista.length +
      ' · nextPageCursor: ' + (r.json && r.json.nextPageCursor ? 'sim' : 'não') + ' · owner null: ' + nl;
    if (r.erro) txt += '\n  erro: ' + r.erro;
    for (const x of lista.slice(0, 2)) txt += '\n  cru: ' + JSON.stringify(x).slice(0, 300);
    if (!donos.length && lista.length) {
      nulos = nl;
      for (const x of lista) {
        const id = x && x.owner ? x.owner.id : null;
        if (id != null && donos.indexOf(String(id)) < 0) donos.push(String(id));
      }
    }
    avisar();
    await esperar(700);
  }
  // c) Premium pelo Rolimon's (até 5 donos)
  const cinco = donos.slice(0, 5);
  txt += '\n\n[c playerinfo do Rolimon\'s] donos testados: ' + (cinco.join(', ') || 'nenhum') + ' (null no total: ' + nulos + ')';
  avisar();
  for (const id of cinco) {
    let r;
    try {
      r = await chamarInv('https://api.rolimons.com/players/v1/playerinfo/' + encodeURIComponent(id), '');
    } catch (e) {
      r = { status: 0, ms: 0, json: null, texto: '', erro: 'erro inesperado: ' + (e.message || e) };
    }
    const campos = r.json && typeof r.json === 'object' ? Object.keys(r.json).filter((k) => /prem|bc|member|builders/i.test(k)) : [];
    txt += '\n  [' + id + '] HTTP ' + r.status + ' · ' + r.ms + ' ms · campo premium/bc: ' + (campos.length ? campos.map((k) => k + '=' + JSON.stringify(r.json[k])).join(', ') : 'nenhum');
    txt += '\n    cru: ' + String(r.texto || r.erro || '').slice(0, 300);
    avisar();
    await esperar(700);
  }
  // c2) página do item: bc_copies_data / ownership_data
  try {
    const p = await buscarPaginaItem(assetId);
    for (const nome of ['bc_copies_data', 'ownership_data']) {
      let v;
      try {
        v = ctx.extrairVar(p.texto, nome);
      } catch (e) {
        v = null;
      }
      txt += '\n[c2 página ' + nome + '] ' + (v === undefined ? 'não existe' : v === null ? 'existe, mas não deu para ler' : (Array.isArray(v) ? 'lista de ' + v.length : 'objeto com chaves ' + Object.keys(v).slice(0, 8).join(',')) + ' · cru: ' + JSON.stringify(v).slice(0, 300));
    }
  } catch (e) {
    txt += '\n[c2 página] erro: ' + trechoErro(e);
  }
  avisar();
  // d) anúncios guardados por dono
  try {
    const ads = (ctx && ctx.anuncios) || [];
    const cont = {};
    for (const a of ads) if (Array.isArray(a)) cont[String(a[2])] = (cont[String(a[2])] || 0) + 1;
    txt += '\n\n[d anúncios guardados: ' + ads.length + ']';
    for (const id of cinco) txt += '\n  dono ' + id + ': ' + (cont[id] || 0) + ' anúncio(s)';
    if (!cinco.length) txt += '\n  sem donos para contar';
    // e) is-owned para 3 anúncios recentes
    const rec = ads.filter((a) => Array.isArray(a) && a[2] && a[4] && a[4].length).slice(0, 3);
    txt += '\n\n[e is-owned] anúncios testados: ' + rec.length;
    avisar();
    for (const a of rec) {
      const url = 'https://inventory.roblox.com/v1/users/' + encodeURIComponent(a[2]) + '/items/Asset/' + encodeURIComponent(a[4][0]) + '/is-owned';
      for (const k of chave ? ['', chave] : ['']) {
        let r;
        try {
          r = await chamarInv(url, k);
        } catch (e) {
          r = { status: 0, ms: 0, texto: '', erro: 'erro inesperado: ' + (e.message || e) };
        }
        txt += '\n  user ' + a[2] + ' item ' + a[4][0] + ' (' + (k ? 'COM chave' : 'sem chave') + '): HTTP ' + r.status + ' · ' + r.ms + ' ms · ' + String(r.texto || r.erro || '').slice(0, 300);
        avisar();
        await esperar(700);
      }
    }
  } catch (e) {
    txt += '\n[d/e] erro: ' + (e.message || e);
  }
  return txt;
}

module.exports = { testarDonos, testarInventario,testarHold,carregarTudo, garantirId, carregarJogador, buscarMiniaturas, miniaturasEmCache, buscarAvatar, buscarAnunciosRecentes, buscarPaginaItem, buscarMenorPreco };
