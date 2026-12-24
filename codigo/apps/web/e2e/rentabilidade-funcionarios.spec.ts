// Rentabilidade por funcionário (RN-069 a RN-071) no modo DEMO (dados fictícios).
// Rodar com o web em modo demo: E2E_BASE_URL=http://localhost:3456 npx playwright test e2e/rentabilidade-funcionarios.spec.ts
import { expect, test, type Page } from '@playwright/test'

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
const primeiroValor = (t: string) => reais(t.match(/R\$\s?[-\d.,]+/)![0])

async function kpi(page: Page, secao: string, rotulo: string): Promise<number> {
  const texto = await page.locator(`section[aria-label="${secao}"]`).getByText(rotulo, { exact: true }).locator('xpath=../..').innerText()
  return primeiroValor(texto)
}

test.describe('rentabilidade por funcionário', () => {
  test.beforeEach(async ({ page }) => {
    await entrarComo(page, /Gestor/)
  })

  test('as quatro visualizações mostram os mesmos totais do resumo e mantêm o filtro', async ({ page }) => {
    await page.goto('/financeiro/analise/funcionarios?periodo=acumulado')
    await expect(page.getByTestId('totais-visao')).toBeVisible()
    const producao = await kpi(page, 'Indicadores do período', 'Produção atribuída')
    const custo = await kpi(page, 'Indicadores do período', 'Custo incorrido')
    const totais: string[] = []
    for (const nome of ['Barras', 'Dispersão', 'Rosca', 'Tabela']) {
      await page.getByRole('navigation', { name: 'Visualização' }).getByRole('link', { name: nome, exact: true }).click()
      await expect(page).toHaveURL(/periodo=acumulado.*vis=|vis=.*periodo=acumulado/)
      totais.push(await page.getByTestId('totais-visao').innerText())
    }
    expect(new Set(totais).size).toBe(1)
    const [p, c] = totais[0]!.match(/R\$\s?[\d.,]+/g)!.map(reais)
    expect(p).toBe(producao)
    expect(c).toBe(custo)
  })

  test('filtro por função compara só a mesma função', async ({ page }) => {
    await page.goto('/financeiro/analise/funcionarios?periodo=acumulado&vis=tabela')
    await page.getByLabel('Função').selectOption('Pedreiro')
    await expect(page).toHaveURL(/funcao=Pedreiro/)
    await expect(page.getByText('6 de 6')).toBeVisible()
    const tabela = page.getByTestId('visao-tabela')
    await expect(tabela.getByRole('row')).toHaveCount(7) // cabeçalho + 6
    await expect(tabela.getByRole('cell', { name: 'Pedreiro', exact: true })).toHaveCount(6)
  })

  test('ranking ordena pela métrica escolhida (URL)', async ({ page }) => {
    await page.goto('/financeiro/analise/funcionarios?periodo=acumulado')
    await page.getByLabel('Ordenar por').selectOption('margem')
    await expect(page).toHaveURL(/ordem=margem/)
    const textos = await page.getByTestId('visao-barras').locator('li span.num.font-semibold').allInnerTexts()
    const margens = textos.map((t) => Number(t.replace('%', '').replace(',', '.')))
    expect(margens.length).toBeGreaterThan(5)
    expect([...margens].sort((a, b) => b - a)).toEqual(margens)
  })

  test('clique no ponto da dispersão abre o relatório individual com o mesmo filtro e os mesmos números', async ({ page }) => {
    await page.goto('/financeiro/analise/funcionarios?periodo=acumulado&vis=dispersao')
    await page.locator('[data-testid="visao-dispersao"] circle[r="14"]').first().click()
    await expect(page).toHaveURL(/\/financeiro\/analise\/funcionarios\/[^/?]+\?.*periodo=acumulado/)
    await expect(page.getByTestId('totais-historico')).toBeVisible()
    const producao = await kpi(page, 'Indicadores do funcionário', 'Produção atribuída')
    const hist = await page.getByTestId('totais-historico').innerText()
    expect(primeiroValor(hist)).toBe(producao)
  })

  test('relatório individual: histórico diário, semanal, mensal e tabela com a mesma soma', async ({ page }) => {
    await page.goto('/financeiro/analise/funcionarios?periodo=acumulado')
    const linha = page.getByRole('row', { name: /Damião Oliveira/ })
    const producaoNoPainel = primeiroValor(await linha.innerText())
    await linha.click()
    await expect(page.getByTestId('totais-historico')).toBeVisible()
    expect(await kpi(page, 'Indicadores do funcionário', 'Produção atribuída')).toBe(producaoNoPainel)
    const somas: string[] = []
    for (const g of ['Diário', 'Semanal', 'Mensal']) {
      await page.getByRole('navigation', { name: 'Intervalo do histórico' }).getByRole('link', { name: g, exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`gran=${{ Diário: 'dia', Semanal: 'semana', Mensal: 'mes' }[g]}`))
      somas.push(await page.getByTestId('totais-historico').innerText())
    }
    await page.getByRole('navigation', { name: 'Forma do histórico' }).getByRole('link', { name: 'Tabela', exact: true }).click()
    await expect(page.getByTestId('historico-tabela')).toBeVisible()
    somas.push(await page.getByTestId('totais-historico').innerText())
    expect(new Set(somas).size).toBe(1)
    // registros fora do cálculo continuam visíveis, com o motivo
    await expect(page.getByText(/Substituída por uma correção|Aguardando aprovação|Cancelada/).first()).toBeVisible()
    await expect(page.getByText('Não informado').first()).toBeVisible()
  })

  test('clique no mapa de calor abre o dia; clique na barra abre o intervalo', async ({ page }) => {
    await page.goto('/financeiro/analise/funcionarios?periodo=acumulado')
    await page.locator('button[aria-label*="medições"]').filter({ hasNot: page.locator('[aria-label*=" 0 medições"]') }).first().click()
    await expect(page).toHaveURL(/periodo=diario&dia=\d{4}-\d{2}-\d{2}/)
    await page.goto('/financeiro/analise/funcionarios?periodo=acumulado')
    await page.locator('.recharts-bar-rectangle').first().click()
    await expect(page).toHaveURL(/periodo=personalizado&de=\d{4}-\d{2}-\d{2}&ate=\d{4}-\d{2}-\d{2}/)
  })

  for (const largura of [1440, 412]) {
    test(`sem rolagem lateral em ${largura}px (painel e relatório)`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 900 })
      for (const url of ['/financeiro/analise/funcionarios?periodo=acumulado', '/financeiro/analise/funcionarios/func-damiao?periodo=acumulado']) {
        await page.goto(url)
        await expect(page.getByText(/Total da visualização|Soma do histórico/)).toBeVisible()
        const largo = await page.evaluate(() => document.documentElement.scrollWidth)
        expect(largo).toBeLessThanOrEqual(largura)
      }
    })
  }
})

test('funcionário de obra não vê a rentabilidade', async ({ page }) => {
  await entrarComo(page, /Funcionário/)
  await page.goto('/financeiro/analise/funcionarios')
  await expect(page.getByText('Total da visualização')).toHaveCount(0)
})
