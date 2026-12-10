// Ajuda: capitulos 1 a 3. Parte de ajuda.js (v8.3.5).
const { IT, NIVEIS, esc, nivel, pct, pctS, num, dec, mini, linha, regua, ir, subir } = require('ajuda-base');
const cartao = require('cartao');

function capitulo1(cfg) {
  const taxa = Math.round(cfg.TAXA_ROBUX * 100);
  const fica = Math.floor(1000 * (1 - cfg.TAXA_ROBUX));
  return `<section class="aj-cap" id="aj-cap1">
  <div class="aj-cab"><span class="aj-eb">Capítulo 1</span><h2>O básico</h2></div>

  <h3>O que é um Limited</h3>
  <p>É um item do catálogo do Roblox que parou de ser vendido na loja. Como as cópias são limitadas, quem tem uma pode trocar com outros jogadores (a <b>trade</b>) ou vender. Alguns têm um <b>serial</b>: o número da cópia, como #318.</p>
  <p>Cada Limited tem dois números que você vai ver o tempo todo no app: o <b>value</b> e o <b>RAP</b>.</p>

  <span class="aj-exemplo">Exemplo · uma linha do Perfil</span>
  <div class="grupo aj-grupo">${linha('dc', '<span><span class="pos">Alta</span> · Estável · #318</span>', 45000, 41230, {
    v: '<span class="aj-bal">1</span> ',
    r: '<span class="aj-bal">2</span> ',
  })}</div>
  <ul class="aj-leg">
    <li><span class="aj-bal">1</span><span><b>Value</b>: quanto a comunidade diz que o item vale, publicado pelo Rolimon's. É o número que conta numa troca.</span></li>
    <li><span class="aj-bal">2</span><span><b>RAP</b> (preço médio recente): a média das últimas vendas, calculada pelo Roblox. Chega atrasado e dá para manipular.</span></li>
  </ul>

  <h3>Por que o app confia no value</h3>
  <p>O RAP só muda quando alguém compra o item, e um grupo pode vender caro entre si para inflar o número. O value é revisado por quem acompanha o mercado. Por isso o app faz todas as contas pelo value, e o RAP aparece só como informação.</p>
  <div class="aj-dica"><b>Value base.</b> Alguns itens ainda não têm value. Nesse caso o app usa o RAP no lugar nas contas, e o Value do item aparece como "—", para você saber que é uma conta menos segura. O <b>Value</b> do Perfil e do widget segue a mesma regra: soma o value dos itens que têm e o RAP dos que não têm.</div>

  <span class="aj-exemplo">Exemplo · item sem value no Avaliar trade</span>
  <div class="grupo aj-grupo"><div class="item"><span class="thumb aj-mini">?</span><div class="item-txt"><span class="nome">Item recém-lançado</span></div><div class="item-num"><span class="r"><small>RAP</small>8.900</span><span class="v"><small>Value</small>—</span></div></div></div>

  <h3 id="aj-robux">Robux numa trade</h3>
  <p>Dá para colocar Robux junto dos itens. Só que o Roblox fica com <b>${taxa}%</b> de quem recebe. Nos Anúncios e no placar do Diário o app desconta isso sozinho. No Avaliar, digite no Recebo o número que a janela de trade do Roblox mostra (ela já mostra o que chega).</p>
  <div class="aj-robux">
    <div><b>1.000</b><small>Robux oferecidos</small></div>
    <div class="aj-tx">− ${taxa}%</div>
    <div><b class="pos">${num(fica)}</b><small>o que conta para você</small></div>
  </div>
  <p class="aj-legenda">Se você dá Robux, conta o valor cheio. Se recebe, conta o que chega (${100 - taxa}% do oferecido).</p>

  <h3 id="aj-regras">Quem pode trocar, e o quê</h3>
  <ul class="aj-lista">
    <li><b>Roblox Plus:</b> desde 2026, os <b>dois</b> jogadores precisam de Roblox Plus (ou do Premium antigo) e da verificação de idade para fazer trade.</li>
    <li><b>Só itens feitos pelo Roblox:</b> Limited e Limited U criados pelo próprio Roblox entram na trade. Os <b>UGC</b> (feitos por criadores da comunidade) só podem ser <b>revendidos</b> no Marketplace, não trocados.</li>
    <li><b>Até ${cfg.MAX_ITENS_POR_LADO} itens por lado</b>, mais Robux (no máximo metade do valor dos itens oferecidos).</li>
    <li><b>Hold:</b> o item que você recebe numa <b>trade</b> fica travado por <b>2 dias</b>; um item que você <b>compra no catálogo do Roblox</b> fica travado por <b>7 dias</b>.</li>
    <li><b>Validade:</b> uma proposta enviada expira em cerca de 4 dias se ninguém responder.</li>
  </ul>
  <div class="aj-dica"><b>Filtro de qualidade.</b> Nas configurações do Roblox (Privacidade → Trading) dá para esconder automaticamente as propostas muito desiguais. Lowball "quase justo" ainda passa, então confira sempre.</div>
  <p class="aj-legenda">Essas regras mudam de tempos em tempos. Na dúvida, confira na ajuda oficial do Roblox.</p>
  ${subir()}
</section>`;
}

