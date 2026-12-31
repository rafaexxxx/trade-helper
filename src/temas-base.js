// Cores, letras e cantos do app (v9: um visual só, preto OLED com roxo, do desenho
// guia-trade/prototipos/app-completo.html).
// O 1º bloco tem os nomes do desenho; o 2º aponta os nomes antigos, que as telas ainda
// não refeitas usam, para as mesmas cores. Tela refeita usa só os do 1º bloco.
const CSS_TEMAS = `
:root{color-scheme:dark;
  --bg:#000;--fg:#eceef1;--sub:#a3a8b0;--roxo:#a685ff;--fundo-roxo:#1f1538;--claro:#c4b0ff;
  --card:#16181b;--card2:#23262b;--borda:#3b4047;--fio:#6d7480;
  --botao:linear-gradient(#8b5cf6,#6433d6);--luz:inset 0 1px #c0a5ff;
  --pos:#22e06b;--warn:#ff7a1a;--neg:#ff4d4d;--pos-bg:#0d2a18;--warn-bg:#33200f;--neg-bg:#331a1d;
  --f-ui:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  --fs-1:12px;--fs-2:13.5px;--fs-3:15px;--fs-4:17px;--fs-5:20px;--fs-6:28px}
:root{
  --acc:var(--roxo);--acc-t:var(--claro);--acc-fundo:var(--botao);--on-acc:#fff;
  --rap:#b79bff;--hold:var(--claro);--on-hold:#14102a;--best:#c084fc;--on-status:#000;
  --c-up:#b794ff;--c-down:#ff9f5a;--realce:rgba(255,255,255,.09);
  --heroi:var(--card);--on-heroi:var(--fg);--heroi-borda:var(--borda);--card-borda:var(--borda);--folha:var(--card2);
  --dou-bg:#1b1828;--rec-bg:#12211a;--sombra:none;
  --r-grifo:3px;--r-peca:12px;--r-card:12px;--r-pilula:23px;
  --f-grifo:var(--f-ui);--f-titulo:var(--f-ui);--t-estilo:normal;--t-peso:800}
@keyframes pisca{from{opacity:.2}to{opacity:1}}
`;

module.exports = { CSS_TEMAS };
