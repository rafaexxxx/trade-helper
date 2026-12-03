// Testes puros do bot do Discord (sem rede). Rodar na pasta nuvem:
//   node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Nada de rede nos testes (nem Roblox, nem Rolimon's, nem Discord).
globalThis.fetch = async (url) => {
  throw new Error('teste sem rede: ' + String(url).slice(0, 40));
};

import { giroCor, calcularVeredito, somarLado, tipoTrocaLados, criarAnalisador, separarTrades, tradeForte, lerAnuncio } from '../src/regras/trades.js';
import { cartaoTrade, cartaoPainel, cartaoTopoBest, pct } from '../src/discord/cartoes.js';
import { assinaturaValida } from '../src/discord/assinatura.js';
import { receberDiscord } from '../src/discord/interacoes.js';
import { COMANDOS } from '../src/discord/comandos.js';
import { PERM_CONVITE } from '../src/discord/api.js';

// Catálogo falso no formato do itemdetails v2:
// [nome, sigla, rap, value, default_value, demanda, tendência, projected, hyped, rare]
const CAT = {
  1: ['Frosty Fedora', 'FF', 11800, 12500, 12500, 3, 2, -1, -1, -1],
  2: ['Purple Banded Top Hat', '', 6800, 9000, 9000, 1, 2, -1, -1, -1],
  3: ['Rainbow Shaggy', '', 2100, 2000, 2000, 3, 2, -1, -1, -1],
  4: ['Midnight Shades', '', 3900, 4200, 4200, 3, 2, -1, -1, -1],
  5: ['Gold Clockwork Headphones', 'GCH', 24000, 25000, 25000, 3, 2, -1, -1, -1],
  6: ['Bluesteel Bathelm', '', 14200, 14000, 14000, 2, 2, -1, -1, -1],
  7: ['Valkyrie Helm', 'VH', 48000, 52000, 52000, 2, 2, -1, -1, -1],
  8: ['Item Projected', '', 5000, -1, -1, 2, 2, 1, -1, -1],
  9: ['Sparkle Time Fedora', 'STF', 31000, 30000, 30000, 3, 2, -1, -1, -1],
};
const INV = [
  { uaid: 'a', id: '2', hold: false },
  { uaid: 'b', id: '3', hold: false },
  { uaid: 'c', id: '4', hold: false },
  { uaid: 'd', id: '6', hold: false },
  { uaid: 'e', id: '9', hold: false },
  { uaid: 'f', id: '7', hold: true },
];
const AGORA = 1796300000000;
const s = (ms) => Math.floor(ms / 1000);

test('régua de giro (30/11)', () => {
  assert.equal(giroCor(3, 4000), 'pos');
  assert.equal(giroCor(2, 4000), 'cin');
  assert.equal(giroCor(0.9, 4000), 'neg');
  assert.equal(giroCor(2, 10000), 'pos');
  assert.equal(giroCor(1, 30000), 'pos');
  assert.equal(giroCor(0.5, 30000), 'cin');
  assert.equal(giroCor(0.2, 30000), 'neg');
  assert.equal(giroCor(null, 30000), null);
});

test('régua do veredito por forma', () => {
  const it = (v, dem = 3) => ({ value: v, rap: v, dem });
  // upgrade: dou 2 itens (10.000), recebo 1 (9.800) = −2% → Vale muito
  let dou = [it(5000), it(5000)], rec = [it(9800)];
  let td = somarLado(dou, 0, false), tr = somarLado(rec, 0, true);
  assert.equal(tipoTrocaLados(td, tr), 'upgrade');
  assert.equal(calcularVeredito(dou, rec, td, tr, 'upgrade').nivel, 4);
  // downgrade: dou 1 (10.000), recebo 2 (10.600) = +6% → Troca justa
  dou = [it(10000)];
  rec = [it(5300), it(5300)];
  td = somarLado(dou, 0, false);
  tr = somarLado(rec, 0, true);
  assert.equal(calcularVeredito(dou, rec, td, tr, 'downgrade').nivel, 2);
  // demanda bem menor no Recebo cai um nível
  rec = [it(5300, 1), it(5300, 1)];
  assert.equal(calcularVeredito(dou, rec, td, somarLado(rec, 0, true), 'downgrade').nivel, 1);
});

test('lerAnuncio', () => {
  const x = lerAnuncio([10, s(AGORA), 55, 'fulano', { items: [1], robux: 0 }, { items: [], tags: [6] }]);
  assert.deepEqual(x.ad, ['10', s(AGORA) * 1000, 55, 'fulano', ['1'], 0, [], ['downgrade']]);
});

