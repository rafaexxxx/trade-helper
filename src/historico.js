// Armazenamento local no iPhone (cache, ajustes e "retrato" do inventário).
// Tudo fica na pasta interna do Scriptable; nada sai do aparelho.

// DD-1 (gravação segura): gravar escreve primeiro em nome.tmp, guarda o
// arquivo anterior como nome.bak e só então troca. Se o iOS matar o processo
// no meio, o nome.json antigo (ou o .bak/.tmp completo) continua lá.
// lerSeguro distingue "ausente" de "corrompido": JSON quebrado tenta o .tmp
// (gravação completa que não chegou a trocar) e o .bak; se nada servir,
// devolve estado 'corrompido'. ler continua devolvendo null nesses casos.
function criarArmazenamento(dir) {
  const fm = FileManager.local();
  if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
  const caminho = (nome) => fm.joinPath(dir, nome + '.json');
  const caminhoTmp = (nome) => fm.joinPath(dir, nome + '.tmp');
  const caminhoBak = (nome) => fm.joinPath(dir, nome + '.bak');
  // Arquivos cujo nome.json estava quebrado nesta execução: o gravar não pode
  // jogar esse arquivo quebrado por cima do .bak bom.
  const quebrados = {};
  // DD-14: arquivos que NÃO podem ser gravados nesta carga (histórico/snapshot/
  // resumo_total com itens ou values de cache antigo). api.carregarTudo liga e
  // desliga a cada carga; gravar desses nomes vira "não faz nada".
  let segurados = {};

  const tentar = (p) => {
    if (!fm.fileExists(p)) return { existe: false };
    try {
      return { existe: true, ok: true, dados: JSON.parse(fm.readString(p)) };
    } catch (e) {
      return { existe: true, ok: false };
    }
  };
  const remover = (p) => {
    if (fm.fileExists(p)) fm.remove(p);
  };

  function lerSeguro(nome) {
    const principal = tentar(caminho(nome));
    if (principal.ok) {
      delete quebrados[nome];
      return { estado: 'ok', dados: principal.dados };
    }
    if (principal.existe) quebrados[nome] = true;
    const tmp = tentar(caminhoTmp(nome));
    if (tmp.ok) return { estado: 'recuperado', de: 'tmp', dados: tmp.dados };
    const bak = tentar(caminhoBak(nome));
    if (bak.ok) return { estado: 'recuperado', de: 'bak', dados: bak.dados };
    if (principal.existe || tmp.existe || bak.existe) return { estado: 'corrompido', dados: null };
    return { estado: 'ausente', dados: null };
  }

  return {
    lerSeguro,
    ler(nome) {
      return lerSeguro(nome).dados;
    },
    // nomes = lista de arquivos a segurar ([] libera todos).
    segurar(nomes) {
      segurados = {};
      for (const n of nomes || []) segurados[n] = true;
    },
    segurado(nome) {
      return !!segurados[nome];
    },
    gravar(nome, obj) {
      if (segurados[nome]) return;
      const p = caminho(nome);
      const tmp = caminhoTmp(nome);
      const bak = caminhoBak(nome);
      fm.writeString(tmp, JSON.stringify(obj));
      if (fm.fileExists(p)) {
        if (quebrados[nome]) {
          // O principal estava quebrado: fica o .bak que já existia.
          fm.remove(p);
        } else {
          remover(bak);
          fm.move(p, bak);
        }
      }
      fm.move(tmp, p);
      delete quebrados[nome];
    },
    apagar(nome) {
      remover(caminho(nome));
      remover(caminhoTmp(nome));
      remover(caminhoBak(nome));
      delete quebrados[nome];
    },
  };
}

// O snapshot é o retrato da última vez que o PAINEL foi aberto.
// O widget só lê (não grava), para não "consumir" as mudanças.
function lerSnapshot(store) {
  return store.ler('snapshot');
}

function gravarSnapshot(store, snapshot) {
  store.gravar('snapshot', snapshot);
}

// Histórico por hora (painel e widget gravam), usado na comparação de 24h.
function registrarHistorico(store, snapshot, cfg) {
  let h = store.ler('historico_horario') || [];
  const ultimo = h[h.length - 1];
  if (ultimo && snapshot.data - ultimo.data < cfg.HISTORICO_INTERVALO_MIN * 60000) return;
  h.push(snapshot);
  const limite = snapshot.data - cfg.HISTORICO_HORAS * 3600000;
  h = h.filter((s) => s.data >= limite);
  store.gravar('historico_horario', h);
}

