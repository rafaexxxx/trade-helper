// Conversa com a API do Discord (REST v10) e constantes dos componentes.
//
// Segredo do Worker (nunca em arquivo; ver DISCORD.md):
//   DISCORD_TOKEN       token do bot (Developer Portal > Bot > Reset Token)
// Públicos, no [vars] do wrangler.toml:
//   DISCORD_PUBLIC_KEY  chave pública (General Information > Public Key)
//   DISCORD_APP_ID      id do aplicativo (General Information > Application ID)

export const API = 'https://discord.com/api/v10';

// Flags de mensagem
export const EFEMERA = 1 << 6; // 64: só quem usou o comando vê
export const V2 = 1 << 15; // 32768: components v2 (container, section...)

// Permissões (bits)
export const PERM = {
  VER: 1n << 10n, // View Channel
  ENVIAR: 1n << 11n, // Send Messages
  LINKS: 1n << 14n, // Embed Links
  HISTORICO: 1n << 16n, // Read Message History
  CANAIS: 1n << 4n, // Manage Channels
  CARGOS: 1n << 28n, // Manage Roles
  SERVIDOR: 1n << 5n, // Manage Server
};
// Convite do bot: Gerenciar cargos + Gerenciar canais + Ver + Enviar + Links + Histórico.
export const PERM_CONVITE = String(PERM.CARGOS | PERM.CANAIS | PERM.VER | PERM.ENVIAR | PERM.LINKS | PERM.HISTORICO);

export function discordLigado(env) {
  return !!(env.DISCORD_TOKEN && env.DISCORD_PUBLIC_KEY && env.DISCORD_APP_ID);
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Pedido à API com o token do bot. Em 429 espera o retry_after (até 2 vezes,
// no máximo 6 s cada). Devolve { status, json, erro }.
// semBot = true para as rotas de webhook da interação (não usam o token).
export async function discord(env, metodo, caminho, corpo, semBot) {
  const headers = { 'User-Agent': 'DiscordBot (https://github.com, 1.0) TradeHelper' };
  if (!semBot) headers.Authorization = 'Bot ' + env.DISCORD_TOKEN;
  if (corpo !== undefined) headers['Content-Type'] = 'application/json';
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const resp = await fetch(API + caminho, {
      method: metodo,
      headers,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
    const txt = await resp.text();
    let j = null;
    try {
      j = txt ? JSON.parse(txt) : null;
    } catch (e) {
      j = null;
    }
    if (resp.status === 429 && tentativa < 2) {
      const s = Number((j && j.retry_after) || resp.headers.get('retry-after') || 1);
      if (s > 6) return { status: 429, json: j, erro: 'limite do Discord (' + s + ' s)' };
      await espera(Math.ceil(s * 1000) + 100);
      continue;
    }
    const ok = resp.status >= 200 && resp.status < 300;
    return { status: resp.status, json: j, erro: ok ? null : 'HTTP ' + resp.status + ' ' + (txt || '').slice(0, 200) };
  }
  return { status: 429, json: null, erro: 'limite do Discord' };
}

// ---------- Componentes (components v2) ----------
// https://discord.com/developers/docs/components/reference

export const COR = { acc: 0x6f5cff, ok: 0x2fbf71, gry: 0xa3a8b2, bad: 0xf0475a };

export const texto = (content) => ({ type: 10, content: String(content).slice(0, 4000) });
export const separador = (grande) => ({ type: 14, divider: true, spacing: grande ? 2 : 1 });
// Seção com foto ao lado; sem foto vira só texto.
export const secao = (content, url) =>
  url ? { type: 9, components: [texto(content)], accessory: { type: 11, media: { url } } } : texto(content);
export const galeria = (url) => ({ type: 12, items: [{ media: { url } }] });
export const container = (cor, components) => ({ type: 17, accent_color: cor, components });
export const linhaBotoes = (...botoes) => ({ type: 1, components: botoes.filter(Boolean) });
export const botaoLink = (label, url) => ({ type: 2, style: 5, label, url });
export const botao = (label, custom_id, estilo, emoji) => {
  const b = { type: 2, style: estilo || 2, label, custom_id };
  if (emoji) b.emoji = { name: emoji };
  return b;
};