const ADS = [
  // dono quer downgrade (dá 1, quer vários) → SEU upgrade pelo Frosty Fedora
  [1, s(AGORA - 60000), 100, 'pixel_trader', { items: [1], robux: 0 }, { items: [], tags: [6] }],
  // dono quer upgrade (dá vários) → SEU downgrade
  [2, s(AGORA - 120000), 101, 'nova', { items: [6, 4, 3], robux: 0 }, { items: [], tags: [5] }],
  // oferece projected → descarte
  [3, s(AGORA - 60000), 102, 'proj', { items: [8], robux: 0 }, { items: [], tags: [6] }],
  // pede itens que você tem
  [4, s(AGORA - 60000), 103, 'pede', { items: [5], robux: 0 }, { items: [9], tags: [] }],
  // anúncio velho (3 h)
  [5, s(AGORA - 3 * 3600000), 104, 'velho', { items: [1], robux: 0 }, { items: [], tags: [6] }],
  // seu próprio anúncio
  [6, s(AGORA - 60000), 466264969, 'obsory', { items: [1], robux: 0 }, { items: [], tags: [6] }],
];
const LINHAS = { 1: { v: 2.6, b: 12200 }, 5: { v: 1.4, b: 24500 }, 6: { v: 1.1, b: 14600 }, 4: { v: 5.1, b: 4000 }, 3: { v: 7.3, b: 2250 } };

test('analisador separa upgrade e downgrade', () => {
  const A = criarAnalisador(CAT, INV, 466264969);
  const L = separarTrades(ADS, A, LINHAS, AGORA);
  const up = L.upgrade.map((r) => r.ad[0]);
  const down = L.downgrade.map((r) => r.ad[0]);
  assert.ok(up.includes('1'), 'upgrade pelo Frosty Fedora');
  assert.ok(!up.includes('5') && !down.includes('5'), 'anúncio velho fica fora');
  assert.ok(!up.includes('6'), 'anúncio seu fica fora');
  assert.ok(!up.includes('3'), 'projected fica fora');
  const r1 = L.upgrade.find((r) => r.ad[0] === '1');
  assert.equal(r1.rec[0].nome, 'Frosty Fedora');
  assert.ok(r1.dou.length >= 2 && r1.dou.length <= 4);
  assert.ok(!r1.dou.some((i) => i.id === '7'), 'item em hold não entra');
  assert.ok(r1.pct <= 0 && r1.pct >= -9, 'paga até 9%');
  for (const r of [...L.upgrade, ...L.downgrade]) assert.ok(['bons', 'busca', 'outros'].includes(r.parte));
  // pede o Sparkle (30.000) e oferece GCH (25.000) = −16,7%: 1x1 não vale → descartado
  assert.ok(!up.includes('4') && !down.includes('4'));
  if (L.downgrade.length) {
    const d = L.downgrade[0];
    assert.equal(d.dou.length, 1);
    assert.ok(d.rec.length >= 2);
    assert.ok(d.pct >= 7 && d.pct <= 16);
  }
});

function contar(c) {
  let n = 0;
  (function andar(x) {
    for (const k of x) {
      n++;
      if (k.components) andar(k.components);
      if (k.accessory) n++;
    }
  })(c.components);
  return n;
}

test('cartão de trade cabe no limite de 40 componentes', () => {
  const it = (id) => ({ id: String(id), nome: CAT[id][0], rap: CAT[id][2], value: CAT[id][3] > 0 ? CAT[id][3] : null, dem: CAT[id][5] });
  const r = {
    ad: ['9', AGORA, 100, 'a_b*c', [], 0, [], []],
    rec: [it(1), it(5), it(6), it(4)],
    dou: [it(2), it(3), it(9), it(7)],
    td: { value: 100000, robux: 0 }, tr: { value: 98000, robux: 0 },
    tipo: 'upgrade', pct: -2, v: { nivel: 4, titulo: 'Vale muito a pena' }, parte: 'bons', nota: 'x', mesmo: [],
  };
  const fotos = { 1: 'https://t/1.png', 5: 'https://t/5.png' };
  const c = cartaoTrade(r, LINHAS, fotos, '<@1>');
  assert.ok(contar(c) <= 40, 'componentes: ' + contar(c));
  const txt = JSON.stringify(c);
  assert.ok(txt.includes('roblox.com/users/100/trade'));
  assert.ok(txt.includes('a\\\\_b\\\\*c'), 'username sem markdown');
  assert.equal(c.flags, 1 << 15);
  assert.ok(txt.length < 6000);
});