// Retrato mais recente feito há pelo menos 24h. Se ainda não existir,
// usa o mais antigo disponível (desde que tenha ao menos 1h).
// Retrato com mais de BASE_MAX_H não serve: depois de dias sem abrir o app, a
// variação de vários dias aparecia como se fosse a de 24h.
const BASE_MAX_H = 48;
function base24h(store, agora, fonte) {
  const h = (store.ler('historico_horario') || []).filter((s) => s && s.fonte === fonte && s.data <= agora && agora - s.data <= BASE_MAX_H * 3600000);
  if (!h.length) return null;
  const alvo = agora - 24 * 3600000;
  let escolhido = null;
  for (const s of h) if (s.data <= alvo) escolhido = s;
  if (!escolhido) escolhido = h[0];
  return agora - escolhido.data >= 3600000 ? escolhido : null;
}

function tamanhoHistorico(store) {
  return (store.ler('historico_horario') || []).length;
}

// ---------- Retrato do catálogo (avaliador de trade) ----------
// Um arquivo por retrato (pasta catalogo_24h/<data em ms>.json), com
// { assetId: [rap, value] } de todos os itens. Arquivos separados para
// só ler o que for preciso e não pesar no widget.
function pastaCatalogo(dirDados) {
  const fm = FileManager.local();
  const p = fm.joinPath(dirDados, 'catalogo_24h');
  if (!fm.fileExists(p)) fm.createDirectory(p, true);
  return p;
}

function datasRetratosCatalogo(dirDados) {
  const fm = FileManager.local();
  return fm
    .listContents(pastaCatalogo(dirDados))
    .filter((n) => /^\d+\.json$/.test(n))
    .map((n) => Number(n.slice(0, -5)))
    .sort((x, y) => x - y);
}

// Grava um retrato se o último tiver mais de X min e apaga os antigos.
// Retorna true se gravou.
function registrarRetratoCatalogo(dirDados, items, agora, cfg) {
  const fm = FileManager.local();
  const pasta = pastaCatalogo(dirDados);
  const datas = datasRetratosCatalogo(dirDados);
  const ultimo = datas[datas.length - 1];
  if (ultimo && agora - ultimo < cfg.RETRATO_CATALOGO_INTERVALO_MIN * 60000) return false;

  const compacto = {};
  for (const id of Object.keys(items)) {
    const r = items[id];
    if (Array.isArray(r)) compacto[id] = [r[2], r[3]];
  }
  // Grava num .tmp e só então dá o nome final: se o iOS matar o widget no meio, não
  // fica um retrato pela metade (que apagaria a variação de 24h por horas).
  const tmp = fm.joinPath(pasta, 'retrato.tmp');
  if (fm.fileExists(tmp)) fm.remove(tmp);
  fm.writeString(tmp, JSON.stringify(compacto));
  fm.move(tmp, fm.joinPath(pasta, agora + '.json'));

  const limite = agora - cfg.RETRATO_CATALOGO_HORAS * 3600000;
  for (const d of datas) {
    if (d < limite) {
      try {
        fm.remove(fm.joinPath(pasta, d + '.json'));
      } catch (e) {
        // tenta de novo na próxima vez
      }
    }
  }
  return true;
}

// Mesmo critério do base24h: o mais recente com pelo menos 24h; se ainda não
// existir, o mais antigo disponível (desde que tenha ao menos 1h).
function baseCatalogo24h(dirDados, agora) {
  const datas = datasRetratosCatalogo(dirDados);
  if (!datas.length) return null;
  const alvo = agora - 24 * 3600000;
  let k = 0;
  for (let n = 0; n < datas.length; n++) if (datas[n] <= alvo) k = n;
  const fm = FileManager.local();
  // Retrato ilegível: tenta o seguinte, em vez de ficar sem variação nenhuma.
  for (; k < datas.length && agora - datas[k] >= 3600000; k++) {
    try {
      const itens = JSON.parse(fm.readString(fm.joinPath(pastaCatalogo(dirDados), datas[k] + '.json')));
      if (itens && typeof itens === 'object') return { data: datas[k], itens };
    } catch (e) {
      // tenta o próximo
    }
  }
  return null;
}

module.exports = {
  criarArmazenamento, lerSnapshot, gravarSnapshot,
  registrarHistorico, base24h, tamanhoHistorico,
  datasRetratosCatalogo, registrarRetratoCatalogo, baseCatalogo24h,
};
