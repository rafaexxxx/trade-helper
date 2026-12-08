// Temas: Tematicos (Abissal, Noir, Obsidiana, Acid; v6.4). Parte de temas.js (v8.3.3).

// ---------- Temáticos (v6.4, protótipo N6) ----------
// Só valem dentro de [data-tema=<um destes>], então os temas acima não mudam.
const T = ':is([data-tema=abissal],[data-tema=noir],[data-tema=obsidiana],[data-tema=acid])';
// Temas com moldura recortada: o elemento pinta a moldura (--mold-borda) e o
// ::before pinta o miolo (--miolo) com o mesmo recorte (--clip).
// (O Romantic Gothic, de v6.19, tem a moldura dele em CSS_NOVOS.)
const R = ':is([data-tema=obsidiana])';
const MOLDURA = '.btn,.chip,.chip-conta,.faixa,.grupo,.an-grupo,.av-proposta,.veredito,.dia-card,.dia-lucro,.seg,.seg.abas button.on,.mais,.amostra .a-h,.amostra .a-l.c';
const CARTOES = '.grupo,.vazio,.an-grupo,.av-proposta,.veredito,.av-resumo,.dia-card,.dia-lucro,.aj-ind,.aj-prop,.aj-forma,.aj-regua,.aj-robux,.aj-armas,.aj-glos,.aj-faq,.aj-bx,.aj-tl';
const RUIDO = "url(\"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.95' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .8 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

