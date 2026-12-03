// 📨 spam-trade: a fila efêmera (▶ Começar/Continuar → uma pessoa por vez,
// com Abrir trade, Próximo, Pular e Parar).
//
// KV "dc:spam:<g>:<u>" = { marcas: { grupo: { userId: ms } }, fila }.
// fila = foto da fila tirada no ▶ (pessoas, fotos e vendas), para os botões
// responderem na hora sem buscar nada: cada Próximo/Pular = 1 leitura + 1
// gravação. O cron só LÊ (para o "X/N enviados" dos cartões).

import { discord, EFEMERA, V2, COR, texto, container } from './api.js';
import { lerConta, lerAlvos } from './contas.js';
import { buscarInventario, buscarFotos } from './dados.js';
import { dadosComuns } from './atualizar.js';
import { criarAnalisador, separarTrades } from '../regras/trades.js';
import { agruparSpam, limparMarcas, proximaDaFila } from '../regras/spam.js';
import { cartaoFilaSpam, limpo } from './cartoes.js';
import { erroTexto } from '../util.js';

const kSpam = (chave) => 'dc:spam:' + chave;

export async function lerSpam(env, chave) {
  const s = await env.TH.get(kSpam(chave), 'json');
  return s && typeof s === 'object' ? { marcas: limparMarcas(s.marcas, Date.now()), fila: s.fila || null } : { marcas: {}, fila: null };
}

async function gravarSpam(env, chave, s, agora) {
  // 2 dias de folga: as marcas valem 24 h e a fila parada não serve depois disso.
  await env.TH.put(kSpam(chave), JSON.stringify({ marcas: limparMarcas(s.marcas, agora), fila: s.fila }), { expirationTtl: 2 * 86400 });
}

const aviso = (cor, t) => ({ flags: V2, components: [container(cor, [texto(t)])] });

// Só o que o cartão precisa (a foto da fila fica pequena no KV).
function enxuto(r) {
  return { ad: r.ad.slice(0, 4), rec: r.rec, dou: r.dou, tr: r.tr, td: r.td, pct: r.pct, v: r.v, tipo: r.tipo, parte: r.parte, mesmo: r.mesmo, alvos: r.alvos };
}

// ▶ Começar/Continuar: refaz a conta (anúncios em cache de 2 min), tira a foto
// da fila e edita a resposta "pensando" (efêmera) com a 1ª pessoa.
export async function comecarSpam(env, i, chave, gk) {
  const caminho = '/webhooks/' + env.DISCORD_APP_ID + '/' + i.token + '/messages/@original';
  let corpo;
  try {
    corpo = await montarComeco(env, chave, gk);
  } catch (e) {
    console.log('discord: spam começar: ' + erroTexto(e));
    corpo = aviso(COR.bad, 'Erro inesperado ao montar a fila. Tente de novo em 1 minuto.');
  }
  corpo.flags = EFEMERA | V2;
  const r = await discord(env, 'PATCH', caminho, corpo, true);
  if (r.erro) console.log('discord: spam resposta: ' + r.erro);
}

async function montarComeco(env, chave, gk) {
  const conta = await lerConta(env, chave);
  if (!conta || !conta.roblox) return aviso(COR.bad, 'Esta fila não é sua. Rode **/th setup** para criar a sua área.');
  const comum = await dadosComuns(env, true);
  if (!comum.catalogo) return aviso(COR.bad, 'O catálogo não está disponível agora (' + limpo(comum.erro || '') + '). Tente em alguns minutos.');
  let inv;
  try {
    inv = await buscarInventario(conta.roblox.id);
  } catch (e) {
    return aviso(COR.bad, 'Não consegui ler seu inventário (' + limpo(e.message) + '). Tente em 1 minuto.');
  }
  const alvos = await lerAlvos(env, chave);
  const listas = separarTrades(comum.anuncios, criarAnalisador(comum.catalogo, inv, conta.roblox.id), comum.linhas, comum.agora, alvos);
  const g = agruparSpam([...listas.upgrade, ...listas.downgrade], comum.linhas).find((x) => x.k === gk);
  if (!g) return aviso(COR.gry, 'Esta fila mudou: os anúncios saíram ou viraram menos de 2 pessoas. O canal se atualiza em até 10 min (ou toque em 🔄 nele).');

  const ids = [];
  for (const r of g.pessoas) for (const it of [...r.rec, ...r.dou]) ids.push(it.id);
  const fotos = await buscarFotos(ids);
  const linhas = {};
  for (const id of ids) if (comum.linhas[id]) linhas[id] = comum.linhas[id];

  const s = await lerSpam(env, chave);
  const fila = { g: g.k, nome: g.rec.map((x) => x.nome).join(' + '), pessoas: g.pessoas.map(enxuto), pul: [], fotos, linhas, em: comum.agora };
  s.fila = fila;
  await gravarSpam(env, chave, s, comum.agora);
  return cartaoFilaSpam(fila, s.marcas, proximaDaFila(fila, s.marcas), false);
}

// Próximo / Pular / Parar na mensagem efêmera: devolve o corpo novo (type 7).
// uid = pessoa que estava na tela (dois toques no mesmo botão não pulam 2).
export async function cliqueSpam(env, chave, acao, gk, uid) {
  const agora = Date.now();
  const s = await lerSpam(env, chave);
  const fila = s.fila;
  if (!fila || fila.g !== gk) return aviso(COR.gry, 'Esta fila foi trocada ou expirou. Toque em **▶** no canal 📨 spam-trade para abrir de novo.');
  if (acao === 'parar') {
    const idx = proximaDaFila(fila, s.marcas);
    return cartaoFilaSpam(fila, s.marcas, idx, idx >= 0);
  }
  if (uid && fila.pessoas.some((r) => String(r.ad[2]) === uid)) {
    if (acao === 'prox') {
      (s.marcas[gk] = s.marcas[gk] || {})[uid] = agora;
      fila.pul = fila.pul.filter((x) => x !== uid);
    }
    else if (acao === 'pular' && !fila.pul.includes(uid)) fila.pul.push(uid);
    await gravarSpam(env, chave, s, agora);
  }
  return cartaoFilaSpam(fila, s.marcas, proximaDaFila(fila, s.marcas), false);
}
