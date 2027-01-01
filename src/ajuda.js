// Aba Ajustes (v9, desenho guia-trade/prototipos/app-completo.html: ajustes, jConta e jAjuda):
// a conta, os Robux para trade, os avisos no iPhone e a Ajuda em 3 partes. As janelas usam
// window.thJan (avaliador.js); o campo de Robux é cuidado pelo spam.js.
const avaliador = require('avaliador');
const { esc } = require('html-item');

const AVISOS = [['over', 'Overpay por item meu'], ['mudou', 'Item meu mudou']];

function ic(nome) {
  return '<svg class="an-i" aria-hidden="true"><use href="#an-i-' + nome + '"/></svg>';
}

function secao(r) {
  const nome = r.usuario && r.usuario.nome;
  const av = r.ligados || {};
  return '<div id="aba-ajustes" class="aba oculto">' +
    '<div class="li"><span class="foto">' + (r.avatar ? '<img class="aj-cara" src="' + esc(r.avatar) + '" alt="">' : ic('face')) + '</span><span class="q"><b>' + esc(nome || 'Nenhuma conta') + '</b><small>Conta do Roblox</small></span>' +
    '<button type="button" class="btn" id="aj-conta">' + (nome ? 'Trocar' : 'Escolher') + '</button></div>' +
    '<h2 class="sec-t">Robux para trade</h2><label class="num">' + ic('x') + '<input id="rb-in" inputmode="numeric" placeholder="Quantos Robux você tem" aria-label="Quantos Robux você tem" autocomplete="off"></label>' +
    '<h2 class="sec-t">Avisos no iPhone</h2><div class="aj-l">' + AVISOS.map((a) => {
      const on = av[a[0]] !== false;
      return '<div class="li so"><span class="q"><b>' + a[1] + '</b></span><button type="button" class="aj-k" data-avisa="' + a[0] + '" aria-label="' + a[1] + '" aria-pressed="' + on + '">' + (on ? 'Ligado' : 'Desligado') + '</button></div>';
    }).join('') + '</div>' +
    '<h2 class="sec-t">Onde postar anúncios</h2><div class="aj-l" id="aj-sites"></div>' + // ajuda-telas.js
    '<h2 class="sec-t">Ajuda</h2><button type="button" class="li" id="aj-ajuda"><span class="foto">' + ic('livro') + '</span><span class="q"><b>O que cada coisa quer dizer</b></span></button></div>';
}

function css() {
  return `
/* ===== Ajustes e Ajuda ===== */
#aba-ajustes{display:block}
.li.so{padding-left:14px}
.li .btn{flex:none;padding:0 14px}
.aj-l{display:grid;gap:8px}
.aj-cara{width:46px;height:46px;border-radius:50%;object-fit:cover}
.li>.foto:has(>.aj-cara){border-radius:50%;overflow:hidden}
.aj-k{flex:none;height:46px;padding:0 15px;border:0;border-radius:23px;background:none;box-shadow:inset 0 0 0 1.5px var(--fio);color:#b9bec6;font-size:16px;font-weight:700;white-space:nowrap}
.aj-k[aria-pressed=true]{background:var(--fundo-roxo);box-shadow:inset 0 0 0 1.5px var(--roxo);color:#fff}
.aj-nota{display:block;margin:8px 0 0 14px;color:var(--sub)}
#aj-lista{min-height:246px;margin-top:12px;align-content:start}
#aj-lista .foto{position:relative;border-radius:12px;overflow:visible}
#aj-lista .foto>.an-i{width:17px;height:17px}
#aj-lista .foto .thumb{width:38px;height:38px;border-radius:0;background:none;object-fit:contain}
#aj-lista .an-cai{position:absolute;top:-5px;right:-5px}
#aj-lista .an-cai .an-i{width:13px;height:13px}
#aba-ajustes #aj-ajuda .foto{border-radius:12px;overflow:visible}
#aba-ajustes #aj-ajuda .foto>.an-i{width:24px;height:24px}
#jan .li{border-color:#4b515b;border-top-color:#666d78;background:linear-gradient(#363b43,#2d3138)}
`;
}

