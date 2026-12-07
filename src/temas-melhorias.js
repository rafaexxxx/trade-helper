// Temas: melhorias dos temas antigos, Archangel e botoes novos (lotes 3 e 4 da v6.19). Parte de temas.js (v8.3.3).
// X so reforca a prioridade das regras; a classe .th0 nunca e usada.
const X = ':root:not(.th0)';
const CSS_NOVOS_B = `/* =====================================================================
   TEMAS · LOTE 3 (melhorias): Galáxia, Noir, Abissal, Obsidiana e Acid.
   Tudo aqui vale só sem a classe .antes no <html> (botão "Antes / Depois" do protótipo),
   por isso cada regra começa com ${X}. Cores dos temas não mudam.
   ===================================================================== */

/* ---------- Galáxia: espaço mais rico (nebulosa em camadas, planeta com anel, cometa) + constelações e órbita ---------- */
${X}[data-tema=galaxia] body>.ceu :is(.k1,.k2){left:-30%;right:-30%;top:-10%;bottom:-10%;width:auto;height:auto;opacity:1;border-radius:0;will-change:transform}
${X}[data-tema=galaxia] body>.ceu .k1{animation:thNebula1 70s ease-in-out infinite alternate;
  background:radial-gradient(ellipse 30% 18% at 30% 30%,rgba(230,90,200,.30),transparent 70%),radial-gradient(ellipse 22% 14% at 38% 36%,rgba(255,160,230,.18),transparent 70%),radial-gradient(ellipse 35% 20% at 70% 72%,rgba(120,70,255,.30),transparent 70%),radial-gradient(ellipse 18% 10% at 64% 68%,rgba(200,170,255,.2),transparent 70%)}
${X}[data-tema=galaxia] body>.ceu .k2{animation:thNebula2 90s ease-in-out infinite alternate;
  background:radial-gradient(ellipse 26% 16% at 75% 22%,rgba(80,170,255,.22),transparent 70%),radial-gradient(ellipse 30% 18% at 20% 75%,rgba(60,200,230,.16),transparent 70%),radial-gradient(ellipse 45% 5% at 50% 52%,rgba(255,220,250,.10),transparent 70%)}
${X}[data-tema=galaxia] body>.ceu .k3{right:-34px;top:60%;width:160px;height:160px;opacity:.9;will-change:transform;animation:thAlgodao 12s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><defs><radialGradient id='p' cx='.35' cy='.32' r='.78'><stop offset='0' stop-color='%23efe0ff'/><stop offset='.4' stop-color='%238a62d6'/><stop offset='.78' stop-color='%23281048'/><stop offset='1' stop-color='%230e0520'/></radialGradient><linearGradient id='a' x1='0' x2='1'><stop offset='0' stop-color='%23ffffff' stop-opacity='0'/><stop offset='.3' stop-color='%23f0dcff' stop-opacity='.75'/><stop offset='.7' stop-color='%23c8b0ff' stop-opacity='.5'/><stop offset='1' stop-color='%23ffffff' stop-opacity='0'/></linearGradient></defs><path d='M14.6 121.3 A88 22 -14 0 1 185.4 78.7' fill='none' stroke='url(%23a)' stroke-width='6'/><circle cx='100' cy='100' r='52' fill='url(%23p)'/><path d='M185.4 78.7 A88 22 -14 0 1 14.6 121.3' fill='none' stroke='url(%23a)' stroke-width='6'/></svg>") center/contain no-repeat}
${X}[data-tema=galaxia] body>.ceu .k4{top:0;left:0;right:0;bottom:0;will-change:opacity;animation:thPisca2 5s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='340'><g stroke='%23d8c8ff' stroke-opacity='.3' stroke-width='.7' fill='none'><path d='M30 40 L80 70 L120 50 L170 90 L150 140'/><path d='M190 210 L222 250 L184 292 L140 272'/><path d='M40 236 L70 204 L104 222'/></g><g fill='%23ffffff'><circle cx='30' cy='40' r='1.6'/><circle cx='80' cy='70' r='1.2'/><circle cx='120' cy='50' r='1.8'/><circle cx='170' cy='90' r='1.3'/><circle cx='150' cy='140' r='1.6'/><circle cx='190' cy='210' r='1.4'/><circle cx='222' cy='250' r='1.8'/><circle cx='184' cy='292' r='1.2'/><circle cx='140' cy='272' r='1.5'/><circle cx='40' cy='236' r='1.3'/><circle cx='70' cy='204' r='1.7'/><circle cx='104' cy='222' r='1.2'/></g></svg>") 0 0/260px 340px}
${X}[data-tema=galaxia] body>.ceu .k5{left:-30%;top:12%;width:220px;height:2px;border-radius:2px;opacity:0;will-change:transform,opacity;animation:thCometa 17s linear 3s infinite;
  background:linear-gradient(90deg,transparent,rgba(190,210,255,.45) 70%,#ffffff);box-shadow:0 0 8px rgba(255,255,255,.8)}
${X}[data-tema=galaxia] .faixa{position:relative;overflow:hidden;isolation:isolate}
${X}[data-tema=galaxia] .faixa::before{content:"";position:absolute;left:-12%;right:-12%;top:30%;height:120%;z-index:-1;pointer-events:none;border:1px solid rgba(225,200,255,.24);border-radius:50%;transform:rotate(-8deg)}
${X}[data-tema=galaxia] .faixa::after{content:"";position:absolute;left:-12%;width:124%;top:90%;aspect-ratio:1/1;margin-top:-62%;z-index:-1;pointer-events:none;will-change:transform;animation:thOrbitaV 16s linear infinite;
  background:radial-gradient(circle 6px at 50% 0%,#ffffff,rgba(220,200,255,.7) 45%,transparent 100%)}
${X}[data-tema=galaxia] .chip.on{box-shadow:0 0 12px rgba(180,140,255,.55)}
${X}[data-tema=galaxia] :is(.grupo,.an-grupo,.av-proposta){border-top-color:rgba(225,200,255,.4)}

/* ---------- Noir: cena de filme (luz de persiana, chuva escorrendo no vidro, fumaça subindo) ---------- */
${X}[data-tema=noir] body>.ceu::after{background:radial-gradient(ellipse at 50% 45%,transparent 42%,rgba(0,0,0,.82) 100%);background-size:100% 100%;animation:none;opacity:1}
${X}[data-tema=noir] body>.ceu .k3{top:0;left:0;right:0;bottom:0;opacity:0;will-change:transform,opacity;animation:thFumacaN 16s ease-in-out infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 460'><filter id='b'><feGaussianBlur stdDeviation='4'/></filter><g fill='none' stroke='white' stroke-linecap='round' filter='url(%23b)'><path d='M120 460 C90 420 150 390 118 350 C86 310 150 280 120 236 C96 200 140 170 118 120 C104 90 130 60 116 20' stroke-opacity='.16' stroke-width='14'/><path d='M126 440 C150 404 104 380 130 340 C154 304 108 276 132 236' stroke-opacity='.10' stroke-width='22'/></g></svg>") right 4% bottom -60px/220px 500px no-repeat}
${X}[data-tema=noir] body>.ceu .k4{top:-12%;left:-35%;width:125%;height:95%;will-change:transform,opacity;animation:thPersiana 20s ease-in-out infinite alternate;
  background:repeating-linear-gradient(-28deg,rgba(255,255,255,.09) 0 16px,transparent 16px 36px);
  -webkit-mask-image:radial-gradient(ellipse 65% 60% at 30% 30%,#000 20%,transparent 75%);mask-image:radial-gradient(ellipse 65% 60% at 30% 30%,#000 20%,transparent 75%)}
${X}[data-tema=noir] body>.ceu .k5{left:0;right:0;top:-400px;height:calc(100% + 400px);will-change:transform;animation:thCai 15s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='400'><defs><linearGradient id='r' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='white' stop-opacity='0'/><stop offset='1' stop-color='white' stop-opacity='.16'/></linearGradient></defs><g fill='url(%23r)'><rect x='29' y='20' width='1.4' height='70'/><rect x='119' y='170' width='1.2' height='90'/><rect x='69' y='290' width='1.2' height='60'/></g><g fill='white' fill-opacity='.22' stroke='black' stroke-opacity='.35' stroke-width='.6'><ellipse cx='29.7' cy='92' rx='2.6' ry='3.4'/><ellipse cx='119.6' cy='262' rx='2.2' ry='3'/><ellipse cx='69.6' cy='352' rx='2' ry='2.7'/></g><g fill='white' fill-opacity='.14'><circle cx='150' cy='60' r='1.6'/><circle cx='12' cy='210' r='1.2'/><circle cx='96' cy='120' r='1'/><circle cx='160' cy='330' r='1.4'/></g></svg>") 0 0/180px 400px}
${X}[data-tema=noir] .faixa{isolation:isolate}
${X}[data-tema=noir] .faixa::after{content:"";position:absolute;right:16px;top:0;bottom:0;width:70px;z-index:-1;pointer-events:none;will-change:transform,opacity;animation:thFumacaH 7s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 70 140' preserveAspectRatio='xMidYMax meet'><filter id='b'><feGaussianBlur stdDeviation='2'/></filter><g fill='none' stroke='white' stroke-linecap='round' filter='url(%23b)'><path d='M40 140 C30 120 52 104 38 84 C26 66 48 50 36 28 C30 16 40 8 34 0' stroke-opacity='.22' stroke-width='5'/><path d='M42 130 C54 112 32 96 46 74' stroke-opacity='.12' stroke-width='9'/></g></svg>") center bottom/contain no-repeat}
${X}[data-tema=noir] :is(.grupo,.an-grupo,.av-proposta){outline:1px solid rgba(255,255,255,.12);outline-offset:3px}
${X}[data-tema=noir] h1{text-shadow:0 6px 18px rgba(0,0,0,.9)}

/* ---------- Abissal: bioluminescência (plâncton brilhando, isca de peixe-lanterna, águas-vivas com brilho) ---------- */
${X}[data-tema=abissal] body>.ceu .k2{filter:drop-shadow(0 0 10px rgba(63,242,224,.55))}
${X}[data-tema=abissal] body>.ceu .k3{filter:hue-rotate(60deg) drop-shadow(0 0 10px rgba(63,242,224,.5))}
${X}[data-tema=abissal] body>.ceu .k5{top:0;left:0;right:0;bottom:0;height:auto;will-change:opacity;animation:thPisca2 3.4s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='260'><filter id='b'><feGaussianBlur stdDeviation='1.2'/></filter><g filter='url(%23b)'><circle cx='20' cy='30' r='2' fill='%237ff7ea'/><circle cx='140' cy='60' r='1.6' fill='%23b48cff'/><circle cx='90' cy='150' r='2.2' fill='%236fd3ff'/><circle cx='190' cy='200' r='1.6' fill='%237ff7ea'/><circle cx='40' cy='220' r='1.4' fill='%23ff94d0'/><circle cx='170' cy='130' r='1.2' fill='%237ff7ea'/></g></svg>") 0 0/220px 260px,radial-gradient(ellipse 80% 30% at 50% 100%,rgba(63,242,224,.12),transparent 70%)}
${X}[data-tema=abissal] body>.ceu b{left:0;right:0;top:0;bottom:auto;height:calc(100% + 260px);-webkit-mask-image:none;mask-image:none;will-change:transform;animation:thSobe260 46s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='260'><filter id='b'><feGaussianBlur stdDeviation='1'/></filter><g filter='url(%23b)' fill-opacity='.8'><circle cx='60' cy='40' r='1.4' fill='%237ff7ea'/><circle cx='150' cy='120' r='1.2' fill='%239cc8ff'/><circle cx='30' cy='180' r='1.6' fill='%237ff7ea'/><circle cx='110' cy='230' r='1' fill='%23b48cff'/></g></svg>") 0 0/180px 260px}
${X}[data-tema=abissal] body>.ceu i{left:10%;right:auto;top:auto;bottom:22%;width:110px;height:110px;aspect-ratio:auto;transform:none;will-change:transform,opacity;animation:thIsca 6s ease-in-out infinite;
  background:radial-gradient(circle,rgba(225,255,252,.98) 0 3px,rgba(120,250,235,.6) 6px,rgba(63,242,224,.14) 24px,transparent 52px)}
${X}[data-tema=abissal] .faixa{isolation:isolate}
${X}[data-tema=abissal] .faixa::after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;z-index:-1;pointer-events:none;will-change:opacity;animation:thPisca2 2.8s ease-in-out infinite alternate;
  background:radial-gradient(2px 2px at 18% 70%,#bffff8,transparent),radial-gradient(1.6px 1.6px at 42% 84%,#9cc8ff,transparent),radial-gradient(2px 2px at 66% 76%,#bffff8,transparent),radial-gradient(1.4px 1.4px at 84% 88%,#d8b8ff,transparent),radial-gradient(1.8px 1.8px at 30% 92%,#bffff8,transparent)}
${X}[data-tema=abissal] :is(.grupo,.an-grupo,.av-proposta){box-shadow:0 0 0 1px rgba(120,240,255,.12),0 0 24px rgba(63,242,224,.08),var(--sombra)}
${X}[data-tema=abissal] .thumb{box-shadow:0 0 10px rgba(63,242,224,.35)}

/* ---------- Obsidiana: cristais de vidro vulcânico no fundo, reflexo passando e losango nos títulos ---------- */
${X}[data-tema=obsidiana] body>.ceu .k3{left:-24px;bottom:-14px;width:210px;height:230px;opacity:.95;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 210 230'><g stroke='%23b48cff' stroke-opacity='.35' stroke-width='1' stroke-linejoin='round'><path d='M40 230 L58 70 L92 40 L104 230Z' fill='%23120a1c'/><path d='M58 70 L92 40 L78 230 Z' fill='%231d1230'/><path d='M96 230 L120 110 L150 92 L168 230Z' fill='%230f0918'/><path d='M120 110 L150 92 L140 230Z' fill='%23261840'/><path d='M0 230 L14 150 L36 136 L48 230Z' fill='%23160d22'/><path d='M150 230 L176 160 L196 170 L206 230Z' fill='%23140b20'/></g><g stroke='%23ffffff' stroke-opacity='.3' stroke-width='1'><path d='M58 70 L92 40'/><path d='M120 110 L150 92'/><path d='M76 120 L84 210' stroke-opacity='.12'/></g></svg>") center bottom/contain no-repeat}
${X}[data-tema=obsidiana] body>.ceu .k4{top:-20%;bottom:-20%;left:0;width:36%;will-change:transform;animation:thReflexoO 13s ease-in-out infinite;
  background:linear-gradient(105deg,transparent,rgba(210,180,255,.06) 42%,rgba(255,255,255,.1) 50%,rgba(210,180,255,.06) 58%,transparent)}
${X}[data-tema=obsidiana] .secao>h2::before{content:"◆";font-size:.6em;color:#b48cff;text-shadow:0 0 8px rgba(160,100,255,.8)}
${X}[data-tema=obsidiana] h1{background:linear-gradient(180deg,#ffffff 0%,#d9c4ff 45%,#8a5cd6 55%,#efe6ff 80%);-webkit-background-clip:text;background-clip:text;color:transparent}

/* ---------- Acid: mandala girando no fundo, chips que mudam de forma e onda de arco-íris nos títulos ---------- */
${X}[data-tema=acid] body>.ceu i{left:50%;right:auto;top:42%;width:640px;height:640px;margin:-320px 0 0 -320px;aspect-ratio:auto;border-radius:50%;will-change:transform;animation:pGira 70s linear infinite;
  background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(255,95,210,.11) 0 9deg,transparent 9deg 18deg,rgba(43,217,255,.11) 18deg 27deg,transparent 27deg 36deg,rgba(125,255,90,.10) 36deg 45deg,transparent 45deg 54deg);
  -webkit-mask-image:radial-gradient(circle,#000 25%,transparent 70%);mask-image:radial-gradient(circle,#000 25%,transparent 70%)}
${X}[data-tema=acid] .chip:not(.on){animation:thMorfa 8s ease-in-out infinite}
${X}[data-tema=acid] .secao>h2{flex-wrap:wrap}
${X}[data-tema=acid] .secao>h2::after{content:"";flex:1;min-width:60px;height:10px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='10'><defs><linearGradient id='g' x1='0' x2='1'><stop offset='0' stop-color='%23ff2bd6'/><stop offset='.5' stop-color='%232bd9ff'/><stop offset='1' stop-color='%237dff5a'/></linearGradient></defs><path d='M0 5 Q10 0 20 5 T40 5' fill='none' stroke='url(%23g)' stroke-width='2.5'/></svg>") 0 50%/40px 10px repeat-x}
${X}[data-tema=acid] .thumb{animation:thMorfa 9s ease-in-out infinite}

@keyframes thNebula1{from{transform:translate(0,0) rotate(0deg)}to{transform:translate(30px,-20px) rotate(6deg) scale(1.06)}}
@keyframes thNebula2{from{transform:translate(0,0) rotate(0deg)}to{transform:translate(-30px,25px) rotate(-5deg) scale(1.05)}}
@keyframes thCometa{0%{transform:translate(0,0) rotate(22deg);opacity:0}2%{opacity:1}11%{transform:translate(140vw,56vw) rotate(22deg);opacity:0}100%{transform:translate(140vw,56vw) rotate(22deg);opacity:0}}
@keyframes thOrbitaV{from{transform:rotate(-8deg) scaleY(.34) rotate(0deg)}to{transform:rotate(-8deg) scaleY(.34) rotate(360deg)}}
@keyframes thFumacaN{0%{opacity:0;transform:translateY(40px)}30%{opacity:.9}100%{opacity:0;transform:translateY(-170px) scaleX(1.2)}}
@keyframes thFumacaH{from{opacity:.45;transform:translateY(0)}to{opacity:.95;transform:translateY(-8px)}}
@keyframes thPersiana{from{transform:translateX(-12px);opacity:.75}to{transform:translateX(12px);opacity:1}}
@keyframes thSobe260{from{transform:translateY(0)}to{transform:translateY(-260px)}}
@keyframes thIsca{0%,100%{transform:translate(0,0);opacity:.85}50%{transform:translate(10px,-14px);opacity:1}}
@keyframes thReflexoO{0%{transform:translateX(-130%)}65%,100%{transform:translateX(330%)}}

@media (prefers-reduced-motion:reduce){
  :is([data-tema=galaxia],[data-tema=noir],[data-tema=abissal],[data-tema=obsidiana],[data-tema=acid]) :is(.ceu>span,.ceu>i,.ceu>b,.chip,.thumb){animation:none!important}
  :is([data-tema=galaxia],[data-tema=noir],[data-tema=abissal],[data-tema=obsidiana],[data-tema=acid]) :is(.faixa)::before,:is([data-tema=galaxia],[data-tema=noir],[data-tema=abissal],[data-tema=obsidiana],[data-tema=acid]) :is(.faixa)::after{animation:none!important}
}

/* =====================================================================
   TEMAS · LOTE 4: Galáxia (versão 2, pela nebulosa roxa) e melhorias em Frutiger Aero, Dark Aero, Frutiger Metro, Gen X Soft Club e Gatinhos.
   Cada regra começa com ${X} (só reforça a prioridade).
   ===================================================================== */

/* ---------- Galáxia v2: nebulosa roxa realista (camadas de gás, aglomerado de estrelas, poeira escura) ---------- */
${X}[data-tema=galaxia]{
  --ceu:radial-gradient(ellipse 45% 30% at 48% 42%,rgba(150,80,200,.45),transparent 70%),radial-gradient(ellipse 30% 45% at 22% 30%,rgba(120,60,170,.35),transparent 70%),radial-gradient(ellipse 35% 25% at 78% 60%,rgba(170,90,210,.3),transparent 70%),radial-gradient(ellipse 60% 40% at 50% 100%,rgba(60,20,90,.4),transparent 70%),linear-gradient(180deg,#0c0614 0%,#0a0410 50%,#06020a 100%);
  --ceu-giro:none;
  --heroi:radial-gradient(ellipse 55% 80% at 85% 30%,rgba(190,120,255,.42),transparent 70%),radial-gradient(ellipse 40% 60% at 20% 110%,rgba(120,50,190,.45),transparent 70%),linear-gradient(160deg,rgba(40,16,70,.92),rgba(14,6,26,.96))}
${X}[data-tema=galaxia] body>.ceu .k1{animation:thNebula1 80s ease-in-out infinite alternate;
  background:radial-gradient(ellipse 22% 9% at 30% 28%,rgba(210,150,255,.22),transparent 70%),radial-gradient(ellipse 14% 26% at 70% 40%,rgba(190,110,240,.2),transparent 70%),radial-gradient(ellipse 26% 8% at 58% 64%,rgba(220,170,255,.16),transparent 70%),radial-gradient(ellipse 10% 22% at 40% 70%,rgba(160,90,220,.18),transparent 70%)}
${X}[data-tema=galaxia] body>.ceu .k2{animation:thNebula2 100s ease-in-out infinite alternate;
  background:radial-gradient(ellipse 18% 12% at 52% 44%,rgba(255,200,255,.14),transparent 70%),radial-gradient(ellipse 30% 10% at 25% 55%,rgba(140,80,200,.18),transparent 70%),radial-gradient(ellipse 12% 30% at 85% 25%,rgba(150,90,210,.16),transparent 70%)}
/* Poeira escura (as colunas da foto), parada. */
${X}[data-tema=galaxia] body>.ceu .k3{left:0;right:0;top:0;bottom:0;width:auto;height:auto;opacity:1;animation:none;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 800' preserveAspectRatio='xMidYMid slice'><filter id='b'><feGaussianBlur stdDeviation='14'/></filter><g fill='%23040108' filter='url(%23b)'><path d='M230 800 C220 720 250 660 236 600 C226 556 250 520 270 500 C290 480 300 520 292 560 C286 610 320 660 330 800Z' fill-opacity='.9'/><path d='M0 260 C40 300 30 360 70 400 C90 430 60 470 0 480Z' fill-opacity='.8'/><path d='M400 120 C360 150 370 200 330 240 C310 270 350 300 400 300Z' fill-opacity='.75'/><path d='M0 700 C60 660 120 690 160 740 C180 770 160 800 0 800Z' fill-opacity='.85'/></g><g fill='%23b48cff' fill-opacity='.10' filter='url(%23b)'><path d='M262 498 C280 480 300 500 296 540 C290 520 276 506 262 498Z'/></g></svg>") center/cover no-repeat}
/* Estrelas fortes com brilho (algumas com raios finos), piscando devagar. */
${X}[data-tema=galaxia] body>.ceu .k4{top:0;left:0;right:0;bottom:0;will-change:opacity;animation:thPisca2 4.5s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='420'><defs><radialGradient id='s'><stop offset='0' stop-color='%23ffffff'/><stop offset='.25' stop-color='%23f0dcff' stop-opacity='.9'/><stop offset='1' stop-color='%23b48cff' stop-opacity='0'/></radialGradient></defs><circle cx='60' cy='70' r='9' fill='url(%23s)'/><circle cx='230' cy='160' r='7' fill='url(%23s)'/><circle cx='120' cy='300' r='11' fill='url(%23s)'/><circle cx='260' cy='370' r='6' fill='url(%23s)'/><g stroke='%23ffffff' stroke-opacity='.35' stroke-width='.6'><path d='M120 284 V316 M104 300 H136'/><path d='M60 58 V82 M48 70 H72'/></g></svg>") 0 0/300px 420px}
/* Aglomerado de estrelas no meio (como o centro da foto). */
${X}[data-tema=galaxia] body>.ceu i{left:50%;right:auto;top:28%;width:280px;height:240px;margin-left:-150px;aspect-ratio:auto;transform:none;will-change:opacity;animation:thPisca2 6s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 280 240'><defs><radialGradient id='n'><stop offset='0' stop-color='%23e8c8ff' stop-opacity='.5'/><stop offset='1' stop-color='%23b070ff' stop-opacity='0'/></radialGradient></defs><ellipse cx='150' cy='120' rx='120' ry='90' fill='url(%23n)'/><g fill='%23ffffff'><circle cx='150' cy='118' r='1.6'/><circle cx='142' cy='126' r='1.2'/><circle cx='160' cy='110' r='1.4'/><circle cx='132' cy='112' r='1'/><circle cx='168' cy='128' r='1.1'/><circle cx='156' cy='134' r='.9'/><circle cx='124' cy='130' r='1.3'/><circle cx='176' cy='116' r='.8'/><circle cx='146' cy='100' r='1'/><circle cx='138' cy='140' r='.8'/><circle cx='186' cy='136' r='1.2'/><circle cx='110' cy='118' r='.9'/><circle cx='196' cy='104' r='.8'/><circle cx='98' cy='96' r='1.1'/><circle cx='206' cy='150' r='.9'/><circle cx='88' cy='150' r='.8'/><circle cx='220' cy='86' r='1.3'/><circle cx='70' cy='120' r='.9'/></g><g fill='%23e6c8ff'><circle cx='164' cy='120' r='.9'/><circle cx='136' cy='120' r='.7'/><circle cx='152' cy='142' r='.8'/><circle cx='118' cy='104' r='.7'/><circle cx='180' cy='96' r='.7'/></g></svg>") center/contain no-repeat}
${X}[data-tema=galaxia] body>.ceu .k5{left:0;right:0;top:0;bottom:0;width:auto;height:auto;border-radius:0;box-shadow:none;opacity:.08;animation:none;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .85 0 0 0 0 .7 0 0 0 0 1 0 0 0 .8 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>") 0 0/180px 180px}
${X}[data-tema=galaxia] .faixa::before{display:none}
${X}[data-tema=galaxia] .faixa::after{left:0;top:0;width:auto;right:0;bottom:0;aspect-ratio:auto;margin-top:0;animation:thPisca2 3.4s ease-in-out infinite alternate;
  background:radial-gradient(1.4px 1.4px at 12% 24%,#ffffff,transparent),radial-gradient(1px 1px at 30% 70%,#f0dcff,transparent),radial-gradient(1.8px 1.8px at 56% 18%,#ffffff,transparent),radial-gradient(1px 1px at 70% 82%,#e6c8ff,transparent),radial-gradient(1.2px 1.2px at 88% 50%,#ffffff,transparent),radial-gradient(1px 1px at 44% 46%,#ffffff,transparent)}

/* ---------- Frutiger Aero: sol com reflexo de lente, bolhas de luz, faixa de aurora, gotas no vidro e folha brilhante ---------- */
${X}[data-tema=frutiger] body>.ceu .k3{right:-120px;top:-120px;width:360px;height:360px;will-change:opacity;animation:thRaios 6s ease-in-out infinite alternate;
  background:radial-gradient(circle,rgba(255,255,255,.95) 0 8%,rgba(255,255,255,.4) 16%,transparent 45%),radial-gradient(circle at 20% 80%,rgba(160,230,255,.35) 0 4%,transparent 7%),radial-gradient(circle at 5% 98%,rgba(190,255,200,.3) 0 3%,transparent 5%)}
${X}[data-tema=frutiger] body>.ceu .k4{left:0;right:0;top:0;height:calc(100% + 260px);will-change:transform;animation:thSobe260 30s linear infinite;
  background:radial-gradient(circle 14px at 40px 60px,rgba(255,255,255,.55),rgba(190,240,255,.2) 60%,transparent 100%),radial-gradient(circle 22px at 170px 150px,rgba(210,255,220,.45),rgba(160,230,190,.15) 60%,transparent 100%),radial-gradient(circle 9px at 100px 220px,rgba(255,255,255,.6),transparent 100%);background-size:220px 260px}
${X}[data-tema=frutiger] body>.ceu .k5{left:0;top:30%;width:calc(100% + 600px);height:180px;opacity:.55;will-change:transform;animation:thNuvem600 50s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='180'><defs><linearGradient id='a' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='%23ffffff' stop-opacity='0'/><stop offset='.5' stop-color='%23b8ffe0' stop-opacity='.55'/><stop offset='1' stop-color='%2380d8ff' stop-opacity='0'/></linearGradient></defs><path d='M0 90 Q150 30 300 90 T600 90 V130 Q450 70 300 130 T0 130Z' fill='url(%23a)'/></svg>") 0 0/600px 180px repeat-x}
${X}[data-tema=frutiger] .faixa{position:relative;overflow:hidden;isolation:isolate}
${X}[data-tema=frutiger] .faixa::after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;z-index:-1;pointer-events:none;
  background:radial-gradient(circle 5px at 18% 72%,rgba(255,255,255,.75),rgba(255,255,255,.15) 70%,transparent 100%),radial-gradient(circle 3px at 32% 84%,rgba(255,255,255,.7),transparent 100%),radial-gradient(circle 4px at 60% 78%,rgba(255,255,255,.7),rgba(255,255,255,.12) 70%,transparent 100%),radial-gradient(circle 2.5px at 74% 88%,rgba(255,255,255,.7),transparent 100%)}
${X}[data-tema=frutiger] .faixa::before{content:"";position:absolute;right:-10px;top:-12px;width:90px;height:70px;z-index:-1;pointer-events:none;opacity:.6;transform:rotate(-20deg);
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 90 60'><defs><linearGradient id='f' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='%23d4ff9a'/><stop offset='.5' stop-color='%2368c83a'/><stop offset='1' stop-color='%232f8a1a'/></linearGradient></defs><path d='M4 32 Q40 -6 86 26 Q46 64 4 32Z' fill='url(%23f)'/><path d='M8 32 Q46 28 84 27' fill='none' stroke='%23ffffff' stroke-opacity='.6' stroke-width='1.2'/><path d='M20 22 Q40 10 64 16' fill='none' stroke='%23ffffff' stroke-opacity='.7' stroke-width='2' stroke-linecap='round'/></svg>") center/contain no-repeat}
${X}[data-tema=frutiger] :is(.grupo,.an-grupo,.av-proposta){background:linear-gradient(180deg,rgba(255,255,255,.75),rgba(255,255,255,0) 26%),var(--card)}

/* ---------- Dark Aero: aurora verde, partículas de luz subindo e vidro preto brilhante ---------- */
${X}[data-tema=darkaero] body>.ceu .k1{left:0;top:18%;width:calc(100% + 600px);height:220px;opacity:.5;will-change:transform;animation:thNuvem600 60s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='220'><defs><linearGradient id='a' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='%2346ff1e' stop-opacity='0'/><stop offset='.55' stop-color='%2346ff1e' stop-opacity='.35'/><stop offset='1' stop-color='%2318c8a0' stop-opacity='0'/></linearGradient></defs><path d='M0 110 Q150 40 300 110 T600 110 V160 Q450 90 300 160 T0 160Z' fill='url(%23a)'/></svg>") 0 0/600px 220px repeat-x}
${X}[data-tema=darkaero] body>.ceu .k2{left:0;right:0;top:0;height:calc(100% + 260px);will-change:transform;animation:thSobe260 24s linear infinite;
  background:radial-gradient(circle at 30px 50px,rgba(140,255,100,.55) 0 1.4px,transparent 3px),radial-gradient(circle at 160px 140px,rgba(140,255,100,.4) 0 1px,transparent 2.4px),radial-gradient(circle at 90px 230px,rgba(200,255,180,.5) 0 1.2px,transparent 2.6px);background-size:200px 260px}
${X}[data-tema=darkaero] .faixa{position:relative;overflow:hidden;isolation:isolate}
${X}[data-tema=darkaero] .faixa::before{content:"";position:absolute;top:-40%;left:-10%;width:60%;height:180%;z-index:-1;pointer-events:none;transform:rotate(18deg);background:linear-gradient(90deg,transparent,rgba(255,255,255,.07) 40%,rgba(255,255,255,.12) 50%,transparent)}
${X}[data-tema=darkaero] :is(.grupo,.an-grupo,.av-proposta){background:linear-gradient(180deg,rgba(255,255,255,.07),transparent 30%),var(--card);border-top-color:rgba(160,255,120,.35)}

/* ---------- Frutiger Metro: retícula de pontos, quadradinhos deslizando e selo estourado no value ---------- */
${X}[data-tema=metro] body>.ceu .k4{top:0;left:0;right:0;bottom:0;
  background:radial-gradient(circle,rgba(17,17,17,.55) 0 2.2px,transparent 2.6px) 0 0/12px 12px;
  -webkit-mask-image:linear-gradient(160deg,transparent 45%,#000 100%);mask-image:linear-gradient(160deg,transparent 45%,#000 100%)}
${X}[data-tema=metro] body>.ceu .k5{left:0;right:0;top:-240px;height:calc(100% + 240px);will-change:transform;animation:thQuadros 26s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><g fill='none' stroke-width='3'><rect x='30' y='30' width='26' height='26' stroke='%23111'/><rect x='150' y='90' width='18' height='18' stroke='white'/><rect x='80' y='170' width='34' height='34' stroke='%23111'/></g><rect x='196' y='196' width='14' height='14' fill='%237a2ad6'/><rect x='118' y='20' width='10' height='10' fill='white'/></svg>") 0 0/240px 240px}
${X}[data-tema=metro] .faixa{position:relative;isolation:isolate}
${X}[data-tema=metro] .faixa::after{content:"";position:absolute;right:-12px;top:-14px;width:54px;height:54px;pointer-events:none;will-change:transform;animation:pGira 24s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><path d='M30 2 L35 14 L48 8 L45 21 L58 24 L48 33 L56 44 L42 44 L40 58 L30 49 L20 58 L18 44 L4 44 L12 33 L2 24 L15 21 L12 8 L25 14Z' fill='white' stroke='%23111' stroke-width='3' stroke-linejoin='round'/><circle cx='30' cy='30' r='8' fill='%23ff5fa8' stroke='%23111' stroke-width='2.5'/></svg>") center/contain no-repeat}

/* ---------- Gen X Soft Club: gotas de cromo líquido flutuando e um CD furta-cor no value ---------- */
${X}[data-tema=softclub] body>.ceu :is(.k2,.k3){will-change:transform;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'><defs><linearGradient id='c' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%23ffffff'/><stop offset='.3' stop-color='%23a9e6e2'/><stop offset='.5' stop-color='%23234a4e'/><stop offset='.7' stop-color='%23d6fbf7'/><stop offset='1' stop-color='%235c8f94'/></linearGradient></defs><path d='M60 6 C92 8 114 30 110 62 C106 94 84 116 54 112 C24 108 6 86 10 56 C14 26 32 4 60 6Z' fill='url(%23c)' fill-opacity='.55'/><ellipse cx='42' cy='34' rx='14' ry='8' fill='white' fill-opacity='.6' transform='rotate(-30 42 34)'/></svg>") center/contain no-repeat}
${X}[data-tema=softclub] body>.ceu .k2{left:-30px;top:20%;width:120px;height:120px;opacity:.6;animation:thGotaCromo 14s ease-in-out infinite alternate}
${X}[data-tema=softclub] body>.ceu .k3{right:-20px;top:58%;width:80px;height:80px;opacity:.5;animation:thGotaCromo 11s ease-in-out -4s infinite alternate-reverse}
${X}[data-tema=softclub] .faixa{position:relative;overflow:hidden;isolation:isolate}
${X}[data-tema=softclub] .faixa::after{content:"";position:absolute;right:-40px;top:50%;width:130px;height:130px;margin-top:-65px;z-index:-1;border-radius:50%;pointer-events:none;opacity:.55;will-change:transform;animation:pGira 18s linear infinite;
  background:radial-gradient(circle,transparent 0 9px,rgba(255,255,255,.8) 10px 11px,transparent 12px 20px,rgba(255,255,255,.3) 21px 22px,transparent 23px),conic-gradient(from 0deg,#ffd6f0,#d6f0ff,#d6ffe8,#fff0d6,#e8d6ff,#ffd6f0)}

/* ---------- Gatinhos: novelo rolando no pé da tela e corações subindo ---------- */
${X}[data-tema=gatinhos] body>.ceu .k4{left:0;bottom:10px;width:46px;height:46px;will-change:transform;animation:thNovelo 22s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 46 46'><circle cx='23' cy='23' r='20' fill='%23ff9cc2' stroke='%23c2336a' stroke-width='1.5'/><g fill='none' stroke='%23e0447f' stroke-width='1.4'><path d='M6 18 Q23 30 40 16'/><path d='M8 30 Q24 20 38 32'/><path d='M18 4 Q28 23 16 42'/><path d='M30 5 Q18 23 32 41'/></g></svg>") center/contain no-repeat}
${X}[data-tema=gatinhos] body>.ceu .k5{left:0;right:0;top:0;height:calc(100% + 260px);opacity:.5;will-change:transform;animation:thSobe260 28s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='260'><g fill='%23ff8ab6'><path d='M40 60 c-3-4-9-1-6 4 l6 6 6-6 c3-5-3-8-6-4z'/><path d='M150 180 c-2-3-6-1-4 3 l4 4 4-4 c2-4-2-6-4-3z'/><path d='M100 240 c-2.5-3.5-7.5-1-5 3.5 l5 5 5-5 c2.5-4.5-2.5-7-5-3.5z' fill-opacity='.7'/></g></svg>") 0 0/200px 260px}
${X}[data-tema=gatinhos] :is(.grupo,.an-grupo,.av-proposta){border-width:2px}

@keyframes thQuadros{from{transform:translateY(0)}to{transform:translateY(240px)}}
@keyframes thGotaCromo{from{transform:translate(0,0) rotate(0deg) scale(1)}to{transform:translate(20px,-30px) rotate(25deg) scale(1.1,.92)}}
@keyframes thNovelo{from{transform:translateX(-60px) rotate(0deg)}to{transform:translateX(calc(100vw + 60px)) rotate(1080deg)}}

@media (prefers-reduced-motion:reduce){
  :is([data-tema=frutiger],[data-tema=darkaero],[data-tema=metro],[data-tema=softclub],[data-tema=gatinhos],[data-tema=galaxia]) :is(.ceu>span,.ceu>i,.ceu>b,.toque){animation:none!important}
  :is([data-tema=frutiger],[data-tema=darkaero],[data-tema=metro],[data-tema=softclub],[data-tema=gatinhos],[data-tema=galaxia]) :is(.faixa,.btn)::before,:is([data-tema=frutiger],[data-tema=darkaero],[data-tema=metro],[data-tema=softclub],[data-tema=gatinhos],[data-tema=galaxia]) :is(.faixa,.btn)::after{animation:none!important}
}

/* ---------- Archangel (NOVO): o Angel Core exato, com as cores invertidas (preto no lugar do branco) ----------
   Mesmas formas, mesmos enfeites e mesmo fundo do Angel Core: pérola negra, prata, asas com auréola no value,
   raios, nuvens escuras, penas pretas caindo e brilhos prateados. */
[data-tema=archangel]{color-scheme:dark;--body-fundo:transparent;
  --topo:#141826;--bg:#07080c;--card:rgba(13,14,19,.95);--card2:#181a22;--borda:#252834;--card-borda:#2c303d;--fg:#e6e8f2;--sub:#8f94ad;
  --acc:#6b7290;--acc-fundo:linear-gradient(165deg,#3e4250 0%,#15161c 30%,#2c2f3a 55%,#08090c 75%,#3d4150 100%);--acc-press:#2c2f3a;--on-acc:#eef0f8;--acc-t:#b4bbe0;--rap:#9db6ff;
  --heroi:radial-gradient(ellipse 70% 60% at 50% -10%,rgba(0,0,0,.95),transparent 70%),linear-gradient(180deg,#1b2032 0%,#10131d 70%,#0a0a10 100%);
  --heroi-borda:#2d3242;--on-heroi:#e6e8f2;--heroi-linha:rgba(230,232,242,.12);--heroi-aviso:#f2a86a;
  --pos:#8fe0b8;--pos-bg:#12261d;--warn:#f2a86a;--warn-bg:#2a1b10;--neg:#ff8aa6;--neg-bg:#2e1220;
  --on-status:#07080c;--dou-bg:#12131b;--rec-bg:#0f1a16;
  --sombra:0 1px 2px rgba(0,0,0,.5),0 8px 24px rgba(0,0,0,.45);--vidro:none;--folha:#0d0e13;
  --btn-sombra:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -3px 7px rgba(0,0,0,.55),0 4px 14px rgba(110,120,170,.22);
  --c2-btn-sombra:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -3px 7px rgba(0,0,0,.55),0 4px 14px rgba(140,110,200,.24);
  --r-btn:999px;--r-chip:999px;--r-card:22px;--r-heroi:26px;--r-thumb:50%;--r-seg:999px;--r-seg-b:999px;--r-campo:999px;
  --f-titulo:"Cormorant Garamond",Georgia,serif;--t-estilo:italic;--t-peso:600;--t-tam:42px;--t-esp:0;--t-cor:#d9ddf0;--t-sombra:0 0 18px rgba(150,160,215,.3);
  --ceu:radial-gradient(ellipse 90% 45% at 50% -8%,#000000,transparent 70%),linear-gradient(180deg,#151a2c 0%,#0d0f19 40%,#07080c 75%);
  --c2:#6a55a8;--c2-fundo:linear-gradient(165deg,#463a66 0%,#16121f 30%,#33294d 55%,#0b0910 75%,#4b3d70 100%);--c2-press:#33294d;--c2-on:#efe8ff;--c2-t:#c9b6f2;--c2-bg:#18131f;
  --c2-heroi:radial-gradient(ellipse 70% 60% at 50% -10%,rgba(0,0,0,.95),transparent 70%),linear-gradient(180deg,#221a36 0%,#141020 70%,#0b0910 100%);--c2-heroi-borda:#382c4f;--c2-on-heroi:#efe8ff}
/* Formas (iguais às do Angel Core). */
[data-tema=archangel] h1{letter-spacing:var(--t-esp);color:var(--t-cor)}
[data-tema=archangel] .btn{position:relative;border-radius:var(--r-btn);box-shadow:var(--btn-sombra)}
[data-tema=archangel] .btn.sec{box-shadow:none}
[data-tema=archangel] .seg.abas button.on{position:relative;box-shadow:var(--btn-sombra)}
[data-tema=archangel] :is(.chip,.chip-conta,.cont,.tag,.faixa-conta){border-radius:var(--r-chip)}
[data-tema=archangel] :is(.grupo,.vazio,.an-grupo,.av-proposta,.veredito,.av-resumo,.dia-card,.dia-lucro,.ti-graf,.ct-c,.ti-bloco){border-radius:var(--r-card)}
[data-tema=archangel] .faixa{position:relative;overflow:hidden;isolation:isolate;border-radius:var(--r-heroi)}
[data-tema=archangel] .folha{border-radius:var(--r-card)}
[data-tema=archangel] :is(input[type=search],.seg,.seg button,.ti-voltar,.ti-acao){border-radius:999px}
[data-tema=archangel] .thumb{border-radius:50%}
/* Detalhes (os do Angel Core, invertidos). */
[data-tema=archangel] :is(.btn,.seg.abas button.on){overflow:hidden}
[data-tema=archangel] :is(.btn,.seg.abas button.on)::after{content:"";position:absolute;top:0;bottom:0;left:0;width:38%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(210,190,255,.28) 45%,rgba(190,215,255,.26) 55%,transparent);transform:translateX(-160%) skewX(-18deg);animation:thPerola 5.5s ease-in-out infinite}
[data-tema=archangel] .seg.abas button.on::after{animation-delay:-2.6s}
[data-tema=archangel] .btn.sec{background:linear-gradient(180deg,#15161d,#0c0d12);border-color:#2c303d}
[data-tema=archangel] .btn.sec::after{opacity:.5}
[data-tema=archangel] .chip{background:linear-gradient(180deg,#15161d,#0d0e13);border-color:#262a36}
[data-tema=archangel] .chip.on{box-shadow:var(--btn-sombra)}
[data-tema=archangel] .chip.filtro.on{background:var(--neg-bg);box-shadow:none}
[data-tema=archangel] :is(.grupo,.an-grupo,.av-proposta,.veredito){outline:1px solid #22252f;outline-offset:3px}
[data-tema=archangel] .thumb{box-shadow:0 0 0 2px #07080c,0 0 0 3px #3a3e4c}
[data-tema=archangel] .faixa{padding-top:32px}
[data-tema=archangel] .faixa::after{content:"";position:absolute;left:50%;top:6px;width:120px;height:24px;transform:translateX(-50%);pointer-events:none;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 24'><g fill='%230c0d12' stroke='%238a92aa' stroke-width='.8' stroke-linejoin='round'><path d='M50 15 C42 6 26 3 8 6 C16 9 13 11 6 12 C15 14 12 16 8 18 C22 19 38 18 50 15Z'/><path d='M70 15 C78 6 94 3 112 6 C104 9 107 11 114 12 C105 14 108 16 112 18 C98 19 82 18 70 15Z'/></g><ellipse cx='60' cy='9' rx='9' ry='3.2' fill='none' stroke='%23454a5c' stroke-width='1.8'/><ellipse cx='60' cy='9' rx='9' ry='3.2' fill='none' stroke='%23c9cfe4' stroke-width='.7'/><circle cx='60' cy='17' r='1.6' fill='%238a92aa'/></svg>") center/contain no-repeat}
[data-tema=archangel] body>.ceu .k1{top:-10%;left:-30%;right:-30%;height:85%;opacity:.55;will-change:opacity;
  background:repeating-conic-gradient(from 150deg at 50% -12%,rgba(150,160,210,0) 0deg,rgba(150,160,210,.22) 3deg,rgba(150,160,210,0) 7deg,rgba(150,160,210,0) 14deg);
  -webkit-mask-image:linear-gradient(#000,transparent 80%);mask-image:linear-gradient(#000,transparent 80%);animation:thRaios 7s ease-in-out infinite alternate}
[data-tema=archangel] body>.ceu :is(.k2,.k3){left:0;width:calc(100% + 600px);height:180px;will-change:transform;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='180'><g fill='%2320232d' fill-opacity='.95'><ellipse cx='100' cy='120' rx='90' ry='26'/><ellipse cx='140' cy='98' rx='50' ry='34'/><ellipse cx='80' cy='104' rx='36' ry='24'/><ellipse cx='420' cy='70' rx='70' ry='20'/><ellipse cx='450' cy='54' rx='36' ry='24'/><ellipse cx='395' cy='60' rx='24' ry='16'/></g></svg>") 0 0/600px 180px repeat-x}
[data-tema=archangel] body>.ceu .k2{top:34%;opacity:.9;animation:thNuvem600 95s linear infinite}
[data-tema=archangel] body>.ceu .k3{bottom:-30px;opacity:1;animation:thNuvem600 140s linear -40s infinite reverse}
[data-tema=archangel] body>.ceu .k4{left:0;right:0;top:-400px;height:calc(100% + 400px);will-change:transform;animation:thCai 28s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='400'><defs><g id='p'><path d='M8 0 Q16 12 11 30 L8 40 L5 30 Q0 12 8 0Z'/><path d='M8 5 V40' fill='none'/></g></defs><g fill='%230a0b0f' stroke='%235a6078' stroke-width='.9'><use href='%23p' transform='translate(40 40) rotate(25)'/><use href='%23p' transform='translate(170 160) rotate(-35) scale(.8)'/><use href='%23p' transform='translate(90 290) rotate(60) scale(.65)'/></g></svg>") 0 0/240px 400px}
[data-tema=archangel] body>.ceu .k5{top:0;left:0;right:0;bottom:0;animation:thPisca2 3.2s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='220'><g fill='%23aeb6d8'><path d='M30 30 l1.6 5.4 5.4 1.6 -5.4 1.6 -1.6 5.4 -1.6 -5.4 -5.4 -1.6 5.4 -1.6z'/><path d='M140 120 l1.2 4 4 1.2 -4 1.2 -1.2 4 -1.2 -4 -4 -1.2 4 -1.2z'/><circle cx='90' cy='190' r='1.3'/><circle cx='160' cy='40' r='1'/></g></svg>") 0 0/180px 220px}
[data-tema=archangel] .toque{animation:thAureolaN .55s ease-out}
@keyframes thAureolaN{0%{box-shadow:0 0 0 0 rgba(200,210,240,.7),0 0 0 0 rgba(120,130,190,.5);filter:brightness(1.3)}100%{box-shadow:0 0 0 12px rgba(200,210,240,0),0 0 0 22px rgba(120,130,190,0);filter:none}}
@media (prefers-reduced-motion:reduce){
  [data-tema=archangel] :is(.ceu>span,.toque){animation:none!important}
  [data-tema=archangel] :is(.btn,.seg button)::after{animation:none!important}
}

/* =====================================================================
   RODADA DE BOTÕES (todos os 22 temas): material do tema + formato próprio + detalhe dentro.
   O detalhe é uma camada a mais no fundo do botão principal (sem ::before/::after),
   para não brigar com os enfeites que cada tema já usa nos pseudo-elementos.
   Cada regra começa com ${X} (só reforça a prioridade).
   ===================================================================== */
${X} .btn:not(.sec){background-repeat:no-repeat}

/* ---------- Clássicos ---------- */
/* Azul: pílula de vidro com uma ondinha antes do texto. */
${X}[data-tema=azul] .btn:not(.sec){padding-left:38px;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 10'><path d='M1 4 Q4.5 1 7 4 T13 4 M1 8 Q4.5 5 7 8 T13 8' fill='none' stroke='white' stroke-width='1.6' stroke-linecap='round'/></svg>") 16px 50%/14px 10px no-repeat,linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,0) 52%),var(--acc-fundo)}
/* Dark: grafite escovado, canto cortado de ferramenta e um LED aceso. */
${X}[data-tema=dark] .btn:not(.sec){padding-left:30px;clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,0 100%);border-radius:6px;
  background:radial-gradient(circle 3.5px at 15px 50%,#d6f4ff,#8fe0ff 50%,rgba(143,224,255,0) 100%),repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px),linear-gradient(180deg,#2a4f9c,#173b82 60%,#11306b)}
${X}[data-tema=dark] .chip.on{clip-path:polygon(0 0,calc(100% - 7px) 0,100% 7px,100% 100%,0 100%)}
/* OLED: v7.9 (etapa 1.5, auditoria GL-7): botão e chip são pílula em TODOS os
   estados (antes o botão principal era um retângulo com pixels nos cantos e o
   chip aceso perdia o arredondado ao ser tocado). O aceso muda só a borda. */
${X}[data-tema=oled] .btn:not(.sec){border-radius:999px;background:transparent}
${X}[data-tema=oled] .chip.on{border-radius:999px}

/* ---------- Estéticos ---------- */
/* Galáxia: vidro de nebulosa com pontinhos de estrela e uma estrela de quatro pontas. */
${X}[data-tema=galaxia] .btn:not(.sec){padding-left:36px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><path d='M6 0 L7.4 4.6 12 6 7.4 7.4 6 12 4.6 7.4 0 6 4.6 4.6Z' fill='white'/></svg>") 16px 50%/12px 12px no-repeat,radial-gradient(1px 1px at 70% 30%,#ffffff,transparent),radial-gradient(1px 1px at 84% 70%,#ffffff,transparent),radial-gradient(1.2px 1.2px at 56% 76%,#f0dcff,transparent),radial-gradient(ellipse at 70% 20%,rgba(255,255,255,.28),transparent 60%),var(--acc-fundo)}
/* Frutiger Aero: bolha com uma gota d'água antes do texto. */
${X}[data-tema=frutiger] .btn:not(.sec){padding-left:34px;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 13'><path d='M5 0 C2 5 0 7 0 9 C0 11.3 2.2 13 5 13 C7.8 13 10 11.3 10 9 C10 7 8 5 5 0Z' fill='white' fill-opacity='.95'/><ellipse cx='3.4' cy='9' rx='1' ry='1.6' fill='%2322a3e6' fill-opacity='.6'/></svg>") 16px 50%/10px 13px no-repeat,var(--bolha)}
/* Gen X Soft Club: cromo líquido com reflexo forte, cápsula com friso e um equalizador. */
${X}[data-tema=softclub] .btn:not(.sec){padding-left:36px;color:#062022;
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.55),inset 0 0 0 3px rgba(6,32,34,.22),0 0 14px rgba(95,211,204,.3);
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 12'><g fill='%23062022'><rect x='0' y='6' width='2.4' height='6' rx='1'/><rect x='3.8' y='2' width='2.4' height='10' rx='1'/><rect x='7.6' y='4' width='2.4' height='8' rx='1'/><rect x='11.4' y='7' width='2.4' height='5' rx='1'/></g></svg>") 16px 50%/14px 12px no-repeat,linear-gradient(180deg,#ffffff 0%,#d8f6f2 22%,#86d8d1 47%,#2f8f8a 52%,#a8e6e0 78%,#effffd 100%)}
/* Gatinhos: pelúcia (fofa por dentro) com uma patinha antes do texto. As orelhas continuam. */
${X}[data-tema=gatinhos] .btn:not(.sec){padding-left:38px;box-shadow:inset 0 -3px 0 rgba(0,0,0,.08),inset 0 2px 0 rgba(255,255,255,.45),0 4px 10px rgba(224,68,127,.25);
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><g fill='white'><ellipse cx='17' cy='22' rx='8' ry='6.5'/><circle cx='8' cy='12' r='3.4'/><circle cx='14' cy='7.5' r='3.4'/><circle cx='21' cy='7.5' r='3.4'/><circle cx='27' cy='12' r='3.4'/></g></svg>") 16px 50%/15px 15px no-repeat,var(--acc-fundo)}
/* Dark Aero: vidro preto brilhante com um orbe verde aceso. */
${X}[data-tema=darkaero] .btn:not(.sec){padding-left:34px;
  background:radial-gradient(circle 6px at 17px 50%,#ffffff,#c8ffae 35%,rgba(70,255,30,.6) 70%,rgba(70,255,30,0) 100%),var(--acc-fundo)}
/* Frutiger Metro: impresso com retícula de pontos e uma seta no fim. */
${X}[data-tema=metro] .btn:not(.sec){padding-right:38px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 12'><path d='M0 6 H11 M7 1.5 L12 6 L7 10.5' fill='none' stroke='white' stroke-width='2.2' stroke-linecap='square'/></svg>") calc(100% - 14px) 50%/14px 12px no-repeat,radial-gradient(circle,rgba(255,95,168,.35) 0 1.2px,transparent 1.5px) 0 0/6px 6px,#111111}

/* ---------- Temáticos ---------- */
/* Abissal: geleia com duas bolhinhas dentro. */
${X}[data-tema=abissal] .btn:not(.sec){padding-left:36px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'><g fill='none' stroke='%2300161c' stroke-opacity='.65' stroke-width='1.3'><circle cx='5' cy='8.5' r='4'/><circle cx='11' cy='3.5' r='2.2'/></g><circle cx='3.6' cy='7' r='1' fill='%2300161c' fill-opacity='.5'/></svg>") 16px 50%/14px 14px no-repeat,var(--acc-fundo)}
/* Noir: papel fosco com furos de filme em cima e embaixo e um ponto de gravação. */
${X}[data-tema=noir] .btn:not(.sec){padding-left:28px;
  background:radial-gradient(circle 3.5px at 15px 50%,#0a0a0a 0 3px,transparent 3.6px),repeating-linear-gradient(90deg,#0a0a0a 0 4px,transparent 4px 10px) 0 3px/100% 3px no-repeat,repeating-linear-gradient(90deg,#0a0a0a 0 4px,transparent 4px 10px) 0 calc(100% - 3px)/100% 3px no-repeat,#f2f2f2}
/* Obsidiana: cristal com uma faceta de luz e um losango antes do texto (fica no miolo da moldura). */
${X}[data-tema=obsidiana] .btn:not(.sec){padding-left:38px;
  --miolo:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><path d='M6 0 L12 6 L6 12 L0 6Z' fill='white' fill-opacity='.9'/><path d='M6 0 L6 12 M0 6 H12' stroke='%235a22c8' stroke-width='.8'/></svg>") 18px 50%/12px 12px no-repeat,linear-gradient(115deg,transparent 40%,rgba(255,255,255,.28) 46%,transparent 52%),var(--acc-fundo)}
/* Acid: holográfico que corre, com uma espiral antes do texto. */
${X}[data-tema=acid] .btn:not(.sec){padding-left:36px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'><path d='M7 7 a1 1 0 0 1 2 0 a2 2 0 0 1 -4 0 a3 3 0 0 1 6 0 a4 4 0 0 1 -8 0 a5 5 0 0 1 10 0' fill='none' stroke='%231a0b2e' stroke-width='1.4' stroke-linecap='round'/></svg>") 15px 50%/14px 14px no-repeat,var(--acc-fundo) 0 50%/300% 100%;
  animation:thFluiA 6s linear infinite,thMorfa 7s ease-in-out infinite}

/* ---------- Novos ---------- */
/* Angel Core: pérola com uma auréola antes do texto. */
${X}[data-tema=angel] .btn:not(.sec){padding-left:40px;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 8'><ellipse cx='8' cy='4' rx='7' ry='2.6' fill='none' stroke='%235560a3' stroke-width='1.6'/></svg>") 16px 50%/16px 8px no-repeat,var(--acc-fundo)}
/* Archangel: pérola negra com a auréola de prata. */
${X}[data-tema=archangel] .btn:not(.sec){padding-left:40px;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 8'><ellipse cx='8' cy='4' rx='7' ry='2.6' fill='none' stroke='%23d9ddf0' stroke-width='1.6'/></svg>") 16px 50%/16px 8px no-repeat,var(--acc-fundo)}
/* Romantic Gothic: veludo carmim com brilho em cima e uma rosa antes do texto (no miolo da moldura). */
${X}[data-tema=gotico] .btn:not(.sec){padding-left:36px;
  --miolo:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><circle cx='6' cy='6' r='5.4' fill='%23ffd6dc'/><path d='M6 2.5 C8.6 3 8.6 6.4 6 6.6 C4 6.6 4 4.6 6 4.6 C7.2 4.6 7.2 5.8 6 5.8' fill='none' stroke='%23a8142d' stroke-width='.9'/></svg>") 16px 50%/12px 12px no-repeat,radial-gradient(ellipse at 50% 0%,rgba(255,200,210,.28),transparent 60%),var(--acc-fundo)}
/* Moonlight: pedra-da-lua com o reflexo azulado passando e uma lua crescente. */
${X}[data-tema=luar] .btn:not(.sec){padding-left:36px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><path d='M8 1 A5.5 5.5 0 1 0 11 9 A4.4 4.4 0 1 1 8 1Z' fill='%2314113a'/></svg>") 16px 50%/12px 12px no-repeat,linear-gradient(115deg,transparent 35%,rgba(190,220,255,.5) 48%,transparent 60%),var(--acc-fundo)}
/* Barbiecore: bala com brilho e um brilhinho antes do texto. */
${X}[data-tema=barbie] .btn:not(.sec){padding-left:38px;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'><path d='M6 0 L7.4 4.6 12 6 7.4 7.4 6 12 4.6 7.4 0 6 4.6 4.6Z' fill='white'/></svg>") 18px 50%/13px 13px no-repeat,var(--acc-fundo)}
/* Dreamcore: algodão-doce fofo (bolinhas de luz dentro) com uma nuvenzinha antes do texto. */
${X}[data-tema=dreamcore] .btn:not(.sec){padding-left:40px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 10'><path d='M3 9.5 A2.8 2.8 0 0 1 3.2 4 A3.6 3.6 0 0 1 10 3 A3 3 0 0 1 13.4 9.5Z' fill='white' stroke='%23e27aa9' stroke-width='.9'/></svg>") 16px 50%/16px 10px no-repeat,radial-gradient(circle 12px at 30% 30%,rgba(255,255,255,.6),transparent),radial-gradient(circle 10px at 78% 70%,rgba(255,255,255,.45),transparent),var(--acc-fundo)}
/* Elixir: gota (cantos desiguais), líquido verde-esmeralda girando dentro e uma gotinha antes do texto. */
${X}[data-tema=elixir] .btn:not(.sec){padding-left:34px;border-radius:20px 20px 20px 6px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 13'><path d='M5 0 C2 5 0 7 0 9 C0 11.3 2.2 13 5 13 C7.8 13 10 11.3 10 9 C10 7 8 5 5 0Z' fill='%231ee1a0'/><ellipse cx='3.4' cy='9' rx='1' ry='1.6' fill='white' fill-opacity='.8'/></svg>") 15px 50%/10px 13px no-repeat,radial-gradient(ellipse 40% 90% at 85% 75%,rgba(30,225,160,.6),transparent 70%),var(--acc-fundo)}
${X}[data-tema=elixir] .chip.on{border-radius:16px 16px 16px 5px}
/* Zen: nanquim laqueado com traço de pincel, cantos de pincelada e um ensō antes do texto. */
${X}[data-tema=zen] .btn:not(.sec){padding-left:36px;border-radius:2px 10px 3px 12px / 12px 3px 10px 2px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 14'><path d='M10.5 2.5 A5.5 5.5 0 1 0 12.4 8' fill='none' stroke='%23f5f5f5' stroke-width='2' stroke-linecap='round'/></svg>") 15px 50%/14px 14px no-repeat,repeating-linear-gradient(100deg,rgba(255,255,255,.035) 0 2px,transparent 2px 6px),var(--acc-fundo)}
${X}[data-tema=zen] .chip.on{border-radius:2px 8px 3px 9px / 9px 3px 8px 2px}

/* Conserto: nestes temas o fundo de todos os chips passava por cima do chip ligado
   (Barbiecore e Zen ficavam com letra clara em fundo claro). O chip ligado volta a usar a cor de destaque. */
:is([data-tema=barbie],[data-tema=zen],[data-tema=angel],[data-tema=archangel],[data-tema=dreamcore],[data-tema=elixir]) .chip.on:not(.filtro){background:var(--acc-fundo);color:var(--on-acc)}

@keyframes thFluiA{from{background-position:15px 50%,0% 50%}to{background-position:15px 50%,300% 50%}}

`;

module.exports = { CSS_NOVOS_B };
