// Painel: CSS base e CSS G1. Parte de html.js (v8.3.6).
const temas = require('temas');

// v7.1: seletor dos temas escuros (as cores de upgrade/downgrade ficam mais claras neles).
const temasEscuros = temas.TEMAS.filter((t) => t.e === 'dark').map((t) => '[data-tema=' + t.id + ']').join(',');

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
.aba{display:flex;flex-direction:column;gap:22px}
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
.meta{margin:4px 0 0;color:var(--sub);font-size:13px}
/* v7.9: aviso de erro na cor do texto (o laranja ficou só para risco e hold). */
.aviso{margin:0;color:var(--fg);font-size:14px;font-weight:600;line-height:1.4}

.seg{display:flex;padding:3px;border-radius:12px;background:var(--card2)}
.seg button{flex:1;padding:9px 4px;border:0;border-radius:9px;background:none;color:var(--sub);font-size:15px;font-weight:600}
.seg button.on{background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.seg.abas button{font-size:14px}
.seg.abas button.on{background:var(--acc-fundo);color:var(--on-acc);box-shadow:none}
.seg.peq button,.seg.mini button{font-size:14px;padding:7px 4px}
.seg.mini button{min-height:44px}

.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{padding:7px 13px;border:1px solid var(--borda);border-radius:999px;background:var(--card);color:var(--fg);font-size:14px;font-weight:500;-webkit-user-select:none;user-select:none}
.chip.on{color:var(--on-acc);background:var(--acc-fundo);border-color:var(--acc)}
.chip.filtro{border-style:dashed}
.chip.filtro.on{border-style:solid;background:var(--neg-bg);border-color:var(--neg);color:var(--neg)}
.btn{padding:11px 16px;border-radius:12px;border:0;background:var(--acc-fundo);color:var(--on-acc);font-size:15px;font-weight:600}
.btn.sec{background:var(--card);color:var(--acc-t);border:1px solid var(--borda)}
.btn:active,.chip:active{background:var(--acc-press);color:var(--on-acc)}
.btn:disabled{opacity:.45}

.faixa{padding:14px 16px 12px;border-radius:18px;background:var(--heroi);color:var(--on-heroi);border:1px solid var(--heroi-borda);box-shadow:var(--sombra);display:flex;flex-direction:column;gap:12px}
.f-tot{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.f-col{display:flex;flex-direction:column;gap:3px;min-width:0}
.f-col+.f-col{padding-left:14px;border-left:1px solid var(--heroi-linha)}
.f-rot{font-size:12px;font-weight:600;opacity:.8;text-transform:uppercase;letter-spacing:.06em}
.f-num{font-size:30px;font-weight:800;line-height:1.1;letter-spacing:-.02em}
.f-var{font-size:13px;font-weight:600;opacity:.92}
.f-var.vazio{font-weight:500;opacity:.7}
.f-pe{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--heroi-linha)}
.f-dir{display:flex;align-items:center;gap:8px}
.f-info{font-size:13px;opacity:.85}
.f-alerta{flex:none;width:18px;height:18px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:var(--heroi-aviso);font-size:11px;font-weight:700;line-height:18px;text-align:center}
.f-aviso{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.12);font-size:13px;line-height:1.35}
.f-aviso p{margin:0}
.ferramentas{display:flex;flex-direction:column;gap:10px}

.secao{display:flex;flex-direction:column;gap:10px}
.secao>h2,details.bloco>summary{display:flex;align-items:center;gap:8px;margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-size:20px;font-weight:var(--t-peso);line-height:1.2;letter-spacing:-.01em}
.cont{min-width:24px;padding:3px 8px;border-radius:999px;font-size:13px;font-weight:600;line-height:1.2;text-align:center;background:var(--card2);color:var(--sub)}
.cont:empty{display:none}
.cont.neg{background:var(--neg-bg);color:var(--neg)}
.cont.warn{background:var(--warn-bg);color:var(--warn)}
.cont.pos{background:var(--pos-bg);color:var(--pos)}

