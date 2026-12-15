// Tema do painel (v8.14.0): o app usa só o Dark Aero (preto com brilho verde e anéis).
// Os outros 20 temas, o carrossel de temas e os fundos animados deles saíram; estão no
// histórico do git (commits até a v8.13.0) para quando for hora de refazer.
// v8.15: volta o OLED (preto liso); o <html> leva data-tema="darkaero" ou "oled".

const CSS_TEMAS = `
:root{--fs-1:12px;--fs-2:13.5px;--fs-3:15px;--fs-4:17px;--fs-5:20px;--fs-6:28px;--r-grifo:3px;--r-peca:10px;--r-card:16px;--r-folha:22px;--r-pilula:999px}
:root,[data-tema]{
  --body-fundo:linear-gradient(180deg,var(--topo),var(--bg) 640px) no-repeat,var(--bg);
  --ceu:none;--ceu-giro:none;--estrelas:none;--estrelas-tam:auto;--estrelas2:none;--estrelas2-tam:auto;
  --chao:none;--chao-tam:auto;--chao-h:0px;
  --vidro:none;--card-borda:transparent;--heroi-borda:transparent;
  --on-acc:#ffffff;--on-heroi:#ffffff;--heroi-linha:rgba(255,255,255,.2);--heroi-aviso:#ffc9b0;
  --acc-fundo:var(--acc);--folha:var(--card);--estrelas-op:1;
  --giro-l:-45%;--giro-t:2%;--giro-h:44%;--giro-r:-24deg;--giro-pos:0 0;--giro-tam:auto;
  --f-ui:"Montserrat",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;
  --f-titulo:var(--f-grifo);--t-estilo:normal;--t-peso:800;--t-tam:32px;--t-sombra:none;
  --f-grifo:"Archivo",var(--f-ui);--t-largura:125%;
  --cab:var(--card2);--linha:var(--borda);--link:var(--acc-t);--rotulo:var(--sub);
}
:root{color-scheme:light;
  --topo:#eaf0fd;--bg:#f4f6fa;--card:#ffffff;--card2:#edf1f8;--borda:#dde3ee;--fg:#1b2333;--sub:#667085;
  --acc:#173b82;--acc-press:#102b61;--acc-t:#173b82;--rap:#173b82;--hold:#6b4fd6;--heroi:#173b82;
  --pos:#1f8a5b;--pos-bg:#e2f3ea;--warn:#b04a0a;--warn-bg:#f9f1eb;--neg:#c23a5c;--neg-bg:#fbe4ea;
  --on-status:#ffffff;--dou-bg:#f0f4ff;--rec-bg:#eef8f3;
  --sombra:0 1px 2px rgba(16,24,40,.06),0 6px 18px rgba(16,24,40,.05)}
[data-tema=darkaero]{color-scheme:dark;--body-fundo:transparent;
  --topo:#030503;--bg:#020302;
  --card:rgba(10,14,10,.92);--card2:rgba(30,40,30,.7);--borda:rgba(140,255,100,.14);--fg:#eef5ee;--sub:#93a393;
  --acc:#3bd61a;--acc-fundo:linear-gradient(180deg,#a8ff7a 0%,#45e01f 48%,#24a80c 52%,#36d417 100%);--on-acc:#031000;--acc-press:#2aa612;--acc-t:#d0dcd0;--rap:#a9c7ff;--hold:#b8a6ff;--on-hold:#14102a;
  --heroi:linear-gradient(180deg,rgba(255,255,255,.14) 0%,rgba(255,255,255,.02) 48%,transparent 50%),radial-gradient(ellipse 70% 90% at 82% 125%,rgba(70,255,30,.6),transparent 70%),linear-gradient(180deg,#141914,#020302);
  --heroi-borda:rgba(130,255,90,.45);--card-borda:rgba(140,255,100,.2);
  --pos:#8fe0b8;--pos-bg:#11281f;--warn:#ff9f5a;--warn-bg:#312416;--neg:#ff8fa3;--neg-bg:#2e141c;
  --on-status:#020302;--dou-bg:rgba(208,220,208,.06);--rec-bg:rgba(143,224,184,.08);
  --sombra:inset 0 1px 0 rgba(255,255,255,.1),0 10px 28px rgba(0,0,0,.6);
  --vidro:none;--folha:rgba(8,12,8,.95);--p-brilho:rgba(70,255,30,.38);
  --f-titulo:"Exo 2",var(--f-ui);--t-estilo:italic;--t-peso:700;--t-tam:34px;--t-sombra:0 0 14px rgba(70,255,30,.55);
  --ceu:radial-gradient(ellipse 90% 35% at 70% 100%,rgba(60,230,20,.42),transparent 70%),radial-gradient(ellipse 50% 25% at 10% 40%,rgba(60,230,20,.14),transparent 70%),linear-gradient(180deg,#050805,#010201);
  --giro-l:-40%;--giro-t:26%;--giro-h:42%;--giro-r:-20deg;
  --ceu-giro:radial-gradient(ellipse 48% 40% at 50% 50%,transparent 0 87%,rgba(120,255,60,.6) 91%,rgba(255,255,255,.4) 93%,rgba(60,200,20,.2) 96%,transparent 100%),radial-gradient(ellipse 30% 10% at 42% 34%,rgba(255,255,255,.18),transparent 70%),radial-gradient(ellipse 46% 38% at 50% 50%,rgba(16,20,16,.92) 0 86%,transparent 90%);
  --chao:conic-gradient(from 165deg at 50% 0%,#000 0deg 30deg,transparent 30deg);--chao-tam:7px 100%;--chao-h:56px}
/* v8.15: OLED (preto liso), de volta da v8.13.0 só com as cores e os botões de
   contorno; sem fundo animado. K1: hold lilás (--hold) e RAP azul-lilás (--rap). */
[data-tema=oled]{color-scheme:dark;--body-fundo:transparent;--ceu:linear-gradient(#000,#000);
  --topo:#000000;--bg:#000000;--card:#0e0e10;--card2:#1a1a1d;--borda:#232327;--fg:#f5f5f7;--sub:#8e8e93;
  --acc:#f5f5f7;--acc-press:#c7c7cc;--on-acc:#000000;--acc-t:#f5f5f7;--rap:#9fb0ff;--hold:#b8a6ff;--on-hold:#14102a;--heroi:#0e0e10;
  --card-borda:#232327;--heroi-borda:#2a2a2e;--folha:#0e0e10;
  --pos:#7ee0ae;--pos-bg:#0f2219;--warn:#ff9f5a;--warn-bg:#35251c;--neg:#ff8fa3;--neg-bg:#2a1218;
  --on-status:#000000;--dou-bg:#111116;--rec-bg:#0c1712;--sombra:none;--degrau:#2e2e34}
[data-tema=oled] .btn{background:transparent;color:var(--acc-t);border:1px solid var(--acc)}
[data-tema=oled] .btn.sec{border-color:#3a3a3f;color:var(--sub)}
[data-tema=oled] :is(.chip,.mais,input[type=search]){background:transparent;border-color:#2a2a2e}
[data-tema=oled] .chip.on{background:transparent;color:var(--acc-t);border-color:var(--acc);border-radius:999px}
[data-tema=oled] .seg{background:transparent;border:1px solid #232327}
[data-tema=oled] .seg.abas button.on{background:transparent;color:var(--acc-t);box-shadow:inset 0 0 0 1px var(--acc)}
[data-tema=oled] .grupo{background:transparent;border-color:#1c1c1f}
[data-tema=oled] .faixa{background:transparent;border-color:#2a2a2e}
[data-tema=oled] .barra{background:#000;border-top-color:#232323}
[data-tema=oled] .barra .seg.abas{background:none;border:0}
[data-tema=oled] .barra .seg.abas button.on{box-shadow:none;background:none;color:var(--fg)}
[data-tema=oled] .barra .seg.abas button.on .lb{padding:1px 8px;border-radius:var(--r-pilula);background:var(--card2);box-shadow:inset 0 0 0 1px var(--borda)}
[data-tema=oled] .toque{animation:none}

/* v8.15: escolha do tema no menu Mais (2 botões, toque de 44 px). */
.t-rot{margin:14px 0 6px}
#m-folha>p.t-rot{margin:14px 0 6px;padding:0 12px;font-family:var(--f-ui);font-stretch:100%;font-weight:600;font-size:12.5px;color:var(--sub)}
.t-esc{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;padding:0 12px}
.t-esc button{min-height:44px;border:1px solid var(--borda);border-radius:999px;background:var(--card2);color:var(--sub);font:inherit;font-size:15px;font-weight:700}
.t-esc button.on{border-color:var(--acc);color:var(--fg);box-shadow:inset 0 0 0 1px var(--acc)}

/* Fundo decorado: camada fixa atrás de tudo (aurora, partículas e anéis verdes). */
.ceu{position:fixed;top:0;left:0;right:0;bottom:0;z-index:-1;pointer-events:none;overflow:hidden;background-image:var(--ceu);background-repeat:no-repeat;background-size:100% 100%}
.ceu::before{content:"";position:absolute;top:0;left:0;right:0;bottom:0;background-image:var(--estrelas);background-size:var(--estrelas-tam);opacity:var(--estrelas-op)}
.ceu::after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;background-image:var(--estrelas2);background-size:var(--estrelas2-tam);animation:pisca 3.5s ease-in-out infinite alternate}
[data-tema=oled] .ceu::after{animation:none}
.ceu i{position:absolute;left:var(--giro-l);right:var(--giro-l);top:var(--giro-t);height:var(--giro-h);aspect-ratio:1/1;background-image:var(--ceu-giro);background-repeat:no-repeat;background-position:var(--giro-pos);background-size:var(--giro-tam);transform:rotate(var(--giro-r))}
.ceu b{position:absolute;left:0;right:0;bottom:0;height:var(--chao-h);background-image:var(--chao);background-size:var(--chao-tam);-webkit-mask-image:linear-gradient(transparent,#000 50%);mask-image:linear-gradient(transparent,#000 50%)}
body>.ceu>span{position:absolute;display:block;pointer-events:none}
@keyframes pisca{from{opacity:.2}to{opacity:1}}
@keyframes thNuvem600{from{transform:translateX(0)}to{transform:translateX(-600px)}}
@keyframes thSobe260{from{transform:translateY(0)}to{transform:translateY(-260px)}}
@keyframes pCorre{0%{transform:translateX(-120%)}60%,100%{transform:translateX(300%)}}
@keyframes pAnel{0%{transform:scale(.6);opacity:0}15%{opacity:.9}100%{transform:scale(1.3);opacity:0}}
@keyframes pVarreV{0%{filter:none}30%{filter:brightness(1.5);box-shadow:0 0 24px rgba(120,255,60,.75)}100%{filter:none}}
/* Vidro (o --vidro é none neste tema; fica para quando voltar a ter vidro). */
.mais,.seg,.faixa,.chip,.grupo,.folha,.vazio,input[type=search]{-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}

/* ---------- Dark Aero: aurora verde, partículas subindo, brilho correndo nos botões e anéis pulsando ---------- */
:root:not(.th0)[data-tema=darkaero] body>.ceu .k1{left:0;top:18%;width:calc(100% + 600px);height:220px;opacity:.5;will-change:transform;animation:thNuvem600 60s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='220'><defs><linearGradient id='a' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='%2346ff1e' stop-opacity='0'/><stop offset='.55' stop-color='%2346ff1e' stop-opacity='.35'/><stop offset='1' stop-color='%2318c8a0' stop-opacity='0'/></linearGradient></defs><path d='M0 110 Q150 40 300 110 T600 110 V160 Q450 90 300 160 T0 160Z' fill='url(%23a)'/></svg>") 0 0/600px 220px repeat-x}
:root:not(.th0)[data-tema=darkaero] body>.ceu .k2{left:0;right:0;top:0;height:calc(100% + 260px);will-change:transform;animation:thSobe260 24s linear infinite;
  background:radial-gradient(circle at 30px 50px,rgba(140,255,100,.55) 0 1.4px,transparent 3px),radial-gradient(circle at 160px 140px,rgba(140,255,100,.4) 0 1px,transparent 2.4px),radial-gradient(circle at 90px 230px,rgba(200,255,180,.5) 0 1.2px,transparent 2.6px);background-size:200px 260px}
:root:not(.th0)[data-tema=darkaero] .faixa{position:relative;overflow:hidden;isolation:isolate}
:root:not(.th0)[data-tema=darkaero] .faixa::before{content:"";position:absolute;top:-40%;left:-10%;width:60%;height:180%;z-index:-1;pointer-events:none;transform:rotate(18deg);background:linear-gradient(90deg,transparent,rgba(255,255,255,.07) 40%,rgba(255,255,255,.12) 50%,transparent)}
:root:not(.th0)[data-tema=darkaero] :is(.grupo,.an-grupo,.av-proposta){background:linear-gradient(180deg,rgba(255,255,255,.07),transparent 30%),var(--card);border-top-color:rgba(160,255,120,.35)}
:root:not(.th0)[data-tema=darkaero] .btn:not(.sec){padding-left:34px;
  background:radial-gradient(circle 6px at 17px 50%,#ffffff,#c8ffae 35%,rgba(70,255,30,.6) 70%,rgba(70,255,30,0) 100%),var(--acc-fundo)}
[data-tema=darkaero] .btn,[data-tema=darkaero] .seg.abas button.on{position:relative;overflow:hidden;box-shadow:0 0 14px var(--p-brilho),inset 0 1px 0 rgba(255,255,255,.4)}
[data-tema=darkaero] :is(.btn,.seg.abas button.on)::after{content:"";position:absolute;top:0;bottom:0;left:0;width:40%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(230,255,215,.55),transparent);transform:translateX(-120%);animation:pCorre 1.4s ease-out 1 both}
[data-tema=darkaero] .btn.sec::after{display:none}
[data-tema=darkaero] .chip.on{box-shadow:0 0 10px var(--p-brilho)}
[data-tema=darkaero] .seg,[data-tema=darkaero] .seg button,[data-tema=darkaero] input[type=search]{border-radius:999px}
[data-tema=darkaero] .grupo:not(.vit){border-radius:var(--r-card)}
[data-tema=darkaero] .grupo.vit{border-radius:18px}
[data-tema=darkaero] body>.ceu :is(.k3,.k4,.k5){border-radius:50%;opacity:0;will-change:transform,opacity;background:radial-gradient(circle,transparent 0 58%,rgba(120,255,60,.38) 62%,rgba(255,255,255,.25) 63.5%,rgba(60,200,20,.12) 66%,transparent 70%)}
[data-tema=darkaero] body>.ceu :is(.k3,.k4){right:-90px;bottom:70px;width:320px;height:320px;animation:pAnel 5s ease-out infinite}
[data-tema=darkaero] body>.ceu .k4{animation-delay:-2.5s}
[data-tema=darkaero] body>.ceu .k5{left:-60px;top:18%;width:200px;height:200px;animation:pAnel 6s ease-out -1s infinite}
[data-tema=darkaero] .toque{animation:pVarreV .45s ease-out}

/* Quem pediu "Reduzir movimento" no iPhone fica sem as animações. */
@media (prefers-reduced-motion:reduce){
  .ceu::after,.ceu>span,.ceu>i,.ceu>b,.toque,:is(.faixa,.btn,.seg button)::before,:is(.faixa,.btn,.seg button)::after{animation:none!important}
}
`;

module.exports = { CSS_TEMAS };
