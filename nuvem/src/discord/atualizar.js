// Atualização do bot do Discord: roda no cron (CRON_DISCORD, a cada 10 min) e
// no botão 🔄 Atualizar do painel. EDITA as mesmas mensagens em vez de mandar
// outras (só o 🔔 alertas ganha mensagem nova, para o celular apitar).
//
// Por conta, em cada rodada: 1 inventário (Rolimon's) + 1 lote de fotos + 1
// avatar (Roblox) + ~25 edições no Discord (painel, 🔥 agora 1+5, 📨 spam 1+5, upgrade 1+5, downgrade 1+5) + alertas. Os anúncios e o catálogo
// são lidos 1 vez só para todas as contas.

import { lerCatalogo, lerJSON, gravarJSON, CHAVE_LINHAS } from '../armazem.js';
import { itemDoRolimons, valorEfetivo } from '../regras/valor.js';
import { criarAnalisador, separarTrades, tradeForte, melhoresAgora, REGRAS } from '../regras/trades.js';
import { discord, discordLigado, COR } from './api.js';
import { lerContas, lerConta, gravarConta, lerEstado, gravarEstado, lerAlvos, guardarTrades, CHAVE_FILA, MAX_CONTAS } from './contas.js';
import { detectarTrades } from '../regras/diario.js';
import { buscarAnuncios, buscarInventario, buscarFotos, buscarAvatar } from './dados.js';
import { cartaoTrade, cartaoVazio, cartaoTopo, cartaoTopoAgora, cartaoPainel, cartaoAlerta, linkMensagem, pct, limpo } from './cartoes.js';
import { num, erroTexto } from '../util.js';
import { tarefaCanais, canaisVivo } from './canais.js';
import { agruparSpam, limparMarcas, enviadosDoGrupo } from '../regras/spam.js';
import { semFolga, pedidos, LIMITE_PEDIDOS } from '../pedidos.js';
import { cartaoTopoSpam, cartaoGrupoSpam } from './cartoes.js';

// Tem que ser IGUAL ao terceiro cron do wrangler.toml.
export const CRON_DISCORD = '4,14,24,34,44,54 * * * *';
export const VAGAS = 5; // trades por canal (cada uma é uma mensagem editada)
const FILA_MAX = 40;
const FILA_INTERVALO_MS = 3600000;
const VISTOS_MAX = 300;
const ALERTAS_TRADE_POR_RODADA = 2;
const ALERTAS_ITEM_POR_RODADA = 3;

export async function tarefaDiscord(env, quando) {
  if (!discordLigado(env)) return;
  // Reserva: se o 4º cron (CRON_CANAIS) não roda há mais de 70 min, este cron
  // alterna: rodada par = painel/agora/up/down, rodada ímpar = 1 canal do rodízio.
  const n = Math.floor((quando || Date.now()) / 600000);
  const vivo = await canaisVivo(env, quando || Date.now());
  if (!vivo && n % 2 === 1) {
    console.log('discord: 4º cron parado há mais de 70 min; esta rodada vai para os canais do rodízio');
    return tarefaCanais(env, quando, Math.floor(n / 2));
  }
  const contas = await lerContas(env);
  if (!contas.length) return;
  // UMA conta por rodada (pior caso ~30 dos 50 pedidos do plano grátis):
  // com 2 ou 3 contas, cada uma é atualizada a cada 20 ou 30 min.
  // Folga nos pedidos: toda rodada faz painel + 🔥 agora + alertas; o ⬆️⬇️
  // upgrade/downgrade e o 📨 spam-trade se revezam a cada VOLTA pelas contas
  // (assim, com 2 contas, as duas fazem as duas partes). Sem o 4º cron, só as
  // rodadas pares sobram e contam como uma rodada cada.
  const m = vivo ? n : Math.floor(n / 2);
  const l = contas.slice(0, MAX_CONTAS);
  const chave = l[m % l.length];
  const parte = Math.floor(m / l.length) % 2 === 0 ? 'updown' : 'spam';
  if (await env.TH.get(kTrava(chave))) {
    console.log('discord: ' + chave + ' com 🔄 rodando agora; fica para a próxima rodada');
    return;
  }
  try {
    await atualizarConta(env, chave, await dadosComuns(env), undefined, parte);
  } catch (e) {
    console.log('discord: conta ' + chave + ': ' + erroTexto(e));
  }
}

