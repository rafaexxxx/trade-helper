// Contas do bot do Discord no KV (binding TH).
//
// Chaves:
//   dc:contas        [ "<servidor>:<usuário>", ... ] lista das áreas criadas
//   dc:c:<s>:<u>     a conta: { g, u, roblox: { id, nome }, role, cat,
//                    ch: { painel, up, down, alertas, ... }, msgs: { painel: [id],
//                    up: [id...], down: [id...] }, criadoEm, mudadoEm }
//   dc:e:<s>:<u>     estado dos alertas: { vistos: [adId], dia, nDia,
//                    vals: { assetId: value }, holds: [uaid] }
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

export async function lerEstado(env, chave) {
  return (await lerJSON(env, kEstado(chave))) || {};
}

export async function gravarEstado(env, chave, est) {
  await gravarJSON(env, kEstado(chave), est);
}
