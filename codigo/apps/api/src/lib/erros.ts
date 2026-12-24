import { FastifyReply } from 'fastify'
import { enviarErro } from './app-error'

/**
 * Resposta de erro padrão dos controllers: { statusCode, code, message, error }.
 * Aceita AppError e os objetos legados { statusCode, message } dos serviços.
 * O 3º parâmetro (nome HTTP) ficou obsoleto: o nome vem do status.
 */
export function responderErro(reply: FastifyReply, err: unknown, _nomeLegado?: string) {
  return enviarErro(reply, err)
}
