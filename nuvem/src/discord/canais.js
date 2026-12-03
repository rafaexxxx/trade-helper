// Canais do rodízio: 🎒 inventário, ⏳ hold, 🎯 alvos, 📒 diário, 📈 mercado
// (e a mensagem fixa do ⚖️ avaliar). Um 4º cron (CRON_CANAIS, a cada 10 min,
// numa execução separada do painel) atualiza UM canal de UMA conta por vez:
// com 1 conta, cada canal é atualizado a cada 50 min. Os botões dos alvos
// atualizam o canal 🎯 na hora.
//
// A 1ª vez, a mensagem "em breve" que o setup mandou é ADOTADA (editada), em
// vez de mandar outra.

import { lerCatalogo, lerJSON, lerRetratoItens, CHAVE_LINHAS } from '../armazem.js';
import { itemDoRolimons, valorEfetivo } from '../regras/valor.js';
import { giroCor } from '../regras/trades.js';
import { liberaEm, lucro, DIAS_HOLD } from '../regras/diario.js';
import { discord, discordLigado, V2, COR, texto, separador, secao, container, linhaBotoes, botao } from './api.js';
import { lerContas, lerConta, lerEstado, lerAlvos, lerDiario, lerMsgsCanais, gravarMsgsCanais, MAX_CONTAS, MAX_ALVOS } from './contas.js';
import { buscarInventario, buscarFotos } from './dados.js';
import { textoItem, pct, limpo } from './cartoes.js';
import { num, erroTexto } from '../util.js';

// Tem que ser IGUAL ao quarto cron do wrangler.toml.
export const CRON_CANAIS = '8,18,28,38,48,58 * * * *';
export const RODIZIO = ['inv', 'hold', 'alvos', 'diario', 'mercado'];
const POR_PAGINA = 10; // 3 componentes por item: 10 itens = ~33 de 40
const PAGINAS_INV = 3;
const MERCADO_CANDIDATOS = 60; // cada um é uma busca no texto do retrato (CPU)
const MERCADO_POR_LADO = 5;
const MERCADO_MIN_PCT = 1;
const quando = (ms) => '<t:' + Math.floor(ms / 1000) + ':R>';
const dataCurta = (ms) => '<t:' + Math.floor(ms / 1000) + ':d>';

// Marca de vida do 4º cron: o CRON_DISCORD só cobre os canais se ela ficar
// velha (o deploy de 03/12 subiu sem o 4º trigger). Grava no máximo 1 vez a
// cada 50 min (~29 gravações por dia no KV).
const CHAVE_VIVO = 'dc:canais:vivo';
const VIVO_GRAVA_MS = 50 * 60000;
const VIVO_MAX_MS = 70 * 60000;

export async function canaisVivo(env, agora) {
  const t = Number(await env.TH.get(CHAVE_VIVO)) || 0;
  return agora - t < VIVO_MAX_MS;
}

// vezReserva: número da rodada quando quem chama é o CRON_DISCORD (reserva);
// sem ele, é o 4º cron de verdade e grava a marca de vida.
export async function tarefaCanais(env, quandoMs, vezReserva) {
  const agora = quandoMs || Date.now();
  if (vezReserva == null) {
    try {
      const t = Number(await env.TH.get(CHAVE_VIVO)) || 0;
      if (agora - t >= VIVO_GRAVA_MS) await env.TH.put(CHAVE_VIVO, String(agora));
    } catch (e) {
      console.error('discord canais: marca de vida: ' + erroTexto(e));
    }
  }
  if (!discordLigado(env)) {
    console.log('discord canais: parado, falta DISCORD_TOKEN / APP_ID / PUBLIC_KEY');
    return;
  }
  const contas = (await lerContas(env)).slice(0, MAX_CONTAS);
  if (!contas.length) {
    console.log('discord canais: nenhuma conta em dc:contas (rode /th setup)');
    return;
  }
  const n = vezReserva != null ? vezReserva : Math.floor(agora / 600000);
  const chave = contas[n % contas.length];
  const k = RODIZIO[Math.floor(n / contas.length) % RODIZIO.length];
  if (await env.TH.get('dc:trava:' + chave)) {
    console.log('discord canais: ' + chave + ' com 🔄 rodando agora; fica para a próxima rodada');
    return;
  }
  console.log('discord canais: rodada ' + n + (vezReserva != null ? ' (reserva no cron do painel)' : '') + ' · conta ' + chave + ' · canal ' + k);
  try {
    await atualizarCanal(env, chave, k);
    console.log('discord canais: ' + k + ' ok');
  } catch (e) {
    console.error('discord canais: ' + chave + ' ' + k + ': ' + erroTexto(e));
  }
}

