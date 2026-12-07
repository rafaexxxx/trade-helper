// Temas: Classicos e Esteticos viram tematicos (v6.5). Parte de temas.js (v8.3.3).

// ---------- v6.5: os 13 temas também viram temáticos (protótipo P3) ----------
// Cores iguais às de antes (o Chromecore foi refeito como cromo tribal); mudam a forma,
// o fundo animado (camadas body>.ceu>span.k1..k5) e a reação ao toque. Os temas de
// vidro perderam o backdrop-filter (o fundo agora se mexe). Keyframes com prefixo p.
const CSS_TODOS = `/* ===== P1: os 13 temas viram temáticos (cores iguais; forma, fundo e toque novos) ===== */
@property --p-orb{syntax:'<angle>';inherits:false;initial-value:0deg}
body>.ceu>span{position:absolute;display:block;pointer-events:none}
/* Clássicos não tinham fundo decorado: o degradê de sempre vai para a camada do fundo. */
[data-tema=azul],[data-tema=dark]{--body-fundo:transparent;--ceu:linear-gradient(180deg,var(--topo),var(--bg) 640px)}
[data-tema=oled]{--body-fundo:transparent;--ceu:linear-gradient(#000,#000)}
/* Temas de vidro: sem desfoque (o fundo agora se mexe) e cartões um pouco mais cheios. */
[data-tema=galaxia]{--vidro:none;--card:rgba(30,14,62,.84);--card2:rgba(72,40,130,.6)}
[data-tema=frutiger]{--vidro:none;--card:rgba(255,255,255,.86);--card2:rgba(255,255,255,.7)}
[data-tema=softclub]{--vidro:none;--card:rgba(10,32,36,.92);--card2:rgba(30,64,70,.85);
  --acc-fundo:linear-gradient(180deg,#e6fffb 0%,#9fe8e2 40%,#4fbdb7 52%,#86dcd6 100%);--c2-fundo:linear-gradient(180deg,#ffffff 0%,#dfe7ec 40%,#a3b0b9 52%,#d0dae0 100%)}
[data-tema=darkaero]{--vidro:none;--card:rgba(10,14,10,.92);--p-brilho:rgba(70,255,30,.38)}
[data-tema=darkaero] body.c2ativa{--p-brilho:rgba(47,140,255,.42)}
[data-tema=gatinhos]{--orelha:#ff9cc2}
[data-tema=gatinhos] body.c2ativa{--orelha:#c3abff}

/* ---------- Azul: pílulas de vidro, ondas, ondinha no toque ---------- */
[data-tema=azul] :is(.btn,.chip,.seg button){position:relative;overflow:hidden}
[data-tema=azul] .btn,[data-tema=azul] .seg.abas button.on{border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,0) 52%),var(--acc-fundo);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 4px 12px rgba(23,59,130,.25)}
[data-tema=azul] .btn.sec{background:linear-gradient(180deg,#ffffff,#eef2fa);box-shadow:inset 0 1px 0 #fff,0 2px 6px rgba(16,24,40,.08)}
[data-tema=azul] .chip{background:linear-gradient(180deg,#ffffff,#f1f4fb)}
[data-tema=azul] .chip.on{background:linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,0) 52%),var(--acc-fundo)}
[data-tema=azul] .seg,[data-tema=azul] .seg button,[data-tema=azul] input[type=search]{border-radius:999px}
[data-tema=azul] .grupo{border-radius:20px}
[data-tema=azul] .faixa{position:relative;overflow:hidden;border-radius:22px}
[data-tema=azul] .faixa::after{content:"";position:absolute;left:0;right:0;bottom:0;height:40px;pointer-events:none;opacity:.16;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='40'><path d='M0 20 Q25 8 50 20 T100 20 T150 20 T200 20 V40 H0Z' fill='white'/></svg>") 0 100%/200px 40px repeat-x}
[data-tema=azul] .rip{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:currentColor;opacity:.35;pointer-events:none;animation:pOndinha .55s ease-out forwards}
[data-tema=azul] body>.ceu :is(.k1,.k2){left:0;bottom:0;width:calc(100% + 400px);height:80px;will-change:transform;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='80'><path d='M0 40 Q50 18 100 40 T200 40 T300 40 T400 40 V80 H0Z' fill='%23173b82' fill-opacity='.07'/></svg>") 0 100%/400px 80px repeat-x}
[data-tema=azul] body>.ceu .k1{animation:pOnda 16s linear infinite}
[data-tema=azul] body>.ceu .k2{bottom:16px;opacity:.75;animation:pOnda 26s linear infinite reverse}
[data-tema=azul] body>.ceu .k3{left:0;top:0;width:calc(100% + 400px);height:80px;opacity:.5;transform:scaleY(-1);will-change:transform;animation:pOndaTopo 30s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='80'><path d='M0 40 Q50 18 100 40 T200 40 T300 40 T400 40 V80 H0Z' fill='%23173b82' fill-opacity='.05'/></svg>") 0 100%/400px 80px repeat-x}

/* ---------- Dark: cara de ferramenta, grade técnica, afunda ---------- */
[data-tema=dark] .btn{border-radius:7px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 1px 0 rgba(0,0,0,.5),0 0 0 1px rgba(143,168,255,.25)}
[data-tema=dark] .btn.sec{box-shadow:inset 0 1px 0 rgba(255,255,255,.06)}
[data-tema=dark] :is(.chip,.chip-conta,.cont,.tag){border-radius:6px}
[data-tema=dark] .seg,[data-tema=dark] input[type=search],[data-tema=dark] .mais{border-radius:8px}
[data-tema=dark] .seg button{border-radius:6px}
[data-tema=dark] .grupo{border-radius:10px}
[data-tema=dark] .thumb{border-radius:6px}
[data-tema=dark] .faixa{position:relative;border-radius:10px}
[data-tema=dark] .faixa::after{content:"";position:absolute;top:6px;right:6px;bottom:6px;left:6px;pointer-events:none;
  background:linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.55)) 0 0/12px 1.5px no-repeat,linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.55)) 0 0/1.5px 12px no-repeat,
  linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.55)) 100% 0/12px 1.5px no-repeat,linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.55)) 100% 0/1.5px 12px no-repeat,
  linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.55)) 0 100%/12px 1.5px no-repeat,linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.55)) 0 100%/1.5px 12px no-repeat,
  linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.55)) 100% 100%/12px 1.5px no-repeat,linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.55)) 100% 100%/1.5px 12px no-repeat}
[data-tema=dark] body>.ceu .k1{top:0;left:0;right:0;bottom:0;
  background:linear-gradient(rgba(143,168,255,.07) 1px,transparent 1px) 0 0/120px 120px,linear-gradient(90deg,rgba(143,168,255,.07) 1px,transparent 1px) 0 0/120px 120px,
  linear-gradient(rgba(143,168,255,.035) 1px,transparent 1px) 0 0/24px 24px,linear-gradient(90deg,rgba(143,168,255,.035) 1px,transparent 1px) 0 0/24px 24px}
[data-tema=dark] body>.ceu .k2{left:0;right:0;top:0;height:140px;will-change:transform;background:linear-gradient(transparent,rgba(143,168,255,.07) 48%,rgba(143,168,255,.16) 50%,transparent 52%);animation:pVarre 9s linear infinite}

/* ---------- OLED: só contorno, pixels piscando, acende ---------- */
[data-tema=oled] .btn{background:transparent;color:var(--acc-t);border:1px solid var(--acc);border-radius:999px;letter-spacing:.04em}
[data-tema=oled] .btn.sec{border-color:#3a3a3f;color:var(--sub)}
[data-tema=oled] .chip,[data-tema=oled] .chip-conta,[data-tema=oled] .mais,[data-tema=oled] input[type=search]{background:transparent;border-color:#2a2a2e}
[data-tema=oled] .chip.on{background:transparent;color:var(--acc-t);border-color:var(--acc)}
[data-tema=oled] .seg{background:transparent;border:1px solid #232327}
[data-tema=oled] .seg.abas button.on{background:transparent;color:var(--acc-t);box-shadow:inset 0 0 0 1px var(--acc)}
[data-tema=oled] .grupo{background:transparent;border-color:#1c1c1f}
[data-tema=oled] .faixa{background:transparent;border-color:#2a2a2e}
[data-tema=oled] .av{background:transparent;color:var(--acc-t);box-shadow:inset 0 0 0 1px var(--acc)}
[data-tema=oled] body>.ceu :is(.k1,.k2){top:0;left:0;right:0;bottom:0}
[data-tema=oled] body>.ceu .k1{animation:pPixel 3.2s steps(1) infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><g fill='white' fill-opacity='.35'><rect x='18' y='30' width='2' height='2'/><rect x='96' y='12' width='1.5' height='1.5'/><rect x='60' y='88' width='2' height='2'/><rect x='120' y='118' width='1.5' height='1.5'/></g></svg>") 0 0/140px 140px}
[data-tema=oled] body>.ceu .k2{animation:pPixel 4.1s steps(1) -2s infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='190' height='170'><g fill='white' fill-opacity='.3'><rect x='40' y='60' width='1.5' height='1.5'/><rect x='150' y='30' width='2' height='2'/><rect x='110' y='140' width='1.5' height='1.5'/></g></svg>") 0 0/190px 170px}

/* ---------- Galáxia: cometa orbitando os botões, estrelas cadentes, supernova ---------- */
[data-tema=galaxia] .btn,[data-tema=galaxia] .seg.abas button.on{position:relative;border-radius:999px}
[data-tema=galaxia] .grupo{border-radius:22px}
[data-tema=galaxia] :is(.btn,.seg.abas button.on)::after{content:"";position:absolute;top:-3px;right:-3px;bottom:-3px;left:-3px;border-radius:inherit;padding:2px;pointer-events:none;
  background:conic-gradient(from var(--p-orb,0deg),transparent 0 290deg,rgba(255,255,255,.15) 320deg,#ffffff 352deg,transparent 360deg);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:pOrbita 3.5s linear infinite}
[data-tema=galaxia] .seg.abas button.on::after{animation-delay:-1.7s}
[data-tema=galaxia] body>.ceu :is(.k1,.k2){left:-40%;width:150px;height:2px;opacity:0;border-radius:2px;background:linear-gradient(90deg,transparent,rgba(230,215,255,.6) 60%,#ffffff);will-change:transform,opacity}
[data-tema=galaxia] body>.ceu .k1{top:10%;animation:pCadente 9s linear infinite}
[data-tema=galaxia] body>.ceu .k2{top:38%;animation:pCadente 12s linear -5s infinite}

/* ---------- Frutiger Aero: gel aqua, bolhas e nuvens, a bolha estoura ---------- */
/* Botões de bolha de sabão: miolo transparente que escurece na borda, brilhos e um aro furta-cor. */
[data-tema=frutiger]{
  --bolha:radial-gradient(circle at 28% 26%,rgba(255,255,255,.95) 0 7%,rgba(255,255,255,0) 17%),radial-gradient(ellipse 40% 30% at 72% 82%,rgba(255,255,255,.55),transparent 70%),radial-gradient(130% 150% at 50% 35%,rgba(150,225,255,.25) 0%,rgba(34,163,230,.75) 62%,rgba(8,104,168,.95) 82%,rgba(200,245,255,.95) 100%);
  --bolha-clara:radial-gradient(circle at 28% 26%,rgba(255,255,255,.95) 0 7%,rgba(255,255,255,0) 17%),radial-gradient(130% 150% at 50% 35%,rgba(255,255,255,.35) 0%,rgba(190,232,255,.55) 70%,rgba(255,255,255,.95) 100%)}
[data-tema=frutiger] body.c2ativa{--bolha:radial-gradient(circle at 28% 26%,rgba(255,255,255,.95) 0 7%,rgba(255,255,255,0) 17%),radial-gradient(ellipse 40% 30% at 72% 82%,rgba(255,255,255,.55),transparent 70%),radial-gradient(130% 150% at 50% 35%,rgba(255,200,240,.25) 0%,rgba(194,90,168,.78) 62%,rgba(122,42,102,.95) 82%,rgba(255,225,245,.95) 100%)}
[data-tema=frutiger] :is(.btn,.chip.on,.seg.abas button.on){position:relative;border-radius:999px;background:var(--bolha);color:#ffffff;text-shadow:0 1px 2px rgba(0,50,100,.45);border-color:transparent;
  box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.85),inset 0 -6px 12px rgba(0,60,120,.3),0 6px 14px rgba(10,100,170,.28)}
[data-tema=frutiger] :is(.btn,.chip.on,.seg.abas button.on)::after{content:"";position:absolute;top:0;right:0;bottom:0;left:0;border-radius:inherit;padding:2px;pointer-events:none;opacity:.7;
  background:conic-gradient(from 200deg,rgba(255,150,220,.9),rgba(150,255,230,.9),rgba(160,200,255,.9),rgba(255,240,160,.8),rgba(255,150,220,.9));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
[data-tema=frutiger] .btn{padding-top:14px;padding-bottom:14px}
[data-tema=frutiger] .btn.sec,[data-tema=frutiger] .chip{background:var(--bolha-clara);color:var(--acc-t);text-shadow:none;border-color:transparent;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.95),inset 0 -4px 10px rgba(10,100,170,.12),0 4px 10px rgba(10,80,140,.14)}
[data-tema=frutiger] .chip{position:relative}
[data-tema=frutiger] .chip.filtro.on{background:var(--neg-bg);color:var(--neg);text-shadow:none}
[data-tema=frutiger] .seg,[data-tema=frutiger] .seg button,[data-tema=frutiger] input[type=search]{border-radius:999px}
[data-tema=frutiger] .grupo{border-radius:22px}
[data-tema=frutiger] .faixa{border-radius:24px}
[data-tema=frutiger] body>.ceu .k1{left:0;right:0;top:0;height:calc(100% + 300px);will-change:transform;animation:pSobe300 12s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='300'><g fill='none' stroke='white' stroke-opacity='.85'><circle cx='30' cy='60' r='9' stroke-width='1.5'/><circle cx='140' cy='160' r='14' stroke-width='1.5'/><circle cx='90' cy='260' r='6' stroke-width='1.2'/></g><g fill='white' fill-opacity='.8'><circle cx='26' cy='56' r='2.5'/><circle cx='134' cy='154' r='3.5'/><circle cx='88' cy='258' r='1.6'/></g></svg>") 0 0/200px 300px}
[data-tema=frutiger] body>.ceu .k2{left:0;top:5%;height:160px;width:calc(100% + 600px);will-change:transform;animation:pNuvem 70s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='160'><g fill='white' fill-opacity='.75'><ellipse cx='90' cy='90' rx='60' ry='22'/><ellipse cx='120' cy='72' rx='34' ry='26'/><ellipse cx='70' cy='78' rx='26' ry='18'/><ellipse cx='420' cy='50' rx='50' ry='16'/><ellipse cx='445' cy='36' rx='26' ry='18'/></g></svg>") 0 0/600px 160px repeat-x}

/* ---------- Gen X Soft Club: cromo líquido, equalizador, pulso de som ---------- */
[data-tema=softclub] .btn,[data-tema=softclub] .seg.abas button.on{border-radius:999px;box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 0 14px rgba(95,211,204,.3)}
[data-tema=softclub] .chip.on{box-shadow:inset 0 1px 0 rgba(255,255,255,.7)}
[data-tema=softclub] .seg,[data-tema=softclub] .seg button,[data-tema=softclub] input[type=search]{border-radius:999px}
[data-tema=softclub] .grupo{border-radius:20px}
[data-tema=softclub] .faixa{border-radius:26px}
[data-tema=softclub] body>.ceu :is(.k4,.k5){left:0;right:0;bottom:0;height:110px;transform-origin:50% 100%;will-change:transform;background:repeating-linear-gradient(90deg,rgba(130,230,225,.16) 0 6px,transparent 6px 12px);
  -webkit-mask:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 100' preserveAspectRatio='none'><path d='M0 100 V60 H12 V30 H24 V70 H36 V20 H48 V50 H60 V10 H72 V40 H84 V65 H96 V25 H108 V55 H120 V100Z'/></svg>") 0 0/240px 100% repeat-x;
  mask:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 100' preserveAspectRatio='none'><path d='M0 100 V60 H12 V30 H24 V70 H36 V20 H48 V50 H60 V10 H72 V40 H84 V65 H96 V25 H108 V55 H120 V100Z'/></svg>") 0 0/240px 100% repeat-x}
[data-tema=softclub] body>.ceu .k4{animation:pEq 1.1s ease-in-out infinite alternate}
[data-tema=softclub] body>.ceu .k5{opacity:.6;-webkit-mask-position:120px 0;mask-position:120px 0;animation:pEq .8s ease-in-out -.4s infinite alternate}
[data-tema=softclub] body>.ceu .k1{left:0;top:42%;height:80px;width:calc(100% + 300px);will-change:transform;animation:pOnda300 10s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='80'><path d='M0 40 Q37.5 10 75 40 T150 40 T225 40 T300 40' fill='none' stroke='%238ce6e1' stroke-opacity='.14' stroke-width='1.5'/><path d='M0 40 Q37.5 64 75 40 T150 40 T225 40 T300 40' fill='none' stroke='%238ce6e1' stroke-opacity='.08' stroke-width='1'/></svg>") 0 0/300px 80px repeat-x}

/* ---------- Gatinhos: orelhinhas, patinhas, gatinho espiando ---------- */
[data-tema=gatinhos] .btn,[data-tema=gatinhos] .seg.abas button.on{position:relative;border-radius:999px}
[data-tema=gatinhos] :is(.btn,.seg.abas button.on)::before,[data-tema=gatinhos] :is(.btn,.seg.abas button.on)::after{content:"";position:absolute;top:-8px;width:16px;height:13px;background:inherit;pointer-events:none;clip-path:polygon(50% 0,100% 100%,0 100%)}
[data-tema=gatinhos] :is(.btn,.seg.abas button.on)::before{left:16px;transform:rotate(-14deg)}
[data-tema=gatinhos] :is(.btn,.seg.abas button.on)::after{right:16px;transform:rotate(14deg)}
[data-tema=gatinhos] .seg.abas button.on::before,[data-tema=gatinhos] .seg.abas button.on::after{top:-7px;width:12px;height:10px}
[data-tema=gatinhos] .faixa{position:relative;border-radius:26px}
[data-tema=gatinhos] .faixa::before,[data-tema=gatinhos] .faixa::after{content:"";position:absolute;top:-13px;width:30px;height:24px;background:var(--orelha);pointer-events:none;clip-path:polygon(50% 0,100% 100%,0 100%)}
[data-tema=gatinhos] .faixa::before{left:22px;transform:rotate(-16deg)}
[data-tema=gatinhos] .faixa::after{right:22px;transform:rotate(16deg)}
[data-tema=gatinhos] .chip{border-width:2px}
[data-tema=gatinhos] .seg,[data-tema=gatinhos] .seg button,[data-tema=gatinhos] input[type=search]{border-radius:999px}
[data-tema=gatinhos] .grupo{border-radius:24px}
[data-tema=gatinhos] .thumb{border-radius:50%}
[data-tema=gatinhos] body>.ceu :is(.k1,.k2){top:0;left:0;right:0;bottom:0;opacity:0;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='260'><g fill='%23e0447f' fill-opacity='.16'><g transform='translate(30 200) rotate(-30)'><ellipse cx='8' cy='10' rx='6' ry='5'/><circle cx='2' cy='3' r='2.2'/><circle cx='7' cy='0' r='2.2'/><circle cx='12' cy='0.5' r='2.2'/><circle cx='16' cy='4' r='2'/></g><g transform='translate(80 140) rotate(-30)'><ellipse cx='8' cy='10' rx='6' ry='5'/><circle cx='2' cy='3' r='2.2'/><circle cx='7' cy='0' r='2.2'/><circle cx='12' cy='0.5' r='2.2'/><circle cx='16' cy='4' r='2'/></g><g transform='translate(130 80) rotate(-30)'><ellipse cx='8' cy='10' rx='6' ry='5'/><circle cx='2' cy='3' r='2.2'/><circle cx='7' cy='0' r='2.2'/><circle cx='12' cy='0.5' r='2.2'/><circle cx='16' cy='4' r='2'/></g><g transform='translate(180 20) rotate(-30)'><ellipse cx='8' cy='10' rx='6' ry='5'/><circle cx='2' cy='3' r='2.2'/><circle cx='7' cy='0' r='2.2'/><circle cx='12' cy='0.5' r='2.2'/><circle cx='16' cy='4' r='2'/></g></g></svg>") 0 0/220px 260px}
[data-tema=gatinhos] body>.ceu .k1{animation:pPatas 6s ease-in-out infinite}
[data-tema=gatinhos] body>.ceu .k2{background-position:110px 130px;animation:pPatas 6s ease-in-out -3s infinite}
[data-tema=gatinhos] body>.ceu .k3{right:14px;bottom:0;width:104px;height:84px;transform:translateY(100%);animation:pEspia 13s ease-in-out infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 104 84'><path d='M14 40 L20 4 L42 22 Z M90 40 L84 4 L62 22 Z' fill='%23ffb3cf' stroke='%233a2230' stroke-width='2.5' stroke-linejoin='round'/><ellipse cx='52' cy='56' rx='44' ry='36' fill='%23ffc9dd' stroke='%233a2230' stroke-width='2.5'/><circle cx='36' cy='50' r='5' fill='%233a2230'/><circle cx='68' cy='50' r='5' fill='%233a2230'/><circle cx='37.5' cy='48.5' r='1.6' fill='white'/><circle cx='69.5' cy='48.5' r='1.6' fill='white'/><ellipse cx='24' cy='62' rx='6' ry='3.5' fill='%23ff8ab6'/><ellipse cx='80' cy='62' rx='6' ry='3.5' fill='%23ff8ab6'/><path d='M49 58 L55 58 L52 62 Z' fill='%23e0447f'/></svg>") center bottom/contain no-repeat}
.pata{position:fixed;z-index:70;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;animation:pPata .7s ease-out forwards;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><g fill='%23e0447f'><ellipse cx='17' cy='22' rx='8' ry='6.5'/><circle cx='8' cy='12' r='3.4'/><circle cx='14' cy='7.5' r='3.4'/><circle cx='21' cy='7.5' r='3.4'/><circle cx='27' cy='12' r='3.4'/></g></svg>") center/contain no-repeat}

/* ---------- Dark Aero: brilho verde correndo, anéis pulsando, varredura ---------- */
[data-tema=darkaero] .btn,[data-tema=darkaero] .seg.abas button.on{position:relative;overflow:hidden;border-radius:999px;box-shadow:0 0 14px var(--p-brilho),inset 0 1px 0 rgba(255,255,255,.4)}
[data-tema=darkaero] :is(.btn,.seg.abas button.on)::after{content:"";position:absolute;top:0;bottom:0;left:0;width:40%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(230,255,215,.55),transparent);transform:translateX(-120%);animation:pCorre 3.2s ease-in-out infinite}
[data-tema=darkaero] .btn.sec::after{opacity:.35}
[data-tema=darkaero] .chip.on{box-shadow:0 0 10px var(--p-brilho)}
[data-tema=darkaero] .seg,[data-tema=darkaero] .seg button,[data-tema=darkaero] input[type=search]{border-radius:999px}
[data-tema=darkaero] .grupo{border-radius:18px}
[data-tema=darkaero] body>.ceu :is(.k3,.k4,.k5){border-radius:50%;opacity:0;will-change:transform,opacity;background:radial-gradient(circle,transparent 0 58%,rgba(120,255,60,.38) 62%,rgba(255,255,255,.25) 63.5%,rgba(60,200,20,.12) 66%,transparent 70%)}
[data-tema=darkaero] body>.ceu :is(.k3,.k4){right:-90px;bottom:70px;width:320px;height:320px;animation:pAnel 5s ease-out infinite}
[data-tema=darkaero] body>.ceu .k4{animation-delay:-2.5s}
[data-tema=darkaero] body>.ceu .k5{left:-60px;top:18%;width:200px;height:200px;animation:pAnel 6s ease-out -1s infinite}

/* ---------- Frutiger Metro: sombra dura marcada, círculos girando, afunda ---------- */
[data-tema=metro] .btn{border:2px solid #111;box-shadow:4px 4px 0 #111}
[data-tema=metro] .btn.sec{background:#ffffff;color:#111}
[data-tema=metro] .chip{border:2px solid #111;box-shadow:2px 2px 0 #111}
[data-tema=metro] .seg{border:2px solid #111;box-shadow:3px 3px 0 #111;background:#ffffff}
[data-tema=metro] .seg.abas button.on{box-shadow:none}
[data-tema=metro] .grupo{border-width:2px;box-shadow:6px 6px 0 #111}
[data-tema=metro] .faixa{border-width:2px;box-shadow:6px 6px 0 #ffffff,6px 6px 0 2px #111}
[data-tema=metro] input[type=search]{border:2px solid #111;box-shadow:3px 3px 0 #111}
[data-tema=metro] .mais,[data-tema=metro] .chip-conta{border:2px solid #111;box-shadow:2px 2px 0 #111}
[data-tema=metro] body>.ceu :is(.k1,.k2,.k3){will-change:transform;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><g fill='none' stroke-linecap='round'><circle cx='100' cy='100' r='92' stroke='%23111' stroke-width='10' stroke-dasharray='120 40 30 40'/><circle cx='100' cy='100' r='72' stroke='white' stroke-width='5' stroke-dasharray='60 30'/><circle cx='100' cy='100' r='54' stroke='%23111' stroke-width='4' stroke-dasharray='8 12'/></g></svg>") center/contain no-repeat}
[data-tema=metro] body>.ceu .k1{left:-70px;top:36%;width:260px;height:260px;animation:pGira 40s linear infinite}
[data-tema=metro] body>.ceu .k2{right:-50px;top:6%;width:180px;height:180px;animation:pGira 26s linear infinite reverse}
[data-tema=metro] body>.ceu .k3{right:20px;bottom:40px;width:110px;height:110px;animation:pGira 18s linear infinite}

/* ---------- Reação ao toque ---------- */
[data-tema=dark] .toque{animation:pAfunda .25s ease-out}
[data-tema=oled] .toque{animation:pAcende .45s ease-out}
[data-tema=galaxia] .toque{animation:pSupernova .5s ease-out}
[data-tema=frutiger] .toque{animation:pEstoura .4s ease-out}
[data-tema=softclub] .toque{animation:pPulsoSom .7s ease-out}
[data-tema=gatinhos] .toque{animation:pAmassa .3s ease-out}
[data-tema=darkaero] .toque{animation:pVarreV .45s ease-out}
[data-tema=metro] .toque{animation:pEmpurra .22s ease-out}

@keyframes pOndinha{from{transform:scale(1);opacity:.35}to{transform:scale(22);opacity:0}}
@keyframes pOnda{from{transform:translateX(0)}to{transform:translateX(-400px)}}
@keyframes pOndaTopo{from{transform:scaleY(-1) translateX(0)}to{transform:scaleY(-1) translateX(-400px)}}
@keyframes pOnda300{from{transform:translateX(0)}to{transform:translateX(-300px)}}
@keyframes pVarre{from{transform:translateY(-140px)}to{transform:translateY(110vh)}}
@keyframes pPixel{0%,100%{opacity:.15}30%{opacity:1}31%{opacity:.4}60%{opacity:.9}61%{opacity:.1}}
@keyframes pSobe260{from{transform:translateY(0)}to{transform:translateY(-260px)}}
@keyframes pSobe200{from{transform:translateY(0)}to{transform:translateY(-200px)}}
@keyframes pSobe300{from{transform:translateY(0)}to{transform:translateY(-300px)}}
@keyframes pCorrida{from{transform:translateX(0)}to{transform:translateX(-400px)}}
@keyframes pOrbita{to{--p-orb:360deg}}
@keyframes pCadente{0%{transform:translate(0,0) rotate(25deg);opacity:0}2%{opacity:1}9%{transform:translate(120vw,56vw) rotate(25deg);opacity:0}100%{transform:translate(120vw,56vw) rotate(25deg);opacity:0}}
@keyframes pNuvem{from{transform:translateX(0)}to{transform:translateX(-600px)}}
@keyframes pEq{from{transform:scaleY(.35)}to{transform:scaleY(1)}}
@keyframes pPatas{0%,100%{opacity:0}40%,60%{opacity:1}}
@keyframes pEspia{0%,55%{transform:translateY(100%)}63%,80%{transform:translateY(18%)}66%{transform:translateY(22%) rotate(-4deg)}72%{transform:translateY(18%) rotate(4deg)}88%,100%{transform:translateY(100%)}}
@keyframes pPata{0%{transform:scale(.3) translateY(0);opacity:0}30%{transform:scale(1.15) translateY(-6px);opacity:1}100%{transform:scale(1) translateY(-22px);opacity:0}}
@keyframes pCorre{0%{transform:translateX(-120%)}60%,100%{transform:translateX(300%)}}
@keyframes pAnel{0%{transform:scale(.6);opacity:0}15%{opacity:.9}100%{transform:scale(1.3);opacity:0}}
@keyframes pReflexo{0%,55%{transform:translateX(-150%) skewX(-12deg)}85%,100%{transform:translateX(400%) skewX(-12deg)}}
@keyframes pReflexoR{from{transform:translateX(-150%) skewX(-12deg)}to{transform:translateX(400%) skewX(-12deg)}}
@keyframes pBrilha{from{transform:rotate(0deg) scale(.75);opacity:.45}to{transform:rotate(45deg) scale(1.1);opacity:1}}
@keyframes pPonta{from{filter:brightness(.8)}to{filter:brightness(1.35)}}
@keyframes pRespiraC{from{transform:scale(.96)}to{transform:scale(1.04)}}
@keyframes pLuzC{0%{transform:translateX(-120%)}70%,100%{transform:translateX(320%)}}
@keyframes pEspeta{0%{transform:none}35%{transform:scale(1.06);filter:brightness(1.4)}100%{transform:none;filter:none}}
@keyframes pCoracao{from{transform:perspective(700px) rotateY(0deg)}to{transform:perspective(700px) rotateY(360deg)}}
@keyframes pGira{to{transform:rotate(360deg)}}
@keyframes pAfunda{0%{transform:none}40%{transform:translateY(1px) scale(.97);filter:brightness(.85)}100%{transform:none;filter:none}}
@keyframes pAcende{0%{box-shadow:0 0 0 0 rgba(255,255,255,0)}25%{box-shadow:0 0 18px 2px rgba(255,255,255,.5);filter:brightness(1.6)}100%{box-shadow:0 0 0 0 rgba(255,255,255,0);filter:none}}
@keyframes pQuica{0%{transform:none}25%{transform:translateY(2px) scale(1.05,.92)}50%{transform:translateY(-5px) scale(.97,1.04)}75%{transform:translateY(0) scale(1.01,.99)}100%{transform:none}}
@keyframes pArranca{0%{transform:none}30%{transform:translateX(-3px)}60%{transform:translateX(7px) skewX(-8deg)}100%{transform:none}}
@keyframes pSupernova{0%{box-shadow:0 0 0 0 rgba(208,187,255,.85);filter:brightness(1.8)}100%{box-shadow:0 0 0 18px rgba(208,187,255,0);filter:none}}
@keyframes pEstoura{0%{transform:scale(1)}35%{transform:scale(1.14,1.08);filter:brightness(1.2)}55%{transform:scale(.9,.95);opacity:.75}80%{transform:scale(1.03);opacity:1}100%{transform:scale(1);filter:none}}
@keyframes pPulsoSom{0%{box-shadow:0 0 0 0 rgba(95,211,204,.6),0 0 0 0 rgba(95,211,204,.35)}100%{box-shadow:0 0 0 10px rgba(95,211,204,0),0 0 0 22px rgba(95,211,204,0)}}
@keyframes pAmassa{0%{transform:none}40%{transform:scale(.93,1.05) rotate(-2deg)}70%{transform:scale(1.03,.97) rotate(1deg)}100%{transform:none}}
@keyframes pVarreV{0%{filter:none}30%{filter:brightness(1.5);box-shadow:0 0 24px rgba(120,255,60,.75)}100%{filter:none}}
@keyframes pMetal{0%{filter:brightness(1.7)}25%{transform:translateX(-2px)}50%{transform:translateX(2px)}75%{transform:translateX(-1px)}100%{transform:none;filter:none}}
@keyframes pEmpurra{0%{transform:none}40%{transform:translate(3px,3px);box-shadow:0 0 0 #111}100%{transform:none}}

@media (prefers-reduced-motion:reduce){
  body>.ceu>span,body>.ceu i,.toque,.rip,.pata,:is(.btn,.seg button,.faixa)::after{animation:none!important}
  .rip,.pata{display:none}
}
`;

module.exports = { CSS_TODOS };
