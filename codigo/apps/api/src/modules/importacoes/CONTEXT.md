# CONTEXT — Importações (Central de Importação)

## LEIA PRIMEIRO
- Só ANÁLISE e REVISÃO: `POST /` analisa com `@brain-master/importacao` e guarda em `importacao`
  (status `em_revisao`) via `rpc('bm_registrar_importacao')` — arquivo + importação na mesma transação.
- **Nunca** grava em cliente/contrato/local/item/boletim/NF aqui. Gravar = aprovação humana (próxima etapa).
- Tudo filtrado por `empresa_id` da sessão; de outra empresa → 404. Só GESTOR (`importacao.*`).
- Duplicidade: sha256 único por empresa → 409 `ARQUIVO_JA_ENVIADO`.
- Conteúdo do arquivo não é guardado nem logado. Importação decidida não muda (trigger RN-052).
- Testes: `test/integracao/importacao.test.ts`. Detalhes: `docs/NUCLEO_CONTRATUAL.md`.