const CSS_TEMATICOS = `
@property --th-giro{syntax:'<angle>';inherits:false;initial-value:0deg}

[data-tema=abissal]{color-scheme:dark;--body-fundo:transparent;
  --topo:#04223a;--bg:#010812;--card:rgba(5,27,45,.9);--card2:rgba(14,52,78,.88);--borda:rgba(110,230,255,.16);--card-borda:rgba(120,240,255,.26);--fg:#e6fbff;--sub:#8fb8c8;
  --acc:#3ff2e0;--acc-fundo:radial-gradient(120% 150% at 30% 15%,#c9fff8 0%,#5ff5e6 30%,#13b5c4 70%,#086a86 100%);--acc-press:#13b5c4;--on-acc:#00161c;--acc-t:#7ff7ea;--rap:#9cc8ff;
  --heroi:radial-gradient(ellipse 90% 80% at 50% 135%,rgba(63,242,224,.55),transparent 70%),linear-gradient(180deg,rgba(9,58,88,.94),rgba(2,16,30,.97));--heroi-borda:rgba(130,240,255,.38);--on-heroi:#e9fdff;
  --pos:#7ff0c0;--pos-bg:rgba(30,140,100,.25);--warn:#ff9f5a;--warn-bg:#2d2f32;--neg:#ff94b4;--neg-bg:rgba(160,40,90,.28);
  --on-status:#010812;--dou-bg:rgba(63,242,224,.1);--rec-bg:rgba(127,240,192,.08);
  --sombra:0 10px 30px rgba(0,10,25,.5),inset 0 1px 0 rgba(255,255,255,.12);--vidro:none;--folha:rgba(3,22,38,.97);
  --btn-sombra:inset 0 3px 6px rgba(255,255,255,.55),inset 0 -8px 14px rgba(0,50,70,.45),0 0 20px rgba(63,242,224,.38);
  --c2-btn-sombra:inset 0 3px 6px rgba(255,255,255,.55),inset 0 -8px 14px rgba(70,0,30,.45),0 0 20px rgba(255,122,176,.38);
  --r-btn:26px 20px 28px 18px / 20px 28px 18px 26px;--r-chip:999px;--r-card:24px;--r-heroi:30px;--r-thumb:46% 54% 50% 50% / 56% 46% 54% 44%;--r-seg:999px;--r-seg-b:999px;--r-campo:999px;
  --f-titulo:"Comfortaa",var(--f-ui);--t-peso:700;--t-tam:31px;--t-esp:-.01em;--t-cor:#dffffb;--t-sombra:0 0 16px rgba(63,242,224,.5);
  --ceu:radial-gradient(ellipse 120% 50% at 50% -10%,rgba(60,200,255,.22),transparent 60%),linear-gradient(180deg,#04223a 0%,#021326 35%,#010812 75%,#00040a 100%);
  --c2:#ff7ab0;--c2-fundo:radial-gradient(120% 150% at 30% 15%,#ffe0ee 0%,#ff9cc6 30%,#e0508e 70%,#8a1f52 100%);--c2-press:#e0508e;--c2-on:#2a0414;--c2-t:#ffa6cc;--c2-bg:rgba(255,122,176,.13);
  --c2-heroi:radial-gradient(ellipse 90% 80% at 50% 135%,rgba(255,122,176,.5),transparent 70%),linear-gradient(180deg,rgba(70,16,52,.94),rgba(20,4,18,.97));--c2-heroi-borda:rgba(255,170,210,.38)}

[data-tema=noir]{color-scheme:dark;--body-fundo:transparent;
  --topo:#1a1a1a;--bg:#070707;--card:rgba(17,17,17,.97);--card2:#1e1e1e;--borda:rgba(255,255,255,.12);--card-borda:rgba(255,255,255,.22);--fg:#f2f2f2;--sub:#9a9a9a;
  --acc:#f2f2f2;--acc-fundo:#f2f2f2;--acc-press:#bdbdbd;--on-acc:#0a0a0a;--acc-t:#ffffff;--rap:#a9a9a9;
  --heroi:repeating-linear-gradient(-24deg,rgba(255,255,255,.08) 0 12px,transparent 12px 26px),radial-gradient(ellipse 80% 90% at 8% 0%,rgba(255,255,255,.2),transparent 70%),#141414;--heroi-borda:rgba(255,255,255,.6);--on-heroi:#f5f5f5;--heroi-linha:rgba(255,255,255,.2);
  --pos:#cfe8d6;--pos-bg:#1b251e;--warn:#ff9f5a;--warn-bg:#37271c;--neg:#ff4d4d;--neg-bg:#2e1212;
  --on-status:#070707;--dou-bg:rgba(255,255,255,.06);--rec-bg:rgba(207,232,214,.07);
  --sombra:0 14px 34px rgba(0,0,0,.6);--vidro:none;--folha:#101010;
  --r-btn:0;--r-chip:0;--r-card:0;--r-heroi:0;--r-thumb:0;--r-seg:0;--r-seg-b:0;--r-campo:0;--r-mais:0;
  --btn-caixa:none;--btn-esp:.18em;--chip-caixa:uppercase;--chip-esp:.12em;
  --f-titulo:"Bodoni Moda",Didot,Georgia,serif;--t-estilo:italic;--t-peso:700;--t-tam:40px;--t-esp:-.01em;--t-cor:#ffffff;
  --ceu:radial-gradient(ellipse 70% 45% at 18% -5%,rgba(255,255,255,.15),transparent 70%),linear-gradient(180deg,#1a1a1a,#0a0a0a 60%,#050505);
  --c2:#d9b27a;--c2-fundo:#d9b27a;--c2-press:#b08a55;--c2-on:#1a120a;--c2-t:#e6c79a;--c2-bg:rgba(217,178,122,.12);
  --c2-heroi:repeating-linear-gradient(-24deg,rgba(255,225,180,.09) 0 12px,transparent 12px 26px),radial-gradient(ellipse 80% 90% at 8% 0%,rgba(255,220,170,.22),transparent 70%),#22190f;--c2-heroi-borda:rgba(230,199,154,.6)}

[data-tema=obsidiana]{color-scheme:dark;--body-fundo:transparent;
  --topo:#0b0712;--bg:#050307;--card:#0d0912;--card-mold:linear-gradient(160deg,#17101f 0%,#0a070e 55%,#120c1a 100%);--card2:#1d1429;--borda:rgba(190,150,255,.14);--card-borda:rgba(190,150,255,.24);--fg:#f1ecf7;--sub:#a79dba;
  --acc:#8d55ff;--acc-fundo:linear-gradient(160deg,#c9a8ff 0%,#8d55ff 40%,#5a22c8 75%,#3a1288 100%);--acc-press:#5a22c8;--on-acc:#ffffff;--acc-t:#c7a8ff;--rap:#9fc0ff;
  --heroi:linear-gradient(115deg,transparent 36%,rgba(225,205,255,.14) 41%,transparent 47%),radial-gradient(ellipse 75% 70% at 85% 115%,rgba(120,60,230,.38),transparent 70%),linear-gradient(160deg,#1c1129 0%,#07050b 55%,#160d22 100%);--on-heroi:#f5f0ff;--heroi-linha:rgba(200,170,255,.2);
  --pos:#8fe0b8;--pos-bg:#11261d;--warn:#ff9b6a;--warn-bg:#2a120c;--neg:#ff8fa3;--neg-bg:#2e1018;
  --on-status:#050307;--dou-bg:rgba(141,85,255,.12);--rec-bg:rgba(143,224,184,.08);
  --sombra:none;--vidro:none;--folha:#0e0914;
  --mold-borda:linear-gradient(135deg,#d6bcff 0%,#4a2a78 25%,#140b20 50%,#3a1f5c 72%,#b48cff 100%);
  --c2-mold-borda:linear-gradient(135deg,#c8d4ff 0%,#1e2a66 25%,#0a0f26 50%,#1a2350 72%,#8fa4ff 100%);
  --clip-btn:polygon(14px 0,calc(100% - 14px) 0,100% 50%,calc(100% - 14px) 100%,14px 100%,0 50%);
  --clip-chip:polygon(8px 0,calc(100% - 8px) 0,100% 50%,calc(100% - 8px) 100%,8px 100%,0 50%);
  --clip-card:polygon(0 12px,12px 0,calc(62% - 9px) 0,62% 7px,calc(62% + 9px) 0,calc(100% - 20px) 0,100% 20px,100% calc(100% - 9px),calc(100% - 9px) 100%,26px 100%,0 calc(100% - 26px));
  --clip-heroi:polygon(0 24px,12% 24px,16% 6px,20% 24px,44% 24px,50% 0,56% 24px,78% 24px,83% 10px,87% 24px,100% 24px,100% calc(100% - 16px),calc(100% - 16px) 100%,22px 100%,0 calc(100% - 22px));
  --clip-seg:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);
  --clip-thumb:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);
  --clip-mini:polygon(5px 0,calc(100% - 5px) 0,100% 50%,calc(100% - 5px) 100%,5px 100%,0 50%);
  --clip-mini-h:polygon(0 5px,30% 5px,36% 0,42% 5px,100% 5px,100% calc(100% - 4px),calc(100% - 4px) 100%,0 100%);
  --f-titulo:"Cinzel",Georgia,serif;--t-peso:700;--t-tam:31px;--t-esp:.05em;--t-cor:#efe6ff;--t-sombra:0 0 14px rgba(160,100,255,.55);
  --ceu:radial-gradient(ellipse 80% 30% at 50% 108%,rgba(255,80,20,.1),transparent 70%),radial-gradient(ellipse 60% 40% at 80% 20%,rgba(120,60,220,.2),transparent 70%),radial-gradient(ellipse 60% 40% at 10% 70%,rgba(80,30,160,.18),transparent 70%),linear-gradient(180deg,#0b0712,#040306 55%,#060309);
  --c2:#4d6bff;--c2-fundo:linear-gradient(160deg,#c2ceff 0%,#6a84ff 40%,#3047d0 75%,#1a2788 100%);--c2-press:#3047d0;--c2-on:#ffffff;--c2-t:#a8b8ff;--c2-bg:rgba(77,107,255,.13);
  --c2-heroi:linear-gradient(115deg,transparent 36%,rgba(210,220,255,.14) 41%,transparent 47%),radial-gradient(ellipse 75% 70% at 85% 115%,rgba(77,107,255,.42),transparent 70%),linear-gradient(160deg,#10162e 0%,#04060c 55%,#0d1226 100%)}

[data-tema=acid]{color-scheme:light;--body-fundo:transparent;
  --topo:#fff6fd;--bg:#fff6fd;--card:#ffffff;--card2:#f6eaff;--borda:rgba(26,11,46,.14);--card-borda:#1a0b2e;--fg:#1a0b2e;--sub:#5e4b78;
  --acc:#ff2bd6;--acc-fundo:linear-gradient(90deg,#ff8ae8,#ffb36b,#c8ff6b,#7dffcf,#7ad8ff,#c9a0ff,#ff8ae8);--acc-press:#ff2bd6;--on-acc:#1a0b2e;--acc-t:#c4129f;--rap:#6a1bd1;
  --heroi:linear-gradient(90deg,#3a0ca3 0 40%,rgba(58,12,163,0) 80%),repeating-radial-gradient(circle at 94% 50%,#ff5fd2 0 7px,#ff9a3c 7px 12px,#7dff5a 12px 18px,#2bd9ff 18px 24px,#9b4dff 24px 30px),#3a0ca3;
  --heroi-borda:#1a0b2e;--on-heroi:#ffffff;--heroi-linha:rgba(255,255,255,.28);
  --pos:#08814a;--pos-bg:#d6ffe8;--warn:#b04e00;--warn-bg:#ffe9d6;--neg:#c8005f;--neg-bg:#ffe0ef;
  --on-status:#ffffff;--dou-bg:#fdeefc;--rec-bg:#eafff3;
  --sombra:0 8px 22px rgba(155,77,255,.18);--vidro:none;--folha:#ffffff;
  --r-btn:30px 18px 26px 14px / 16px 28px 14px 26px;--r-chip:999px;--r-card:26px;--r-heroi:28px;--r-thumb:40% 60% 55% 45% / 50% 40% 60% 50%;--r-seg:999px;--r-seg-b:999px;--r-campo:999px;
  --f-titulo:"Climate Crisis","Arial Black",var(--f-ui);--t-peso:400;--t-tam:29px;--t-esp:0;--t-cor:#1a0b2e;
  --ceu:linear-gradient(#fff6fd,#fff6fd);
  --c2:#00b8a9;--c2-fundo:linear-gradient(90deg,#7ad8ff,#7dffcf,#c8ff6b,#7dffcf,#a0b8ff,#7ad8ff);--c2-press:#00b8a9;--c2-on:#062a2a;--c2-t:#00806f;--c2-bg:rgba(0,184,169,.14);
  --c2-heroi:linear-gradient(90deg,#064e5a 0 40%,rgba(6,78,90,0) 80%),repeating-radial-gradient(circle at 94% 50%,#7ad8ff 0 7px,#7dffcf 7px 12px,#c8ff6b 12px 18px,#a0b8ff 18px 24px,#ff8ae8 24px 30px),#064e5a;--c2-heroi-borda:#062a2a}

/* Conta 2: os tokens de forma que dependem da cor também trocam. */
body.c2ativa{--btn-sombra:var(--c2-btn-sombra,none);--mold-borda:var(--c2-mold-borda,none)}

/* Formas comuns aos Temáticos (os tokens só existem neles). */
${T} h1{letter-spacing:var(--t-esp,-.02em);text-transform:var(--t-caixa,none);color:var(--t-cor,var(--fg))}
${T} :is(.secao>h2,details.bloco>summary){letter-spacing:var(--t-esp,-.01em)}
${T} .btn{position:relative;border-radius:var(--r-btn,12px);box-shadow:var(--btn-sombra,none);text-transform:var(--btn-caixa,none);letter-spacing:var(--btn-esp,0)}
${T} .btn.sec{box-shadow:none}
${T} :is(.chip,.chip-conta,.cont,.tag,.faixa-conta){border-radius:var(--r-chip,999px)}
${T} .chip{text-transform:var(--chip-caixa,none);letter-spacing:var(--chip-esp,0)}
${T} :is(${CARTOES}){border-radius:var(--r-card,16px)}
${T} .faixa{position:relative;overflow:hidden;border-radius:var(--r-heroi,18px)}
${T} .folha{border-radius:var(--r-card,16px);clip-path:var(--clip-card,none)}
${T} input[type=search]{border-radius:var(--r-campo,12px);clip-path:var(--clip-seg,none)}
${T} .seg{border-radius:var(--r-seg,12px)}
${T} .seg button{border-radius:var(--r-seg-b,9px)}
${T} .thumb{border-radius:var(--r-thumb,12px);clip-path:var(--clip-thumb,none)}
${T} .mais{border-radius:var(--r-mais,50%)}
.ceu>span{position:absolute;display:block;pointer-events:none}

/* Moldura recortada (Obsidiana). */
${R} :is(.btn,.seg.abas button.on){--clip:var(--clip-btn);--miolo:var(--acc-fundo)}
${R} .btn.sec{--miolo:var(--card2)}
${R} :is(.chip,.chip-conta){--clip:var(--clip-chip);--miolo:var(--card)}
${R} .chip.on{--miolo:var(--acc-fundo)}
${R} .chip.filtro.on{--miolo:var(--neg-bg)}
${R} .faixa{--clip:var(--clip-heroi);--miolo:var(--heroi)}
${R} :is(.grupo,.an-grupo,.av-proposta,.veredito,.dia-card,.dia-lucro){--clip:var(--clip-card);--miolo:var(--card-mold,var(--card))}
/* v8.9.0: o chanfro de 26 px embaixo à esquerda do cartão cortava o começo
   das linhas de baixo do cartão do Perfil (3 colunas); elas entram mais. */
${R} .vit-in{padding-bottom:8px}
${R} .vit .vit-in>:is(.vit-ch,.vit-cs,.li-v){padding-left:16px}
${R} .vit-in:not(:has(>.vit-ch:not(:empty),>.vit-cs:not(:empty),>.li-v)) .vit-tb .li-vd{padding-left:12px}
${R} .seg{--clip:var(--clip-seg);--miolo:var(--card2)}
${R} .mais{--clip:var(--clip-thumb);--miolo:var(--card)}
${R} .amostra .a-h{--clip:var(--clip-mini-h);--miolo:var(--heroi)}
${R} .amostra .a-l.c{--clip:var(--clip-mini);--miolo:var(--acc-fundo)}
${R} :is(${MOLDURA}){position:relative;isolation:isolate;clip-path:var(--clip);background:var(--mold-borda)!important;border-color:transparent!important;box-shadow:none!important;border-radius:0!important}
${R} :is(${MOLDURA})::before{content:"";position:absolute;top:1.5px;right:1.5px;bottom:1.5px;left:1.5px;clip-path:var(--clip);background:var(--miolo);z-index:-1}
${R} :is(.amostra .a-h,.amostra .a-l.c)::before{top:1px;right:1px;bottom:1px;left:1px}
${R} :is(.tag,.cont){clip-path:var(--clip-chip);border-radius:0}

/* Abissal: geleia, bolhas e águas-vivas */
[data-tema=abissal] :is(.btn,.seg.abas button.on)::after{content:"";position:absolute;left:12%;top:10%;width:26%;height:32%;border-radius:50%;background:radial-gradient(rgba(255,255,255,.8),transparent 70%);pointer-events:none}
[data-tema=abissal] .seg.abas button.on{position:relative;box-shadow:var(--btn-sombra)}
[data-tema=abissal] .btn.sec::after{opacity:.35}
[data-tema=abissal] .chip{background:radial-gradient(circle at 26% 22%,rgba(255,255,255,.26),transparent 38%),var(--card);border-color:rgba(120,240,255,.3)}
[data-tema=abissal] .chip.on{background:radial-gradient(circle at 26% 22%,rgba(255,255,255,.65),transparent 40%),var(--acc-fundo);box-shadow:var(--btn-sombra);border-color:transparent}
[data-tema=abissal] .chip.filtro.on{background:var(--neg-bg);box-shadow:none;border-color:var(--neg)}
[data-tema=abissal] .ceu .k1{top:0;left:0;right:0;bottom:0;background:linear-gradient(102deg,transparent 18%,rgba(140,240,255,.08) 23%,transparent 29%),linear-gradient(95deg,transparent 46%,rgba(140,240,255,.06) 51%,transparent 57%),linear-gradient(107deg,transparent 65%,rgba(140,240,255,.05) 69%,transparent 74%);
  -webkit-mask-image:linear-gradient(#000,transparent 75%);mask-image:linear-gradient(#000,transparent 75%);animation:thBalanca 9s ease-in-out infinite alternate}
[data-tema=abissal] .ceu :is(.k2,.k3){background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 160'><defs><radialGradient id='g' cx='.5' cy='.35' r='.6'><stop offset='0' stop-color='%23d8fffa' stop-opacity='.9'/><stop offset='.5' stop-color='%233ff2e0' stop-opacity='.45'/><stop offset='1' stop-color='%230a6f8a' stop-opacity='.12'/></radialGradient></defs><path d='M10 50 Q10 8 50 8 Q90 8 90 50 Q80 56 70 50 Q60 57 50 50 Q40 57 30 50 Q20 56 10 50Z' fill='url(%23g)'/><g fill='none' stroke='%233ff2e0' stroke-opacity='.45' stroke-width='2' stroke-linecap='round'><path d='M28 54 Q22 80 30 104 Q38 128 28 150'/><path d='M44 56 Q38 86 46 112 Q52 132 44 156'/><path d='M58 56 Q64 84 56 110 Q50 132 58 154'/><path d='M72 54 Q78 80 70 104 Q64 126 72 146'/></g></svg>") center/contain no-repeat}
[data-tema=abissal] .ceu .k2{right:-14px;top:16%;width:120px;height:192px;opacity:.75;animation:thBoia 9s ease-in-out infinite}
[data-tema=abissal] .ceu .k3{left:-10px;top:60%;width:72px;height:115px;opacity:.5;filter:hue-rotate(60deg);animation:thBoia 7s ease-in-out -3s infinite}
[data-tema=abissal] .ceu .k4{left:0;right:0;top:0;height:calc(100% + 300px);will-change:transform;background-image:radial-gradient(circle at 20px 40px,transparent 0 3px,rgba(180,250,255,.5) 3.5px 4.5px,transparent 5px),radial-gradient(circle at 120px 210px,transparent 0 5px,rgba(180,250,255,.35) 5.5px 6.5px,transparent 7px),radial-gradient(circle at 70px 130px,transparent 0 2px,rgba(180,250,255,.5) 2.5px 3.5px,transparent 4px),radial-gradient(circle at 170px 270px,transparent 0 2px,rgba(180,250,255,.4) 2.5px 3.2px,transparent 3.7px);
  background-size:200px 300px;animation:thSobe 9s linear infinite}
[data-tema=abissal] .ceu .k5{left:0;right:0;bottom:0;height:160px;background:radial-gradient(ellipse 80% 100% at 50% 100%,rgba(63,242,224,.14),transparent 70%)}

/* Noir: reto, abas sublinhadas, moldura dupla, chuva e grão */
[data-tema=noir] .seg.abas{background:none;padding:0;border-bottom:1px solid rgba(255,255,255,.2)}
[data-tema=noir] .seg.abas button{font-size:12px;text-transform:uppercase;letter-spacing:.12em}
[data-tema=noir] .seg.abas button.on{background:none;color:var(--acc-t);box-shadow:inset 0 -2px 0 var(--acc-t)}
[data-tema=noir] .faixa{outline:1px solid var(--heroi-borda);outline-offset:4px;margin:5px}
[data-tema=noir] .btn.sec{background:transparent;border:1px solid var(--acc-t);color:var(--acc-t)}
[data-tema=noir] .chip{font-size:12px}
[data-tema=noir] .secao>h2::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(255,255,255,.5),transparent)}
[data-tema=noir] .ceu .k1{top:-60px;left:-60px;right:-60px;bottom:-60px;opacity:.11;will-change:transform;background:${RUIDO} 0 0/180px 180px;animation:thGrao .9s steps(1) infinite}
[data-tema=noir] .ceu .k2{left:0;right:0;top:-160px;bottom:0;will-change:transform;animation:thChuva .26s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='160'><g stroke='white' stroke-opacity='.16' stroke-width='1' stroke-linecap='round'><path d='M12 8 l-4 18'/><path d='M52 40 l-4 18'/><path d='M96 18 l-4 18'/><path d='M30 88 l-4 18'/><path d='M80 110 l-4 18'/><path d='M110 72 l-4 18'/><path d='M8 136 l-4 18'/><path d='M62 140 l-4 18'/></g></svg>") 0 0/120px 160px}
[data-tema=noir] .ceu .k3{top:0;left:0;right:0;bottom:0;background:radial-gradient(ellipse at 50% 45%,transparent 45%,rgba(0,0,0,.8) 100%)}

/* Obsidiana: cristais no value, cacos e faíscas roxas; lava só em dois detalhes */
[data-tema=obsidiana] .faixa{padding-top:36px}
[data-tema=obsidiana] .faixa::after{content:"";position:absolute;right:10px;bottom:8px;width:70px;height:26px;pointer-events:none;filter:drop-shadow(0 0 3px #ff5a1a);opacity:.85;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 70 26'><path d='M2 22 L14 18 L22 24 L34 14 L44 17 L54 8 L68 4' fill='none' stroke='%23ff6a2a' stroke-width='1.3' stroke-linecap='round' stroke-linejoin='round'/><path d='M34 14 L36 6' fill='none' stroke='%23ff6a2a' stroke-width='1' stroke-linecap='round'/></svg>") center/contain no-repeat}
[data-tema=obsidiana] .ceu .k1{top:0;left:0;right:0;bottom:0;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 800' preserveAspectRatio='xMidYMid slice'><g stroke='%23b48cff' stroke-opacity='.2' stroke-width='1'><path d='M0 120 L140 40 L90 260 Z' fill='%23150d20'/><path d='M400 60 L290 180 L380 330 Z' fill='%23110a19'/><path d='M260 420 L400 360 L400 560 Z' fill='%23130b1c'/><path d='M0 480 L120 400 L60 640 Z' fill='%23100917'/><path d='M180 250 L230 210 L215 300 Z' fill='%230e0815'/></g><g stroke='%23ffffff' stroke-opacity='.12'><path d='M140 40 L90 260'/><path d='M290 180 L380 330'/><path d='M120 400 L60 640'/></g></svg>") center/cover no-repeat}
[data-tema=obsidiana] .ceu .k2{left:0;right:0;top:0;height:calc(100% + 300px);opacity:.6;will-change:transform;animation:thSobe 15s linear infinite;
  background-image:radial-gradient(circle at 30px 80px,#d6bcff 0 1.2px,transparent 2px),radial-gradient(circle at 150px 250px,#ffffff 0 1px,transparent 1.8px),radial-gradient(circle at 90px 170px,#b48cff 0 1.4px,transparent 2.2px),radial-gradient(circle at 180px 20px,#e6dcff 0 .9px,transparent 1.6px);background-size:200px 300px}
[data-tema=obsidiana] .ceu .k5{left:0;right:0;bottom:0;height:150px;opacity:.4;filter:drop-shadow(0 0 4px #ff5a1a);animation:thPulso 4s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 180' preserveAspectRatio='none'><g fill='none' stroke='%23ff7a2a' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M0 140 L60 128 L90 150 L150 118 L190 140 L240 110 L300 136 L340 118 L400 130'/><path d='M150 118 L162 88 L152 64'/><path d='M300 136 L312 162 L302 180'/><path d='M60 128 L52 160'/></g></svg>") center bottom/100% 100% no-repeat}

/* Acid: arco-íris que corre e muda de forma; borda de arco-íris girando; título derretendo */
[data-tema=acid] :is(.btn,.chip.on,.seg.abas button.on){background-size:300% 100%;border:2px solid #1a0b2e;animation:thFlui 6s linear infinite,thMorfa 7s ease-in-out infinite}
[data-tema=acid] .btn.sec{background:#ffffff;color:#1a0b2e;animation:thMorfa 7s ease-in-out -3s infinite}
[data-tema=acid] .chip{border:2px solid #1a0b2e;font-weight:600}
[data-tema=acid] .seg.abas{background:#ffffff;border:2px solid #1a0b2e}
[data-tema=acid] .seg.abas button{color:#5e4b78}
[data-tema=acid] .seg.abas button.on{color:var(--on-acc)}
[data-tema=acid] input[type=search]{border:2px solid #1a0b2e}
[data-tema=acid] .mais{border:2px solid #1a0b2e;background:#ffffff;color:#1a0b2e}
[data-tema=acid] .faixa{border-width:2.5px}
[data-tema=acid] :is(.grupo,.an-grupo,.av-proposta){border:3px solid transparent;background:linear-gradient(var(--card),var(--card)) padding-box,conic-gradient(from var(--th-giro,0deg),#ff2bd6,#ff9a3c,#7dff5a,#2bd9ff,#9b4dff,#ff2bd6) border-box;animation:thGiro 8s steps(90) infinite}
[data-tema=acid] h1{background:linear-gradient(90deg,#ff2bd6,#ff7a1a,#18c45c,#1aa9ff,#8a2bff,#ff2bd6);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-stroke:1.5px #1a0b2e;
  animation:thFlui 6s linear infinite,thDerrete 4.5s ease-in-out infinite alternate}
[data-tema=acid] .thumb{background:linear-gradient(135deg,#ffc6f2,#c8ffe4,#d0eeff);border:2px solid #1a0b2e}
[data-tema=acid] .ceu .k1,[data-tema=acid] .ceu .k5{top:0;left:0;right:0;bottom:0;animation:thRespira 9s ease-in-out infinite alternate;
  background:repeating-radial-gradient(circle at 50% 45%,#ffd2f4 0 18px,#ffffff 18px 30px,#d2ffe9 30px 48px,#ffffff 48px 60px,#d6f1ff 60px 78px,#ffffff 78px 90px,#e8d8ff 90px 108px,#ffffff 108px 120px)}
[data-tema=acid] .ceu .k5{animation:thRespira 9s ease-in-out infinite alternate,thCruza 8s ease-in-out infinite alternate;
  background:repeating-radial-gradient(circle at 50% 45%,#ffe2cc 0 18px,#ffffff 18px 30px,#e9ffcc 30px 48px,#ffffff 48px 60px,#ead6ff 60px 78px,#ffffff 78px 90px,#ffd6ea 90px 108px,#ffffff 108px 120px)}
[data-tema=acid] .ceu .k2{top:-60px;left:-60px;right:-60px;bottom:-60px;will-change:transform;background:repeating-radial-gradient(circle at 42% 47%,transparent 0 9px,rgba(26,11,46,.06) 9px 11px);animation:thDeriva 10s ease-in-out infinite alternate}
[data-tema=acid] .ceu :is(.k3,.k4){background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 124'><path d='M50 6 A44 44 0 0 1 94 50 C94 64 90 72 86 80 C83 86 84 96 79 96 C74 96 75 86 71 86 C67 86 68 108 62 108 C56 108 57 90 52 90 C47 90 48 98 43 98 C38 98 37 84 31 78 C14 70 6 62 6 50 A44 44 0 0 1 50 6Z' fill='%23ff5fd2' stroke='%231a0b2e' stroke-width='3'/><ellipse cx='36' cy='42' rx='5' ry='9' fill='%231a0b2e'/><ellipse cx='64' cy='42' rx='5' ry='9' fill='%231a0b2e'/><path d='M28 60 Q50 82 72 60' fill='none' stroke='%231a0b2e' stroke-width='4' stroke-linecap='round'/></svg>") center/contain no-repeat}
[data-tema=acid] .ceu .k3{right:-18px;top:30%;width:96px;height:119px;opacity:.55;animation:thBamboleia 6s ease-in-out infinite alternate}
[data-tema=acid] .ceu .k4{left:-20px;top:72%;width:74px;height:92px;opacity:.5;filter:hue-rotate(150deg);animation:thBamboleia 7s ease-in-out -2s infinite alternate-reverse}

/* Reação ao toque de cada tema */
[data-tema=abissal] .toque{animation:thGeleia .55s ease-out}
[data-tema=noir] .toque{animation:thInverte .3s steps(2)}
[data-tema=obsidiana] .toque{animation:thRacha .3s ease-out}
[data-tema=acid] .toque{animation:thOnda .6s linear,thFlui 6s linear infinite}

@keyframes thGeleia{0%{transform:scale(1)}30%{transform:scale(1.08,.9)}50%{transform:scale(.94,1.06)}70%{transform:scale(1.03,.97)}100%{transform:scale(1)}}
@keyframes thBrilho{0%{filter:brightness(1.5)}100%{filter:brightness(1)}}
@keyframes thInverte{0%{filter:invert(1)}100%{filter:invert(0)}}
@keyframes thRacha{0%{transform:translateX(0);filter:brightness(1.6)}25%{transform:translateX(-3px)}50%{transform:translateX(3px)}75%{transform:translateX(-1px)}100%{transform:translateX(0);filter:brightness(1)}}
@keyframes thOnda{0%{filter:hue-rotate(0deg) saturate(1.6)}100%{filter:hue-rotate(360deg) saturate(1)}}
@keyframes thSobe{from{transform:translateY(0)}to{transform:translateY(-300px)}}
@keyframes thBoia{0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(-20px) scale(1.04,.95)}}
@keyframes thBalanca{from{transform:translateX(-12px)}to{transform:translateX(12px)}}
@keyframes thGrao{0%{transform:translate(0,0)}33%{transform:translate(-30px,24px)}66%{transform:translate(26px,-30px)}100%{transform:translate(0,0)}}
@keyframes thChuva{from{transform:translateY(0)}to{transform:translateY(160px)}}
@keyframes thPulso{from{opacity:.25}to{opacity:.5}}
@keyframes thFlui{from{background-position:0% 50%}to{background-position:300% 50%}}
@keyframes thMorfa{0%,100%{border-radius:30px 18px 26px 14px / 16px 28px 14px 26px}33%{border-radius:14px 30px 16px 28px / 28px 14px 26px 16px}66%{border-radius:24px 24px 12px 30px / 12px 24px 30px 18px}}
@keyframes thGiro{to{--th-giro:360deg}}
@keyframes thDerrete{from{font-variation-settings:"YEAR" 1979}to{font-variation-settings:"YEAR" 2050}}
@keyframes thRespira{from{transform:scale(1)}to{transform:scale(1.12)}}
@keyframes thCruza{from{opacity:0}to{opacity:1}}
@keyframes thDeriva{from{transform:translate(-36px,26px)}to{transform:translate(36px,-26px)}}
@keyframes thBamboleia{from{transform:rotate(-10deg) translateY(0)}to{transform:rotate(12deg) translateY(-14px)}}

/* "Reduzir movimento" no iPhone: tudo parado. */
@media (prefers-reduced-motion:reduce){
  ${T} :is(.ceu>span,.app,h1,.faixa,.btn,.chip,.seg button,.grupo,.an-grupo,.av-proposta,.toque){animation:none!important}
  ${T} :is(.faixa,h1)::before,${T} :is(.faixa,h1)::after{animation:none!important}
}
`;

module.exports = { CSS_TEMATICOS };
