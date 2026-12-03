// Registra o comando /th no Discord pelo computador (alternativa à rota
// /dc/registrar?k=SENHA do Worker, que faz a mesma coisa pelo navegador).
//
// Uso (PowerShell, na pasta nuvem):
//   $env:DISCORD_TOKEN = "<token do bot>"; $env:DISCORD_APP_ID = "<application id>"
//   node scripts/registrar-discord.mjs
// O token NUNCA vai para arquivo: só na variável da janela do terminal.

import { COMANDOS } from '../src/discord/comandos.js';

const token = process.env.DISCORD_TOKEN;
const app = process.env.DISCORD_APP_ID;
if (!token || !app) {
  console.error('Defina DISCORD_TOKEN e DISCORD_APP_ID antes de rodar.');
  process.exit(1);
}

const resp = await fetch('https://discord.com/api/v10/applications/' + app + '/commands', {
  method: 'PUT',
  headers: { Authorization: 'Bot ' + token, 'Content-Type': 'application/json' },
  body: JSON.stringify(COMANDOS),
});
const txt = await resp.text();
if (!resp.ok) {
  console.error('O Discord recusou (HTTP ' + resp.status + '): ' + txt.slice(0, 300));
  process.exit(1);
}
console.log('Pronto: /' + JSON.parse(txt).map((c) => c.name).join(', /') + ' registrado.');
