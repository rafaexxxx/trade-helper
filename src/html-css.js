// Painel: CSS base e CSS G1. Parte de html.js (v8.3.6).
const temas = require('temas');

// v9: as peças da base (título, abas, botões, campos, lista, menu) têm as medidas do
// desenho guia-trade/prototipos/app-completo.html. As cores ficam em temas-base.js.
const CSS_BASE = `
${temas.css()}
*{box-sizing:border-box}
html{background:var(--bg);-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;color:var(--fg);font:17px/1.35 var(--f-ui);font-variant-numeric:tabular-nums;
  background:var(--bg);padding:max(16px,env(safe-area-inset-top)) 16px 120px}
button{font:inherit;color:inherit}
.app{max-width:420px;margin:0 auto}
.tit{display:flex;align-items:center;justify-content:space-between;gap:10px;height:48px;margin-bottom:8px}
.linha{display:flex;align-items:center;gap:8px;margin-bottom:12px}
.aba{display:flex;flex-direction:column;gap:12px}
.oculto{display:none!important}
.pos{color:var(--pos)}.neg{color:var(--neg)}.warn{color:var(--warn)}.sub{color:var(--sub)}.acc{color:var(--acc-t)}
/* v7.9 (etapa 1.5, estilo S1): bolinha de cor cheia com o desenho por cima, na
   cor de contraste do tema. Cor = sentido para VOCÊ: pos verde (bom), neg
   vermelho (ruim), warn laranja (só risco e hold), cin cinza (neutro); sem cor
   = a cor do texto. Tamanhos: 16 (dentro de linha), 20 (chip, botão, selo) e
   24 (título de parte). Ícone sozinho só em ação universal ou selo explicado. */
.s1{flex:none;display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--fg);color:var(--bg);vertical-align:middle}
.s1.s16{width:16px;height:16px}.s1.s24{width:24px;height:24px}
.s1 svg{display:block;width:64%;height:64%;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.s1.pos{background:var(--pos)}.s1.neg{background:var(--neg)}.s1.warn{background:var(--warn)}.s1.cin{background:var(--sub)}
.s1.pos,.s1.neg,.s1.warn,.s1.cin{color:var(--on-status)}

h1{margin:0;font-size:32px;line-height:38px;font-weight:800;letter-spacing:-.4px}
/* v7.9: aviso de erro na cor do texto (o laranja ficou só para risco e hold). */
.aviso{margin:0;color:var(--fg);font-size:14px;font-weight:600;line-height:1.4}

/* Abas de dentro da tela (.on ou aria-pressed = a aberta). */
.seg{flex:none;display:flex;height:46px;padding:3px;border:1.5px solid var(--fio);border-radius:23px;background:#1a1c20}
.linha .seg{flex:1}
.seg button{flex:1 1 auto;min-width:0;padding:0 6px;border:0;border-radius:20px;background:none;color:var(--sub);font-size:16px;font-weight:600;white-space:nowrap}
.seg button.on,.seg [aria-pressed=true]{background:var(--botao);box-shadow:var(--luz);color:#fff}
@media(max-width:389px){h1{font-size:29px}.seg button{font-size:14px}}

/* Opção solta (.chip), botão principal (.btn) e secundário (.btn.sec). */
.chip{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:46px;padding:0 12px;border:1.5px solid var(--fio);border-radius:23px;background:none;color:#b9bec6;font-size:16px;font-weight:600;white-space:nowrap}
.chip.on{border-color:var(--roxo);background:var(--fundo-roxo);color:#fff}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:46px;padding:0 18px;border:0;border-radius:23px;background:var(--botao);box-shadow:var(--luz);color:#fff;font-size:16px;font-weight:700}
.btn.sec{background:none;box-shadow:inset 0 0 0 1.5px var(--fio);color:var(--fg)}
.btn:disabled{opacity:.45}
.btn,.chip,.seg button,.mais,.li,#menu button{-webkit-tap-highlight-color:transparent;transition:opacity .16s,transform .16s}
:is(.btn,.chip,.seg button,.mais,.li,#menu button):active{opacity:.6;transform:scale(.96)}
@media(prefers-reduced-motion:reduce){.btn,.chip,.seg button,.mais,.li,#menu button{transition:none}}

/* Linha de lista com ícone, e a tela sem nada para mostrar. */
.li{display:flex;align-items:center;gap:12px;width:100%;min-height:62px;padding:8px 14px 8px 9px;border:1px solid var(--borda);border-top-color:#5d646f;border-radius:16px;background:linear-gradient(#2d3138,#23262b);text-align:left}
.li .foto,.meio .ic{display:grid;place-items:center;flex:none;color:var(--claro)}
.li .foto{width:46px;height:46px;border-radius:12px;background:linear-gradient(#3a3f47,#2f333a);box-shadow:inset 0 1px #505660}
.li svg,.meio svg{fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.li svg{width:24px;height:24px}
.li b,.li small{display:block}
.li b{line-height:21px}
.li small{font-size:14px;line-height:18px;color:var(--sub)}
.meio{display:grid;justify-items:center;gap:6px;padding:64px 16px;text-align:center;color:var(--sub)}
.meio b{color:var(--fg)}
.meio small{font-size:15px;line-height:20px}
.meio .ic{width:64px;height:64px;margin-bottom:8px;border-radius:50%;background:var(--fundo-roxo)}
.meio svg{width:30px;height:30px}
/* Com pergunta do Diário na tela, o Início não está vazio. */
#dia-pend:not(:empty)~.meio{display:none}

.faixa{padding:14px 16px 12px;border-radius:18px;background:var(--heroi);color:var(--on-heroi);border:1px solid var(--heroi-borda);box-shadow:var(--sombra);display:flex;flex-direction:column;gap:12px}
.f-rot{font-size:12px;font-weight:600;opacity:.8}
.f-var.f-sobe{color:var(--pos)}.f-var.f-desce{color:var(--neg)}
.f-num{font-size:30px;font-weight:800;line-height:1.1;letter-spacing:-.02em}
.f-var{font-size:13px;font-weight:600;opacity:.92}

.grupo{margin:0;padding:0;list-style:none;border-radius:var(--r-card);background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.grupo b{font-weight:600}
.txt{min-width:0}
.marca{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:var(--card2);color:var(--sub)}
.marca.neg{background:var(--neg-bg);color:var(--neg)}
.marca.warn{background:var(--warn-bg);color:var(--warn)}
.marca.pos{background:var(--pos-bg);color:var(--pos)}
/* Caixa de lista vazia: só em <p>, para nenhum outro elemento virar caixa sem querer. */
p.vazio{margin:0;padding:14px 16px;border-radius:var(--r-card);background:var(--card);color:var(--sub);font-size:var(--fs-3)}
.nota{margin:0;font-size:var(--fs-2);color:var(--sub)}

input[type=search]{flex:none;width:100%;height:46px;padding:0 15px;border:1.5px solid var(--fio);border-radius:23px;background:none;color:var(--fg);font:inherit;outline:0;-webkit-appearance:none}
input[type=search]:focus{border-color:var(--roxo)}
input[type=search]::placeholder{color:var(--sub);opacity:1}

.item{display:flex;align-items:center;gap:12px;padding:12px 16px;-webkit-tap-highlight-color:transparent}
.item:active{background:var(--card2)}
.thumb{flex:none;width:46px;height:46px;border-radius:12px;background:var(--card2);object-fit:cover;display:block}
.item-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.nome{font-size:16px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
.det{font-size:13px;color:var(--sub);display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}
.tag{display:inline-flex;align-items:center;padding:2px 8px;border-radius:var(--r-pilula);font-size:var(--fs-1);font-weight:700;line-height:1.35;white-space:nowrap}
.tag.neg{background:var(--neg-bg);color:var(--neg)}
.tag.warn{background:var(--warn-bg);color:var(--warn)}
.tag.sub{background:var(--card2);color:var(--sub)}
.det .tag{white-space:normal;max-width:100%;border-radius:var(--r-peca)}
.item-num{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px;text-align:right;white-space:nowrap}
.item-num .v{font-size:18px;font-weight:700;line-height:1}
.item-num .r{font-size:16px;font-weight:600;line-height:1;color:var(--rap)}
.item-num .b{font-size:14px;font-weight:600;line-height:1;color:var(--fg)}
.item-num small{margin-right:5px;font-size:13px;font-weight:500;color:var(--sub)}
.item-num .v small.tag{margin:0 0 0 5px}

/* v7.5: Perfil (protótipos A1 e D2). O topo é uma .faixa (cada tema pinta como
   pinta o herói). v7.5.2 (protótipo I1): os itens voltam à Vitrine de 2
   colunas, cada cartão um .grupo (cada tema pinta como pinta os cartões). */
/* A grade, os blocos e os tamanhos do topo ficam mais abaixo, na parte "Mosaico". */
.pf-palco{position:relative;overflow:hidden;min-width:0}
/* v8.10.5: mais "teto" acima do chapéu (pedido dele): a skin (imagem quadrada) ocupa
   100% da altura, presa embaixo, então aparece a folga de cima da própria imagem. */
.pf-skin{position:absolute;bottom:0;left:50%;display:block;width:auto;max-width:none;height:100%;aspect-ratio:1;object-fit:contain;transform:translateX(-50%);filter:drop-shadow(0 8px 10px rgba(0,0,0,.3))}
.pf-palco::before{content:"";position:absolute;left:8%;right:8%;bottom:2px;height:26px;border-radius:50%;pointer-events:none;
  background:radial-gradient(closest-side,rgba(255,255,255,.16),transparent)}
/* Sem skin: a inicial no meio do mesmo quadro. */
.pf-sem{position:absolute;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:800;opacity:.45}
/* v8.13.0 (GL-1): ícone do Robux (hexágono) no lugar de "R$"; acompanha a cor e o tamanho do texto. */
.rbx{display:inline-block;width:1.05em;height:1.05em;vertical-align:-.16em;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}
/* Botão redondo (o ↻ do Itens). */
.mais{display:grid;place-items:center;flex:none;width:46px;height:46px;margin:0;padding:0;border:1.5px solid var(--fio);border-radius:50%;background:none;font-size:20px;font-weight:600;line-height:1}
.mais:disabled{opacity:.6}
.mais.buscando{animation:maisGira .9s linear infinite}
@keyframes maisGira{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.mais.buscando{animation:none}}
.inv-avisos{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:14px;background:var(--card2);color:var(--fg);font-size:13px;font-weight:600;line-height:1.35}
.inv-avisos p{margin:0}

/* v8.9.0 (protótipo M1): grade de 3 colunas (~114 px no iPhone). Foto
   quadrada com o cadeado/alerta em cima à esquerda e a variação de 24 h embaixo
   à direita; nome; RAP grande; Vendas | Best em duas mini-colunas com linha
   fina; Value só quando existe; "libera em"/"tem há"; risco. Números tabulares. */
.inv-lista{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start;gap:6px;font-variant-numeric:tabular-nums}
.inv-lista .item.vit{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:0;text-align:left;min-width:0;min-height:44px}
.inv-lista .item.vit:active{background:var(--card)}
/* A foto do Roblox tem sobra em volta: um pouco de zoom para o item encher o quadro. */
.vit-ft{position:relative;display:block;aspect-ratio:1;padding:0;overflow:hidden;background:radial-gradient(75% 70% at 50% 45%,rgba(255,255,255,.16),transparent 72%),var(--card2)}
.vit-ft .thumb{width:100%;height:100%;border-radius:0;background:none;object-fit:contain;transform:scale(1.12)}
.vit.h .vit-ft .thumb{opacity:.5;filter:saturate(.45)}
.vit-tags{position:absolute;left:4px;top:4px;right:4px;z-index:1;display:flex;flex-wrap:wrap;gap:4px}
/* v7.9 (PF-3): selos S1 no canto da foto (cadeado do hold, "!" do alerta). */
.vit-tags .s1{box-shadow:0 0 0 2px var(--card)}
/* Variação de 24 h na foto (preenchida pelos Anúncios na página). */
.vit-24{position:absolute;right:4px;bottom:4px;z-index:1;display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:999px;background:var(--card);box-shadow:inset 0 0 0 1px var(--borda);color:var(--sub);font-size:11px;font-weight:700;line-height:1;white-space:nowrap}
.vit-24.pos{color:var(--pos)}.vit-24.neg{color:var(--neg)}
.vit-24:empty,.vit-ch:empty,.vit-cs:empty{display:none}
/* v8.20.1: ritmo vertical 4/8: recuo lateral 6px em tudo; topo 8px; embaixo 4px + os 4px da última
   linha (.tf) = 8px, igual ao topo; nome -> (demanda) -> RAP 6px; RAP -> tabela 8px. */
.vit-in{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:8px 6px 4px;min-width:0}
.vit .nome{max-width:100%;font-size:12.5px;font-weight:600;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vit .dt.oculto{display:none!important}
.vit .dt{min-height:0;padding-top:2px;font-size:11px;color:var(--sub);line-height:1.3;white-space:normal;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.vit-rap{align-self:flex-start;max-width:100%;margin-top:6px;padding:0 2px;margin-left:-2px;border-radius:3px;font-family:var(--f-grifo);font-stretch:110%;font-size:18px;font-weight:800;line-height:1.15;color:var(--rap);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* Mini-tabela: a coluna das vendas tem a largura do texto; o Best fica com o resto. */
.vit-tb{display:grid;grid-template-columns:auto minmax(0,1fr);margin-top:8px;border-top:1px solid var(--borda)}
.vit-in .tf{display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0;padding:4px 0;line-height:1.2}
.vit-tb .li-vd{padding-right:6px;border-right:1px solid var(--borda)}
.vit-tb .li-b{padding-left:6px}
.vit-in .tf .rp{font-size:11px;font-weight:500;letter-spacing:0;text-transform:none;color:var(--sub);white-space:nowrap}
.vit-in .tf .num{font-size:11.5px;font-weight:800;color:var(--fg);white-space:nowrap}
.vit-in .tf .num.sem{color:var(--sub);font-weight:600}
.vit-in .tf .num.pos{color:var(--pos)}.vit-in .tf .num.neg{color:var(--neg)}
/* v7.5 (D2): Best roxo e com ▲ só quando está acima do RAP; senão, cinza.
   Número grande (123.456 ▲): a seta pode descer para a linha de baixo. */
.vit-tb .li-b .num{color:var(--sub);white-space:nowrap}
.vit-tb .li-b.on .num{color:var(--best)}
/* Value (só quando existe): rótulo e número na mesma linha. */
.vit-in>.li-v{flex-direction:row;justify-content:space-between;align-items:baseline;gap:4px;border-top:1px solid var(--borda)}
/* "libera em"/"tem há" (chegada.js) e o risco (Anúncios), com linha fina. */
.vit-in>.vit-ch:not(:empty),.vit-in>.vit-cs:not(:empty){display:block;width:auto;margin:0;padding:4px 0;border-top:1px solid var(--borda);font-size:11px;font-weight:600;line-height:1.3;color:var(--sub)}
.vit.h .vit-ch{color:var(--hold)}
/* v8.7.0 (D2): item seu disparando. Cartão levemente verde e selo (cores do
   tema: --pos). v8.9.0: o selo de RAP fica na foto no lugar da variação de
   24 h; os outros, embaixo do RAP. v8.15.1: a faixa verde do topo saiu. */
.inv-lista .item.vit.up{background-color:var(--pos-bg)}
.vit-up{display:inline-flex;align-items:center;align-self:flex-start;max-width:100%;height:20px;margin:4px 0 0;padding:0 6px;border-radius:999px;background:var(--pos-bg);color:var(--pos);font-size:11px;font-weight:700;line-height:1;white-space:nowrap;overflow:hidden;box-shadow:inset 0 0 0 1px var(--pos)}
.vit-ft .vit-up{position:absolute;right:4px;bottom:4px;z-index:1;max-width:calc(100% - 8px);margin:0}
/* Realce da Ordem (V2): o número do campo ativo (RAP ou Value) ganha um fundo
   leve neutro. v7.5.9: a seta da direção fica só nos botões "Por RAP ↓". */
.inv-lista[data-campo=rap] .li-r,.inv-lista[data-campo=value] .li-v{background:var(--realce)}
@media (prefers-reduced-motion: no-preference){
  .inv-lista.pisca[data-campo=rap] .li-r,.inv-lista.pisca[data-campo=value] .li-v{animation:thRealce .6s ease-out}
}
@keyframes thRealce{0%{filter:brightness(1.6)}100%{filter:none}}

/* Menu fixo embaixo, com o degradê que apaga a tela atrás dele. O Avaliar prende a
   barra do veredito (z 19) logo acima; com o teclado aberto, tudo some. */
#menu{position:fixed;z-index:20;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));display:grid;grid-template-columns:1fr 1fr 1fr 1.18fr 1fr;max-width:420px;height:64px;margin:auto;padding:4px;border:1px solid #4b515b;border-top-color:#727985;border-radius:32px;background:linear-gradient(#353a42,#25282e);box-shadow:0 10px 30px #000d}
#menu button{display:grid;align-content:center;justify-items:center;gap:2px;min-width:0;padding:0;border:0;border-radius:28px;background:none;color:#b9bec6;font-size:11.5px;line-height:15px;font-weight:600}
#menu svg{display:block;width:24px;height:24px}
#menu [aria-current]{background:var(--botao);box-shadow:var(--luz);color:#fff}
body::after{content:"";position:fixed;z-index:18;left:0;right:0;bottom:0;height:110px;background:linear-gradient(transparent,#000 75%);pointer-events:none}
body.digitando #menu,body.digitando::after{display:none}

/* As fotos dos itens ficam soltas, só com uma sombra leve. */
:is(.vit-ft,.av-tile,.dd-fts,.dt-l,.ti-topo) .thumb{box-shadow:none!important;border:0!important;border-radius:0!important;clip-path:none!important;animation:none!important;outline:0!important;background:none!important;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(0,0,0,.25))}
/* v7.1: cores da forma da trade (do seu lado): upgrade roxo, downgrade laranja. */
.f-up{color:var(--c-up)}.f-down{color:var(--c-down)}

/* Janela no meio da tela: .folha (cresce com o conteúdo), .an-fl e .folha-busca (altura
   fixa, a lista rola por dentro) e a do Resumo. Atrás, o véu escuro desfocado. */
.fundo,#rs-fundo{position:fixed;z-index:30;top:0;left:0;right:0;bottom:0;background:#0008;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.folha,.an-fl,.folha-busca,#rs-folha{position:fixed;z-index:31;left:12px;right:12px;top:50%;max-width:372px;max-height:88vh;margin:0 auto;padding:16px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;transform:translateY(-50%);border:1px solid #525862;border-top-color:#727985;border-radius:20px;background:var(--card2);color:var(--fg)}
.an-fl,.folha-busca{display:flex;flex-direction:column;height:88vh;overflow:hidden}
.fo-topo,.an-fl-topo,.fb-topo,.rs-topo{display:flex;flex:none;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
:is(.fo-topo,.an-fl-topo,.fb-topo) b,.rs-topo h4{margin:0;font-size:20px;line-height:26px;font-weight:800}
:is(.fo-topo,.an-fl-topo,.fb-topo,.rs-topo) button{display:grid;place-items:center;flex:none;width:46px;height:46px;padding:0;border:1.5px solid var(--fio);border-radius:50%;background:none;font-size:18px;font-weight:500}
.folha .op{display:block;width:100%;height:46px;padding:0 18px;border:0;border-radius:23px;background:none;box-shadow:inset 0 0 0 1.5px var(--fio);font-size:16px;font-weight:700}
.folha .op.on{background:var(--fundo-roxo);box-shadow:inset 0 0 0 1.5px var(--roxo);color:#fff}
.folha .cancelar{display:none}

/* Diagnóstico. */
#d-folha p{margin:0;padding:10px 0;font-size:var(--fs-2);line-height:1.4;overflow-wrap:anywhere}
#d-folha>p{padding-top:0;color:var(--sub)}
#d-folha .dg-in p{border-bottom:1px solid var(--borda)}
#d-folha .dg-in p:empty{display:none}
#diag-hold{white-space:pre-wrap}
#diag-hold-btn{margin:12px 0}
textarea{width:100%;height:240px;margin-top:8px;font:12px/1.4 ui-monospace,Menlo,monospace;background:var(--card);color:var(--fg);border:1px solid var(--borda);border-radius:var(--r-peca);padding:10px}
.motivo{display:flex;gap:10px;align-items:center;font-size:var(--fs-3)}
`;

