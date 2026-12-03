// /th help: tutorial para quem não sabe nada de trade, em mensagem só para
// quem pediu (efêmera), com páginas: botões ◀ ▶ e um menu de tópicos.
// Cliques chegam como th:help:<n> (botões) e th:help:menu (menu) e trocam a
// página na mesma mensagem. Base: a skill trade-roblox-limiteds e src/ajuda.js.

import { V2, COR, texto, separador, container, linhaBotoes, botao } from './api.js';
import { REGRAS } from '../regras/trades.js';

const p = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x) + '%';
const [u0, u1, u2, u3] = REGRAS.reguaUp;
const [d0, d1, d2, d3] = REGRAS.reguaDown;

// Páginas curtas: t = título (também no menu), c = texto.
export const PAGINAS = [
  {
    t: 'Comece aqui',
    c:
      'Este tutorial explica trade de Limiteds do zero e como usar o bot.\n' +
      'Use **◀ ▶** para ir página por página ou o **menu** para pular para um tópico.\n\n' +
      'Primeiro, rode **/th setup**: ele cria sua área privada com os canais. Depois é só olhar os canais; o bot atualiza tudo sozinho.',
  },
  {
    t: 'O que é trade de Limiteds',
    c:
      '**Limiteds** são itens do Roblox que pararam de ser vendidos na loja. Agora só dá para conseguir com outros jogadores, por isso têm preço de mercado.\n\n' +
      'Uma **trade** é uma troca: você oferece itens seus, o outro oferece os dele, e os dois aceitam pelo Roblox.\n' +
      'O objetivo é sair com mais valor do que entrou, ou com itens que vendem mais fácil.',
  },
  {
    t: 'Value, RAP e Best',
    c:
      '**RAP**: a média das vendas recentes do item. É automático, mas atrasa e pode ser manipulado.\n' +
      '**Value**: o preço que a comunidade dá ao item (Rolimon\'s). É o que vale numa trade quando existe.\n' +
      '**Best**: o menor preço à venda agora. Best acima do RAP = o RAP deve subir.\n\n' +
      'O bot usa o Value quando o item tem; sem Value, usa o RAP.',
  },
  {
    t: 'Demanda e giro',
    c:
      '**Demanda** (Rolimon\'s): de terrível a incrível. Mostra se as pessoas querem o item.\n' +
      '**Giro**: quantas vendas por dia o item tem. É o que diz se você consegue passar ele adiante.\n\n' +
      '🟢 vende bem para o preço dele\n' +
      '⚪ normal\n' +
      '🔴 parado: difícil de trocar depois\n\n' +
      'Evite **receber** item 🔴. Dar um item 🔴 não tem problema.',
  },
  {
    t: 'Upgrade, downgrade e sidegrade',
    c:
      '**Upgrade**: você dá vários itens e recebe 1 maior. Quem sobe paga um extra (overpay).\n' +
      '**Downgrade**: você dá 1 item e recebe vários menores. Quem desce ganha o extra.\n' +
      '**Sidegrade**: troca parecida, quase 1 por 1, por um item que você prefere.\n\n' +
      '**Overpay (OP)** é esse extra. Itens grandes valem mais porque são mais fáceis de trocar e de guardar.',
  },
  {
    t: 'Quanto pagar ou pedir',
    c:
      'O bot mede a trade em %: (o que você recebe − o que dá) ÷ o que dá.\n\n' +
      '**Upgrade** (você paga):\n' +
      '-# ' + p(u3) + ' ou melhor: vale muito · ' + p(u3) + ' a ' + p(u2) + ': vale a pena · ' + p(u2) + ' a ' + p(u1) + ': justa · ' + p(u1) + ' a ' + p(u0) + ': não vale\n' +
      '**Downgrade** (você ganha):\n' +
      '-# ' + p(d0) + ' a ' + p(d1) + ': não vale · ' + p(d1) + ' a ' + p(d2) + ': justa · ' + p(d2) + ' a ' + p(d3) + ': vale a pena · acima de ' + p(d3) + ': vale muito\n' +
      '**Sidegrade**:\n' +
      '-# até ±' + REGRAS.faixa + '%: justa · ' + p(REGRAS.faixa) + ' a ' + p(REGRAS.forte) + ': vale a pena · ' + p(REGRAS.forte) + ' ou mais: vale muito\n\n' +
      'Item com demanda ruim pede mais desconto. Pagar caro por item parado é o erro mais comum.',
  },
  {
    t: 'Adds',
    c:
      '**Adds** são itens baratos (uns 200 a ' + REGRAS.addMax + ' de value) que entram só para fechar a diferença.\n\n' +
      '• No máximo ' + REGRAS.addsMax + ' adds por trade.\n' +
      '• O item principal é que tem que fazer a trade valer; o add só arredonda.\n' +
      '• Add com giro 🔴 vira peso: você não consegue passar adiante.',
  },
  {
    t: 'Projected e hyped',
    c:
      '**Projected**: item com o RAP inflado de propósito (compras combinadas para subir a média). O RAP mente; confie no Value. O Rolimon\'s marca esses itens.\n\n' +
      '**Hyped**: item que subiu rápido por moda. Pode cair de volta. Receber hyped é arriscado; dar hyped pode ser bom negócio.',
  },
  {
    t: 'Hold',
    c:
      '**Hold** é o tempo em que um item fica travado e não pode ser trocado:\n' +
      '• **2 dias** depois de receber numa trade.\n' +
      '• **7 dias** depois de comprar na loja ou de outro jogador.\n\n' +
      'Item em hold não entra nas sugestões do bot. O canal **hold** mostra quando cada um libera (a data é estimada).',
  },
  {
    t: 'Roblox Plus e limite de itens',
    c:
      'Para trocar, **os dois lados** precisam do **Roblox Plus** (a assinatura que substituiu o Premium para trades) e de **idade verificada**.\n\n' +
      '• No máximo **' + REGRAS.maxItens + ' itens de cada lado**.\n' +
      '• Dá para pôr Robux na trade, mas o Roblox fica com **30%** do que chega.\n' +
      '• Uma oferta expira sozinha em uns 4 dias.',
  },
  {
    t: 'Golpes comuns',
    c:
      '**Site falso**: link de "site de values" ou "verificar inventário" que pede login. Ele rouba sua conta. Só faça login em **roblox.com**.\n' +
      '**Middleman falso**: perfil com nome quase igual ao de alguém conhecido e "provas" falsas. Trade boa não precisa de intermediário.\n' +
      '**"Vai você primeiro"**: trade em duas partes, fora da janela de trade. Você manda e o outro some.\n' +
      '**Links em DM**: não clique.\n\n' +
      'O Roblox **não devolve** itens perdidos fora da janela oficial de trade.',
  },
  {
    t: 'Como mandar a trade',
    c:
      '1. Ache uma trade boa num canal do bot.\n' +
      '2. Toque em **Abrir trade**: abre a janela de trade com o dono do anúncio no Roblox.\n' +
      '3. Ponha os itens do **Dou** do seu lado e os do **Recebo** do lado dele, iguais ao cartão.\n' +
      '4. Confira de novo e mande.\n\n' +
      'Muita gente recusa ou ignora. É normal: mande para vários anúncios. O anúncio pode já ter sido fechado; os mais novos têm mais chance.',
  },
  {
    t: 'Os canais (1 de 2)',
    c:
      '**📌 painel**: sua conta, value total e as 3 melhores trades. 🔄 atualiza na hora.\n' +
      '**🔥 agora**: as melhores para fazer já, upgrade e downgrade juntos (anúncios de até 30 min).\n' +
      '**⬆️ upgrade** / **⬇️ downgrade**: as 5 melhores trades que o bot achou nos anúncios, uma por cartão (o topo conta todas).\n' +
      '**📨 spam-trade**: quando 2 ou mais pessoas oferecem o mesmo item, vira uma fila. Toque em ▶, abra a trade, mande no Roblox e volte em **Próximo**.\n' +
      '**🔔 alertas**: trades fortes, value que mudou e hold liberado. Te marca para o celular apitar.\n\n' +
      '-# No cartão: Recebo em cima, Dou embaixo, o % e o veredito no fim. ↑ no Dou = o item deve valorizar; ↓ no Recebo = o value pode cair.',
  },
  {
    t: 'Os canais (2 de 2)',
    c:
      '**🎒 inventário**: seus Limiteds e o giro de cada um.\n' +
      '**⏳ hold**: itens travados e quando liberam.\n' +
      '**🎯 alvos**: itens que você quer receber (até 10). Trades com eles vão para o topo.\n' +
      '**📒 diário**: trades que você fechou e o lucro de hoje.\n' +
      '**📈 mercado**: o que subiu e o que caiu.\n' +
      '**⚖️ avaliar**: botão para dar o veredito de uma trade que te ofereceram.\n\n' +
      '-# Esses canais se atualizam um por vez, então podem levar até 1 hora.',
  },
  {
    t: 'Como usar o /th avaliar',
    c:
      'Recebeu uma oferta e quer saber se vale? Use:\n' +
      '**/th avaliar** dou: `seus itens` recebo: `itens dele`\n\n' +
      '• Separe os itens por vírgula. Pode usar nome, sigla (ex.: GCH) ou id.\n' +
      '• Repetido: `2x Nome`.\n' +
      '• Até ' + REGRAS.maxItens + ' itens por lado.\n\n' +
      'A resposta mostra o mesmo cartão dos canais, com o % e o veredito. Só você vê. O botão do canal **⚖️ avaliar** faz o mesmo com um formulário.',
  },
];

