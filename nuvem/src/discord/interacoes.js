// Endpoint de interações do Discord (POST /dc). O Discord manda aqui os
// comandos de barra, os cliques em botão e os formulários (modais).
// Toda resposta tem que sair em até 3 s: o trabalho demorado vai para o
// ctx.waitUntil e a mensagem é editada depois (webhook da interação).

import { assinaturaValida } from './assinatura.js';
import { discord, discordLigado, EFEMERA, V2, COR, texto, container, linhaBotoes, botao } from './api.js';
import { montarArea, respostaSetup, USERNAME_OK } from './setup.js';
import { atualizarConta, pegarTrava } from './atualizar.js';
import { lerConta, chaveConta, lerAlvos, gravarAlvos, MAX_ALVOS } from './contas.js';
import { atualizarCanal } from './canais.js';
import { respostaAvaliar } from './avaliar.js';
import { paginaAjuda, paginaDoClique } from './ajuda.js';
import { comecarSpam, cliqueSpam } from './spam.js';
import { acharItem } from '../regras/busca.js';
import { lerCatalogo } from '../armazem.js';
import { limpo } from './cartoes.js';
import { json, texto as resposta, erroTexto } from '../util.js';

// Tipos de interação e de resposta
const T = { PING: 1, COMANDO: 2, COMPONENTE: 3, AUTOCOMPLETE: 4, MODAL: 5 };
const R = { PONG: 1, MENSAGEM: 4, PENSANDO: 5, ATUALIZAR_DEPOIS: 6, EDITAR: 7, MODAL: 9 };

const efemera = (cor, conteudo, botoes) => ({
  type: R.MENSAGEM,
  data: { flags: EFEMERA | V2, components: [container(cor, [texto(conteudo), ...(botoes ? [linhaBotoes(...botoes)] : [])])] },
});

const ultimoAtualizar = {}; // chave -> ms (o botão 🔄 vale 1 vez por minuto)