// Vem DEPOIS de todo o CSS dos módulos: letras do G1 e o Perfil em mosaico (a tela Itens
// ainda usa este miolo).
const CSS_G1 = `
.gx{font-weight:800;letter-spacing:-.01em;line-height:1;font-variant-numeric:tabular-nums}
.an-parte h2,.al-cab b{font-weight:var(--t-peso)}
/* Rótulos: sem CAIXA ALTA nem espaçamento; cinza pequeno, em letra comum. */
.f-rot,.tf .rp,
.av-tile .n i,.ti-graf small,.ct-c small,.ti-leg small,.ti-bloco h3,.dia-rot,
.aj-eb,.aj-exemplo,.aj-pas{text-transform:none!important;letter-spacing:0!important;font-weight:500}
.f-rot,.tf .rp{font-size:12.5px}
.f-num,.av-barra>b{font-weight:800;letter-spacing:-.01em}
/* ===== Perfil (G1) ===== */
.vit-ft{background:none}
.cs-24{color:var(--sub);white-space:nowrap}
.cs-24.pos{color:var(--pos)}.cs-24.neg{color:var(--neg)}
.cs-rk{color:var(--warn)}
/* ===== Avaliar (G1) ===== */
/* A diferença na barra presa embaixo fica grifada na cor do veredito. */
.av-barra>b{padding:0 6px;border-radius:3px;background:var(--c);color:var(--on-status);font-size:26px;line-height:1.1}

/* ===== v8.30: Perfil em Mosaico (protótipo MP) ===== */
/* Perfil: grade de 2 colunas; tudo na largura toda, menos Resumo e Robux (lado a lado). */
#inv-1.inv.aba{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
#inv-1.inv.aba>*{grid-column:1/-1}
#inv-1.inv.aba>.rs-linha,#inv-1.inv.aba>.rb-card{grid-column:auto}
#inv-1.inv.aba>.rs-linha:not(:has(+.rb-card)),#inv-1.inv.aba>:not(.rs-linha)+.rb-card{grid-column:1/-1}
/* Topo: mosaico (skin com o mesmo tamanho: coluna de 150px e a altura toda do corpo). */
#aba-inv .faixa.pf{gap:6px;padding:7px;border-radius:22px}
#aba-inv .pf-topo{display:flex;align-items:center;gap:8px;min-width:0;min-height:44px;padding:0 0 0 8px}
#aba-inv .pf-hora{flex:none;font-size:12px;font-weight:600;color:var(--sub)}
#aba-inv .pf-topo .pf-atualizar{background:var(--card2)}
#aba-inv .pf-nome{flex:1 1 auto;min-width:0;text-align:center;font-size:19px;font-weight:900;letter-spacing:-.01em;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* O bloco do Value tem a largura do número; "N itens / em hold" fica com o resto. */
#aba-inv .pf-corpo{display:grid;grid-template-columns:150px max-content minmax(0,1fr);grid-template-rows:82px 60px;gap:6px}
#aba-inv .pf-palco{grid-row:1/3;border-radius:16px;background:radial-gradient(60% 50% at 50% 100%,rgba(255,255,255,.08),transparent 70%),var(--card2)}
#aba-inv .pf-brap,#aba-inv .pf-bval,#aba-inv .pf-pe{display:flex;flex-direction:column;justify-content:center;gap:1px;min-width:0;padding:0 12px;border-radius:16px;background:var(--card2)}
#aba-inv .pf-brap{grid-column:2/4;padding:0 14px}
#aba-inv .pf-pe{padding:0 8px 0 10px}
/* RAP: a letra diminui com o tamanho do número, para nunca quebrar nem cortar. */
#aba-inv .pf .f-num{line-height:1.05;white-space:nowrap}
#aba-inv .pf .f-num.pf-rap{font-size:32px;color:var(--rap)}
#aba-inv .pf .pf-rap.r2{font-size:28px}
#aba-inv .pf .pf-rap.r3{font-size:24px}
#aba-inv .pf .pf-rap.r4{font-size:20px}
#aba-inv .pf .f-num.pf-val{font-size:17px;letter-spacing:-.02em}
#aba-inv .pf-pe .f-rot{font-size:12px;font-weight:700}
#aba-inv .pf-hold{display:inline-flex;flex-wrap:wrap;align-items:center;gap:3px;color:var(--hold);font-size:11px;font-weight:800;white-space:nowrap}
#aba-inv .pf-hold svg{width:14px;height:14px}
/* Value de 100 mil para cima: 3 faixas na largura toda (a mesma altura para a skin). */
#aba-inv .pf-gd{grid-template-columns:150px minmax(0,1fr);grid-template-rows:70px 33px 33px}
#aba-inv .pf-gd .pf-palco{grid-row:1/4}
#aba-inv .pf-gd .pf-brap{grid-column:2}
#aba-inv .pf-gd :is(.f-rot,.f-var){line-height:1.2}
#aba-inv .pf-gd :is(.pf-bval,.pf-pe){flex-direction:row;align-items:center;justify-content:space-between;gap:6px;padding:0 12px 0 14px;border-radius:12px}
/* Resumo e Robux: dois blocos de 64px. */
#inv-1>.rs-linha,#inv-1>.rb-card{min-height:64px;margin:0;padding:10px 12px;border-radius:18px;border:1px solid var(--borda);border-bottom-width:1px;background:var(--card)}
#inv-1>.rs-linha{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto auto;align-content:center;column-gap:10px;row-gap:3px}
#inv-1>.rs-linha .rs-ico{grid-row:1/3;align-self:center;width:34px;height:34px;border-radius:50%;background:var(--rap)}
#inv-1>.rs-linha .rs-ico svg{width:18px;height:18px;stroke:var(--on-status);stroke-width:3}
#inv-1>.rs-linha .rs-ico+span{grid-column:2;grid-row:1;align-self:end;font-size:14px;font-weight:800;color:var(--fg)}
#inv-1>.rs-linha .rs-ico+span:has(+.rs-seta){grid-row:1/3;align-self:center}
#inv-1>.rs-linha .rs-pill{grid-column:2;grid-row:2;justify-self:start;align-self:start;margin:0}
#inv-1>.rs-linha .rs-seta{grid-column:3;grid-row:1/3;align-self:center;margin:0;font-size:22px}
#inv-1>.rb-card{gap:8px}
#inv-1>.rb-card .rb-t{flex-direction:column;align-items:flex-start;justify-content:center;gap:2px}
#inv-1>.rb-card .sp-k{font-size:11px;font-weight:700}
#inv-1>.rb-card .rb-n{font-size:22px}
#inv-1>.rb-card input{width:100%;min-width:0}
/* Revisão do mosaico: o Robux (spam.js) ganhou ícone e, editando, campo + Cancelar + Salvar;
   na meia largura não cabe. Lado a lado sem o ícone; editando, Resumo e Robux na linha toda. */
#inv-1>.rs-linha+.rb-card:not(:has(input))>.sp-ic{display:none}
#inv-1.inv.aba>.rb-card:has(input),#inv-1.inv.aba>.rs-linha:has(+.rb-card input){grid-column:1/-1}
/* Ordem e o botão dos avisos. */
#aba-inv .inv-barra{display:flex;align-items:center;gap:8px}
#aba-inv .inv-ord{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;min-width:0}
#aba-inv .f-alerta{flex:none;margin-left:auto;display:inline-flex;align-items:center;gap:6px;height:46px;padding:0 13px 0 10px;border:1.5px solid var(--fio);border-radius:23px;background:none;font-size:14px;font-weight:700;line-height:1.2}
/* Cartões dos itens: bloco com a foto num quadro grande e os números em mini-blocos. */
#aba-inv .inv-lista .item.vit{gap:4px;padding:4px;border-radius:16px}
#aba-inv .inv-lista .item.vit.up{background-color:var(--card);border-color:var(--pos);box-shadow:inset 0 0 0 1px var(--pos)}
#aba-inv .vit-ft{border-radius:12px;background:radial-gradient(70% 65% at 50% 45%,rgba(255,255,255,.12),transparent 72%),var(--card2)}
#aba-inv .vit-tags .s1{box-shadow:0 0 0 2px var(--card2)}
#aba-inv .vit-24{border-radius:7px;background:var(--bg);box-shadow:none;font-weight:800}
#aba-inv .vit-24.pos{background:var(--pos);color:var(--on-status)}
#aba-inv .vit-24.neg{background:var(--neg);color:var(--on-status)}
#aba-inv .vit-ft .vit-up{border-radius:7px;background:var(--pos);color:var(--on-status);box-shadow:none;font-weight:800}
#aba-inv .vit-in{gap:0;padding:2px 0 0}
#aba-inv .vit .nome{padding:0 4px;font-size:12px;font-weight:800}
#aba-inv .vit .dt{padding:1px 4px 0;font-size:10.5px;font-weight:700}
#aba-inv .vit-rap{margin:4px 0 0;padding:0 4px;border-radius:6px;font-size:18px}
#aba-inv .vit-tb{gap:3px;margin-top:6px;border-top:0}
#aba-inv .vit-in .tf,#aba-inv .vit-tb .li-vd,#aba-inv .vit-tb .li-b{padding:4px 6px;border:0;border-radius:9px;background:var(--card2)}
#aba-inv .vit-in>.li-v{margin-top:3px;border-top:0}
#aba-inv .vit-in .tf .rp{font-size:10px;font-weight:700}
#aba-inv .vit-in .tf .num{font-size:11.5px;font-weight:900}
#aba-inv .vit-in>.vit-ch:not(:empty),#aba-inv .vit-in>.vit-cs:not(:empty){padding:3px 4px 0;border-top:0;font-size:10.5px;font-weight:800}
#aba-inv .cs-rk{color:var(--neg)}
/* ===== Correções dos prints (17/12) ===== */
/* Robux para trade ao lado do Resumo: rótulo em cima, número embaixo e, à direita, um
   lápis de 44px no lugar da palavra "Editar" (que cortava o número). */
#inv-1>.rs-linha+.rb-card:not(:has(input)){display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;align-content:center;column-gap:6px;row-gap:2px}
#inv-1>.rs-linha+.rb-card:not(:has(input))>.rb-t{display:contents}
#inv-1>.rs-linha+.rb-card:not(:has(input)) .sp-k{grid-column:1;grid-row:1;align-self:end;overflow:hidden;text-overflow:ellipsis}
#inv-1>.rs-linha+.rb-card:not(:has(input)) .rb-n{grid-column:1;grid-row:2;min-width:0;font-size:19px;overflow:hidden;text-overflow:ellipsis}
#inv-1>.rs-linha+.rb-card:not(:has(input))>button{grid-column:2;grid-row:1/3;align-self:center;display:grid;place-items:center;width:44px;height:44px;min-height:44px;margin:-4px -6px -4px 0;padding:0;border:0;border-radius:14px;background:var(--card2);box-shadow:none;color:var(--fg)}
/* Cartões dos itens: Vendas e Best um embaixo do outro (rótulo à esquerda, número à
   direita), sem nada sair do cartão. */
#aba-inv .vit-in{flex:1 1 auto}
#aba-inv .vit-rap{margin-bottom:6px}
#aba-inv .vit-tb{grid-template-columns:minmax(0,1fr);margin-top:0}
#aba-inv .vit-tb .tf{flex-direction:row;justify-content:space-between;align-items:baseline;gap:3px;padding:4px 5px}
#aba-inv .vit-tb .tf .rp{flex:none}
#aba-inv .vit-tb .tf .num{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:11px}
/* Item de 1 milhão ou mais: "1.234.567" inteiro no cartão. */
#aba-inv .vit-mi .vit-rap{font-size:15px}
#aba-inv .vit-mi .vit-in .tf .num{font-size:10px;letter-spacing:-.02em}
`;

module.exports = { CSS_BASE, CSS_G1 };