// Teste à mão, sem esperar o cron: /dc/canais?k=SENHA_SETUP&c=inv (ou hold,
// alvos, diario, mercado). Atualiza esse canal em todas as contas e diz o que deu.
export async function forcarCanal(url, env) {
  const t = (s, st) => new Response(s, { status: st || 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (!env.SENHA_SETUP || url.searchParams.get('k') !== env.SENHA_SETUP) return t('senha errada', 403);
  if (!discordLigado(env)) return t('Falta o DISCORD_TOKEN.', 503);
  const k = url.searchParams.get('c') || 'inv';
  if (!RODIZIO.includes(k)) return t('canal desconhecido: use ' + RODIZIO.join(', '), 400);
  const contas = (await lerContas(env)).slice(0, MAX_CONTAS);
  if (!contas.length) return t('Nenhuma conta em dc:contas: rode /th setup.');
  const saida = [];
  for (const chave of contas) {
    try {
      const r = await atualizarCanal(env, chave, k);
      saida.push(chave + ': ' + (r ? 'ok' : 'sem esse canal (rode /th setup de novo)'));
    } catch (e) {
      saida.push(chave + ': ERRO ' + erroTexto(e));
    }
  }
  return t(k + '\n' + saida.join('\n'));
}

// Monta e publica um canal. Devolve o corpo da 1ª mensagem (os botões dos
// alvos usam para responder na hora).
export async function atualizarCanal(env, chave, k) {
  const conta = await lerConta(env, chave);
  if (!conta || !conta.ch || !conta.ch[k]) {
    console.log('discord canais: ' + chave + ' sem o canal ' + k + (conta ? ' (rode /th setup de novo)' : ' (conta sumiu do KV)'));
    return null;
  }
  const msgs = await lerMsgsCanais(env, chave);
  const alterados = new Set();

  // ⚖️ avaliar: mensagem fixa, publicada uma vez só.
  if (!msgs.avaliar && conta.ch.avaliar) {
    if (await publicar(env, conta, msgs, 'avaliar', 0, corpoAvaliar())) alterados.add('avaliar');
  }

  const corpos = await montar(env, conta, chave, k);
  console.log('discord canais: ' + k + ' montado (' + corpos.length + ' mensagens; ids guardados: ' + JSON.stringify(msgs[k] || null) + ')');
  for (let i = 0; i < corpos.length; i++) if (await publicar(env, conta, msgs, k, i, corpos[i])) alterados.add(k);
  // Páginas que sobraram (inventário diminuiu): viram uma linha só.
  const lista = msgs[k] || [];
  for (let i = corpos.length; i < lista.length; i++) {
    await publicar(env, conta, msgs, k, i, { flags: V2, components: [container(COR.gry, [texto('-# —')])] });
  }
  // Relê antes de gravar e troca só o que esta rodada mudou (um botão de alvos
  // pode ter gravado no meio).
  if (alterados.size) {
    const atual = await lerMsgsCanais(env, chave);
    for (const kk of alterados) atual[kk] = msgs[kk];
    await gravarMsgsCanais(env, chave, atual);
  }
  return corpos[0];
}

// Edita a mensagem; se não tem id guardado, adota a "em breve" do setup; se
// ela sumiu, manda uma nova. Devolve true se mudou algum id.
async function publicar(env, conta, msgs, k, idx, corpo) {
  const canal = conta.ch[k];
  let mudou = false;
  if (!msgs[k]) {
    msgs[k] = await adotar(env, canal);
    console.log('discord canais: ' + k + ' adotou ' + (msgs[k].length ? 'a mensagem ' + msgs[k][0] : 'nada (vai mandar uma nova)'));
    mudou = true;
  }
  const lista = msgs[k];
  if (lista[idx]) {
    const r = await discord(env, 'PATCH', '/channels/' + canal + '/messages/' + lista[idx], corpo);
    if (!r.erro) return mudou;
    if (r.status !== 404) {
      console.log('discord canais: editar ' + k + '[' + idx + ']: ' + r.erro);
      return mudou;
    }
  }
  const r = await discord(env, 'POST', '/channels/' + canal + '/messages', corpo);
  if (r.erro) {
    console.log('discord canais: mandar ' + k + '[' + idx + ']: ' + r.erro);
    return mudou;
  }
  lista[idx] = r.json.id;
  return true;
}

// Mensagens do bot no canal, da mais velha para a mais nova (a "em breve" é a 1ª).
async function adotar(env, canal) {
  const r = await discord(env, 'GET', '/channels/' + canal + '/messages?limit=20');
  if (r.erro || !Array.isArray(r.json)) {
    console.error('discord canais: ler mensagens de ' + canal + ': ' + (r.erro || 'resposta estranha'));
    return [];
  }
  return r.json
    .filter((m) => m.author && m.author.id === String(env.DISCORD_APP_ID))
    .map((m) => m.id)
    .sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : 1))
    .slice(0, 1);
}