export async function receberDiscord(req, env, ctx) {
  if (!discordLigado(env)) return resposta('Discord não configurado', 503);
  const corpo = await req.text();
  const ok = await assinaturaValida(
    env.DISCORD_PUBLIC_KEY,
    req.headers.get('X-Signature-Ed25519'),
    req.headers.get('X-Signature-Timestamp'),
    corpo
  );
  if (!ok) return resposta('assinatura inválida', 401);

  let i;
  try {
    i = JSON.parse(corpo);
  } catch (e) {
    return resposta('corpo inválido', 400);
  }
  if (i.type === T.PING) return json({ type: R.PONG });

  const g = i.guild_id;
  const user = (i.member && i.member.user) || i.user;
  if (!g || !user) return json(efemera(COR.bad, 'Use o Trade Helper dentro de um servidor.'));
  const u = user.id;

  // /th setup → mensagem só para você com o botão que abre o formulário.
  if (i.type === T.COMANDO && i.data && i.data.name === 'th') {
    const sub = (i.data.options || [])[0];
    if (sub && sub.name === 'setup') {
      return json(
        efemera(
          COR.acc,
          '### Ligar o Trade Helper\nPara montar sua área, preciso do seu username do Roblox. Só você vê esta mensagem.',
          [botao('Informar username', 'th:setup:abrir', 1)]
        )
      );
    }
    if (sub && sub.name === 'help') {
      return json({ type: R.MENSAGEM, data: paginaAjuda(0, EFEMERA) });
    }
    if (sub && sub.name === 'avaliar') {
      const op = (n) => ((sub.options || []).find((o) => o.name === n) || {}).value || '';
      ctx.waitUntil(terminarAvaliar(env, i, op('dou'), op('recebo')));
      return json({ type: R.PENSANDO, data: { flags: EFEMERA } });
    }
    return json(efemera(COR.bad, 'Comando desconhecido.'));
  }

  if (i.type === T.COMPONENTE) {
    const id = i.data && i.data.custom_id;
    if (id === 'th:setup:abrir') {
      const conta = await lerConta(env, chaveConta(g, u));
      return json({
        type: R.MODAL,
        data: {
          custom_id: 'th:setup:modal',
          title: 'Ligar o Trade Helper',
          components: [
            {
              type: 1,
              components: [
                {
                  type: 4, custom_id: 'user', style: 1, label: 'Username do Roblox', placeholder: 'ex.: obsory',
                  min_length: 3, max_length: 20, required: true, value: conta && conta.roblox ? conta.roblox.nome : undefined,
                },
              ],
            },
          ],
        },
      });
    }
    // 🔄 do painel (tudo) e do topo do 🔥 agora / ⬆️ upgrade / ⬇️ downgrade (só o canal).
    // (agora/up/down: botões de mensagens antigas, de antes do 🏆 best trade ads)
    const so = /^th:atu:(best|agora|up|down)$/.test(id || '') ? 'best' : null;
    if (id === 'th:atualizar' || so) {
      const chave = chaveConta(g, u);
      const agora = Date.now();
      const kRapido = chave + ':' + (so || 'tudo');
      if (agora - (ultimoAtualizar[kRapido] || 0) < 60000) {
        return json(efemera(COR.gry, 'Acabei de atualizar. Espere 1 minuto para tocar de novo.'));
      }
      const conta = await lerConta(env, chave);
      if (!conta) return json(efemera(COR.bad, 'Este canal não é seu. Rode **/th setup** para criar a sua área.'));
      const trava = await pegarTrava(env, chave, agora);
      if (trava) {
        return json(efemera(COR.gry, trava === 'cron'
          ? 'O bot está atualizando tudo agora (a cada 10 min). Espere 1 minuto.'
          : 'Já estou atualizando sua área. Espere 1 minuto.'));
      }
      ultimoAtualizar[kRapido] = agora;
      ctx.waitUntil(atualizarConta(env, chave, null, so || undefined).catch((e) => console.log('discord: atualizar: ' + erroTexto(e))));
      return json({ type: R.ATUALIZAR_DEPOIS });
    }
    // /th help: troca a página na mesma mensagem
    const pg = paginaDoClique(id, i.data && i.data.values);
    if (pg != null) return json({ type: R.EDITAR, data: paginaAjuda(pg) });
    // 📨 spam-trade
    if (id && id.startsWith('th:spam:')) {
      const [, , acao, gk, uid] = id.split(':');
      const chave = chaveConta(g, u);
      if (acao === 'go' && gk) {
        ctx.waitUntil(comecarSpam(env, i, chave, gk));
        return json({ type: R.PENSANDO, data: { flags: EFEMERA } });
      }
      if ((acao === 'prox' || acao === 'pular' || acao === 'parar') && gk) {
        return json({ type: R.EDITAR, data: await cliqueSpam(env, chave, acao, gk, uid) });
      }
      return json({ type: R.ATUALIZAR_DEPOIS });
    }
    // 🎯 alvos
    if (id === 'th:alvo:add') {
      return json(modal('th:alvo:modal', 'Adicionar alvo', [
        { custom_id: 'q', style: 1, label: 'Nome, sigla ou id do item', placeholder: 'ex.: Frosty Fedora, GCH ou 1029025', min_length: 2, max_length: 100, required: true },
      ]));
    }
    if (id === 'th:alvo:tirar') {
      const tirar = String(((i.data && i.data.values) || [])[0] || '');
      ctx.waitUntil(mudarAlvos(env, i, chaveConta(g, u), (l) => l.filter((x) => x !== tirar)));
      return json({ type: R.ATUALIZAR_DEPOIS });
    }
    // ⚖️ avaliar
    if (id === 'th:avaliar:abrir') {
      return json(modal('th:avaliar:modal', 'Avaliar uma trade', [
        { custom_id: 'dou', style: 2, label: 'Itens que dou', placeholder: 'Nomes ou siglas, separados por vírgula. Ex.: Clockwork\'s Shades', max_length: 400, required: true },
        { custom_id: 'recebo', style: 2, label: 'Itens que recebo', placeholder: 'Nomes ou siglas, separados por vírgula. Ex.: Bluesteel Bathelm, GCH', max_length: 400, required: true },
      ]));
    }
    return json({ type: R.ATUALIZAR_DEPOIS });
  }

  if (i.type === T.MODAL && i.data && i.data.custom_id === 'th:alvo:modal') {
    const q = campo(i, 'q');
    ctx.waitUntil(adicionarAlvo(env, i, chaveConta(g, u), q));
    return json({ type: R.ATUALIZAR_DEPOIS });
  }
  if (i.type === T.MODAL && i.data && i.data.custom_id === 'th:avaliar:modal') {
    ctx.waitUntil(terminarAvaliar(env, i, campo(i, 'dou'), campo(i, 'recebo')));
    return json({ type: R.PENSANDO, data: { flags: EFEMERA } });
  }

  // Formulário do username enviado.
  if (i.type === T.MODAL && i.data && i.data.custom_id === 'th:setup:modal') {
    let nome = '';
    for (const row of i.data.components || []) for (const c of row.components || []) if (c.custom_id === 'user') nome = c.value || '';
    nome = nome.trim().replace(/^@/, '');
    if (!USERNAME_OK.test(nome)) {
      return json(efemera(COR.bad, 'Digite um username de 3 a 20 letras, números ou _.', [botao('Tentar de novo', 'th:setup:abrir', 1)]));
    }
    ctx.waitUntil(terminarSetup(env, i, g, u, nome));
    return json({ type: R.PENSANDO, data: { flags: EFEMERA } });
  }

  return json(efemera(COR.bad, 'Não entendi esta ação.'));
}

