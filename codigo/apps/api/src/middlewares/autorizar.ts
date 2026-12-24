// Autorização por AÇÃO, a partir da matriz única de permissões
// (@brain-master/permissoes). O escopo (empresa / obras vinculadas / próprio)
// é conferido em seguida por `exigirObra`/`exigirFuncionario` (lib/acesso.ts)
// ou dentro do serviço, nas listagens.
import type { FastifyRequest } from 'fastify'
import { pode, type Acao } from '@brain-master/permissoes'
import { erros } from '../lib/app-error'

export function exigir(acao: Acao) {
  return async (request: FastifyRequest) => {
    if (!request.usuario || !pode(request.usuario.perfil, acao)) {
      throw erros.semPermissao()
    }
  }
}
