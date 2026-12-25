import { expect, test, type Page, type Route } from '@playwright/test'

/**
 * Kiem thu trinh duyet trang Xac thuc chung chi va hoc lieu.
 * API duoc gia lap bang page.route nen khong can backend / co so du lieu:
 * chi can frontend dang chay (npm run dev) tai E2E_BASE_URL.
 */

const json = (route: Route, body: unknown, status = 200, headers: Record<string, string> = {}) =>
  route.fulfill({ status, contentType: 'application/json', headers, body: JSON.stringify(body) })

const certificate = (overrides: Record<string, unknown> = {}) => ({
  status: 'VALID',
  signatureValid: true,
  hashValid: true,
  code: 'CERT-E2E-001',
  title: 'Chứng chỉ Khai thác Thư viện số',
  recipientName: 'Mai Triệu Nhuần',
  issuerName: 'Trung tâm Thông tin – Thư viện UTH',
  issuedAt: '2026-12-20T03:00:00Z',
  expiresAt: null,
  message: 'Certificate is valid',
  contentHash: 'a3f1c9e2b7d4a3f1c9e2b7d4a3f1c9e2b7d4a3f1c9e2b7d4a3f1c9e2b7d4a3f1',
  blockchainTxHash: '0x61516ee7265f62d41b9ebaecc374684dfe51090816b672e156a136132e5c3d6d',
  blockchainStatus: 'CONFIRMED',
  revokedAt: null,
  revocationReason: null,
  blockchainBlockNumber: 4,
  blockchainNetwork: 'hardhat-31337',
  blockchainConfirmedAt: '2026-12-20T03:00:05Z',
  ...overrides,
})

/** Moi API khong gia lap rieng tra 404, de kiem thu khong phu thuoc backend that. */
async function mockApi(page: Page) {
  await page.route('**/api/**', (route) => json(route, { status: 404, error: 'Not mocked' }, 404))
  await page.route('**/api/public/signing-key', (route) =>
    json(route, {
      configured: true,
      keyId: 'educertify-2026',
      algorithm: 'RSASSA-PSS-SHA256',
      keySize: 2048,
      fingerprint: Array.from({ length: 32 }, (_, i) => (i + 16).toString(16).toUpperCase()).join(':'),
      publicKeyPem: '-----BEGIN PUBLIC KEY-----\nMIIB\n-----END PUBLIC KEY-----\n',
    }),
  )
}

/** Gia lap ket qua xac thuc bang ma cho moi ma chung chi. */
async function mockCertificate(page: Page, body: unknown, status = 200, headers: Record<string, string> = {}) {
  await page.route('**/api/public/verify/certificates/**', (route) => json(route, body, status, headers))
}

async function verifyCode(page: Page, code: string) {
  await page.goto('/verify')
  await page.getByPlaceholder(/Nhập mã chứng chỉ/).fill(code)
  await page.getByRole('button', { name: 'Xác thực', exact: true }).click()
}

test.beforeEach(async ({ page }) => {
  await mockApi(page)
})

test('chứng chỉ hợp lệ hiện chữ ký, Blockchain và khóa ký', async ({ page }) => {
  await mockCertificate(page, certificate())

  await verifyCode(page, 'CERT-E2E-001')

  await expect(page.getByText('Chứng chỉ hợp lệ').first()).toBeVisible()
  await expect(page.getByText('Mai Triệu Nhuần').first()).toBeVisible()
  await expect(page.getByText('Chữ ký hợp lệ')).toBeVisible()
  await expect(page.getByText('Khớp dữ liệu on-chain')).toBeVisible()
  await expect(page.getByText('#4')).toBeVisible()
  await expect(page.getByText('hardhat-31337')).toBeVisible()
  await expect(page.getByText('Khóa ký của hệ thống:')).toBeVisible()
  await expect(page.getByRole('button', { name: /Tải khóa công khai/ })).toBeVisible()
})

test('chứng chỉ bị thu hồi hiện thời điểm và lý do', async ({ page }) => {
  await mockCertificate(
    page,
    certificate({
      status: 'REVOKED',
      signatureValid: false,
      hashValid: false,
      blockchainStatus: null,
      revokedAt: '2026-12-21T02:30:00Z',
      revocationReason: 'Cấp nhầm người nhận',
    }),
  )

  await verifyCode(page, 'CERT-E2E-001')

  await expect(page.getByText('Đã bị thu hồi').first()).toBeVisible()
  await expect(page.getByText('Thời điểm thu hồi:')).toBeVisible()
  await expect(page.getByText('Cấp nhầm người nhận')).toBeVisible()
})

test('chứng chỉ hết hạn hiện đúng nhãn', async ({ page }) => {
  await mockCertificate(
    page,
    certificate({ status: 'EXPIRED', signatureValid: false, hashValid: false, blockchainStatus: null }),
  )

  await verifyCode(page, 'CERT-E2E-001')

  await expect(page.getByText('Đã hết hạn').first()).toBeVisible()
})

test('mã không tồn tại báo không tìm thấy', async ({ page }) => {
  await mockCertificate(page, {
    ...certificate({ status: 'NOT_FOUND', signatureValid: false, hashValid: false }),
    code: null,
    title: null,
    recipientName: null,
    issuerName: null,
    blockchainStatus: null,
    blockchainTxHash: null,
    message: 'Certificate was not found',
  })

  await verifyCode(page, 'MA-KHONG-CO')

  await expect(page.getByText('Không tìm thấy').first()).toBeVisible()
})

test('chứng chỉ bị thu hồi trên Blockchain hiện cảnh báo on-chain', async ({ page }) => {
  await mockCertificate(
    page,
    certificate({ status: 'UNVERIFIED', blockchainStatus: 'REVOKED', message: 'Certificate is revoked on blockchain' }),
  )

  await verifyCode(page, 'CERT-E2E-001')

  await expect(page.getByText('Đã thu hồi on-chain')).toBeVisible()
})

test('mở liên kết từ mã QR tự xác thực', async ({ page }) => {
  await mockCertificate(page, certificate())

  await page.goto('/verify?code=CERT-E2E-001')

  await expect(page.getByText('Chứng chỉ hợp lệ').first()).toBeVisible()
})

test('xác thực quá nhiều lần hiện thời gian chờ', async ({ page }) => {
  await mockCertificate(page, { status: 429, error: 'Too many verification requests', retryAfterSeconds: 42 }, 429, {
    'Retry-After': '42',
  })

  await verifyCode(page, 'CERT-E2E-001')

  await expect(page.getByText(/thử lại sau 42 giây/)).toBeVisible()
})

test('tải file PDF lên để xác thực', async ({ page }) => {
  await page.route('**/api/public/verify/pdf', (route) => json(route, certificate()))

  await page.goto('/verify')
  await page.getByRole('button', { name: /Upload PDF/ }).click()
  await page.locator('input[type="file"]').setInputFiles({
    name: 'chung-chi.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 chung chi e2e'),
  })
  await page.getByRole('button', { name: /Xác thực tài liệu/ }).click()

  await expect(page.getByText('Chứng chỉ hợp lệ').first()).toBeVisible()
})
