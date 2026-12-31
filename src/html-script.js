// Painel: script principal da pagina (abas, linhas dos itens, Ajustes, Diagnostico). Parte de html.js (v8.3.6).
// ATENCAO: a ordem das definicoes dentro do script importa; so mova o bloco inteiro.
const avaliador = require('avaliador');
const cartao = require('cartao');

function scriptPrincipal(r, cfg) {
  return `<script>
// v8.13.0 (GL-1): o ícone do Robux, um só para todas as telas (no lugar de "R$").
window.TH_RBX = ${avaliador.serializar(cartao.RBX)};
(function(){
  var PONTE = ${avaliador.serializar(avaliador.PONTE)};
  function $(id){ return document.getElementById(id); }

  var abaAtual = 'inicio';

  // v9: seções da página. No menu, "Trades" vale para avaliar e plano (Ideias), e abre a
  // última das duas. Os ids inv, avaliar, anuncios e plano são os de sempre: as
  // notificações usam esses nomes.
  var TITULOS = { inicio: 'Início', inv: 'Itens', avaliar: 'Trades', plano: 'Trades', anuncios: 'Anúncios', ajustes: 'Ajustes' };
  var ultimaTrades = 'avaliar';
  function noMenu(x){ return x === 'avaliar' || x === 'plano' ? 'trades' : x; }
  function aba(x){
    if (x === 'trades') x = ultimaTrades;
    if (!TITULOS[x]) x = 'inicio';
    if (noMenu(x) === 'trades') ultimaTrades = x;
    abaAtual = x;
    $('tit').textContent = TITULOS[x];
    for (var nome in TITULOS) {
      var el = $('aba-' + nome);
      if (el) el.classList.toggle('oculto', nome !== x);
    }
    // v7.0: a página sabe a aba atual (o Avaliar prende a barra do veredito embaixo).
    document.body.setAttribute('data-aba', x);
    marcarMenu();
    if (x === 'inv' && window.thAbrirItens) window.thAbrirItens();
    // Dados novos já baixados e ainda não vistos: o botão volta (pgDadosNovos, painel.js).
    if (x === 'inv' && window.thNovos) window.thNovos();
    // A aba Anúncios só busca os anúncios quando é aberta.
    if (x === 'anuncios' && window.thAbrirAnuncios) window.thAbrirAnuncios();
    if (x === 'plano' && window.thAbrirPlano) window.thAbrirPlano();
    // v6.12: o Avaliar pede as vendas/dia dos itens da proposta quando é aberto.
    if (x === 'avaliar' && window.thAbrirAvaliar) { try { window.thAbrirAvaliar(); } catch (e) {} }
  }
  // Acende a aba no menu e nas abas de dentro (.linha[data-sub], só as da aba atual).
  function marcarMenu(){
    var m = noMenu(abaAtual);
    var ls = document.querySelectorAll('.linha[data-sub]');
    for (var k = 0; k < ls.length; k++) ls[k].classList.toggle('oculto', ls[k].getAttribute('data-sub') !== m);
    var bs = document.querySelectorAll('button[data-aba]');
    for (k = 0; k < bs.length; k++) {
      var b = bs[k].getAttribute('data-aba');
      var ativa = b === m || b === abaAtual;
      bs[k].classList.toggle('on', ativa);
      if (ativa) bs[k].setAttribute('aria-current', 'page'); else bs[k].removeAttribute('aria-current');
    }
  }
  // Trocar de aba começa do topo. As outras telas usam window.thAba('avaliar').
  window.thAba = function(x){ aba(x); window.scrollTo(0, 0); };
  var botoesAba = document.querySelectorAll('button[data-aba]');
  for (var k = 0; k < botoesAba.length; k++) {
    botoesAba[k].addEventListener('click', function(){ window.thAba(this.getAttribute('data-aba')); });
  }
  // v9: abre sempre no Início; só o toque na notificação e a troca de dados pedem outra aba.
  aba(${avaliador.serializar(r.abaInicial || null)});

  // Manda um pedido ao Scriptable (o endereço é barrado lá, a página não sai do lugar).
  function pedir(caminho){
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + caminho + '?t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }

  // ---------- v6.11: vendas/dia e Best Price dos itens ----------
  // Pede a fila ao Scriptable uns segundos depois de a tela abrir. Cada item atualizado
  // volta por receberLinhas e vai para o Avaliar e para os Anúncios (que avisam os Itens).
  window.receberLinhas = function(mapa, diag){
    var dl = $('diag-linhas');
    if (dl && diag) dl.textContent = diag;
    if (window.thAoReceberLinhas) { try { window.thAoReceberLinhas(mapa || {}); } catch (e) {} }
    if (window.thAoReceberLinhasAn) { try { window.thAoReceberLinhasAn(mapa || {}); } catch (e) {} }
  };
  setTimeout(function(){ pedir('linhas'); }, ${Number(cfg.CARTAO_LINHA_ESPERA_MS) || 2500});

  // ---------- Atualização por trás (painel.js, atualizarPorTras) ----------
  // Voltou para o app: o Scriptable busca os itens de novo, se já faz uns minutos. Com a
  // tela no topo e nada aberto, ela troca sozinha; em uso, sai o botão "Dados novos".
  document.addEventListener('visibilitychange', function(){
    if (document.hidden) return;
    var parada = !window.scrollY && !document.querySelector('.folha:not(.oculto),.folha-busca:not(.oculto),.ti:not(.oculto),.aj-tela:not(.oculto)');
    if (parada && (!window.thItens || window.thItens.parada())) window.__thToque = 0;
    pedir('voltou');
  });
  // v8.29: um aviso só, flutuando embaixo (não empurra a tela nem se repete).
  var avisoRecargaT = null;
  function avisoRecarga(txt){
    var t = $('pf-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'pf-toast';
      t.className = 'an-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = txt;
    t.classList.add('on');
    clearTimeout(avisoRecargaT);
    avisoRecargaT = setTimeout(function(){ t.classList.remove('on'); }, 3500);
  }
  window.receberRecarga = function(res){
    var m = res && res.erro ? String(res.erro) : '';
    if (/Já está/.test(m)) avisoRecarga('Já está atualizando…');
    else if (/pausa até/.test(m)) avisoRecarga(m.slice(0, 48));
    else avisoRecarga('Não deu para atualizar agora');
  };

  // ---------- Diário, Ajuda e Diagnóstico ----------
  function fecharDiag(){
    $('d-fundo').classList.add('oculto');
    $('d-folha').classList.add('oculto');
  }
  $('m-diag').addEventListener('click', function(){
    $('d-fundo').classList.remove('oculto');
    $('d-folha').classList.remove('oculto');
  });
  // v7.9.8: teste do hold (descobrir há quanto tempo o item está na conta).
  window.receberHoldTeste = function(txt){
    var el = $('diag-hold');
    if (el) el.textContent = String(txt || '');
  };
  // v7.9.10: "Copiar diagnóstico". O Scriptable lê o texto daqui (evaluateJavaScript,
  // sem limite de URL) e copia com Pasteboard.copy; depois chama receberCopiado.
  window.thTextoDiag = function(){
    var partes = [];
    var tit = document.querySelector('#d-folha > p');
    if (tit) partes.push(tit.textContent);
    var ps = document.querySelectorAll('#d-folha .dg-in > p');
    for (var i = 0; i < ps.length; i++) if (ps[i].textContent) partes.push(ps[i].textContent);
    var ta = document.querySelector('#d-folha .dg-in textarea');
    if (ta && ta.value) partes.push(ta.value);
    return partes.join('\\n\\n');
  };
  var copiarTimer = null;
  window.receberCopiado = function(ok){
    var b = $('diag-copiar');
    if (!b) return;
    b.textContent = ok ? 'Copiado ✓' : 'Não consegui copiar';
    clearTimeout(copiarTimer);
    copiarTimer = setTimeout(function(){ b.textContent = 'Copiar diagnóstico'; }, 2000);
  };
  $('diag-copiar').addEventListener('click', function(){
    try {
      pedir('copiardiag');
    } catch (e) {
      window.receberCopiado(false);
    }
  });
  $('diag-hold-btn').addEventListener('click', function(){
    var el = $('diag-hold');
    if (el) el.textContent = 'Teste de hold: rodando… (pode levar até 1 minuto)';
    try {
      pedir('holdteste');
    } catch (e) {
      if (el) el.textContent = 'Teste de hold: não consegui pedir ao Scriptable (' + e + ')';
    }
  });
  $('d-fundo').addEventListener('click', fecharDiag);
  $('d-fechar').addEventListener('click', fecharDiag);
  if ($('m-diario')) $('m-diario').addEventListener('click', function(){
    if (window.thAbrirDiario) window.thAbrirDiario();
    else $('m-diag').click(); // o Diário não montou: o motivo está no Diagnóstico
  });
  $('m-ajuda').addEventListener('click', function(){
    if (window.thAbrirAjuda) window.thAbrirAjuda();
  });

})();
</script>`;
}

module.exports = { scriptPrincipal };
