// Navegação da análise financeira no modo DEMO (dados fictícios).
// Rodar com o web em modo demo: E2E_BASE_URL=http://localhost:3456 npx playwright test e2e/analise-financeira.spec.ts
import { expect, test, type Page } from '@playwright/test'

async function entrarComo(page: Page, perfil: RegExp) {
  await page.context().clearCookies()
  await page.goto('/login')
  await page.evaluate(() => window.localStorage.clear())
  await page.goto('/login')
  await page.getByRole('button', { name: perfil }).first().click()
  await page.waitForURL(/\/(dashboard|engenheiro|minha-producao|financeiro|materiais)/)
}

test.describe('análise financeira: drill-down e filtros', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComo(page, /Gestor/)
  })

  test('painel → resultado antes dos impostos, levando o filtro escolhido', async ({ page }) => {
    await page.getByLabel('Período').first().selectOption('mensal')
    await expect(page).toHaveURL(/periodo=mensal/)
    await page.getByRole('link', { name: /Resultado antes dos impostos/ }).first().click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/resultado\?.*periodo=mensal/)
    await expect(page.getByRole('heading', { name: 'Resultado antes dos impostos' })).toBeVisible()
    await expect(page.getByText('não lançados').first()).toBeVisible()
  })

  test('despesas → categoria → lançamento → volta com o filtro', async ({ page }) => {
    await page.goto('/financeiro/analise?periodo=trimestral&ano=2026&tri=4')
    await page.getByRole('link', { name: /Despesas indiretas/ }).first().click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/despesas\?.*tri=4/)
    await page.getByRole('link', { name: /Contabilidade e jurídico/ }).first().click()
    await expect(page).toHaveURL(/cat=administrativa/)
    await expect(page).toHaveURL(/sub=Contabilidade/)
    await page.getByRole('cell', { name: 'Contábil Recife Assessoria (fictício)' }).first().click()
    await expect(page.getByRole('heading', { name: 'Lançamento de despesa' })).toBeVisible()
    await expect(page.getByText('Responsável pelo lançamento')).toBeVisible()
    await page.getByRole('link', { name: 'Voltar para Despesas' }).click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/despesas\?.*tri=4/)
  })

  test('lucro bruto → obra → composição', async ({ page }) => {
    await page.goto('/financeiro/analise')
    await page.getByRole('link', { name: /Lucro bruto/ }).first().click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/lucro-bruto/)
    await page.getByRole('cell', { name: 'Galpão Logístico BR-232' }).click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/obras\/obra-galpao/)
    await expect(page.getByText('Composição financeira')).toBeVisible()
  })

  test('painel → gastos com funcionários → funcionário', async ({ page }) => {
    await page.getByRole('link', { name: /Gastos com funcionários/ }).first().click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/custos\/mao-de-obra/)
    const primeiro = page.locator('ul a[href*="/financeiro/analise/funcionarios/"]').first()
    await primeiro.click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/funcionarios\/[^/?]+/)
  })

  test('filtro na URL: mês, comparação com o ano anterior, abas e voltar', async ({ page }) => {
    await page.goto('/financeiro/analise?periodo=mensal&ano=2026&mes=11&cmp=ano_anterior')
    await expect(page.getByText('Novembro de 2026').first()).toBeVisible()
    await expect(page.getByText(/Comparado com 1 nov 2025/).first()).toBeVisible()
    await page.getByRole('link', { name: 'Rentabilidade por obra' }).click()
    await expect(page).toHaveURL(/obras\?periodo=mensal&ano=2026&mes=11&cmp=ano_anterior/)
    await page.goBack()
    await expect(page).toHaveURL(/\/financeiro\/analise\?periodo=mensal/)
  })

  test('pagamentos pendentes → lista filtrada', async ({ page }) => {
    await page.goto('/financeiro/analise')
    await page.getByRole('link', { name: /Pagamentos pendentes/ }).first().click()
    await expect(page).toHaveURL(/status=pendente/)
    await expect(page.getByRole('heading', { name: 'Pagamentos pendentes' })).toBeVisible()
  })
})

test('engenheiro não vê a análise financeira', async ({ page }) => {
  await entrarComo(page, /Engenheiro/)
  await page.goto('/financeiro/analise/despesas')
  await expect(page.getByText(/não acessa esta área/)).toBeVisible()
  await expect(page.getByText('Total no período')).toHaveCount(0)
})