function capitulo2(cfg) {
  const ru = cfg.VEREDITO_UPGRADE_PCT;
  const rd = cfg.VEREDITO_DOWNGRADE_PCT;
  // v6.16: a sugestão dos Anúncios vem em degraus (abertura + teto/mínimo).
  // Padrões se o config.js for antigo.
  const def = (v, p) => (v != null ? v : p);
  const upAb = def(cfg.ANUNCIO_SEU_UPGRADE_ABERTURA_PCT, 2);
  const upTeto = def(cfg.ANUNCIO_SEU_UPGRADE_TETO_PCT, 9);
  const downAb = def(cfg.ANUNCIO_SEU_DOWNGRADE_ABERTURA_PCT, 14);
  const downMin = def(cfg.ANUNCIO_SEU_DOWNGRADE_MIN_PCT, 7);
  // A escadinha usa o meio de cada faixa (entre a abertura e o limite).
  const upAlvo = (upAb + upTeto) / 2;
  const downAlvo = (downAb + downMin) / 2;
  const max = cfg.MAX_ITENS_POR_LADO;
  // v6.6: forma da sugestão dos Anúncios (padrões se o config.js for antigo).
  const addMax = cfg.ANUNCIO_ADD_MAX_VALUE != null ? cfg.ANUNCIO_ADD_MAX_VALUE : 500;
  const addsMax = cfg.ANUNCIO_ADDS_MAX != null ? cfg.ANUNCIO_ADDS_MAX : 2;
  const minMedios = cfg.ANUNCIO_SEU_DOWNGRADE_MIN_MEDIOS != null ? cfg.ANUNCIO_SEU_DOWNGRADE_MIN_MEDIOS : 2;

  // Escadinha: alterna upgrade pagando upAlvo% e downgrade ganhando downAlvo%.
  const r10 = (n) => Math.round(n / 10) * 10;
  const e0 = 5000;
  const e1 = r10(e0 * (1 - upAlvo / 100));
  const e2 = r10(e1 * (1 + downAlvo / 100));
  const e3 = r10(e2 * (1 - upAlvo / 100));
  const e4 = r10(e3 * (1 + downAlvo / 100));
  const volta = ((1 - upAlvo / 100) * (1 + downAlvo / 100) - 1) * 100;

  // Exemplo de upgrade: dou 28.500 (3 itens), recebo 27.500 (1 item).
  const pUp = ((27500 - 28500) / 28500) * 100;
  const vUp = NIVEIS[nivel(pUp, ru)];
  const nUp = nivel(pUp, ru);
  const wflUp = nUp >= 3 ? 'W' : nUp === 2 ? 'F' : 'L';
  // Exemplo de downgrade: dou 4.700, recebo 5.200.
  const pDown = ((5200 - 4700) / 4700) * 100;
  const vDown = NIVEIS[nivel(pDown, rd)];
  const vDown3 = NIVEIS[nivel(3, rd)];

  const linhaDou = (k, dem, v) =>
    '<div class="item">' + mini(k) + '<div class="item-txt"><span class="nome">' + esc(IT[k].nome) + '</span><span class="det">' + dem +
    '</span></div><div class="item-num"><span class="v">' + num(v) + '</span></div></div>';
  // v7.7: exemplo no desenho novo dos Anúncios (linha L3 e cartão C1 com só a
  // Abertura). rk = sinal de risco ('↑' ou '↓'); cor = cor do giro.
  const ftRisco = (k, rk) => '<span class="an-ft">' + mini(k) + (rk ? '<i class="an-rk">' + rk + '</i>' : '') + '</span>';
  const l3It = (k, cor, txt, rk) =>
    '<span class="an-l3-it">' + ftRisco(k, rk) + '<span class="an-gv ' + cor + '">' + txt + '</span></span>';
  const ciIt = (k, cor, vd, dem, rap, val, best, rk) =>
    '<div class="an-ci">' + ftRisco(k, rk) + '<span class="t"><span class="nm">' + esc(IT[k].nome) + '</span>' +
    '<small><span class="an-gt ' + cor + '">' + vd + '</span> · ' + dem + '</small></span>' +
    '<span class="n"><span><i>RAP</i><b class="r">' + num(rap) + '</b></span><span><i>Value</i><b>' + num(val) + '</b></span>' +
    '<span><i>Best</i><b>' + num(best) + '</b></span></span></div>';
  const alta = '<span class="pos">Alta</span>';
  const normal = '<span>Normal</span>';

  return `<section class="aj-cap" id="aj-cap2">
  <div class="aj-cab"><span class="aj-eb">Capítulo 2</span><h2>Upgrade, downgrade e quanto pagar a mais</h2></div>

  <h3>A forma da trade</h3>
  <p>Upgrade e downgrade dizem <b>quantos itens vão para cada lado</b>, sempre do seu ponto de vista. Não dizem se você ganha ou perde. Esse é o erro mais comum de quem está começando.</p>
  <div class="aj-formas">
    <div class="aj-forma">
      <div class="aj-nomef"><b>Upgrade</b><small>dá vários, recebe 1 maior</small></div>
      <div class="aj-pilhas"><span class="aj-pilha dou"><i class="aj-q p"></i><i class="aj-q p"></i><i class="aj-q m"></i></span><span class="aj-sf">→</span><span class="aj-pilha rec"><i class="aj-q g"></i></span></div>
      <div class="aj-quem neg">Você paga um pouco a mais</div>
    </div>
    <div class="aj-forma">
      <div class="aj-nomef"><b>Downgrade</b><small>dá 1 grande, recebe vários</small></div>
      <div class="aj-pilhas"><span class="aj-pilha dou"><i class="aj-q g"></i></span><span class="aj-sf">→</span><span class="aj-pilha rec"><i class="aj-q p"></i><i class="aj-q m"></i><i class="aj-q p"></i></span></div>
      <div class="aj-quem pos">O outro te paga a mais</div>
    </div>
  </div>
  <p class="aj-legenda">Com o mesmo número de itens dos dois lados (sidegrade), o normal é ficar perto de 1 por 1. Cada lado pode ter até ${max} itens.</p>

  <h3>Por que quem sobe paga a mais</h3>
  <p>Um item grande costuma ser mais procurado e mais fácil de revender do que vários pequenos. Por isso quem junta itens para levar um maior costuma pagar um extra, o <b>overpay</b> (OP). Quem abre mão do item grande espera receber esse extra.</p>

  <h3 id="aj-escada">A escadinha: como o inventário cresce</h3>
  <p>É assim que se evolui fazendo trade: você alterna os dois tipos de troca, e cada volta deixa um pouco a mais para você.</p>
  <ol class="aj-escada">
    <li style="--d:0"><span class="aj-pas">Início</span><b>${num(e0)}</b><small>em 3 itens pequenos</small></li>
    <li style="--d:1" class="up"><span class="aj-pas">Upgrade · paga pouco OP</span><b>${num(e1)}</b><small>1 item grande (pagou ${pct(upAlvo)} a mais)</small></li>
    <li style="--d:2" class="down"><span class="aj-pas">Downgrade · pede bastante OP</span><b>${num(e2)}</b><small>em vários itens (recebeu ${pct(downAlvo)} a mais)</small></li>
    <li style="--d:3" class="up"><span class="aj-pas">Upgrade de novo</span><b>${num(e3)}</b><small>1 item ainda maior</small></li>
    <li style="--d:4" class="down"><span class="aj-pas">Downgrade de novo</span><b>${num(e4)}</b><small>e assim vai</small></li>
  </ol>
  <p>Cada volta (upgrade + downgrade) rende perto de ${pct(volta)} nesse exemplo. Parece pouco, mas soma com o tempo. Dois cuidados:</p>
  <ul class="aj-lista">
    <li><b>No upgrade, pague o menor OP que a pessoa ainda aceita.</b> E só suba para um item com demanda boa: é ele que você vai precisar revender com lucro depois.</li>
    <li><b>No downgrade, peça mais do que pagaria num upgrade,</b> mas sem pesar a mão. Proposta gananciosa demais ninguém aceita.</li>
  </ul>
  <div class="aj-dica"><b>Não é garantido.</b> A escadinha só funciona se alguém aceitar as suas propostas e se os itens não perderem valor no meio do caminho. Por isso a demanda importa tanto. ${ir('aj-calma', 'Ver o capítulo 3')}</div>

  <h3 id="aj-regua">As réguas do veredito</h3>
  <p>Por isso o app não usa uma régua só. A porcentagem é a diferença de value entre o que você recebe e o que você dá.</p>
  ${regua('Upgrade', 'você dá mais itens', [
    'abaixo de ' + pctS(ru[0]),
    pctS(ru[0]) + ' a ' + pctS(ru[1]),
    pctS(ru[1]) + ' a ' + pctS(ru[2]),
    pctS(ru[2]) + ' a ' + pctS(ru[3]),
    pctS(ru[3]) + ' ou melhor',
  ])}
  ${regua('Downgrade', 'você recebe mais itens', [
    'abaixo de ' + pctS(rd[0]),
    pctS(rd[0]) + ' a ' + pctS(rd[1]),
    pctS(rd[1]) + ' a ' + pctS(rd[2]),
    pctS(rd[2]) + ' a ' + pctS(rd[3]),
    'acima de ' + pctS(rd[3]),
  ])}
  <p>Repare: no upgrade, pagar 3% a mais é ótimo. No downgrade, ganhar só 3% fica em "${vDown3[0]}". Com o mesmo número de itens dos dois lados, o app considera justo até ${pct(cfg.FAIXA_JUSTA_PCT)} para cada lado.</p>

  <h3>Exemplo de upgrade</h3>
  <p>Você junta três itens (28.500 no total) para levar um Valkyrie Helm de 27.500. Você paga 1.000 a mais, ou ${pct(pUp)}. Num upgrade, o app diz "${vUp[0]}".</p>
  <span class="aj-exemplo">Exemplo · aba Avaliar trade (valores inventados)</span>
  <div class="aj-prop">
    <div class="aj-lado dou">
      <div class="aj-lado-topo"><h4>Dou</h4><span>3/${max}</span></div>
      <div class="grupo aj-grupo">${linhaDou('sf', alta, 12000)}${linhaDou('ch', normal, 9500)}${linhaDou('bh', normal, 7000)}</div>
      <div class="aj-tot"><span class="aj-tot-r">Total<small>value base</small></span><span class="aj-tot-v">28.500</span></div>
    </div>
    <div class="troca"><span>⇅</span></div>
    <div class="aj-lado rec">
      <div class="aj-lado-topo"><h4>Recebo</h4><span>1/${max}</span></div>
      <div class="grupo aj-grupo">${linhaDou('vh', alta + ' · <span class="pos">Subindo</span>', 27500)}</div>
      <div class="aj-tot"><span class="aj-tot-r">Total<small>value base</small></span><span class="aj-tot-v">27.500</span></div>
    </div>
  </div>
  <div class="veredito aj-veredito" data-cor="${vUp[1]}">
    <span class="selo">${vUp[0]} · ${wflUp}</span>
    <div class="ver-pct">${pctS(pUp)}</div>
    <div class="ver-sub">em value · −1.000</div>
    <ul class="motivos">
      <li><b>Upgrade</b>: vale pagando até ${pct(ru[2])} a mais</li>
      <li><b>Demanda maior</b>: mais fácil revender</li>
    </ul>
  </div>
  <p class="aj-legenda">A pílula diz o veredito e a gíria dos traders (W ganhou, F justa, L perdeu); o número grande é a diferença de value. No app, os motivos curtos ficam no "Motivos ▴" da barra do veredito.</p>

  <h3>Exemplo de downgrade</h3>
  <p>O caminho contrário: você dá um item de 4.700 e recebe três menores que somam 5.200. Você ganha ${pct(pDown)}, e o app diz "${vDown[0]}". Se ganhasse só 3%, diria "${vDown3[0]}": ficar com vários itens pequenos dá trabalho para girar, então pouco extra não compensa.</p>

  <h3 id="aj-tags">Anúncios: a tag é do outro jogador</h3>
  <p>No Rolimon's, quem cria o anúncio (Trade Ad) marca o que <b>ele</b> quer. Então a tag é o contrário do que a trade é para você:</p>
  <div class="aj-persp">
    <div class="aj-bx"><small>O anúncio pede</small><b>downgrade</b><span>Ele dá 1 item grande e quer vários</span></div>
    <div class="aj-meio">→</div>
    <div class="aj-bx"><small>Para você é</small><b class="neg">seu upgrade</b><span>Você paga um pouco a mais</span></div>
  </div>
  <div class="aj-persp">
    <div class="aj-bx"><small>O anúncio pede</small><b>upgrade</b><span>Ele dá vários e quer 1 grande</span></div>
    <div class="aj-meio">→</div>
    <div class="aj-bx"><small>Para você é</small><b class="pos">seu downgrade</b><span>Você recebe a mais</span></div>
  </div>
  <p>Por isso a etiqueta das linhas na aba Anúncios já vem traduzida: "seu upgrade", "seu downgrade" ou "sidegrade". Desde a v8.16 o app ignora a tag e o pedido do dono: se o anúncio não pede item seu (ou pede e a trade não serve), ele monta uma sugestão (o lado Dou fica tracejado) no formato que costuma ser aceito, e pode pedir <b>só uma parte</b> do que ele oferece:</p>
  <ul class="aj-lista">
    <li><b>Seu downgrade</b>: você dá <b>1 item só</b> e pede pelo menos ${minMedios} itens médios dele.</li>
    <li><b>Seu upgrade</b>: você dá vários itens (de 2 a ${max}) por <b>1 item só</b> dele.</li>
    <li><b>Em degraus</b>, como fazem os traders experientes: comece pela pior oferta que ainda não faz o outro te ignorar e vá cedendo. A <b>abertura</b> é a primeira oferta que você manda: no seu upgrade, paga perto de ${pct(upAb)} a mais; no seu downgrade, pede perto de ${pct(downAb)} a mais. Se ele recusar, o 2º degrau é o seu limite: o <b>teto</b> do upgrade (até ${pct(upTeto)} a mais) ou o <b>mínimo</b> do downgrade (pelo menos ${pct(downMin)}). Cada degrau traz a própria combinação de itens.</li>
    <li>Na aba <b>Anúncios</b> aparece só a <b>abertura</b> (a oferta que você manda): a %, o veredito e os itens dela. "Maior ganho" também ordena por ela. O 2º degrau (teto ou mínimo) continua sendo calculado, mas não aparece em nenhuma tela.</li>
    <li><b>Adds</b>: itens de até ${num(addMax)} de value (ovos e itens pequenos). No seu downgrade entram no máximo ${addsMax}, e só como complemento: os itens médios sozinhos já têm que fechar a conta.</li>
    <li><b>Sidegrade</b> (tag any): o app não sugere, porque quase ninguém aceita. Mas o anúncio com essa tag (ou sem tag) recebe a sugestão de upgrade ou de downgrade como os outros.</li>
    <li>A sugestão nunca põe o mesmo item dos dois lados.</li>
  </ul>
  <span class="aj-exemplo">Exemplo · o mesmo upgrade, num anúncio aberto (vendas, RAP e Best inventados)</span>
  <div class="an-grupo aj-grupo">
    <div class="an-it aberto">
      <div class="an-lx">
        <span class="an-lx-top"><span class="an-lx-q"><span class="an-lx-n"><b>jogador_exemplo</b></span><span class="an-lx-s"><span class="an-etq">seu upgrade</span><span class="an-tempo">há 12 min</span></span></span>
          <span class="an-pct" data-cor="${vUp[1]}"><b>${pctS(pUp)}</b></span><span class="an-chev">›</span></span>
        <span class="an-vband" data-cor="${vUp[1]}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.5 9.5"/></svg>${vUp[0]}</span>
        <span class="an-l3">
          <span class="an-l3-c dou sug"><span class="an-l3-h"><small>Dou</small><b>28.500</b></span><span class="an-l3-f">${l3It('sf', 'pos', '2,4/d', '↑')}${l3It('ch', 'cin', '1,5/d')}${l3It('bh', 'neg', '0,6/d')}</span></span>
          <span class="an-l3-c rec"><span class="an-l3-h"><small>Recebo</small><b>27.500</b></span><span class="an-l3-f">${l3It('vh', 'pos', '1,2/d')}</span></span>
        </span>
      </div>
      <div class="an-cd">
        <div class="an-cl"><div class="an-cl-h">Dou</div>${ciIt('sf', 'pos', '2,4/dia', alta, 11800, 12000, 12500, '↑')}${ciIt('ch', 'cin', '1,5/dia', normal, 9300, 9500, 9200)}${ciIt('bh', 'neg', '0,6/dia', normal, 6900, 7000, 6800)}</div>
        <div class="an-cl"><div class="an-cl-h">Recebo</div>${ciIt('vh', 'pos', '1,2/dia', alta, 27000, 27500, 26800)}</div>
        <div class="an-of" data-cor="${vUp[1]}"><small>Oferta</small><span class="l"><b>${pctS(pUp)}</b><em>−1.000 ${cartao.RBX}</em></span><span class="vd">${vUp[0]}</span></div>
        <span class="btn an-trade">Abrir trade</span>
      </div>
    </div>
  </div>
  <p class="aj-legenda">Na lista, toque na linha para abrir o cartão; toque num item do cartão para abrir a tela dele. O Bighead está vermelho (0,6 venda/dia), mas fica no Dou: dar um item parado não conta, e o anúncio continua em "Boas para você". O ↑ no Sparkle Time Fedora avisa que o Best dele está acima do RAP.</p>

  <h3 id="aj-plano">O conselho de cada item (Perfil)</h3>
  <p>A aba Plano saiu na versão 8.0: as melhores trades e os seus alvos já estão na aba <b>Anúncios</b> (a parte <b>Alvos</b> fica no topo). O que o Plano dizia de cada item agora fica no <b>Perfil</b> e funciona mesmo sem anúncio.</p>
  <ul class="aj-lista">
    <li><b>O conselho</b> não aparece mais escrito no cartão do item. Ele fica na <b>tela do item</b> (toque no item), logo embaixo do nome: um ícone, a palavra na cor dela (Travado em lilás, Passar adiante em laranja, Segurar em verde) e o motivo embaixo. Em hold, o motivo diz quando libera. Os Alertas não repetem o conselho (sem alerta, o bloco some). Os conselhos: <b>Travado</b> (em hold), <b>Segurar</b>, <b>Passar adiante</b>, <b>Descer</b> ou <b>Juntar</b>.</li>
    <li><b>24h</b> (no selo da foto do cartão): quanto o RAP do item mudou em 24h, com ▲ ou ▼ (sem RAP de 24 h atrás para comparar, o selo não aparece).</li>
    <li><b>Risco</b>, em laranja: projected, giro vermelho ou "pode cair" (value bem acima do RAP e do Best). Itens abaixo de 500 de value (ou de RAP, sem value) ficam sem esse aviso: eles sobem e descem o tempo todo.</li>
    <li><b>Hold e chegada:</b> o item em hold fica com o cadeado lilás na foto (e o conselho <b>Travado</b> na tela do item). Embaixo, perto do fim do cartão, em lilás, aparece <b>"libera em 1d 4h"</b> (contagem regressiva: chegada + 2 dias; se o item veio de compra no catálogo, o hold é de 7 dias e a hora real é mais tarde) ou, sem hold, em cinza, <b>"tem há N dias"</b>. Quando o hold acaba, chega a notificação <b>"🔓 Nome saiu do hold: já dá pra trocar"</b> (agendada no iPhone para a hora certa, mesmo com o app fechado) e, por 24 h, o canto da foto mostra o selo lilás <b>"liberou"</b> no lugar do cadeado. A hora da chegada vem do inventário do Roblox e fica guardada no iPhone; se não der para buscar, a linha não aparece.</li>
    <li><b>A ordem do conselho:</b> em hold, <b>Travado</b>. Best 15% ou mais acima do RAP (o RAP deve subir), <b>Segurar</b>. Giro vermelho, ou value bem acima do RAP e do Best, <b>Passar adiante</b>. Senão, vale a regra do inventário: com 1 item livre, <b>Descer</b> (trocar por 2 ou 3 médios); com 2, <b>Juntar</b> (os dois num maior); com 3 ou mais, o mais caro desce e o resto junta.</li>
  </ul>
  ${subir()}
</section>`;
}

