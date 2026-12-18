// Painel: CSS base e CSS G1. Parte de html.js (v8.3.6).
const temas = require('temas');

// v7.1: seletor do tema escuro (as cores de upgrade/downgrade ficam mais claras nele).
// v8.14.0: só existe o Dark Aero.
const temasEscuros = '[data-tema=darkaero],[data-tema=oled]';

// Paleta v4 (aprovada no protótipo L), agora em temas. Os nomes antigos (--cab,
// --linha, --link, --rotulo) ficam como apelidos para nada sem cor escapar.
const CSS_BASE = `
${temas.css()}
*{box-sizing:border-box}
html{background:var(--bg);-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;color:var(--fg);font:16px/1.4 var(--f-ui);font-variant-numeric:tabular-nums;
  background:var(--body-fundo);
  padding:max(14px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(96px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
button{font:inherit;color:inherit}
.app{display:flex;flex-direction:column;gap:22px}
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

.topo{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
h1{margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-stretch:var(--t-largura,100%);font-size:var(--t-tam);font-weight:var(--t-peso);line-height:1.1;letter-spacing:-.02em;text-shadow:var(--t-sombra)}
.user{color:var(--sub);font-size:15px}
.meta{margin:4px 0 0;color:var(--sub);font-size:var(--fs-2)}
/* v7.9: aviso de erro na cor do texto (o laranja ficou só para risco e hold). */
.aviso{margin:0;color:var(--fg);font-size:14px;font-weight:600;line-height:1.4}

.seg{display:flex;padding:3px;border-radius:var(--r-peca);background:var(--card2)}
.seg button{flex:1;min-height:44px;padding:9px 4px;border:0;border-radius:calc(var(--r-peca) - 3px);background:none;color:var(--sub);font-size:var(--fs-3);font-weight:600}
.seg button.on{background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.seg.abas button{font-size:var(--fs-2)}
.seg.abas button.on{background:var(--acc-fundo);color:var(--on-acc);box-shadow:none}
.seg.peq button,.seg.mini button{font-size:var(--fs-2);padding:7px 4px}
.seg.mini button{min-height:44px}

.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{padding:7px 13px;border:1px solid var(--borda);border-radius:var(--r-pilula);background:var(--card);color:var(--fg);font-size:var(--fs-2);font-weight:500;-webkit-user-select:none;user-select:none}
.chip.on{color:var(--on-acc);background:var(--acc-fundo);border-color:var(--acc)}
.chip.filtro{border-style:dashed}
.chip.filtro.on{border-style:solid;background:var(--neg-bg);border-color:var(--neg);color:var(--neg)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 18px;border-radius:var(--r-pilula);border:0;background:var(--acc-fundo);color:var(--on-acc);font-size:var(--fs-3);font-weight:700}
.btn.sec{background:var(--card);color:var(--acc-t);border:1px solid var(--borda)}
.btn:active,.chip:active{background:var(--acc-press);color:var(--on-acc)}
.btn:disabled{opacity:.45}

.faixa{padding:14px 16px 12px;border-radius:18px;background:var(--heroi);color:var(--on-heroi);border:1px solid var(--heroi-borda);box-shadow:var(--sombra);display:flex;flex-direction:column;gap:12px}
.f-tot{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.f-col{display:flex;flex-direction:column;gap:3px;min-width:0}
.f-col+.f-col{padding-left:14px;border-left:1px solid var(--heroi-linha)}
.f-rot{font-size:12px;font-weight:600;opacity:.8}
.f-var.f-sobe{color:var(--pos)}.f-var.f-desce{color:var(--neg)}
.f-num{font-size:30px;font-weight:800;line-height:1.1;letter-spacing:-.02em}
.f-var{font-size:13px;font-weight:600;opacity:.92}
.f-var.f-sem{font-weight:500;opacity:.7}
#aba-inv .pf-brap .f-var.f-sem{display:none}
.f-pe{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--heroi-linha)}
.f-dir{display:flex;align-items:center;gap:8px}
.f-info{font-size:13px;opacity:.85}
.f-alerta{flex:none;width:18px;height:18px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:var(--heroi-aviso);font-size:11px;font-weight:700;line-height:18px;text-align:center}
.f-aviso{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.12);font-size:13px;line-height:1.35}
.f-aviso p{margin:0}
.ferramentas{display:flex;flex-direction:column;gap:10px}

.secao{display:flex;flex-direction:column;gap:10px}
.secao>h2,details.bloco>summary{display:flex;align-items:center;gap:8px;margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-size:var(--fs-5);font-weight:var(--t-peso);line-height:1.2;letter-spacing:-.01em}
.cont{min-width:24px;padding:3px 8px;border-radius:var(--r-pilula);font-size:var(--fs-2);font-weight:600;line-height:1.2;text-align:center;background:var(--card2);color:var(--sub)}
.cont:empty{display:none}
.cont.neg{background:var(--neg-bg);color:var(--neg)}
.cont.warn{background:var(--warn-bg);color:var(--warn)}
.cont.pos{background:var(--pos-bg);color:var(--pos)}

.grupo{margin:0;padding:0;list-style:none;border-radius:var(--r-card);background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.grupo>li+li{border-top:1px solid var(--borda)}
.grupo li{display:flex;gap:12px;align-items:flex-start;padding:13px 16px;font-size:var(--fs-3)}
.grupo li.sub{display:block}
.grupo b{font-weight:600}
.txt{min-width:0}
.marca{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:var(--card2);color:var(--sub)}
.marca.neg{background:var(--neg-bg);color:var(--neg)}
.marca.warn{background:var(--warn-bg);color:var(--warn)}
.marca.pos{background:var(--pos-bg);color:var(--pos)}
.vazio{margin:0;padding:14px 16px;border-radius:var(--r-card);background:var(--card);color:var(--sub);font-size:var(--fs-3)}
.nota{margin:0;font-size:var(--fs-2);color:var(--sub)}

input[type=search]{width:100%;font:inherit;padding:12px 14px;border:1px solid var(--borda);border-radius:var(--r-peca);background:var(--card);color:var(--fg);-webkit-appearance:none}
input[type=search]::placeholder{color:var(--sub)}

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
.det .tags{display:flex;flex-wrap:wrap;gap:4px;max-width:100%}
.item-num{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px;text-align:right;white-space:nowrap}
.item-num .v{font-size:18px;font-weight:700;line-height:1}
.item-num .r{font-size:16px;font-weight:600;line-height:1;color:var(--rap)}
.item-num .b{font-size:14px;font-weight:600;line-height:1;color:var(--fg)}
.item-num small{margin-right:5px;font-size:13px;font-weight:500;color:var(--sub)}
.item-num .v small.tag{margin:0 0 0 5px}

/* v7.5: Perfil (protótipos A1 e D2). O topo é uma .faixa (cada tema pinta como
   pinta o herói). v7.5.2 (protótipo I1): os itens voltam à Vitrine de 2
   colunas, cada cartão um .grupo (cada tema pinta como pinta os cartões). */
.inv.aba{gap:14px}
/* v7.5.2 (protótipo T3, skin solta): sem caixa atrás da skin, só um brilho
   leve e elíptico no chão. Coluna da skin com 150px. */
/* v8.10.3 (protótipo H1): em cima a linha nome + Trocar + ↻ (largura toda);
   embaixo a skin à esquerda e os números à direita. A altura do corpo vem dos
   números; a skin preenche essa altura, presa embaixo, com 108% (corta só uma
   faixa fina do vazio de cima, sem pegar chapéu, halo ou acessório largo). */
.faixa.pf{gap:8px;padding-top:16px;position:relative}
.pf-corpo{display:grid;grid-template-columns:150px minmax(0,1fr);gap:12px;align-items:stretch}
.pf-palco{position:relative;overflow:hidden;min-width:0;min-height:96px}
/* v8.10.5: mais "teto" acima do chapéu (pedido dele): a skin ocupa 100% da altura,
   presa embaixo, então aparece a folga de cima da própria imagem. */
.pf-corpo .pf-skin{position:absolute;bottom:0;left:50%;width:auto;max-width:none;height:100%;transform:translateX(-50%)}
.pf-corpo .pf-sem{position:absolute;top:0;left:0;right:0;bottom:0;width:auto;aspect-ratio:auto}
.pf-palco::before{content:"";position:absolute;left:8%;right:8%;bottom:2px;height:26px;border-radius:50%;pointer-events:none;
  background:radial-gradient(closest-side,rgba(255,255,255,.16),transparent)}
/* A imagem da skin é quadrada (420x420). Base; no Perfil vale o .pf-corpo acima. */
.pf-skin{position:relative;display:block;width:100%;height:auto;max-width:100%;aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 8px 10px rgba(0,0,0,.3))}
/* Sem skin: a inicial no meio de um quadrado do mesmo tamanho. */
.pf-sem{position:relative;display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:1;font-size:44px;font-weight:800;opacity:.45}
/* v8.10.2/v8.10.3: é esta coluna (RAP, Value, rodapé) que define a altura do corpo. */
.pf-info{display:flex;flex-direction:column;justify-content:flex-end;gap:6px;min-width:0}
.pf-nome{max-width:100%;font-size:19px;font-weight:800;letter-spacing:-.01em;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* v8.7.1: o ↻ (Perfil e Anúncios, classe .mais) é um quadrado/círculo fixo com o
   símbolo bem no centro em TODOS os temas. O visual (borda, fundo, cantos) é só um
   ponto de partida que cada tema troca; a geometria usa !important para vencer o
   padding/line-height/fonte que alguns temas e o botão padrão do iPhone põem. */
/* v8.13.0 (GL-1): ícone do Robux (hexágono) no lugar de "R$"; acompanha a cor e o tamanho do texto. */
.rbx{display:inline-block;width:1.05em;height:1.05em;vertical-align:-.16em;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}
.mais{border:1px solid var(--borda);border-radius:50%;background:var(--card);color:var(--fg);cursor:pointer;-webkit-tap-highlight-color:transparent}
button.mais,.an-status button.mais,.pf-linha button.mais{display:inline-flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;flex:none!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;max-width:44px!important;max-height:44px!important;margin:0!important;padding:0!important;font-family:inherit!important;font-size:20px!important;font-weight:600!important;line-height:1!important;letter-spacing:0!important;text-indent:0!important;text-align:center!important;white-space:nowrap!important;overflow:visible!important;-webkit-appearance:none;appearance:none}
.mais:disabled{opacity:.6}
.mais.buscando{animation:maisGira .9s linear infinite}
@keyframes maisGira{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.mais.buscando{animation:none}}
.pf-linha{display:flex;align-items:center;gap:8px;max-width:100%;min-width:0}
.pf-linha .pf-nome{flex:0 1 auto;min-width:0}
/* v8.10.3: o nome ocupa o que sobra e corta com reticências; Trocar e ↻ não encolhem. */
/* v8.19.1: o ↻ (44px) sai do fluxo e fica no canto de cima à direita, centrado na linha do nome
   (topo do cartão 16px = recuo lateral; nome 19px x 1.15; centro do nome = 16 + 11 = 27px, botão: top 5px).
   Assim o botão não segura a altura do cartão. padding-left 44px: nome depois do X do Scriptable. */
.pf-topo{min-height:0;padding-left:56px;padding-right:56px}
.faixa.pf .pf-topo .pf-atualizar{position:absolute;top:5px;right:12px}
.pf-topo .pf-nome{flex:1 1 auto}
.faixa.pf .pf-topo .pf-hora{position:absolute;top:5px;left:12px;height:44px;display:flex;align-items:center;font-size:12px;font-weight:600;color:var(--sub)}
.pf-aviso{margin:0 0 8px}
.pf-num{display:flex;flex-direction:column;gap:1px;min-width:0}
/* v7.5.1: o RAP é o número grande (em cima); o Value vem embaixo, menor. */
.pf .f-num{font-size:28px;line-height:1.05;overflow-wrap:anywhere}
.pf .f-num.pf-val{font-size:21px}
.pf-pe{padding-top:7px;border-top:1px solid var(--heroi-linha);font-size:12.5px;font-weight:600;opacity:.92}
/* v8.8.0: toque de no mínimo 44 px (Por RAP / Por value). */
.chip.inv-o{min-height:44px}
/* v8.8.0: hold é sempre lilás (--rap, a cor do cadeado), sem amarelo. */
.pf-hold{color:var(--hold)}

.inv-barra{display:flex;align-items:center;gap:10px}
/* v7.5.6: a Ordem são 2 botões na tela, "Por RAP" e "Por value". O ativo fica
   aceso (.chip.on de cada tema) e mostra a seta: ↓ maior primeiro, ↑ menor. */
.inv-ord{display:flex;gap:8px;min-width:0}
.chip.inv-o{display:inline-flex;align-items:center;gap:5px;padding:9px 14px;font-weight:600;white-space:nowrap}
.chip.inv-o.on{font-weight:800}
.chip.inv-o .o-seta{font-weight:800}
/* v7.9 (auditoria PF-1): o "!" laranja virou ícone + palavra, em cinza (aviso
   informativo: dados guardados, fonte que não respondeu; não é risco). */
.inv-barra .f-alerta{flex:none;margin-left:auto;display:inline-flex;align-items:center;gap:6px;width:auto;height:auto;min-height:44px;padding:5px 12px 5px 7px;border:1px solid var(--borda);border-radius:999px;background:none;color:var(--sub);font-size:13px;font-weight:600;line-height:1.2;text-align:left}
.inv-avisos{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:12px;background:var(--card2);color:var(--fg);font-size:13px;line-height:1.35}
.inv-avisos p{margin:0}

/* v8.9.0 (protótipo M1): grade de 3 colunas (~114 px no iPhone). Foto
   quadrada com o cadeado/alerta em cima à esquerda e a variação de 24 h embaixo
   à direita; nome; RAP grande; Vendas | Best em duas mini-colunas com linha
   fina; Value só quando existe; "libera em"/"tem há"; risco. Números tabulares. */
.inv-lista{display:flex;align-items:flex-start;gap:8px;font-variant-numeric:tabular-nums}
/* v8.18.4: mosaico (masonry): 3 colunas flex independentes; cada cartão com a sua altura. */
.inv-col{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:8px}
.inv-lista .item.vit{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:0;text-align:left;min-width:0;min-height:44px}
.inv-lista .item.vit:active{background:var(--card)}
/* A foto do Roblox tem sobra em volta: um pouco de zoom para o item encher o quadro. */
.vit-ft{position:relative;display:block;aspect-ratio:1;padding:0;overflow:hidden;background:radial-gradient(75% 70% at 50% 45%,rgba(255,255,255,.16),transparent 72%),var(--card2)}
.vit-ft .thumb{width:100%;height:100%;border-radius:0;background:none;object-fit:contain;transform:scale(1.12)}
.vit.h .vit-ft .thumb{opacity:.5;filter:saturate(.45)}
.vit-tags{position:absolute;left:4px;top:4px;right:4px;z-index:1;display:flex;flex-wrap:wrap;gap:4px}
.vit-tags .tags{display:contents}
.vit-tags .tag{white-space:normal;border-radius:10px}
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
:root{--realce:rgba(0,0,0,.06)}
${temasEscuros}{--realce:rgba(255,255,255,.09)}
.inv-lista[data-campo=rap] .li-r,.inv-lista[data-campo=value] .li-v{background:var(--realce)}
@media (prefers-reduced-motion: no-preference){
  .inv-lista.pisca[data-campo=rap] .li-r,.inv-lista.pisca[data-campo=value] .li-v{animation:thRealce .6s ease-out}
}
@keyframes thRealce{0%{filter:brightness(1.6)}100%{filter:none}}
${temasEscuros}{--best:#c084fc}

/* v7.0: barra de navegação presa embaixo. O .seg.abas de dentro é o mesmo de
   antes, então cada tema continua pintando o botão da tela atual. */
:root{--barra-h:68px}
.barra{position:fixed;left:0;right:0;bottom:0;z-index:20;padding:6px max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));background-color:var(--bg);background-image:linear-gradient(var(--folha),var(--folha));border-top:1px solid var(--borda);box-shadow:0 -4px 18px rgba(0,0,0,.12)}
.barra .seg.abas{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:2px;padding:3px}
.barra .seg.abas button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;padding:7px 2px 6px;font-size:12px;font-weight:700;line-height:1.1;letter-spacing:0;color:var(--sub);-webkit-tap-highlight-color:transparent}
.barra .seg.abas button svg{display:block;width:24px;height:24px;fill:currentColor}
.barra .seg.abas button.on{color:var(--on-acc)}
.fundo{z-index:30}
.folha,.an-fl,.folha-busca{z-index:31}

/* v7.1 (protótipo de ajustes, opção A): as fotos dos itens ficam soltas, só com
   uma sombra leve. Os temas põem moldura, recorte e animação na miniatura
   pequena (.thumb); nas fotos grandes das telas novas isso sai. */
:is(.vit-ft,.an-fts,.av-tile,.dd-fts,.dt-l,.ti-topo) .thumb{box-shadow:none!important;border:0!important;border-radius:0!important;clip-path:none!important;animation:none!important;outline:0!important;background:none!important;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(0,0,0,.25))}
/* v7.1: cores da forma da trade (do seu lado): upgrade roxo, downgrade laranja. */
${temasEscuros}{--c-up:#b794ff;--c-down:#ff9f5a}
.f-up{color:var(--c-up)}.f-down{color:var(--c-down)}

/* v7.0: menu "Mais" em blocos grandes + Diagnóstico. */
.blocos{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px}
.folha .blocos button{display:flex;flex-direction:column;align-items:flex-start;gap:6px;width:auto;min-height:104px;padding:14px 13px;border:0;border-radius:var(--r-card,16px);background:var(--card2);color:var(--fg);text-align:left;font-size:15px;-webkit-tap-highlight-color:transparent}
.folha .blocos button:active{background:var(--borda)}
.blocos .ic{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--acc-fundo);color:var(--on-acc);font-size:18px;font-weight:700;box-shadow:var(--btn-sombra,none)}
.blocos .ic .ic-s{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
/* v7.9 (MA-1): o Diagnóstico é uma linha pequena no fim (ferramenta de suporte). */
.folha .op.dg-op{padding:12px 16px;font-size:14px;font-weight:600;color:var(--sub)}
.blocos b{font-size:16px;font-weight:800;line-height:1.2}
.blocos small{font-size:12.5px;font-weight:500;color:var(--sub);line-height:1.25}
.folha .blocos button.lg{grid-column:1/-1;flex-direction:row;align-items:center;gap:12px;min-height:0}
.blocos .lg .ic{background:var(--card);color:var(--sub);box-shadow:none}
/* v7.8: bloco "Alvos" (ícone da mira com a cor de destaque, como os de cima). */
.blocos .lg.al .ic{background:var(--acc-fundo);color:var(--on-acc);box-shadow:var(--btn-sombra,none)}
.blocos .ic .mira{width:24px;height:24px}
.blocos .lg span:last-child{display:flex;flex-direction:column;gap:2px}
.folha.dg{top:max(12px,env(safe-area-inset-top))}
.dg-in{padding:12px 16px;font-size:var(--fs-2);color:var(--sub);text-align:left}
.folha .dg-in p{margin:0 0 8px;padding:0;border:0;text-align:left;font-size:var(--fs-2);overflow-wrap:anywhere}

details.bloco>summary{list-style:none;padding:2px 0;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
details.bloco>summary::-webkit-details-marker{display:none}
details.bloco>summary::after{content:"\\203A";margin-left:auto;font-size:26px;font-weight:400;line-height:1;color:var(--sub);transition:transform .15s}
details.bloco[open]>summary::after{transform:rotate(90deg)}
details.bloco>.dentro{margin-top:10px;display:flex;flex-direction:column;gap:10px}

textarea{width:100%;height:240px;margin-top:8px;font:12px/1.4 ui-monospace,Menlo,monospace;background:var(--card);color:var(--fg);border:1px solid var(--borda);border-radius:var(--r-peca);padding:10px}
footer{color:var(--sub);font-size:var(--fs-2);text-align:center}

.fundo{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.4)}
.folha{position:fixed;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));background:var(--folha);border:1px solid var(--card-borda);border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.25)}
.folha p{margin:0;padding:14px 16px;text-align:center;font-size:var(--fs-2);color:var(--sub);border-bottom:1px solid var(--borda)}
.folha a,.folha button{display:block;width:100%;padding:16px;text-align:center;font:inherit;font-size:var(--fs-4);font-weight:500;color:var(--acc-t);text-decoration:none;background:none;border:0;border-bottom:1px solid var(--borda)}
.folha .cancelar{font-weight:700;border-bottom:0}
.folha{max-height:85vh;overflow-y:auto}
.folha-bloco{padding:12px 16px;border-bottom:1px solid var(--borda);display:flex;flex-direction:column;gap:8px;text-align:left}
.folha-bloco h3{margin:0;font-size:var(--fs-1);font-weight:700;color:var(--sub)}
.motivo{display:flex;gap:10px;align-items:center;font-size:var(--fs-3)}

.av{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:var(--on-acc);background:var(--acc-fundo)}
.esq{height:56px;border-radius:14px;background:var(--card)}
.esq.alto{height:118px;border-radius:18px;background:var(--heroi);opacity:.35}
.folha .op{display:block;width:100%;padding:16px;text-align:center;font:inherit;font-size:var(--fs-4);font-weight:500;color:var(--acc-t);background:none;border:0;border-bottom:1px solid var(--borda)}
.folha .op.perigo{color:var(--neg)}
.folha .op:disabled{color:var(--sub)}
.folha .op small{font-size:var(--fs-2);font-weight:500}
#diag-hold{white-space:pre-wrap;overflow-wrap:anywhere}
`;