async function montar(env, conta, chave, k) {
  const agora = Date.now();
  let catalogo = null;
  let erro = null;
  try {
    catalogo = (await lerCatalogo(env)).itens;
  } catch (e) {
    erro = 'catálogo: ' + e.message;
  }
  const linhas = (await lerJSON(env, CHAVE_LINHAS)) || {};
  const falha = (titulo) => [{ flags: V2, components: [container(COR.bad, [texto('## ' + titulo + '\n-# ❗ ' + limpo(erro) + ' · tento de novo na próxima rodada.')])] }];

  if (k === 'alvos') {
    if (!catalogo) return falha('🎯 Alvos');
    const alvos = await lerAlvos(env, chave);
    return [corpoAlvos(conta, alvos, catalogo, linhas, await buscarFotos(alvos))];
  }
  if (k === 'diario') {
    const d = await lerDiario(env, chave);
    return [corpoDiario(d, catalogo, agora)];
  }

  let inv = null;
  try {
    inv = await buscarInventario(conta.roblox.id);
  } catch (e) {
    erro = (erro ? erro + ' · ' : '') + 'inventário: ' + e.message;
  }
  if (!catalogo || !inv) return falha(k === 'inv' ? '🎒 Inventário' : k === 'hold' ? '⏳ Hold' : '📈 Mercado');

  if (k === 'inv') {
    const grupos = agrupar(inv, catalogo);
    const ids = grupos.slice(0, POR_PAGINA * PAGINAS_INV).map((g) => g.i.id);
    return corposInventario(grupos, linhas, await buscarFotos(ids), agora);
  }
  if (k === 'hold') {
    const est = await lerEstado(env, chave);
    const presos = inv.filter((x) => x.hold).slice(0, POR_PAGINA);
    return [corpoHold(presos, catalogo, linhas, await buscarFotos(presos.map((x) => x.id)), (est && est.holdInfo) || {}, agora)];
  }
  if (k === 'mercado') {
    const faixa = faixaDaConta(inv, catalogo);
    const cand = candidatosMercado(catalogo, linhas, faixa);
    const ret = await lerRetratoItens(env, agora - 24 * 3600000, cand);
    if (!ret) return [corpoMercado(null, linhas, {}, faixa, agora, 'ainda sem o retrato de 24 h atrás')];
    const m = moverMercado(catalogo, cand, ret.itens);
    const ids = [...m.subindo, ...m.caindo].map((x) => x.i.id);
    return [corpoMercado(m, linhas, await buscarFotos(ids), faixa, agora, null)];
  }
  return [];
}

// ---------- 🎒 inventário ----------

// Junta as cópias do mesmo item (e separa as que estão em hold).
export function agrupar(inv, catalogo) {
  const g = new Map();
  for (const x of inv) {
    const chave = x.id + (x.hold ? 'h' : '');
    if (!g.has(chave)) {
      const i = itemDoRolimons(x.id, catalogo[x.id]);
      if (!i) continue;
      g.set(chave, { i, n: 0, hold: x.hold });
    }
    g.get(chave).n++;
  }
  return [...g.values()].sort((a, b) => valorEfetivo(b.i) - valorEfetivo(a.i));
}

