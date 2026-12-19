// Tokens opacos de uso único (convite, recuperação de senha).
// 32 bytes aleatórios em base64url; no banco fica só o SHA-256.
import { createHash, randomBytes } from 'crypto'

export function hashTokenOpaco(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function gerarTokenOpaco(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url')
  return { token, hash: hashTokenOpaco(token) }
}