.grupo{margin:0;padding:0;list-style:none;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.grupo>li+li{border-top:1px solid var(--borda)}
.grupo li{display:flex;gap:12px;align-items:flex-start;padding:13px 16px;font-size:15px}
.grupo li.sub{display:block}
.grupo b{font-weight:600}
.txt{min-width:0}
.marca{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:var(--card2);color:var(--sub)}
.marca.neg{background:var(--neg-bg);color:var(--neg)}
.marca.warn{background:var(--warn-bg);color:var(--warn)}
.marca.pos{background:var(--pos-bg);color:var(--pos)}
.vazio{margin:0;padding:14px 16px;border-radius:16px;background:var(--card);color:var(--sub);font-size:15px}
.nota{margin:0;font-size:13px;color:var(--sub)}

input[type=search]{width:100%;font:inherit;padding:12px 14px;border:1px solid var(--borda);border-radius:12px;background:var(--card);color:var(--fg);-webkit-appearance:none}
input[type=search]::placeholder{color:var(--sub)}

.item{display:flex;align-items:center;gap:12px;padding:12px 16px;-webkit-tap-highlight-color:transparent}
.item:active{background:var(--card2)}
.thumb{flex:none;width:46px;height:46px;border-radius:12px;background:var(--card2);object-fit:cover;display:block}
.item-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.nome{font-size:16px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
.det{font-size:13px;color:var(--sub);display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}
.tag{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;line-height:1.35;white-space:nowrap}
.tag.neg{background:var(--neg-bg);color:var(--neg)}
.tag.warn{background:var(--warn-bg);color:var(--warn)}
.tag.sub{background:var(--card2);color:var(--sub)}
.det .tag{white-space:normal;max-width:100%;border-radius:10px}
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
.faixa.pf{gap:8px}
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
.pf-topo{min-height:44px}
.pf-topo .pf-nome{flex:1 1 auto}
.pf-topo .pf-trocar{flex:none;max-width:none}
.pf-aviso{margin:0 0 8px}
.pf-trocar{font-size:12.5px}
.pf-trocar .av{width:20px;height:20px;font-size:11px}
.pf-num{display:flex;flex-direction:column;gap:1px;min-width:0}
/* v7.5.1: o RAP é o número grande (em cima); o Value vem embaixo, menor. */
.pf .f-num{font-size:28px;line-height:1.05;overflow-wrap:anywhere}
.pf .f-num.pf-val{font-size:21px}
.pf-pe{padding-top:7px;border-top:1px solid var(--heroi-linha);font-size:12.5px;font-weight:600;opacity:.92}
/* v8.8.0: toque de no mínimo 44 px (Por RAP / Por value e Trocar conta). */
.chip.inv-o,.pf-trocar{min-height:44px}
/* v8.8.0: hold é sempre lilás (--rap, a cor do cadeado), sem amarelo. */
.pf-hold{color:var(--rap)}
/* OLED (o tema do Rafael, igual ao protótipo): RAP lilás, 24h verde/rosa. */
[data-tema=oled] .pf .pf-rap{color:var(--rap)}
[data-tema=oled] .pf .f-sobe{color:var(--pos);opacity:1}
[data-tema=oled] .pf .f-desce{color:var(--neg);opacity:1}
[data-tema=oled] .pf-palco::before{background:radial-gradient(closest-side,rgba(255,255,255,.2),transparent)}
/* No Perfil o "Trocar conta" fica no cartão: o chip do cabeçalho some só aqui. */
body:not([data-aba]) .cab .chip-conta,body[data-aba=inv] .cab .chip-conta{display:none}
/* v8.0.2 (H3): nos Anúncios o cabeçalho (título grande) sai; o chip da conta
   fica na linha da busca da própria aba. */
body.an-h3 .cab{display:none}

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
.inv-lista{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;font-variant-numeric:tabular-nums}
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
.vit-in{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:8px 6px 6px;min-width:0}
.vit .nome{max-width:100%;font-size:12.5px;font-weight:600;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vit .dt.oculto{display:block!important;visibility:hidden}
.vit .dt{min-height:15.3px;padding-top:2px;font-size:11px;color:var(--sub);line-height:1.3;white-space:normal;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.vit-rap{align-self:flex-start;max-width:100%;margin-top:4px;padding:0 2px;margin-left:-2px;border-radius:3px;font-family:var(--f-grifo);font-stretch:110%;font-size:18px;font-weight:800;line-height:1.15;color:var(--rap);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* Mini-tabela: a coluna das vendas tem a largura do texto; o Best fica com o resto. */
.vit-tb{display:grid;grid-template-columns:auto minmax(0,1fr);margin-top:6px;border-top:1px solid var(--borda)}
.vit-in .tf{display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0;padding:4px 0;line-height:1.2}
.vit-tb .li-vd{padding-right:6px;border-right:1px solid var(--borda)}
.vit-tb .li-b{padding-left:6px}
.vit-in .tf .rp{font-size:11px;font-weight:500;letter-spacing:0;text-transform:none;color:var(--sub);white-space:nowrap}
.vit-in .tf .num{font-size:11.5px;font-weight:800;color:var(--fg);white-space:nowrap}
.vit-in .tf .num.sem{color:var(--sub);font-weight:600}
.vit-in .tf .num.pos{color:var(--pos)}.vit-in .tf .num.neg{color:var(--neg)}
/* v7.5 (D2): Best roxo e com ▲ só quando está acima do RAP; senão, cinza.
   Número grande (123.456 ▲): a seta pode descer para a linha de baixo. */
.vit-tb .li-b .num{color:var(--sub);white-space:normal}
.vit-tb .li-b.on .num{color:var(--best)}
/* Value (só quando existe): rótulo e número na mesma linha. */
.vit-in>.li-v{flex-direction:row;justify-content:space-between;align-items:baseline;gap:4px;border-top:1px solid var(--borda)}
/* "libera em"/"tem há" (chegada.js) e o risco (Anúncios), com linha fina. */
.vit-in>.vit-ch:not(:empty),.vit-in>.vit-cs:not(:empty){display:block;width:auto;margin:0;padding:4px 0 0;border-top:1px solid var(--borda);font-size:11px;font-weight:600;line-height:1.3;color:var(--sub)}
.vit.h .vit-ch{color:var(--rap)}
/* v8.7.0 (D2): item seu disparando. Faixa verde no topo do Perfil, cartão
   levemente verde e selo (cores do tema: --pos). v8.9.0: o selo de RAP fica
   na foto no lugar da variação de 24 h; os outros, embaixo do RAP. */
.inv-sobe{margin-bottom:10px;padding:10px 12px;border-radius:12px;background:var(--pos-bg);color:var(--pos);font-weight:700;font-size:14px}
.inv-lista .item.vit.up{background-color:var(--pos-bg)}
.vit-up{display:inline-flex;align-items:center;align-self:flex-start;max-width:100%;height:20px;margin:4px 0 0;padding:0 6px;border-radius:999px;background:var(--pos-bg);color:var(--pos);font-size:11px;font-weight:700;line-height:1;white-space:nowrap;overflow:hidden;box-shadow:inset 0 0 0 1px var(--pos)}
.vit-ft .vit-up{position:absolute;right:4px;bottom:4px;z-index:1;max-width:calc(100% - 8px);margin:0}
/* Realce da Ordem (V2): o número do campo ativo (RAP ou Value) ganha um fundo
   leve neutro. v7.5.9: a seta da direção fica só nos botões "Por RAP ↓". */
:root{--realce:rgba(0,0,0,.06)}
@media (prefers-color-scheme: dark){:root:not([data-tema]){--realce:rgba(255,255,255,.09)}}
${temasEscuros}{--realce:rgba(255,255,255,.09)}
.inv-lista[data-campo=rap] .li-r,.inv-lista[data-campo=value] .li-v{background:var(--realce)}
@media (prefers-reduced-motion: no-preference){
  .inv-lista.pisca[data-campo=rap] .li-r,.inv-lista.pisca[data-campo=value] .li-v{animation:thRealce .6s ease-out}
}
@keyframes thRealce{0%{filter:brightness(1.6)}100%{filter:none}}
:root{--best:#7c3aed}
@media (prefers-color-scheme: dark){:root:not([data-tema]){--best:#c084fc}}
${temasEscuros}{--best:#c084fc}

/* v7.0: barra de navegação presa embaixo. O .seg.abas de dentro é o mesmo de
   antes, então cada tema continua pintando o botão da tela atual. */
.barra{position:fixed;left:0;right:0;bottom:0;z-index:20;padding:6px max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));background-color:var(--bg);background-image:linear-gradient(var(--folha),var(--folha));border-top:1px solid var(--borda);box-shadow:0 -4px 18px rgba(0,0,0,.12)}
.barra .seg.abas{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:2px;padding:3px}
.barra .seg.abas button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;padding:7px 2px 6px;font-size:11.5px;font-weight:700;line-height:1.1;letter-spacing:0;color:var(--sub);-webkit-tap-highlight-color:transparent}
.barra .seg.abas button svg{display:block;width:24px;height:24px;fill:currentColor}
.barra .seg.abas button.on{color:var(--on-acc)}
/* v7.5.1: nos temas em que o botão ativo não tem fundo (OLED e Noir), a regra
   de cima deixava ícone e texto pretos sobre preto. Aqui eles voltam claros. */
[data-tema=oled] .barra .seg.abas button.on,[data-tema=noir] .barra .seg.abas button.on{color:var(--acc-t)}
.fundo{z-index:30}
.folha,.an-fl,.folha-busca{z-index:31}

/* v7.1 (protótipo de ajustes, opção A): as fotos dos itens ficam soltas, só com
   uma sombra leve. Os temas põem moldura, recorte e animação na miniatura
   pequena (.thumb); nas fotos grandes das telas novas isso sai. */
:is(.vit-ft,.an-fts,.av-tile,.dd-fts,.dt-l,.ti-topo) .thumb{box-shadow:none!important;border:0!important;border-radius:0!important;clip-path:none!important;animation:none!important;outline:0!important;background:none!important;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(0,0,0,.25))}
/* v7.1: cores da forma da trade (do seu lado): upgrade roxo, downgrade laranja. */
:root{--c-up:#7c3aed;--c-down:#d9620b}
@media (prefers-color-scheme: dark){:root:not([data-tema]){--c-up:#b794ff;--c-down:#ff9f5a}}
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
.dg-in{padding:12px 16px;font-size:13px;color:var(--sub);text-align:left}
.folha .dg-in p{margin:0 0 8px;padding:0;border:0;text-align:left;font-size:13px;overflow-wrap:anywhere}

details.bloco>summary{list-style:none;padding:2px 0;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
details.bloco>summary::-webkit-details-marker{display:none}
details.bloco>summary::after{content:"\\203A";margin-left:auto;font-size:26px;font-weight:400;line-height:1;color:var(--sub);transition:transform .15s}
details.bloco[open]>summary::after{transform:rotate(90deg)}
details.bloco>.dentro{margin-top:10px;display:flex;flex-direction:column;gap:10px}

textarea{width:100%;height:240px;margin-top:8px;font:12px/1.4 ui-monospace,Menlo,monospace;background:var(--card);color:var(--fg);border:1px solid var(--borda);border-radius:12px;padding:10px}
footer{color:var(--sub);font-size:13px;text-align:center}

.fundo{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.4)}
.folha{position:fixed;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));background:var(--folha);border:1px solid var(--card-borda);border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.25)}
.folha p{margin:0;padding:14px 16px;text-align:center;font-size:14px;color:var(--sub);border-bottom:1px solid var(--borda)}
.folha a,.folha button{display:block;width:100%;padding:16px;text-align:center;font:inherit;font-size:17px;font-weight:500;color:var(--acc-t);text-decoration:none;background:none;border:0;border-bottom:1px solid var(--borda)}
.folha .cancelar{font-weight:700;border-bottom:0}
.folha{max-height:85vh;overflow-y:auto}
.folha-bloco{padding:12px 16px;border-bottom:1px solid var(--borda);display:flex;flex-direction:column;gap:8px;text-align:left}
.folha-bloco h3{margin:0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--sub)}
.motivo{display:flex;gap:10px;align-items:center;font-size:15px}

/* v5.2: topo com o menu ⋯, alternador de conta e a cor da conta 2 (vinho).
   A conta 2 só troca os tokens de destaque: todo o resto segue igual. */
.cab{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:6px 10px}
/* v7.1: o título nunca passa da largura da tela; se ele e a conta não cabem
   juntos, a conta e a hora descem para a linha de baixo (à direita). */
.cab h1{min-width:0;max-width:100%;font-size:min(var(--t-tam),11vw);overflow-wrap:anywhere;padding-right:.08em}
.cab .meta{margin:0 0 0 auto;flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:12.5px;text-align:right}
.chip-conta{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 10px 3px 3px;border:1px solid var(--borda);border-radius:999px;background:var(--card);color:var(--fg);font-size:13px;font-weight:600;-webkit-tap-highlight-color:transparent}
.chip-conta:active{background:var(--card2)}
.chip-conta .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chip-conta .av{width:20px;height:20px;font-size:10px}
.chip-conta .tr{color:var(--sub);font-size:12px}
.faixa-conta .voltar{margin-left:auto;padding:0;border:0;background:none;color:var(--c2-t);font-size:13px;font-weight:700;text-decoration:underline}
.av{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:var(--on-acc);background:var(--acc-fundo)}
.av.c2{color:var(--c2-on);background:var(--c2-fundo)}
.faixa-conta{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;background:var(--c2-bg);color:var(--c2-t);font-size:13px;font-weight:600}
.c2-estado{display:flex;flex-direction:column;gap:10px}
.c2-estado .acoes{display:flex;gap:8px;flex-wrap:wrap}
.esq{height:56px;border-radius:14px;background:var(--card)}
.esq.alto{height:118px;border-radius:18px;background:var(--heroi);opacity:.35}
/* v5.3: as cores da conta 2 vêm do tema (--c2, --c2-fundo, --c2-t, --c2-bg, --c2-heroi...). */
body.c2ativa{--acc:var(--c2);--acc-fundo:var(--c2-fundo);--acc-press:var(--c2-press);--on-acc:var(--c2-on);--acc-t:var(--c2-t);--rap:var(--c2-t);--heroi:var(--c2-heroi);--heroi-borda:var(--c2-heroi-borda);--on-heroi:var(--c2-on-heroi);--dou-bg:var(--c2-bg)}
.folha .op{display:block;width:100%;padding:16px;text-align:center;font:inherit;font-size:17px;font-weight:500;color:var(--acc-t);background:none;border:0;border-bottom:1px solid var(--borda)}
.folha .op.perigo{color:var(--neg)}
.folha .op:disabled{color:var(--sub)}
.folha .op small{font-size:13px;font-weight:500}
.c2-form{display:flex;flex-direction:column;gap:12px;padding:18px 16px 16px;top:max(12px,env(safe-area-inset-top));bottom:auto}
.c2-form h3{margin:0;font-size:19px;font-weight:700}
.c2-form label{font-size:14px;color:var(--sub)}
.c2-form input{width:100%;font:inherit;padding:12px 14px;border:1px solid var(--borda);border-radius:12px;background:var(--bg);color:var(--fg);-webkit-appearance:none}
.c2-form .acoes{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.c2-form .erro{margin:0;padding:0;border:0;text-align:left;color:var(--neg);font-size:14px}
.c2-form .acoes .btn{display:block;width:100%;padding:12px 8px;border:0;border-radius:12px;background:var(--acc-fundo);color:var(--on-acc);font-size:16px;font-weight:600;text-align:center}
.c2-form .acoes .btn.sec{background:var(--card2);color:var(--acc-t)}
.c2-form .acoes .btn:disabled{opacity:.45}
#diag-conta2,#diag-hold{white-space:pre-wrap;overflow-wrap:anywhere}
`;

// v8.0 (redesign G1, escolhido em 02/12): a letra larga do Grifo (Archivo a 125%),
// linhas finas, o número decisivo grifado e, sem rótulos cinza em CAIXA ALTA,
// cada anúncio, item e seção numa peça com vão e um degrau neutro embaixo.
// Vem DEPOIS de todo o CSS dos módulos. Só usa as variáveis dos temas: cada um
// dos 21 continua pintando as peças do seu jeito (cor, cantos, moldura); o G1
// acrescenta o degrau, a tipografia e o grifo.
const PECAS = '.grupo,.an-grupo,.faixa,.av-proposta,.veredito,.dia-card,.dia-lucro,p.vazio,.folha .blocos button';
const CSS_G1 = `
/* Degrau: a cor da borda do tema (neutra em todos); no OLED, o cinza do G1. */
:root,[data-tema]{--degrau:var(--borda)}
[data-tema=oled]{--degrau:#2e2e34}
:is(${PECAS}){border-bottom-width:4px!important;border-bottom-style:solid!important;border-bottom-color:var(--degrau)!important}
/* Grifo: .gx = letra larga; .mk = o marca-texto (fundo na cor do sinal, letra no
   contraste do tema). Sem classe de cor, o grifo é neutro (texto sobre fundo). */
.gx{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;letter-spacing:-.01em;line-height:1;font-variant-numeric:tabular-nums}
.mk{display:inline-block;padding:0 6px;border-radius:3px;background:var(--mk,var(--fg));color:var(--mk-fg,var(--bg));-webkit-box-decoration-break:clone;box-decoration-break:clone}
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
.f-rot,.tf .rp,.an-l3-h small,.an-cl-h,.an-ci .n i,.an-of small,.av-tile .n i,.av-rapt .rot{font-size:12.5px}
/* Números grandes na letra larga. */
.f-num,.av-lado h3 b,.av-barra>b,.an-l3-h b,.an-of b{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;letter-spacing:-.01em}
/* Barra de baixo (G1): linha fina em cima, sem sombra; o nome da tela na letra
   do Grifo. Cada tema continua pintando a tela atual; no OLED (o tema do G1) o
   nome da tela atual fica grifado em lilás. */
.barra{box-shadow:none}
.barra .seg.abas button{font-family:var(--f-grifo);font-weight:600;letter-spacing:0}
.barra .seg.abas button .lb{padding:1px 5px;border-radius:3px}
[data-tema=oled] .barra{background:#000;border-top-color:#232323}
[data-tema=oled] .barra .seg.abas{background:none}
[data-tema=oled] .barra .seg.abas button.on{box-shadow:none;background:none;color:var(--fg)}
[data-tema=oled] .barra .seg.abas button.on .lb{background:var(--rap);color:#000}
/* ===== Perfil (G1) ===== */
.inv.aba{gap:12px}
/* RAP total grifado: lilás no OLED (o G1); nos outros temas, um marca-texto
   na cor do próprio texto do topo (funciona sobre qualquer herói). */
.pf .f-num.pf-rap{font-size:30px}
.pf-mk{padding:0 5px;border-radius:3px;box-shadow:inset 0 -.34em 0 rgba(127,127,127,.28);box-shadow:inset 0 -.34em 0 color-mix(in srgb,currentColor 24%,transparent)}
[data-tema=oled] .pf-mk{background:var(--rap);color:#000;box-shadow:none}
[data-tema=oled] .pf .pf-rap{color:#000}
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
.mk.cs.cs-trav{--mk:var(--rap);--mk-fg:var(--on-status)}
.mk.cs.cs-pass{--mk:var(--neg);--mk-fg:var(--on-status)}
.mk.cs.cs-desc{--mk:var(--c2-t);--mk-fg:var(--on-status)}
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
.av-lado h3 b{font-size:22px}
/* ===== Mais, Ajuda e Diagnóstico (G1) ===== */
#m-folha>p,#c-folha>p{padding:16px 16px 10px;text-align:left;border-bottom:0;color:var(--fg);font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:20px}
.folha .blocos{gap:12px}
.folha .blocos b{font-family:var(--f-grifo);font-stretch:112%;font-weight:800}
#d-folha>p{text-align:left;font-size:12.5px}
.aj-cab h2,.aj-tl-h b{font-stretch:var(--t-largura,100%)}
`;

module.exports = { CSS_BASE, CSS_G1 };