// Roda na página. nome = a conta de agora ('' = nenhuma).
function paginaAjustes(A, PONTE, nome) {
  var J = window.thJan;
  var ic = A.ic;
  function $(id) { return document.getElementById(id); }
  function pedir(caminho) {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + caminho + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }

  // ---------- Conta ----------
  // O painel busca a conta e troca a tela inteira; só volta aqui se não der certo.
  window.thTrocarConta = function (n) {
    window.thMsg('Buscando a conta…');
    pedir('conta?n=' + encodeURIComponent(n));
  };
  window.receberConta = function (r) {
    if (r && r.igual) window.thMsg.some();
    else window.thMsg(r && r.semNome ? 'Não achei esse nome no Roblox' : 'Não deu para trocar agora', null, true);
  };
  window.thConta = function () {
    var v = nome;
    J.abrir({
      html: function () {
        return J.topo('Conta do Roblox') + '<label class="num">' + ic('lupa') + '<input id="aj-nome" placeholder="Seu nome no Roblox" aria-label="Seu nome no Roblox" value="' + A.esc(v) + '" maxlength="20" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>' +
          '<small class="aj-nota">Só o nome, sem senha</small><div class="an-fim um"><button type="button" class="btn" id="aj-guarda"' + (v ? '' : ' disabled') + '>Guardar</button></div>';
      },
      digitar: function (el) {
        v = el.value.trim();
        $('aj-guarda').disabled = !v;
      },
      tocar: function () {
        J.fechar();
        if (v.toLowerCase() !== nome.toLowerCase()) window.thTrocarConta(v);
      },
    });
  };
  $('aj-conta').addEventListener('click', window.thConta);

  // ---------- Avisos no iPhone ----------
  $('aba-ajustes').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-avisa]');
    if (!b) return;
    var on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on);
    b.textContent = on ? 'Ligado' : 'Desligado';
    A.anima(b, [{ transform: 'scale(.88)' }, { transform: 'none' }]);
    pedir('avisos?q=' + b.getAttribute('data-avisa') + '&v=' + (on ? 1 : 0));
  });

  // ---------- Ajuda ----------
  var PARTES = ['Números', 'Trades', 'Sinais'];
  var LINHAS = [
    [['x', 'Value', 'Quanto a comunidade diz que o item vale.'], ['x', 'RAP', 'Média das vendas recentes no Roblox.'], ['x', 'Last', 'Preço da última venda.']],
    [['raio', 'Upgrade', 'Você dá vários e recebe 1 maior. Pagar um pouco a mais é normal.'], ['setas', 'Downgrade', 'Você dá 1 maior e recebe vários. Aqui você tem que ganhar.'], ['alvo', 'Match', 'A pessoa quer exatamente um item seu.']],
    [['cai', 'Seta vermelha', 'O value pode cair: está bem acima do RAP e da última venda.'], ['erro', 'Exclamação', 'RAP inflado. Não confie nele.'], ['relogio', 'Relógio', 'Item em hold, ainda não dá para trocar.']],
  ];
  // Nos sinais, a foto é de um item dele (de preferência um que está assim agora).
  function exemplo(sinal, k) {
    var l = A.carteira();
    var com = l.filter(function (i) { return sinal === 'cai' ? A.podeCair(i) : sinal === 'erro' ? i.projected : i.hold; })[0] || l[k % (l.length || 1)];
    return com ? com.id : '';
  }
  function ajuda() {
    var parte = 0;
    J.abrir({
      html: function () {
        return J.topo('Ajuda') + '<div class="seg">' + PARTES.map(function (n, k) { return '<button type="button" data-parte="' + k + '" aria-pressed="' + (k === parte) + '">' + n + '</button>'; }).join('') + '</div>' +
          '<div class="aj-l" id="aj-lista">' + LINHAS[parte].map(function (x, k) {
            var id = parte === 2 ? exemplo(x[0], k) : '';
            if (id) A.pedirMiniaturas([id]);
            return '<div class="li"><span class="foto">' + (id ? A.miniatura(id) + '<i class="an-cai">' + ic(x[0]) + '</i>' : ic(x[0])) + '</span><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></div>';
          }).join('') + '</div>';
      },
      tocar: function (b) {
        if (!b.hasAttribute('data-parte')) return;
        parte = Number(b.getAttribute('data-parte'));
        J.redesenhar();
        A.umAum(document.querySelectorAll('#aj-lista .li'));
      },
    });
    A.umAum(document.querySelectorAll('#aj-lista .li'));
  }
  $('aj-ajuda').addEventListener('click', ajuda);
}

// Vem depois do Avaliar (window.thJan).
function script(r) {
  return '<script>\nif (window.thAN && window.thJan) (' + paginaAjustes.toString() + ')(window.thAN, ' + avaliador.serializar(avaliador.PONTE) + ', ' +
    avaliador.serializar((r.usuario && r.usuario.nome) || '') + ');\n</script>';
}

module.exports = { secao, css, script };
