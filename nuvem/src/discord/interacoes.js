// Endpoint de interações do Discord (POST /dc). O Discord manda aqui os
// comandos de barra, os cliques em botão e os formulários (modais).
// Toda resposta tem que sair em até 3 s: o trabalho demorado vai para o
// ctx.waitUntil e a mensagem é editada depois (webhook da interação).

import { assinaturaValida } from './assinatura.js';
import { discord, discordLigado, EFEMERA, V2, COR, texto, container, linhaBotoes, botao } from './api.js';
import { montarArea, respostaSetup, USERNAME_OK } from './setup.js';
import { atualizarConta } from './atualizar.js';
import { lerConta, chaveConta } from './contas.js';
import { json, texto as resposta, erroTexto } from '../util.js';

// Tipos de interação e de resposta
const T = { PING: 1, COMANDO: 2, COMPONENTE: 3, AUTOCOMPLETE: 4, MODAL: 5 };
const R = { PONG: 1, MENSAGEM: 4, PENSANDO: 5, ATUALIZAR_DEPOIS: 6, MODAL: 9 };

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
    if (id === 'th:atualizar') {
      const chave = chaveConta(g, u);
      const agora = Date.now();
      if (agora - (ultimoAtualizar[chave] || 0) < 60000) return json({ type: R.ATUALIZAR_DEPOIS });
      ultimoAtualizar[chave] = agora;
      const conta = await lerConta(env, chave);
      if (!conta) return json(efemera(COR.bad, 'Este painel não é seu. Rode **/th setup** para criar a sua área.'));
      ctx.waitUntil(atualizarConta(env, chave).catch((e) => console.log('discord: atualizar: ' + erroTexto(e))));
      return json({ type: R.ATUALIZAR_DEPOIS });
    }
    return json({ type: R.ATUALIZAR_DEPOIS });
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
  // O painel já se enche agora (não espera o cron).
  if (res.ok) {
    await atualizarConta(env, chaveConta(g, u)).catch((e) => console.log('discord: 1ª atualização: ' + erroTexto(e)));
  }
}
