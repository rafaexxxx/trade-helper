// Contador de subrequests (fetch para fora) por execução. O plano grátis da
// Cloudflare deixa 50 por execução; KV não entra nessa conta.
// O fetch global é embrulhado uma vez; cada execução (cron ou pedido) zera o
// contador no começo. Se o isolate atender 2 execuções ao mesmo tempo, o número
// é aproximado (serve para o log e para o corte de segurança).

export const LIMITE_PEDIDOS = 50;
export const CORTE_PEDIDOS = 45; // daqui para cima, o resto fica para a próxima rodada

let n = 0;
export const pedidos = () => n;
export const zerarPedidos = () => {
  n = 0;
};
export const semFolga = (reserva) => n + (reserva || 0) >= CORTE_PEDIDOS;
export const logPedidos = (onde) => console.log('pedidos: ' + n + '/' + LIMITE_PEDIDOS + (onde ? ' (' + onde + ')' : ''));

export function instalarContador() {
  if (globalThis.__thContador || typeof globalThis.fetch !== 'function') return;
  const original = globalThis.fetch;
  globalThis.fetch = function (...args) {
    n++;
    return original.apply(globalThis, args);
  };
  globalThis.__thContador = true;
}