export function corposInventario(grupos, linhas, fotos, agora) {
  let value = 0;
  let rap = 0;
  let itens = 0;
  let hold = 0;
  for (const g of grupos) {
    value += valorEfetivo(g.i) * g.n;
    rap += g.i.rap * g.n;
    itens += g.n;
    if (g.hold) hold += g.n;
  }
  const mostrados = grupos.slice(0, POR_PAGINA * PAGINAS_INV);
  const paginas = Math.max(1, Math.ceil(mostrados.length / POR_PAGINA));
  const corpos = [];
  for (let p = 0; p < paginas; p++) {
    const comps = [];
    if (p === 0) {
      comps.push(
        texto(
          '## 🎒 Inventário · ' + itens + (itens === 1 ? ' item' : ' itens') + '\n' +
            'Value total **' + num(value) + '** · RAP **' + num(rap) + '**' + (hold ? ' · 🔒 em hold **' + hold + '**' : '') + '\n' +
            '-# ↑ o RAP deve subir (não venda barato) · ↓ value bem acima do RAP e do Best (pode cair) · atualizado ' + quando(agora)
        )
      );
    } else {
      comps.push(texto('-# 🎒 Inventário · página ' + (p + 1) + ' de ' + paginas));
    }
    comps.push(separador());
    const pedaco = mostrados.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
    if (!pedaco.length) comps.push(texto('-# Nenhum Limited no inventário.'));
    for (const g of pedaco) {
      const t = (g.hold ? '🔒 ' : '') + textoItem(g.i, linhas, 'inv').replace(/^(\*\*.+?\*\*)/, '$1' + (g.n > 1 ? ' ×' + g.n : ''));
      comps.push(secao(t, fotos[g.i.id]));
    }
    if (p === paginas - 1 && grupos.length > mostrados.length) {
      comps.push(texto('-# +' + (grupos.length - mostrados.length) + ' itens de menor value não cabem aqui.'));
    }
    corpos.push({ flags: V2, components: [container(COR.acc, comps)] });
  }
  return corpos;
}

// ---------- ⏳ hold ----------

export function corpoHold(presos, catalogo, linhas, fotos, holdInfo, agora) {
  const comps = [texto('## ⏳ Em hold · ' + presos.length + (presos.length === 1 ? ' item' : ' itens') + '\n-# Estimativa: +' + DIAS_HOLD.trade + ' dias se veio de trade, +' + DIAS_HOLD.compra + ' se veio do catálogo, contando de quando o bot viu o item chegar. Atualizado ' + quando(agora) + '.')];
  comps.push(separador());
  if (!presos.length) comps.push(texto('Nenhum item em hold agora. 🎉'));
  for (const x of presos) {
    const i = itemDoRolimons(x.id, catalogo[x.id]);
    if (!i) continue;
    const h = holdInfo[x.uaid];
    const fim = liberaEm(h);
    let linha;
    if (fim && fim > agora) linha = '🔓 Libera ' + quando(fim) + ' (' + (h.fonte === 'trade' ? 'veio de trade' : 'veio do catálogo') + ')';
    else if (fim) linha = '🔓 Já devia ter liberado: o Rolimon\'s ainda mostra em hold';
    else linha = '🔓 Sem data: já estava em hold quando o bot começou a olhar';
    comps.push(secao(textoItem(i, linhas) + '\n-# ' + linha, fotos[x.id]));
  }
  return { flags: V2, components: [container(COR.acc, comps)] };
}

// ---------- 🎯 alvos ----------

