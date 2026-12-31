// Painel: CSS base. Parte de html.js (v8.3.6).
const temas = require('temas');

// v9: as peças da base (título, abas, botões, campos, lista, menu) têm as medidas do
// desenho guia-trade/prototipos/app-completo.html. As cores ficam em temas-base.js.
const CSS_BASE = `
${temas.css()}
*{box-sizing:border-box;min-width:0}
html{background:var(--bg);-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;color:var(--fg);font:17px/23px var(--f-ui);
  background:var(--bg);padding:max(16px,env(safe-area-inset-top)) 16px 120px}
button{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent;transition:transform .16s ease-out,opacity .16s ease-out}
button:active{opacity:.6;transform:scale(.96)}
button:disabled{opacity:.4}
.app{max-width:420px;margin:0 auto}
.tit{display:flex;align-items:center;justify-content:space-between;gap:10px;height:48px;margin-bottom:8px}
.linha{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.aba{display:flex;flex-direction:column;gap:12px}
.oculto{display:none!important}
.in-total>strong,.ini-res,.an-vd>b,.an-gan>b{font-variant-numeric:tabular-nums}
.pos{color:var(--pos)}.neg{color:var(--neg)}.warn{color:var(--warn)}.sub{color:var(--sub)}.acc{color:var(--acc-t)}
h1{margin:0;font-size:32px;line-height:38px;font-weight:800;letter-spacing:-.4px;white-space:nowrap}

/* Abas de dentro da tela (.on ou aria-pressed = a aberta). .pil = o escolhido escorregando. */
.pil{position:absolute;z-index:0;pointer-events:none}
.leve{background:none!important;box-shadow:none!important}
.seg button{position:relative;z-index:1}
.seg button::after{content:"";position:absolute;top:-4px;right:0;bottom:-4px;left:0}
#menu button{position:relative}
.seg{position:relative;flex:none;display:flex;height:46px;padding:3px;border:1.5px solid var(--fio);border-radius:23px;background:#1a1c20}
.linha .seg{flex:1}
.seg button{flex:1 1 auto;min-width:0;padding:0 6px;border:0;border-radius:20px;background:none;color:var(--sub);font-size:16px;font-weight:600;white-space:nowrap}
.seg button.on,.seg [aria-pressed=true]{background:var(--botao);box-shadow:var(--luz);color:#fff}
@media(max-width:389px){h1{font-size:29px}.seg button{font-size:14px}}

/* Botão principal (.btn) e secundário (.btn.sec). */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:46px;padding:0 18px;border:0;border-radius:23px;background:var(--botao);box-shadow:var(--luz);color:#fff;font-size:16px;font-weight:700}
.btn.sec{gap:7px;background:none;box-shadow:inset 0 0 0 1.5px var(--fio);color:var(--fg)}
.btn .an-i{width:16px;height:16px}
.btn.sec .an-i{width:15px;height:15px}
@media(prefers-reduced-motion:reduce){button{transition:none}button:active{transform:none}}

/* Linha de lista com ícone, e a tela sem nada para mostrar. */
.li{display:flex;align-items:center;gap:12px;width:100%;min-height:62px;padding:8px 14px 8px 9px;border:1px solid var(--borda);border-top-color:#5d646f;border-radius:16px;background:linear-gradient(#2d3138,#23262b);text-align:left}
.li:has(>.btn,>.aj-k),.pr:has(>.btn){padding-right:8px}
.li .foto,.meio .ic{display:grid;place-items:center;flex:none;color:var(--claro)}
.li .foto{width:46px;height:46px;border-radius:12px;background:linear-gradient(#3a3f47,#2f333a);box-shadow:inset 0 1px #505660}
.li svg,.meio svg{fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round}
.li b,.li small{display:block}
.li b{line-height:21px}
.li small{font-size:14px;line-height:18px;color:var(--sub)}
.meio{display:grid;justify-items:center;gap:6px;padding:64px 16px;text-align:center;color:var(--sub)}
.meio b{color:var(--fg)}
.meio small{font-size:15px;line-height:20px}
.meio .ic{width:64px;height:64px;margin-bottom:8px;border-radius:50%;background:var(--fundo-roxo)}
.meio svg{width:30px;height:30px}
.meio .btn{margin-top:12px;padding:0 22px}
.meio .ic{animation:flutua 3.2s ease-in-out .5s infinite}
@keyframes flutua{50%{translate:0 -6px}}
@media(prefers-reduced-motion:reduce){.meio .ic{animation:none}}
.thumb{flex:none;width:46px;height:46px;border-radius:12px;background:var(--card2);object-fit:cover;display:block}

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
.msg{position:fixed;z-index:60;left:16px;right:16px;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 74px);display:flex;align-items:center;gap:10px;max-width:412px;height:48px;margin:0 auto;padding:0 6px 0 16px;border:1px solid #4a3488;border-radius:16px;background:var(--fundo-roxo);font-weight:600;white-space:nowrap;transition:transform .2s}
.msg svg{flex:none;width:20px;height:20px;color:var(--roxo)}
.msg.ruim svg{color:var(--neg)}
.msg span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.msg button{height:44px;padding:0 10px;border:0;background:none;color:var(--claro);font-weight:700}
/* Campo com ícone (Robux, nome da conta). */
.num{display:flex;align-items:center;gap:8px;height:46px;padding:0 14px;border:1.5px solid var(--fio);border-radius:23px}
.num:focus-within{box-shadow:0 0 0 2px var(--roxo)}
.num svg{flex:none;width:18px;height:18px;color:var(--rap)}
.num input{flex:1;width:0;min-width:0;height:100%;padding:0;border:0;background:none;color:var(--fg);font:inherit;font-weight:600;outline:0;-webkit-appearance:none}
.num input::placeholder{color:var(--sub);font-weight:400;opacity:1}
/* Botão redondo (filtro, fechar, +). */
.mais{display:grid;place-items:center;flex:none;width:46px;height:46px;margin:0;padding:0;border:1.5px solid var(--fio);border-radius:50%;background:none;font-size:20px;font-weight:600;line-height:1}

/* Menu fixo embaixo, com o degradê que apaga a tela atrás dele. Com o teclado aberto, some. */
#menu{position:fixed;z-index:20;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));display:grid;grid-template-columns:1fr 1fr 1fr 1.18fr 1fr;max-width:420px;height:64px;margin:auto;padding:4px;border:1px solid #4b515b;border-top-color:#727985;border-radius:32px;background:linear-gradient(#353a42,#25282e);box-shadow:0 10px 30px #000d}
#menu button{display:grid;align-content:center;justify-items:center;gap:2px;min-width:0;padding:0;border:0;border-radius:28px;background:none;color:#b9bec6;font-size:11.5px;line-height:15px;font-weight:600}
#menu svg{display:block;width:24px;height:24px}
#menu [aria-current]{background:var(--botao);box-shadow:var(--luz);color:#fff}
body::after{content:"";position:fixed;z-index:18;left:0;right:0;bottom:0;height:110px;background:linear-gradient(transparent,#000 75%);pointer-events:none}
body.digitando #menu,body.digitando::after{display:none}

/* Janela no meio da tela (.folha, cresce com o conteúdo). Atrás, o véu escuro desfocado. */
.fundo{position:fixed;z-index:30;top:0;left:0;right:0;bottom:0;background:#0008;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.folha{position:fixed;z-index:31;left:12px;right:12px;top:50%;max-width:372px;max-height:88vh;margin:0 auto;padding:16px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;transform:translateY(-50%);border:1px solid #525862;border-top-color:#727985;border-radius:20px;background:var(--card2);color:var(--fg)}
/* A janela do filtro nascendo do botão (thCasca, html-script.js). */
.casca{position:fixed;z-index:30;pointer-events:none;border:1px solid #525862;background:var(--card2)}
.fundo.saindo{z-index:32;pointer-events:none}
.fo-topo{display:flex;flex:none;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
.fo-topo b{margin:0;font-size:20px;line-height:26px;font-weight:700}
#in-n{font-size:16px;color:var(--sub)}
.fo-topo .mais{margin:-4px -4px -4px 0}
/* Na janela o desenho usa 17 px em quase todo ícone. */
.folha :is(.btn,.num,.an-ld,.an-vs) .an-i{width:17px;height:17px}
`;

module.exports = { CSS_BASE };
