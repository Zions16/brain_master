// Gráficos financeiros da Entrega C (cascata, mapa de despesas, roscas, comparações por obra)
// no modo DEMO (dados fictícios).
// Rodar com o web em modo demo: E2E_BASE_URL=http://localhost:3456 npx playwright test e2e/graficos-financeiros.spec.ts
import { expect, test, type Locator, type Page } from '@playwright/test'

async function entrarComo(page: Page, perfil: RegExp) {
  await page.context().clearCookies()
  await page.goto('/login')
  await page.evaluate(() => window.localStorage.clear())
  await page.goto('/login')
  await page.getByRole('button', { name: perfil }).first().click()
  await page.waitForURL(/\/(dashboard|engenheiro|minha-producao|financeiro|materiais)/)
}

/** "R$ 1.234,56" → 1234.56 */
const reais = (t: string) => Number(t.replace(/[^\d,-]/g, '').replace(',', '.'))
const valores = (t: string) => (t.match(/R\$\s?-?[\d.]+,\d{2}/g) ?? []).map(reais)

async function cartao(page: Page, rotulo: string): Promise<number> {
  // Cartão de indicador: o ancestral mais próximo que contém o valor em destaque.
  const valor = page
    .locator('p', { hasText: new RegExp(`^${rotulo}$`) })
    .first()
    .locator('xpath=ancestor::*[.//p[contains(@class,"text-[26px]")]][1]//p[contains(@class,"text-[26px]")]')
  return valores(await valor.innerText())[0]!
}

/** Clica num ponto do anel da rosca (o centro do setor fica no buraco). */
async function clicarAnel(page: Page, area: Locator) {
  const svg = area.locator('svg.recharts-surface').first()
  await svg.scrollIntoViewIfNeeded()
  const b = (await svg.boundingBox())!
  await page.mouse.click(b.x + b.width / 2 + b.width * 0.4, b.y + b.height / 2 - b.height * 0.06)
}

const TRI = 'periodo=trimestral&ano=2026&tri=4'
const mantemFiltro = new RegExp('periodo=trimestral.*tri=4|tri=4.*periodo=trimestral')