// Corpo da página n. Na primeira resposta vai com EFEMERA; ao trocar de página
// (type 7) vai só o V2, porque a edição não pode mudar a flag de efêmera.
export function paginaAjuda(n, flagsExtra) {
  const k = Math.max(0, Math.min(PAGINAS.length - 1, Number(n) || 0));
  const pg = PAGINAS[k];
  return {
    flags: V2 | (flagsExtra || 0),
    components: [
      container(COR.acc, [
        texto('-# Tutorial do Trade Helper · página ' + (k + 1) + ' de ' + PAGINAS.length + '\n## ' + pg.t),
        texto(pg.c),
        separador(),
        linhaBotoes(
          Object.assign(botao('Anterior', 'th:help:' + (k - 1), 2, '◀️'), { disabled: k === 0 }),
          Object.assign(botao('Próxima', 'th:help:' + (k + 1), 1, '▶️'), { disabled: k === PAGINAS.length - 1 })
        ),
        {
          type: 1,
          components: [{
            type: 3, custom_id: 'th:help:menu', placeholder: 'Ir para um tópico…',
            options: PAGINAS.map((x, j) => ({ label: (j + 1) + '. ' + x.t, value: String(j), default: j === k })),
          }],
        },
      ]),
    ],
  };
}

// custom_id → número da página (ou null se não for do help).
export function paginaDoClique(custom_id, values) {
  if (custom_id === 'th:help:menu') return Number((values || [])[0]) || 0;
  const m = /^th:help:(-?\d+)$/.exec(String(custom_id || ''));
  return m ? Number(m[1]) : null;
}
