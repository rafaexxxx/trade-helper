// Temas: Novos (Angel Core, Romantic Gothic, Moonlight, Dreamcore, Elixir, Barbiecore, Zen). Parte de temas.js (v8.3.3).

// ---------- v6.19: temas novos, melhorias e botões novos (protótipos dos lotes 1 a 4 e da rodada de botões) ----------
// CSS igual ao aprovado nos protótipos. X só reforça a prioridade (especificidade) das regras
// que precisam passar por cima das regras antigas do mesmo tema; a classe .th0 nunca é usada.
const CSS_NOVOS_A = `

/* =====================================================================
   TEMAS · LOTE 1 (novos): Angel Core, Romantic Gothic,
   e Moonlight. Mesmo molde dos Temáticos da v6.4:
   tokens de cor + tokens de forma (--r-*, --clip-*) + camadas .ceu k1..k5.
   Animação de tela cheia só com transform/opacity; sem backdrop-filter.
   Laranja = paga (--warn), verde = ganha (--pos), vermelho = desce (--neg).
   ===================================================================== */

/* ---------- Angel Core: celestial, branco, prata e pérola ---------- */
[data-tema=angel]{color-scheme:light;--body-fundo:transparent;
  --topo:#e4ebfb;--bg:#f6f7fc;--card:rgba(255,255,255,.95);--card2:#eef0f8;--borda:#e2e5f1;--card-borda:#d8dcec;--fg:#262b44;--sub:#6b7190;
  --acc:#8e9ac8;--acc-fundo:linear-gradient(165deg,#ffffff 0%,#eef0f8 30%,#d3d8ea 55%,#f7f8fd 75%,#c4cbe2 100%);--acc-press:#c4cbe2;--on-acc:#262b44;--acc-t:#5560a3;--rap:#3f68b3;
  --heroi:radial-gradient(ellipse 70% 60% at 50% -10%,rgba(255,255,255,.95),transparent 70%),linear-gradient(180deg,#d9e2f8 0%,#eef1fb 70%,#f8f6fb 100%);
  --heroi-borda:#d2d8ea;--on-heroi:#262b44;--heroi-linha:rgba(38,43,68,.12);--heroi-aviso:#a8541a;
  --pos:#1d8656;--pos-bg:#e2f3ea;--warn:#b05a16;--warn-bg:#fbeee0;--neg:#c2365a;--neg-bg:#fbe5ec;
  --on-status:#ffffff;--dou-bg:#eef0fa;--rec-bg:#ecf7f1;
  --sombra:0 1px 2px rgba(40,50,90,.05),0 8px 24px rgba(90,100,160,.10);--vidro:none;--folha:#ffffff;
  --btn-sombra:inset 0 1px 0 #ffffff,inset 0 -3px 7px rgba(120,130,180,.28),0 4px 14px rgba(120,135,200,.28);
  --c2-btn-sombra:inset 0 1px 0 #ffffff,inset 0 -3px 7px rgba(150,110,190,.28),0 4px 14px rgba(150,120,210,.28);
  --r-btn:999px;--r-chip:999px;--r-card:22px;--r-heroi:26px;--r-thumb:50%;--r-seg:999px;--r-seg-b:999px;--r-campo:999px;
  --f-titulo:"Cormorant Garamond",Georgia,serif;--t-estilo:italic;--t-peso:600;--t-tam:42px;--t-esp:0;--t-cor:#2f3660;--t-sombra:0 0 18px rgba(255,255,255,.95);
  --ceu:radial-gradient(ellipse 90% 45% at 50% -8%,#ffffff,transparent 70%),linear-gradient(180deg,#dbe4fa 0%,#ecf0fb 40%,#f6f7fc 75%);
  --c2:#9a7fd1;--c2-fundo:linear-gradient(165deg,#ffffff 0%,#f1ebfb 30%,#dccff2 55%,#faf7fd 75%,#cdbbe8 100%);--c2-press:#cdbbe8;--c2-on:#2e2444;--c2-t:#7353b5;--c2-bg:#f2ecfb;
  --c2-heroi:radial-gradient(ellipse 70% 60% at 50% -10%,rgba(255,255,255,.95),transparent 70%),linear-gradient(180deg,#e6dcf8 0%,#f3eefb 70%,#faf7fc 100%);--c2-heroi-borda:#e0d4f0;--c2-on-heroi:#2e2444}

/* ---------- Romantic Gothic: vitoriano, rosas vermelhas, renda, velas e lacre ---------- */
[data-tema=gotico]{color-scheme:dark;--body-fundo:transparent;
  --topo:#24080f;--bg:#0c0507;--card:#170b0f;--card-mold:linear-gradient(170deg,#1f0e14 0%,#120709 60%,#1a0a10 100%);--card2:#241219;--borda:rgba(235,200,205,.12);--card-borda:rgba(220,160,170,.28);--fg:#f6ebe7;--sub:#bda0a2;
  --acc:#a8142d;--acc-fundo:linear-gradient(180deg,#d1384f 0%,#a8142d 45%,#7a0c1f 100%);--acc-press:#7a0c1f;--on-acc:#fff3f0;--acc-t:#ecd2d6;--rap:#c9b6dc;
  --heroi:radial-gradient(ellipse 60% 50% at 50% 0%,rgba(255,150,160,.2),transparent 70%),linear-gradient(170deg,#3a0d18 0%,#1e070d 55%,#120508 100%);
  --heroi-borda:transparent;--on-heroi:#fbefeb;--heroi-linha:rgba(230,200,205,.18);--heroi-aviso:#f3a36e;
  --pos:#93dcb0;--pos-bg:#13261c;--warn:#f3a36e;--warn-bg:#2e1a0f;--neg:#ff5f6d;--neg-bg:#3a0f16;
  --on-status:#0c0507;--dou-bg:rgba(168,20,45,.14);--rec-bg:rgba(147,220,176,.07);
  --sombra:none;--vidro:none;--folha:#170b0f;
  --mold-borda:linear-gradient(135deg,#f2eef0 0%,#7d7378 28%,#d9d2d5 52%,#4f464b 78%,#c9c0c4 100%);
  --c2-mold-borda:linear-gradient(135deg,#f2eef0 0%,#7d7378 28%,#d9d2d5 52%,#4f464b 78%,#c9c0c4 100%);
  --clip-btn:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px);
  --clip-chip:polygon(5px 0,calc(100% - 5px) 0,100% 5px,100% calc(100% - 5px),calc(100% - 5px) 100%,5px 100%,0 calc(100% - 5px),0 5px);
  --clip-card:polygon(10px 0,calc(100% - 10px) 0,100% 10px,100% calc(100% - 10px),calc(100% - 10px) 100%,10px 100%,0 calc(100% - 10px),0 10px);
  --clip-heroi:polygon(0 16px,38% 16px,50% 0,62% 16px,100% 16px,100% calc(100% - 14px),calc(100% - 14px) 100%,14px 100%,0 calc(100% - 14px));
  --clip-seg:polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,0 calc(100% - 8px),0 8px);
  --clip-thumb:polygon(7px 0,calc(100% - 7px) 0,100% 7px,100% calc(100% - 7px),calc(100% - 7px) 100%,7px 100%,0 calc(100% - 7px),0 7px);
  --clip-mini:polygon(4px 0,calc(100% - 4px) 0,100% 4px,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0 calc(100% - 4px),0 4px);
  --clip-mini-h:polygon(0 5px,40% 5px,50% 0,60% 5px,100% 5px,100% calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,0 calc(100% - 4px));
  --f-titulo:"Pinyon Script",Georgia,serif;--t-estilo:normal;--t-peso:400;--t-tam:46px;--t-esp:0;--t-cor:#f7e4e2;--t-sombra:0 2px 12px rgba(200,20,50,.45);
  --ceu:radial-gradient(ellipse 80% 40% at 50% -8%,rgba(200,40,70,.22),transparent 70%),radial-gradient(ellipse 60% 50% at 10% 70%,rgba(120,10,30,.25),transparent 70%),linear-gradient(180deg,#24080f 0%,#12060a 55%,#0a0406 100%);
  --c2:#6a2a7a;--c2-fundo:linear-gradient(180deg,#9a4cab 0%,#6a2a7a 45%,#4a1a56 100%);--c2-press:#4a1a56;--c2-on:#fbf0ff;--c2-t:#e3c6ee;--c2-bg:rgba(106,42,122,.18);
  --c2-heroi:radial-gradient(ellipse 60% 50% at 50% 0%,rgba(220,160,255,.18),transparent 70%),linear-gradient(170deg,#2c0f38 0%,#170820 55%,#0e0514 100%)}

/* ---------- Moonlight: azul noturno, lilás e brilho lunar ---------- */
[data-tema=luar]{color-scheme:dark;--body-fundo:transparent;
  --topo:#151a3e;--bg:#060819;--card:rgba(16,19,48,.93);--card2:rgba(34,38,82,.9);--borda:rgba(190,195,255,.13);--card-borda:rgba(200,190,255,.24);--fg:#eef0ff;--sub:#a2a7cf;
  --acc:#a48bff;--acc-fundo:linear-gradient(165deg,#f1edff 0%,#c9b9ff 40%,#9b82f2 75%,#7d63d9 100%);--acc-press:#7d63d9;--on-acc:#14113a;--acc-t:#cbbdff;--rap:#9ed2ff;
  --heroi:radial-gradient(circle at 89% 30%,#fbfaff 0 14px,rgba(236,230,255,.55) 15px,rgba(200,185,255,.18) 28px,transparent 50px),radial-gradient(ellipse 90% 70% at 50% 120%,rgba(140,110,240,.4),transparent 70%),linear-gradient(170deg,#1f2560 0%,#11143a 60%,#0b0d28 100%);
  --heroi-borda:rgba(205,195,255,.35);--on-heroi:#f2f1ff;--heroi-linha:rgba(210,200,255,.18);
  --pos:#8fe3be;--pos-bg:rgba(30,110,80,.28);--warn:#f5b27a;--warn-bg:rgba(140,80,30,.3);--neg:#ff8fae;--neg-bg:rgba(150,30,70,.3);
  --on-status:#060819;--dou-bg:rgba(164,139,255,.12);--rec-bg:rgba(143,227,190,.08);
  --sombra:0 0 0 1px rgba(190,180,255,.05),0 10px 30px rgba(0,0,20,.5);--vidro:none;--folha:#10133a;
  --btn-sombra:inset 0 1px 0 rgba(255,255,255,.85),0 0 18px rgba(170,150,255,.45);
  --c2-btn-sombra:inset 0 1px 0 rgba(255,255,255,.85),0 0 18px rgba(120,200,255,.45);
  --r-btn:999px;--r-chip:999px;--r-card:20px;--r-heroi:24px;--r-thumb:50%;--r-seg:999px;--r-seg-b:999px;--r-campo:999px;
  --f-titulo:"Italiana",Georgia,serif;--t-peso:400;--t-tam:38px;--t-esp:.04em;--t-cor:#f1eeff;--t-sombra:0 0 18px rgba(200,185,255,.55);
  --ceu:radial-gradient(ellipse 80% 50% at 80% 0%,rgba(150,130,255,.22),transparent 70%),linear-gradient(180deg,#151a3e 0%,#0b0e2a 45%,#060819 80%);
  --c2:#7cc6ec;--c2-fundo:linear-gradient(165deg,#eefaff 0%,#b8e4f8 40%,#6fb7e0 75%,#4a93c2 100%);--c2-press:#4a93c2;--c2-on:#061a28;--c2-t:#a8dcf4;--c2-bg:rgba(124,198,236,.12);
  --c2-heroi:radial-gradient(circle at 89% 30%,#fbfdff 0 14px,rgba(225,245,255,.55) 15px,rgba(170,220,255,.18) 28px,transparent 50px),radial-gradient(ellipse 90% 70% at 50% 120%,rgba(90,170,230,.38),transparent 70%),linear-gradient(170deg,#13294a 0%,#0b1834 60%,#07102a 100%);--c2-heroi-borda:rgba(180,225,255,.35)}

/* ---------- Formas comuns aos 3 (mesmas regras dos Temáticos, com os tokens de cada um) ---------- */
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) h1{letter-spacing:var(--t-esp,-.02em);color:var(--t-cor,var(--fg))}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) :is(.secao>h2,details.bloco>summary){letter-spacing:var(--t-esp,-.01em)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .btn{position:relative;border-radius:var(--r-btn,12px);box-shadow:var(--btn-sombra,none)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .btn.sec{box-shadow:none}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .seg.abas button.on{position:relative;box-shadow:var(--btn-sombra,none)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) :is(.chip,.chip-conta,.cont,.tag,.faixa-conta){border-radius:var(--r-chip,999px)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) :is(.grupo,.vazio,.an-grupo,.av-proposta,.veredito,.av-resumo,.dia-card,.dia-lucro,.ti-graf,.ct-c,.ti-bloco){border-radius:var(--r-card,16px)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .faixa{position:relative;overflow:hidden;isolation:isolate;border-radius:var(--r-heroi,18px)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .folha{border-radius:var(--r-card,16px);clip-path:var(--clip-card,none)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) input[type=search]{border-radius:var(--r-campo,12px);clip-path:var(--clip-seg,none)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .seg{border-radius:var(--r-seg,12px)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .seg button{border-radius:var(--r-seg-b,9px)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .thumb{border-radius:var(--r-thumb,12px);clip-path:var(--clip-thumb,none)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) .mais{border-radius:var(--r-mais,50%)}
:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) :is(.ti-voltar,.ti-acao){border-radius:var(--r-btn,14px)}

/* ---------- Angel Core: detalhes ---------- */
/* Botões de pérola com um brilho que passa; asas e auréola no value; penas caindo. */
[data-tema=angel] :is(.btn,.seg.abas button.on){overflow:hidden}
[data-tema=angel] :is(.btn,.seg.abas button.on)::after{content:"";position:absolute;top:0;bottom:0;left:0;width:38%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,236,250,.85) 45%,rgba(220,238,255,.8) 55%,transparent);transform:translateX(-160%) skewX(-18deg);animation:thPerola 5.5s ease-in-out infinite}
[data-tema=angel] .seg.abas button.on::after{animation-delay:-2.6s}
[data-tema=angel] .btn.sec{background:linear-gradient(180deg,#ffffff,#f3f4fa);border-color:#d8dcec}
[data-tema=angel] .btn.sec::after{opacity:.5}
[data-tema=angel] .chip{background:linear-gradient(180deg,#ffffff,#f2f3fa);border-color:#dde1ef}
[data-tema=angel] .chip.on{box-shadow:var(--btn-sombra)}
[data-tema=angel] .chip.filtro.on{background:var(--neg-bg);box-shadow:none}
[data-tema=angel] :is(.grupo,.an-grupo,.av-proposta,.veredito){outline:1px solid #e3e6f2;outline-offset:3px}
[data-tema=angel] .thumb{box-shadow:0 0 0 2px #ffffff,0 0 0 3px #d6dbec}
[data-tema=angel] .faixa{padding-top:32px}
[data-tema=angel] .faixa::after{content:"";position:absolute;left:50%;top:6px;width:120px;height:24px;transform:translateX(-50%);pointer-events:none;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 24'><g fill='%23ffffff' stroke='%23aeb6d4' stroke-width='.8' stroke-linejoin='round'><path d='M50 15 C42 6 26 3 8 6 C16 9 13 11 6 12 C15 14 12 16 8 18 C22 19 38 18 50 15Z'/><path d='M70 15 C78 6 94 3 112 6 C104 9 107 11 114 12 C105 14 108 16 112 18 C98 19 82 18 70 15Z'/></g><ellipse cx='60' cy='9' rx='9' ry='3.2' fill='none' stroke='%23c4cbe2' stroke-width='1.8'/><ellipse cx='60' cy='9' rx='9' ry='3.2' fill='none' stroke='%23ffffff' stroke-width='.7'/><circle cx='60' cy='17' r='1.6' fill='%23aeb6d4'/></svg>") center/contain no-repeat}
[data-tema=angel] body>.ceu .k1{top:-10%;left:-30%;right:-30%;height:85%;opacity:.7;will-change:opacity;
  background:repeating-conic-gradient(from 150deg at 50% -12%,rgba(255,255,255,0) 0deg,rgba(255,255,255,.75) 3deg,rgba(255,255,255,0) 7deg,rgba(255,255,255,0) 14deg);
  -webkit-mask-image:linear-gradient(#000,transparent 80%);mask-image:linear-gradient(#000,transparent 80%);animation:thRaios 7s ease-in-out infinite alternate}
[data-tema=angel] body>.ceu :is(.k2,.k3){left:0;width:calc(100% + 600px);height:180px;will-change:transform;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='180'><g fill='white' fill-opacity='.9'><ellipse cx='100' cy='120' rx='90' ry='26'/><ellipse cx='140' cy='98' rx='50' ry='34'/><ellipse cx='80' cy='104' rx='36' ry='24'/><ellipse cx='420' cy='70' rx='70' ry='20'/><ellipse cx='450' cy='54' rx='36' ry='24'/><ellipse cx='395' cy='60' rx='24' ry='16'/></g></svg>") 0 0/600px 180px repeat-x}
[data-tema=angel] body>.ceu .k2{top:34%;opacity:.9;animation:thNuvem600 95s linear infinite}
[data-tema=angel] body>.ceu .k3{bottom:-30px;opacity:1;animation:thNuvem600 140s linear -40s infinite reverse}
[data-tema=angel] body>.ceu .k4{left:0;right:0;top:-400px;height:calc(100% + 400px);will-change:transform;animation:thCai 28s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='400'><defs><g id='p'><path d='M8 0 Q16 12 11 30 L8 40 L5 30 Q0 12 8 0Z'/><path d='M8 5 V40' fill='none'/></g></defs><g fill='white' stroke='%23b9c1de' stroke-width='.9'><use href='%23p' transform='translate(40 40) rotate(25)'/><use href='%23p' transform='translate(170 160) rotate(-35) scale(.8)'/><use href='%23p' transform='translate(90 290) rotate(60) scale(.65)'/></g></svg>") 0 0/240px 400px}
[data-tema=angel] body>.ceu .k5{top:0;left:0;right:0;bottom:0;animation:thPisca2 3.2s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='220'><g fill='%23aab5e0'><path d='M30 30 l1.6 5.4 5.4 1.6 -5.4 1.6 -1.6 5.4 -1.6 -5.4 -5.4 -1.6 5.4 -1.6z'/><path d='M140 120 l1.2 4 4 1.2 -4 1.2 -1.2 4 -1.2 -4 -4 -1.2 4 -1.2z'/><circle cx='90' cy='190' r='1.3'/><circle cx='160' cy='40' r='1'/></g></svg>") 0 0/180px 220px}

/* ---------- Romantic Gothic: moldura de prata antiga (recortada) ---------- */
[data-tema=gotico] :is(.btn,.seg.abas button.on){--clip:var(--clip-btn);--miolo:var(--acc-fundo)}
[data-tema=gotico] .btn.sec{--miolo:var(--card2)}
[data-tema=gotico] :is(.chip,.chip-conta){--clip:var(--clip-chip);--miolo:var(--card)}
[data-tema=gotico] .chip.on{--miolo:var(--acc-fundo)}
[data-tema=gotico] .chip.filtro.on{--miolo:var(--neg-bg)}
[data-tema=gotico] .faixa{--clip:var(--clip-heroi);--miolo:var(--heroi)}
[data-tema=gotico] :is(.grupo,.an-grupo,.av-proposta,.veredito,.dia-card,.dia-lucro){--clip:var(--clip-card);--miolo:var(--card-mold,var(--card))}
[data-tema=gotico] .seg{--clip:var(--clip-seg);--miolo:var(--card2)}
[data-tema=gotico] .amostra .a-h{--clip:var(--clip-mini-h);--miolo:var(--heroi)}
[data-tema=gotico] .amostra .a-l.c{--clip:var(--clip-mini);--miolo:var(--acc-fundo)}
[data-tema=gotico] :is(.btn,.chip,.chip-conta,.faixa,.grupo,.an-grupo,.av-proposta,.veredito,.dia-card,.dia-lucro,.seg,.seg.abas button.on,.amostra .a-h,.amostra .a-l.c){position:relative;isolation:isolate;clip-path:var(--clip);background:var(--mold-borda)!important;border-color:transparent!important;box-shadow:none!important;border-radius:0!important}
[data-tema=gotico] :is(.btn,.chip,.chip-conta,.faixa,.grupo,.an-grupo,.av-proposta,.veredito,.dia-card,.dia-lucro,.seg,.seg.abas button.on,.amostra .a-h,.amostra .a-l.c)::before{content:"";position:absolute;top:1.5px;right:1.5px;bottom:1.5px;left:1.5px;clip-path:var(--clip);background:var(--miolo);z-index:-1}
[data-tema=gotico] :is(.amostra .a-h,.amostra .a-l.c)::before{top:1px;right:1px;bottom:1px;left:1px}
[data-tema=gotico] :is(.tag,.cont){clip-path:var(--clip-chip);border-radius:0}
/* Romantic Gothic: detalhes. Rosa no alto do value, renda nas listas, lacre no ⋯, rosas, velas e pétalas. */
[data-tema=gotico] :is(.secao>h2,details.bloco>summary){font-family:"Cormorant Garamond",Georgia,serif;font-style:normal;font-weight:600;font-size:22px}
[data-tema=gotico] .btn{letter-spacing:.04em}
[data-tema=gotico] .faixa{padding-top:30px}
[data-tema=gotico] .faixa::after{content:"";position:absolute;left:50%;top:3px;width:132px;height:22px;transform:translateX(-50%);pointer-events:none;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 140 22'><g fill='none' stroke='%23d9cfd3' stroke-width='1' stroke-linecap='round'><path d='M4 13 H46 M94 13 H136'/><path d='M46 13 C52 5 58 6 58 11 C58 15 53 15 53 12'/><path d='M94 13 C88 5 82 6 82 11 C82 15 87 15 87 12'/><path d='M46 13 C52 21 60 20 62 16 M94 13 C88 21 80 20 78 16'/></g><g fill='%234d6b52'><path d='M61 16 Q64 21 66 17Z'/><path d='M79 16 Q76 21 74 17Z'/></g><circle cx='70' cy='12' r='7.5' fill='%23b3132e' stroke='%23e8a0aa' stroke-width='.6'/><path d='M70 7 C74.5 8 74.5 13 70 13.4 C66.6 13.4 66.6 10 70 10 C72 10 72 12 70 12' fill='none' stroke='%23ffd6dc' stroke-width='.9'/></svg>") center/contain no-repeat}
[data-tema=gotico] :is(.grupo,.an-grupo)::after{content:"";position:absolute;left:14px;right:14px;bottom:3px;height:6px;pointer-events:none;opacity:.8;
  background:radial-gradient(circle at 6px 0,transparent 0 3.5px,rgba(236,210,214,.3) 4px 5px,transparent 5.5px) 0 0/12px 6px repeat-x}
[data-tema=gotico] .mais{border:0;border-radius:47% 53% 50% 50% / 52% 48% 52% 48%;background:radial-gradient(circle at 38% 32%,#e0485e 0,#a8142d 45%,#6e0a1c 100%);color:#ffe9ec;
  box-shadow:inset 0 -3px 6px rgba(0,0,0,.45),inset 0 2px 3px rgba(255,180,190,.35),0 3px 8px rgba(0,0,0,.5)}
[data-tema=gotico] .thumb{box-shadow:none}
[data-tema=gotico] body>.ceu .k1{top:0;left:0;right:0;bottom:0;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='110' height='140' viewBox='0 0 110 140'><g fill='none' stroke='%23ff9fb0' stroke-opacity='.075' stroke-width='1.1'><path d='M55 10 C80 30 80 55 55 70 C30 55 30 30 55 10Z'/><path d='M55 70 C80 90 80 115 55 130'/><path d='M55 70 C30 90 30 115 55 130'/><circle cx='55' cy='40' r='8'/><circle cx='55' cy='40' r='3.5'/><path d='M0 70 C20 80 20 100 0 110 M110 70 C90 80 90 100 110 110'/></g></svg>") 0 0/110px 140px;
  -webkit-mask-image:linear-gradient(transparent,#000 12%,#000 75%,transparent);mask-image:linear-gradient(transparent,#000 12%,#000 75%,transparent)}
[data-tema=gotico] body>.ceu .k2{top:0;left:0;right:0;bottom:0;opacity:.85;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><g fill='none' stroke='%23401a22' stroke-width='3' stroke-linecap='round'><path d='M0 190 C40 170 60 130 70 90 C76 60 100 40 130 34'/><path d='M40 168 C30 150 20 148 8 150'/><path d='M66 110 C84 110 96 120 100 136'/></g><g fill='%23531420'><path d='M18 152 q-10 -8 -2 -14 q8 4 2 14z'/><path d='M100 136 q10 -6 14 4 q-8 4 -14 -4z'/><path d='M118 38 q2 -12 14 -10 q-2 10 -14 10z'/></g><g transform='translate(70 92)'><circle r='22' fill='%236e0d1e'/><path d='M-14 -4 C-10 -18 10 -18 14 -4 C10 8 -10 8 -14 -4Z' fill='%238f1428'/><path d='M-7 -6 C-4 -13 6 -13 8 -5 C5 1 -4 1 -7 -6Z' fill='%23b01c34'/><path d='M-2 -7 C0 -10 4 -9 3 -6' stroke='%23e06070' fill='none' stroke-width='1.2'/></g><g transform='translate(140 30) scale(.7)'><circle r='22' fill='%236e0d1e'/><path d='M-14 -4 C-10 -18 10 -18 14 -4 C10 8 -10 8 -14 -4Z' fill='%238f1428'/><path d='M-7 -6 C-4 -13 6 -13 8 -5 C5 1 -4 1 -7 -6Z' fill='%23b01c34'/></g></svg>") left -34px bottom -24px/230px 230px no-repeat,
  url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><g transform='rotate(180 100 100)'><g fill='none' stroke='%23401a22' stroke-width='3' stroke-linecap='round'><path d='M0 190 C40 170 60 130 70 90 C76 60 100 40 130 34'/><path d='M66 110 C84 110 96 120 100 136'/></g><g fill='%23531420'><path d='M100 136 q10 -6 14 4 q-8 4 -14 -4z'/></g><g transform='translate(70 92)'><circle r='22' fill='%236e0d1e'/><path d='M-14 -4 C-10 -18 10 -18 14 -4 C10 8 -10 8 -14 -4Z' fill='%238f1428'/><path d='M-7 -6 C-4 -13 6 -13 8 -5 C5 1 -4 1 -7 -6Z' fill='%23b01c34'/></g></g></svg>") right -40px top 70px/180px 180px no-repeat}
[data-tema=gotico] body>.ceu :is(.k3,.k4){top:28%;width:220px;height:380px;border-radius:50%;will-change:opacity;background:radial-gradient(ellipse at 50% 50%,rgba(255,130,110,.16),rgba(255,90,90,.06) 45%,transparent 70%)}
[data-tema=gotico] body>.ceu .k3{left:-120px;animation:thVela 2.6s linear infinite}
[data-tema=gotico] body>.ceu .k4{right:-120px;top:52%;animation:thVela 3.1s linear -1.2s infinite}
[data-tema=gotico] body>.ceu .k5{left:0;right:0;top:-400px;height:calc(100% + 400px);opacity:.75;will-change:transform;animation:thCai 36s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='400'><g fill='%239a1730'><ellipse cx='40' cy='60' rx='7' ry='4' transform='rotate(30 40 60)'/><ellipse cx='170' cy='170' rx='6' ry='3.5' transform='rotate(-40 170 170)'/><ellipse cx='100' cy='300' rx='5' ry='3' transform='rotate(70 100 300)'/></g><g fill='%23c62a44' fill-opacity='.7'><ellipse cx='42' cy='59' rx='3' ry='1.6' transform='rotate(30 42 59)'/><ellipse cx='171' cy='169' rx='2.6' ry='1.4' transform='rotate(-40 171 169)'/></g></svg>") 0 0/220px 400px}

/* ---------- Moonlight: detalhes ---------- */
/* Fases da lua ao lado do título, lua cheia no value, lua grande no céu, nuvens finas e reflexo na água. */
[data-tema=luar] h1::after{content:"";display:inline-block;width:60px;height:12px;margin-left:12px;vertical-align:middle;opacity:.85;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 70 14'><g fill='%23e3dbff'><circle cx='7' cy='7' r='5' fill='none' stroke='%23e3dbff' stroke-opacity='.6' stroke-width='1'/><path d='M21 2 A5 5 0 0 1 21 12 A3 5 0 0 0 21 2Z'/><path d='M35 2 A5 5 0 0 1 35 12Z'/><path d='M49 2 A5 5 0 0 1 49 12 A3 5 0 0 1 49 2Z'/><circle cx='63' cy='7' r='5'/></g></svg>") center/contain no-repeat}
[data-tema=luar] .faixa::after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;z-index:-1;pointer-events:none;animation:thPisca2 3s ease-in-out infinite alternate;
  background:radial-gradient(1px 1px at 14% 22%,#ffffff,transparent),radial-gradient(1.4px 1.4px at 38% 12%,#e3dbff,transparent),radial-gradient(1px 1px at 62% 70%,#ffffff,transparent),radial-gradient(1.2px 1.2px at 76% 14%,#d6ecff,transparent),radial-gradient(1px 1px at 24% 80%,#ffffff,transparent)}
[data-tema=luar] .chip.on{box-shadow:var(--btn-sombra)}
[data-tema=luar] .chip.filtro.on{box-shadow:none}
[data-tema=luar] :is(.grupo,.an-grupo,.av-proposta){box-shadow:inset 1px 1px 0 rgba(225,215,255,.12),var(--sombra)}
[data-tema=luar] .thumb{box-shadow:0 0 0 1.5px rgba(210,200,255,.35),0 0 10px rgba(170,150,255,.25)}
[data-tema=luar] body>.ceu .k1{right:-60px;top:4%;width:230px;height:230px;border-radius:50%;opacity:.92;will-change:opacity;animation:thLuar 7s ease-in-out infinite alternate;
  background:radial-gradient(circle at 34% 60%,rgba(150,135,210,.35) 0 9%,transparent 10%),radial-gradient(circle at 62% 30%,rgba(150,135,210,.28) 0 7%,transparent 8%),radial-gradient(circle at 58% 72%,rgba(150,135,210,.22) 0 5%,transparent 6%),radial-gradient(circle at 42% 40%,#fdfcff 0,#ece6ff 45%,#d2c6f7 70%,#b7a8ea 100%);
  box-shadow:0 0 70px 26px rgba(170,150,255,.28),0 0 160px 60px rgba(120,100,240,.14)}
[data-tema=luar] body>.ceu .k2{left:0;top:10%;width:calc(100% + 500px);height:200px;will-change:transform;animation:thNuvem500 80s linear infinite;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='500' height='200'><g fill='%23c9bff0' fill-opacity='.13'><ellipse cx='120' cy='60' rx='130' ry='9'/><ellipse cx='170' cy='72' rx='90' ry='7'/><ellipse cx='380' cy='140' rx='120' ry='8'/><ellipse cx='330' cy='150' rx='70' ry='6'/></g></svg>") 0 0/500px 200px repeat-x}
[data-tema=luar] body>.ceu :is(.k3,.k4){top:0;left:0;right:0;bottom:0}
[data-tema=luar] body>.ceu .k3{animation:thPisca2 3.6s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='220'><g fill='%23ffffff'><circle cx='20' cy='30' r='1.1'/><circle cx='120' cy='80' r='.9'/><circle cx='170' cy='190' r='1.2'/><circle cx='60' cy='150' r='.8'/></g><path d='M150 24 l1.4 4.6 4.6 1.4 -4.6 1.4 -1.4 4.6 -1.4 -4.6 -4.6 -1.4 4.6 -1.4z' fill='%23e3dbff'/></svg>") 0 0/200px 220px}
[data-tema=luar] body>.ceu .k4{animation:thPisca2 4.4s ease-in-out -2s infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='300'><g fill='%23d6ecff'><circle cx='80' cy='40' r='1'/><circle cx='220' cy='130' r='1.3'/><circle cx='30' cy='240' r='.9'/></g><path d='M190 250 l1.1 3.6 3.6 1.1 -3.6 1.1 -1.1 3.6 -1.1 -3.6 -3.6 -1.1 3.6 -1.1z' fill='%23ffffff'/></svg>") 0 0/260px 300px}
[data-tema=luar] body>.ceu .k5{left:-20px;right:-20px;bottom:0;height:150px;will-change:transform;animation:thAgua 5s ease-in-out infinite alternate;
  background:radial-gradient(ellipse 9% 75% at 84% 0%,rgba(230,220,255,.35),transparent 70%),repeating-linear-gradient(0deg,rgba(200,190,255,.07) 0 1px,transparent 1px 7px),linear-gradient(transparent,rgba(30,30,90,.5));
  -webkit-mask-image:linear-gradient(transparent,#000 40%);mask-image:linear-gradient(transparent,#000 40%)}

/* ---------- Reação ao toque ---------- */
[data-tema=angel] .toque{animation:thAureola .55s ease-out}
[data-tema=gotico] .toque{animation:thLacre .35s ease-out}
[data-tema=luar] .toque{animation:thLua .55s ease-out}

@keyframes thAureola{0%{box-shadow:0 0 0 0 rgba(255,255,255,.95),0 0 0 0 rgba(170,185,235,.6);filter:brightness(1.06)}100%{box-shadow:0 0 0 12px rgba(255,255,255,0),0 0 0 22px rgba(170,185,235,0);filter:none}}
@keyframes thLacre{0%{transform:none}35%{transform:scale(.93);filter:brightness(1.3)}100%{transform:none;filter:none}}
@keyframes thLua{0%{box-shadow:0 0 0 0 rgba(205,190,255,.85);filter:brightness(1.3)}100%{box-shadow:0 0 0 16px rgba(205,190,255,0);filter:none}}
@keyframes thPerola{0%{transform:translateX(-160%) skewX(-18deg)}55%,100%{transform:translateX(360%) skewX(-18deg)}}
@keyframes thRaios{from{opacity:.45}to{opacity:.95}}
@keyframes thNuvem600{from{transform:translateX(0)}to{transform:translateX(-600px)}}
@keyframes thNuvem500{from{transform:translateX(0)}to{transform:translateX(-500px)}}
@keyframes thCai{from{transform:translateY(0)}to{transform:translateY(400px)}}
@keyframes thPisca2{from{opacity:.3}to{opacity:1}}
@keyframes thVela{0%,100%{opacity:.7}18%{opacity:.95}33%{opacity:.6}52%{opacity:1}68%{opacity:.72}84%{opacity:.9}}
@keyframes thLuar{from{opacity:.8}to{opacity:1}}
@keyframes thAgua{from{transform:translateX(-8px)}to{transform:translateX(8px)}}
@keyframes thNevoa1{from{transform:translateX(0)}to{transform:translateX(-900px)}}

/* "Reduzir movimento" no iPhone: tudo parado. */
@media (prefers-reduced-motion:reduce){
  :is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) :is(.ceu>span,h1,.faixa,.btn,.chip,.seg button,.grupo,.toque){animation:none!important}
  :is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) :is(.faixa,h1,.btn,.seg button)::before,:is([data-tema=angel],[data-tema=gotico],[data-tema=luar]) :is(.faixa,h1,.btn,.seg button)::after{animation:none!important}
}


/* =====================================================================
   TEMAS · LOTE 2 (novos): Dreamcore, Elixir, Barbiecore e Zen.
   Mesmo molde do lote 1. Laranja = paga, verde = ganha, vermelho = desce.
   ===================================================================== */

/* ---------- Dreamcore: liminar, calmo e estranho (céu perfeito, piscina vazia, azulejos) ---------- */
[data-tema=dreamcore]{color-scheme:light;--body-fundo:transparent;
  --topo:#4a86da;--bg:#f6eef3;--card:rgba(255,255,255,.9);--card2:#fbeaf2;--borda:#f1d8e5;--card-borda:#efd0e0;--fg:#3a2a35;--sub:#8a6f80;
  --acc:#f08fbb;--acc-fundo:linear-gradient(180deg,#ffe6f1 0%,#f9b8d5 50%,#ee93bc 100%);--acc-press:#e27aa9;--on-acc:#4a1f35;--acc-t:#c04d82;--rap:#2f6fc0;
  --heroi:radial-gradient(circle 46px at 97% 38%,rgba(255,228,240,.97) 0%,rgba(255,206,228,.9) 55%,rgba(255,196,224,0) 100%),radial-gradient(circle 34px at 88% 62%,rgba(255,236,245,.95) 0%,rgba(255,210,230,.85) 55%,rgba(255,200,226,0) 100%),radial-gradient(circle 40px at 100% 80%,rgba(255,220,236,.95) 0%,rgba(255,200,226,.8) 55%,rgba(255,196,224,0) 100%),linear-gradient(180deg,#3f7fd6 0%,#6ea3e8 60%,#a3c8f1 100%);
  --heroi-borda:rgba(255,255,255,.6);--on-heroi:#ffffff;--heroi-linha:rgba(255,255,255,.4);--heroi-aviso:#ffffff;
  --pos:#16845a;--pos-bg:#ddf4ea;--warn:#b35c12;--warn-bg:#fdeedd;--neg:#c93a5b;--neg-bg:#fbe4ea;
  --on-status:#ffffff;--dou-bg:#fdf0f6;--rec-bg:#e8f7ef;
  --sombra:0 2px 0 #f1d8e5,0 12px 26px rgba(120,80,140,.12);--vidro:none;--folha:#ffffff;
  --btn-sombra:inset 0 2px 0 rgba(255,255,255,.85),inset 0 -4px 10px rgba(220,110,160,.25),0 6px 14px rgba(230,120,170,.3);
  --c2-btn-sombra:inset 0 2px 0 rgba(255,255,255,.85),inset 0 -4px 10px rgba(130,110,220,.25),0 6px 14px rgba(140,120,230,.3);
  --r-btn:999px;--r-chip:999px;--r-card:24px;--r-heroi:26px;--r-thumb:16px;--r-seg:999px;--r-seg-b:999px;--r-campo:999px;
  --f-titulo:"Poiret One",var(--f-ui);--t-peso:400;--t-tam:40px;--t-esp:.03em;--t-cor:#ffffff;--t-sombra:0 2px 12px rgba(30,70,140,.45);
  --ceu:radial-gradient(ellipse 50% 30% at 15% 0%,rgba(255,255,255,.45),transparent 70%),linear-gradient(180deg,#3f7fd6 0%,#6ea3e8 28%,#a9cdf3 50%,#dcebf8 62%,#eef0f4 66%,#f4ecf2 100%);
  --c2:#9a86e0;--c2-fundo:linear-gradient(180deg,#f1ecff 0%,#cdbff6 50%,#aa98ea 100%);--c2-press:#9582dc;--c2-on:#2a2050;--c2-t:#6a52c8;--c2-bg:#efeaff;
  --c2-heroi:radial-gradient(circle 46px at 97% 38%,rgba(240,232,255,.97) 0%,rgba(220,206,255,.9) 55%,rgba(210,196,255,0) 100%),radial-gradient(circle 34px at 88% 62%,rgba(244,238,255,.95) 0%,rgba(220,210,255,.85) 55%,rgba(210,200,255,0) 100%),linear-gradient(180deg,#5a6fd6 0%,#8a9ce8 60%,#b9c5f1 100%);--c2-heroi-borda:rgba(255,255,255,.6);--c2-on-heroi:#ffffff}

/* ---------- Elixir: rosa-veneno (roxo, rosa-choque e verde-limão), frasco elegante ---------- */
[data-tema=elixir]{color-scheme:dark;--body-fundo:transparent;
  --topo:#0b0410;--bg:#050207;--card:rgba(9,4,11,.84);--card2:rgba(36,14,40,.86);--borda:rgba(255,140,210,.12);--card-borda:rgba(255,80,170,.26);--fg:#fdeefa;--sub:#bf9fbb;
  --acc:#ff1a8c;--acc-fundo:linear-gradient(160deg,#ff7ac0 0%,#ff1a8c 45%,#c00c68 100%);--acc-press:#c00c68;--on-acc:#ffffff;--acc-t:#ff8fca;--rap:#c8a6ff;
  --heroi:radial-gradient(ellipse 55% 85% at 96% 20%,rgba(255,26,140,.62),transparent 70%),radial-gradient(ellipse 50% 70% at 72% 120%,rgba(30,225,160,.5),transparent 70%),radial-gradient(ellipse 30% 60% at 58% 40%,rgba(30,225,160,.18),transparent 70%),linear-gradient(160deg,#130616,#050207);
  --heroi-borda:rgba(255,110,190,.35);--on-heroi:#ffffff;--heroi-linha:rgba(255,190,230,.18);--heroi-aviso:#ffab6b;
  --pos:#8dffb0;--pos-bg:rgba(30,120,70,.32);--warn:#ffab6b;--warn-bg:rgba(130,60,20,.38);--neg:#ff5a5a;--neg-bg:rgba(150,20,30,.38);
  --on-status:#050207;--dou-bg:rgba(255,26,140,.12);--rec-bg:rgba(141,255,176,.07);
  --sombra:0 12px 32px rgba(0,0,0,.6);--vidro:none;--folha:#0e0510;
  --btn-sombra:inset 0 1px 0 rgba(255,255,255,.55),0 0 18px rgba(255,26,140,.5);
  --c2-btn-sombra:inset 0 1px 0 rgba(255,255,255,.55),0 0 18px rgba(155,92,255,.5);
  --r-btn:14px;--r-chip:999px;--r-card:18px;--r-heroi:22px;--r-thumb:12px;--r-seg:14px;--r-seg-b:11px;--r-campo:14px;
  --f-titulo:"Syne",var(--f-ui);--t-peso:800;--t-tam:34px;--t-esp:-.01em;--t-cor:#ffe3f3;--t-sombra:0 0 18px rgba(255,26,140,.65);
  --ceu:radial-gradient(ellipse 60% 40% at 35% 18%,rgba(255,26,140,.55),transparent 70%),radial-gradient(ellipse 35% 60% at 45% 60%,rgba(30,225,160,.42),transparent 70%),radial-gradient(ellipse 40% 30% at 80% 85%,rgba(255,26,140,.4),transparent 70%),#050207;
  --c2:#9b5cff;--c2-fundo:linear-gradient(180deg,#c9a6ff 0%,#9b5cff 45%,#6a2ee0 100%);--c2-press:#6a2ee0;--c2-on:#ffffff;--c2-t:#c9b0ff;--c2-bg:rgba(155,92,255,.16);
  --c2-heroi:radial-gradient(ellipse 70% 60% at 85% 115%,rgba(60,255,210,.24),transparent 70%),linear-gradient(160deg,#36127a 0%,#1c0a44 55%,#100528 100%);--c2-heroi-borda:rgba(180,140,255,.45)}

/* ---------- Barbiecore: plástico brilhante, rosa-choque, botões de bala, letreiro dos anos 60 ---------- */
[data-tema=barbie]{color-scheme:light;--body-fundo:transparent;
  --topo:#ff9fd0;--bg:#ffe6f3;--card:#ffffff;--card2:#ffeef7;--borda:#ffc9e4;--card-borda:#ffb3d9;--fg:#3a0a26;--sub:#9a4a76;
  --acc:#e0218a;--acc-fundo:linear-gradient(180deg,#ff8cc8 0%,#ff4fa8 42%,#e0218a 58%,#c4127a 100%);--acc-press:#b0106c;--on-acc:#ffffff;--acc-t:#c8157a;--rap:#6a3fd1;
  --heroi:linear-gradient(180deg,rgba(255,255,255,.5) 0%,rgba(255,255,255,.1) 40%,transparent 42%),linear-gradient(180deg,#ff5fb0,#e0218a 70%,#c4127a);
  --heroi-borda:#ff9ccd;--on-heroi:#ffffff;--heroi-linha:rgba(255,255,255,.35);--heroi-aviso:#ffffff;
  --pos:#138a55;--pos-bg:#dff5ea;--warn:#b75a10;--warn-bg:#fff0de;--neg:#d42828;--neg-bg:#ffe1e1;
  --on-status:#ffffff;--dou-bg:#ffeef7;--rec-bg:#e9f8f0;
  --sombra:0 2px 0 #ffc9e4,0 10px 24px rgba(224,33,138,.16);--vidro:none;--folha:#ffffff;
  --btn-sombra:inset 0 2px 0 rgba(255,255,255,.7),inset 0 -4px 8px rgba(120,0,60,.25),0 4px 0 #a80e65,0 8px 16px rgba(224,33,138,.35);
  --c2-btn-sombra:inset 0 2px 0 rgba(255,255,255,.7),inset 0 -4px 8px rgba(0,50,100,.25),0 4px 0 #0f6aa0,0 8px 16px rgba(30,155,224,.35);
  --r-btn:999px;--r-chip:999px;--r-card:22px;--r-heroi:26px;--r-thumb:14px;--r-seg:999px;--r-seg-b:999px;--r-campo:999px;
  --f-titulo:"Yellowtail",cursive;--t-peso:400;--t-tam:48px;--t-esp:0;--t-cor:#e0218a;--t-sombra:2px 2px 0 #ffffff,4px 4px 0 rgba(224,33,138,.22);
  --ceu:radial-gradient(ellipse 80% 50% at 50% -10%,#ffd0e8,transparent 70%),linear-gradient(180deg,#ffb3da 0%,#ffd6ec 40%,#ffe6f3 75%);
  --c2:#1e9be0;--c2-fundo:linear-gradient(180deg,#8fd8ff 0%,#3cb0f0 42%,#1e9be0 58%,#127ab8 100%);--c2-press:#0f6aa0;--c2-on:#ffffff;--c2-t:#127ab8;--c2-bg:#e3f4ff;
  --c2-heroi:linear-gradient(180deg,rgba(255,255,255,.5) 0%,rgba(255,255,255,.1) 40%,transparent 42%),linear-gradient(180deg,#5cc4ff,#1e9be0 70%,#127ab8);--c2-heroi-borda:#8fd0f5;--c2-on-heroi:#ffffff}

/* ---------- Zen: templo à noite (lanternas de papel, incenso, madeira escura e laca vermelha) ---------- */
[data-tema=zen]{color-scheme:light;--body-fundo:transparent;
  --topo:#f3f3f3;--bg:#e4e5e6;--card:rgba(250,250,250,.86);--card2:rgba(232,233,234,.9);--borda:rgba(30,32,34,.09);--card-borda:rgba(30,32,34,.12);--fg:#1e2022;--sub:#686c70;
  --acc:#2a2c2e;--acc-fundo:linear-gradient(180deg,#45484b 0%,#2a2c2e 55%,#1c1d1f 100%);--acc-press:#111213;--on-acc:#f5f5f5;--acc-t:#34373a;--rap:#4a5f80;
  --heroi:linear-gradient(180deg,#fbfbfb 0%,#efefef 50%,#d4d6d7 51%,#dfe0e1 72%,#e8e9ea 100%);
  --heroi-borda:rgba(30,32,34,.1);--on-heroi:#1e2022;--heroi-linha:rgba(30,32,34,.12);--heroi-aviso:#a85a14;
  --pos:#2a7f53;--pos-bg:#e1efe7;--warn:#a85a14;--warn-bg:#f6ebdd;--neg:#b8324a;--neg-bg:#f6e2e6;
  --on-status:#ffffff;--dou-bg:rgba(240,240,241,.9);--rec-bg:rgba(232,241,236,.9);
  --sombra:0 1px 2px rgba(0,0,0,.04),0 10px 28px rgba(0,0,0,.06);--vidro:none;--folha:#f7f7f7;
  --btn-sombra:0 2px 8px rgba(0,0,0,.18);
  --c2-btn-sombra:0 2px 8px rgba(20,30,60,.22);
  --r-btn:3px;--r-chip:3px;--r-card:4px;--r-heroi:4px;--r-thumb:3px;--r-seg:3px;--r-seg-b:2px;--r-campo:3px;--r-mais:3px;
  --f-titulo:"Shippori Mincho",Georgia,serif;--t-peso:600;--t-tam:34px;--t-esp:.08em;--t-cor:#26282a;--t-sombra:none;
  --ceu:linear-gradient(180deg,#f4f4f4 0%,#eaebeb 40%,#e2e3e3 51.5%,#cfd1d2 52%,#d8d9da 70%,#e1e2e3 100%);
  --c2:#4a5a78;--c2-fundo:linear-gradient(180deg,#647596 0%,#4a5a78 55%,#384660 100%);--c2-press:#2c3850;--c2-on:#f3f5fa;--c2-t:#3f5274;--c2-bg:#e3e8f0;
  --c2-heroi:linear-gradient(180deg,#fafbfd 0%,#eceff4 50%,#cfd5df 51%,#dbe0e7 72%,#e6e9ee 100%);--c2-heroi-borda:rgba(40,60,100,.14);--c2-on-heroi:#1e2430}

/* ---------- Formas comuns aos 5 ---------- */
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) h1{letter-spacing:var(--t-esp,-.02em);color:var(--t-cor,var(--fg))}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) :is(.secao>h2,details.bloco>summary){letter-spacing:var(--t-esp,-.01em)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .btn{position:relative;border-radius:var(--r-btn,12px);box-shadow:var(--btn-sombra,none)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .btn.sec{box-shadow:none}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .seg.abas button.on{position:relative;box-shadow:var(--btn-sombra,none)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) :is(.chip,.chip-conta,.cont,.tag,.faixa-conta){border-radius:var(--r-chip,999px)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) :is(.grupo,.vazio,.an-grupo,.av-proposta,.veredito,.av-resumo,.dia-card,.dia-lucro,.ti-graf,.ct-c,.ti-bloco){border-radius:var(--r-card,16px)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .faixa{position:relative;overflow:hidden;isolation:isolate;border-radius:var(--r-heroi,18px)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .folha{border-radius:var(--r-card,16px)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) input[type=search]{border-radius:var(--r-campo,12px)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .seg{border-radius:var(--r-seg,12px)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .seg button{border-radius:var(--r-seg-b,9px)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .thumb{border-radius:var(--r-thumb,12px)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) .mais{border-radius:var(--r-mais,50%)}
:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) :is(.ti-voltar,.ti-acao){border-radius:var(--r-btn,14px)}

/* ---------- Dreamcore: detalhes ---------- */
/* Rua de subúrbio vazia num dia claro: céu azul forte, algodão-doce rosa pousado no chão, cerca branca e grama.
   Value = pedaço de céu com algodão-doce na borda. Botões e chips fofos de algodão. */
[data-tema=dreamcore] .faixa{text-shadow:0 1px 6px rgba(20,50,110,.35)}
[data-tema=dreamcore] .cab .meta{color:#eef4ff;text-shadow:0 1px 6px rgba(20,50,110,.5)}
[data-tema=dreamcore] .mais{background:rgba(255,255,255,.85)}
[data-tema=dreamcore] .chip{background:#ffffff;border-color:#f3d6e4}
[data-tema=dreamcore] .chip.on{box-shadow:var(--btn-sombra);border-color:transparent}
[data-tema=dreamcore] .chip.filtro.on{background:var(--neg-bg);border-color:var(--neg);box-shadow:none}
[data-tema=dreamcore] .seg{background:rgba(255,255,255,.75)}
[data-tema=dreamcore] .thumb{box-shadow:0 0 0 2px #ffffff,0 0 0 3px #f3d6e4}
[data-tema=dreamcore] body>.ceu .k5{left:0;top:6%;width:calc(100% + 700px);height:24%;z-index:1;will-change:transform;animation:thNuvemD 160s linear infinite;
  background:radial-gradient(ellipse 70px 22px at 120px 60%,rgba(255,255,255,.9),transparent 72%),radial-gradient(ellipse 46px 26px at 150px 48%,rgba(255,255,255,.85),transparent 72%),radial-gradient(ellipse 30px 12px at 420px 30%,rgba(255,255,255,.7),transparent 72%),radial-gradient(ellipse 90px 26px at 560px 70%,rgba(255,255,255,.8),transparent 72%),radial-gradient(ellipse 50px 30px at 590px 55%,rgba(255,255,255,.85),transparent 72%) 0 0/700px 100% repeat-x}
[data-tema=dreamcore] body>.ceu .k4{left:0;right:0;bottom:0;height:24%;z-index:2;
  background:repeating-linear-gradient(90deg,rgba(40,70,20,.06) 0 1px,transparent 1px 4px),repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 1px,transparent 1px 5px),linear-gradient(180deg,#a7c97f 0%,#86b062 40%,#6c9450 100%)}
[data-tema=dreamcore] body>.ceu .k3{left:0;right:0;bottom:21%;height:78px;z-index:3;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='44' height='78'><g fill='%23ffffff' stroke='%23d9dbe4' stroke-width='.8'><path d='M5 78 V14 L11 6 L17 14 V78Z'/><path d='M27 78 V14 L33 6 L39 14 V78Z'/></g><g fill='%23f4f4f8' stroke='%23d9dbe4' stroke-width='.6'><rect x='0' y='30' width='44' height='5'/><rect x='0' y='58' width='44' height='5'/></g><g fill='%23cfd2dc' fill-opacity='.6'><rect x='15' y='14' width='2' height='64'/><rect x='37' y='14' width='2' height='64'/></g></svg>") 0 100%/44px 78px repeat-x}
[data-tema=dreamcore] body>.ceu .k2{top:0;left:0;right:0;bottom:0;z-index:4;will-change:transform;animation:thAlgodao 14s ease-in-out -5s infinite alternate;
  background:radial-gradient(circle 34px at 28% 70%,rgba(255,232,242,.95) 0%,rgba(255,206,228,.85) 55%,rgba(255,196,224,0) 100%),radial-gradient(circle 26px at 33% 66%,rgba(255,238,246,.95) 0%,rgba(255,212,232,.8) 55%,rgba(255,200,226,0) 100%),radial-gradient(circle 30px at 62% 73%,rgba(255,228,240,.95) 0%,rgba(255,204,228,.85) 55%,rgba(255,196,224,0) 100%),radial-gradient(circle 22px at 66% 68%,rgba(255,240,247,.95) 0%,rgba(255,214,232,.8) 55%,rgba(255,200,226,0) 100%),radial-gradient(circle 20px at 58% 69%,rgba(255,236,245,.9) 0%,rgba(255,210,230,.75) 55%,rgba(255,200,226,0) 100%)}
[data-tema=dreamcore] body>.ceu .k1{top:0;left:0;right:0;bottom:0;z-index:5;will-change:transform;animation:thAlgodao 11s ease-in-out infinite alternate;
  background:radial-gradient(circle 90px at 6% 92%,rgba(255,226,239,.97) 0%,rgba(255,204,228,.92) 55%,rgba(255,190,220,0) 100%),radial-gradient(circle 70px at 20% 84%,rgba(255,236,245,.97) 0%,rgba(255,212,232,.9) 55%,rgba(255,196,224,0) 100%),radial-gradient(circle 60px at -2% 78%,rgba(255,232,242,.95) 0%,rgba(255,208,230,.85) 55%,rgba(255,196,224,0) 100%),radial-gradient(circle 64px at 104% 42%,rgba(255,228,240,.96) 0%,rgba(255,204,228,.9) 55%,rgba(255,190,220,0) 100%),radial-gradient(circle 54px at 96% 52%,rgba(255,238,246,.95) 0%,rgba(255,212,232,.88) 55%,rgba(255,196,224,0) 100%),radial-gradient(circle 70px at 102% 66%,rgba(255,224,238,.96) 0%,rgba(255,202,226,.9) 55%,rgba(255,190,220,0) 100%),radial-gradient(circle 58px at 98% 82%,rgba(255,234,244,.95) 0%,rgba(255,208,230,.88) 55%,rgba(255,196,224,0) 100%)}

/* ---------- Elixir: detalhes ---------- */
/* Líquido fluido rosa-choque e verde-esmeralda sobre preto, com brilho de glitter (como a referência).
   As manchas se movem muito devagar; cartões escuros meio transparentes deixam o líquido aparecer. */
[data-tema=elixir] .faixa::after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;z-index:-1;pointer-events:none;opacity:.45;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='1.4' numOctaves='1' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 9 -6.6'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>") 0 0/160px 160px}
[data-tema=elixir] .btn.sec{background:rgba(9,4,11,.6);border-color:rgba(255,110,190,.45)}
[data-tema=elixir] .chip{background:rgba(9,4,11,.7);border-color:rgba(255,110,190,.28)}
[data-tema=elixir] .chip.on{box-shadow:0 0 14px rgba(255,26,140,.5)}
[data-tema=elixir] .chip.filtro.on{box-shadow:none}
[data-tema=elixir] .seg{background:rgba(9,4,11,.7)}
[data-tema=elixir] .mais{background:rgba(9,4,11,.7)}
[data-tema=elixir] .thumb{box-shadow:0 0 0 1.5px rgba(30,225,160,.45)}
[data-tema=elixir] :is(.grupo,.an-grupo,.av-proposta){box-shadow:inset 0 1px 0 rgba(255,160,215,.16),var(--sombra)}
[data-tema=elixir] body>.ceu :is(.k1,.k2,.k3){will-change:transform}
[data-tema=elixir] body>.ceu .k1{top:-15%;left:-35%;width:110%;height:75%;animation:thFluido1 26s ease-in-out infinite alternate;
  background:radial-gradient(ellipse 50% 48% at 50% 50%,rgba(255,26,140,.95) 0%,rgba(255,26,140,.55) 45%,rgba(255,26,140,0) 72%)}
[data-tema=elixir] body>.ceu .k2{top:5%;left:5%;width:75%;height:110%;transform:rotate(-16deg);animation:thFluido2 30s ease-in-out infinite alternate;
  background:radial-gradient(ellipse 28% 48% at 45% 50%,rgba(40,235,170,.85) 0%,rgba(20,190,135,.45) 45%,rgba(10,120,90,0) 72%)}
[data-tema=elixir] body>.ceu .k3{top:45%;left:35%;width:90%;height:70%;animation:thFluido3 34s ease-in-out infinite alternate;
  background:radial-gradient(ellipse 40% 42% at 60% 55%,rgba(255,26,140,.8) 0%,rgba(255,26,140,.35) 45%,rgba(255,26,140,0) 72%),radial-gradient(ellipse 18% 22% at 20% 30%,rgba(40,235,170,.6),transparent 72%)}
[data-tema=elixir] body>.ceu .k4{top:0;left:0;right:0;bottom:0;opacity:.5;will-change:opacity;animation:thPisca2 4s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='1.3' numOctaves='1' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 9 -6.8'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>") 0 0/200px 200px}
[data-tema=elixir] body>.ceu .k5{top:0;left:0;right:0;bottom:0;background:linear-gradient(90deg,transparent 60%,rgba(0,0,0,.55) 100%),radial-gradient(ellipse at 45% 45%,transparent 45%,rgba(0,0,0,.6) 100%)}

/* ---------- Barbiecore: detalhes ---------- */
/* Brilho de plástico passando no value e nos botões, letreiro com sombra dupla, listas com borda de plástico,
   fundo rosa com bolinhas retrô, brilhos piscando e uma faixa de luz atravessando. */
[data-tema=barbie] .faixa::after{content:"";position:absolute;top:0;bottom:0;left:0;width:30%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.45) 50%,transparent);transform:translateX(-150%) skewX(-18deg);animation:thPerola 6s ease-in-out infinite}
[data-tema=barbie] :is(.btn,.seg.abas button.on){overflow:hidden}
[data-tema=barbie] :is(.btn,.seg.abas button.on)::after{content:"";position:absolute;left:12%;right:12%;top:3px;height:38%;border-radius:999px;pointer-events:none;background:linear-gradient(rgba(255,255,255,.75),rgba(255,255,255,0))}
[data-tema=barbie] .btn{padding-top:12px;padding-bottom:13px;margin-bottom:4px}
[data-tema=barbie] .btn.sec{background:linear-gradient(180deg,#ffffff,#ffeef7);border:2px solid #ffb3d9;box-shadow:0 3px 0 #ffb3d9}
[data-tema=barbie] .btn.sec::after{opacity:.6}
[data-tema=barbie] .chip{border-width:2px;border-color:#ffc9e4;background:linear-gradient(180deg,#ffffff,#fff3f9);font-weight:600}
[data-tema=barbie] .chip.on{border-color:transparent;box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 3px 0 #a80e65}
[data-tema=barbie] .chip.filtro.on{background:var(--neg-bg);border-color:var(--neg);box-shadow:none}
[data-tema=barbie] :is(.grupo,.an-grupo,.av-proposta,.veredito){border:2px solid #ffc9e4;box-shadow:inset 0 2px 0 #ffffff,0 4px 0 #ffc9e4,0 12px 24px rgba(224,33,138,.12)}
[data-tema=barbie] .seg{background:#ffd6ec}
[data-tema=barbie] .mais{border:2px solid #ffc9e4;color:#e0218a}
[data-tema=barbie] body>.ceu .k1{top:0;left:0;right:0;bottom:0;background:radial-gradient(circle,rgba(255,255,255,.5) 0 3px,transparent 3.5px) 0 0/34px 34px,radial-gradient(circle,rgba(255,255,255,.35) 0 2px,transparent 2.5px) 17px 17px/34px 34px;-webkit-mask-image:linear-gradient(transparent,#000 50%);mask-image:linear-gradient(transparent,#000 50%)}
[data-tema=barbie] body>.ceu .k2{top:-20%;bottom:-20%;left:0;width:40%;will-change:transform;animation:thLuzB 11s ease-in-out infinite;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35) 50%,transparent)}
[data-tema=barbie] body>.ceu :is(.k3,.k4){top:0;left:0;right:0;bottom:0;will-change:opacity}
[data-tema=barbie] body>.ceu .k3{animation:thPisca2 2.6s ease-in-out infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='170' height='210'><g fill='white'><path d='M30 30 l2.4 8 8 2.4 -8 2.4 -2.4 8 -2.4 -8 -8 -2.4 8 -2.4z'/><path d='M130 140 l1.6 5.4 5.4 1.6 -5.4 1.6 -1.6 5.4 -1.6 -5.4 -5.4 -1.6 5.4 -1.6z'/></g></svg>") 0 0/170px 210px}
[data-tema=barbie] body>.ceu .k4{animation:thPisca2 3.4s ease-in-out -1.5s infinite alternate;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='230' height='260'><g fill='white'><path d='M180 50 l1.8 6 6 1.8 -6 1.8 -1.8 6 -1.8 -6 -6 -1.8 6 -1.8z'/><path d='M60 200 l2 6.6 6.6 2 -6.6 2 -2 6.6 -2 -6.6 -6.6 -2 6.6 -2z'/></g></svg>") 0 0/230px 260px}

/* ---------- Zen: detalhes ---------- */
/* Torii num lago parado, em preto e branco, com névoa (como a referência). Tudo em cinza claro, muito vazio e calmo.
   Value = o lago com a linha do horizonte e um torii pequeno; fundo = céu claro, montanhas apagadas, o torii,
   o reflexo dele na água e névoa passando bem devagar. */
[data-tema=zen] .faixa::after{content:"";position:absolute;right:16px;bottom:44%;width:46px;height:40px;z-index:-1;pointer-events:none;opacity:.55;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 260'><g fill='%233b3c3d'><path d='M4 18 Q150 40 296 18 L298 32 Q150 52 2 32Z'/><rect x='28' y='40' width='244' height='12'/><rect x='138' y='52' width='24' height='32'/><rect x='34' y='86' width='232' height='12'/><path d='M80 48 H98 L100 260 H78Z'/><path d='M202 48 H220 L222 260 H200Z'/></g></svg>") center bottom/contain no-repeat}
[data-tema=zen] .btn{letter-spacing:.1em}
[data-tema=zen] .btn.sec{background:rgba(250,250,250,.7);border-color:rgba(30,32,34,.2)}
[data-tema=zen] .chip{background:rgba(250,250,250,.75);border-color:rgba(30,32,34,.14)}
[data-tema=zen] .chip.on{border-color:transparent}
[data-tema=zen] .seg{background:rgba(232,233,234,.85)}
[data-tema=zen] .mais{background:rgba(250,250,250,.85)}
[data-tema=zen] .secao>h2::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(30,32,34,.3),transparent)}
[data-tema=zen] body>.ceu .k1{left:-5%;right:-5%;top:calc(52% - 46px);height:48px;opacity:.55;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 60' preserveAspectRatio='none'><filter id='b'><feGaussianBlur stdDeviation='.8'/></filter><path d='M0 60 L0 44 Q30 36 60 40 Q95 22 130 34 Q165 14 205 30 Q240 22 270 36 Q300 28 330 38 Q365 30 400 42 L400 60Z' fill='%238f9294' filter='url(%23b)'/></svg>") center bottom/100% 100% no-repeat}
[data-tema=zen] body>.ceu :is(.k2,.k3){left:50%;width:300px;height:260px;margin-left:-150px;
  background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 260'><defs><linearGradient id='p' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='%23434546'/><stop offset='1' stop-color='%23303132'/></linearGradient><filter id='b'><feGaussianBlur stdDeviation='.6'/></filter></defs><g fill='url(%23p)' filter='url(%23b)'><path d='M4 18 Q150 40 296 18 L298 32 Q150 52 2 32Z'/><rect x='28' y='40' width='244' height='12'/><rect x='138' y='52' width='24' height='32' fill='%23262728'/><rect x='34' y='86' width='232' height='12'/><path d='M80 48 H98 L100 260 H78Z'/><path d='M202 48 H220 L222 260 H200Z'/><rect x='74' y='196' width='30' height='8' fill='%23383a3b'/><rect x='196' y='196' width='30' height='8' fill='%23383a3b'/></g></svg>") center/contain no-repeat}
[data-tema=zen] body>.ceu .k2{top:calc(60% - 260px);opacity:.9}
[data-tema=zen] body>.ceu .k3{top:60%;opacity:.22;transform:scaleY(-1);filter:blur(1.5px);-webkit-mask-image:linear-gradient(to top,#000,transparent 70%);mask-image:linear-gradient(to top,#000,transparent 70%)}
[data-tema=zen] body>.ceu :is(.k4,.k5){left:0;width:calc(100% + 900px);height:300px;will-change:transform;
  background:radial-gradient(ellipse 240px 70px at 160px 150px,rgba(255,255,255,.55),transparent 72%),radial-gradient(ellipse 300px 80px at 540px 130px,rgba(255,255,255,.45),transparent 72%),radial-gradient(ellipse 220px 60px at 800px 170px,rgba(255,255,255,.5),transparent 72%) 0 0/900px 300px repeat-x}
[data-tema=zen] body>.ceu .k4{top:32%;animation:thNevoa1 160s linear infinite}
[data-tema=zen] body>.ceu .k5{top:55%;opacity:.8;animation:thNevoa1 120s linear -70s infinite reverse}

/* ---------- Reação ao toque ---------- */
[data-tema=dreamcore] .toque{animation:thGota .55s ease-out}
[data-tema=elixir] .toque{animation:thVeneno .45s ease-out}
[data-tema=barbie] .toque{animation:thBala .45s ease-out}
[data-tema=zen] .toque{animation:thTinta .7s ease-out}

@keyframes thGota{0%{box-shadow:0 0 0 0 rgba(240,143,187,.6)}100%{box-shadow:0 0 0 16px rgba(240,143,187,0)}}
@keyframes thAlgodao{from{transform:translateY(0)}to{transform:translateY(-8px)}}
@keyframes thFluido1{from{transform:translate(0,0) rotate(0deg) scale(1)}to{transform:translate(30px,40px) rotate(12deg) scale(1.12)}}
@keyframes thFluido2{from{transform:rotate(-16deg) translate(0,0)}to{transform:rotate(-6deg) translate(-30px,20px) scale(1.08)}}
@keyframes thFluido3{from{transform:translate(0,0) scale(1)}to{transform:translate(-40px,-30px) scale(1.1)}}
@keyframes thTinta{0%{box-shadow:0 0 0 0 rgba(40,42,44,.28)}100%{box-shadow:0 0 0 14px rgba(40,42,44,0)}}
@keyframes thVeneno{0%{transform:none;filter:none}35%{transform:scale(1.05);filter:hue-rotate(-80deg) brightness(1.35)}100%{transform:none;filter:none}}
@keyframes thBala{0%{transform:none}30%{transform:scale(1.06,.92) translateY(2px)}60%{transform:scale(.97,1.04) translateY(-2px);filter:brightness(1.12)}100%{transform:none;filter:none}}
@keyframes thSino{0%{box-shadow:0 0 0 0 rgba(255,140,90,.55);filter:brightness(1.2)}100%{box-shadow:0 0 0 14px rgba(255,140,90,0);filter:none}}
@keyframes thCausticas{from{transform:translate(-10px,-6px) rotate(-2deg)}to{transform:translate(10px,6px) rotate(2deg)}}
@keyframes thNuvemD{from{transform:translateX(0)}to{transform:translateX(-700px)}}
@keyframes thBrilhaPisc{from{opacity:.75}to{opacity:1}}
@keyframes thPinga{0%,60%{transform:translateY(0) scale(.4);opacity:0}70%{transform:translateY(0) scale(1);opacity:1}100%{transform:translateY(16px) scale(.8);opacity:0}}
@keyframes thDerivaT{from{transform:translate(-20px,0) scale(1)}to{transform:translate(20px,30px) scale(1.08)}}
@keyframes thOndaT{from{transform:translateX(0)}to{transform:translateX(-300px)}}
@keyframes thLuzB{0%{transform:translateX(-120%) skewX(-12deg)}60%,100%{transform:translateX(320%) skewX(-12deg)}}
@keyframes thBalancaL{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}
@keyframes thFumaca{0%{transform:translateY(40px) scaleX(.9);opacity:0}25%{opacity:1}100%{transform:translateY(-120px) scaleX(1.3);opacity:0}}

/* "Reduzir movimento" no iPhone: tudo parado. */
@media (prefers-reduced-motion:reduce){
  :is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) :is(.ceu>span,h1,.faixa,.btn,.chip,.seg button,.grupo,.toque){animation:none!important}
  :is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) :is(.faixa,h1,.btn,.seg button)::before,:is([data-tema=dreamcore],[data-tema=elixir],[data-tema=barbie],[data-tema=zen]) :is(.faixa,h1,.btn,.seg button)::after{animation:none!important}
}

`;

module.exports = { CSS_NOVOS_A };
