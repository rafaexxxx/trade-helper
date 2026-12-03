// 📨 spam-trade: junta os anúncios em que você RECEBE o mesmo item (ou o
// mesmo conjunto) de 2 ou mais pessoas, para mandar a trade para todas em fila.
// Funções puras (protótipo aprovado em 03/12: claude.ai/artifact/DQHU5nWBJ6Acc7NyxSTeaU).

import { giroRec } from './trades.js';

export const SPAM_MIN_PESSOAS = 2;
export const SPAM_MAX_PESSOAS = 25; // fila de um grupo (o resto fica de fora)
export const SPAM_MARCA_MS = 24 * 3600000; // "enviado" vale 24 h

// Mesmo filtro do 🔥 agora, sem o limite de idade: veredito "Vale a pena" ou
// melhor e nenhum item vermelho no Recebo.
export function serveParaSpam(r, linhas) {
  return !!(r && r.v && r.v.nivel >= 3 && r.ad && r.ad[2] && r.rec.length && r.rec.every((i) => giroRec(i, linhas) !== 'neg'));
}

export const chaveGrupo = (rec) => [...new Set(rec.map((i) => String(i.id)))].sort().join('+');
const assinatura = (lado) => lado.map((i) => String(i.id)).sort().join('+');

// listaTrades = upgrade + downgrade de separarTrades. Devolve os grupos, do
// maior para o menor: { k, rec, pessoas (r, do anúncio mais novo para o mais
// velho, 1 por pessoa), douComum, min, max, nivel, titulo }.
export function agruparSpam(listaTrades, linhas, max) {
  const grupos = new Map();
  for (const r of listaTrades) {
    if (!serveParaSpam(r, linhas)) continue;
    const k = chaveGrupo(r.rec);
    if (!grupos.has(k)) grupos.set(k, new Map());
    const porPessoa = grupos.get(k);
    const u = String(r.ad[2]);
    const velho = porPessoa.get(u);
    // Uma pessoa = um anúncio: fica o mais novo (empate: o de maior ganho).
    if (!velho || r.ad[1] > velho.ad[1] || (r.ad[1] === velho.ad[1] && r.pct > velho.pct)) porPessoa.set(u, r);
  }
  const saida = [];
  for (const [k, porPessoa] of grupos) {
    if (porPessoa.size < SPAM_MIN_PESSOAS) continue;
    const pessoas = [...porPessoa.values()]
      .sort((a, b) => (a.ad.semHora ? 1 : 0) - (b.ad.semHora ? 1 : 0) || b.ad[1] - a.ad[1])
      .slice(0, SPAM_MAX_PESSOAS);
    const conta = new Map();
    for (const r of pessoas) {
      const s = assinatura(r.dou);
      const c = conta.get(s) || { n: 0, dou: r.dou };
      c.n++;
      conta.set(s, c);
    }
    const douComum = [...conta.values()].sort((a, b) => b.n - a.n)[0].dou;
    const pcts = pessoas.map((r) => r.pct).filter((x) => x != null && isFinite(x));
    const pior = pessoas.reduce((a, b) => (b.v.nivel < a.v.nivel ? b : a));
    saida.push({
      k, rec: pessoas[0].rec, pessoas, douComum,
      min: pcts.length ? Math.min(...pcts) : null,
      max: pcts.length ? Math.max(...pcts) : null,
      nivel: pior.v.nivel, titulo: pior.v.titulo,
    });
  }
  saida.sort((a, b) => b.pessoas.length - a.pessoas.length || (b.max ?? -1e9) - (a.max ?? -1e9));
  return max ? saida.slice(0, max) : saida;
}

// Marcas de "enviado": { [grupo]: { [userId]: ms } }. Tira as velhas.
export function limparMarcas(marcas, agora) {
  const m = {};
  for (const g in marcas || {}) {
    for (const u in marcas[g]) {
      if (agora - marcas[g][u] < SPAM_MARCA_MS) (m[g] = m[g] || {})[u] = marcas[g][u];
    }
  }
  return m;
}

export function enviadosDoGrupo(marcas, k, pessoas) {
  const g = (marcas && marcas[k]) || {};
  return pessoas.filter((r) => g[String(r.ad[2])]).length;
}

// Próxima pessoa da fila: a primeira (mais nova) nem enviada nem pulada.
export function proximaDaFila(fila, marcas) {
  const env = (marcas && marcas[fila.g]) || {};
  const pul = new Set(fila.pul || []);
  for (let n = 0; n < fila.pessoas.length; n++) {
    const u = String(fila.pessoas[n].ad[2]);
    if (!env[u] && !pul.has(u)) return n;
  }
  return -1;
}