// Catálogo (KV), anúncios (Rolimon's) e vendas/Best (KV "linhas").
// Trava dos botões 🔄 (KV, 60 s, o mínimo do KV): evita 2 rodadas ao mesmo
// tempo na mesma conta (mensagem duplicada). Devolve null (pode ir), 'cron'
// (minuto do CRON_DISCORD: o cron já está redesenhando) ou 'ocupado'.
const kTrava = (chave) => 'dc:trava:' + chave;
export async function pegarTrava(env, chave, agora) {
  // Minutos 4-5 (CRON_DISCORD, com folga para atraso) e 8 (CRON_CANAIS).
  const min = new Date(agora).getUTCMinutes() % 10;
  if (min === 4 || min === 5 || min === 8) return 'cron';
  if (await env.TH.get(kTrava(chave))) return 'ocupado';
  await env.TH.put(kTrava(chave), String(agora), { expirationTtl: 60 });
  return null;
}

// botao = true: reaproveita os anúncios de até 2 min (cache no KV).
export async function dadosComuns(env, botao) {
  const agora = Date.now();
  const c = { agora, catalogo: null, anuncios: [], linhas: {}, erro: null };
  try {
    c.catalogo = (await lerCatalogo(env)).itens;
  } catch (e) {
    c.erro = 'catálogo: ' + e.message;
  }
  try {
    c.anuncios = await buscarAnuncios(env, !!botao);
  } catch (e) {
    c.erro = (c.erro ? c.erro + ' · ' : '') + 'anúncios: ' + e.message;
  }
  c.linhas = (await lerJSON(env, CHAVE_LINHAS)) || {};
  return c;
}

