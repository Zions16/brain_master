// IP do cliente para o bloqueio de tentativas.
//
// O web fala com a API por um BFF (servidor do Next): sem cuidado, todos os
// usuários do web pareceriam vir do mesmo IP e um atacante bloquearia o login
// de todo mundo. O BFF então envia o IP real em `x-bm-ip-cliente`, autenticado
// por `x-bm-bff: <BFF_SEGREDO>`. Sem o segredo certo o cabeçalho é ignorado —
// um cliente direto (mobile) não consegue falsificar o próprio IP.
import { timingSafeEqual } from 'crypto'
import type { FastifyRequest } from 'fastify'
import { config } from './config'

const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/
const IPV6 = /^[0-9a-f:]+$/i

function segredoConfere(recebido: string, esperado: string): boolean {
  const a = Buffer.from(recebido)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function ipDoCliente(request: FastifyRequest): string {
  const segredo = config().bffSegredo
  const doBff = request.headers['x-bm-bff']
  const informado = request.headers['x-bm-ip-cliente']
  if (segredo && typeof doBff === 'string' && typeof informado === 'string' && segredoConfere(doBff, segredo)) {
    const ip = informado.trim()
    if (ip.length <= 45 && (IPV4.test(ip) || IPV6.test(ip))) return ip
  }
  return request.ip
}
