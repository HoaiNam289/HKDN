import { expect, test, type Page, type Route } from '@playwright/test'

/**
 * Kiem thu trinh duyet tab "Hoc lieu so" tren trang Xac thuc.
 * API duoc gia lap bang page.route nen khong can backend / co so du lieu.
 */

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

const material = (overrides: Record<string, unknown> = {}) => ({
  status: 'VALID',
  signatureValid: true,
  latestVersion: true,
  title: 'Giáo trình Cơ sở dữ liệu',
  author: 'Khoa Công nghệ thông tin',
  subject: 'Cơ sở dữ liệu',
  versionNumber: 2,
  currentVersion: 2,
  fileName: 'csdl.pdf',
  signedBy: 'Cán bộ đào tạo',
  signedAt: '2026-12-22T08:00:00Z',
  contentHash: 'b7d4a3f1c9e2b7d4a3f1c9e2b7d4a3f1c9e2b7d4a3f1c9e2b7d4a3f1c9e2b7d4',
  message: 'Material is authentic',
  blockchainStatus: 'CONFIRMED',
  blockchainTxHash: '0x4d44190fee88aff469b3c8b858cf15eced7f081c3ff9e6c64235ebd2b30c83df',
  blockchainBlockNumber: 4,
  blockchainNetwork: 'hardhat-31337',
  blockchainConfirmedAt: '2026-12-22T08:00:05Z',
  ...overrides,
})

async function verifyMaterialFile(page: Page, body: unknown) {
  await page.route('**/api/**', (route) => json(route, { status: 404, error: 'Not mocked' }, 404))
  await page.route('**/api/public/verify/material', (route) => json(route, body))

  await page.goto('/verify')
  await page.getByRole('button', { name: /Học liệu số/ }).click()
  await expect(page.getByText('Chọn file học liệu để xác thực')).toBeVisible()
  await page.locator('input[type="file"][accept=".pdf"]').setInputFiles({
    name: 'csdl.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 hoc lieu e2e'),
  })
  await page.getByRole('button', { name: /Xác thực học liệu/ }).click()
}

test('học liệu hợp lệ hiện người ký, phiên bản và Blockchain', async ({ page }) => {
  await verifyMaterialFile(page, material())

  await expect(page.getByText('Học liệu xác thực')).toBeVisible()
  await expect(page.getByText('Giáo trình Cơ sở dữ liệu')).toBeVisible()
  await expect(page.getByText('Cán bộ đào tạo')).toBeVisible()
  await expect(page.getByText('Phiên bản 2 (mới nhất)')).toBeVisible()
  await expect(page.getByText('Khớp dữ liệu on-chain')).toBeVisible()
  await expect(page.getByText(/Block #4/)).toBeVisible()
})

test('phiên bản cũ nhắc tải bản mới nhất', async ({ page }) => {
  await verifyMaterialFile(page, material({ versionNumber: 1, latestVersion: false }))

  await expect(page.getByText(/Đã có phiên bản mới hơn/)).toBeVisible()
})

test('phiên bản bị thu hồi trên Blockchain ghi đúng lý do', async ({ page }) => {
  await verifyMaterialFile(
    page,
    material({ status: 'UNVERIFIED', blockchainStatus: 'REVOKED', message: 'Material version is revoked' }),
  )

  await expect(page.getByText('Phiên bản đã bị thu hồi')).toBeVisible()
  await expect(page.getByText('Đã thu hồi on-chain')).toBeVisible()
  await expect(page.getByText('Hợp lệ (RSA-PSS / SHA-256)')).toBeVisible()
})

test('file không khớp báo không tìm thấy', async ({ page }) => {
  await verifyMaterialFile(page, {
    ...material({ status: 'NOT_FOUND', signatureValid: false, latestVersion: false }),
    title: null,
    contentHash: null,
    blockchainStatus: null,
    blockchainTxHash: null,
    blockchainBlockNumber: null,
    blockchainNetwork: null,
    blockchainConfirmedAt: null,
    message: 'No material matches this file',
  })

  await expect(page.getByText('Không tìm thấy').first()).toBeVisible()
  await expect(page.getByText('Giáo trình Cơ sở dữ liệu')).toHaveCount(0)
})
