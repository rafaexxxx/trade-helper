// Aba Anuncios: CSS. Parte de anuncios.js (v8.3.4).

function css() {
  return `
/* ===== Aba Anúncios (protótipo anuncios-v2, 28/12) =====
   Cor com um sentido só: verde bom, rosa ruim, laranja risco, lilás hold/alvo, azul RAP.
   Cantos 22 (cartão), 16 (bloco) e 10 (foto). Só variáveis do tema (OLED e Dark Aero).
   As classes da linha (.an-lx, .an-mo, .an-gan, .an-etq...) a Ajuda também usa. */
.an-tr{flex:none;display:block;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
/* Toque: sem o zoom de toque duplo do iPhone. */
#aba-anuncios button,#aba-anuncios a,#sp-tela button,.an-mn button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
/* ---------- Topo: as 3 formas; Ordem, Filtrar e ↻; a frase da busca ---------- */
.an-topo{display:flex;flex-direction:column;gap:8px}
#an-forma{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#an-forma button{display:flex;flex-direction:column;justify-content:center;gap:3px;min-width:0;height:56px;padding:0 12px;border:1px solid var(--borda);border-radius:16px;background:var(--card);text-align:left}
#an-forma b{font-size:20px;font-weight:800;line-height:1}
#an-forma b:empty::before{content:"…"}
#an-forma span{display:flex;align-items:center;gap:4px;font-size:13px;font-weight:600;line-height:1;color:var(--sub);white-space:nowrap}
#an-forma svg{width:12px;height:12px}
.an-sel{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 44px;gap:8px}
.an-sel button{display:flex;align-items:center;justify-content:center;gap:7px;min-width:0;height:44px;padding:0 8px;border:1px solid var(--borda);border-radius:16px;background:var(--card);font-size:13px;font-weight:700}
.an-sel svg{width:17px;height:17px}
.an-sel span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-sel #an-atualizar{padding:0}
#an-forma .on,.an-sel .on{border-color:var(--fg);background:var(--fg);color:var(--bg)}
#an-forma .on span{color:inherit;opacity:.75}
#an-atualizar:disabled{opacity:.6}
#an-atualizar.buscando svg{animation:anGira .9s linear infinite}
@keyframes anGira{to{transform:rotate(360deg)}}
.an-info{margin:0;min-height:18px;font-size:13px;line-height:18px;color:var(--sub)}
/* ---------- Lista: partes e cartões ---------- */
#an-lista{display:flex;flex-direction:column;gap:12px}
.an-parte{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:4px 4px -4px}
.an-parte h2{margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-size:17px;line-height:1.2}
.an-parte span{font-size:13px;font-weight:600;color:var(--sub)}
.an-r4{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:44px;padding:0 14px;border:1px solid var(--borda);border-radius:16px;background:var(--card);font-size:15px;font-weight:700}
.an-grupo{display:flex;flex-direction:column;padding:7px;border:1px solid var(--borda);border-radius:22px;background:var(--card);box-shadow:var(--sombra);-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
/* O degrau de 4px do G1 (PECAS em html-css.js, com !important) não vale no mosaico. */
#aba-anuncios .an-grupo{border-bottom-width:1px!important}
.an-lx{display:flex;flex-direction:column;width:100%;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left}
.an-lx-top{display:flex;align-items:center;gap:8px;min-width:0;min-height:50px;padding:0 4px 6px 7px}
.an-av{flex:none;display:flex;padding-left:8px}
.an-av svg{width:26px;height:26px;margin-left:-8px;border-radius:50%;box-shadow:0 0 0 2px var(--card)}
.an-lx-q{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.an-lx-n,.an-lx-n b{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-lx-n b{font-size:15px;font-weight:700;line-height:1.25}
.an-lx-s{display:flex;align-items:center;gap:6px;min-width:0}
.an-tempo{min-width:0;font-size:11px;font-weight:600;line-height:1.35;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-etq{flex:none;display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 10px;border-radius:999px;background:var(--card2);color:var(--fg);font-size:13px;font-weight:600;white-space:nowrap}
.an-etq svg{width:14px;height:14px;margin-left:-2px}
.an-chev{flex:none;display:grid;place-items:center;width:20px;height:20px;color:var(--sub);font-size:20px;line-height:1}
.an-chev svg{width:20px;height:20px;transition:transform .15s}
.an-it.aberto .an-chev svg,.an-r4[aria-expanded="true"] .an-chev svg{transform:rotate(180deg)}
.an-selo-alvo{flex:none;display:inline-flex;align-items:center;height:18px;padding:0 7px;border-radius:999px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:11px;font-weight:800;white-space:nowrap}
.an-alvo-nota{display:block;margin:8px 6px 2px;font-size:13px;font-weight:700;line-height:1.35;color:var(--hold)}
/* "Trocou o item" (o visual fica em chegada.js). */
.an-lx .an-velho{margin:0 0 6px}
/* ---------- Mosaico: igual fechado e aberto ---------- */
.an-mo{display:grid;grid-template-columns:1.25fr 1fr;grid-template-rows:auto minmax(70px,auto);grid-template-areas:"dou rec" "dou gan";gap:6px}
.an-mo-l{position:relative;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px 8px 10px;border-radius:16px;background:var(--card2);text-align:center}
.an-mo-l.dou{grid-area:dou}
.an-mo-l.rec{grid-area:rec;background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2)}
.an-mo-l.sug{background:none;outline:1.5px dashed var(--sub);outline-offset:-1.5px}
.an-mo-q{position:absolute;top:10px;left:11px;font-size:11px;font-weight:600;line-height:1.2;color:var(--sub);white-space:nowrap}
.an-mo-t{position:absolute;top:7px;right:10px;font-size:15px;font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums}
.an-mo-t.m{top:8px;font-size:13px}
.an-mo-f{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}
.an-mo-l.n3 .an-mo-f{display:grid;grid-template-columns:repeat(2,auto)}
/* 3 itens de um lado: o 3º no meio (sem buraco). */
.an-mo-l.n3 .an-mo-it:last-child:nth-child(odd){grid-column:span 2}
.an-mo-it{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:44px}
.an-ft{position:relative;flex:none;display:block}
.an-mo .an-ft .thumb{width:46px;height:46px;border-radius:10px}
.an-mo-l.n1 .an-ft .thumb{width:84px;height:84px}
.an-mo-l.n2 .an-ft .thumb{width:56px;height:56px}
.an-mo-l.rec.n1 .an-ft .thumb{width:64px;height:64px}
.an-mo-nm{max-width:100%;margin-top:6px;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-mo-mais{display:inline-flex;align-items:center;gap:4px;margin-top:6px;padding:3px 8px;border-radius:8px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:13px;font-weight:800;font-variant-numeric:tabular-nums}
.an-mo-mais .rbx{width:12px;height:12px}
.thumb.an-rbx2{display:grid;place-items:center;background:var(--card);color:var(--pos)}
.an-rbx2 .rbx{width:20px;height:20px;vertical-align:0}
/* Item sem foto (ou foto que falhou): a inicial. */
.thumb.an-ini{display:grid;place-items:center;font-size:15px;font-weight:800;line-height:1;color:var(--sub)}
/* Sinal de risco: ↑ (Dou: Best acima do RAP) e ↓ (Recebo: value bem acima). */
.an-rk{position:absolute;top:-4px;right:-4px;z-index:1;width:15px;height:15px;border-radius:50%;background:var(--warn);color:var(--on-status);font-style:normal;font-size:10px;font-weight:800;line-height:15px;text-align:center;box-shadow:0 0 0 2px var(--card)}
.an-mo .an-rk{width:18px;height:18px;font-size:11px;line-height:18px;box-shadow:0 0 0 2px var(--card2)}
/* Vendas por dia: verde, cinza ou vermelho pela régua; "…" buscando. */
.an-gv{display:inline-block;border-radius:6px;font-size:12px;font-weight:700;line-height:1.35;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--sub)}
.an-gv.pos,.an-gt.pos{color:var(--pos)}.an-gv.neg,.an-gt.neg{color:var(--neg)}.an-gv.cin,.an-gt.cin{color:var(--fg)}
.an-mo .an-gv{padding:1px 6px;background:var(--card);font-size:11px}
.an-mo .an-gv.pos{background:var(--pos);color:var(--on-status)}
.an-mo .an-gv.neg{background:var(--neg);color:var(--on-status)}
/* Bloco da %, na cor do veredito: verde vale, rosa não vale, laranja cuidado, neutro
   justa; tracejado "Ainda não alcança". */
.an-gan{grid-area:gan;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;min-width:0;padding:8px 12px;border-radius:16px;background:var(--pos);color:var(--on-status)}
.an-gan.pago{background:var(--neg)}
.an-gan.cuid{background:var(--warn)}
.an-gan.zero{background:var(--card2);color:var(--fg)}
.an-gan.longe{background:none;outline:1.5px dashed var(--sub);outline-offset:-1.5px;color:var(--fg)}
.an-gan-n{font-size:24px;white-space:nowrap}
.an-gan-v{max-width:100%;font-size:13px;font-weight:700;line-height:1.2;overflow-wrap:anywhere}
.an-gan-v small{display:block;margin-top:1px;font-size:11px;font-weight:600}
.an-lg-t{font-size:15px;font-weight:800;line-height:1.2}
.an-lg-p{font-size:11px;font-weight:600;line-height:1.3;color:var(--sub)}
/* ---------- Cartão aberto: botão, pessoas e números ---------- */
.an-cd{display:flex;flex-direction:column;gap:6px;margin-top:6px}
.an-aviso{margin:0;padding:10px 12px;border:1.5px dashed var(--borda);border-radius:16px;font-size:13px;color:var(--sub)}
.an-aviso b{color:var(--fg)}
.an-acao{padding:10px;border-radius:16px;background:var(--card2)}
.an-vez{display:flex;align-items:center;gap:10px;height:44px;margin-bottom:10px}
.an-vez>svg{flex:none;width:44px;height:44px;border-radius:10px}
.an-vez .t{flex:1;min-width:0}
.an-vez b{display:block;font-size:17px;font-weight:800;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-vez small{display:block;font-size:11px;font-weight:600;color:var(--sub);white-space:nowrap}
.an-vez .c{flex:none;font-size:13px;font-weight:600;color:var(--sub)}
.an-vez strong{font-size:20px;font-weight:800;color:var(--fg)}
#aba-anuncios .an-pri{display:flex;width:100%;height:52px;border-radius:16px;font-size:17px;font-weight:800;text-decoration:none}
/* OLED: o .btn do tema é só contorno; aqui é o botão principal, cheio. */
[data-tema=oled] #aba-anuncios .an-pri{border:0;background:var(--acc-fundo);color:var(--on-acc)}
[data-tema=oled] #aba-anuncios .an-pri:active{background:var(--acc-press)}
.an-secs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px;margin-top:8px}
.an-sec{width:100%;height:44px;padding:0 8px;border:0;border-radius:16px;background:color-mix(in srgb,var(--fg) 9%,var(--card2));color:var(--fg);font-size:15px;font-weight:700;white-space:nowrap}
.an-sec:active,.an-sp:active{background:color-mix(in srgb,var(--fg) 16%,var(--card2))}
/* Pessoas do grupo: uma linha (e um botão) por pessoa. */
.an-lp{padding:4px;border-radius:16px;background:var(--card2)}
.an-sp{display:flex;align-items:center;gap:8px;width:100%;height:48px;padding:0 12px 0 10px;border:0;border-radius:12px;background:none;text-align:left}
.an-sp.an-agora{box-shadow:inset 0 0 0 1.5px var(--fg)}
.an-sp .t{flex:1;min-width:0}
.an-sp b{display:block;font-size:15px;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-sp small{display:block;font-size:11px;font-weight:600;line-height:1.2;color:var(--sub)}
.an-sp .d{flex:none;font-size:13px;font-weight:700}
.an-sp.an-ab b{font-weight:600;color:var(--sub)}
.an-sp.an-ab .d{color:var(--sub)}
/* Números por item: RAP, Value e Best em colunas; com 7 dígitos, a tabela toda diminui. */
.an-nu{padding:4px 10px 6px;border-radius:16px;background:var(--card2)}
.an-g4{display:grid;grid-template-columns:44px repeat(3,minmax(0,1fr));column-gap:10px;align-items:center;text-align:right}
.an-g4.cab{height:30px;font-size:11px;font-weight:600;color:var(--sub)}
.an-g4.cab b{font-size:13px;font-weight:800;color:var(--fg);text-align:left;white-space:nowrap}
.an-g4.it{width:100%;margin:0;padding:8px 0;border:0;border-top:1px solid var(--borda);background:none}
.an-g4 .an-ft{grid-row:1/3}
.an-g4 .an-ft .thumb{width:44px;height:44px;border-radius:10px;background:var(--card)}
.an-g4 .nl{grid-column:2/5;display:flex;flex-wrap:wrap;align-items:baseline;gap:0 8px;min-width:0;text-align:left}
.an-g4 .nl b{flex:1 1 110px;min-width:0;font-size:13px;font-weight:700;line-height:1.25;overflow-wrap:anywhere}
.an-g4 .i{flex:none;display:flex;gap:8px;font-size:11px;font-weight:600;color:var(--sub)}
.an-rkw{color:var(--warn)}
.an-g4 .v{font-size:15px;font-weight:700;line-height:1.4;font-variant-numeric:tabular-nums;white-space:nowrap}
.an-nu.m .v{font-size:13px}
.an-g4 .v.rap{color:var(--rap)}
.an-g4 .rb{grid-column:2/5;font-size:11px;font-weight:600;color:var(--sub);text-align:left}
.an-g4.tt{padding:6px 0 2px;border-top:1px solid var(--borda)}
.an-g4.tt>span:first-child{font-size:11px;font-weight:600;color:var(--sub);text-align:left}
/* ---------- Já aberto e fechado (A2): baixo, tracejado e em cinza ---------- */
#aba-anuncios .an-grupo.an-ja2g{padding:0;border:1.5px dashed color-mix(in srgb,var(--sub) 55%,transparent)!important;background:none!important;box-shadow:none!important}
.an-ja2>.an-lx{padding:9px 12px 11px}
.an-j2-l1{display:flex;align-items:center;gap:8px;height:24px}
.an-j2-l1 b{flex:1;min-width:0;font-size:15px;font-weight:700;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-j2-ok{flex:none;font-size:13px;font-weight:600;color:var(--sub);white-space:nowrap}
.an-ja2>.an-lx .an-velho,.an-ja2>.an-lx .an-alvo-nota{margin:6px 0 0}
.an-j2-l2{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px}
.an-j2-l2 .thumb{width:34px;height:34px;border-radius:10px;filter:grayscale(.85);opacity:.7}
.an-j2-s{width:16px;height:16px;margin:0 2px;color:var(--sub)}
.an-j2-pc{margin-left:auto;font-size:15px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--sub);white-space:nowrap}
/* 7 fotos ou mais: menores, para caber com a %. */
.an-j2m .an-j2-l2{gap:5px}
.an-j2m .an-j2-l2 .thumb{width:26px;height:26px;border-radius:7px}
/* ---------- Espera, lista vazia e "Ver mais" ---------- */
/* v8.26.4 (AN-R1): esqueleto enquanto busca (o Plano usa o mesmo, com a altura dele). */
.an-grupo.an-esq{gap:10px;height:266px;padding:14px}
.an-esq i{display:block;height:12px;border-radius:6px;background:var(--card2);animation:anEsq 1.4s ease-in-out infinite}
.an-esq i:nth-child(1){width:60%}
.an-esq i:nth-child(2){width:35%}
.an-esq i:nth-child(3){width:100%;height:56px}
.an-grupo.an-esq i:nth-child(3){flex:1;border-radius:16px}
@keyframes anEsq{50%{opacity:.5}}
.an-nada{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;gap:8px;padding:28px 20px 20px;border:1px solid var(--borda);border-radius:22px;background:var(--card);text-align:center}
.an-nada.an-sem{margin-top:76px}
.an-nada>svg{width:64px;height:64px;stroke-width:1.8;color:var(--sub)}
.an-nada b{font-size:20px;font-weight:800;line-height:1.2;color:var(--fg)}
.an-nada p{margin:0;font-size:15px;line-height:1.4;color:var(--sub)}
.an-nada button{margin-top:12px}
.an-vermais{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:4px}
.an-vermais p{margin:0;font-size:13px;color:var(--sub)}
/* ---------- Avisos, volta do Roblox e mini-menu ---------- */
/* FX-2 (16/12): toast "Colinha copiada" (Perfil, Diário e painel usam o mesmo). */
.an-toast{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));z-index:60;box-sizing:border-box;width:max-content;max-width:calc(100vw - 32px);transform:translate(-50%,8px);padding:9px 16px;border-radius:18px;background:var(--card2);border:1px solid var(--borda);color:var(--fg);font-size:13px;font-weight:700;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
.an-toast.on{opacity:1;transform:translate(-50%,0)}
/* Volta do Roblox: destaque leve no cartão ou, no grupo, na linha da pessoa. */
.an-volta{animation:anVolta 2.4s ease-out}
@keyframes anVolta{0%,35%{box-shadow:0 0 0 2px var(--acc)}100%{box-shadow:0 0 0 2px transparent}}
.an-sp.an-volta{animation-name:anVoltaSp}
@keyframes anVoltaSp{0%,35%{box-shadow:inset 0 0 0 2px var(--acc)}100%{box-shadow:inset 0 0 0 2px transparent}}
.an-mn{position:fixed;z-index:70;width:190px;padding:4px;border:1px solid var(--borda);border-radius:16px;background:var(--card);box-shadow:0 8px 24px rgba(0,0,0,.45)}
.an-mn button{display:block;width:100%;min-height:46px;margin:0;padding:0 14px;border:0;border-radius:12px;background:none;color:var(--fg);font:inherit;font-size:15px;font-weight:600;text-align:left}
.an-mn button:active{background:var(--card2)}
@media (prefers-reduced-motion: reduce){#an-atualizar.buscando svg,.an-esq i{animation:none}.an-toast,.an-chev svg{transition:none}.an-volta{animation:none;outline:2px solid var(--acc)}.an-sp.an-volta{outline-offset:-2px}}
/* v7.8: mira do alvo: disco na cor do texto com a mira na cor do fundo; na foto fica no
   canto esquerdo (o direito é do sinal de risco). */
.an-mira{flex:none;display:inline-grid;place-items:center;width:17px;height:17px;border-radius:50%;background:var(--fg);color:var(--bg)}
.an-mira .mira{width:13px;height:13px}
.an-mira.na-foto{position:absolute;top:-5px;left:-5px;z-index:1;box-shadow:0 0 0 2px var(--card)}
.an-mo .an-mira.na-foto{background:var(--hold);color:var(--on-hold,var(--on-status));box-shadow:0 0 0 2px var(--card2)}
#diag-anuncios{white-space:pre-wrap;overflow-wrap:anywhere}
/* ===== Folhas Filtrar e Ordem ===== */
.folha .op.on{font-weight:700}
.folha .op.on::after{content:"  ✓"}
.an-fl{position:fixed;left:0;right:0;bottom:0;max-height:75vh;display:flex;flex-direction:column}
.an-fl-info{margin:0 16px 10px;font-size:13px;color:var(--sub)}
.an-fl-lista{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;margin:0 14px}
#af-p-item,#af-p-dar{flex:1;min-height:0;display:flex;flex-direction:column}
/* v8.30: os itens em grade de 2 (foto grande); marcado = borda verde e ✓. */
#an-fl-lista,#am-lista{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start}
.an-fl-op{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;min-height:132px;padding:10px 8px;border:1.5px solid var(--borda);border-radius:14px;background:var(--card);text-align:center;-webkit-tap-highlight-color:transparent}
.an-fl-op:active{background:var(--card2)}
.an-fl-op.on{border-color:var(--pos);background:color-mix(in srgb,var(--pos) 10%,var(--card))}
.an-fl-op .thumb{width:58px;height:58px;border-radius:12px}
.an-ftodos{display:grid;place-items:center;background:var(--card2);color:var(--sub);font-size:24px}
.an-fl-txt{min-width:0;max-width:100%;display:flex;flex-direction:column;align-items:center;gap:1px}
.an-fl-txt b{max-width:100%;font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-fl-txt span{font-size:11px;font-weight:700;color:var(--sub)}
#an-fl-lista .an-fl-op.on::after{content:"✓";position:absolute;top:7px;right:7px;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--pos);color:var(--on-status);font-size:12px;font-weight:900}
/* v6.20: "Itens para dar" (marcado = entra nas sugestões). */
#am-lista .an-fl-op:not(.on) .thumb{opacity:.5}
#am-lista .an-fl-op:not(.on) .an-fl-txt{color:var(--sub)}
.am-ck{position:absolute;top:7px;right:7px;display:grid;place-items:center;width:22px;height:22px;border:2px solid var(--borda);border-radius:50%;font-size:12px;font-weight:700;color:transparent}
#am-lista .an-fl-op.on .am-ck{background:var(--pos);border-color:var(--pos);color:var(--on-status)}
#af-modo{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:2px 14px 10px;padding:0;background:none!important;border:0!important;box-shadow:none!important}
#af-modo button{min-height:46px;border:1px solid var(--borda)!important;border-radius:12px!important;background:var(--card)!important;color:var(--sub)!important;font-size:13.5px;font-weight:800}
#af-modo button.on{background:var(--pos)!important;border-color:var(--pos)!important;color:var(--on-status)!important}
/* Folha Ordem: 3 blocos; o escolhido com borda verde. */
#ao-folha .op{min-height:52px;margin-bottom:6px;padding:0 14px;border:1px solid var(--borda);border-radius:14px;background:var(--card);text-align:left;font-size:15px;font-weight:700}
#ao-folha .op.on{border-color:var(--pos);color:var(--pos);font-weight:800}
/* ===== Tela "Alvos" (abaixo da tela do item, que abre por cima) e a busca =====
   O 1º grande (linha inteira), os outros 2 por linha; o último sozinho ocupa a linha
   inteira. Voltar e Adicionar juntos embaixo. */
#al-tela{z-index:44}
html.al-aberta,html.al-aberta body{overflow:hidden}
.al-cab{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.al-cab b{font-family:var(--f-titulo);font-style:var(--t-estilo);font-weight:var(--t-peso);font-size:26px;line-height:1.1}
.al-cab span{font-size:13px;color:var(--sub)}
.al-mo{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.al-l{position:relative;min-width:0;border:1px solid var(--borda);border-radius:16px;background:var(--card)}
.al-l.big,.al-l.lg{grid-column:span 2}
.al-ci{display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;min-height:44px;margin:0;padding:12px 8px 10px;border:0;background:none;color:inherit;font:inherit;text-align:center;-webkit-tap-highlight-color:transparent}
.al-l.big .al-ci,.al-l.lg .al-ci{flex-direction:row;gap:12px;padding:10px 48px 10px 12px;text-align:left}
.al-ci .thumb{display:block;width:70px;height:70px;border-radius:12px}
.al-ci .thumb.an-ini{display:grid}
.al-l.big .al-ci .thumb{width:84px;height:84px}
.al-ci .t{min-width:0;max-width:100%;display:flex;flex-direction:column;align-items:center;gap:4px}
.al-l.big .al-ci .t,.al-l.lg .al-ci .t{align-items:flex-start}
.al-ci .nm{max-width:100%;font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.al-ci .n{display:flex;gap:10px}
.al-ci .n>span{display:flex;flex-direction:column}
.al-ci .n i{font-style:normal;font-size:10px;font-weight:700;color:var(--sub)}
.al-ci .n b{font-size:12.5px;font-weight:800;font-variant-numeric:tabular-nums}
.al-ci .n b.r{color:var(--rap)}
.al-ci .n b.sem{color:var(--sub)}
.al-ci small{font-size:11px;font-weight:700;color:var(--sub)}
.al-x{position:absolute;top:2px;right:2px;width:44px;height:44px;border:0;border-radius:50%;background:none;font:inherit;font-size:16px;color:var(--sub);-webkit-tap-highlight-color:transparent}
.al-x:active{background:var(--card2)}
.al-mo .vazio{grid-column:1/-1;margin:0;padding:16px}
.al-pe{display:grid;grid-template-columns:1fr 1.4fr;gap:8px;max-width:640px;margin:0 auto}
.al-pe .ti-voltar,.al-pe .ti-acao{margin:0;min-height:52px}
#alb-fundo{z-index:46}
#alb-folha{z-index:47}
#alb-folha .an-ft .thumb{width:40px;height:40px;border-radius:10px}
.fb-num .r{color:var(--rap)}
`;
}

module.exports = { css };
