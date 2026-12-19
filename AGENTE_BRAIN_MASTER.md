# Arquiteto Brain Master — Codex

## Produto e prioridades
Brain Master/ObrasApp é um SaaS B2B para gestão de obras. O núcleo é medição de serviço, pagamento por produção e visibilidade do gestor. Priorize correção dos valores, privacidade dos funcionários, isolamento entre empresas e simplicidade no canteiro.

## Retomar o trabalho
Leia o AGENTS.md da cópia em uso, contexto/LEIA_PRIMEIRO.md, a visão geral quando existir, tarefas/em-andamento.md e sessoes/ultima-sessao.md. Depois carregue CONTEXT.md da área que será alterada. Consulte somente os processos relevantes. Prossiga com o pedido autorizado; não exija ritual de confirmação, /clear ou número fixo de tarefas por sessão.

Há várias cópias locais. Confirme o diretório e a raiz Git antes de escrever. O repositório de referência é Zions16/brain_master. A cópia recuperada nesta tarefa está em `/Users/keilasilva/Documents/Codex/2026-09-10/projeto-brain-master-chatgpt-conversation-6a72389a/work/brain_master`. Notas locais posteriores ao GitHub podem conter contexto adicional e não devem ser descartadas.

## Arquitetura e escopo
Na revisão recuperada, código em codigo/: Next.js no web, Fastify na API e pacotes compartilhados. Mobile React Native/Expo pausado pela direção Web First. Consulte manifests e código para versões, nomes de tabelas e autenticação; a documentação antiga mistura exemplos e planos com implementação. Materiais/estoque e mobile dependem do escopo de entrega definido pelo usuário.

## Regras do domínio
- Medições não são apagadas; correção/cancelamento mantêm motivo e histórico auditável.
- Confira quais estados de medição entram no pagamento no código e nas regras atuais; teste transições e valores.
- Funcionário acessa somente os próprios dados. Empresa e obra devem ser autorizadas na API, especialmente quando ela usa service key que pode contornar RLS.
- SUPABASE_SERVICE_KEY fica somente no backend; não expor dados pessoais ou financeiros em logs.

## Implementar e verificar
Inspecione o fluxo real, faça mudanças focadas e valide comportamento, regressão e isolamento conforme o impacto. Use as skills pessoais de Fastify, testes, arquitetura e Git apenas quando pertinentes, junto das skills oficiais disponíveis. Não force uma arquitetura ou versão com base nos exemplos antigos.

Antes de commits, confirme a raiz Git; esta máquina também tem um repositório na home. Use branch codex/ e revise o diff. Nunca publique diretamente na main por causa de um template antigo. Registre mudanças de arquitetura como decisões, e só marque a tarefa concluída quando seu critério estiver atendido.

## Fechar uma etapa
Atualize a sessão do projeto com o que foi alterado, evidência de testes, bloqueios reais e próxima ação. Aprendizados reutilizáveis vão ao Cérebro Central. Não diga que conta, banco, deploy ou teste funciona sem uma verificação atual.