// so = 'agora' | 'up' | 'down': botão 🔄 do topo do canal; redesenha só esse
// canal (sem painel, alertas, diário nem fila): ~9 pedidos.
// parte = 'updown' | 'spam': qual dos dois grupos de canais entra nesta rodada
// (o resto: painel, 🔥 agora, alertas, diário). Sem parte (🔄 do painel) = 'updown'.
export async function atualizarConta(env, chave, comum, so, parte) {
  parte = parte || 'updown';
  const fazUpDown = so ? so === 'up' || so === 'down' : parte === 'updown';
  const fazSpam = !so && parte === 'spam';
  const conta = await lerConta(env, chave);
  if (!conta || !conta.roblox || !conta.ch) return;
  // Sem comum = veio de um botão 🔄 (painel ou canal): usa o cache de anúncios.
  comum = comum || (await dadosComuns(env, true));
  const { agora, catalogo, anuncios, linhas } = comum;
  let erro = comum.erro;

  let inv = null;
  try {
    inv = await buscarInventario(conta.roblox.id);
  } catch (e) {
    erro = (erro ? erro + ' · ' : '') + 'inventário: ' + e.message;
  }

  let listas = { upgrade: [], downgrade: [] };
  const podeTrades = !!(inv && catalogo);
  const alvos = await lerAlvos(env, chave);
  if (podeTrades) listas = separarTrades(anuncios, criarAnalisador(catalogo, inv, conta.roblox.id), linhas, agora, alvos);
  const vis = {
    upgrade: listas.upgrade.filter((r) => r.parte !== 'outros').slice(0, VAGAS),
    downgrade: listas.downgrade.filter((r) => r.parte !== 'outros').slice(0, VAGAS),
  };
  const jaAgora = podeTrades ? melhoresAgora([...listas.upgrade, ...listas.downgrade], linhas, agora, VAGAS) : [];
  // 📨 spam-trade: só na rodada do cron (o 🔄 dos canais não mexe nele).
  const grupos = podeTrades && fazSpam && conta.ch.spam ? agruparSpam([...listas.upgrade, ...listas.downgrade], linhas, VAGAS) : [];

  // Alertas de trade escolhidos antes das fotos (para buscar as fotos deles junto).
  const est = await lerEstado(env, chave);
  const dia = new Date(agora - 3 * 3600000).toISOString().slice(0, 10); // dia em Brasília
  const horaBR = new Date(agora - 3 * 3600000).getUTCHours();
  const silencio = horaBR >= REGRAS.silencio[0] && horaBR < REGRAS.silencio[1];
  if (est.dia !== dia) {
    est.dia = dia;
    est.nDia = 0;
  }
  const vistos = new Set(est.vistos || []);
  let alertasTrade = [];
  if (!so && podeTrades && !silencio && anuncios.length) {
    const resta = Math.max(0, REGRAS.notifMaxDia - (est.nDia || 0));
    alertasTrade = [...listas.upgrade, ...listas.downgrade]
      .filter((r) => tradeForte(r) && agora - r.ad[1] <= REGRAS.notifIdadeMaxMin * 60000 && !vistos.has(r.ad[0]))
      .sort((a, b) => b.v.nivel - a.v.nivel || b.pct - a.pct)
      .slice(0, Math.min(resta, ALERTAS_TRADE_POR_RODADA));
  }

  const ids = [];
  const comFoto = so === 'agora' ? jaAgora : so === 'up' ? vis.upgrade : so === 'down' ? vis.downgrade
    : [...(fazUpDown ? [...vis.upgrade, ...vis.downgrade] : []), ...jaAgora, ...alertasTrade];
  for (const r of comFoto) for (const i of [...r.rec, ...r.dou]) ids.push(i.id);
  for (const g of grupos) ids.push(g.rec[0].id);
  const fotos = ids.length ? await buscarFotos(ids) : {};

  conta.msgs = conta.msgs || {};
  conta.h = conta.h || {};
  let contaMudou = false;
  // Avatar guardado na conta por 6 h (1 pedido a menos por rodada).
  let avatar = null;
  if (!so) {
    if (conta.av && conta.av.url && agora - conta.av.em < 6 * 3600000) avatar = conta.av.url;
    else {
      avatar = await buscarAvatar(conta.roblox.id);
      if (avatar) {
        conta.av = { url: avatar, em: agora };
        contaMudou = true;
      }
    }
  }
  // Edita a mensagem da vaga; se ela não existe (ou foi apagada), cria.
  // Não reedita se o conteúdo não mudou (hash guardado na conta, sem os
  // horários <t:...>). Perto do limite de pedidos, para e deixa o resto.
  let cortou = false;
  async function publicar(k, idx, corpo) {
    const canal = conta.ch[k];
    if (!canal) return null;
    const lista = (conta.msgs[k] = conta.msgs[k] || []);
    const hs = (conta.h[k] = conta.h[k] || []);
    // O topo (idx 0) e o painel mostram "Atualizado há X": são reeditados ao
    // menos a cada 30 min mesmo sem mudança, para o relógio não envelhecer.
    const h = hashCorpo(corpo) + (idx === 0 ? ':' + Math.floor(agora / 1800000) : '');
    if (lista[idx] && hs[idx] === h) return lista[idx];
    if (semFolga()) {
      cortou = true;
      return lista[idx] || null;
    }
    if (lista[idx]) {
      const r = await discord(env, 'PATCH', '/channels/' + canal + '/messages/' + lista[idx], corpo);
      if (!r.erro) {
        hs[idx] = h;
        contaMudou = true;
        return lista[idx];
      }
      if (r.status !== 404) {
        console.log('discord: editar ' + k + '[' + idx + ']: ' + r.erro);
        return lista[idx];
      }
    }
    const r = await discord(env, 'POST', '/channels/' + canal + '/messages', corpo);
    if (r.erro) {
      console.log('discord: mandar ' + k + '[' + idx + ']: ' + r.erro);
      return null;
    }
    lista[idx] = r.json.id;
    hs[idx] = h;
    contaMudou = true;
    return r.json.id;
  }

  // ⬆️ upgrade e ⬇️ downgrade: cabeçalho + VAGAS cartões.
  // try/finally: se a rodada cair no meio (ex.: limite de 50 pedidos do plano
  // grátis), os ids das mensagens que já nasceram ficam guardados mesmo assim;
  // senão a próxima rodada mandaria tudo de novo.
  const msgDe = new Map(); // r -> link da mensagem
  const resumo = resumoInventario(inv, catalogo);
  const melhores = [...vis.upgrade, ...vis.downgrade]
    .filter((r) => r.parte === 'bons' || r.parte === 'alvos')
    .sort((a, b) => (b.parte === 'alvos') - (a.parte === 'alvos') || b.v.nivel - a.v.nivel || b.pct - a.pct)
    .slice(0, 3);
  try {
    // 🔥 agora (logo depois do painel): cabeçalho + VAGAS cartões.
    if (podeTrades && conta.ch.agora && (!so || so === 'agora')) {
      await publicar('agora', 0, cartaoTopoAgora(jaAgora, agora, comum.erro));
      for (let n = 0; n < VAGAS; n++) {
        const r = jaAgora[n];
        await publicar('agora', n + 1, r ? cartaoTrade(r, linhas, fotos, null, { forma: true }) : cartaoVazio());
      }
    }
    if (podeTrades && fazUpDown) {
      for (const [k, tipo] of [['up', 'upgrade'], ['down', 'downgrade']]) {
        if (so && so !== k) continue;
        await publicar(k, 0, cartaoTopo(tipo, listas[tipo], agora, comum.erro));
        for (let n = 0; n < VAGAS; n++) {
          const r = vis[tipo][n];
          const id = await publicar(k, n + 1, r ? cartaoTrade(r, linhas, fotos) : cartaoVazio());
          if (r && id) msgDe.set(r, linkMensagem(conta.g, conta.ch[k], id));
        }
      }
    }
    // 📨 spam-trade: cabeçalho + VAGAS grupos (o "X/N enviados" vem do KV).
    if (podeTrades && fazSpam && conta.ch.spam) {
      const s = (await env.TH.get('dc:spam:' + chave, 'json')) || {};
      const marcas = limparMarcas(s.marcas, agora);
      await publicar('spam', 0, cartaoTopoSpam(grupos, agora, comum.erro));
      for (let n = 0; n < VAGAS; n++) {
        const g = grupos[n];
        await publicar('spam', n + 1, g ? cartaoGrupoSpam(g, enviadosDoGrupo(marcas, g.k, g.pessoas), fotos, linhas) : cartaoVazio());
      }
    }
    // 📌 painel
    if (!so) {
      // Rodada sem upgrade/downgrade: o link vai para o canal (as vagas podem ter mudado).
      const m3 = melhores.map((r) => {
        const k = r.tipo === 'upgrade' ? 'up' : 'down';
        return { r, link: msgDe.get(r) || (conta.ch[k] ? 'https://discord.com/channels/' + conta.g + '/' + conta.ch[k] : null) };
      });
      await publicar('painel', 0, cartaoPainel(conta, resumo, avatar, m3, agora, erro));
    }
  } finally {
    if (contaMudou) await gravarConta(env, conta);
  }
  if (so) {
    console.log('discord: 🔄 ' + so + ' · ' + chave + (podeTrades ? '' : ' · sem trades') + (cortou ? ' · CORTE de pedidos' : '') +
      ' · pedidos: ' + pedidos() + '/' + LIMITE_PEDIDOS + (erro ? ' · ERRO ' + erro : ''));
    return;
  }

  // 🔔 alertas
  // (o dia virar sozinho não grava: o nDia zerado só vai junto com o próximo alerta)
  let estMudou = false;
  for (const r of alertasTrade) {
    if (!conta.ch.alertas) break;
    if (semFolga()) {
      cortou = true;
      break;
    }
    const ping = '<@' + conta.u + '> ' + (r.parte === 'alvos' ? '🎯 **Alvo em anúncio**' : '🔥 **Trade forte**');
    const corpo = cartaoTrade(r, linhas, fotos, ping);
    corpo.allowed_mentions = { users: [String(conta.u)] };
    const res = await discord(env, 'POST', '/channels/' + conta.ch.alertas + '/messages', corpo);
    if (res.erro) {
      console.log('discord: alerta de trade: ' + res.erro);
      break;
    }
    vistos.add(r.ad[0]);
    est.nDia = (est.nDia || 0) + 1;
    estMudou = true;
  }
  if (estMudou) est.vistos = [...vistos].slice(-VISTOS_MAX);
  if (inv && catalogo && !silencio) {
    if (await alertasDeItens(env, conta, est, inv, catalogo)) estMudou = true;
  }
  // 📒 diário e ⏳ hold: diferença com o inventário da rodada anterior.
  if (inv && catalogo) {
    const info = (a) => {
      const i = itemDoRolimons(a, catalogo[a]);
      return i ? { n: i.nome, v: valorEfetivo(i) } : null;
    };
    const d = detectarTrades(est, inv, info, agora);
    if (d.mudou) estMudou = true;
    // Estado primeiro: se a rodada cair depois, a trade não é vista de novo.
    if (estMudou) await gravarEstado(env, chave, est);
    estMudou = false;
    if (d.trades.length) await guardarTrades(env, chave, d.trades);
  }
  if (estMudou) await gravarEstado(env, chave, est);

  if (inv && catalogo) await atualizarFila(env, inv, catalogo, [...vis.upgrade, ...vis.downgrade], agora, alvos);
  console.log(
    'discord: ' + chave + ' · up ' + listas.upgrade.length + ' · down ' + listas.downgrade.length +
      ' · alertas ' + alertasTrade.length + ' · parte ' + (so || parte) + (cortou ? ' · CORTE de pedidos (o resto fica para a próxima)' : '') +
      ' · pedidos: ' + pedidos() + '/' + LIMITE_PEDIDOS + (erro ? ' · ERRO ' + erro : '')
  );
}