function modal(custom_id, title, campos) {
  return { type: R.MODAL, data: { custom_id, title, components: campos.map((c) => ({ type: 1, components: [Object.assign({ type: 4 }, c)] })) } };
}

function campo(i, id) {
  for (const row of (i.data && i.data.components) || []) for (const c of row.components || []) if (c.custom_id === id) return String(c.value || '');
  return '';
}

// Mensagem só para quem clicou (depois de já ter respondido à interação).
async function avisar(env, i, conteudo, cor) {
  await discord(env, 'POST', '/webhooks/' + env.DISCORD_APP_ID + '/' + i.token, {
    flags: EFEMERA | V2, components: [container(cor || COR.bad, [texto(conteudo)])],
  }, true);
}

async function mudarAlvos(env, i, chave, mudar) {
  try {
    if (!(await lerConta(env, chave))) return avisar(env, i, 'Estes alvos não são seus. Rode **/th setup** para criar a sua área.');
    await gravarAlvos(env, chave, mudar(await lerAlvos(env, chave)));
    await atualizarCanal(env, chave, 'alvos');
  } catch (e) {
    console.log('discord: alvos: ' + erroTexto(e));
  }
}

async function adicionarAlvo(env, i, chave, q) {
  let catalogo;
  try {
    catalogo = (await lerCatalogo(env)).itens;
  } catch (e) {
    return avisar(env, i, 'O catálogo do Rolimon\'s não está disponível agora. Tente em alguns minutos.');
  }
  const r = acharItem(catalogo, q);
  if (r.erro) return avisar(env, i, 'Não achei **' + limpo(q) + '**. Tente o nome completo, a sigla (ex.: GCH) ou o id do item.');
  const atuais = await lerAlvos(env, chave);
  if (atuais.includes(r.id)) return avisar(env, i, '**' + limpo(r.nome) + '** já está nos seus alvos.', COR.gry);
  if (atuais.length >= MAX_ALVOS) return avisar(env, i, 'Você já tem ' + MAX_ALVOS + ' alvos. Tire um antes de pôr outro.');
  await mudarAlvos(env, i, chave, (l) => [...l, r.id]);
  if (r.outros && r.outros.length) {
    await avisar(env, i, 'Pus **' + limpo(r.nome) + '**. Também parecidos: ' + r.outros.map(limpo).join(', ') + '. Se era outro, tire e digite o nome completo.', COR.gry);
  }
}

async function terminarAvaliar(env, i, dou, rec) {
  const caminho = '/webhooks/' + env.DISCORD_APP_ID + '/' + i.token + '/messages/@original';
  let corpo;
  try {
    corpo = await respostaAvaliar(env, dou, rec);
  } catch (e) {
    console.log('discord: avaliar: ' + erroTexto(e));
    corpo = { flags: EFEMERA | V2, components: [container(COR.bad, [texto('Erro inesperado ao avaliar. Tente de novo.')])] };
  }
  const r = await discord(env, 'PATCH', caminho, corpo, true);
  if (r.erro) {
    console.log('discord: avaliar resposta v2: ' + r.erro);
    await discord(env, 'PATCH', caminho, { content: '❌ Não consegui mostrar a avaliação (' + r.erro.slice(0, 80) + ').' }, true);
  }
}

async function terminarSetup(env, i, g, u, nome) {
  let res;
  try {
    res = await montarArea(env, g, u, nome);
  } catch (e) {
    console.log('discord: setup: ' + erroTexto(e));
    res = { ok: false, erro: 'Erro inesperado: ' + String(e && e.message ? e.message : e).slice(0, 120) };
  }
  const caminho = '/webhooks/' + env.DISCORD_APP_ID + '/' + i.token + '/messages/@original';
  const corpo = respostaSetup(res);
  let r = await discord(env, 'PATCH', caminho, corpo, true);
  if (r.erro) {
    // Se a mensagem "pensando" não aceitar components v2, manda em texto simples.
    console.log('discord: setup resposta v2: ' + r.erro);
    const txt = res.ok
      ? '✅ Sua área está pronta: categoria **Trade Helper** com o cargo <@&' + res.conta.role + '>. Comece por <#' + res.conta.ch.painel + '>. O painel se enche em até 10 min.'
      : '❌ ' + res.erro;
    r = await discord(env, 'PATCH', caminho, { content: txt, allowed_mentions: { parse: [] } }, true);
  }
  // O painel se enche no próximo cron (até 10 min). Não atualiza aqui: o setup
  // já gasta ~25 dos 50 pedidos que o plano grátis deixa por execução.
}
