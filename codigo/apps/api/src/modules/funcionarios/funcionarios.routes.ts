import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { exigirFuncionario } from '../../lib/acesso'
import {
  handleListarFuncionarios,
  handleBuscarFuncionario,
  handleCriarFuncionario,
  handleEditarFuncionario,
  handleCalcularProducao,
  handleListarMedicoesDoFuncionario,
  handleListarPagamentosDoFuncionario,
  handleBuscarMeuPerfil,
  handleRegenerarCodigo,
  handleRevogarCodigo,
} from './funcionarios.controller'

import { alocacoes } from './alocacoes'

export async function funcionariosRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)
  alocacoes(app)

  // ENGENHEIRO: só funcionários alocados nas obras vinculadas (decisão aprovada).
  // FUNCIONARIO: só os próprios registros (RN-032).
  app.get('/', { preHandler: [exigir('funcionarios.listar')], handler: handleListarFuncionarios })
  app.post('/', { preHandler: [exigir('funcionarios.gerenciar')], handler: handleCriarFuncionario })
  // rota estática antes de /:id
  app.get('/me', { preHandler: [exigir('funcionarios.meu_perfil')], handler: handleBuscarMeuPerfil })

  const producao = [exigir('funcionarios.producao'), exigirFuncionario('funcionarios.producao')]
  app.get('/:id/producao', { preHandler: producao, handler: handleCalcularProducao })
  app.get('/:id/medicoes', { preHandler: producao, handler: handleListarMedicoesDoFuncionario })
  app.get('/:id/pagamentos', { preHandler: producao, handler: handleListarPagamentosDoFuncionario })

  app.post('/:id/regenerar-codigo', {
    preHandler: [exigir('funcionarios.regenerar_codigo'), exigirFuncionario('funcionarios.regenerar_codigo')],
    handler: handleRegenerarCodigo,
  })
  app.post('/:id/revogar-codigo', {
    preHandler: [exigir('funcionarios.regenerar_codigo'), exigirFuncionario('funcionarios.regenerar_codigo')],
    handler: handleRevogarCodigo,
  })
  app.get('/:id', { preHandler: [exigir('funcionarios.ver'), exigirFuncionario('funcionarios.ver')], handler: handleBuscarFuncionario })
  app.patch('/:id', { preHandler: [exigir('funcionarios.gerenciar')], handler: handleEditarFuncionario })
}
