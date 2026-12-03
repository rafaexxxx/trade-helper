// Comando de barra do bot e as duas rotas de ajuda:
//   /dc/registrar?k=SENHA_SETUP  registra (ou atualiza) o /th no Discord
//   /dc/convite                  abre o link de convite com as permissões certas
// O mesmo registro pode ser feito pelo script scripts/registrar-discord.mjs.

import { discord, discordLigado, PERM, PERM_CONVITE } from './api.js';
import { texto } from '../util.js';

export const COMANDOS = [
  {
    name: 'th',
    description: 'Trade Helper',
    type: 1,
    contexts: [0], // só em servidor
    integration_types: [0],
    // Só quem pode Gerenciar o servidor vê o comando (o dono pode mudar em
    // Configurações do servidor > Integrações).
    default_member_permissions: String(PERM.SERVIDOR),
    options: [
      { type: 1, name: 'setup', description: 'Liga o Trade Helper e cria sua área privada neste servidor' },
      { type: 1, name: 'help', description: 'Tutorial: trade de Limiteds do zero e como usar o bot' },
      {
        type: 1,
        name: 'avaliar',
        description: 'Veredito de uma trade (o que você dá e o que recebe)',
        options: [
          { type: 3, name: 'dou', description: 'Itens que você dá: nome, sigla ou id, separados por vírgula', required: true, max_length: 400 },
          { type: 3, name: 'recebo', description: 'Itens que você recebe: nome, sigla ou id, separados por vírgula', required: true, max_length: 400 },
        ],
      },
    ],
  },
];

export async function registrarComandos(url, env) {
  if (!env.SENHA_SETUP || url.searchParams.get('k') !== env.SENHA_SETUP) return texto('senha errada', 403);
  if (!discordLigado(env)) return texto('Falta o segredo DISCORD_TOKEN (ou DISCORD_APP_ID/DISCORD_PUBLIC_KEY no wrangler.toml).', 503);
  const r = await discord(env, 'PUT', '/applications/' + env.DISCORD_APP_ID + '/commands', COMANDOS);
  if (r.erro) return texto('O Discord recusou: ' + r.erro, 502);
  return texto('Pronto: ' + (r.json || []).map((c) => '/' + c.name).join(', ') + ' registrado. Pode levar alguns minutos para aparecer.');
}

export function linkConvite(env) {
  if (!env.DISCORD_APP_ID) return null;
  return (
    'https://discord.com/oauth2/authorize?client_id=' + encodeURIComponent(env.DISCORD_APP_ID) +
    '&scope=bot%20applications.commands&permissions=' + PERM_CONVITE
  );
}
