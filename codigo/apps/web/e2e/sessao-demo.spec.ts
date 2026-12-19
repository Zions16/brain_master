import { expect, test } from '@playwright/test'

test('cookie da demo sem perfil local volta ao login sem redirecionamento circular', async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: 'bm_token', value: 'demo', url: baseURL! }])
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login$/, { timeout: 15000 })
  await expect(page.getByRole('button', { name: /Gestor/ }).first()).toBeVisible()
  expect((await page.context().cookies()).some(cookie => cookie.name === 'bm_token')).toBe(false)
})
