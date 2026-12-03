// Contas do bot do Discord no KV (binding TH).
//
// Chaves:
//   dc:contas        [ "<servidor>:<usuário>", ... ] lista das áreas criadas
//   dc:c:<s>:<u>     a conta: { g, u, roblox: { id, nome }, role, cat,
//                    ch: { painel, up, down, alertas, ... }, msgs: { painel: [id],
//                    up: [id...], down: [id...] }, criadoEm, mudadoEm }
//   dc:e:<s>:<u>     estado dos alertas: { vistos: [adId], dia, nDia,
//                    vals: { assetId: value }, holds: [uaid] }
//   dc:a:<s>:<u>     🎯 alvos: [assetId] (até 10)
//   dc:d:<s>:<u>     📒 diário: { trades: [...] } (até 100)
//   dc:m:<s>:<u>     mensagens dos canais do rodízio: { inv: [id...], hold: [id], ... }
//   (o estado também guarda inv/sumidos/soltos/holdInfo do diário e do hold)
//   dc:fila          [assetId] itens para o cron das linhas (vendas/dia e Best):
//                    o seu inventário + o Recebo das trades mostradas
//
// Gravações (1.000/dia no plano grátis): conta só no setup e quando nasce
// mensagem nova; estado só quando sai alerta ou muda value/hold; fila no
// máximo 1 vez por hora.

import { lerJSON, gravarJSON } from '../armazem.js';

export const CHAVE_CONTAS = 'dc:contas';
export const CHAVE_FILA = 'dc:fila';
export const MAX_CONTAS = 3; // cada conta gasta ~20 pedidos por rodada (limite 50)

export const chaveConta = (g, u) => g + ':' + u;
const kConta = (c) => 'dc:c:' + c;
const kEstado = (c) => 'dc:e:' + c;

export async function lerContas(env) {
  const l = await lerJSON(env, CHAVE_CONTAS);
  return Array.isArray(l) ? l : [];
}

export async function lerConta(env, chave) {
  return lerJSON(env, kConta(chave));
}

export async function gravarConta(env, conta) {
  const chave = chaveConta(conta.g, conta.u);
  conta.mudadoEm = Date.now();
  await gravarJSON(env, kConta(chave), conta);
  const l = await lerContas(env);
  if (!l.includes(chave)) {
    l.push(chave);
    await gravarJSON(env, CHAVE_CONTAS, l);
  }
}

// 🎯 alvos: chave própria (só o botão grava), para o cron não sobrescrever.
export const MAX_ALVOS = 10;
export async function lerAlvos(env, chave) {
  const l = await lerJSON(env, 'dc:a:' + chave);
  return Array.isArray(l) ? l.map(String) : [];
}
export async function gravarAlvos(env, chave, ids) {
  await gravarJSON(env, 'dc:a:' + chave, [...new Set(ids.map(String))].slice(0, MAX_ALVOS));
}

// 📒 diário: { trades: [{ id, em, saiu: [it], entrou: [it] }] }, da mais nova para a mais velha.
export const MAX_DIARIO = 100;
export async function lerDiario(env, chave) {
  const d = await lerJSON(env, 'dc:d:' + chave);
  return d && Array.isArray(d.trades) ? d : { trades: [] };
}
export async function guardarTrades(env, chave, novas) {
  const d = await lerDiario(env, chave);
  // Sem repetir (mesmos uaids nos dois lados = a mesma trade vista duas vezes).
  const assinatura = (t) => t.saiu.map((x) => x.u).sort().join(',') + '>' + t.entrou.map((x) => x.u).sort().join(',');
  const ja = new Set(d.trades.map(assinatura));
  novas = novas.filter((t) => !ja.has(assinatura(t)));
  if (!novas.length) return;
  d.trades = [...novas.slice().reverse(), ...d.trades].slice(0, MAX_DIARIO);
  await gravarJSON(env, 'dc:d:' + chave, d);
}

// Mensagens dos canais do rodízio (inventário, hold, alvos, diário, mercado,
// avaliar): chave própria, gravada só pelo cron dos canais e pelos botões.
export async function lerMsgsCanais(env, chave) {
  return (await lerJSON(env, 'dc:m:' + chave)) || {};
}
export async function gravarMsgsCanais(env, chave, msgs) {
  await gravarJSON(env, 'dc:m:' + chave, msgs);
}

export async function lerEstado(env, chave) {
  return (await lerJSON(env, kEstado(chave))) || {};
}

export async function gravarEstado(env, chave, est) {
  await gravarJSON(env, kEstado(chave), est);
}
