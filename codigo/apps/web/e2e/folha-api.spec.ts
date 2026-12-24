import { expect, test } from '@playwright/test'

test.skip(process.env.E2E_FOLHA_LOCAL !== '1', 'Requer o build API local com respostas fictícias')
for (const width of [412, 1440]) {
  test('Histórico da folha com paginação e filtro em ' + width, async ({ page, baseURL }) => {
    if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw new Error('Somente local')
    await page.setViewportSize({ width, height: 850 })
    await page.context().addCookies([{ name: 'bm_access', value: 'teste', url: baseURL, httpOnly: true }])
    await page.route('**/api/**', route => {
      const url = new URL(route.request().url())
      if (url.pathname === '/api/sessao/eu') return route.fulfill({ json: { data: {
        id: 'gestor', perfil: 'GESTOR', empresa: { id: 'alfa' }, nome: 'Teste',
      } } })
      if (!url.pathname.endsWith('/folha/lotes')) return route.fulfill({ json: { data: { aprovacoes: 0 } } })
      const pagina = Number(url.searchParams.get('pagina'))
      const lotes = url.searchParams.get('mes') === '2026-10' ? [] : [{
        id: 'teste00' + pagina, inicio: '2026-11-01', total_bruto: '1234.56', banco_ispb: null,
      }]
      return route.fulfill({ json: { data: { pagina, lotes, tem_mais: pagina === 1 && !!lotes.length } } })
    })
    await page.goto('/financeiro/pagamentos')
    await expect(page.getByText(/Lote teste001/)).toBeVisible({ timeout: 30000 })
    await expect(page.getByText(/1\.234,56/)).toBeVisible()
    await page.getByRole('button', { name: 'Próxima' }).click()
    await expect(page.getByText(/Lote teste002/)).toBeVisible()
    await page.getByLabel('Mês de referência').fill('2026-10')
    await expect(page.getByText(/Nenhum lote encontrado/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Anterior' })).toBeDisabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}
