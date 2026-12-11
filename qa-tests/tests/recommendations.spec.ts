import { test, expect, APIResponse, TestInfo } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const orders = [
  { id: 'A1001', items: ['Trail Running Shoes', 'Wool Hiking Socks'] },
  { id: 'A1002', items: ['Insulated Water Bottle'] },
  { id: 'A1003', items: ['Snowboard', 'Snowboard Bindings'] },
  { id: 'A1004', items: ['Rain Shell Jacket'] },
  { id: 'A1005', items: ['Trekking Poles', 'Headlamp', 'Daypack 20L', 'Merino Base Layer'] },
  { id: 'A1006', items: ['Ski Goggles'] },
];

const bestSellers = [
  'Wool Hiking Socks',
  'Insulated Water Bottle',
  'Headlamp',
  'Rain Shell Jacket',
  'Camp Stove',
];

async function setAiMode(request: import('@playwright/test').APIRequestContext, mode: 'normal' | 'slow' | 'failing') {
  const response = await request.post('http://localhost:8003/admin/mode', { data: { mode } });
  expect(response.ok()).toBeTruthy();
}

async function attachEvidence(
  testInfo: TestInfo,
  title: string,
  expected: string,
  actual: string,
  details?: unknown,
) {
  const report = [
    `# ${title}`,
    '',
    '## Expected',
    expected,
    '',
    '## Actual',
    actual,
  ].join('\n');

  await testInfo.attach(`${title} - evidence`, {
    body: report,
    contentType: 'text/markdown',
  });

  if (details !== undefined) {
    await testInfo.attach(`${title} - response`, {
      body: JSON.stringify(details, null, 2),
      contentType: 'application/json',
    });
  }
}

async function attachPageScreenshot(testInfo: TestInfo, page: import('@playwright/test').Page, name: string) {
  const screenshotDir = path.join(process.cwd(), '..', 'submission', 'screenshots');
  fs.mkdirSync(screenshotDir, { recursive: true });
  const screenshotPath = path.join(screenshotDir, `${name}.png`);
  await page.screenshot({ path: screenshotPath, fullPage: true });
  await testInfo.attach(`${name} screenshot`, {
    path: screenshotPath,
    contentType: 'image/png',
  });
}

async function readJson(response: APIResponse) {
  return response.json() as Promise<{
    order_id: string;
    recommendations: Array<{
      product_id: string;
      name: string;
      reason: string;
      score: number | null;
    }>;
  }>;
}

test.beforeEach(async ({ request }) => {
  await setAiMode(request, 'normal');
});

test.afterAll(async ({ request }) => {
  await setAiMode(request, 'normal');
});

test('API shape, count, score range, and descending order for all test orders', async ({ request }, testInfo) => {
  const observations: unknown[] = [];
  const failures: string[] = [];

  for (const order of orders) {
    const started = Date.now();
    const response = await request.get(`/orders/${order.id}/recommendations`);
    const elapsedMs = Date.now() - started;
    const body = await readJson(response);
    const scores = body.recommendations.map((recommendation) => recommendation.score);

    const shapeValid = body.recommendations.every((recommendation) =>
      typeof recommendation.product_id === 'string'
      && typeof recommendation.name === 'string'
      && typeof recommendation.reason === 'string'
      && typeof recommendation.score === 'number'
      && recommendation.score >= 0
      && recommendation.score <= 1,
    );
    const descending = scores.every((score, index) =>
      index === 0 || (score !== null && scores[index - 1] !== null && score <= (scores[index - 1] as number)),
    );
    const purchasedNames = order.items;
    const excludesPurchased = body.recommendations.every((recommendation) =>
      !purchasedNames.includes(recommendation.name),
    );

    observations.push({
      orderId: order.id,
      httpStatus: response.status(),
      elapsedMs,
      count: body.recommendations.length,
      scores,
      shapeValid,
      descending,
      excludesPurchased,
    });

    if (response.status() !== 200) failures.push(`${order.id}: expected HTTP 200, got ${response.status()}`);
    if (body.recommendations.length !== 3) failures.push(`${order.id}: expected 3 recommendations, got ${body.recommendations.length}`);
    if (!shapeValid) failures.push(`${order.id}: recommendation shape, reason, or score is invalid`);
    if (!descending) failures.push(`${order.id}: scores are not in descending order: ${scores.join(', ')}`);
    if (!excludesPurchased) failures.push(`${order.id}: a purchased product was recommended`);
  }

  const actual = failures.length
    ? failures.join('\n')
    : 'All six orders returned the expected shape, count, descending scores, and excluded purchased items.';
  await attachEvidence(
    testInfo,
    'Normal API behavior',
    'HTTP 200; exactly 3 recommendations per order; valid fields and scores 0-1; descending scores; no purchased item.',
    actual,
    observations,
  );

  expect(failures, actual).toEqual([]);
});

