// Painel: bloco do Perfil (inventario) e linha do titulo. Parte de html.js (v8.3.6).
const a = require('analise');
const ajuda = require('ajuda');
const cartao = require('cartao');
const { esc, periodoReal, alertasPorUaid, linhaItem, dadosDoMenu, varTotal } = require('html-item');

// Bloco do Inventário de uma conta (faixa de totais, busca, chips e lista).
// v5.2: o mesmo bloco serve para a conta 2, montado no Scriptable e enviado
// pela ponte. Sem ids: o script da página liga cada bloco pelas classes.
// r = { itens, totais, riscos, comparacoes: { dia }, miniaturas, linhas, avisos, agora }.
// v6.11: linhas = { assetId: cartao.linha } (vendas/dia e Best guardados).
function inventario(r, cfg) {
  const t = r.totais;
  // v5.1: o Inventário compara sempre com 24h atrás (sem seletor de período).
  const d = r.comparacoes.dia;
  const per = periodoReal(d.base, r.agora);

  // Avisos gerais (cache, fonte que não respondeu...): "!" discreto na faixa; o toque mostra o texto.
  const temAvisos = r.avisos.length > 0;
  const avisos = r.avisos.map((x) => '<p>' + esc(x) + '</p>').join('');
  const emHold = r.itens.filter((i) => i.hold).length;

  const alertas = alertasPorUaid(r.riscos, per);
  const lns = r.linhas || {};
  const disp = r.disparos && r.disparos.por ? r.disparos : { n: 0, por: {} };
  const G = cartao.parametrosGiro(cfg);
  const linhas = r.itens
    .map((i) => linhaItem(i, r.miniaturas[String(i.assetId)], alertas[i.uaid], lns[String(i.assetId)] || null, G, disp.por[String(i.assetId)] || ''))
    .join('');
  // v8.7.0: itens seus que dispararam nas últimas 24 h (disparos.js): faixa verde no topo.
  const nDisp = disp.n;
  const faixaDisp = nDisp
    ? '<div class="inv-sobe">▲ ' + nDisp + (nDisp === 1 ? ' item subiu' : ' itens subiram') + ' em 24 h</div>'
    : '';

  // v7.5 (Perfil, protótipo A1): a skin à esquerda; à direita (v8.10.3: nome,
  // "⇄ Trocar" e ↻ subiram para uma linha só, em cima), RAP (grande, v7.5.1, com a variação
  // em 24h), Value (menor; v7.5.2: sem a variação) e
  // "N itens · N em hold". É uma .faixa, para cada tema pintar como pinta o herói.
  // Embaixo, o botão "Ordem" e o "!" dos avisos gerais.
  const u = r.usuario || {};
  const nome = u.nome || '';
  const skin = r.avatar
    ? '<img class="pf-skin" src="' + esc(r.avatar) + '" alt="">'
    : '<span class="pf-sem">' + esc(String(nome || '?').charAt(0).toUpperCase()) + '</span>';
  const holdTxt = emHold ? ' · <span class="pf-hold">' + emHold + ' em hold</span>' : '';
  // v8.10.3 (protótipo H1): topo mais baixo. Nome, "⇄ Trocar" e ↻ numa linha só,
  // em cima; embaixo, a skin (ocupa a altura toda, sem vazio em cima) e os números.
  const html = `${faixaDisp}<div class="faixa pf">
  <div class="pf-linha pf-topo"><span class="pf-nome">${esc(nome)}</span><button type="button" class="chip-conta pf-trocar${r.conta2 ? '' : ' oculto'}" aria-label="Trocar conta"><span class="av">⇄</span>Trocar</button><button type="button" class="mais pf-atualizar" aria-label="Atualizar o perfil">↻</button></div>
  <div class="pf-corpo">
  <div class="pf-palco">${skin}</div>
  <div class="pf-info">
    <div class="pf-num"><span class="f-rot">RAP</span><span class="f-num pf-rap"><span class="pf-mk">${a.fmtNum(t.rap)}</span></span>${varTotal(d.var && d.var.rap, per)}</div>
    ${t.comValue ? '<div class="pf-num"><span class="f-rot">Value</span><span class="f-num pf-val">' + a.fmtNum(t.valueReal) + '</span></div>' : ''}
    <div class="pf-pe">${t.qtd + (t.qtd === 1 ? ' item' : ' itens')}${holdTxt}</div>
  </div>
  </div>
</div>

<div class="inv-barra">
  <div class="inv-ord" role="group" aria-label="Ordem dos itens">
    <button type="button" class="chip inv-o on" data-campo="rap" aria-pressed="true">Por RAP<span class="o-seta">↓</span></button>
    <button type="button" class="chip inv-o" data-campo="value" aria-pressed="false">Por value<span class="o-seta"></span></button>
  </div>
  ${temAvisos ? '<button type="button" class="f-alerta" aria-expanded="false">' + cartao.ic('info', 'cin', 16) + (r.avisos.length === 1 ? '1 aviso' : r.avisos.length + ' avisos') + '</button>' : ''}
</div>
${temAvisos ? '<div class="inv-avisos f-aviso oculto">' + avisos + '</div>' : ''}

<div class="inv-lista${r.itens.length ? '' : ' oculto'}" data-campo="rap" data-dir="desc">${linhas}</div>
${r.itens.length ? '' : '<p class="vazio">Nenhum item.</p>'}
${ajuda.link('aj-sinais', 'O que significam as cores e os sinais?')}`;
  return { html, menu: dadosDoMenu(alertas, d), titulo: per ? per.longo : 'Mudanças' };
}

// Linha embaixo do título. v5.2.1: com conta 2, um chip pequeno com a conta
// ATUAL e ⇄ (um toque troca) + a hora; sem conta 2, só "Atualizado HH:MM".
// A conta 2 é adicionada pelo menu ⋯.
// v7.0: fica à direita do título, em coluna (chip da conta em cima, hora embaixo).
function linhaMeta(principal, c2, hora) {
  const ini = esc(String(principal || '?').charAt(0).toUpperCase());
  return (
    '<p class="meta">' +
    '<button type="button" class="chip-conta' + (c2 ? '' : ' oculto') + '" id="conta-chip" aria-label="Trocar de conta">' +
    '<span class="av" id="chip-ini">' + ini + '</span><span class="n" id="chip-nome">' + esc(principal) + '</span><span class="tr">⇄</span></button>' +
    '<span class="sub" id="meta-hora" data-hora="' + esc(hora) + '">Atualizado ' + esc(hora) + '</span></p>'
  );
}

module.exports = { inventario, linhaMeta };
