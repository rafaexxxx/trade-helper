// Mensagens do bot no estilo DC2 Container (protótipo escolhido em 03/12):
// container com barra de cor, uma seção por item com a foto ao lado, Recebo e
// Dou empilhados, o veredito no fim e o botão "Abrir trade" dentro do cartão.
// Funções puras: recebem os dados prontos e devolvem o corpo da mensagem.
//
// Limites do Discord (components v2): 40 componentes por mensagem (contando os
// de dentro), 4.000 caracteres de texto. Um cartão de trade com 4 + 4 itens
// usa ~34. Por isso cada trade é uma mensagem.

import { V2, COR, texto, separador, secao, galeria, container, linhaBotoes, botaoLink, botao } from './api.js';
import { valorEfetivo } from '../regras/valor.js';
import { giroCor, giroRec, risco } from '../regras/trades.js';
import { num } from '../util.js';

const DEMANDA = { '-1': '—', 0: 'terrível', 1: 'baixa', 2: 'normal', 3: 'alta', 4: 'incrível' };
const EMO_GIRO = { pos: '🟢', cin: '⚪', neg: '🔴' };
// Cartão limpo (pedido do Rafael em 03/12): só a bolinha do giro e o ✅/❌.
const EMO_VEREDITO = (n) => (n >= 3 ? '✅ ' : n === 2 ? '' : '❌ ');
export const PARTES = {
  alvos: { e: '🎯', nome: 'Alvo', cor: COR.acc },
  bons: { e: '✅', nome: 'Itens bons', cor: COR.ok },
  busca: { e: '🔍', nome: 'Buscando…', cor: COR.gry },
  outros: { e: '⚠️', nome: 'Outros', cor: COR.bad },
};