test('painel e topo', () => {
  const conta = { g: '1', u: '2', roblox: { id: 466264969, nome: 'obsory' }, ch: {} };
  const p = cartaoPainel(conta, { value: 201700, rap: 186400, itens: 14, hold: 2 }, 'https://t/av.png', [], AGORA, null);
  const t = JSON.stringify(p);
  assert.ok(t.includes('201.700') && t.includes('th:atualizar') && t.includes('"type":12'));
  assert.ok(contar(p) <= 40);
  const topo = cartaoTopoBest([{ tipo: 'upgrade' }, { tipo: 'downgrade' }], { upgrade: [1, 2, 3], downgrade: [4] }, AGORA);
  assert.ok(JSON.stringify(topo).includes('2 trades') && JSON.stringify(topo).includes('de 4 achadas'));
  assert.equal(pct(23.84), '+23,8%');
  assert.equal(pct(-2), '−2,0%');
});

test('tradeForte', () => {
  assert.equal(tradeForte({ modo: 'itens', parte: 'bons', tipo: 'upgrade', v: { nivel: 4 }, pct: -2 }), true);
  assert.equal(tradeForte({ modo: 'tag', parte: 'bons', tipo: 'upgrade', v: { nivel: 4 }, pct: -2 }), false);
  assert.equal(tradeForte({ modo: 'itens', parte: 'busca', tipo: 'upgrade', v: { nivel: 4 }, pct: -2 }), false);
  assert.equal(tradeForte({ modo: 'itens', parte: 'bons', tipo: 'downgrade', v: { nivel: 3 }, pct: 9 }), false);
  assert.equal(tradeForte({ modo: 'tag', parte: 'bons', tipo: 'downgrade', v: { nivel: 4 }, pct: 14 }), true);
});

const hex = (b) => Buffer.from(b).toString('hex');

test('assinatura Ed25519 e PING', async () => {
  const par = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = hex(await crypto.subtle.exportKey('raw', par.publicKey));
  const corpo = JSON.stringify({ type: 1 });
  const ts = String(s(AGORA));
  const sig = hex(await crypto.subtle.sign({ name: 'Ed25519' }, par.privateKey, new TextEncoder().encode(ts + corpo)));
  assert.equal(await assinaturaValida(pub, sig, ts, corpo), true);
  assert.equal(await assinaturaValida(pub, sig, ts, corpo + ' '), false);
  assert.equal(await assinaturaValida(pub, '00'.repeat(64), ts, corpo), false);

  const env = { DISCORD_TOKEN: 'x', DISCORD_PUBLIC_KEY: pub, DISCORD_APP_ID: '123' };
  const req = (sigHex) =>
    new Request('https://w/dc', { method: 'POST', body: corpo, headers: { 'X-Signature-Ed25519': sigHex, 'X-Signature-Timestamp': ts } });
  const ok = await receberDiscord(req(sig), env, { waitUntil() {} });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { type: 1 });
  const ruim = await receberDiscord(req('11'.repeat(64)), env, { waitUntil() {} });
  assert.equal(ruim.status, 401);
});

test('/th setup responde com o botão do formulário', async () => {
  const par = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = hex(await crypto.subtle.exportKey('raw', par.publicKey));
  const env = { DISCORD_TOKEN: 'x', DISCORD_PUBLIC_KEY: pub, DISCORD_APP_ID: '123' };
  const assinar = async (obj) => {
    const corpo = JSON.stringify(obj);
    const ts = '1';
    const sig = hex(await crypto.subtle.sign({ name: 'Ed25519' }, par.privateKey, new TextEncoder().encode(ts + corpo)));
    return new Request('https://w/dc', { method: 'POST', body: corpo, headers: { 'X-Signature-Ed25519': sig, 'X-Signature-Timestamp': ts } });
  };
  const base = { guild_id: '9', member: { user: { id: '8' } }, token: 't' };
  let r = await receberDiscord(await assinar({ ...base, type: 2, data: { name: 'th', options: [{ name: 'setup', type: 1 }] } }), env, { waitUntil() {} });
  let j = await r.json();
  assert.equal(j.type, 4);
  assert.equal(j.data.flags, 64 | (1 << 15));
  assert.ok(JSON.stringify(j).includes('th:setup:abrir'));
  // username inválido no formulário
  r = await receberDiscord(
    await assinar({ ...base, type: 5, data: { custom_id: 'th:setup:modal', components: [{ type: 1, components: [{ custom_id: 'user', value: 'a b' }] }] } }),
    env,
    { waitUntil() {} }
  );
  j = await r.json();
  assert.equal(j.type, 4);
  // username válido: responde "pensando" e deixa o trabalho para o waitUntil
  let tarefa = null;
  r = await receberDiscord(
    await assinar({ ...base, type: 5, data: { custom_id: 'th:setup:modal', components: [{ type: 1, components: [{ custom_id: 'user', value: '@obsory' }] }] } }),
    env,
    { waitUntil(p) { tarefa = p; p.catch(() => {}); } }
  );
  j = await r.json();
  assert.equal(j.type, 5);
  assert.ok(tarefa, 'trabalho foi para o waitUntil');
});