test.describe('gráficos financeiros', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComo(page, /Gestor/)
  })

  test('cascata tem os oito degraus e cada um abre o detalhamento com o filtro', async ({ page }) => {
    await page.goto(`/financeiro/analise/resultado?${TRI}&obra=obra-acacias`)
    const barras = page.getByTestId('cascata').locator('.recharts-rectangle')
    await expect(barras).toHaveCount(8)
    await expect(page.getByTestId('cascata')).toContainText('Impostos não aparecem')
    await barras.nth(2).click()
    await expect(page).toHaveURL(/\/custos\/materiais/)
    await expect(page).toHaveURL(mantemFiltro)
    await expect(page).toHaveURL(/obra=obra-acacias/)
  })

  test('mapa de despesas soma o total do período e abre a subcategoria', async ({ page }) => {
    await page.goto(`/financeiro/analise/despesas?${TRI}`)
    const total = await cartao(page, 'Total no período')
    const noMapa = valores(await page.getByTestId('total-despesas-visao').innerText())[0]
    expect(noMapa).toBe(total)
    await page.getByRole('link', { name: 'Tabela', exact: true }).click()
    await expect(page.getByTestId('despesas-tabela')).toBeVisible()
    expect(valores(await page.getByTestId('total-despesas-visao').innerText())[0]).toBe(total)
    await page.getByTestId('despesas-tabela').getByRole('link').filter({ hasText: 'Aluguel e escritório' }).click()
    await expect(page).toHaveURL(/cat=administrativa/)
    await expect(page).toHaveURL(/sub=Aluguel/)
    await expect(page).toHaveURL(mantemFiltro)
    await expect(page.getByText('Despesa geral da empresa').first()).toBeVisible()
  })

  test('bloco do mapa abre os lançamentos daquela subcategoria', async ({ page }) => {
    await page.goto(`/financeiro/analise/despesas?${TRI}`)
    await page.getByTestId('despesas-mapa').locator('svg g').filter({ hasText: 'Aluguel' }).last().click()
    await expect(page).toHaveURL(/sub=Aluguel/)
    await expect(page).toHaveURL(mantemFiltro)
  })

  test('rosca de custos fecha com os custos diretos e abre a categoria', async ({ page }) => {
    await page.goto(`/financeiro/analise/custos?${TRI}`)
    const diretos = await cartao(page, 'Custos diretos')
    const rosca = page.getByTestId('rosca-custos')
    const partes = valores(await rosca.locator('ul').innerText())
    expect(partes).toHaveLength(3)
    expect(Math.round(partes.reduce((s, v) => s + v, 0) * 100)).toBe(Math.round(diretos * 100))
    await clicarAnel(page, rosca)
    await expect(page).toHaveURL(/\/custos\/(mao-de-obra|materiais|outros)/)
    await expect(page).toHaveURL(mantemFiltro)
  })

  test('gráficos de obras abrem o relatório da obra; sem orçamento não há comparação inventada', async ({ page }) => {
    await page.goto(`/financeiro/analise/obras?${TRI}`)
    await expect(page.getByText('Nenhum orçamento cadastrado')).toBeVisible()
    await page.getByTestId('obras-barras').getByRole('link').first().click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/obras\/obra-/)
    await expect(page).toHaveURL(mantemFiltro)
    await page.goBack()
    await page.getByTestId('evolucao-obras').getByRole('button').first().click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/obras\/obra-/)
    await expect(page).toHaveURL(mantemFiltro)
  })

  test('pagamentos por status: pago + pendente, sem atraso estimado', async ({ page }) => {
    await page.goto(`/financeiro/analise/pagamentos?${TRI}`)
    const pago = await cartao(page, 'Total pago')
    const pendente = await cartao(page, 'Total pendente')
    const rosca = page.getByTestId('rosca-pagamentos')
    const [centro] = valores(await rosca.innerText())
    expect(Math.round(centro! * 100)).toBe(Math.round((pago + pendente) * 100))
    await expect(rosca).toContainText('Atrasado: não informado')
    await expect(page.getByText('Pagamento realizado não é custo incorrido.')).toBeVisible()
    await clicarAnel(page, rosca)
    await expect(page).toHaveURL(/status=(realizado|pendente)/)
    await expect(page).toHaveURL(mantemFiltro)
  })

  test('acumulado não mostra variação contra período inexistente', async ({ page }) => {
    await page.goto('/financeiro/analise/custos?periodo=acumulado')
    await expect(page.getByTestId('rosca-custos')).toBeVisible()
    await expect(page.getByText('vs. período anterior')).toHaveCount(0)
  })

  for (const largura of [1440, 412]) {
    test(`sem rolagem horizontal em ${largura}px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 })
      for (const aba of ['resultado', 'despesas', 'custos', 'obras', 'pagamentos', 'obras/obra-galpao']) {
        await page.goto(`/financeiro/analise/${aba}?periodo=acumulado`)
        await page.waitForLoadState('networkidle')
        const largo = await page.evaluate(() => document.documentElement.scrollWidth)
        expect(largo, aba).toBeLessThanOrEqual(largura)
      }
    })
  }
})

for (const perfil of [/Engenheiro/, /Funcionário/]) {
  test(`perfil ${perfil.source} não vê os gráficos financeiros`, async ({ page }) => {
    await entrarComo(page, perfil)
    for (const aba of ['resultado', 'despesas', 'custos', 'obras', 'pagamentos']) {
      await page.goto(`/financeiro/analise/${aba}`)
      await expect(page.getByTestId('cascata')).toHaveCount(0)
      await expect(page.getByTestId('rosca-custos')).toHaveCount(0)
      await expect(page.getByTestId('rosca-pagamentos')).toHaveCount(0)
      await expect(page.getByText('Total da visualização')).toHaveCount(0)
    }
  })
}
