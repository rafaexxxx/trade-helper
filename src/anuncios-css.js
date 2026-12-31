// Aba Anuncios: CSS. Parte de anuncios.js (v8.3.4).

function css() {
  return `
/* ===== Aba Anúncios (v9, desenho guia-trade/prototipos/app-completo.html) =====
   Só variáveis de temas-base.js e os cinzas do desenho. O cartão (.an-c) a Ajuda também usa. */
.an-des{position:absolute;width:0;height:0}
.an-i{flex:none;display:block;width:17px;height:17px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round}
/* Toque: sem o zoom de toque duplo do iPhone. */
#aba-anuncios button,#aba-anuncios a,#af-folha button,#af-folha a,#an-bal button,#sp-tela button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
/* ---------- Ao lado do título: a hora com o atualizar e o filtro ---------- */
.an-cab{display:none;align-items:center;gap:10px}
body[data-aba=anuncios] .an-cab{display:flex}
#an-atualizar{display:flex;align-items:center;gap:6px;height:46px;padding:0;border:0;background:none;color:var(--sub);font-size:16px;font-weight:600;white-space:nowrap}
#an-atualizar .an-i{width:20px;height:20px}
#an-atualizar.vai{color:var(--claro)}
#an-atualizar.vai .an-i{animation:anGira .8s linear infinite}
#an-atualizar.vai span{color:transparent;background:linear-gradient(100deg,#a685ff 40%,#fff 50%,#a685ff 60%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;animation:anCorre 1.4s linear infinite}
#an-filtrar{position:relative}
#an-filtrar .an-i{width:21px;height:21px}
#an-filtrar[data-n]::after{content:attr(data-n);position:absolute;top:-4px;right:-4px;width:20px;height:20px;border-radius:50%;background:#7c4dee;color:#fff;font-size:12px;font-weight:700;line-height:20px;text-align:center}
@keyframes anGira{to{transform:rotate(360deg)}}
@keyframes anCorre{0%{background-position:100% 0}100%{background-position:0 0}}
/* ---------- Cartão da trade ---------- */
#an-lista{display:flex;flex-direction:column;gap:8px}
.an-c{position:relative;padding:10px;border:1px solid var(--borda);border-radius:12px;background:var(--card)}
.an-gente{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;margin:0 0 8px;padding:0;border:0;background:none;text-align:left}
.an-gente>.an-i{width:42px;height:42px;border-radius:50%;background:#30343b}
.an-gente .q,.li>.q{flex:1;min-width:0}
.an-gente b,.an-gente small,.li>.q b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.an-gente b{font-size:17px;line-height:21px}
.an-gente small{font-size:14px;line-height:18px;color:var(--sub)}
.an-c .an-velho,#af-folha .an-velho{margin:0 0 8px}
.an-selo-alvo{flex:none;display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:999px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:13px;font-weight:700;white-space:nowrap}
.an-alvo-nota{display:block;margin-top:8px;font-size:14px;font-weight:600;line-height:19px;color:var(--hold)}
/* Um lado: rótulo, value (roxo) e RAP; embaixo os 4 quadros. */
.an-ld{display:flex;align-items:center;height:24px;margin-bottom:6px;font-size:16px;font-weight:700;white-space:nowrap}
.an-ld h2{flex:1;margin:0;font:inherit;color:var(--sub)}
.an-ld span{display:flex;align-items:center;gap:4px}
.an-ld span+span{margin-left:10px}
.an-ld i{font-size:13px;font-style:normal;color:var(--sub)}
.an-ld .an-i,.an-mr .an-i{width:16px;height:16px}
.an-ld .v{color:var(--rap)}
.an-q4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.an-q{position:relative;display:grid;place-items:center;width:100%;aspect-ratio:1;margin:0;padding:0;border:0;border-radius:14px;background:linear-gradient(#3a3f47,#2f333a);box-shadow:inset 0 1px #505660}
.an-q.vz{border:1.5px dashed #434851;background:none;box-shadow:none}
.an-q.livre{border:1.5px dashed var(--fio);background:none;box-shadow:none;color:#b9bec6}
.an-q[aria-expanded=true]{background:#4b515b}
.an-q .thumb{width:76%;height:76%;border-radius:0;background:none;object-fit:contain}
.an-cai{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#d93a40;color:#fff}
.an-cai .an-i{width:13px;height:13px}
.an-q .an-cai{position:absolute;top:6px;right:6px}
.an-q .an-mira.na-foto{top:6px;left:6px}
.an-mr{display:flex;align-items:center;gap:4px;margin-top:6px;font-size:14px;line-height:18px;font-weight:700;white-space:nowrap}
.an-vs{display:flex;align-items:center;gap:12px;height:18px;margin:8px 0;color:#8f96a0}
.an-vs::before,.an-vs::after{content:"";flex:1;height:1px;background:#434851}
.an-vs .an-i{width:18px;height:18px}
/* Rodapé: a % na cor do veredito, o ganho em value, a diferença de RAP e o botão. */
.an-pe{display:flex;align-items:center;justify-content:space-between;gap:12px;height:46px;margin-top:10px}
.an-pe .btn{flex:none;padding:0 13px 0 11px;white-space:nowrap}
.an-pe .btn.sec{padding:0 18px}
.an-c .btn,#af-folha .btn{text-decoration:none}
.an-vd{display:flex;align-items:center;height:46px;margin:0;padding:0;border:0;background:none;text-align:left;white-space:nowrap}
.an-vd:active,.an-gente:is(button):active,.an-q:is(button):active{opacity:.6}
.an-vd.pos{color:var(--pos)}.an-vd.neg{color:var(--neg)}.an-vd.warn{color:var(--warn)}
.an-vd>b{padding-right:10px;margin-right:10px;border-right:1px solid #434851;font-size:31px;line-height:42px;font-weight:800;letter-spacing:-.5px}
.an-vd>b.dois{font-size:27px}
.an-vd .lg{font-size:16px;font-weight:700;line-height:20px}
.an-gan{display:grid;grid-template-columns:17px auto;column-gap:6px;align-items:center;justify-items:start}
.an-gan b{font-size:19px;line-height:22px}
.an-gan small{font-size:13px;line-height:20px;font-weight:600;color:var(--sub)}
.an-gan small b{font-size:15px;line-height:20px;color:var(--fg)}
.an-gan .cz{color:var(--sub)}
/* Número rolando (rola, anuncios-pagina.js). */
.an-rola{display:inline-flex;overflow:hidden}
.an-rola i{display:block;font-style:normal}
.an-rola s{display:block;text-decoration:none}
@media(max-width:389px){#an-atualizar{font-size:15px}.an-vd>b{padding-right:8px;margin-right:8px;font-size:26px}.an-vd>b.dois{font-size:23px}.an-gan b{font-size:17px}}
/* Já aberta: uma linha (.li, html-css.js) com a pessoa e a %. */
.li>.foto:has(.an-i){border-radius:50%;overflow:hidden}
.li>.foto .an-i{width:46px;height:46px}
.an-ab small{color:var(--claro)}
.an-ab strong{flex:none;font-size:19px;font-weight:800}
/* A luz que dá a volta na melhor trade. */
.an-luz{position:absolute;z-index:1;top:-1px;right:-1px;bottom:-1px;left:-1px;padding:2px;border-radius:13px;overflow:hidden;pointer-events:none;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
.an-luz i{position:absolute;left:50%;top:50%;width:1000px;height:1000px;margin:-500px;background:conic-gradient(transparent 0 62%,#8b5cf6 82%,#e6dbff 94%,transparent 95%);animation:anGira 4.5s linear infinite}
/* ---------- Buscando, lista vazia e "Ver mais" ---------- */
.an-busca{padding:20px 0 12px;text-align:center}
.an-busca span{font-size:20px;font-weight:700;color:transparent;background:linear-gradient(100deg,#777d87 40%,#fff 50%,#777d87 60%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;animation:anCorre 1.9s linear infinite}
.an-osso{display:block;position:relative;flex:none;height:16px;border-radius:8px;overflow:hidden;background:#444a54}
.an-osso:first-child{width:46px;height:46px;border-radius:50%}
.an-osso::after{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:linear-gradient(90deg,transparent,#ffffff24,transparent);animation:anPassa 1.5s ease-in-out infinite}
@keyframes anPassa{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
#an-lista .meio .btn{margin-top:10px}
.an-vermais{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:4px}
.an-vermais p{margin:0;font-size:14px;color:var(--sub)}
/* Esqueleto (só o Plano usa). */
.an-esq i{display:block;height:12px;border-radius:6px;background:var(--card2);animation:anEsq 1.4s ease-in-out infinite}
.an-esq i:nth-child(1){width:60%}
.an-esq i:nth-child(2){width:35%}
.an-esq i:nth-child(3){width:100%;height:56px}
@keyframes anEsq{50%{opacity:.5}}
/* ---------- Balão (item e motivos) ---------- */
#an-bal{z-index:70;width:250px;padding:12px 16px;border:1px solid var(--fio);border-radius:18px;background:#000;box-shadow:0 12px 32px #000c}
#an-bal.largo{width:min(330px,calc(100vw - 24px))}
#an-bal>b{display:block;margin-bottom:4px;font-size:18px}
#an-bal p{display:flex;align-items:center;justify-content:space-between;height:31px;margin:0;color:#b9bec6}
#an-bal p span{display:flex;align-items:center;gap:5px;font-weight:700;color:var(--fg)}
#an-bal p .v{color:var(--rap)}
#an-bal p i{font-style:normal}
#an-bal p .an-i{width:16px;height:16px}
#an-bal>button{width:100%;height:44px;margin-top:8px;border:1.5px solid var(--fio);border-radius:22px;background:none;font-size:16px;font-weight:700}
.an-pq{margin:0;padding:0;list-style:none}
.an-pq li{display:flex;align-items:center;gap:10px;min-height:42px;padding:6px 0;font-size:16px;line-height:21px}
.an-pq li>u{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#10331f;color:var(--pos)}
.an-pq li>u.n{background:#3d1518;color:var(--neg)}
.an-pq .an-i{width:16px;height:16px}
.an-pq div .an-i{display:inline-block;margin-right:3px;vertical-align:-2px}
/* ---------- Janela (.folha, html-css.js): filtro, itens e trade aberta ---------- */
#af-folha h3{display:flex;align-items:center;justify-content:space-between;margin:0 0 8px;font-size:15px;line-height:20px;color:#b9bec6}
#af-folha h3 span,#af-tot{display:flex;align-items:center;gap:4px}
#af-folha h3 span{font-size:16px;color:var(--rap)}
#af-tot:not(:empty){margin-left:4px;padding-left:10px;border-left:1px solid #fff6}
.an-sol{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:20px}
.an-sol button{flex:1 1 auto;height:46px;padding:0 6px;border:1.5px solid var(--fio);border-radius:23px;background:none;color:#b9bec6;font-size:16px;font-weight:600;white-space:nowrap}
.an-sol.q4{flex-wrap:nowrap}
.an-sol.q4 button{padding:0 3px;font-size:15px}
.an-sol [aria-pressed=true]{border-color:var(--roxo);background:var(--fundo-roxo);color:#fff}
.an-ok{position:absolute;top:5px;right:5px;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#6a717d;color:#fff}
.an-ok .an-i{width:12px;height:12px}
.an-lk{display:flex;align-items:center;justify-content:space-between;width:100%;height:46px;margin-top:8px;padding:0;border:0;background:none;color:var(--sub);font-size:15px;font-weight:600}
.an-lk span{color:var(--claro)}
.an-grade{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 8px;align-content:start;min-height:180px;max-height:min(370px,52vh);padding-bottom:26px;overflow-y:auto;overscroll-behavior:contain;-webkit-mask:linear-gradient(#000 calc(100% - 34px),transparent);mask:linear-gradient(#000 calc(100% - 34px),transparent)}
.an-grade>p{grid-column:1/-1;margin:50px 0 0;text-align:center;color:var(--sub)}
.an-cel{min-width:0;margin:0;padding:0;border:0;background:none;text-align:left}
.an-cel small{display:block;margin-top:4px;font-size:14px;line-height:18px;font-weight:700;color:var(--rap)}
.an-cel .an-ok{display:none;background:#7c4dee}
.an-cel[aria-pressed=true] .an-ok{display:grid}
.an-cel[aria-pressed=true] .an-q{background:var(--fundo-roxo);box-shadow:inset 0 0 0 2px var(--roxo)}
.an-cel[data-dar][aria-pressed=false]{opacity:.45}
.an-fim{display:grid;grid-template-columns:auto 1fr;gap:10px;margin-top:12px}
.an-fim.um{grid-template-columns:1fr}
.an-grade+.an-fim{margin-top:8px}
#af-folha .li{margin-bottom:8px}
#af-folha div.li:active{opacity:1;transform:none}
#af-folha .li .btn{flex:none;padding:0 14px}
#af-folha .li .mais .an-i{width:17px;height:17px}
#af-folha .an-dn{width:100%;margin-top:10px}
/* ---------- Mensagem acima do menu (Anúncios, Itens, Diário e painel usam a mesma) ---------- */
.an-toast{position:fixed;left:16px;right:16px;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 74px);z-index:60;width:calc(100% - 32px);max-width:412px;min-height:48px;margin:0 auto;padding:12px 16px;border:1px solid #4a3488;border-radius:16px;background:var(--fundo-roxo);color:var(--fg);font-size:16px;line-height:22px;font-weight:600;text-align:left;transform:translateY(8px);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
.an-toast.on{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){#an-atualizar.vai .an-i,#an-atualizar.vai span,.an-luz i,.an-busca span,.an-osso::after,.an-esq i{animation:none}.an-toast{transition:none}}
/* ---------- Foto, vendas por dia e alvo (Alvos, busca e Ajuda) ---------- */
.an-ft{position:relative;flex:none;display:block}
/* Item sem foto (ou foto que falhou): a inicial. */
.thumb.an-ini{display:grid;place-items:center;font-size:15px;font-weight:800;line-height:1;color:var(--sub)}
.an-gv{display:inline-block;font-size:12px;font-weight:700;line-height:1.35;white-space:nowrap}
.an-gv.pos,.an-gt.pos{color:var(--pos)}.an-gv.neg,.an-gt.neg{color:var(--neg)}.an-gv.cin,.an-gt.cin{color:var(--fg)}
.an-mira{flex:none;display:inline-grid;place-items:center;width:17px;height:17px;border-radius:50%;background:var(--fg);color:var(--bg)}
.an-mira .mira{width:13px;height:13px}
.an-mira.na-foto{position:absolute;top:-5px;left:-5px;z-index:1;box-shadow:0 0 0 2px var(--card)}
#diag-anuncios{white-space:pre-wrap;overflow-wrap:anywhere}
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
.al-pe .ti-voltar,.al-pe .ti-acao{margin:0}
#alb-fundo{z-index:46}
#alb-folha{z-index:47}
#alb-folha .an-ft .thumb{width:40px;height:40px;border-radius:10px}
.fb-num .r{color:var(--rap)}
`;
}

module.exports = { css };