test('busca de item por id, sigla e nome', async () => {
  const { acharItem, lerLista } = await import('../src/regras/busca.js');
  assert.equal(acharItem(CAT, '5').id, '5');
  assert.equal(acharItem(CAT, 'gch').id, '5');
  assert.equal(acharItem(CAT, 'frosty fedora').id, '1');
  assert.equal(acharItem(CAT, 'fedora').id, '9', 'o mais valioso entre os parecidos');
  assert.ok(acharItem(CAT, 'fedora').outros.includes('Frosty Fedora'));
  assert.equal(acharItem(CAT, 'xyzxyz').erro, 'nao_achei');
  const l = lerLista(CAT, 'GCH, 2x Rainbow Shaggy; nada');
  assert.deepEqual(l.ids, ['5', '3', '3']);
  assert.deepEqual(l.faltam, ['nada']);
});

test('diário: trade, metades soltas e hold', async () => {
  const { detectarTrades, liberaEm } = await import('../src/regras/diario.js');
  const info = (a) => ({ n: CAT[a][0], v: CAT[a][3] });
  const est = {};
  let r = detectarTrades(est, [{ uaid: 'a', id: '2', hold: false }, { uaid: 'b', id: '3', hold: false }], info, 1000);
  assert.equal(r.trades.length, 0);
  // saiu a + b, entrou c (em hold): trade
  r = detectarTrades(est, [{ uaid: 'c', id: '1', hold: true }], info, 2000);
  assert.equal(r.trades.length, 1);
  assert.deepEqual(r.trades[0].saiu.map((x) => x.u).sort(), ['a', 'b']);
  assert.equal(est.holdInfo.c.fonte, 'trade');
  assert.equal(liberaEm(est.holdInfo.c), 2000 + 2 * 86400000);
  // entrou sozinho (compra) e depois saiu outro: vira trade pela janela
  r = detectarTrades(est, [{ uaid: 'c', id: '1', hold: false }, { uaid: 'd', id: '4', hold: true }], info, 3000);
  assert.equal(r.trades.length, 0);
  assert.equal(est.holdInfo.d.fonte, 'compra');
  r = detectarTrades(est, [{ uaid: 'd', id: '4', hold: true }], info, 4000);
  assert.equal(r.trades.length, 1);
  assert.equal(est.holdInfo.d.fonte, 'trade');
});

test('canais: inventário, alvos, mercado e avaliar cabem no limite', async () => {
  const C = await import('../src/discord/canais.js');
  const inv = Object.keys(CAT).map((id, k) => ({ uaid: 'u' + k, id, hold: k === 0 }));
  const grupos = C.agrupar(inv, CAT);
  const corpos = C.corposInventario(grupos, LINHAS, {}, AGORA);
  for (const c of corpos) assert.ok(contar(c) <= 40);
  const conta = { ch: { up: '1', down: '2', alertas: '3' } };
  const al = C.corpoAlvos(conta, ['1', '5', '9'], CAT, LINHAS, {});
  assert.ok(contar(al) <= 40 && JSON.stringify(al).includes('th:alvo:tirar'));
  const faixa = C.faixaDaConta(inv, CAT);
  assert.ok(faixa.ate > faixa.de);
  const cand = C.candidatosMercado(CAT, LINHAS, faixa);
  assert.ok(!cand.includes('8'), 'projected fora');
  const antes = {};
  for (const id of cand) antes[id] = CAT[id].slice();
  antes['1'][2] = 10000; // RAP subiu 18%
  const m = C.moverMercado(CAT, cand, antes);
  assert.equal(m.subindo[0].i.id, '1');
  assert.ok(contar(C.corpoMercado(m, LINHAS, {}, faixa, AGORA, null)) <= 40);
  assert.ok(JSON.stringify(C.corpoAvaliar()).includes('th:avaliar:abrir'));
});

