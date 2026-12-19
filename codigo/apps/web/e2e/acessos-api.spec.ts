import { expect, test } from '@playwright/test'

test.skip(process.env.E2E_ACESSOS_LOCAL !== '1', 'Somente API local com respostas fictícias')
test('gestor cria, oculta, renova e revoga código, convida e cancela', async ({ page, baseURL }) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw new Error('Somente local')
  await page.setViewportSize({ width: 412, height: 860 })
  await page.context().addCookies([{ name: 'bm_access', value: 'teste', url: baseURL, httpOnly: true }])
  let criado = false,
    ativo = true,
    convite = ''
  const pessoa = { id: 'eng', nome: 'Ana Teste', perfil: 'ENGENHEIRO', ativo: true }
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname
    const ok = (data: unknown) => route.fulfill({ json: { data } })
    if (path === '/api/sessao/eu')
      return ok({ id: 'gestor', perfil: 'GESTOR', empresa: { id: 'alfa' }, nome: 'Gestor' })
    if (path.endsWith('/usuarios'))
      return ok(criado ? [{ ...pessoa, codigo_acesso_gerado_em: ativo ? '2026-12-18' : null }] : [])
    if (path.endsWith('/engenheiros')) {
      expect(req.postDataJSON()).toEqual({ nome: pessoa.nome })
      criado = true
      return ok({ ...pessoa, codigo_acesso: 'CODIGO-FICTICIO' })
    }
    if (path.endsWith('/eng/regenerar-token')) return ok({ ...pessoa, codigo_acesso: 'NOVO-FICTICIO' })
    if (path.endsWith('/eng/revogar-codigo')) {
      ativo = false
      return route.fulfill({ status: 204 })
    }
    if (path.endsWith('/convites/c1')) {
      expect(req.method()).toBe('DELETE')
      convite = 'revogado'
      return route.fulfill({ status: 204 })
    }
    if (path.endsWith('/convites')) {
      if (req.method() === 'POST') {
        expect(req.postDataJSON()).toEqual({ email: 'teste@example.invalid', perfil: 'COMPRAS' })
        convite = 'pendente'
      }
      const item = { id: 'c1', email: 'teste@example.invalid', perfil: 'COMPRAS', situacao: convite }
      return ok(req.method() === 'POST' ? item : convite ? [item] : [])
    }
    return ok({ aprovacoes: 0 })
  })
  page.on('dialog', (d) => d.accept())
  await page.goto('/engenheiros')
  const clicar = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.getByLabel('Nome completo').fill(pessoa.nome)
  await clicar('Criar e gerar código')
  await expect(page.getByText('CODIGO-FICTICIO')).toBeVisible()
  await clicar('Ocultar e voltar')
  await expect(page.getByText('CODIGO-FICTICIO')).toHaveCount(0)
  await clicar('Gerar novo código')
  await expect(page.getByText('NOVO-FICTICIO')).toBeVisible()
  await clicar('Ocultar e voltar')
  await clicar('Revogar código')
  await expect(page.getByText('Código revogado e sessões encerradas.')).toBeVisible()
  await page.getByLabel('E-mail', { exact: true }).fill('teste@example.invalid')
  await page.getByRole('combobox').selectOption('COMPRAS')
  await clicar('Enviar convite')
  await clicar('Cancelar convite')
  await expect(page.getByText(/Compras · revogado/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