test('Partner API limit validation and default', async ({ request }, testInfo) => {
  const cases = [
    { label: 'default', url: '/orders/A1001/recommendations', expectedStatus: 200, expectedCount: 3 },
    { label: 'limit=1', url: '/orders/A1001/recommendations?limit=1', expectedStatus: 200, expectedCount: 1 },
    { label: 'limit=3', url: '/orders/A1001/recommendations?limit=3', expectedStatus: 200, expectedCount: 3 },
    { label: 'limit=5', url: '/orders/A1001/recommendations?limit=5', expectedStatus: 200, expectedCount: 5 },
    { label: 'limit=0', url: '/orders/A1001/recommendations?limit=0', expectedStatus: 400, expectedCount: null },
    { label: 'limit=-1', url: '/orders/A1001/recommendations?limit=-1', expectedStatus: 400, expectedCount: null },
    { label: 'limit=6', url: '/orders/A1001/recommendations?limit=6', expectedStatus: 400, expectedCount: null },
    { label: 'limit=abc', url: '/orders/A1001/recommendations?limit=abc', expectedStatus: 400, expectedCount: null },
  ];
  const observations: unknown[] = [];
  const failures: string[] = [];

  for (const c of cases) {
    const response = await request.get(c.url);
    const text = await response.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // Keep the raw text when the response is not JSON.
    }

    const count = typeof body === 'object' && body !== null && 'recommendations' in body
      ? (body as { recommendations: unknown[] }).recommendations.length
      : null;

    observations.push({ case: c.label, status: response.status(), count, body });
    if (response.status() !== c.expectedStatus) {
      failures.push(`${c.label}: expected HTTP ${c.expectedStatus}, got ${response.status()}`);
    }
    if (c.expectedCount !== null && count !== c.expectedCount) {
      failures.push(`${c.label}: expected ${c.expectedCount} recommendations, got ${count}`);
    }
  }

  const actual = failures.length ? failures.join('\n') : 'All limit and default cases behaved as expected.';
  await attachEvidence(
    testInfo,
    'Partner API limit behavior',
    'Default 3; limits 1, 3, and 5 return that count; values outside 1-5 return 400 with a clear message.',
    actual,
    observations,
  );
  expect(failures, actual).toEqual([]);
});

test('Unknown order ID returns 404', async ({ request }, testInfo) => {
  const response = await request.get('/orders/ZZ9999/recommendations');
  const text = await response.text();
  await attachEvidence(
    testInfo,
    'Unknown order response',
    'HTTP 404 with no recommendations.',
    `HTTP ${response.status()} with body ${text}`,
    { status: response.status(), body: text },
  );
  expect(response.status()).toBe(404);
  expect(text).not.toContain('recommendations');
});

test('Order page shows correct items and exactly three recommendations', async ({ page }, testInfo) => {
  const observations: unknown[] = [];
  const failures: string[] = [];

  for (const order of orders) {
    await page.goto('/');
    await page.getByTestId('order-id').fill(order.id);
    await page.getByTestId('look-up').click();
    await expect(page.getByTestId('order-title')).toContainText(order.id);

    const itemTexts = await page.getByTestId('items').locator('li').allTextContents();
    const recommendationCards = page.locator('[data-testid="recommendation"]');
    const recommendationCount = await recommendationCards.count();

    const missingItems = order.items.filter((item) => !itemTexts.includes(item));
    observations.push({ orderId: order.id, items: itemTexts, recommendationCount });
    if (recommendationCount !== 3) failures.push(`${order.id}: expected 3 cards, got ${recommendationCount}`);
    if (missingItems.length) failures.push(`${order.id}: missing items ${missingItems.join(', ')}`);
    if (await recommendationCards.evaluateAll(
      (cards, purchasedItems) =>
        cards.some((card) => purchasedItems.includes(card.querySelector('h3')?.textContent ?? '')),
      order.items,
    )) {
      failures.push(`${order.id}: purchased item appears as a recommendation`);
    }

    await attachPageScreenshot(testInfo, page, `order-${order.id}-normal`);
  }

  const actual = failures.length ? failures.join('\n') : 'All six order pages showed the correct items and 3 recommendations.';
  await attachEvidence(
    testInfo,
    'Order page behavior',
    'Correct order items and exactly 3 recommendation cards, with no purchased item recommended.',
    actual,
    observations,
  );
  expect(failures, actual).toEqual([]);
});

