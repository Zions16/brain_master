import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto'

function chave(uso: string) {
  const valor = process.env.FOLHA_CHAVE_V1
  if (!valor || !/^[a-f0-9]{64}$/i.test(valor)) throw new Error('Cofre indisponível')
  return Buffer.from(
    hkdfSync('sha256', Buffer.from(valor, 'hex'), 'brain-master/folha/v1', uso, 32)
  )
}
export function proteger(contexto: string, dados: string) {
  const iv = randomBytes(12)
  const cifra = createCipheriv('aes-256-gcm', chave('dados'), iv)
  cifra.setAAD(Buffer.from(contexto))
  const bytes = Buffer.concat([cifra.update(dados, 'utf8'), cifra.final()])
  const protegido = 'v1.' + Buffer.concat([iv, cifra.getAuthTag(), bytes]).toString('base64url')
  const indice_conta = createHmac('sha256', chave('indice'))
    .update(JSON.stringify([contexto, dados]))
    .digest('hex')
  return { protegido, indice_conta }
}
export function abrir(contexto: string, valor: string) {
  if (!valor.startsWith('v1.')) throw new Error('Versão inválida')
  const bytes = Buffer.from(valor.slice(3), 'base64url')
  const cifra = createDecipheriv('aes-256-gcm', chave('dados'), bytes.subarray(0, 12))
  cifra.setAAD(Buffer.from(contexto))
  cifra.setAuthTag(bytes.subarray(12, 28))
  return Buffer.concat([cifra.update(bytes.subarray(28)), cifra.final()]).toString('utf8')
}
