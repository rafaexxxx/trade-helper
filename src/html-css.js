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

/* v8.13.0 (GL-1): ícone do Robux (hexágono) no lugar de "R$"; acompanha a cor e o tamanho do texto. */
.rbx{display:inline-block;width:1.05em;height:1.05em;vertical-align:-.16em;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}
/* Aviso de problema de verdade (sem internet, Rolimon's em pausa) e nome de um grupo. */
.pr{display:flex;align-items:center;gap:11px;min-height:56px;padding:8px 10px 8px 14px;border-radius:12px;background:var(--neg-bg)}
.pr>svg{flex:none;width:24px;height:24px;color:var(--neg)}
.pr>span{flex:1;min-width:0}
.pr b,.pr small{display:block}
.pr small{font-size:14px;line-height:18px;color:#e3b4b6}
.pr .btn{flex:none;padding:0 14px}
.sec-t{margin:16px 0 8px;font-size:20px;line-height:26px;font-weight:800;letter-spacing:-.2px}
.sec-t:first-child{margin-top:0}
/* Mensagem rápida acima do menu, com "Desfazer" (thMsg, html-script.js). */
.msg{position:fixed;z-index:60;left:16px;right:16px;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 74px);display:flex;align-items:center;gap:10px;max-width:412px;height:48px;margin:0 auto;padding:0 6px 0 16px;border:1px solid #4a3488;border-radius:16px;background:var(--fundo-roxo);font-size:16px;font-weight:600;white-space:nowrap;transition:transform .2s}
.msg svg{flex:none;width:20px;height:20px;color:var(--roxo)}
.msg.ruim svg{color:var(--neg)}
.msg span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.msg button{height:44px;padding:0 12px;border:0;background:none;color:var(--claro);font-weight:700}
/* Campo com ícone (Robux, nome da conta). */
.num{display:flex;align-items:center;gap:8px;height:46px;padding:0 14px;border:1.5px solid var(--fio);border-radius:23px}
.num:focus-within{border-color:var(--roxo)}
.num svg{flex:none;width:18px;height:18px;color:var(--rap)}
.num input{flex:1;width:0;min-width:0;height:100%;padding:0;border:0;background:none;color:var(--fg);font:inherit;font-weight:600;outline:0;-webkit-appearance:none}
.num input::placeholder{color:var(--sub);font-weight:400;opacity:1}
/* Botão redondo (filtro, fechar, +). */
.mais{display:grid;place-items:center;flex:none;width:46px;height:46px;margin:0;padding:0;border:1.5px solid var(--fio);border-radius:50%;background:none;font-size:20px;font-weight:600;line-height:1}
.mais:disabled{opacity:.6}

/* Menu fixo embaixo, com o degradê que apaga a tela atrás dele. O Avaliar prende a
   barra do veredito (z 19) logo acima; com o teclado aberto, tudo some. */
#menu{position:fixed;z-index:20;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));display:grid;grid-template-columns:1fr 1fr 1fr 1.18fr 1fr;max-width:420px;height:64px;margin:auto;padding:4px;border:1px solid #4b515b;border-top-color:#727985;border-radius:32px;background:linear-gradient(#353a42,#25282e);box-shadow:0 10px 30px #000d}
#menu button{display:grid;align-content:center;justify-items:center;gap:2px;min-width:0;padding:0;border:0;border-radius:28px;background:none;color:#b9bec6;font-size:11.5px;line-height:15px;font-weight:600}
#menu svg{display:block;width:24px;height:24px}
#menu [aria-current]{background:var(--botao);box-shadow:var(--luz);color:#fff}
body::after{content:"";position:fixed;z-index:18;left:0;right:0;bottom:0;height:110px;background:linear-gradient(transparent,#000 75%);pointer-events:none}
body.digitando #menu,body.digitando::after{display:none}

/* As fotos dos itens ficam soltas, só com uma sombra leve. */
:is(.av-tile,.dd-fts,.dt-l) .thumb{box-shadow:none!important;border:0!important;border-radius:0!important;clip-path:none!important;animation:none!important;outline:0!important;background:none!important;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(0,0,0,.25))}
/* v7.1: cores da forma da trade (do seu lado): upgrade roxo, downgrade laranja. */
.f-up{color:var(--c-up)}.f-down{color:var(--c-down)}

/* Janela no meio da tela: .folha (cresce com o conteúdo) e .folha-busca (altura fixa, a
   lista rola por dentro). Atrás, o véu escuro desfocado. */
.fundo{position:fixed;z-index:30;top:0;left:0;right:0;bottom:0;background:#0008;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.folha,.folha-busca{position:fixed;z-index:31;left:12px;right:12px;top:50%;max-width:372px;max-height:88vh;margin:0 auto;padding:16px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;transform:translateY(-50%);border:1px solid #525862;border-top-color:#727985;border-radius:20px;background:var(--card2);color:var(--fg)}
.folha-busca{display:flex;flex-direction:column;height:88vh;overflow:hidden}
.fo-topo,.fb-topo{display:flex;flex:none;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
:is(.fo-topo,.fb-topo) b{margin:0;font-size:20px;line-height:26px;font-weight:800}
:is(.fo-topo,.fb-topo) button{display:grid;place-items:center;flex:none;width:46px;height:46px;padding:0;border:1.5px solid var(--fio);border-radius:50%;background:none;font-size:18px;font-weight:500}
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

// Vem DEPOIS de todo o CSS dos módulos: letras do G1.
const CSS_G1 = `
.gx{font-weight:800;letter-spacing:-.01em;line-height:1;font-variant-numeric:tabular-nums}
/* Rótulos: sem CAIXA ALTA nem espaçamento; cinza pequeno, em letra comum. */
.av-tile .n i,.dia-rot,
.aj-eb,.aj-exemplo,.aj-pas{text-transform:none!important;letter-spacing:0!important;font-weight:500}
/* ===== Avaliar (G1) ===== */
/* A diferença na barra presa embaixo fica grifada na cor do veredito. */
.av-barra>b{letter-spacing:-.01em;padding:0 6px;border-radius:3px;background:var(--c);color:var(--on-status);font-size:26px;font-weight:800;line-height:1.1}
`;

module.exports = { CSS_BASE, CSS_G1 };