function capitulo3(cfg) {
  const ru = cfg.VEREDITO_UPGRADE_PCT;
  return `<section class="aj-cap" id="aj-cap3">
  <div class="aj-cab"><span class="aj-eb">Capítulo 3</span><h2>Demanda e armadilhas</h2></div>

  <h3 id="aj-calma">Sem pressa: confira antes de aceitar</h3>
  <p>A pior trade é a aceita na correria. Uma proposta pode parecer ótima no número e esconder um item que ninguém quer. Antes de aceitar, olhe com calma o item que você vai <b>receber</b>:</p>
  <ol class="aj-check">
    <li><b>Demanda.</b> Aparece embaixo do nome do item. Baixa ou Terrível: cuidado, vai ser difícil passar para a frente.</li>
    <li><b>Quantas vendas ele tem.</b> Toque no item e abra "Ver no Rolimon's": veja quantas vezes ele foi vendido nos últimos dias. Item que quase não vende fica parado no seu inventário.</li>
    <li><b>Tendência e setas.</b> Caindo, ou ▼ grande em 24h? O value pode cair logo depois da troca.</li>
    <li><b>Etiquetas de alerta.</b> Projected e hyped são armadilhas comuns (explicadas abaixo).</li>
    <li><b>O veredito do app.</b> Se aparecer "Cuidado", toque em "Motivos ▴" e leia o alerta antes de tudo.</li>
  </ol>
  <div class="aj-dica"><b>Na dúvida, não aceite.</b> Sempre aparece outra trade. Um item ruim, depois de aceito, não volta.</div>

  <h3>Demanda</h3>
  <p>O value diz quanto o item vale; a <b>demanda</b> diz se alguém vai querer. Dois itens de mesmo value podem girar de jeitos muito diferentes.</p>
  <div class="aj-escala"><span class="neg">Terrível</span><span class="neg">Baixa</span><span>Normal</span><span class="pos">Alta</span><span class="pos">Incrível</span></div>
  <ul class="aj-lista">
    <li><b>Alta ou Incrível:</b> vende rápido pelo value cheio. Às vezes vale pagar um pouco a mais para conseguir.</li>
    <li><b>Baixa ou Terrível:</b> pode ficar parado. Pegar um item assim pelo value "justo" pode ser uma perda escondida.</li>
    <li><b>Value alto com demanda baixa é armadilha:</b> o número impressiona, mas o item não gira.</li>
  </ul>
  <p>O app compara a demanda dos dois lados. Se o que você recebe tem demanda bem menor do que o que você dá, o veredito cai um nível. Se a maior parte do que você recebe não tem dados de demanda, também cai.</p>

  <h3>Tendência</h3>
  <p>Mostra para onde o preço anda: <span class="pos">Subindo</span>, Estável, <span class="warn">Instável</span>, <span class="warn">Oscila</span> ou <span class="neg">Caindo</span>. Prefira receber itens subindo ou estáveis; itens caindo são melhores de dar. Não pague OP de upgrade num item grande que está caindo.</p>

  <h3 id="aj-armadilhas">As armadilhas</h3>
  <span class="aj-exemplo">Exemplo · etiqueta de alerta no Perfil</span>
  <div class="grupo aj-grupo"><div class="item"><span class="thumb aj-mini">?</span><div class="item-txt"><span class="nome">Item de exemplo</span><span class="det"><span class="tags"><span class="tag neg">Projected</span></span><span><span class="neg">Baixa</span> · <span class="neg">Caindo</span></span></span></div><div class="item-num"><span class="v">3.100</span><span class="r"><small>RAP</small>5.800</span></div></div></div>
  <p class="aj-legenda">A pílula só aparece para o que não está em outro lugar da linha: Projected (vermelho) e "pode cair" (laranja: value ${pct(cfg.ANUNCIO_RISCO_VALUE_PCT)} ou mais acima do RAP e do Best). Demanda e tendência ruins ficam coloridas embaixo do nome. Toque no item para ver tudo.</p>
  <dl class="aj-armas">
    <div><dt><span class="tag neg">Projected</span></dt><dd>O RAP foi inflado de propósito (gente vendendo caro entre si). Nunca aceite pelo RAP. Anúncios que oferecem item projected nem aparecem.</dd></div>
    <div><dt><span class="tag warn">Hyped</span></dt><dd>Subida passageira por moda. O preço pode cair quando a moda passar.</dd></div>
    <div><dt><span class="tag neg">RAP disparando</span></dt><dd>RAP subindo mais de ${pct(cfg.ALERTA_RAP_24H_PCT)} em 24h pode ser manipulação. No Avaliar, vira "Cuidado".</dd></div>
    <div><dt><span class="tag warn">Hold</span></dt><dd>Item recém-chegado fica travado e não pode ser trocado: 2 dias depois de uma trade, 7 dias depois de comprar no catálogo do Roblox. Seus itens em hold não entram nas sugestões dos Anúncios.</dd></div>
    <div><dt><span class="tag sub">Sem value</span></dt><dd>O app usa o RAP no lugar, que é uma conta menos segura. No Perfil, no Avaliar e no widget o value aparece como "—".</dd></div>
    <div><dt><span class="tag sub">Rare</span></dt><dd>Para o Rolimon's, item com até 100 cópias existentes. Raridade sozinha não garante valor: sem procura, um item raro também fica parado.</dd></div>
  </dl>

  <h3 id="aj-projected">Como reconhecer um projected</h3>
  <ul class="aj-lista">
    <li>O preço ficou parado por meses e de repente deu um <b>salto</b> em poucos dias, com poucas vendas grandes.</li>
    <li>Depois do salto, quase ninguém vende perto do preço novo.</li>
    <li>O value fica muito abaixo do RAP, e a demanda é baixa.</li>
    <li>As vendas vêm sempre das mesmas poucas contas.</li>
  </ul>
  <p class="aj-legenda">Um salto sozinho não prova nada: eventos e moda também sobem o preço. O app usa a marcação de projected do Rolimon's.</p>

  <h3 id="aj-liquidez">O que gira e o que trava</h3>
  <p>O que diz se um item sai rápido é o <b>volume de vendas</b>, não o tamanho do número. No mercado de Limiteds, poucos itens concentram a maior parte das vendas.</p>
  <ul class="aj-lista">
    <li><b>Gira:</b> itens com demanda Alta ou Incrível e várias vendas por semana. Esses você troca de novo sem perder.</li>
    <li><b>Trava:</b> value ou RAP alto com demanda baixa, item raro que ninguém procura, e item que acabou de virar limited (o preço ainda está se formando e é fácil de manipular).</li>
    <li><b>Hoard:</b> quando uma pessoa junta muitas cópias de um item para subir o preço. Se ela soltar tudo de uma vez, o preço despenca.</li>
    <li><b>Conta banida (termed):</b> os itens dela saem de circulação, e o item fica mais raro.</li>
    <li><b>Item sem value:</b> julgue pelo movimento. As pessoas estão trocando esse item? Se não, cuidado com o número.</li>
  </ul>

  <h3>Quando aparece "Cuidado"</h3>
  <p>O veredito vira "Cuidado" quando o que você recebe é projected, tem demanda terrível ou teve o RAP disparando, ou quando você dá um item em hold. No "Motivos ▴" da barra, o primeiro motivo diz qual seria o veredito sem o alerta, e o alerta aparece na lista de alertas, embaixo dos motivos, com "!".</p>
  <span class="aj-exemplo">Exemplo · veredito com alerta</span>
  <div class="veredito aj-veredito" data-cor="cuidado">
    <span class="selo">Cuidado</span>
    <div class="ver-pct">${pctS(-4)}</div>
    <div class="ver-sub">em value · −400</div>
    <ul class="motivos">
      <li><b>Sem o alerta de projected</b>: ${NIVEIS[nivel(-4, ru)][0]} (num upgrade)</li>
      <li><b class="neg">!</b> <b>Item de exemplo</b>: <span class="neg">projected: o RAP está inflado, confie no value</span></li>
    </ul>
  </div>
  ${subir()}
</section>`;
}

module.exports = { capitulo1, capitulo2, capitulo3 };
