import { expect, test } from '@playwright/test'

test('public pages render against a live backend', async ({ page, request }) => {
  const backendBase = process.env.E2E_BACKEND_URL ?? 'http://127.0.0.1:8080'
  const health = await request.get(`${backendBase}/api/health`)
  expect(health.ok()).toBeTruthy()
  expect((await health.json()).status).toBe('UP')

  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })

  await page.goto('/home')
  await expect(page.getByText('EduCertify').first()).toBeVisible()
  await page.goto('/verify')
  await expect(page.getByRole('heading', { name: /xác thực/i }).first()).toBeVisible()
  await page.goto('/terms')
  await expect(page.getByText(/Bản dự thảo/).first()).toBeVisible()
  await page.goto('/privacy')
  await expect(page.getByText(/Chính sách riêng tư/).first()).toBeVisible()
  expect(consoleErrors).toEqual([])
})