test('Slow AI mode falls back within 2 seconds', async ({ request, page }, testInfo) => {
  await setAiMode(request, 'slow');
  const started = Date.now();
  const response = await request.get('/orders/A1001/recommendations');
  const elapsedMs = Date.now() - started;
  const text = await response.text();
  await attachEvidence(
    testInfo,
    'Slow AI API behavior',
    'HTTP 200; fallback best-sellers within 2 seconds; 3 bought-item-excluding cards; reason Popular with other customers.',
    `HTTP ${response.status()} in ${elapsedMs} ms. Body: ${text}`,
    { status: response.status(), elapsedMs, body: text },
  );

  await page.goto('/');
  await page.getByTestId('order-id').fill('A1001');
  await page.getByTestId('look-up').click();
  await attachPageScreenshot(testInfo, page, 'order-A1001-slow');

  expect(elapsedMs).toBeLessThan(2000);
  expect(response.status()).toBe(200);
  expect(text).not.toContain('error');
});

test('Failing AI mode falls back within 2 seconds', async ({ request, page }, testInfo) => {
  await setAiMode(request, 'failing');
  const started = Date.now();
  const response = await request.get('/orders/A1002/recommendations');
  const elapsedMs = Date.now() - started;
  const body = await response.text();
  await attachEvidence(
    testInfo,
    'Failing AI API behavior',
    'HTTP 200; fallback best-sellers within 2 seconds; no visible/provider error.',
    `HTTP ${response.status()} in ${elapsedMs} ms. Body: ${body}`,
    { status: response.status(), elapsedMs, body },
  );

  await page.goto('/');
  await page.getByTestId('order-id').fill('A1002');
  await page.getByTestId('look-up').click();
  await attachPageScreenshot(testInfo, page, 'order-A1002-failing');

  expect(elapsedMs).toBeLessThan(2000);
  expect(response.status()).toBe(200);
  expect(body).not.toContain('error');
});

test('Fallback reasons and exclusion rules', async ({ request }, testInfo) => {
  await setAiMode(request, 'failing');
  const observations: unknown[] = [];
  const failures: string[] = [];

  for (const order of orders) {
    const response = await request.get(`/orders/${order.id}/recommendations`);
    const body = await readJson(response);
    const names = body.recommendations.map((recommendation) => recommendation.name);
    const validFallback = body.recommendations.every((recommendation) =>
      recommendation.reason === 'Popular with other customers'
      && recommendation.score === null
      && bestSellers.includes(recommendation.name)
      && !order.items.includes(recommendation.name),
    );
    observations.push({ orderId: order.id, names, recommendations: body.recommendations });
    if (!validFallback) failures.push(`${order.id}: fallback reason, score, catalog, or purchase exclusion is invalid`);
  }

  const actual = failures.length ? failures.join('\n') : 'All six orders returned valid fallback recommendations.';
  await attachEvidence(
    testInfo,
    'Fallback recommendation behavior',
    '3 distinct best-sellers not already purchased, reason exactly Popular with other customers.',
    actual,
    observations,
  );
  expect(failures, actual).toEqual([]);
});

test('Unicode catalog name is not corrupted', async ({ request, page }, testInfo) => {
  const response = await request.get('/orders/A1001/recommendations?limit=5');
  const body = await readJson(response);
  const unicodeProduct = body.recommendations.find((recommendation) => recommendation.name === 'Après-Ski Boots');

  await page.goto('/');
  await page.getByTestId('order-id').fill('A1001');
  await page.getByTestId('look-up').click();
  await attachPageScreenshot(testInfo, page, 'order-A1001-unicode');

  await attachEvidence(
    testInfo,
    'Unicode display',
    'Names such as Après-Ski Boots display with the original accent and non-English characters.',
    unicodeProduct ? `Found ${unicodeProduct.name}` : 'Après-Ski Boots was not present in the requested 5 recommendations.',
    body,
  );

  if (unicodeProduct) {
    expect(unicodeProduct.name).toBe('Après-Ski Boots');
  } else {
    expect(body.recommendations.map((recommendation) => recommendation.name)).toContain('Après-Ski Boots');
  }
});

test('Customer PII is not sent to practice AI provider', async ({ request }, testInfo) => {
  await setAiMode(request, 'normal');
  await request.get('/orders/A1001');
  await request.get('/orders/A1006');

  const response = await request.get('http://localhost:8003/v1/requests');
  expect(response.ok()).toBeTruthy();
  const log = await response.json() as { requests: Array<{ prompt: string }> };
  const customerTerms = [
    'Jordan Lee',
    'jordan.lee@example.com',
  ];
  const matchingPrompts = log.requests
    .map((entry) => entry.prompt)
    .filter((prompt) => customerTerms.some((term) => prompt.includes(term)));

  await attachEvidence(
    testInfo,
    'Provider privacy',
    'No customer name or email appears in provider prompts.',
    matchingPrompts.length
      ? `Found PII in ${matchingPrompts.length} provider prompt(s):\n${matchingPrompts.join('\n---\n')}`
      : 'No customer name or email was found in provider prompts.',
    { matchingPromptCount: matchingPrompts.length, recentRequestCount: log.requests.length },
  );

  expect(matchingPrompts, 'Provider prompt contains customer PII').toEqual([]);
});