export function corpoAlvos(conta, alvos, catalogo, linhas, fotos) {
  const ch = conta.ch || {};
  const comps = [
    texto(
      '## 🎯 Alvos · ' + alvos.length + (alvos.length === 1 ? ' item' : ' itens') + '\n' +
        '-# Trade com alvo no Recebo vai para o topo de ' + (ch.up ? '<#' + ch.up + '>' : 'upgrade') + ' e ' +
        (ch.down ? '<#' + ch.down + '>' : 'downgrade') + ' e chega em ' + (ch.alertas ? '<#' + ch.alertas + '>' : 'alertas') + '. Até ' + MAX_ALVOS + ' alvos.'
    ),
    separador(),
  ];
  const nomes = [];
  for (const id of alvos) {
    const i = itemDoRolimons(id, catalogo[id]);
    if (!i) continue;
    nomes.push(i);
    comps.push(secao(textoItem(i, linhas), fotos[id]));
  }
  if (!nomes.length) comps.push(texto('-# Nenhum alvo ainda. Toque em **Adicionar alvo** e digite o nome, a sigla ou o id do item.'));
  if (nomes.length) {
    comps.push({
      type: 1,
      components: [{
        type: 3, custom_id: 'th:alvo:tirar', placeholder: 'Tirar um alvo…',
        options: nomes.slice(0, 25).map((i) => ({ label: String(i.nome).slice(0, 100), value: i.id })),
      }],
    });
  }
  const add = botao('Adicionar alvo', 'th:alvo:add', 1, '➕');
  if (alvos.length >= MAX_ALVOS) add.disabled = true;
  comps.push(linhaBotoes(add));
  return { flags: V2, components: [container(COR.acc, comps)] };
}

// ---------- 📒 diário ----------

export function corpoDiario(d, catalogo, agora) {
  const valorHoje = (a) => {
    const i = catalogo ? itemDoRolimons(a, catalogo[a]) : null;
    return i ? valorEfetivo(i) : null;
  };
  const trades = d.trades || [];
  const mes = new Date(agora - 3 * 3600000).toISOString().slice(0, 7); // mês em Brasília
  let total = 0;
  let noMes = 0;
  for (const t of trades) {
    const l = lucro(t, valorHoje);
    total += l;
    if (new Date(t.em - 3 * 3600000).toISOString().slice(0, 7) === mes) noMes += l;
  }
  const sinal = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x));
  const comps = [
    texto(
      '## 📒 Diário\n' +
        'Trades fechadas **' + trades.length + '** · Ganho no mês **' + sinal(noMes) + '** · Ganho total **' + sinal(total) + '**\n' +
        '-# O bot vê a trade pela diferença do seu inventário (itens saíram e entraram). Ganho = value de hoje do que entrou − do que saiu; Robux não contam.'
    ),
    separador(),
  ];
  if (!trades.length) comps.push(texto('-# Nenhuma trade vista ainda. A próxima que você fizer aparece aqui.'));
  // No máximo 4 nomes por lado (o texto da mensagem tem limite de 4.000 caracteres).
  const nomes = (l) => l.slice(0, 4).map((it) => limpo(it.n)).join(', ') + (l.length > 4 ? ' +' + (l.length - 4) : '');
  const linhasTxt = trades.slice(0, 8).map((t) => {
    const l = lucro(t, valorHoje);
    return (l >= 0 ? '✅' : '❌') + ' **' + sinal(l) + '** · ' + dataCurta(t.em) + '\n-# Recebi: ' + nomes(t.entrou) + ' · Dei: ' + nomes(t.saiu);
  });
  if (linhasTxt.length) comps.push(texto(linhasTxt.join('\n')));
  return { flags: V2, components: [container(COR.acc, comps)] };
}

// ---------- 📈 mercado ----------

// Faixa de value da conta: de metade do seu item mais barato até o value total.
export function faixaDaConta(inv, catalogo) {
  let min = Infinity;
  let total = 0;
  for (const x of inv) {
    const i = itemDoRolimons(x.id, catalogo[x.id]);
    if (!i) continue;
    const v = valorEfetivo(i);
    if (v > 0) min = Math.min(min, v);
    total += v;
  }
  if (!(total > 0)) return { de: 0, ate: 0 };
  return { de: Math.floor(min / 2), ate: total };
}

