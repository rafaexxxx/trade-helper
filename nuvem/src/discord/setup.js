// /th setup: cria o cargo "Trade Helper · <user>", dá o cargo a quem rodou o
// comando e cria a categoria privada "Trade Helper" com os canais.
// Rodar de novo (Trocar username) reaproveita o que ainda existe.

import { discord, PERM, COR, texto, container, separador, linhaBotoes, botaoLink, V2, EFEMERA } from './api.js';
import { lerConta, gravarConta, chaveConta, lerContas, lerMsgsCanais, gravarMsgsCanais, MAX_CONTAS } from './contas.js';
import { buscarUsuarioRoblox } from './dados.js';
import { publicarAvaliar } from './canais.js';

// Ordem e nomes dos canais (o Discord deixa o nome em minúsculas).
// fila = false: canal "em breve" na v1.
export const CANAIS = [
  { k: 'painel', nome: '📌painel', topico: 'Sua conta: skin, value total e as melhores trades', v1: true },
  { k: 'best', nome: '🏆best-trade-ads', topico: 'As 10 melhores trades dos Trade Ads: upgrade e downgrade juntos', v1: true },
  { k: 'spam', nome: '📨spam-trade', topico: 'A mesma trade para várias pessoas, em fila: toque em ▶ e mande uma por uma', v1: true },
  { k: 'alertas', nome: '🔔alertas', topico: 'Trades fortes, value que mudou e hold liberado', v1: true },
  { k: 'inv', nome: '🎒inventário', topico: 'Seus Limiteds e o giro de cada um' },
  { k: 'avaliar', nome: '⚖️avaliar', topico: 'Veredito de uma trade (Dou e Recebo)' },
  { k: 'alvos', nome: '🎯alvos', topico: 'Itens que você quer receber' },
  { k: 'diario', nome: '📒diário', topico: 'Trades que você fechou' },
  { k: 'hold', nome: '⏳hold', topico: 'Itens bloqueados e quando liberam' },
  { k: 'mercado', nome: '📈mercado', topico: 'O que subiu e o que caiu' },
];

// Canais que o 🏆 best-trade-ads substituiu: o /th setup APAGA (com as
// mensagens; o Rafael autorizou em 03/12) e limpa as chaves deles na conta.
export const CANAIS_ANTIGOS = ['agora', 'up', 'down'];

export const USERNAME_OK = /^[A-Za-z0-9_]{3,20}$/;

function sobreposicoes(g, role, botId) {
  return [
    { id: g, type: 0, deny: String(PERM.VER), allow: '0' }, // @everyone não vê
    { id: role, type: 0, allow: String(PERM.VER | PERM.HISTORICO), deny: '0' },
    { id: botId, type: 1, allow: String(PERM.VER | PERM.ENVIAR | PERM.LINKS | PERM.HISTORICO), deny: '0' },
  ];
}

function emBreve(c) {
  return {
    flags: V2,
    components: [container(COR.gry, [texto('### ' + c.nome + '\n' + c.topico + '.\n-# ⏳ Carregando: o bot preenche este canal em até 1 hora (um canal por vez).')])],
  };
}