// Hash curto do corpo da mensagem, sem os horários "<t:...>" (que mudam toda
// rodada mesmo quando nada mudou). FNV-1a de 32 bits.
export function hashCorpo(corpo) {
  const s = JSON.stringify(corpo).replace(/<t:\d+:[A-Za-z]>/g, '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

// Value total, RAP, nº de itens e quantos em hold (para o 📌 painel).
export function resumoInventario(inv, catalogo) {
  if (!inv || !catalogo) return null;
  const r = { value: 0, rap: 0, itens: inv.length, hold: 0 };
  for (const x of inv) {
    if (x.hold) r.hold++;
    const i = itemDoRolimons(x.id, catalogo[x.id]);
    if (!i) continue;
    r.value += valorEfetivo(i);
    r.rap += i.rap;
  }
  return r;
}

// Value que mudou e hold liberado. Primeira rodada só guarda (não avisa).
// Devolve true se o estado mudou.
async function alertasDeItens(env, conta, est, inv, catalogo) {
  let mudou = false;
  let enviados = 0;
  const canal = conta.ch.alertas;
  async function mandar(corpo) {
    if (!canal || enviados >= ALERTAS_ITEM_POR_RODADA || semFolga()) return;
    enviados++;
    const r = await discord(env, 'POST', '/channels/' + canal + '/messages', corpo);
    if (r.erro) console.log('discord: alerta: ' + r.erro);
  }
  const primeira = !est.vals;
  const vals = {};
  const nomes = {};
  for (const x of inv) {
    const i = itemDoRolimons(x.id, catalogo[x.id]);
    if (i && i.value != null) {
      vals[x.id] = i.value;
      nomes[x.id] = i.nome;
    }
  }
  const fotosIds = [];
  const avisos = [];
  if (!primeira) {
    for (const id of Object.keys(vals)) {
      const antes = est.vals[id];
      if (antes == null || antes === vals[id]) continue;
      const p = ((vals[id] - antes) / antes) * 100;
      avisos.push({
        id,
        valor: true,
        cor: p < 0 ? COR.bad : COR.ok,
        titulo: p < 0 ? '📉 Value caiu' : '📈 Value subiu',
        txt: '**' + limpo(nomes[id]) + '** ' + (p < 0 ? 'perdeu' : 'ganhou') + ' value.\nAntes **' + num(antes) + '** · Agora **' + num(vals[id]) + '** · Mudança **' + pct(p) + '**',
      });
    }
  }
  const holdsAgora = inv.filter((x) => x.hold).map((x) => x.uaid);
  if (Array.isArray(est.holds)) {
    const livres = new Map(inv.filter((x) => !x.hold).map((x) => [x.uaid, x.id]));
    for (const uaid of est.holds) {
      if (!livres.has(uaid)) continue;
      const id = livres.get(uaid);
      const i = itemDoRolimons(id, catalogo[id]);
      avisos.push({ id, cor: COR.ok, titulo: '⏳ Hold liberado', txt: '**' + limpo(i ? i.nome : id) + '** já pode ser trocado.' });
    }
  }
  if (avisos.length) {
    for (const a of avisos) fotosIds.push(a.id);
    const fotos = await buscarFotos(fotosIds);
    for (const a of avisos) {
      if (enviados >= ALERTAS_ITEM_POR_RODADA) {
        // Ficou para a próxima rodada: guarda o value antigo para avisar depois.
        if (a.valor && est.vals) vals[a.id] = est.vals[a.id];
        continue;
      }
      await mandar(cartaoAlerta(conta.u, a.cor, a.titulo, a.txt, fotos[a.id]));
    }
  }
  if (JSON.stringify(est.vals || null) !== JSON.stringify(vals)) {
    est.vals = vals;
    mudou = true;
  }
  if (JSON.stringify(est.holds || null) !== JSON.stringify(holdsAgora)) {
    est.holds = holdsAgora;
    mudou = true;
  }
  return mudou;
}

// Fila do cron das linhas (vendas/dia e Best): seus itens (do mais valioso) e
// o Recebo das trades mostradas. Grava no máximo 1 vez por hora, e só se mudou.
let filaGravadaEm = 0;
async function atualizarFila(env, inv, catalogo, trades, agora, alvos) {
  if (agora - filaGravadaEm < FILA_INTERVALO_MS) return;
  const meus = [...new Set(inv.map((x) => x.id))]
    .map((id) => itemDoRolimons(id, catalogo[id]))
    .filter(Boolean)
    .sort((a, b) => valorEfetivo(b) - valorEfetivo(a))
    .map((i) => i.id);
  // Recebo em ordem fixa (por id), para a fila não "mudar" só pela ordem.
  const rec = [];
  for (const r of trades) for (const i of r.rec) rec.push(i.id);
  rec.sort();
  const fila = [...new Set([...meus, ...(alvos || []).map(String), ...rec])].slice(0, FILA_MAX);
  const antiga = await lerJSON(env, CHAVE_FILA);
  filaGravadaEm = agora;
  if (JSON.stringify(antiga) === JSON.stringify(fila)) return;
  await gravarJSON(env, CHAVE_FILA, fila);
}
