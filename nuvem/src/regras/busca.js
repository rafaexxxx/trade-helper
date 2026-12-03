// Achar um item do catálogo pelo que o Rafael digita: id, sigla ou nome.
// adaptado de src/anuncios.js (listarBuscaAlvos) @ 7c0f7b8: sigla exata
// primeiro; depois nome exato; depois nome que contém o texto ou sigla que
// começa com ele, do mais valioso para o menos.
//
// catalogo = { assetId: linha crua do itemdetails v2 } (nome [0], sigla [1],
// rap [2], value [3]).

const base = (c) => (c[3] > 0 ? c[3] : Math.max(c[2], 0));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

// Devolve { id, nome } ou { erro, sugestoes: [nome] }.
export function acharItem(catalogo, texto) {
  const q = norm(texto).replace(/^@/, '');
  if (!q) return { erro: 'vazio', sugestoes: [] };
  const m = /^(?:https?:\/\/\S*?\/(?:catalog|item)\/)?(\d{3,})/.exec(q);
  if (m && catalogo[m[1]]) return { id: m[1], nome: catalogo[m[1]][0] };
  if (q.length < 2) return { erro: 'curto', sugestoes: [] };
  let sigla = null;
  let exato = null;
  const parecidos = [];
  for (const id in catalogo) {
    const c = catalogo[id];
    const nome = norm(c[0]);
    const sg = norm(c[1]);
    if (sg && sg === q && (!sigla || base(c) > base(catalogo[sigla]))) sigla = id;
    if (nome === q && (!exato || base(c) > base(catalogo[exato]))) exato = id;
    if (nome.indexOf(q) >= 0 || (sg && sg.indexOf(q) === 0)) parecidos.push(id);
  }
  const achado = sigla || exato;
  if (achado) return { id: achado, nome: catalogo[achado][0] };
  parecidos.sort((a, b) => base(catalogo[b]) - base(catalogo[a]));
  if (parecidos.length === 1) return { id: parecidos[0], nome: catalogo[parecidos[0]][0] };
  if (parecidos.length > 1) {
    // Vários: fica o mais valioso, mas avisa os outros.
    return { id: parecidos[0], nome: catalogo[parecidos[0]][0], outros: parecidos.slice(1, 4).map((id) => catalogo[id][0]) };
  }
  return { erro: 'nao_achei', sugestoes: [] };
}

// Lista digitada ("Frosty Fedora, 2x GCH; 1029025") -> { ids: [assetId], faltam: [texto], avisos: [texto] }.
// Até 4 itens por lado (limite do Roblox).
export function lerLista(catalogo, texto, max) {
  max = max || 4;
  const ids = [];
  const faltam = [];
  const avisos = [];
  const partes = String(texto || '').split(/[,;\n+]+/).map((s) => s.trim()).filter(Boolean);
  for (const p of partes) {
    const m = /^(\d)\s*x\s+(.+)$/i.exec(p);
    const vezes = m ? Number(m[1]) : 1;
    const r = acharItem(catalogo, m ? m[2] : p);
    if (r.erro) {
      faltam.push(p);
      continue;
    }
    if (r.outros && r.outros.length) avisos.push('“' + p + '” = ' + r.nome + ' (também parecido: ' + r.outros.join(', ') + ')');
    for (let k = 0; k < vezes; k++) ids.push(r.id);
  }
  if (ids.length > max) avisos.push('Só os ' + max + ' primeiros itens contam (limite do Roblox).');
  return { ids: ids.slice(0, max), faltam, avisos };
}
