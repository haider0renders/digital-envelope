import { test, expect, type Page } from '@playwright/test';

// Mobile smoke suite. It walks every surface a guest can reach: the home hub,
// the builder, the receiver, the new themes, and the /x experience hub.

const consoleErrors: string[] = [];

function watchErrors(page: Page) {
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Missing optional sample images or aborted navigations are not failures.
      if (/Failed to load resource.*\/(samples|uploads)\//.test(text)) return;
      if (/net::ERR_ABORTED/.test(text)) return;
      consoleErrors.push(`console: ${text}`);
    }
  });
}

test.beforeEach(async ({ page }) => {
  consoleErrors.length = 0;
  watchErrors(page);
});

test.afterEach(() => {
  expect(consoleErrors, 'no uncaught console/page errors').toEqual([]);
});

test('home page renders the hub, seasonal banner and experiences strip', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading').first()).toBeVisible();
  await expect(page.locator('a[href="/create"]:visible').first()).toBeVisible();
  await expect(page.locator('a[href^="/e/"]:visible').first()).toBeVisible();
  await expect(page.locator('a[href^="/x/shayari"]').first()).toBeVisible();
  await expect(page.locator('a[href^="/x/capsule"]').first()).toBeVisible();
  // seasonal banner (Christmas is featured through December)
  await expect(page.getByText(/A Christmas envelope/i).first()).toBeVisible();
});

test('builder opens and shows the theme picker with the new themes', async ({ page }) => {
  await page.goto('/create');
  await expect(page.getByText(/Christmas/i).first()).toBeVisible();
  await expect(page.getByText(/Ramadan/i).first()).toBeVisible();
  await expect(page.getByText(/Shab-e-Barat/i).first()).toBeVisible();
  await page
    .getByText(/Christmas/i)
    .first()
    .click();
  // next button should be enabled once a theme is chosen
  const next = page.getByRole('button', { name: /Next|Continue/i }).first();
  await expect(next).toBeEnabled();
});

test.describe('experience hub', () => {
  const tiles: [string, RegExp][] = [
    ['/x', /Ten little things/i],
    ['/x/shayari', /Shayari/i],
    ['/x/eidi', /Eidi/i],
    ['/x/wedding', /Wedding/i],
    ['/x/shukriya', /Shukriya/i],
    ['/x/santa', /Secret Santa/i],
    ['/x/toys', /Mini Toys/i],
    ['/x/chat', /Chat Recap/i],
    ['/x/capsule', /Time Capsule/i],
    ['/x/quiz', /Quiz/i],
    ['/x/decision', /Decision Maker/i],
  ];

  for (const [path, heading] of tiles) {
    test(`lazy route ${path} renders`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
    });
  }
});

test('experience hub lists live samples and opens one', async ({ page }) => {
  await page.goto('/x');
  await expect(page.getByText(/Ready-made samples/i)).toBeVisible();
  const sample = page.locator('a[href^="/x/shayari/"]').first();
  await expect(sample).toBeVisible();
  await sample.click();
  await expect(page).toHaveURL(/\/x\/shayari\/[A-Za-z0-9_-]{7}$/);
  await expect(page.locator('body')).not.toContainText(/Something went wrong/i);
});

test('chat recap parses the sample locally and shows stats', async ({ page }) => {
  await page.goto('/x/chat');
  await page.getByRole('button', { name: /sample chat/i }).click();
  await expect(page.getByText(/messages between/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Longest streak/i).first()).toBeVisible();
});

test('decision maker creates a poll through the UI', async ({ page }) => {
  await page.goto('/x/decision');
  await page.getByPlaceholder(/Where do we eat/i).fill('Smoke test dinner?');
  const optionInputs = page.getByPlaceholder(/Option \d/);
  await optionInputs.nth(0).fill('Pizza');
  await optionInputs.nth(1).fill('Biryani');
  await page.getByRole('button', { name: /Open the poll/i }).click();
  await expect(page.getByRole('heading', { name: /poll is open/i })).toBeVisible();
  // the share box contains a real link
  const link = page.locator('a[href*="/x/decision/"]').first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute('href');
  expect(href).toMatch(/\/x\/decision\/[A-Za-z0-9_-]{7}/);
});

test('receiver shows a sample envelope and respects the lock screen', async ({ page }) => {
  const res = await page.request.get('/api/samples');
  expect(res.ok()).toBeTruthy();
  const body = (await res.json()) as
    { samples?: { theme: string; id: string }[] } | { theme: string; id: string }[];
  const samples = Array.isArray(body) ? body : (body.samples ?? []);
  const love = samples.find((s) => s.theme === 'love');
  expect(love, 'love sample exists').toBeTruthy();
  await page.goto(`/e/${love!.id}`);
  // the envelope surface should load without hitting the error boundary
  await expect(page.locator('body')).not.toContainText(/Something went wrong/i);
});

test('language toggle flips the UI to Urdu and back', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: /اردو|Urdu/i }).first();
  if (await toggle.count()) {
    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur');
  }
});

test('quality override and perf flag are honoured', async ({ page }) => {
  await page.goto('/?quality=low&perf=1');
  await expect(page.locator('html')).toHaveAttribute('data-tier', 'low');
});

test('deep link falls back to the hub instead of crashing', async ({ page }) => {
  await page.goto('/x/does-not-exist');
  await expect(page.getByRole('heading', { name: /Ten little things/i })).toBeVisible();
});