test('avaliar monta a trade e o veredito', async () => {
  const { montarAvaliacao } = await import('../src/discord/avaliar.js');
  const m = montarAvaliacao(CAT, LINHAS, 'Bluesteel Bathelm', 'Midnight Shades, Rainbow Shaggy, Purple Banded Top Hat');
  assert.equal(m.r.tipo, 'downgrade');
  assert.ok(m.r.v && m.r.v.nivel >= 0);
  assert.ok(montarAvaliacao(CAT, LINHAS, 'nada nada', 'GCH').erro);
});

test('🏆 best: Vale a pena+, sem vermelho no Recebo, mais novo desempata', async () => {
  const { melhoresTrades } = await import('../src/regras/trades.js');
  const it = (id, dem = 3) => ({ id: String(id), nome: 'x' + id, rap: 5000, value: 5000, dem });
  const base = (o) => Object.assign({ ad: ['1', AGORA - 60000, 1, 'a'], rec: [it(1)], dou: [it(3)], v: { nivel: 4 }, tipo: 'upgrade', pct: -2 }, o);
  const L = {
    1: { v: 5 }, // verde
    2: { v: 0.1 }, // vermelho
  };
  const lista = [
    base({ ad: ['a', AGORA - 60000, 1, 'a'] }), // upgrade −2%: margem 5 + giro 4 = 9
    base({ ad: ['b', AGORA - 60000, 1, 'b'], tipo: 'downgrade', pct: 14 }), // margem 7 + 4 = 11
    base({ ad: ['c', AGORA - 45 * 60000, 1, 'c'] }), // mesma nota do a, mais velho: depois
    base({ ad: ['d', AGORA - 60000, 1, 'd'], rec: [it(2)] }), // vermelho no Recebo
    base({ ad: ['e', AGORA - 60000, 1, 'e'], v: { nivel: 2 } }), // só justa
  ];
  const r = melhoresTrades(lista, L, 10).map((x) => x.ad[0]);
  assert.deepEqual(r, ['b', 'a', 'c']);
  // Alvo no Recebo vem primeiro, mesmo com nota menor.
  lista.push(base({ ad: ['f', AGORA - 60000, 1, 'f'], pct: -6, alvos: ['x1'] }));
  assert.deepEqual(melhoresTrades(lista, L, 10).map((x) => x.ad[0]), ['f', 'b', 'a', 'c']);
});

test('/th help: páginas dentro dos limites do Discord e navegação', async () => {
  const { PAGINAS, paginaAjuda, paginaDoClique } = await import('../src/discord/ajuda.js');
  assert.ok(PAGINAS.length <= 25);
  const conta = (cs) => cs.reduce((n, c) => n + 1 + conta(c.components || []) + (c.accessory ? 1 : 0), 0);
  for (let k = 0; k < PAGINAS.length; k++) {
    const b = paginaAjuda(k);
    assert.ok(conta(b.components) <= 40);
    const txt = JSON.stringify(b);
    assert.ok(!txt.includes('####'));
    assert.ok(PAGINAS[k].c.length < 3500);
    const menu = b.components[0].components.at(-1).components[0];
    assert.equal(menu.options.filter((o) => o.default).length, 1);
    assert.ok(menu.options.every((o) => o.label.length <= 100));
  }
  assert.equal(paginaAjuda(0, 64).flags & 64, 64);
  assert.equal(paginaAjuda(99).components[0].components[0].content.includes('página ' + PAGINAS.length + ' de'), true);
  assert.equal(paginaDoClique('th:help:3'), 3);
  assert.equal(paginaDoClique('th:help:menu', ['7']), 7);
  assert.equal(paginaDoClique('th:atualizar'), null);
  assert.ok(COMANDOS[0].options.some((o) => o.name === 'help'));
});

