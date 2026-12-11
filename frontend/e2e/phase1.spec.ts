import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const accounts = {
  admin: { email: process.env.E2E_ADMIN_EMAIL ?? '', password: process.env.E2E_ADMIN_PASSWORD ?? '' },
  issuer: { email: process.env.E2E_ISSUER_EMAIL ?? '', password: process.env.E2E_ISSUER_PASSWORD ?? '' },
  student: { email: process.env.E2E_STUDENT_EMAIL ?? '', password: process.env.E2E_STUDENT_PASSWORD ?? '' },
};

function requireAccount(account: keyof typeof accounts) {
  const value = accounts[account];
  test.skip(!value.email || !value.password, `Set E2E_${account.toUpperCase()}_EMAIL and E2E_${account.toUpperCase()}_PASSWORD to run this test.`);
  return value;
}

async function login(page: Page, account: keyof typeof accounts) {
  const credentials = requireAccount(account);
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(credentials.email);
  await page.getByRole('textbox', { name: 'Mật khẩu' }).fill(credentials.password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

test.describe('HKDN Giai đoạn 1 - real browser smoke tests', () => {
  test('Admin loads live dashboard data and real certificate list', async ({ page }) => {
    await login(page, 'admin');
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Tổng quan hệ thống' })).toBeVisible();
    await expect(page.getByText('Số liệu trực tiếp từ API quản lý chứng chỉ, học liệu và xác thực')).toBeVisible();
    await page.goto('/dashboard/certificates');
    await expect(page.getByText('Hệ thống quản lý dữ liệu trực tiếp từ máy chủ EduCertify')).toBeVisible();
  });

  test('Student sees live portal and is redirected from admin/issuer routes', async ({ page }) => {
    await login(page, 'student');
    await page.goto('/student/dashboard');
    await expect(page.getByRole('heading', { name: /Xin chào/ })).toBeVisible();
    await expect(page.getByText('Theo dữ liệu chứng chỉ thật')).toBeVisible();
    await expect(page.getByText('Dữ liệu minh họa')).toHaveCount(0);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/home$/);
    await page.goto('/issuer/dashboard');
    await expect(page).toHaveURL(/\/home$/);
  });

  test('Issuer sees owner-scoped material workspace and live issuer dashboard', async ({ page }) => {
    await login(page, 'issuer');
    await page.goto('/my-materials');
    await expect(page.getByRole('heading', { name: 'Học liệu của tôi' })).toBeVisible();
    await page.getByRole('button', { name: 'Danh sách đã đăng' }).click();
    await expect(page.getByText('Danh sách được tải trực tiếp từ máy chủ theo quyền sở hữu của bạn.')).toBeVisible();
    await page.goto('/issuer/dashboard');
    await expect(page.getByText('Dữ liệu trực tiếp từ API Issuer')).toBeVisible();
    await expect(page.getByText('Đang đồng bộ dữ liệu')).toHaveCount(0);
  });

  test('Public verification handles an unknown certificate code', async ({ page }) => {
    await page.goto('/verify');
    await page.getByRole('textbox', { name: 'Mã chứng chỉ số' }).fill('CERT-E2E-NOT-FOUND');
    await page.getByRole('button', { name: 'Xác thực' }).click();
    await expect(page.getByText('Không tìm thấy')).toBeVisible();
    await expect(page.getByText('Không có chứng chỉ nào khớp với mã hoặc tài liệu bạn cung cấp.')).toBeVisible();
  });

  test('Student can retry a library page, find its material and download the PDF from its detail page', async ({ page }) => {
    await login(page, 'student');
    const titles = ['Học liệu trang đầu', 'Học liệu trang sau'];
    let secondPageUnavailable = true;
    await page.route(/\/api\/materials\/library\?/, async (route) => {
      const index = Number(new URL(route.request().url()).searchParams.get('page'));
      if (index === 1 && secondPageUnavailable) {
        return route.fulfill({ status: 503 });
      }
      const record = {
        id: String(index + 1), title: titles[index], subject: 'Kiểm thử', ownerName: 'Người đăng',
        createdAt: '2026-11-30T00:00:00Z', latestVersion: null, status: 'ACTIVE', reviewStatus: 'APPROVED',
      };
      return route.fulfill({ json: {
        content: [record], number: index, size: 1, totalPages: 2, totalElements: 2,
        first: index === 0, last: index === 1,
      } });
    });
    await page.goto('/student/materials');
    await expect(page.getByRole('alert')).toContainText('Không thể tải thư viện học liệu.');
    await expect(page.getByText('Không có học liệu phù hợp.')).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(0);

    secondPageUnavailable = false;
    await page.getByRole('button', { name: 'Thử lại' }).click();
    await expect(page.getByRole('article')).toHaveCount(2);
    await page.getByPlaceholder('Tìm học liệu...').fill(titles[1]);
    await expect(page.getByRole('heading', { name: titles[1], exact: true })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(1);

    const pdf = await readFile(new URL('./fixtures/phase1-test.pdf', import.meta.url));
    const latest = {
      id: 'v1', materialId: '2', versionNumber: 1, originalFilename: 'hoc-lieu.pdf',
      fileSize: pdf.length, createdAt: '2026-11-30T00:00:00Z', contentHash: '', signatureId: null,
    };
    await page.route('**/api/materials/2', route => route.fulfill({ json: {
      id: '2', title: titles[1], createdAt: latest.createdAt, reviewStatus: 'APPROVED',
      status: 'ACTIVE', latestVersion: latest, versions: [latest],
    } }));
    await page.route('**/api/materials/2/download', route => route.fulfill({
      contentType: 'application/pdf', body: pdf,
    }));
    await page.getByRole('article').getByRole('link', { name: 'Chi tiết' }).click();
    await expect(page).toHaveURL(/\/materials\/2$/);
    await expect(page.getByRole('heading', { name: titles[1], exact: true })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: latest.originalFilename })).toBeVisible();
    const downloadEvent = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Tải tệp PDF' }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toBe(latest.originalFilename);
    const downloadedPath = await download.path();
    if (!downloadedPath) throw new Error('Playwright did not save the PDF');
    expect(await readFile(downloadedPath)).toEqual(pdf);
    await page.getByRole('button', { name: 'Quay lại thư viện' }).click();
    await expect(page).toHaveURL(/\/student\/materials$/);
  });
});
