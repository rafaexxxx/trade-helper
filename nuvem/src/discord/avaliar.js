// ⚖️ /th avaliar e o formulário do canal avaliar: veredito de uma trade
// digitada (Dou e Recebo), pela régua da forma (src/avaliador.js).

import { lerCatalogo, lerJSON, CHAVE_LINHAS } from '../armazem.js';
import { itemDoRolimons } from '../regras/valor.js';
import { somarLado, tipoTrocaLados, calcularVeredito, parteDe } from '../regras/trades.js';
import { lerLista } from '../regras/busca.js';
import { EFEMERA, V2, COR, texto, container } from './api.js';
import { buscarFotos } from './dados.js';
import { cartaoTrade, limpo } from './cartoes.js';

const FORMA = { upgrade: '⬆️ upgrade para você', downgrade: '⬇️ downgrade para você', sidegrade: '↔️ sidegrade' };

const erroCorpo = (t) => ({ flags: EFEMERA | V2, components: [container(COR.bad, [texto('### Não deu para avaliar\n' + t)])] });

// Monta a trade a partir do texto. Pura (catalogo e linhas já lidos).
// Devolve { r, avisos } ou { erro }.
export function montarAvaliacao(catalogo, linhas, douTxt, recTxt) {
  const a = lerLista(catalogo, douTxt);
  const b = lerLista(catalogo, recTxt);
  const faltam = [...a.faltam.map((x) => x + ' (Dou)'), ...b.faltam.map((x) => x + ' (Recebo)')];
  if (faltam.length) return { erro: 'Não achei: ' + faltam.map(limpo).join(', ') + '. Use o nome, a sigla ou o id do item.' };
  if (!a.ids.length || !b.ids.length) return { erro: 'Preencha os dois lados: o que você dá e o que recebe.' };
  const dou = a.ids.map((id) => itemDoRolimons(id, catalogo[id]));
  const rec = b.ids.map((id) => itemDoRolimons(id, catalogo[id]));
  const td = somarLado(dou, 0, false);
  const tr = somarLado(rec, 0, true);
  const tipo = tipoTrocaLados(td, tr);
  const v = calcularVeredito(dou, rec, td, tr, tipo);
  if (!v) return { erro: 'Faltou item num dos lados.' };
  const pct = td.value > 0 ? ((tr.value - td.value) / td.value) * 100 : null;
  const noRec = new Set(rec.map((i) => i.id));
  const mesmo = [...new Set(dou.filter((i) => noRec.has(i.id)).map((i) => i.nome))];
  const r = { ad: null, dou, rec, td, tr, tipo, v, pct, mesmo };
  r.parte = parteDe(r, linhas);
  return { r, avisos: [...a.avisos, ...b.avisos] };
}

// Corpo da resposta (efêmera). Lê o catálogo e as vendas do KV e busca as fotos.
export async function respostaAvaliar(env, douTxt, recTxt) {
  let catalogo;
  try {
    catalogo = (await lerCatalogo(env)).itens;
  } catch (e) {
    return erroCorpo('O catálogo do Rolimon\'s não está disponível agora. Tente em alguns minutos.');
  }
  const linhas = (await lerJSON(env, CHAVE_LINHAS)) || {};
  const m = montarAvaliacao(catalogo, linhas, douTxt, recTxt);
  if (m.erro) return erroCorpo(m.erro);
  const fotos = await buscarFotos([...m.r.rec, ...m.r.dou].map((i) => i.id));
  const topo = '-# ⚖️ Avaliação · ' + (FORMA[m.r.v.forma] || 'trade') + (m.avisos.length ? '\n-# ' + m.avisos.map(limpo).join(' · ') : '');
  const corpo = cartaoTrade(m.r, linhas, fotos, topo);
  corpo.flags = EFEMERA | V2;
  return corpo;
}