// Itens bons na faixa: giro 🟢/⚪ quando há vendas; sem vendas, demanda normal
// ou mais. Fora: projected e sem dado. Até MERCADO_CANDIDATOS, do mais valioso.
export function candidatosMercado(catalogo, linhas, faixa) {
  const r = [];
  for (const id in catalogo) {
    const i = itemDoRolimons(id, catalogo[id]);
    if (!i || i.projected) continue;
    const v = valorEfetivo(i);
    if (!(v >= faixa.de && v <= faixa.ate) || !(i.rap > 0)) continue;
    const l = linhas[id];
    if (l && l.v != null) {
      const c = giroCor(l.v, v);
      if (c !== 'pos' && c !== 'cin') continue;
    } else if (!(i.dem >= 2)) continue;
    r.push([id, v]);
  }
  return r.sort((a, b) => b[1] - a[1]).slice(0, MERCADO_CANDIDATOS).map((x) => x[0]);
}

// Variação do RAP em 24h (como o rap24 do app: avaliador.js pct1).
export function moverMercado(catalogo, ids, antes) {
  const lista = [];
  for (const id of ids) {
    const b = antes[id];
    const i = itemDoRolimons(id, catalogo[id]);
    if (!b || !i || !(b[2] > 0)) continue;
    const p = Math.round(((i.rap - b[2]) / b[2]) * 1000) / 10;
    if (Math.abs(p) < MERCADO_MIN_PCT) continue;
    const pv = i.value != null && b[3] > 0 && b[3] !== i.value ? Math.round(((i.value - b[3]) / b[3]) * 1000) / 10 : null;
    lista.push({ i, p, pv });
  }
  return {
    subindo: lista.filter((x) => x.p > 0).sort((a, b) => b.p - a.p).slice(0, MERCADO_POR_LADO),
    caindo: lista.filter((x) => x.p < 0).sort((a, b) => a.p - b.p).slice(0, MERCADO_POR_LADO),
  };
}

export function corpoMercado(m, linhas, fotos, faixa, agora, aviso) {
  const comps = [
    texto(
      '## 📈 Mercado · últimas 24 h\n' +
        '-# Só itens que giram (🟢 ⚪; sem vendas ainda, demanda normal ou mais), de ' + num(faixa.de) + ' a ' + num(faixa.ate) +
        ' de value (a faixa da sua conta). Atualizado ' + quando(agora) + '.'
    ),
  ];
  if (aviso || !m) {
    comps.push(texto('-# ' + limpo(aviso || 'sem dados')));
    return { flags: V2, components: [container(COR.acc, comps)] };
  }
  const lado = (titulo, l) => {
    comps.push(separador());
    comps.push(texto(titulo));
    if (!l.length) comps.push(texto('-# Nada mudou mais de ' + MERCADO_MIN_PCT + '% em 24 h.'));
    for (const x of l) {
      const seta = x.p > 0 ? '▲' : '▼';
      const extra = seta + ' **' + pct(x.p) + '** no RAP' + (x.pv != null ? ' · value ' + pct(x.pv) : '');
      comps.push(secao(textoItem(x.i, linhas) + '\n-# ' + extra, fotos[x.i.id]));
    }
  };
  lado('**▲ Subindo**', m.subindo);
  lado('**▼ Caindo**', m.caindo);
  return { flags: V2, components: [container(COR.acc, comps)] };
}

// ---------- ⚖️ avaliar (mensagem fixa) ----------

// Usado pelo /th setup: põe (ou adota e edita) a mensagem fixa do ⚖️ avaliar
// na hora, sem esperar o cron. msgs = dc:m da conta (quem chama grava).
export async function publicarAvaliar(env, conta, msgs) {
  if (!conta.ch || !conta.ch.avaliar || msgs.avaliar) return false;
  return publicar(env, conta, msgs, 'avaliar', 0, corpoAvaliar());
}

export function corpoAvaliar() {
  return {
    flags: V2,
    components: [
      container(COR.acc, [
        texto(
          '## ⚖️ Avaliar uma trade\n' +
            'Te ofereceram uma trade? Toque em **Avaliar trade** e escreva os itens que você dá e os que recebe: nomes ou siglas, separados por vírgula (ex.: `Frosty Fedora, 2x GCH`).\n' +
            '-# O veredito usa a régua da forma: upgrade (você dá mais itens), downgrade (recebe mais itens) ou sidegrade. Só você vê a resposta. Atalho: `/th avaliar`.'
        ),
        linhaBotoes(botao('Avaliar trade', 'th:avaliar:abrir', 1, '⚖️')),
      ]),
    ],
  };
}
