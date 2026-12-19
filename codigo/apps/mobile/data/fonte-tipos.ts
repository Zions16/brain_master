// Forma comum das fontes de dados do app (uma por modo de dados).
import type { ModoDados, PerfilAutenticado, RepositorioApp } from '@brain-master/contracts'
import type { UsuarioSessao } from '@/lib/sessao'

/** Autenticação real (modo api). No modo demo é null: o login é simulado. */
export interface AutenticacaoApp {
  entrarComEmail(email: string, senha: string): Promise<UsuarioSessao>
  entrarComCodigo(codigo: string): Promise<UsuarioSessao>
  cadastrar(dados: { nome_empresa: string; nome_gestor: string; email: string; senha: string }): Promise<UsuarioSessao>
  recuperarSenha(email: string): Promise<void>
  /** Encerra a sessão na API e apaga o refresh do aparelho. */
  sair(): Promise<void>
  /** Perfil real (nome, e-mail, empresa, permissões). */
  perfil(): Promise<PerfilAutenticado>
  /** Encerra as sessões de todos os aparelhos (inclusive este). */
  encerrarTodas(): Promise<void>
}

export interface FonteDados {
  medicoes?: ReturnType<typeof import('@brain-master/api-client').criarMedicoes>
  obras?: ReturnType<typeof import('@brain-master/api-client').criarObras>
  servicos?: ReturnType<typeof import('@brain-master/api-client').criarServicos>
  equipe?: import('@brain-master/api-client').EquipeApi
  folha?: import('@brain-master/api-client').LeituraFolha
  modo: ModoDados
  repo: RepositorioApp
  /** Executado antes de abrir as telas (demo: carrega a base; api: restaura a sessão). */
  preparar(): Promise<void>
  auth: AutenticacaoApp | null
}
