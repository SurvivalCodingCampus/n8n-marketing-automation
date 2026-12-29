// @ts-check
const { test, expect } = require('@playwright/test');

// 주소는 환경변수로 받습니다. Docker 안에서 돌릴 때는 서비스 이름(n8n, landing, mailpit)을 씁니다.
const N8N = process.env.N8N_URL || 'http://localhost:5678';
const LANDING = process.env.LANDING_URL || 'http://localhost:8080';
const MAILPIT = process.env.MAILPIT_URL || 'http://localhost:8025';
const API_KEY = process.env.N8N_API_KEY || '';
const CHECK_MAIL = process.env.CHECK_MAIL !== 'false'; // 8장(메일)을 안 했다면 false

// 실행할 때마다 새 이메일을 써서, 예전 데이터와 섞이지 않게 합니다.
const runId = Date.now();
const email = `e2e-${runId}@example.invalid`;
const badEmail = `not-an-email-${runId}`;

/** signups 표에서 email_key가 같은 행을 찾습니다 (n8n API). */
async function findRows(request, emailKey) {
  const headers = { 'X-N8N-API-KEY': API_KEY };
  const tablesRes = await request.get(`${N8N}/api/v1/data-tables`, { headers });
  if (!tablesRes.ok()) throw new Error(`n8n API 응답 코드가 ${tablesRes.status()}입니다. N8N_API_KEY를 확인하세요.`);
  const tables = await tablesRes.json();
  const signups = tables.data.find((t) => t.name === 'signups');
  if (!signups) throw new Error('signups 표가 없습니다. 2장을 먼저 하세요.');
  const filter = JSON.stringify({
    type: 'and',
    filters: [{ columnName: 'email_key', condition: 'eq', value: emailKey }],
  });
  const res = await request.get(`${N8N}/api/v1/data-tables/${signups.id}/rows`, {
    headers,
    params: { filter },
  });
  expect(res.ok(), `n8n API 응답: ${res.status()}`).toBeTruthy();
  return (await res.json()).data;
}

/** Mailpit에서 받는 사람이 같은 메일 수를 셉니다. */
async function countMails(request, to) {
  const res = await request.get(`${MAILPIT}/api/v1/search`, { params: { query: `to:${to}` } });
  return (await res.json()).messages_count;
}

/** 신청 폼을 열고 이메일을 넣어 제출합니다. */
async function submitForm(page, emailInput, source) {
  await page.goto(`${N8N}/form/launch-signup?source=${source}`);
  await page.getByLabel('이메일').fill(emailInput);
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Form Submitted')).toBeVisible();
}

test.describe.serial('출시 알림 신청 통합 테스트', () => {
  test.beforeAll(() => {
    if (!API_KEY) throw new Error('N8N_API_KEY가 비어 있습니다. 10-3을 보고 .env 파일에 넣으세요.');
  });

  test('1. 소개 페이지 버튼이 유입 경로를 폼 주소에 넘긴다', async ({ page }) => {
    await page.goto(`${LANDING}/?source=qr`);
    await expect(page.getByRole('link', { name: '출시 알림 신청하기' }))
      .toHaveAttribute('href', /\/form\/launch-signup\?source=qr$/);
  });

  test('2. 폼 주소의 ?source=qr 이 유입 경로를 미리 고른다', async ({ page }) => {
    await page.goto(`${N8N}/form/launch-signup?source=qr`);
    await expect(page.getByLabel('유입 경로')).toHaveValue('qr');
  });

  test('3. 처음 신청하면 정리된 이메일로 한 행 저장된다', async ({ page, request }) => {
    await submitForm(page, `  ${email.toUpperCase()}  `, 'qr'); // 공백·대문자 섞어서 제출

    await expect.poll(async () => (await findRows(request, email)).length, { timeout: 15_000 }).toBe(1);
    const [row] = await findRows(request, email);
    expect(row.email_key).toBe(email); // 공백 제거 + 소문자
    expect(row.source).toBe('qr');

    if (CHECK_MAIL) {
      await expect.poll(() => countMails(request, email), { timeout: 15_000 }).toBe(1);
    }
  });

  test('4. 대소문자만 다른 재신청은 저장되지 않는다', async ({ page, request }) => {
    await submitForm(page, email.toUpperCase(), 'youtube');
    await page.waitForTimeout(3_000); // 워크플로가 끝날 시간을 줍니다

    const rows = await findRows(request, email);
    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe('qr'); // 최초 유입이 그대로 남아야 합니다

    if (CHECK_MAIL) {
      expect(await countMails(request, email)).toBe(1); // 메일도 한 통 그대로
    }
  });

  test('5. 잘못된 이메일은 저장되지 않는다', async ({ page, request }) => {
    await submitForm(page, badEmail, 'youtube');
    await page.waitForTimeout(3_000);

    expect(await findRows(request, badEmail)).toHaveLength(0);
  });
});
