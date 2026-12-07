// Tela de Ajuda (v5.4): guia para quem é novo em trade.
// Abre por cima do painel pelo Mais > Ajuda (v7.0; antes, menu ⋯) e pelos links "Ver na Ajuda" das
// abas (qualquer elemento com data-ajuda="<tópico>" abre direto no tópico).
// Os exemplos usam os componentes do próprio painel (linha de item, veredito,
// cartão de anúncio) e seguem o tema escolhido. Os números dos exemplos são
// fixos e inventados; os vereditos deles são calculados com as réguas do config.js.
// As miniaturas reais vêm pela ponte de miniaturas do avaliador (quando existe);
// sem ela, ficam as iniciais do item.
const temas = require('temas');
const { esc } = require('ajuda-base');
const { sinais, telas } = require('ajuda-telas');
const { capitulo1, capitulo2, capitulo3 } = require('ajuda-cap1');
const { capitulo4, capitulo5, glossario, perguntas } = require('ajuda-cap2');
const { css } = require('ajuda-css');
const { script } = require('ajuda-script');

// A tela inteira (fica escondida até abrir).
// v7.9: icBarra = os desenhos da barra de baixo (html.js), para os títulos das telas.
function secao(cfg, icBarra) {
  const ind = [
    // v7.9: a legenda visual vem primeiro (é a consulta mais rápida).
    ['aj-sinais', '•', 'Cores e sinais', 'O que cada cor e cada sinal quer dizer'],
    ['aj-telas', '•', 'As telas num olhar', 'Cada tela com as partes numeradas'],
    ['aj-cap1', '1', 'O básico', 'Limited, value, RAP e Robux'],
    ['aj-cap2', '2', 'Upgrade, downgrade e quanto pagar a mais', 'A escadinha e o veredito'],
    ['aj-cap3', '3', 'Demanda e armadilhas', 'O que conferir antes de aceitar'],
    ['aj-cap4', '4', 'Como usar o app', 'Abas, filtros, diário, conta 2, temas e widget'],
    ['aj-cap5', '5', 'Segurança: golpes comuns', 'Como não cair em golpe'],
    ['aj-glossario', 'A–Z', 'Glossário e gírias', 'Termos, gírias e siglas dos traders'],
    ['aj-faq', '?', 'Perguntas rápidas', 'Toque para abrir a resposta'],
  ];
  return `<div id="aj-tela" class="aj-tela oculto" role="dialog" aria-modal="true" aria-label="Ajuda">
${temas.ceu()}
<div class="aj-barra"><h1>Ajuda</h1></div>
<div class="aj-corpo">
  <p class="aj-lead" id="aj-indice">Um guia para quem nunca fez trade. Leia na ordem da primeira vez; depois use as perguntas rápidas no fim.</p>
  <div class="aj-aviso"><b>Importante:</b> os números deste guia são regras práticas da comunidade, não regras oficiais do Roblox. O app dá uma segunda opinião; ele não garante lucro e a decisão é sempre sua. Os valores dos exemplos são inventados.</div>
  <div class="aj-ind">${ind.map((x) =>
    '<button type="button" data-ajuda="' + x[0] + '"><span class="aj-n' + (x[1].length > 1 ? ' x' : '') + '">' + x[1] + '</span>' +
    '<span class="aj-t"><b>' + esc(x[2]) + '</b><small>' + esc(x[3]) + '</small></span><span class="aj-c">›</span></button>').join('')}</div>
  ${sinais(cfg)}
  ${telas(cfg, icBarra)}
  ${capitulo1(cfg)}
  ${capitulo2(cfg)}
  ${capitulo3(cfg)}
  ${capitulo4(cfg)}
  ${capitulo5()}
  ${glossario()}
  ${perguntas(cfg)}
</div>
<div class="ti-pe"><button type="button" class="ti-voltar" id="aj-fechar">‹ Voltar</button></div>
</div>`;
}

// Link discreto "Ver na Ajuda" para colocar nas abas.
function link(topico, texto) {
  return '<button type="button" class="ver-ajuda" data-ajuda="' + topico + '">' + esc(texto) + ' <b>Ver na Ajuda</b></button>';
}

module.exports = { secao, css, script, link };
