// Painel: bloco do Perfil (inventario) e linha do titulo. Parte de html.js (v8.3.6).
const a = require('analise');
const ajuda = require('ajuda');
const cartao = require('cartao');
const { esc, periodoReal, alertasPorUaid, linhaItem, dadosDoMenu, varTotal, quando } = require('html-item');

// Bloco do Inventário de uma conta (faixa de totais, busca, chips e lista).
// v8.14.0: só a sua conta (a conta 2 saiu).
// r = { itens, totais, riscos, comparacoes: { dia }, miniaturas, linhas, avisos, agora }.
// v6.11: linhas = { assetId: cartao.linha } (vendas/dia e Best guardados).
function inventario(r, cfg) {
  const t = r.totais;
  // v5.1: o Inventário compara sempre com 24h atrás (sem seletor de período).
  const d = r.comparacoes.dia;
  const per = periodoReal(d.base, r.agora);
  // DD-2: o canto mostra a hora DOS DADOS (api.carregarTudo: origem.dadosEm), não a
  // hora em que a tela abriu. Cache antigo com mais de 30 min: vermelho-suave com "!".
  const og = (r.diag && r.diag.origem) || {};
  const horaEm = og.dadosEm > 0 ? og.dadosEm : r.agora;
  const velho = !!og.dadosVelhos;
  const hora = quando(horaEm, r.agora);
  const horaTxt = velho ? '! ' + hora : hora;
  const horaRot = velho ? 'Dados antigos, de ' + hora + ' (não consegui atualizar)' : 'Dados de ' + hora;
  const horaEstilo = velho ? ' style="color:var(--neg);opacity:.85"' : '';

  // Avisos gerais (cache, fonte que não respondeu...): "!" discreto na faixa; o toque mostra o texto.
  const temAvisos = r.avisos.length > 0;
  const avisos = r.avisos.map((x) => '<p>' + esc(x) + '</p>').join('');
  const emHold = r.itens.filter((i) => i.hold).length;

  const alertas = alertasPorUaid(r.riscos, per);
  const lns = r.linhas || {};
  const disp = r.disparos && r.disparos.por ? r.disparos : { n: 0, por: {} };
  const G = cartao.parametrosGiro(cfg);
  // Cartões direto na grade de 3 colunas (CSS); a página só muda a ordem deles.
  const linhas = r.itens
    .map((i) => linhaItem(i, r.miniaturas[String(i.assetId)], alertas[i.uaid], lns[String(i.assetId)] || null, G, disp.por[String(i.assetId)] || ''))
    .join('');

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
  const holdTxt = emHold ? '<span class="pf-hold">' + cartao.ic('cadeado', 'hold', 16) + emHold + ' em hold</span>' : '';
  // v8.30 (protótipo MP "Mosaico"): o topo é um mosaico de blocos. Em cima, hora, nome
  // e ↻; embaixo, a skin (mesmo tamanho: coluna de 150px, altura toda) à esquerda e,
  // à direita, o bloco grande do RAP e, embaixo dele, Value e "N itens / em hold".
  // 17/12 (pedido do dono): o bloco do Value aparece sempre, com o mesmo total do
  // Resumo (totais.value: value dos itens com value + RAP dos sem value).
  // A letra do RAP acompanha o tamanho do número; com Value a partir de "123.456"
  // o topo vira 3 faixas (pf-gd), porque Value e "N itens" não cabem lado a lado.
  const rapTxt = a.fmtNum(t.rap);
  const valTxt = a.fmtNum(t.value);
  const tamRap = rapTxt.length > 9 ? ' r4' : rapTxt.length > 7 ? ' r3' : rapTxt.length > 6 ? ' r2' : '';
  const gd = valTxt.length > 6 ? ' pf-gd' : '';
  // Com 0 ou 1 item não há o que ordenar.
  const temOrdem = r.itens.length > 1;
  const html = `<div class="faixa pf">
  <div class="pf-linha pf-topo"><span class="pf-hora${velho ? ' pf-velho' : ''}"${horaEstilo} aria-label="${esc(horaRot)}">${esc(horaTxt)}</span><span class="pf-nome">${esc(nome)}</span><button type="button" class="mais pf-atualizar" aria-label="Atualizar o perfil">↻</button></div>
  <div class="pf-corpo${gd}">
  <div class="pf-palco">${skin}</div>
  <div class="pf-num pf-brap"><span class="f-rot">RAP</span><span class="f-num pf-rap${tamRap}">${rapTxt}</span>${varTotal(d.var && d.var.rap, per)}</div>
  <div class="pf-num pf-bval"><span class="f-rot">Value</span><span class="f-num pf-val">${valTxt}</span></div>
  <div class="pf-pe"><span class="f-rot">${t.qtd + (t.qtd === 1 ? ' item' : ' itens')}</span>${holdTxt}</div>
  </div>
</div>

<div class="inv-barra${temOrdem || temAvisos ? '' : ' oculto'}">
  <div class="inv-ord${temOrdem ? '' : ' oculto'}" role="group" aria-label="Ordem dos itens">
    <button type="button" class="chip inv-o on" data-campo="rap" aria-pressed="true">Por RAP<span class="o-seta">↓</span></button>
    <button type="button" class="chip inv-o" data-campo="value" aria-pressed="false">Por value<span class="o-seta"></span></button>
  </div>
  ${temAvisos ? '<button type="button" class="f-alerta" aria-expanded="false">' + cartao.ic('info', 'cin', 20) + (r.avisos.length === 1 ? '1 aviso' : r.avisos.length + ' avisos') + '</button>' : ''}
</div>
${temAvisos ? '<div class="inv-avisos f-aviso oculto">' + avisos + '</div>' : ''}

<div class="inv-lista${r.itens.length ? '' : ' oculto'}" data-campo="rap" data-dir="desc">${linhas}</div>
${r.itens.length ? '' : '<p class="vazio">Nenhum Limited nesta conta. Toque em ↻ para buscar de novo.</p>'}
${ajuda.link('aj-sinais', 'O que significam as cores e os sinais?')}`;
  return { html, menu: dadosDoMenu(alertas, d), titulo: per ? per.longo : 'Mudanças' };
}

module.exports = { inventario };