// v8.0 (redesign G1, escolhido em 02/12): a letra larga do Grifo (Archivo a 125%),
// linhas finas, o número decisivo grifado e, sem rótulos cinza em CAIXA ALTA,
// cada anúncio, item e seção numa peça com vão e um degrau neutro embaixo.
// Vem DEPOIS de todo o CSS dos módulos. Só usa as variáveis dos temas: cada um
// dos 21 continua pintando as peças do seu jeito (cor, cantos, moldura); o G1
// acrescenta o degrau, a tipografia e o grifo.
const PECAS = '.grupo,.an-grupo,.faixa,.av-proposta,.veredito,.dia-card,.dia-lucro,p.vazio,.folha .blocos button,.ti-nums,.ti-graf,.ti-lst,.ti-bloco,.an-cl,.dia-tr,.dia-placar,.rs-tile,.pl-eq,.pl-meta';
const CSS_G1 = `
/* Degrau: a cor da borda do tema (neutra em todos); no OLED, o cinza do G1. */
:root,[data-tema]{--degrau:var(--borda)}
:is(${PECAS}){border-bottom-width:4px!important;border-bottom-style:solid!important;border-bottom-color:var(--degrau)!important}
/* Grifo: .gx = letra larga; .mk = o marca-texto (fundo na cor do sinal, letra no
   contraste do tema). Sem classe de cor, o grifo é neutro (texto sobre fundo). */
.gx{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;letter-spacing:-.01em;line-height:1;font-variant-numeric:tabular-nums}
.mk{display:inline-block;padding:0 6px;border-radius:var(--r-grifo);background:var(--mk,var(--fg));color:var(--mk-fg,var(--bg));-webkit-box-decoration-break:clone;box-decoration-break:clone}
.mk.pos{--mk:var(--pos);--mk-fg:var(--on-status)}
.mk.neg{--mk:var(--neg);--mk-fg:var(--on-status)}
.mk.warn{--mk:var(--warn);--mk-fg:var(--on-status)}
.mk.rap{--mk:var(--rap);--mk-fg:var(--on-status)}
.mk.c{--mk:var(--c);--mk-fg:var(--on-status)}
/* Títulos de parte na letra do título do tema (Archivo larga nos temas sem fonte própria). */
.secao>h2,details.bloco>summary,.an-parte h2,.al-cab b{font-stretch:var(--t-largura,100%);font-weight:var(--t-peso)}
/* Rótulos: sem CAIXA ALTA nem espaçamento; cinza pequeno, em letra comum. */
.f-rot,.tf .rp,.folha-bloco h3,.an-tb>div>span,.an-l3-h small,.an-cl-h,.an-ci .n i,.an-of small,
.av-tile .n i,.av-rapt .rot,.ti-nums small,.ti-graf small,.ct-c small,.ti-leg small,.ti-bloco h3,.dia-rot,.dia-heroi .rot small,
.aj-eb,.aj-exemplo,.aj-pas{text-transform:none!important;letter-spacing:0!important;font-weight:500}
.f-rot,.tf .rp,.an-cl-h,.an-ci .n i,.an-of small{font-size:12.5px}
/* Números grandes na letra larga. */
.f-num,.av-lado h3 b,.av-barra>b,.an-l3-h b,.an-of b{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;letter-spacing:-.01em}
/* Barra de baixo (G1): linha fina em cima, sem sombra; o nome da tela na letra
   do Grifo. Cada tema continua pintando a tela atual; no OLED (o tema do G1) o
   nome da tela atual fica grifado em lilás. */
.barra{box-shadow:none}
.barra .seg.abas button{font-family:var(--f-grifo);font-weight:600;letter-spacing:0}
.barra .seg.abas button .lb{padding:1px 5px;border-radius:var(--r-grifo)}
/* ===== Perfil (G1) ===== */
.inv.aba{gap:12px}
/* RAP total grifado: lilás no OLED (o G1); nos outros temas, um marca-texto
   na cor do próprio texto do topo (funciona sobre qualquer herói). */
.pf .f-num.pf-rap{font-size:30px}
.pf-mk{padding:0 5px;border-radius:3px;box-shadow:inset 0 -.34em 0 rgba(127,127,127,.28);box-shadow:inset 0 -.34em 0 color-mix(in srgb,currentColor 24%,transparent)}
.pf-pe{border-top-width:1px}
/* Ordem (Por RAP / Por value): abas sublinhadas, sem caixa (vale em todos os temas). */
#aba-inv .inv-ord{gap:18px;padding:0 4px}
#aba-inv .chip.inv-o{padding:0 0 3px;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;clip-path:none!important;animation:none!important;color:var(--sub);font-size:14px;font-weight:600;text-shadow:none}
#aba-inv .chip.inv-o::before,#aba-inv .chip.inv-o::after{content:none!important}
#aba-inv .chip.inv-o.on{color:var(--fg);box-shadow:inset 0 -2px 0 var(--fg)!important}
/* Cada item é uma peça (.grupo); v8.9.0: 3 colunas com vão de 8px (M1). */
.vit-ft{background:none}
/* v8.0: linha do risco (o que era do Plano). v8.9.0: a variação de 24 h foi
   para a foto (.vit-24); o estilo da linha fica na regra do cartão, acima. */
.mk.cs{padding:1px 6px;font-size:12.5px;font-weight:800;white-space:nowrap}
.mk.cs.cs-trav{--mk:var(--hold);--mk-fg:var(--on-hold,var(--on-status))}
.mk.cs.cs-pass{--mk:var(--neg);--mk-fg:var(--on-status)}
.mk.cs.cs-desc{--mk:var(--rap);--mk-fg:var(--on-status)}
.mk.cs.cs-junt{--mk:var(--pos);--mk-fg:var(--on-status)}
/* Segurar: na cor do texto (grifo neutro). */
.mk.cs.cs-sg{--mk:var(--fg);--mk-fg:var(--bg)}
.cs-24{color:var(--sub);white-space:nowrap}
.cs-24.pos{color:var(--pos)}.cs-24.neg{color:var(--neg)}
.cs-rk{color:var(--warn)}
/* ===== Avaliar (G1) ===== */
/* A diferença na barra presa embaixo fica grifada na cor do veredito. */
.av-barra>b{padding:0 6px;border-radius:3px;background:var(--c);color:var(--on-status);font-size:26px;line-height:1.1}
.av-lado h3{font-size:13.5px;font-weight:600}
.av-lado h3 b{font-size:var(--fs-5)}
/* ===== Mais, Ajuda e Diagnóstico (G1) ===== */
#m-folha>p,#c-folha>p{padding:16px 16px 10px;text-align:left;border-bottom:0;color:var(--fg);font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:20px}
/* v8.22 (GL-1): um modelo de folha: colada embaixo, raio 22 em cima, título à esquerda e ✕ redondo de 44px. */
.folha,.an-fl,.folha-busca{left:0;right:0;bottom:0;border:0;border-top:1px solid var(--heroi-borda,var(--borda));border-radius:var(--r-folha) var(--r-folha) 0 0;background:var(--folha);box-shadow:none;padding-bottom:max(12px,env(safe-area-inset-bottom))}
.folha-busca{padding:12px 12px 0}
.an-fl-topo,.fb-topo,.fo-topo{display:flex;justify-content:space-between;align-items:center;padding:12px 12px 4px}
.fb-topo{padding:0 0 4px}
.an-fl-topo b,.fb-topo b,.fo-topo b{font-family:var(--f-grifo,inherit);font-weight:800;font-size:var(--fs-5);color:var(--fg)}
.an-fl-topo button,.fb-topo button,.folha .fo-x{display:grid;place-items:center;flex:none;width:44px;min-width:44px;height:44px;min-height:44px;padding:0;border-radius:50%;border:1px solid var(--borda);background:var(--card2);color:var(--fg);font-size:18px;font-weight:500}
.folha .cancelar{display:none}
.folha .blocos{gap:12px}
.folha .blocos b{font-family:var(--f-grifo);font-stretch:112%;font-weight:800}
#d-folha>p{text-align:left;font-size:12.5px}
/* v8.26.4 (MA-R1): Diagnóstico com linhas separadas. */
#d-folha .dg-in p{margin:0;padding:10px 0;border-bottom:1px solid var(--borda);color:var(--fg);font-size:var(--fs-2);line-height:1.4}
#d-folha .dg-in p:empty{display:none}
#diag-hold-btn{margin:12px 0;min-height:44px;border:1px solid var(--borda);border-radius:var(--r-pilula);font-size:var(--fs-3)}
#diag-copiar{font-weight:700}
.folha .blocos button.cheio{grid-column:1/-1}
.aj-cab h2,.aj-tl-h b{font-stretch:var(--t-largura,100%)}

/* ===== v8.30: Perfil, barra e menu Mais em Mosaico (protótipo MP/MM, família do Plano P2) ===== */
/* Bloco "ligado" (aba aberta, ordem ativa, Diário): verde cheio no OLED, gradiente verde no Dark Aero. */
:root,[data-tema=oled]{--bloco-on:var(--pos);--on-bloco:var(--on-status);--bloco-ic:var(--pos)}
[data-tema=darkaero]{--bloco-on:var(--acc-fundo);--on-bloco:var(--on-acc);--bloco-ic:var(--acc)}
/* Perfil: grade de 2 colunas; tudo na largura toda, menos Resumo e Robux (lado a lado). */
#inv-1.inv.aba{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
#inv-1.inv.aba>*{grid-column:1/-1}
#inv-1.inv.aba>.rs-linha,#inv-1.inv.aba>.rb-card{grid-column:auto}
#inv-1.inv.aba>.rs-linha:not(:has(+.rb-card)),#inv-1.inv.aba>:not(.rs-linha)+.rb-card{grid-column:1/-1}
/* Topo: mosaico (skin com o mesmo tamanho: coluna de 150px e a altura toda do corpo). */
#aba-inv .faixa.pf{gap:6px;padding:7px;border-radius:22px;border-bottom-width:1px!important}
#aba-inv .pf-topo{position:relative;min-height:44px;padding:0 0 0 8px}
#aba-inv .faixa.pf .pf-topo .pf-hora{position:static;height:auto;flex:none}
#aba-inv .faixa.pf .pf-topo .pf-atualizar{position:static;background:var(--card2)}
#aba-inv .pf-topo .pf-nome{flex:1 1 auto;text-align:center;font-weight:900}
#aba-inv .pf-corpo{grid-template-columns:150px minmax(0,1fr) minmax(0,1fr);grid-template-rows:82px 60px;gap:6px}
#aba-inv .pf-palco{grid-row:1/3;border-radius:16px;background:radial-gradient(60% 50% at 50% 100%,rgba(255,255,255,.08),transparent 70%),var(--card2)}
#aba-inv .pf-brap,#aba-inv .pf-bval,#aba-inv .pf-pe{display:flex;flex-direction:column;justify-content:center;gap:1px;min-width:0;margin:0;padding:0 12px;border:0;border-radius:16px;background:var(--card2);opacity:1}
#aba-inv .pf-brap{grid-column:2/4;padding:0 14px}
#aba-inv .faixa.pf.sv .pf-pe{grid-column:2/4}
#aba-inv .pf .f-num.pf-rap{font-size:32px;color:var(--rap)}
#aba-inv .pf-mk{padding:0;box-shadow:none}
#aba-inv .pf .f-num.pf-val{font-size:20px}
#aba-inv .pf-pe .f-rot{font-size:12.5px;font-weight:700}
#aba-inv .pf-hold{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:800;white-space:nowrap}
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
/* Ordem em blocos (o ativo inteiro verde) e o botão dos avisos. */
#aba-inv .inv-barra{gap:8px}
#aba-inv .inv-ord{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0}
#aba-inv .inv-ord .chip.inv-o{justify-content:center;height:44px;min-height:44px;padding:0 12px!important;border:1px solid var(--borda)!important;border-radius:14px!important;background:var(--card)!important;color:var(--sub);font-size:14px;font-weight:800}
#aba-inv .inv-ord .chip.inv-o.on{background:var(--bloco-on)!important;border-color:transparent!important;color:var(--on-bloco);box-shadow:none!important}
#aba-inv .inv-barra .f-alerta{height:44px;padding:0 12px 0 8px;border-radius:14px;background:var(--card);color:var(--fg);font-size:14px;font-weight:800}
#aba-inv .inv-avisos{border-radius:14px;font-weight:600}
/* Cartões dos itens: bloco com a foto num quadro grande e os números em mini-blocos. */
#aba-inv .inv-lista,#aba-inv .inv-col{gap:6px}
#aba-inv .inv-lista .item.vit{gap:4px;padding:4px;border-radius:16px;border-bottom-width:1px!important}
[data-tema=oled] #aba-inv .inv-lista .item.vit{background:var(--card)}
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
/* Barra de baixo: a tela aberta é um bloco cheio. */
#barra .seg.abas{gap:4px;padding:0;border:0;border-radius:0;background:none}
#barra .seg.abas button{min-height:52px;border-radius:14px;font-size:11.5px;font-weight:800}
[data-tema] #barra .seg.abas button.on{background:var(--bloco-on);color:var(--on-bloco)}
[data-tema] #barra .seg.abas button.on .lb{padding:0;background:none;box-shadow:none}
/* Menu Mais: Diário grande (2 linhas) à esquerda; Ajuda e Alvos à direita. */
#m-folha .blocos{grid-template-columns:1.15fr 1fr;grid-auto-rows:76px;gap:6px;padding:4px 12px 0}
#m-folha .blocos button{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;align-content:space-between;gap:4px;min-height:0;margin:0;padding:12px;border:1px solid var(--borda);border-bottom-width:1px!important;border-radius:18px;background:var(--card);color:var(--fg);text-align:left}
#m-folha .blocos button>b{grid-column:1;grid-row:1;align-self:center;font-size:15px;font-weight:900}
#m-folha .blocos button>.ic{grid-column:2;grid-row:1;width:30px;height:30px;box-shadow:none}
#m-folha .blocos button>small{grid-column:1/-1;grid-row:2;font-size:11.5px;font-weight:700}
#m-folha .blocos .m-aj .ic{background:var(--rap);color:var(--on-status)}
#m-folha .blocos .m-al .ic{background:var(--neg);color:var(--on-status)}
#m-folha .blocos .ic .ic-s{width:18px;height:18px;stroke-width:2.8}
#m-folha .blocos .ic .mira{width:20px;height:20px}
#m-folha .blocos>button:first-child{grid-row:span 2}
#m-folha .blocos>button:nth-child(2):last-child{grid-row:span 2}
#m-folha .blocos>button:only-child{grid-column:1/-1;grid-row:auto}
#m-folha .blocos .m-dia{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;background:var(--bloco-on);color:var(--on-bloco);border-color:transparent}
#m-folha .blocos .m-dia .ic{background:var(--on-bloco);color:var(--bloco-ic)}
#m-folha .m-txt{display:flex;flex-direction:column;gap:1px}
#m-folha .m-dia b{font-size:15px;font-weight:900}
#m-folha .m-dia .m-q{font-size:40px;line-height:1}
#m-folha .m-dia .m-q:empty{display:none}
#m-folha .m-dia small{color:inherit;opacity:.75;font-size:11.5px;font-weight:700}
#m-folha .m-tema{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:6px;padding:12px 12px 0}
#m-folha .m-tema .t-rot{margin:0;padding:0 6px 0 4px;border:0;text-align:left;font-family:var(--f-ui);font-size:12.5px;font-weight:700;color:var(--sub)}
#m-folha .t-esc{margin:0;padding:0;gap:6px}
#m-folha .t-esc button{min-height:44px;padding:0;border:1px solid var(--borda);border-radius:14px;background:var(--card);color:var(--sub);font-size:14px;font-weight:800;text-align:center}
#m-folha .t-esc button.on{background:var(--fg);color:var(--bg);border-color:transparent;box-shadow:none}
#m-folha .op.dg-op{display:flex;justify-content:space-between;align-items:center;min-height:44px;margin-top:6px;padding:0 18px;border:0;text-align:left}
#m-folha .op.dg-op::after{content:"\\203A";font-size:20px}
/* ===== Correções dos prints (17/12) ===== */
/* Topo do Perfil: o Value aparece sempre (pedido do dono). Linha de baixo: Value um
   pouco mais estreito, "N itens / em hold" um pouco mais largo, para nada sair do bloco. */
/* v8.29.3: o bloco do Value tem a largura do número (cresce se o value crescer) e o
   "N itens / em hold" fica com o resto, quebrando linha se precisar. */
#aba-inv .pf-corpo{grid-template-columns:150px max-content minmax(0,1fr)}
#aba-inv .pf-hold{flex-wrap:wrap}
#aba-inv .pf-bval,#aba-inv .pf-pe{padding:0 8px 0 10px}
#aba-inv .pf .f-num.pf-val{font-size:17px;letter-spacing:-.02em;white-space:nowrap;overflow:visible}
#aba-inv .pf-bval{padding:0 12px}
#aba-inv .pf-pe .f-rot{font-size:12px}
#aba-inv .pf-hold{gap:3px;font-size:11px}
#aba-inv .pf-hold svg{width:14px;height:14px}
/* Robux para trade ao lado do Resumo: rótulo em cima (largura toda), número e Editar
   embaixo; o botão nunca cobre o rótulo. */
#inv-1>.rs-linha+.rb-card:not(:has(input)){display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;align-content:center;column-gap:6px;row-gap:2px}
#inv-1>.rs-linha+.rb-card:not(:has(input))>.rb-t{display:contents}
#inv-1>.rs-linha+.rb-card:not(:has(input)) .sp-k{grid-column:1/-1;grid-row:1;overflow:hidden;text-overflow:ellipsis}
#inv-1>.rs-linha+.rb-card:not(:has(input)) .rb-n{grid-column:1;grid-row:2;align-self:center;min-width:0;overflow:hidden;text-overflow:ellipsis}
#inv-1>.rs-linha+.rb-card:not(:has(input))>button{grid-column:2;grid-row:2;align-self:center;height:30px;min-height:30px;padding:0 12px}
/* Cartões dos itens: grade de 3 colunas (a página põe a ordem em style.order), os
   cartões da mesma linha com a mesma altura; Vendas e Best um embaixo do outro
   (rótulo à esquerda, número à direita), sem nada sair do cartão. */
#aba-inv .inv-lista{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start;gap:6px}
#aba-inv .inv-col{display:contents}
#aba-inv .vit-in{flex:1 1 auto}
#aba-inv .vit-rap{margin-bottom:6px}
#aba-inv .vit-tb{grid-template-columns:minmax(0,1fr);margin-top:0}
#aba-inv .vit-tb .tf{flex-direction:row;justify-content:space-between;align-items:baseline;gap:4px}
#aba-inv .vit-tb .tf .rp{flex:none}
#aba-inv .vit-tb .tf .num{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:11px}
`;

module.exports = { CSS_BASE, CSS_G1 };