export function pct(x) {
  if (x == null || !isFinite(x)) return '—';
  return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(1).replace('.', ',') + '%';
}
const vendasTxt = (v) => String(Math.round(v * 100) / 100).replace('.', ',') + '/dia';
const quando = (ms) => '<t:' + Math.floor(ms / 1000) + ':R>';
// Tira o markdown de nomes que vêm de fora (username, nome de item).
export const limpo = (s) => String(s == null ? '' : s).replace(/([\\*_`~|>#\[\]()<@])/g, '\\$1');

export const linkTrade = (userId) => 'https://www.roblox.com/users/' + userId + '/trade';
export const linkMensagem = (g, c, m) => 'https://discord.com/channels/' + g + '/' + c + '/' + m;

// Giro: "🟢 13,27/dia" (sem vendas: "buscando vendas…", com 🔴 se a demanda
// já diz que trava). A demanda só aparece quando existe.
function linhaGiro(i, linhas, lado) {
  const l = linhas && linhas[i.id];
  const v = l && l.v != null ? l.v : null;
  const dem = i.dem >= 0 && DEMANDA[i.dem] ? ' · demanda ' + DEMANDA[i.dem] : '';
  if (v == null) {
    const verm = lado === 'rec' && giroRec(i, linhas) === 'neg';
    return (verm ? '🔴 ' : '') + 'buscando vendas…' + dem;
  }
  return (EMO_GIRO[giroCor(v, valorEfetivo(i))] || '⚪') + ' ' + vendasTxt(v) + dem;
}

// Item em 2 linhas: nome + risco (↑/↓ em texto); giro · RAP · Value · Best (sem os vazios).
export function textoItem(i, linhas, lado) {
  const l = linhas && linhas[i.id];
  const r = lado ? risco(i, lado, linhas) : '';
  const nums = [];
  if (i.rap > 0) nums.push('RAP **' + num(i.rap) + '**');
  if (i.value != null) nums.push('Value **' + num(i.value) + '**');
  if (l && l.b > 0) nums.push('Best **' + num(l.b) + '**');
  return (
    '**' + limpo(i.nome) + '**' + (r ? ' ' + r : '') + '\n' +
    '-# ' + [linhaGiro(i, linhas, lado), ...nums].join(' · ')
  );
}

function itens(lista, linhas, fotos, lado) {
  return lista.map((i) => secao(textoItem(i, linhas, lado), fotos[i.id]));
}

// Um cartão de trade. extra = linha de cima opcional (ex.: menção no alerta).
// Compacto (pedido do Rafael em 03/12): sem título repetido no topo (o nome já
// está no Recebo), sem a frase da tag; "####" não existe no Discord.
// Sem r.ad (⚖️ avaliar): sem a linha do anúncio e sem o "Abrir trade".
// opcoes.forma = true: diz no topo se é upgrade ou downgrade (canal 🔥 agora).
export function cartaoTrade(r, linhas, fotos, extra, opcoes) {
  const p = PARTES[r.parte] || PARTES.bons;
  const ad = r.ad;
  const comps = [];
  const robux = r.tr.robux ? ' + R$ ' + num(r.tr.robux) : '';
  // Topo numa linha só, em subtexto: "anúncio de X · há 1 min" (com "Alvo: …"
  // ou "Buscando vendas" na frente quando for o caso, em texto).
  const forma = opcoes && opcoes.forma && r.tipo ? (r.tipo === 'upgrade' ? 'Upgrade' : 'Downgrade') + ' · ' : '';
  const antes = forma + (r.parte === 'alvos' && r.alvos && r.alvos.length ? 'Alvo: ' + r.alvos.map(limpo).join(', ') + ' · '
    : r.parte === 'busca' ? 'Buscando vendas · ' : '');
  const origem = ad ? '-# ' + antes + 'anúncio de ' + limpo(ad[3] || ad[2]) + ' · ' + quando(ad[1]) + '\n' : '';
  comps.push(texto((extra ? extra + '\n' : '') + origem + '**Recebo · ' + num(r.tr.value) + robux + '**'));
  comps.push(...itens(r.rec, linhas, fotos, 'rec'));
  comps.push(separador(true));
  comps.push(texto('**Dou · ' + num(r.td.value) + '**'));
  comps.push(...itens(r.dou, linhas, fotos, 'dou'));
  comps.push(separador());
  const nivel = r.v.nivel;
  let fim = '### ' + pct(r.pct) + ' · ' + (nivel < 0 ? '❌ ' : EMO_VEREDITO(nivel)) + r.v.titulo;
  if (r.mesmo && r.mesmo.length) fim += '\n-# Mesmo item dos dois lados: ' + r.mesmo.map(limpo).join(', ') + '.';
  comps.push(texto(fim));
  if (ad) comps.push(linhaBotoes(botaoLink('Abrir trade', linkTrade(ad[2]))));
  return { flags: V2, components: [container(nivel >= 3 ? p.cor : nivel === 2 ? COR.gry : COR.bad, comps)] };
}

// Vaga sem trade (a mensagem continua lá para ser editada na próxima rodada).
export function cartaoVazio() {
  return { flags: V2, components: [container(COR.gry, [texto('-# Sem mais trades nesta vaga agora.')])] };
}

// Cabeçalho do canal ⬆️ upgrade / ⬇️ downgrade.
export function cartaoTopo(tipo, lista, agora, erro) {
  const cont = { alvos: 0, bons: 0, busca: 0, outros: 0 };
  for (const r of lista) cont[r.parte]++;
  const nome = tipo === 'upgrade' ? '⬆️ Upgrade' : '⬇️ Downgrade';
  const expl = tipo === 'upgrade'
    ? 'Você dá mais itens e recebe 1 maior: paga o mínimo que o outro aceita.'
    : 'Você dá 1 item e recebe mais itens: pede mais % do que pagaria num upgrade.';
  let t = '## ' + nome + ' · ' + lista.length + (lista.length === 1 ? ' trade' : ' trades') + '\n' +
    '-# ' + expl + '\n' +
    (cont.alvos ? '🎯 Alvos **' + cont.alvos + '** · ' : '') + '✅ Itens bons **' + cont.bons + '** · 🔍 Buscando **' + cont.busca + '** · ⚠️ Outros **' + cont.outros + '**\n' +
    '-# ⚠️ Outros = item parado (🔴) no Recebo: ficam fora das vagas. Atualizado ' + quando(agora) + '.';
  if (erro) t += '\n-# ❗ ' + limpo(erro);
  return { flags: V2, components: [container(COR.acc, [texto(t), botaoAtualizar(tipo === 'upgrade' ? 'up' : 'down')])] };
}

// 🔄 no topo dos canais de trade: redesenha só aquele canal na hora.
const botaoAtualizar = (k) => linhaBotoes(botao('Atualizar', 'th:atu:' + k, 2, '🔄'));

// Cabeçalho do canal 🔥 agora.
export function cartaoTopoAgora(lista, agora, erro) {
  let t = '## 🔥 Agora · ' + lista.length + (lista.length === 1 ? ' trade' : ' trades') + '\n' +
    '-# As melhores para fazer já, upgrade e downgrade juntos: anúncios de até 30 min, sem item parado no Recebo, "Vale a pena" ou melhor. ' +
    'Ordem por ganho e giro. Atualizado ' + quando(agora) + '.';
  if (!lista.length) t += '\nNenhuma trade boa o bastante agora. Volte daqui a pouco.';
  if (erro) t += '\n-# ❗ ' + limpo(erro);
  return { flags: V2, components: [container(COR.acc, [texto(t), botaoAtualizar('agora')])] };
}

// ---------- 📨 spam-trade ----------

const barra = (feitos, n) => '▰'.repeat(Math.min(feitos, n)) + '▱'.repeat(Math.max(0, n - feitos));
// Item numa linha: "🟢 Nome ↓ · 2.142".
function itemCurto(i, linhas, lado) {
  const l = linhas && linhas[i.id];
  const v = l && l.v != null ? l.v : null;
  const bol = v == null ? '' : (EMO_GIRO[giroCor(v, valorEfetivo(i))] || '⚪') + ' ';
  const r = risco(i, lado, linhas);
  return bol + limpo(i.nome) + (r ? ' ' + r : '') + ' · ' + num(valorEfetivo(i));
}
const ladoCurto = (lista, linhas, lado) => lista.map((i) => itemCurto(i, linhas, lado)).join(' + ');
const faixa = (g) => (g.min == null ? '—' : g.min === g.max ? pct(g.min) : pct(g.min) + ' a ' + pct(g.max));

export function cartaoTopoSpam(grupos, agora, erro) {
  let t = '## 📨 Spam-trade · ' + grupos.length + (grupos.length === 1 ? ' fila' : ' filas') + '\n' +
    '-# Quando 2 ou mais pessoas oferecem o item que você quer, o bot junta todas numa fila. Toque em ▶ e mande uma por uma: anúncio mais novo primeiro, e quem já recebeu não volta (por 24 h). ' +
    'Só trades "Vale a pena" ou melhor, sem item parado no Recebo. Atualizado ' + quando(agora) + '.';
  if (!grupos.length) t += '\nNenhum item com 2 ou mais pessoas agora. Volte daqui a pouco.';
  if (erro) t += '\n-# ❗ ' + limpo(erro);
  return { flags: V2, components: [container(COR.acc, [texto(t)])] };
}

// Cartão de um grupo no canal (editado a cada rodada).
export function cartaoGrupoSpam(g, enviados, fotos, linhas) {
  const n = g.pessoas.length;
  const feito = enviados >= n;
  const nome = g.rec.map((i) => limpo(i.nome)).join(' + ');
  const comps = [
    secao('### ' + nome + '\n-# ' + n + ' pessoas · ' + enviados + '/' + n + ' enviados\n' + barra(enviados, n), fotos[g.rec[0].id]),
    separador(),
    texto('**Recebo** ' + ladoCurto(g.rec, linhas, 'rec') + '\n**Dou** (o mais comum) ' + ladoCurto(g.douComum, linhas, 'dou')),
    texto('### ' + faixa(g) + ' · ' + EMO_VEREDITO(g.nivel) + g.titulo),
    linhaBotoes(feito
      ? Object.assign(botao('Fila concluída', 'th:spam:ok', 2, '✅'), { disabled: true })
      : botao(enviados ? 'Continuar (' + (enviados + 1) + '/' + n + ')' : 'Começar', 'th:spam:go:' + g.k, 1, '▶️')),
  ];
  return { flags: V2, components: [container(feito ? COR.ok : COR.acc, comps)] };
}

// Resposta efêmera da fila. fila = { g, nome, pessoas: [r], pul: [userId], fotos, linhas }.
// idx = pessoa atual (-1 = acabou); pausada = tocou em Parar.
export function cartaoFilaSpam(fila, marcas, idx, pausada) {
  const n = fila.pessoas.length;
  const env = (marcas && marcas[fila.g]) || {};
  const enviados = fila.pessoas.filter((r) => env[String(r.ad[2])]).length;
  const pulados = (fila.pul || []).length;
  const topo = '-# 📨 Fila · ' + limpo(fila.nome);
  if (idx < 0) {
    return { flags: V2, components: [container(COR.ok, [texto(
      topo + '\n## Pronto: ' + enviados + '/' + n + ' enviados\n' +
      (pulados ? pulados + (pulados === 1 ? ' pulado fica' : ' pulados ficam') + ' fora desta rodada.' : 'Ninguém ficou de fora. Quem recebeu não volta para esta fila por 24 h.') +
      '\n' + barra(n, n)
    )])] };
  }
  if (pausada) {
    return { flags: V2, components: [container(COR.gry, [texto(
      topo + '\n## Fila pausada em ' + (idx + 1) + '/' + n + '\nToque em **▶ Continuar** no canal para voltar daqui.'
    )])] };
  }
  const r = fila.pessoas[idx];
  const u = String(r.ad[2]);
  const extra = topo + '\n### ' + limpo(r.ad[3] || u) + ' · ' + (idx + 1) + '/' + n + '\n' +
    barra(enviados + pulados, n) + '  ' + enviados + ' enviados · ' + (n - enviados - pulados) + ' na fila';
  const corpo = cartaoTrade(r, fila.linhas || {}, fila.fotos || {}, extra);
  const cont = corpo.components[0].components;
  // Troca a linha do "Abrir trade" pela linha da fila.
  if (cont.length && cont[cont.length - 1].type === 1) cont.pop();
  cont.push(linhaBotoes(
    botaoLink('Abrir trade', linkTrade(u)),
    botao('Próximo', 'th:spam:prox:' + fila.g + ':' + u, 1, '▶️'),
    botao('Pular', 'th:spam:pular:' + fila.g + ':' + u, 2),
    botao('Parar', 'th:spam:parar:' + fila.g, 2)
  ));
  return corpo;
}

// 📌 painel: skin, value total, nº de itens e as 3 melhores trades.
// melhores = [{ r, link }] (link = mensagem do cartão no canal).
export function cartaoPainel(conta, resumo, avatar, melhores, agora, erro) {
  const rb = conta.roblox;
  const comps = [];
  comps.push(texto('-# ' + limpo(rb.nome) + ' · atualizado ' + quando(agora) + '\n## ' + limpo(rb.nome)));
  if (avatar) comps.push(galeria(avatar));
  if (resumo) {
    comps.push(
      texto(
        'Value total **' + num(resumo.value) + '** · RAP **' + num(resumo.rap) + '**\n' +
          'Itens **' + resumo.itens + '** · Em hold **' + resumo.hold + '**'
      )
    );
  }
  comps.push(separador());
  if (melhores.length) {
    const linhas = melhores.map(({ r, link }, k) => {
      const seta = r.tipo === 'upgrade' ? '⬆️' : '⬇️';
      return (
        '**' + (k + 1) + '. ' + pct(r.pct) + '** · ' + EMO_VEREDITO(r.v.nivel) + r.v.titulo + ' · ' + seta + ' ' + r.tipo + '\n' +
        '-# Recebo: ' + r.rec.map((i) => limpo(i.nome)).join(', ') + ' · Dou: ' + r.dou.map((i) => limpo(i.nome)).join(', ') +
        (link ? ' · [ver cartão](' + link + ')' : '')
      );
    });
    comps.push(texto('**🏆 As 3 melhores trades agora**\n' + linhas.join('\n')));
  } else {
    comps.push(texto('**🏆 Melhores trades**\n-# Nenhuma trade com itens bons agora.'));
  }
  if (erro) comps.push(texto('-# ❗ ' + limpo(erro)));
  comps.push(
    linhaBotoes(
      botao('Atualizar', 'th:atualizar', 1, '🔄'),
      botaoLink('Perfil Roblox', 'https://www.roblox.com/users/' + rb.id + '/profile'),
      botaoLink("Rolimon's", 'https://www.rolimons.com/player/' + rb.id)
    )
  );
  return { flags: V2, components: [container(COR.acc, comps)] };
}

// 🔔 alertas simples (value mudou, hold liberado), com menção para o celular apitar.
export function cartaoAlerta(u, cor, tituloTxt, linhasTxt, foto) {
  const corpo = '<@' + u + '>\n### ' + tituloTxt + '\n' + linhasTxt;
  return {
    flags: V2,
    allowed_mentions: { users: [String(u)] },
    components: [container(cor, [secao(corpo, foto)])],
  };
}