test('🔄 dos canais: botão no topo e trava', async () => {
  const { pegarTrava } = await import('../src/discord/atualizar.js');
  assert.ok(JSON.stringify(cartaoTopoBest([], null, AGORA)).includes('th:atu:best'));
  const m = new Map();
  const env = { TH: { get: async (k) => m.get(k) || null, put: async (k, v) => void m.set(k, v) } };
  const t0 = Date.UTC(2026, 11, 3, 12, 7, 0); // minuto 7: fora do cron
  assert.equal(await pegarTrava(env, 'g:u', t0), null);
  assert.equal(await pegarTrava(env, 'g:u', t0 + 1000), 'ocupado');
  assert.equal(await pegarTrava(env, 'g:v', Date.UTC(2026, 11, 3, 12, 14, 10)), 'cron');
});

test('📨 spam-trade: grupos, fila e botões', async () => {
  const { agruparSpam, proximaDaFila, enviadosDoGrupo, limparMarcas } = await import('../src/regras/spam.js');
  const { cartaoGrupoSpam, cartaoFilaSpam } = await import('../src/discord/cartoes.js');
  const it = (id) => ({ id: String(id), nome: 'Item ' + id, rap: 5000, value: 5000, dem: 3 });
  const tr = (ad, u, t, dou, extra) => Object.assign({
    ad: [ad, t, u, 'user' + u], rec: [it(1)], dou: dou.map(it), tr: { value: 5000, robux: 0 }, td: { value: 4700 },
    v: { nivel: 3, titulo: 'Vale a pena' }, tipo: 'upgrade', parte: 'bons', pct: 6, mesmo: [],
  }, extra);
  const L = { 1: { v: 5 }, 9: { v: 0.1 } };
  const lista = [
    tr('a', 10, AGORA - 60000, [3]),
    tr('b', 11, AGORA - 30000, [3, 4]),
    tr('c', 12, AGORA - 90000, [3]),
    tr('d', 10, AGORA - 10000, [3]), // mesma pessoa, mais novo: fica este
    tr('e', 13, AGORA, [3], { v: { nivel: 2, titulo: 'Justa' } }), // fora: só justa
    tr('f', 14, AGORA, [3], { rec: [it(9)] }), // sozinho e vermelho
  ];
  const g = agruparSpam(lista, L);
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].pessoas.map((r) => r.ad[0]), ['d', 'b', 'c']);
  assert.deepEqual(g[0].douComum.map((i) => i.id), ['3']);
  const marcas = limparMarcas({ [g[0].k]: { 10: AGORA - 1000, 12: AGORA - 25 * 3600000 } }, AGORA);
  assert.equal(enviadosDoGrupo(marcas, g[0].k, g[0].pessoas), 1);
  const fila = { g: g[0].k, nome: 'Item 1', pessoas: g[0].pessoas, pul: ['11'], fotos: {}, linhas: L };
  assert.equal(proximaDaFila(fila, marcas), 2);
  const c = JSON.stringify(cartaoGrupoSpam(g[0], 1, {}, L));
  assert.ok(c.includes('th:spam:go:1') && c.includes('Continuar (2/3)'));
  const e = cartaoFilaSpam(fila, marcas, 2, false);
  const ids = JSON.stringify(e).match(/th:spam:[^"]+/g);
  assert.ok(ids.includes('th:spam:prox:1:12') && ids.every((x) => x.length <= 100));
  assert.ok(JSON.stringify(cartaoFilaSpam(fila, marcas, -1, false)).includes('Pronto: 1/3'));
});

test('folga nos pedidos: hash sem horário e contador', async () => {
  const { hashCorpo } = await import('../src/discord/atualizar.js');
  const { pedidos, zerarPedidos, semFolga, CORTE_PEDIDOS } = await import('../src/pedidos.js');
  const a = { components: [{ type: 10, content: 'Atualizado <t:100:R> · 3 trades' }] };
  const b = { components: [{ type: 10, content: 'Atualizado <t:999:R> · 3 trades' }] };
  const c = { components: [{ type: 10, content: 'Atualizado <t:999:R> · 4 trades' }] };
  assert.equal(hashCorpo(a), hashCorpo(b));
  assert.notEqual(hashCorpo(b), hashCorpo(c));
  zerarPedidos();
  assert.equal(pedidos(), 0);
  assert.equal(semFolga(), false);
  assert.equal(semFolga(CORTE_PEDIDOS), true);
});

test('comando e convite', () => {
  assert.equal(COMANDOS[0].name, 'th');
  assert.equal(COMANDOS[0].options[0].name, 'setup');
  assert.equal(COMANDOS[0].options[1].name, 'avaliar');
  assert.equal(PERM_CONVITE, String(268435456 + 16 + 1024 + 2048 + 16384 + 65536));
});
