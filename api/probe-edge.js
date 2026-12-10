// Temporal: diagnóstico desde la red edge de Vercel.
export const config = { runtime: 'edge' };
import { probe } from './probe.js';
export default async function handler() {
  return new Response(JSON.stringify(await probe()), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
