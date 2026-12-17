// Aba Anuncios: CSS. Parte de anuncios.js (v8.3.4).

function css() {
  return `
/* v6.13: topo em três linhas curtas (forma; chips Item e Ordem; status com ↻).
   v7.4: de volta ao desenho da v6.21. */
.an-topo{display:flex;flex-direction:column;gap:8px}
#an-forma button{flex:auto;white-space:nowrap;font-size:13px;padding:7px 4px}
#an-forma small{margin-left:4px;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums}
#an-forma small:empty{display:none}
.an-sel{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}
.an-status{display:flex;align-items:center;gap:10px}
.an-status .mais{flex:none;width:44px;height:44px;font-size:20px}
/* v7.9 (AN-1): a hora da busca, colada no ↻. */
.an-hora{flex:none;margin-right:-4px;font-size:12px;font-weight:700;color:var(--fg);white-space:nowrap}
/* v7.9 (AN-3): ícone S1 nos chips (v8.0.2: os chips moram na folha Filtrar). */
/* v7.9 (AN-2 / AN-4 / AN-6 / AN-8): palavras no cartão aberto, "Desmarcar" e "Ver mais". */
.an-rkw{color:var(--warn);font-weight:700;white-space:nowrap}
.an-sugw{display:inline-flex;align-items:center;margin-left:8px;height:20px;padding:0 8px;border:1px solid var(--borda);border-radius:999px;font-size:12px;font-weight:600;line-height:18px;letter-spacing:0;text-transform:none;color:var(--sub);vertical-align:1px}
.an-vermais{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:4px}
.an-vermais p{margin:0;font-size:12px;color:var(--sub)}
.an-vermais .btn{width:100%}
.an-pct[data-cor=muito] small,.an-of[data-cor=muito] .vd{font-weight:800}
.an-status .mais:disabled{opacity:.6}
.an-status .mais.buscando{animation:anGira .9s linear infinite}
@keyframes anGira{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.an-status .mais.buscando{animation:none}}
/* FX-2 (16/12): toast "Colinha copiada" e destaque leve do cartão ao voltar do Roblox. */
.an-toast{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));z-index:60;transform:translate(-50%,8px);padding:9px 16px;border-radius:999px;background:var(--card2);border:1px solid var(--borda);color:var(--fg);font-size:13px;font-weight:700;white-space:nowrap;box-shadow:0 6px 20px rgba(0,0,0,.45);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
.an-toast.on{opacity:1;transform:translate(-50%,0)}
.an-volta{animation:anVolta 2.4s ease-out}
@keyframes anVolta{0%,35%{box-shadow:0 0 0 2px var(--acc)}100%{box-shadow:0 0 0 2px transparent}}
@media (prefers-reduced-motion: reduce){.an-toast{transition:none}.an-volta{animation:none;outline:2px solid var(--acc)}}
/* v7.0 (protótipo B · Um por vez): fila em cima e um anúncio aberto embaixo.
   O anúncio aberto é um .an-grupo (os temas já pintam essa classe).
   v7.4: a aba Anúncios voltou à lista da v6.21; estas regras seguem para o
   anúncio aberto dentro do Plano ("Serve agora"). */
.an-um{display:flex;flex-direction:column;gap:10px}
.an-cab .j span .f-up,.an-cab .j span .f-down{font-weight:700}
.an-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 13px}
.an-cab .j{display:flex;flex-direction:column;gap:2px;min-width:0}
.an-cab .j b{font-size:15.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-cab .j span{font-size:12.5px;color:var(--sub)}
.an-cab .selo{flex:none;padding:3px 9px;font-size:12px;font-weight:800;white-space:nowrap}
.an-cena{min-width:0;display:flex;flex-direction:column;padding:10px 8px 40px;background:var(--card2)}
.an-cena.r{background:var(--heroi);color:var(--on-heroi)}
.an-cena .q{font-size:12.5px;font-weight:600;opacity:.85}
.an-cena .q b{display:block;font-size:28px;font-weight:800;letter-spacing:-.02em;line-height:1.1;opacity:1}
.an-cena.r .q{text-align:right}
/* v7.1: fotos grandes, sem sobreposição: 1 item ocupa o lado; 2 ou mais ficam
   em grade de 2 com linhas finas entre eles. Selinhos (value e vendas/dia) por
   cima da parte de cima da foto; o nome curto embaixo. */
.an-fts{display:flex;flex-wrap:wrap;justify-content:center;align-content:center;min-height:178px;margin-top:6px}
.an-fts:is(.n2,.n3,.n4){display:grid;grid-template-columns:1fr 1fr;align-content:start}
/* v7.4: presas em .an-fts (a lista da v6.21 também usa a classe .an-it). */
.an-fts .an-it{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;margin:0;padding:6px 5px 8px;border:0;background:none;color:inherit;font:inherit;-webkit-tap-highlight-color:transparent}
.an-fts.n1 .an-it{width:92%;max-width:180px}
.an-fts:is(.n2,.n3,.n4) .an-it:nth-child(odd){border-right:1px solid var(--heroi-linha,var(--borda))}
.an-fts:is(.n3,.n4) .an-it:nth-child(-n+2){border-bottom:1px solid var(--heroi-linha,var(--borda))}
.an-fts .an-it .an-foto{display:block;width:100%;aspect-ratio:1}
.an-fts .an-it .thumb{width:100%;height:100%}
.an-fts .an-it>small{max-width:100%;font-size:12px;font-weight:700;line-height:1.2;opacity:.92;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-sl{position:absolute;top:4px;left:3px;right:3px;z-index:2;display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px;pointer-events:none}
.an-sl span{padding:2px 6px;border-radius:999px;font-size:11px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.an-sl .vv{background:var(--folha);color:var(--acc-t);border:1px solid var(--card-borda)}
.an-sl .vd.pos{background:var(--pos-bg);color:var(--pos)}
.an-sl .vd.neg{background:var(--neg-bg);color:var(--neg)}
.an-sl .vd.esp{background:var(--card2);color:var(--sub)}
.an-sl .vd.cin{background:var(--card2);color:var(--fg)}
.an-fts .so-rbx{align-self:center;font-size:20px;font-weight:800}
.an-cena .rbx{margin-top:2px;font-size:12.5px;font-weight:700;text-align:center;opacity:.9}
.an-vs{position:absolute;left:50%;bottom:-28px;transform:translateX(-50%);z-index:2;display:flex;flex-direction:column;align-items:center;padding:6px 14px;border-radius:16px;background:var(--folha);border:2px solid var(--c);color:var(--c);font-size:27px;font-weight:800;letter-spacing:-.02em;line-height:1.05;white-space:nowrap}
.an-vs small{margin-top:2px;font-size:14px;font-weight:800;letter-spacing:0}
.an-corpo{display:flex;flex-direction:column;gap:12px;padding:40px 13px 14px}
.an-tb{display:flex;flex-direction:column}
.an-tb>div{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--borda)}
.an-tb>div:last-child{border-bottom:0}
.an-tb>div>span{font-size:11px;font-weight:700;color:var(--sub);text-align:center}
.an-tb b{min-width:0;font-size:14.5px;font-weight:700;line-height:1.3;overflow-wrap:anywhere}
.an-tb b:last-child{text-align:right}
.an-um .an-acoes .btn{padding:14px 8px;font-size:15px;font-weight:700}
.an-ftodos{display:grid;place-items:center;color:var(--sub);font-size:15px}
.folha .op.on{font-weight:700}
.folha .op.on::after{content:"  ✓"}
/* v7.7 (protótipo final: L3 + R4 + C1 + D3). Só variáveis do tema (o laranja
   do sinal de risco é o --warn), para valer nos 21 temas e na conta 2.
   Lista em três partes (Itens bons, Buscando…, Outros). */
#an-lista{display:flex;flex-direction:column;gap:10px}
#an-lista .an-mais{margin:0}
.an-parte{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-top:4px;padding:0 2px}
.an-parte h2{margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-size:19px;font-weight:var(--t-peso);letter-spacing:-.01em}
.an-parte span{font-size:12px;color:var(--sub);text-align:right}
.an-r4{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:13px 14px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.an-r4>span:first-child{flex:1;font-size:14px;font-weight:600;color:var(--sub)}
.an-r4[aria-expanded="true"] .an-chev{transform:rotate(90deg)}
.an-r4-l .an-it:first-child{border-top:1px solid var(--borda)}
/* Linha fechada L3: topo (jogador; etiqueta e tempo; a % e o veredito) e
   Dou | Recebo lado a lado, com o total no topo de cada lado. */
.an-lx{display:flex;flex-direction:column;gap:10px;width:100%;margin:0;padding:12px 14px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.an-lx:active,.an-it.aberto>.an-lx{background:var(--card2)}
.an-lx-top{display:flex;align-items:center;gap:10px}
.an-lx-q{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:4px}
.an-lx-q b{max-width:100%;font-size:15px;font-weight:700;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-lx-s{display:flex;align-items:center;gap:6px}
.an-l3{display:grid;grid-template-columns:1fr 1fr;border-radius:10px;overflow:hidden}
.an-l3-c{display:flex;flex-direction:column;gap:7px;min-width:0;padding:7px 7px 8px}
.an-l3-c.rec{background:var(--rec-bg)}
.an-l3-c.dou{background:var(--dou-bg)}
.an-l3-c.rec{border-left:1px solid var(--borda)}
.an-l3-c.sug{outline:1.5px dashed var(--borda);outline-offset:-1.5px}
.an-l3-h{display:flex;align-items:baseline;justify-content:space-between;gap:6px}
.an-l3-h small{font-size:12px;font-weight:700;color:var(--sub)}
.an-l3-h b{font-size:16px;font-weight:800;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.an-l3-f{display:flex;flex-wrap:wrap;gap:3px}
.an-l3-it{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.an-ft{position:relative;flex:none;display:block}
.an-l3 .an-ft .thumb{width:34px;height:34px;border-radius:8px}
.an-rbx2{display:grid;place-items:center;color:var(--pos);font-size:12px;font-weight:800}
.an-rbx2 .rbx{width:20px;height:20px;vertical-align:0}
/* Sinal de risco: ↑ (Dou: Best acima do RAP) e ↓ (Recebo: value bem acima). */
.an-rk{position:absolute;top:-4px;right:-4px;z-index:1;width:15px;height:15px;border-radius:50%;background:var(--warn);color:var(--on-status);font-style:normal;font-size:10px;font-weight:800;line-height:15px;text-align:center;box-shadow:0 0 0 2px var(--card)}
/* Giro embaixo da foto: verde, cinza ou vermelho pela régua; "…" buscando. */
.an-gv{display:inline-block;padding:1px 2px;border-radius:5px;font-size:11px;font-weight:700;line-height:1.3;letter-spacing:-.03em;white-space:nowrap;font-variant-numeric:tabular-nums;background:var(--card2);color:var(--sub)}
.an-gv.pos{background:var(--pos-bg);color:var(--pos)}
.an-gv.neg{background:var(--neg-bg);color:var(--neg)}
.an-gv.cin{color:var(--fg)}
.an-gt.pos{color:var(--pos)}.an-gt.neg{color:var(--neg)}.an-gt.cin{color:var(--fg)}
/* Cartão aberto C1 + D3: um item por linha, a caixa da Abertura e "Abrir trade". */
.an-cd{display:flex;flex-direction:column;gap:12px;padding:4px 14px 14px;background:var(--card2)}
.an-cl{border-radius:14px;overflow:hidden;background:var(--card)}
.an-cl-h{padding:9px 12px 5px;font-size:11px;font-weight:700;color:var(--sub)}
.an-ci{display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:8px 12px;border:0;background:none;color:inherit;font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
button.an-ci:active{background:var(--card2)}
.an-ci+.an-ci{border-top:1px solid var(--borda)}
.an-ci .an-ft .thumb{width:34px;height:34px;border-radius:8px}
.an-ci .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.an-ci .nm{font-size:13.5px;font-weight:700;line-height:1.2;overflow-wrap:anywhere}
.an-ci .t small{font-size:11.5px;font-weight:600;line-height:1.3;color:var(--sub)}
.an-ci .n{flex:none;display:flex;gap:8px}
.an-ci .n>span{display:flex;flex-direction:column;align-items:flex-end;gap:1px;min-width:40px}
.an-ci .n i{font-style:normal;font-size:11px;font-weight:700;color:var(--sub)}
.an-ci .n b{font-size:13px;font-weight:800;line-height:1.1;white-space:nowrap;font-variant-numeric:tabular-nums}
.an-ci .n b.r{color:var(--rap)}
.an-ci .n b.sem{color:var(--sub)}
.an-of{display:flex;flex-direction:column;gap:3px;padding:10px 12px;border-radius:14px;background:var(--card)}
.an-of small{font-size:11px;font-weight:700;color:var(--sub)}
.an-of .l{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.an-of b{font-size:22px;font-weight:800;line-height:1.1;letter-spacing:-.01em;color:var(--c)}
.an-of em{font-style:normal;font-size:13px;font-weight:700;color:var(--c)}
.an-of .vd{font-size:12.5px;font-weight:600;color:var(--c)}
.an-trade{display:block;padding:13px 16px;font-size:15px;font-weight:700;text-align:center;text-decoration:none}

.an-grupo{display:flex;flex-direction:column;border-radius:18px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.an-grupo{-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
.an-it+.an-it{border-top:1px solid var(--borda)}
.an-soltos{display:flex;flex-direction:column;gap:12px}
/* v7.7: as regras da linha e do cartão antigos (.an-linha, .an-det, .an-lado,
   .an-i, .an-tot, .dg-caixa...) saíram; as que ficaram aqui o Plano também usa. */
.an-tempo{flex:none;font-size:12px;color:var(--sub)}
.an-etq{flex:none;padding:2px 7px;border-radius:6px;font-size:11px;font-weight:700;letter-spacing:.02em;background:var(--card2);color:var(--sub)}
.an-etq.seus{background:var(--dou-bg);color:var(--acc-t)}
.an-l2{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.an-grp{display:flex;align-items:center;gap:3px;padding:3px;border-radius:9px}
.an-grp.rec{background:var(--rec-bg)}
.an-grp.dou{background:var(--dou-bg)}
.an-grp.sug{outline:1.5px dashed var(--borda);outline-offset:-1.5px}
.an-grp .thumb{width:24px;height:24px;border-radius:6px}
.an-rbx{padding:0 4px;font-size:11px;font-weight:700;color:var(--pos)}
.an-tr{font-size:13px;color:var(--sub)}
.an-pct{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:3px;text-align:right}
.an-pct b{font-size:20px;font-weight:700;line-height:1;letter-spacing:-.01em;color:var(--c)}
.an-pct small{font-size:11px;font-weight:600;color:var(--c);white-space:nowrap}
/* v7.9.4 (T3): no topo da linha, à direita só o %; o veredito vira faixa de largura total acima do Dou/Recebo. */
.an-lx-s{flex-wrap:wrap;gap:4px 8px}
.an-lx-s .an-tempo{flex:0 1 auto}
.an-vband{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;background:color-mix(in srgb,var(--c) 15%,transparent);color:var(--c);font-size:13px;font-weight:800}
.an-vband svg{width:16px;height:16px;flex:none;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
/* v7.9.4 (P2): bonequinhos antes de "N pessoas" (não herdam o corte "…" do nome). */
.an-lx-n .an-pn{display:inline-flex;align-items:center;gap:7px;min-width:0;max-width:100%}
.an-lx-n .an-pn>b{min-width:0}
.an-av{display:inline-flex;flex:none;padding-left:7px}
.an-av svg{width:20px;height:20px;margin-left:-7px;border-radius:50%;box-shadow:0 0 0 2px var(--card)}
.an-it.aberto .an-av svg{box-shadow:0 0 0 2px var(--card2)}
/* v7.9.4 (G1): itens do grupo aberto, com foto maior. */
.an-gi .an-ci .an-ft .thumb{width:40px;height:40px;border-radius:10px}
.an-chev{flex:none;color:var(--sub);font-size:20px;line-height:1;transition:transform .15s}
.an-it.aberto .an-chev{transform:rotate(90deg)}

.an-nota{margin:0;font-size:13px;color:var(--sub)}
.an-aviso{margin:0;padding:8px 10px;border-radius:10px;background:var(--card);font-size:13px;color:var(--sub)}
.an-aviso b{color:var(--fg)}
.an-cd .an-aviso{background:none;border:1px solid var(--borda);border-radius:10px;padding:10px 12px}
.an-acoes{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.an-acoes .btn{display:flex;align-items:center;justify-content:center;padding:0 8px;font-size:var(--fs-2);text-align:center;text-decoration:none}
.an-mais{margin:8px 0 0;font-size:13px;color:var(--sub)}
/* v6.16: degraus (abertura + teto/mínimo). v7.7: só o Plano mostra o 2º degrau. */
.an-pct b{white-space:nowrap}
.dg-dica{margin:0;font-size:12px;color:var(--sub)}

.an-fl{position:fixed;left:0;right:0;bottom:0;max-height:75vh;display:flex;flex-direction:column;border-radius:18px 18px 0 0;background:var(--bg);box-shadow:0 -6px 24px rgba(0,0,0,.25);padding-bottom:max(12px,env(safe-area-inset-bottom))}
.an-fl-topo{display:flex;justify-content:space-between;align-items:center;padding:14px 16px 8px}
.an-fl-topo b{font-size:var(--fs-5);font-weight:700}
.an-fl-topo button{border:0;background:none;min-width:44px;min-height:44px;padding:4px 0;font-size:16px;font-weight:600;color:var(--acc-t)}
.an-fl-info{margin:0 16px 10px;font-size:13px;color:var(--sub)}
.an-fl-lista{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;margin:0 16px;border-radius:16px;background:var(--card)}
.an-fl-op{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:10px 12px;border:0;border-bottom:1px solid var(--borda);background:none;text-align:left;-webkit-tap-highlight-color:transparent}
.an-fl-op:last-child{border-bottom:0}
#an-fl-lista .an-fl-op.on::after{content:"✓";flex:none;font-size:16px;font-weight:700;color:var(--fg)}
.an-fl-op:active{background:var(--card2)}
.an-fl-op.on{background:var(--dou-bg)}
.an-fl-op .thumb{width:38px;height:38px;border-radius:10px}
.an-fl-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.an-fl-txt b{font-size:15px;font-weight:600;overflow-wrap:anywhere}
.an-fl-txt span{font-size:12px;color:var(--sub)}
/* v6.20: folha "Meus itens" (marcado = entra nas sugestões). */
#am-lista .an-fl-op:not(.on) .thumb{opacity:.5}
#am-lista .an-fl-op:not(.on) .an-fl-txt{color:var(--sub)}
.am-ck{flex:none;display:grid;place-items:center;width:24px;height:24px;border:2px solid var(--borda);border-radius:50%;font-size:13px;font-weight:700;color:transparent}
#am-lista .an-fl-op.on .am-ck{background:var(--acc-fundo);border-color:var(--acc);color:var(--on-acc)}
#diag-anuncios{white-space:pre-wrap;overflow-wrap:anywhere}
/* v7.8 (protótipo A2 + G1 + M3 + T1). Só variáveis do tema.
   Mira (alvo): disco na cor do texto com a mira na cor do fundo; na foto fica no
   canto esquerdo (o direito é do sinal de risco). */
.an-mira{flex:none;display:inline-grid;place-items:center;width:17px;height:17px;border-radius:50%;background:var(--fg);color:var(--bg)}
.an-mira .mira{width:13px;height:13px}
.an-mira.na-foto{position:absolute;top:-5px;left:-5px;z-index:1;box-shadow:0 0 0 2px var(--card)}
.an-mira.no-titulo{width:21px;height:21px;margin-right:7px;vertical-align:-3px}
.an-mira.no-titulo .mira{width:16px;height:16px}
.an-lx-n{display:flex;align-items:center;gap:6px;max-width:100%;min-width:0}
.an-lx-n b{min-width:0}
/* v8.24: selo de Alvo ao lado do nome e a conta do alvo (Robux a colocar). */
.an-selo-alvo{flex:none;display:inline-flex;align-items:center;height:20px;padding:0 8px;border:0;border-radius:999px;background:var(--rap);color:var(--on-acc);font-size:12px;font-weight:700;line-height:18px;white-space:nowrap}
.an-alvo-nota{display:block;margin:8px 0 0;font-size:12.5px;font-weight:700;line-height:1.35;text-align:left;color:var(--rap)}
.an-cd .an-alvo-nota{margin:0}
/* "já abri": selo ao lado do nome; a linha fica apagada e desce para o fim da parte. */
.an-ja{flex:none;display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:999px;border:1px solid var(--borda);font-size:12px;font-weight:600;line-height:18px;color:var(--sub);white-space:nowrap}
.an-it.ja:not(.aberto)>.an-lx img,.an-it.ja:not(.aberto)>.an-lx .thumb{opacity:.5}
.an-it.ja:not(.aberto)>.an-lx .an-nm,.an-it.ja:not(.aberto)>.an-lx b{color:var(--sub)}
/* G1: sublista do grupo (uma linha por pessoa, com o próprio "Abrir trade"). */
.an-sp{display:flex;align-items:center;gap:10px;padding:10px 12px}
.an-sp+.an-sp{border-top:1px solid var(--borda)}
.an-sp .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.an-sp .t b{font-size:14.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-sp .t small{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:var(--sub)}
.an-trade.an-mini{flex:none;min-height:44px;padding:8px 14px;font-size:13px}
/* v8.10.1 (A2/E2): pessoa já aberta. Nome e hora apagados; o botão vira "✓ Aberta" só
   com contorno fino cinza (mesma altura, 44 px) e o toque abre o mini-menu. */
.an-sp.an-ab .t b{color:var(--sub)}
.an-trade.an-feito{min-height:44px;background:none!important;background-image:none!important;box-shadow:none!important;text-shadow:none;border:1px solid var(--sub);color:var(--sub);text-transform:none;letter-spacing:0;font-style:normal;cursor:pointer}
.an-trade.an-feito i{font-style:normal}
.an-trade.an-feito:not(.an-mini){display:block;width:100%}
.an-trade.an-feito.an-mini{min-width:112px}
.an-mn{position:fixed;z-index:70;width:190px;padding:4px;border:1px solid var(--borda);border-radius:14px;background:var(--card);box-shadow:0 8px 24px rgba(0,0,0,.45)}
.an-mn button{display:block;width:100%;min-height:46px;margin:0;padding:0 14px;border:0;border-radius:10px;background:none;color:var(--fg);font:inherit;font-size:15px;font-weight:600;letter-spacing:0;text-transform:none;text-align:left;-webkit-tap-highlight-color:transparent}
.an-mn button+button{border-top:1px solid var(--borda);border-radius:0 0 10px 10px}
.an-mn .an-mn-a{color:var(--acc-t);border-radius:10px 10px 0 0}
/* M2: tela "Alvos" (abaixo da tela do item, que abre por cima) e a busca. */
#al-tela{z-index:44}
html.al-aberta,html.al-aberta body{overflow:hidden}
.al-cab{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.al-cab b{font-family:var(--f-titulo);font-style:var(--t-estilo);font-weight:var(--t-peso);font-size:23px;line-height:1.1}
.al-cab span{font-size:13px;color:var(--sub)}
.al-l{display:flex;align-items:center}
.al-l+.al-l{border-top:1px solid var(--borda)}
.al-l .an-ci{flex:1;min-width:0}
.al-x{flex:none;width:44px;height:44px;margin-right:4px;border:0;border-radius:50%;background:none;font:inherit;font-size:16px;color:var(--sub);-webkit-tap-highlight-color:transparent}
.al-x:active{background:var(--card2)}
#al-lista .vazio{margin:0;padding:16px}
#alb-fundo{z-index:46}
#alb-folha{z-index:47}
#alb-folha .an-ft .thumb{width:40px;height:40px;border-radius:10px}
.fb-num .r{color:var(--rap)}
/* ===== v8.0 (G1): Anúncios ===== */
/* Forma (Todos / Seu upgrade / Seu downgrade). v8.0.2 (H3): segmentos iguais
   numa caixa; o ativo fica cheio (texto sobre --fg). A moldura dos temas sai. */
#an-forma{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;padding:3px;background:var(--card)!important;border:1px solid var(--borda)!important;border-radius:10px!important;box-shadow:none!important;clip-path:none!important}
#an-forma::before,#an-forma::after,#an-forma button::before,#an-forma button::after{content:none!important}
#an-forma button{min-width:0;min-height:44px;padding:7px 2px;border:0!important;border-radius:7px!important;background:none!important;box-shadow:none!important;clip-path:none!important;animation:none!important;color:var(--sub)!important;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#an-forma button.on{background:var(--fg)!important;color:var(--bg)!important}
/* v8.0.2 (H3): linha de cima (conta, hora, total, ↻) e linha Ordem + Filtrar. */
#an-conta-slot{flex:1 1 auto;min-width:0;display:flex}
.an-st-txt{flex:0 1 auto;min-width:0;display:flex;flex-direction:column;align-items:flex-end;text-align:right;line-height:1.25}
.an-st-txt .an-hora{margin:0;font-size:12px}
.an-info{font-size:11px;color:var(--sub)}
.an-sel{flex-wrap:nowrap;justify-content:space-between;gap:10px}
.an-ord,.an-filtrar{display:inline-flex;align-items:center;gap:5px;min-width:0;padding:4px 0;border:0;background:none;color:var(--fg);font:inherit;font-size:13px;-webkit-tap-highlight-color:transparent}
.an-ord{flex:none}
/* v8.8.0: toque de no mínimo 44 px. */
.an-ord,.an-filtrar{min-height:44px}
.an-ord .r,.an-filtrar .r{color:var(--sub)}
.an-ord .v,.an-filtrar .v{font-size:11px;color:var(--sub)}
.an-filtrar{flex:0 1 auto;padding:5px 10px;border:1px solid var(--borda);border-radius:999px;background:var(--card)}
.an-filtrar b{flex:none;font-weight:700}
.an-filtrar .t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--sub)}
.an-filtrar.on{border-color:var(--fg)}
.an-filtrar.on .t{color:var(--fg);font-weight:600}
#af-modo{margin:2px 16px 10px}
#af-modo button{min-height:44px}
#af-p-item,#af-p-dar{flex:1;min-height:0;display:flex;flex-direction:column}
/* Cada anúncio é uma peça (.an-grupo + degrau); o vão entre elas é de 12px. */
#an-lista{gap:12px}
.an-parte{margin-top:12px;margin-bottom:-4px;justify-content:flex-start;padding:0 4px}
#an-lista>.an-parte:first-child{margin-top:0}
.an-parte h2{font-size:19px}
.an-parte span{font-size:13px;text-align:left}
/* v8.26.4 (AN-R1): esqueleto enquanto busca os anúncios. */
.an-esq{height:148px;padding:14px;gap:10px}
.an-esq i{display:block;height:12px;border-radius:6px;background:var(--card2);animation:anEsq 1.4s ease-in-out infinite}
.an-esq i:nth-child(1){width:60%}
.an-esq i:nth-child(2){width:35%}
.an-esq i:nth-child(3){width:100%;height:56px}
@keyframes anEsq{50%{opacity:.5}}
@media (prefers-reduced-motion: reduce){.an-esq i{animation:none}}
.an-lx{gap:0;padding:12px 14px}
.an-lx:active,.an-it.aberto>.an-lx{background:none}
/* v8.0.1 (T1): o topo numa linha só: nome (encolhe, com "…"), etiqueta, tempo e a seta. */
.an-lx-top{gap:8px;min-width:0}
.an-lx-q{flex-direction:row;align-items:center;flex-wrap:nowrap;gap:8px;min-width:0}
.an-lx-n{flex:1 1 auto;min-width:0;overflow:hidden}
.an-lx-n>b,.an-lx-n .an-pn>b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-lx-n .an-pn{min-width:0;overflow:hidden}
.an-lx-q b{font-size:15px;font-weight:600}
.an-lx-s{flex:none;flex-wrap:nowrap;gap:8px}
.an-lx-s .an-tempo{flex:none;white-space:nowrap}
.an-etq,.an-etq.seus{flex:none;display:inline-flex;align-items:center;height:20px;padding:0 8px;border:1px solid var(--borda);border-radius:999px;background:none;color:var(--sub);font-size:12px;font-weight:600;line-height:18px;letter-spacing:0;white-space:nowrap}/* A % grifada na cor do veredito, e o veredito escrito ao lado. */
.an-g1{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin:7px 0 10px}
.an-g1 .an-pct{display:inline;font-size:26px}
.an-g1 .an-pct b{font-size:inherit;font-weight:800;color:var(--mk-fg)}
.an-vd{font-size:14px;font-weight:700;color:var(--c)}
/* Dou | Recebo: sem fundo colorido, separados por uma linha fina. */
.an-l3{gap:12px;border-radius:0;overflow:visible}
.an-l3-c,.an-l3-c.rec,.an-l3-c.dou{padding:0;background:none}
.an-l3-c.rec{padding-left:12px;border-left:1px solid var(--borda)}
.an-l3-c.sug{outline-offset:3px}
.an-l3-h{justify-content:flex-start;gap:6px}
.an-l3-h b{font-size:14px;font-family:var(--f-ui);font-stretch:100%;font-weight:700}
.an-l3-f{gap:8px}
.an-gv,.an-gv.pos,.an-gv.neg{padding:0;background:none;font-size:12px;letter-spacing:0}
[data-tema=oled] .an-l3-c.rec,[data-tema=oled] .an-cl{border-color:color-mix(in srgb,var(--sub) 35%,transparent)}
/* Cartão aberto: a Oferta em cima, com a % grande grifada. */
.an-cd{gap:12px;padding:2px 14px 16px;background:none;border-top:1px solid var(--borda)}
.an-of{gap:10px;padding:14px 0 2px;border-radius:0;background:none}
.an-of-p{font-size:52px}
.an-of-p{line-height:1}
.an-of-p b{font-size:inherit;line-height:1.05;color:var(--mk-fg)}
.an-of-f{margin:0;font-size:16px;line-height:1.4;color:var(--fg)}
.an-of-f .vd{color:var(--c);font-weight:800}
/* Alvo que ainda não alcança: o veredito é o título; a % fica pequena e neutra. */
.an-g1.an-longe{flex-direction:column;align-items:flex-start;gap:2px}
.an-longe .an-lg-t,.an-of.an-longe .an-lg-t{font-size:19px;font-weight:800;line-height:1.2;letter-spacing:0;color:var(--fg)}
.an-of.an-longe .an-lg-t{font-size:24px}
.an-longe .an-lg-p{margin:0;font-size:13px;font-weight:600;line-height:1.35;color:var(--sub)}
.an-of.an-longe{gap:4px}
.an-cl{background:none;border:1px solid var(--borda);border-radius:10px}
.an-cl-h{padding:9px 12px 4px;color:var(--sub)}
.an-trade{padding:16px;font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:17px}
.an-trade.an-mini{min-height:44px;padding:8px 14px;font-size:13px}
/* v8.28.1: "Fechar" no fim do cartão aberto (secundário, abaixo do Abrir trade). */
.an-fechar{display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;padding:0 16px;font:inherit;font-size:15px;font-weight:700;-webkit-tap-highlight-color:transparent}
.an-vermais p{font-size:12.5px}
/* v8.16 (protótipo T2): mini-tabela de totais acima da %: Value e RAP, colunas Dou e Recebo. */
.an-tt{--tt-dou:rgba(208,220,208,.06);--tt-rec:rgba(143,224,184,.08);--tt-trac:rgba(140,255,100,.38);display:grid;grid-template-columns:52px minmax(0,1fr) minmax(0,1fr);border-radius:10px;overflow:hidden;background:var(--card);font-variant-numeric:tabular-nums}
[data-tema=oled] .an-tt{--tt-dou:#111116;--tt-rec:#0c1712;--tt-trac:#4a4a52}
.an-tt>*{box-sizing:border-box}
.an-tt .rt{padding:2px 0 2px 10px;font-size:11px;font-weight:700;color:var(--sub)}
.an-tt .ch{padding:6px 10px 3px;font-size:11px;font-weight:700;color:var(--sub);text-align:right}
.an-tt .ch.d,.an-tt b.d{background:var(--tt-dou)}
.an-tt .ch.r,.an-tt b.r2{background:var(--tt-rec);border-left:1px solid var(--borda)}
.an-tt b.r2.rp,.an-tt b.d.rp{padding-bottom:7px}
.an-tt.sug .ch.d{outline:1.5px dashed var(--tt-trac);outline-offset:-1.5px}
.an-tt b{padding:2px 10px;font-size:13.5px;font-weight:800;text-align:right;white-space:nowrap}
.an-tt b.rp{padding-bottom:7px;font-size:13px;font-weight:700;color:var(--rap)}
.an-tt .rt.rp{padding-bottom:7px}
/* ===== v8.30: protótipo P2 "Mosaico" (mosaico-anuncios.html). Só tokens do tema
   (verde --pos = ganho, rosa --neg = pago, lilás --hold = alvo/Robux), vale no
   Dark Aero e no OLED. As regras antigas acima ficam para a Ajuda (exemplos). */
#aba-anuncios{gap:12px}
.an-topo{gap:12px}
/* Status em bloco: hora + total à esquerda, ↻ à direita. */
.an-status{gap:10px;min-height:60px;padding:8px 8px 8px 14px;border-radius:16px;background:var(--card);border:1px solid var(--borda)}
#an-conta-slot{display:none}
.an-st-txt{flex:1 1 auto;align-items:flex-start;gap:2px;text-align:left}
.an-st-txt .an-hora{font-size:13px;font-weight:800;color:var(--fg)}
.an-info{font-size:11.5px;font-weight:600;line-height:1.3}
/* Forma em 3 blocos: número grande em cima, nome embaixo; o ativo inteiro verde. */
#an-forma{gap:8px;padding:0;background:none!important;border:0!important;border-radius:0!important}
#an-forma button{display:flex;flex-direction:column-reverse;justify-content:space-between;align-items:flex-start;height:76px;padding:10px 12px;border:1px solid var(--borda)!important;border-radius:16px!important;background:var(--card)!important;color:var(--sub)!important;font-size:13px;font-weight:700;text-align:left}
#an-forma small,#an-forma small:empty{display:block;margin:0;font-family:var(--f-grifo,inherit);font-stretch:112%;font-size:26px;font-weight:800;line-height:1;letter-spacing:-.01em;color:var(--fg)}
#an-forma small:empty::before{content:"…"}
#an-forma button.on{background:var(--pos)!important;border-color:var(--pos)!important;color:var(--on-status)!important}
#an-forma button.on small{color:var(--on-status)}
/* Ordem e Filtrar em blocos (ícone redondo, rótulo pequeno e o valor). */
.an-sel{display:grid;grid-template-columns:1fr 1.2fr;gap:8px}
.an-ord,.an-filtrar{display:flex;align-items:center;gap:9px;min-width:0;min-height:52px;padding:6px 12px;border:1px solid var(--borda);border-radius:14px;background:var(--card);color:var(--fg);text-align:left}
.an-sb-ic{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--card2);color:var(--fg)}
.an-sb-ic svg{width:16px;height:16px}
.an-sb-t{flex:1;min-width:0;display:flex;flex-direction:column}
.an-sb-t small{font-size:11px;font-weight:700;color:var(--sub)}
.an-sb-t b,.an-filtrar .an-sb-t b.t{font-size:13.5px;font-weight:800;color:var(--fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-sb-t .v{font-size:11px;color:var(--sub)}
.an-filtrar.on{border-color:var(--rap)}
.an-filtrar.on .an-sb-ic{background:var(--rap);color:var(--on-status)}
/* Títulos das partes com o ícone redondo colorido. */
.an-parte{align-items:center;gap:9px;margin-top:6px;margin-bottom:-2px}
.an-parte .an-pic{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;color:var(--on-status)}
.an-pic svg{width:60%;height:60%;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.an-pic svg .ch{fill:currentColor;stroke:none}
.an-pic.alvos{background:var(--hold)}.an-pic.pedem{background:var(--rap)}.an-pic.bons{background:var(--pos)}.an-pic.busca{background:var(--sub)}.an-pic.outros{background:var(--neg)}
.an-parte>span:last-child{margin-left:auto;text-align:right}
/* Cartão: peça com borda e 7px de respiro; o topo numa linha de 44px. */
.an-grupo{border-radius:22px;padding:7px;border:1px solid var(--borda)}
.an-grupo.an-esq{padding:14px}
.an-lx{padding:0}
.an-lx-top{min-height:44px;padding:0 2px 6px 8px}
.an-chev{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--card2);font-size:17px;font-weight:800}
.an-r4{min-height:52px;padding:0 10px;font-weight:800}
.an-r4 .an-chev{transform:none}
.an-etq.e-up{background:var(--neg);border-color:var(--neg);color:var(--on-status);font-weight:800}
.an-etq.e-down{background:var(--pos);border-color:var(--pos);color:var(--on-status);font-weight:800}
.an-etq.e-side{background:var(--card2);border-color:var(--card2);color:var(--fg)}
.an-etq.sug{border:1.5px dashed var(--sub);color:var(--fg);font-weight:800}
.an-selo-alvo{background:var(--hold);color:var(--on-hold,var(--on-status));font-weight:800}
.an-alvo-nota,.an-lx .an-alvo-nota{color:var(--hold)}
.an-lx .an-alvo-nota{margin:8px 6px 2px}
.an-velho{display:block;margin:0 8px 8px;font-size:12px;font-weight:700;color:var(--warn)}
/* Mosaico da linha fechada: Dou grande à esquerda, Recebo e o bloco da % à direita. */
.an-mo{display:grid;grid-template-columns:1.25fr 1fr;grid-template-rows:auto 66px;gap:6px;grid-template-areas:"dou rec" "dou gan"}
.an-mo.so-gan{grid-template-columns:1fr;grid-template-rows:66px;grid-template-areas:"gan"}
.an-mo-l{position:relative;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px 8px 8px;border-radius:14px;background:var(--card2);text-align:center}
.an-mo-l.dou{grid-area:dou}
.an-mo-l.rec{grid-area:rec;background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2)}
.an-mo-l.sug{background:none;outline:1.5px dashed var(--sub);outline-offset:-1.5px}
.an-mo-q{position:absolute;top:8px;left:10px;font-size:11px;font-weight:700;color:var(--sub);white-space:nowrap}
.an-mo-t{position:absolute;top:7px;right:9px;font-size:13px;font-weight:800;font-variant-numeric:tabular-nums}
.an-mo-f{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}
.an-mo-l.n3 .an-mo-f{display:grid;grid-template-columns:repeat(2,auto)}
.an-mo-it{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:44px}
.an-mo .an-ft .thumb{width:46px;height:46px;border-radius:10px}
.an-mo-l.n1 .an-ft .thumb{width:84px;height:84px;border-radius:14px}
.an-mo-l.rec.n1 .an-ft .thumb{width:62px;height:62px}
.an-mo-l.n2 .an-ft .thumb{width:56px;height:56px}
.an-mo-l.rec.n2 .an-ft .thumb{width:50px;height:50px}
.an-mo .an-rbx2{background:var(--card);color:var(--pos)}
.an-mo .an-gv{padding:1px 6px;border-radius:6px;background:var(--card);color:var(--sub);font-size:11px;font-weight:800}
.an-mo .an-gv.pos{background:var(--pos);color:var(--on-status)}
.an-mo .an-gv.neg{background:var(--neg);color:var(--on-status)}
.an-mo .an-gv.cin{color:var(--fg)}
.an-mo .an-rk{width:18px;height:18px;font-size:11px;line-height:18px;box-shadow:0 0 0 2px var(--card2)}
.an-mo .an-mira.na-foto{background:var(--hold);color:var(--on-hold,var(--on-status));box-shadow:0 0 0 2px var(--card2)}
.an-mo-nm{max-width:100%;margin-top:4px;font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-mo-mais{display:inline-flex;align-items:center;gap:4px;margin-top:6px;padding:3px 8px;border-radius:8px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:12px;font-weight:800;font-variant-numeric:tabular-nums}
.an-mo-mais .rbx{width:12px;height:12px}
/* Bloco da %: verde ganho, rosa pago/perco, neutro igual; tracejado "Ainda não alcança". */
.an-gan{grid-area:gan;display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;padding:0 12px;border-radius:14px;background:var(--pos);color:var(--on-status)}
.an-gan.pago{background:var(--neg)}
.an-gan.zero{background:var(--card2);color:var(--fg)}
.an-gan.longe{flex-direction:column;align-items:flex-start;justify-content:center;gap:2px;background:none;outline:1.5px dashed var(--sub);outline-offset:-1.5px;color:var(--fg)}
.an-gan-n{font-stretch:112%;font-size:24px;white-space:nowrap}
.an-gan-v{min-width:0;font-size:12.5px;font-weight:800;line-height:1.15;text-align:right}
.an-gan-v small{display:block;font-size:10.5px;font-weight:800;opacity:.75}
.an-gan.longe .an-lg-t{font-size:15px;font-weight:800;line-height:1.2;color:var(--fg)}
.an-gan.longe .an-lg-p{font-size:11.5px;font-weight:600;line-height:1.3;color:var(--sub)}
/* Cartão aberto: bloco grande da % ao lado dos totais; listas em blocos. */
.an-cd{gap:6px;padding:0;border-top:0;background:none}
.an-big{display:grid;grid-template-columns:1.25fr 1fr;gap:6px}
.an-gan.grande{flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;min-height:104px;padding:12px 14px}
.an-gan.grande .an-gan-n{font-size:36px}
.an-gan.grande .an-gan-v{font-size:13px;text-align:left}
.an-tt2{display:grid;grid-template-rows:1fr 1fr;gap:6px;min-width:0}
.an-tc{display:flex;flex-direction:column;justify-content:center;min-width:0;padding:6px 10px;border-radius:14px;background:var(--card2)}
.an-tc small{font-size:10.5px;font-weight:700;color:var(--sub)}
.an-tc div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 6px;font-size:13.5px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.an-tc i{margin-right:3px;font-style:normal;font-size:10.5px;font-weight:800;color:var(--sub)}
.an-tc.rp div{color:var(--rap)}
.an-tt2.sug .an-tc span:first-child{text-decoration:underline dashed var(--sub);text-underline-offset:3px}
.an-cd .an-aviso{border:1.5px dashed var(--borda);border-radius:14px}
.an-cl,.an-cd .an-cl{border:0;border-radius:14px;background:var(--card2)}
.an-cl.sug{background:none;outline:1.5px dashed var(--sub);outline-offset:-1.5px}
.an-cl-h{display:flex;align-items:center;gap:8px;padding:10px 12px 4px;font-size:12px;font-weight:800}
.an-cl-h .an-sugw{margin-left:0}
.an-cd .an-ci{min-height:64px}
.an-cd .an-ci .an-ft{display:grid;place-items:center;width:52px;height:52px;border-radius:12px;background:var(--card)}
.an-cd .an-ci .an-ft .thumb{width:44px;height:44px;border-radius:10px}
.an-cd .an-ci .nm{font-weight:800}
.an-cd .an-ci .n b{font-weight:800}
.an-cd .an-trade:not(.an-mini){min-height:54px;border-radius:14px}
.an-cd .an-fechar{min-height:48px;border-radius:14px}
.an-sp{min-height:60px}
.an-sp .t b{font-weight:800}
.an-trade.an-mini{border-radius:12px}
/* Folha Filtrar: os itens em grade de 2 (foto grande); marcado = borda verde e ✓. */
.an-fl{border-radius:24px 24px 0 0}
.an-fl-lista{margin:0 14px}
#an-fl-lista,#am-lista{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start;background:none;border-radius:0}
#an-fl-lista .an-fl-op,#am-lista .an-fl-op{position:relative;flex-direction:column;justify-content:center;gap:4px;min-height:132px;padding:10px 8px;border:1.5px solid var(--borda);border-radius:14px;background:var(--card);text-align:center}
#an-fl-lista .an-fl-op .thumb,#am-lista .an-fl-op .thumb{width:58px;height:58px;border-radius:12px}
#an-fl-lista .an-fl-txt,#am-lista .an-fl-txt{flex:none;align-items:center;max-width:100%}
#an-fl-lista .an-fl-txt b,#am-lista .an-fl-txt b{max-width:100%;font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#an-fl-lista .an-fl-txt span,#am-lista .an-fl-txt span{font-size:11px;font-weight:700}
#an-fl-lista .an-fl-op.on,#am-lista .an-fl-op.on{border-color:var(--pos);background:color-mix(in srgb,var(--pos) 10%,var(--card))}
#an-fl-lista .an-fl-op.on::after{position:absolute;top:7px;right:7px;display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--pos);color:var(--on-status);font-size:12px;font-weight:900}
#am-lista .am-ck{position:absolute;top:7px;right:7px;width:22px;height:22px;font-size:12px}
#am-lista .an-fl-op.on .am-ck{background:var(--pos);border-color:var(--pos);color:var(--on-status)}
.an-ftodos{background:var(--card2);font-size:24px}
#an-fl-lista .vazio,#am-lista .vazio{grid-column:1/-1}
#af-modo{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:2px 14px 10px;padding:0;background:none!important;border:0!important;box-shadow:none!important}
#af-modo button{min-height:46px;border:1px solid var(--borda)!important;border-radius:12px!important;background:var(--card)!important;color:var(--sub)!important;font-size:13.5px;font-weight:800}
#af-modo button.on{background:var(--pos)!important;border-color:var(--pos)!important;color:var(--on-status)!important}
/* Folha Ordem: 3 blocos; o escolhido com borda verde. */
#ao-folha .op{min-height:52px;margin-bottom:6px;padding:0 14px;border:1px solid var(--borda);border-radius:14px;background:var(--card);text-align:left;font-size:15px;font-weight:700}
#ao-folha .op.on{border-color:var(--pos);color:var(--pos);font-weight:800}
/* Tela Alvos: o 1º grande (linha inteira), os outros 2 por linha; o último sozinho
   ocupa a linha inteira. Voltar e Adicionar juntos embaixo. */
.al-mo{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.al-l{position:relative;display:block;min-width:0;border:1px solid var(--borda);border-radius:16px;background:var(--card)}
.al-l+.al-l{border-top:1px solid var(--borda)}
.al-l.big,.al-l.lg{grid-column:span 2}
.al-ci{display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;min-height:44px;margin:0;padding:12px 8px 10px;border:0;background:none;color:inherit;font:inherit;text-align:center;-webkit-tap-highlight-color:transparent}
.al-l.big .al-ci,.al-l.lg .al-ci{flex-direction:row;gap:12px;padding:10px 48px 10px 12px;text-align:left}
.al-ci .thumb{display:block;width:70px;height:70px;border-radius:12px}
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
.al-l .al-x{position:absolute;top:2px;right:2px;margin:0}
.al-mo .vazio{grid-column:1/-1}
.al-pe{display:grid;grid-template-columns:1fr 1.4fr;gap:8px;max-width:640px;margin:0 auto}
.al-pe .ti-voltar,.al-pe .ti-acao{margin:0;min-height:52px}
.al-cab b{font-size:26px}
/* Revisão do mosaico: o degrau de 4px do G1 (PECAS em html-css.js, com !important)
   pegava o cartão e as listas Dou/Recebo do cartão aberto. Mosaico = sem degrau. */
#aba-anuncios .an-grupo{border-bottom-width:1px!important}
#aba-anuncios .an-cl{border-bottom-width:0!important}
/* Correções dos prints (17/12). Linha fechada: o bloco da % é estreito, então o
   número fica em cima e "ganho · Vale a pena" embaixo, quebrando se precisar
   (a linha cresce em vez de cortar). */
.an-mo{grid-template-rows:auto minmax(66px,auto)}
.an-mo:not(.so-gan) .an-gan:not(.longe){flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;padding:8px 12px}
.an-mo:not(.so-gan) .an-gan-n{font-size:22px;line-height:1.05}
.an-mo:not(.so-gan) .an-gan-v{max-width:100%;font-size:11.5px;line-height:1.2;text-align:left;overflow-wrap:anywhere}
.an-mo:not(.so-gan) .an-gan-v small{display:inline;font-size:11.5px}
.an-mo:not(.so-gan) .an-gan-v small:not(:empty)::after{content:" · "}
/* Cartão aberto: o bloco da % na largura toda em cima; Value e RAP lado a lado
   embaixo (meia largura cada). O .an-gan tem grid-area:gan da linha fechada, que
   aqui criava uma área solta e deixava o buraco. */
.an-big{grid-template-columns:1fr}
.an-big .an-gan{grid-area:auto;grid-column:1/-1}
.an-gan.grande{min-height:88px}
.an-tt2{grid-template-columns:1fr 1fr;grid-template-rows:auto}
.an-tc{padding:8px 10px}
.an-tc div{flex-direction:column;gap:2px}
/* A2 (17/12, protótipo anuncio-compacto): já aberto e fechado = cartão baixo com
   borda tracejada cinza, sem fundo; nome e "✓ Aberta há N min" em cima, miniaturas
   em cinza e a % só com contorno embaixo. */
#aba-anuncios .an-grupo.an-ja2g{padding:0;border:1.5px dashed color-mix(in srgb,var(--sub) 55%,transparent)!important;border-radius:18px;background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none;backdrop-filter:none}
.an-it.an-ja2>.an-lx{padding:8px 10px 10px 12px}
.an-j2-l1{display:flex;align-items:center;gap:8px;min-height:30px}
.an-it.an-ja2>.an-lx .an-j2-l1 b{flex:1;min-width:0;font-size:13.5px;font-weight:800;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.an-j2-ok{flex:none;display:inline-flex;align-items:center;gap:3px;height:22px;padding:0 8px;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--sub) 55%,transparent);color:color-mix(in srgb,var(--fg) 70%,var(--sub));font-size:11.5px;font-weight:800;white-space:nowrap}
.an-j2-l2{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:4px}
.an-it.an-ja2>.an-lx .an-j2-l2 .thumb{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:8px;filter:grayscale(.85);opacity:.7}
.an-j2-s{font-size:14px;font-weight:900;color:var(--sub)}
.an-j2-pc{margin-left:auto;padding:4px 10px;border-radius:10px;border:1.5px solid color-mix(in srgb,var(--pos) 45%,transparent);color:var(--pos);font-size:14px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap}
.an-j2-pc.pago{border-color:color-mix(in srgb,var(--neg) 45%,transparent);color:var(--neg)}
.an-j2-pc.zero{border-color:color-mix(in srgb,var(--sub) 55%,transparent);color:var(--sub)}
.an-it.an-ja2>.an-lx .an-velho,.an-it.an-ja2>.an-lx .an-alvo-nota{margin:6px 0 0}
/* B2: "⌃ Fechar" de 44px no topo do cartão aberto. */
.an-x{flex:none;display:inline-flex;align-items:center;gap:4px;height:44px;padding:0 14px;border-radius:12px;background:var(--card2);color:var(--fg);font-size:13.5px;font-weight:800;white-space:nowrap}
/* B2: um bloco só, a % à esquerda e Value/RAP (Dou → Rec) na caixinha à direita. */
.an-b2{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;background:var(--pos);color:var(--on-status)}
.an-b2.pago{background:var(--neg)}
.an-b2.zero{background:var(--card2);color:var(--fg)}
.an-b2.longe{background:none;outline:1.5px dashed var(--sub);outline-offset:-1.5px;color:var(--fg)}
.an-b2-pc{min-width:0}
.an-b2-pc>b.gx{display:block;font-size:28px;letter-spacing:-.8px;line-height:1;white-space:nowrap}
.an-b2-pc>span{display:block;margin-top:3px;font-size:12px;font-weight:800;line-height:1.2}
.an-b2.longe .an-lg-t{display:block;font-size:15px;font-weight:800;line-height:1.2;color:var(--fg)}
.an-b2.longe .an-lg-p{font-size:11.5px;font-weight:600;line-height:1.3;color:var(--sub)}
.an-b2-nb{display:grid;grid-template-columns:auto auto;gap:3px 8px;padding:6px 10px;border-radius:10px;background:rgba(0,0,0,.14);font-size:12.5px;font-weight:800;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.an-b2-nb i{font-style:normal;font-size:11px;font-weight:800;opacity:.7;text-align:left}
.an-b2-nb.sug .d{text-decoration:underline dashed;text-underline-offset:3px}
.an-b2:is(.zero,.longe) .an-b2-nb{background:var(--card)}
.an-b2:is(.zero,.longe) .an-b2-nb .rp{color:var(--rap)}
`;
}

module.exports = { css };