// Faz tudo e devolve { ok, conta } ou { ok: false, erro } (texto para o Rafael).
export async function montarArea(env, g, u, username) {
  let rb;
  try {
    rb = await buscarUsuarioRoblox(username);
  } catch (e) {
    return { ok: false, erro: 'Não consegui falar com o Roblox agora (' + e.message + '). Tente de novo em 1 minuto.' };
  }
  if (!rb) return { ok: false, erro: 'Não achei **' + username + '** no Roblox. Confira o username (sem @).' };

  const chave = chaveConta(g, u);
  const antiga = await lerConta(env, chave);
  if (!antiga) {
    const contas = await lerContas(env);
    if (contas.length >= MAX_CONTAS && !contas.includes(chave)) {
      return { ok: false, erro: 'Este bot já tem ' + MAX_CONTAS + ' áreas criadas (limite da v1).' };
    }
  }
  const conta = antiga || { g, u, ch: {}, msgs: {}, criadoEm: Date.now() };
  const nomeCargo = ('Trade Helper · ' + rb.nome).slice(0, 100);
  const botId = env.DISCORD_APP_ID;

  // O que ainda existe no servidor (1 pedido só).
  const lista = await discord(env, 'GET', '/guilds/' + g + '/channels');
  if (lista.erro) return { ok: false, erro: 'Não consegui ler os canais do servidor (' + lista.erro.slice(0, 80) + ').' };
  const existem = new Set((lista.json || []).map((c) => c.id));

  // 1. Cargo
  let role = conta.role;
  if (role) {
    const r = await discord(env, 'PATCH', '/guilds/' + g + '/roles/' + role, { name: nomeCargo });
    if (r.status === 404) role = null;
    else if (r.erro) return { ok: false, erro: 'Não consegui renomear o cargo (' + r.erro.slice(0, 80) + ').' };
  }
  if (!role) {
    const r = await discord(env, 'POST', '/guilds/' + g + '/roles', { name: nomeCargo, color: 0xa99dff, permissions: '0', mentionable: false });
    if (r.erro) return { ok: false, erro: 'Não consegui criar o cargo. O bot tem a permissão **Gerenciar cargos**? (' + r.erro.slice(0, 80) + ')' };
    role = r.json.id;
  }
  conta.role = role;
  const dar = await discord(env, 'PUT', '/guilds/' + g + '/members/' + u + '/roles/' + role);
  if (dar.erro) {
    return { ok: false, erro: 'Criei o cargo, mas não consegui dar a você. O cargo do bot precisa ficar **acima** do cargo criado em Configurações do servidor > Cargos. (' + dar.erro.slice(0, 80) + ')' };
  }

  // 2. Categoria privada
  const sob = sobreposicoes(g, role, botId);
  let catNova = false;
  if (!conta.cat || !existem.has(conta.cat)) {
    const r = await discord(env, 'POST', '/guilds/' + g + '/channels', { name: 'Trade Helper', type: 4, permission_overwrites: sob });
    if (r.erro) return { ok: false, erro: 'Não consegui criar a categoria. O bot tem a permissão **Gerenciar canais**? (' + r.erro.slice(0, 80) + ')' };
    conta.cat = r.json.id;
    catNova = true;
  }

  const msgsCanais = await lerMsgsCanais(env, chave);
  let msgsMudou = false;

  // 3. Canais (só os que faltam; os que sobraram de uma categoria apagada
  // voltam para a categoria nova)
  for (let k = 0; k < CANAIS.length; k++) {
    const c = CANAIS[k];
    if (conta.ch[c.k] && existem.has(conta.ch[c.k])) {
      if (catNova) {
        const m = await discord(env, 'PATCH', '/channels/' + conta.ch[c.k], { parent_id: conta.cat, position: k, permission_overwrites: sob });
        if (m.erro) console.log('discord: mover ' + c.nome + ': ' + m.erro);
      }
      continue;
    }
    const r = await discord(env, 'POST', '/guilds/' + g + '/channels', {
      name: c.nome, type: 0, parent_id: conta.cat, topic: c.topico, position: k, permission_overwrites: sob,
    });
    if (r.erro) return { ok: false, erro: 'Parei no canal ' + c.nome + ' (' + r.erro.slice(0, 80) + '). Rode /th setup de novo.' };
    conta.ch[c.k] = r.json.id;
    // Canal novo = as mensagens antigas dele sumiram.
    delete conta.msgs[c.k];
    if (msgsCanais[c.k]) {
      delete msgsCanais[c.k];
      msgsMudou = true;
    }
    if (!c.v1 && c.k !== 'avaliar') await discord(env, 'POST', '/channels/' + r.json.id + '/messages', emBreve(c));
  }

  // Canais antigos (🔥 agora, ⬆️ upgrade, ⬇️ downgrade): apaga o canal (as
  // mensagens vão junto) e esquece os ids. Canal que já sumiu só é esquecido.
  for (const k of CANAIS_ANTIGOS) {
    const id = conta.ch[k];
    if (id && existem.has(id)) {
      const r = await discord(env, 'DELETE', '/channels/' + id);
      if (r.erro && r.status !== 404) {
        console.log('discord: apagar canal antigo ' + k + ': ' + r.erro);
        continue; // tenta de novo no próximo /th setup
      }
    }
    delete conta.ch[k];
    if (conta.msgs) delete conta.msgs[k];
    if (conta.h) delete conta.h[k];
    if (msgsCanais[k]) {
      delete msgsCanais[k];
      msgsMudou = true;
    }
  }

  // ⚖️ avaliar: a mensagem fixa com o botão sai já (ou a "em breve" antiga é editada).
  try {
    if (await publicarAvaliar(env, conta, msgsCanais)) msgsMudou = true;
  } catch (e) {
    console.log('discord: setup avaliar: ' + (e && e.message));
  }

  conta.roblox = rb;
  await gravarConta(env, conta);
  if (msgsMudou) await gravarMsgsCanais(env, chave, msgsCanais);
  return { ok: true, conta };
}

// Resposta final do setup (edita a mensagem "pensando..." da interação).
export function respostaSetup(res) {
  if (!res.ok) {
    return { flags: EFEMERA | V2, components: [container(COR.bad, [texto('### Não deu certo\n' + res.erro)])] };
  }
  const c = res.conta;
  const link = (k) => 'https://discord.com/channels/' + c.g + '/' + c.ch[k];
  return {
    flags: EFEMERA | V2,
    components: [
      container(COR.ok, [
        texto('-# Setup concluído\n## Sua área está pronta\nAchei **' + c.roblox.nome + '** no Roblox.'),
        separador(),
        texto(
          '👤 Criei o cargo <@&' + c.role + '> e dei só para você.\n' +
            '🔒 Criei a categoria **Trade Helper**, privada: só esse cargo (e os admins do servidor) veem.\n' +
            '#️⃣ ' + CANAIS.length + ' canais dentro dela, começando por <#' + c.ch.painel + '>.\n' +
            '⏳ O painel e o 🏆 best-trade-ads se enchem sozinhos em até 10 minutos (ou toque em 🔄 Atualizar no painel).'
        ),
        linhaBotoes(botaoLink('📌 Abrir painel', link('painel'))),
      ]),
    ],
  };
}
