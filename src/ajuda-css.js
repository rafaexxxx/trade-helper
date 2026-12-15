// Ajuda: CSS. Parte de ajuda.js (v8.3.5).

function css() {
  return `
.ver-ajuda{position:relative;align-self:flex-start;padding:2px 0;border:0;background:none;color:var(--sub);font-size:14px;text-align:left;-webkit-tap-highlight-color:transparent}
.ver-ajuda b{color:var(--acc-t);font-weight:600}
.ver-ajuda::after{content:"";position:absolute;left:0;right:0;top:50%;height:44px;transform:translateY(-50%)}
.aj-tela{position:fixed;top:0;left:0;right:0;bottom:0;z-index:50;overflow-y:auto;-webkit-overflow-scrolling:touch;background:var(--bg);color:var(--fg)}
.aj-barra{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:max(12px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) 10px max(16px,env(safe-area-inset-left))}
.aj-barra h1{font-size:var(--fs-6)}
.aj-fechar{border:0;background:none;padding:4px 0;font-size:16px;font-weight:600;color:var(--acc-t)}
/* v7.9 (auditoria GL-6): tela cheia fecha com "‹ Voltar" fixo embaixo, como a
   tela do item, os Alvos e o Diário (antes era "Fechar" no topo). */
.aj-corpo{max-width:560px;margin:0 auto;display:flex;flex-direction:column;gap:24px;padding:18px max(16px,env(safe-area-inset-right)) calc(104px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
/* v7.9: legenda "Cores e sinais". */
.aj-sl{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.aj-sl li{display:grid;grid-template-columns:minmax(96px,auto) minmax(0,1fr);gap:12px;align-items:center;padding:11px 14px;font-size:14.5px;line-height:1.4}
.aj-sl li+li{border-top:1px solid var(--borda)}
.aj-sv{display:flex;flex-wrap:wrap;align-items:center;gap:5px;font-size:13px;font-weight:700}
.aj-rap{color:var(--rap);font-size:16px}
.aj-best{color:var(--best);font-size:16px}
.aj-rkx{position:relative;display:inline-block;width:15px;height:15px}
.aj-rkx .an-rk{top:0;right:0}
.aj-trac{padding:3px 10px;border-radius:8px;outline:1.5px dashed var(--borda);outline-offset:-1.5px;background:var(--dou-bg);font-size:12px}
/* v7.9 (AJ-1): "As telas num olhar": um cartão por tela, com o trecho da tela
   (números à esquerda de cada parte) e a legenda numerada embaixo. */
.aj-tl{display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra)}
.aj-tl-h{display:flex;align-items:center;gap:10px}
.aj-tl-h>span:last-child{display:flex;flex-direction:column;gap:1px;min-width:0}
.aj-tl-h b{font-size:17px;font-weight:700}
.aj-tl-h small{font-size:13px;color:var(--sub)}
.aj-tl-ic{flex:none;display:grid;place-items:center;width:24px;height:24px;color:var(--acc-t)}
.aj-tl-ic>svg{width:24px;height:24px;fill:currentColor}
.aj-tl-mk{display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:14px;background:var(--bg);border:1px solid var(--borda);font-size:13px;line-height:1.3;pointer-events:none}
.aj-mk-r{display:flex;align-items:flex-start;gap:8px;min-width:0}
.aj-mk-r>.aj-pt{margin-top:3px}
.aj-mk-c{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.aj-mk-r0{display:flex;align-items:center;gap:6px;width:100%;min-width:0}
.aj-mk-l{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.aj-mk-l b{font-weight:700}
.aj-mk-n{font-size:19px;font-weight:800;letter-spacing:-.01em}
.aj-mk-n small{font-size:12px;font-weight:700}
.aj-mk-sp{flex:1}
.aj-mk-ch{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border:1px solid var(--borda);border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap}
.aj-mk-ch.on{border-color:var(--fg)}
.aj-mk-ch .an-mira{width:16px;height:16px}
.aj-mk-ch .an-mira .mira{width:12px;height:12px}
.aj-mk-ref{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;border:1px solid var(--borda);font-size:14px}
.aj-mk-seg{display:flex;width:100%;padding:3px;border-radius:12px;border:1px solid var(--borda)}
.aj-mk-seg span{flex:1;text-align:center;padding:5px 2px;border-radius:9px;font-size:11.5px;font-weight:600;color:var(--sub);white-space:nowrap}
.aj-mk-seg span.on{background:var(--card2);color:var(--fg)}
.aj-mk-it{display:flex;align-items:center;gap:9px;width:100%;min-width:0}
.aj-tl-mk .thumb{flex:none;width:30px;height:30px;border-radius:8px}
.aj-mk-box{display:flex;flex-direction:column;gap:7px;width:100%;padding:9px 10px;border-radius:12px;background:var(--card)}
.aj-mk-lados{display:grid;grid-template-columns:1fr 1fr;gap:1px;border-radius:9px;overflow:hidden}
.aj-mk-lados>span{display:flex;align-items:center;flex-wrap:wrap;gap:5px;padding:6px;background:var(--rec-bg,var(--card2))}
.aj-mk-lados>span.trac{background:var(--dou-bg,var(--card2));outline:1.5px dashed var(--borda);outline-offset:-1.5px}
.aj-mk-lados small,.aj-mk-box small{font-size:11px;font-weight:700;color:var(--sub)}
.aj-mk-x{flex:none;color:var(--sub);font-size:15px;font-weight:700}
.aj-mk-bar{display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border-top:2px solid var(--pos);background:var(--folha)}
.aj-mk-4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%}
.aj-mk-4>span{display:flex;flex-direction:column;gap:1px;min-width:0}
.aj-mk-4 small{font-size:11px;font-weight:700;color:var(--sub)}
.aj-mk-4 b{font-size:13.5px;font-weight:800;white-space:nowrap}
.aj-mk-graf{display:block;width:100%;height:36px}
.aj-mk-graf svg{display:block;width:100%;height:100%}
.aj-mk-btn{flex:1;text-align:center;padding:7px 6px;border-radius:10px;border:1px solid var(--fg);font-size:12px;font-weight:700}
.aj-mk-btn.sec{border-color:var(--borda);color:var(--sub)}
.aj-pt{flex:none;display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:var(--acc-fundo);color:var(--on-acc);font-style:normal;font-size:11px;font-weight:800;line-height:1}
.aj-tl-l{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:15px;line-height:1.4}
.aj-tl-l li{display:flex;gap:9px;align-items:flex-start}
.aj-tl-l .aj-pt{margin-top:2px}
.aj-lead{margin:0;font-size:15px;color:var(--sub);scroll-margin-top:80px}
.aj-aviso{padding:12px 14px;border-radius:14px;background:var(--card2);font-size:14px;line-height:1.45}
.aj-aviso b{color:var(--fg)}
.aj-ind{display:flex;flex-direction:column;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.aj-ind button{display:flex;align-items:center;gap:12px;width:100%;padding:13px 16px;border:0;background:none;text-align:left;-webkit-tap-highlight-color:transparent}
.aj-ind button+button{border-top:1px solid var(--borda)}
.aj-ind button:active{background:var(--card2)}
.aj-n{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:700;background:var(--acc-fundo);color:var(--on-acc)}
.aj-n.x{background:var(--card2);color:var(--sub);font-size:11px}
.aj-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.aj-t b{font-size:16px;font-weight:600}
.aj-t small{font-size:13px;color:var(--sub)}
.aj-c{color:var(--sub);font-size:22px;line-height:1}

.aj-cap{display:flex;flex-direction:column;gap:14px;scroll-margin-top:80px}
.aj-cab{display:flex;flex-direction:column;gap:4px;padding-top:0}
.aj-cap+.aj-cap{padding-top:20px;border-top:1px solid var(--borda)}
.aj-ir::after{content:"";position:absolute;left:0;right:0;top:50%;height:44px;transform:translateY(-50%)}
.aj-eb{font-size:12px;font-weight:700;color:var(--acc-t)}
.aj-cab h2{margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-weight:var(--t-peso);font-size:23px;line-height:1.2;letter-spacing:-.01em}
.aj-cap h3{margin:10px 0 0;font-size:18px;font-weight:700;line-height:1.25;scroll-margin-top:80px}
.aj-cap p{margin:0;font-size:16px;line-height:1.45}
.aj-lista,.aj-check{margin:0;padding-left:22px;display:flex;flex-direction:column;gap:8px;font-size:16px;line-height:1.45}
.aj-legenda{margin-top:-4px!important;font-size:13px!important;color:var(--sub);text-align:left;line-height:1.45}
.aj-exemplo{font-size:var(--fs-1);font-weight:700;color:var(--sub)}
.aj-dica{padding:12px 14px;border-radius:14px;background:var(--card2);font-size:15px;line-height:1.45}
.aj-dica b{color:var(--acc-t)}
.aj-ir{position:relative;display:inline;padding:0;border:0;background:none;color:var(--acc-t);font-size:inherit;font-weight:600;text-decoration:underline;text-align:left}
.aj-subir{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;margin-left:-4px;align-self:flex-start;border:0;background:none;color:var(--acc-t);font-size:14px;font-weight:600}
.aj-destaque{animation:aj-pisca 1.8s ease-out 1}
@keyframes aj-pisca{0%{background:transparent}25%{background:var(--card2)}100%{background:transparent}}
@media (prefers-reduced-motion:reduce){.aj-destaque{animation:none}}

/* Componentes do app usados como exemplo */
.aj-grupo,.aj-veredito,.aj-prop,.aj-regua,.aj-forma,.aj-bx,.aj-robux,.aj-escada li,.aj-armas,.aj-glos,.aj-faq,.aj-ind,.aj-tl{-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
.aj-grupo>.item+.item{border-top:1px solid var(--borda)}
.aj-tela .item:active{background:none}
span.thumb.aj-mini{display:grid;place-items:center;font-size:13px;font-weight:700;color:var(--sub);background-color:var(--card2);background-size:cover;background-position:center}
.an-grp span.thumb.aj-mini{font-size:8px}
.an-ft span.thumb.aj-mini{font-size:10px}
.aj-tela .an-lx{cursor:default}
.aj-veredito{border:1px solid var(--card-borda)}
.aj-veredito .motivos{margin-bottom:0}
.aj-veredito .motivos li:last-child{border-bottom:0}
.aj-bal{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--warn);color:var(--on-status);font-size:11px;font-weight:700;vertical-align:middle}
.aj-leg{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:15px}
.aj-leg li{display:flex;gap:10px;align-items:flex-start}
.aj-leg .aj-bal{flex:none;margin-top:1px}

.aj-prop{border-radius:20px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.aj-lado{display:flex;flex-direction:column;gap:10px;padding:14px}
.aj-lado.dou{background:var(--dou-bg)}
.aj-lado.rec{background:var(--rec-bg)}
.aj-lado-topo{display:flex;justify-content:space-between;align-items:center}
.aj-lado-topo h4{margin:0;font-size:17px;font-weight:700}
.aj-lado-topo span{font-size:13px;font-weight:600;color:var(--sub)}
.aj-lado.dou h4,.aj-lado.dou .aj-tot-v{color:var(--acc-t)}
.aj-lado.rec h4,.aj-lado.rec .aj-tot-v{color:var(--pos)}
.aj-lado .grupo{box-shadow:none;border-radius:14px}
.aj-lado .item{padding:10px 12px}
.aj-lado .thumb{width:40px;height:40px;border-radius:10px}
.aj-tot{display:flex;justify-content:space-between;align-items:flex-end}
.aj-tot-r{font-size:14px;font-weight:600;color:var(--sub)}
.aj-tot-r small{display:block;font-size:13px;font-weight:400}
.aj-tot-v{font-size:26px;font-weight:700;line-height:1}

.aj-formas{display:flex;flex-direction:column;gap:10px}
.aj-forma{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra)}
.aj-nomef{flex:none;width:92px;display:flex;flex-direction:column;gap:2px}
.aj-nomef b{font-size:15px}
.aj-nomef small{font-size:12px;color:var(--sub);line-height:1.3}
.aj-pilhas{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:8px}
.aj-pilha{display:flex;align-items:center;gap:3px;padding:5px;border-radius:10px}
.aj-pilha.dou{background:var(--dou-bg)}
.aj-pilha.rec{background:var(--rec-bg)}
.aj-q{display:block;border-radius:6px;background:var(--acc-t);opacity:.8}
.aj-pilha.rec .aj-q{background:var(--pos)}
.aj-q.p{width:16px;height:16px}.aj-q.m{width:22px;height:22px}.aj-q.g{width:30px;height:30px}
.aj-sf{color:var(--sub);font-size:15px}
.aj-quem{flex:none;width:84px;text-align:right;font-size:12px;font-weight:700;line-height:1.3}

.aj-escada{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.aj-escada li{display:flex;flex-direction:column;gap:1px;width:calc(100% - var(--d) * 9%);margin-left:calc(var(--d) * 9%);padding:10px 14px;border-radius:14px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra)}
.aj-escada li.up{background:var(--dou-bg)}
.aj-escada li.down{background:var(--rec-bg)}
.aj-pas{font-size:12px;font-weight:700;color:var(--sub)}
.aj-escada li.up .aj-pas{color:var(--acc-t)}
.aj-escada li.down .aj-pas{color:var(--pos)}
.aj-escada b{font-size:22px;line-height:1.15}
.aj-escada small{font-size:13px;color:var(--sub)}

.aj-regua{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra)}
.aj-regua-t{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.aj-regua-t b{font-size:15px}
.aj-regua-t small{font-size:12px;color:var(--sub)}
.aj-faixas{display:grid;grid-template-columns:repeat(5,1fr);gap:3px}
.aj-fx{display:flex;flex-direction:column;gap:4px;min-width:0}
.aj-fx i{display:block;height:12px;border-radius:4px;background:var(--sf)}
.aj-fx[data-cor=justa] i{background:var(--acc-t);opacity:.45}
.aj-fx[data-cor=pos] i{background:var(--pos);opacity:.5}
.aj-fx[data-cor=neg] i{background:var(--neg);opacity:.5}
.aj-fx span{font-size:11px;font-weight:700;line-height:1.2;color:var(--c)}
.aj-fx em{font-style:normal;font-size:11px;color:var(--sub);line-height:1.2}

.aj-persp{display:grid;grid-template-columns:1fr auto 1fr;align-items:stretch;gap:8px}
.aj-bx{display:flex;flex-direction:column;gap:4px;min-width:0;padding:12px;border-radius:14px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra)}
.aj-bx small{font-size:12px;font-weight:600;color:var(--sub)}
.aj-bx b{font-size:16px}
.aj-bx span{font-size:13px;color:var(--sub);line-height:1.35}
.aj-meio{display:grid;place-items:center;color:var(--sub);font-size:18px}

.aj-robux{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;padding:14px;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);text-align:center}
.aj-robux b{display:block;font-size:24px;line-height:1.1}
.aj-robux small{font-size:12px;color:var(--sub)}
.aj-tx{font-size:13px;font-weight:700;color:var(--neg)}

.aj-escala{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
.aj-escala span{padding:8px 2px;border-radius:10px;text-align:center;font-size:12px;font-weight:700;background:var(--card2);color:var(--sub)}
.aj-escala .neg{background:var(--neg-bg);color:var(--neg)}
.aj-escala .warn{background:var(--warn-bg);color:var(--warn)}
.aj-escala .pos{background:var(--pos-bg);color:var(--pos)}
.aj-armas{margin:0;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.aj-armas div{display:flex;flex-direction:column;gap:6px;padding:12px 14px}
.aj-armas div+div{border-top:1px solid var(--borda)}
.aj-armas dt{margin:0}
.aj-armas dd{margin:0;font-size:15px;line-height:1.45}
.aj-faixa .f-pe{border-top-color:var(--heroi-linha)}

.aj-glos{margin:0;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.aj-glos div{display:grid;grid-template-columns:100px 1fr;gap:10px;padding:11px 14px;font-size:14px;line-height:1.4}
.aj-glos div+div{border-top:1px solid var(--borda)}
.aj-glos dt{font-weight:700;overflow-wrap:anywhere}
.aj-glos dd{margin:0}
.aj-faq{border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.aj-faq details+details{border-top:1px solid var(--borda)}
.aj-faq summary{list-style:none;display:flex;justify-content:space-between;gap:10px;padding:14px 16px;font-size:15px;font-weight:600;-webkit-tap-highlight-color:transparent}
.aj-faq summary::-webkit-details-marker{display:none}
.aj-faq summary::after{content:"\\203A";flex:none;font-size:22px;line-height:1;color:var(--sub);transition:transform .15s}
.aj-faq details[open] summary::after{transform:rotate(90deg)}
.aj-faq details p{margin:0;padding:0 16px 14px;font-size:15px;line-height:1.45}
`;
}

module.exports = { css };
