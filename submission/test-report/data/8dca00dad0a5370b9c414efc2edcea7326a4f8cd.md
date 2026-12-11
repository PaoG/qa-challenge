# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: recommendations.spec.ts >> Partner API limit validation and default
- Location: tests/recommendations.spec.ts:147:1

# Error details

```
Error: default: expected 3 recommendations, got 4
limit=1: expected 1 recommendations, got 2
limit=3: expected 3 recommendations, got 4
limit=5: expected 5 recommendations, got 6
limit=0: expected HTTP 400, got 200
limit=-1: expected HTTP 400, got 200
limit=6: expected HTTP 400, got 200

expect(received).toEqual(expected) // deep equality

- Expected  - 1
+ Received  + 9

- Array []
+ Array [
+   "default: expected 3 recommendations, got 4",
+   "limit=1: expected 1 recommendations, got 2",
+   "limit=3: expected 3 recommendations, got 4",
+   "limit=5: expected 5 recommendations, got 6",
+   "limit=0: expected HTTP 400, got 200",
+   "limit=-1: expected HTTP 400, got 200",
+   "limit=6: expected HTTP 400, got 200",
+ ]
```

# Test source

```ts
  92  |   for (const order of orders) {
  93  |     const started = Date.now();
  94  |     const response = await request.get(`/orders/${order.id}/recommendations`);
  95  |     const elapsedMs = Date.now() - started;
  96  |     const body = await readJson(response);
  97  |     const scores = body.recommendations.map((recommendation) => recommendation.score);
  98  | 
  99  |     const shapeValid = body.recommendations.every((recommendation) =>
  100 |       typeof recommendation.product_id === 'string'
  101 |       && typeof recommendation.name === 'string'
  102 |       && typeof recommendation.reason === 'string'
  103 |       && typeof recommendation.score === 'number'
  104 |       && recommendation.score >= 0
  105 |       && recommendation.score <= 1,
  106 |     );
  107 |     const descending = scores.every((score, index) =>
  108 |       index === 0 || (score !== null && scores[index - 1] !== null && score <= (scores[index - 1] as number)),
  109 |     );
  110 |     const purchasedNames = order.items;
  111 |     const excludesPurchased = body.recommendations.every((recommendation) =>
  112 |       !purchasedNames.includes(recommendation.name),
  113 |     );
  114 | 
  115 |     observations.push({
  116 |       orderId: order.id,
  117 |       httpStatus: response.status(),
  118 |       elapsedMs,
  119 |       count: body.recommendations.length,
  120 |       scores,
  121 |       shapeValid,
  122 |       descending,
  123 |       excludesPurchased,
  124 |     });
  125 | 
  126 |     if (response.status() !== 200) failures.push(`${order.id}: expected HTTP 200, got ${response.status()}`);
  127 |     if (body.recommendations.length !== 3) failures.push(`${order.id}: expected 3 recommendations, got ${body.recommendations.length}`);
  128 |     if (!shapeValid) failures.push(`${order.id}: recommendation shape, reason, or score is invalid`);
  129 |     if (!descending) failures.push(`${order.id}: scores are not in descending order: ${scores.join(', ')}`);
  130 |     if (!excludesPurchased) failures.push(`${order.id}: a purchased product was recommended`);
  131 |   }
  132 | 
  133 |   const actual = failures.length
  134 |     ? failures.join('\n')
  135 |     : 'All six orders returned the expected shape, count, descending scores, and excluded purchased items.';
  136 |   await attachEvidence(
  137 |     testInfo,
  138 |     'Normal API behavior',
  139 |     'HTTP 200; exactly 3 recommendations per order; valid fields and scores 0-1; descending scores; no purchased item.',
  140 |     actual,
  141 |     observations,
  142 |   );
  143 | 
  144 |   expect(failures, actual).toEqual([]);
  145 | });
  146 | 
  147 | test('Partner API limit validation and default', async ({ request }, testInfo) => {
  148 |   const cases = [
  149 |     { label: 'default', url: '/orders/A1001/recommendations', expectedStatus: 200, expectedCount: 3 },
  150 |     { label: 'limit=1', url: '/orders/A1001/recommendations?limit=1', expectedStatus: 200, expectedCount: 1 },
  151 |     { label: 'limit=3', url: '/orders/A1001/recommendations?limit=3', expectedStatus: 200, expectedCount: 3 },
  152 |     { label: 'limit=5', url: '/orders/A1001/recommendations?limit=5', expectedStatus: 200, expectedCount: 5 },
  153 |     { label: 'limit=0', url: '/orders/A1001/recommendations?limit=0', expectedStatus: 400, expectedCount: null },
  154 |     { label: 'limit=-1', url: '/orders/A1001/recommendations?limit=-1', expectedStatus: 400, expectedCount: null },
  155 |     { label: 'limit=6', url: '/orders/A1001/recommendations?limit=6', expectedStatus: 400, expectedCount: null },
  156 |     { label: 'limit=abc', url: '/orders/A1001/recommendations?limit=abc', expectedStatus: 400, expectedCount: null },
  157 |   ];
  158 |   const observations: unknown[] = [];
  159 |   const failures: string[] = [];
  160 | 
  161 |   for (const c of cases) {
  162 |     const response = await request.get(c.url);
  163 |     const text = await response.text();
  164 |     let body: unknown = text;
  165 |     try {
  166 |       body = JSON.parse(text);
  167 |     } catch {
  168 |       // Keep the raw text when the response is not JSON.
  169 |     }
  170 | 
  171 |     const count = typeof body === 'object' && body !== null && 'recommendations' in body
  172 |       ? (body as { recommendations: unknown[] }).recommendations.length
  173 |       : null;
  174 | 
  175 |     observations.push({ case: c.label, status: response.status(), count, body });
  176 |     if (response.status() !== c.expectedStatus) {
  177 |       failures.push(`${c.label}: expected HTTP ${c.expectedStatus}, got ${response.status()}`);
  178 |     }
  179 |     if (c.expectedCount !== null && count !== c.expectedCount) {
  180 |       failures.push(`${c.label}: expected ${c.expectedCount} recommendations, got ${count}`);
  181 |     }
  182 |   }
  183 | 
  184 |   const actual = failures.length ? failures.join('\n') : 'All limit and default cases behaved as expected.';
  185 |   await attachEvidence(
  186 |     testInfo,
  187 |     'Partner API limit behavior',
  188 |     'Default 3; limits 1, 3, and 5 return that count; values outside 1-5 return 400 with a clear message.',
  189 |     actual,
  190 |     observations,
  191 |   );
> 192 |   expect(failures, actual).toEqual([]);
      |                            ^ Error: default: expected 3 recommendations, got 4
  193 | });
  194 | 
  195 | test('Unknown order ID returns 404', async ({ request }, testInfo) => {
  196 |   const response = await request.get('/orders/ZZ9999/recommendations');
  197 |   const text = await response.text();
  198 |   await attachEvidence(
  199 |     testInfo,
  200 |     'Unknown order response',
  201 |     'HTTP 404 with no recommendations.',
  202 |     `HTTP ${response.status()} with body ${text}`,
  203 |     { status: response.status(), body: text },
  204 |   );
  205 |   expect(response.status()).toBe(404);
  206 |   expect(text).not.toContain('recommendations');
  207 | });
  208 | 
  209 | test('Order page shows correct items and exactly three recommendations', async ({ page }, testInfo) => {
  210 |   const observations: unknown[] = [];
  211 |   const failures: string[] = [];
  212 | 
  213 |   for (const order of orders) {
  214 |     await page.goto('/');
  215 |     await page.getByTestId('order-id').fill(order.id);
  216 |     await page.getByTestId('look-up').click();
  217 |     await expect(page.getByTestId('order-title')).toContainText(order.id);
  218 | 
  219 |     const itemTexts = await page.getByTestId('items').locator('li').allTextContents();
  220 |     const recommendationCards = page.locator('[data-testid="recommendation"]');
  221 |     const recommendationCount = await recommendationCards.count();
  222 | 
  223 |     const missingItems = order.items.filter((item) => !itemTexts.includes(item));
  224 |     observations.push({ orderId: order.id, items: itemTexts, recommendationCount });
  225 |     if (recommendationCount !== 3) failures.push(`${order.id}: expected 3 cards, got ${recommendationCount}`);
  226 |     if (missingItems.length) failures.push(`${order.id}: missing items ${missingItems.join(', ')}`);
  227 |     if (await recommendationCards.evaluateAll(
  228 |       (cards, purchasedItems) =>
  229 |         cards.some((card) => purchasedItems.includes(card.querySelector('h3')?.textContent ?? '')),
  230 |       order.items,
  231 |     )) {
  232 |       failures.push(`${order.id}: purchased item appears as a recommendation`);
  233 |     }
  234 | 
  235 |     await attachPageScreenshot(testInfo, page, `order-${order.id}-normal`);
  236 |   }
  237 | 
  238 |   const actual = failures.length ? failures.join('\n') : 'All six order pages showed the correct items and 3 recommendations.';
  239 |   await attachEvidence(
  240 |     testInfo,
  241 |     'Order page behavior',
  242 |     'Correct order items and exactly 3 recommendation cards, with no purchased item recommended.',
  243 |     actual,
  244 |     observations,
  245 |   );
  246 |   expect(failures, actual).toEqual([]);
  247 | });
  248 | 
  249 | test('Slow AI mode falls back within 2 seconds', async ({ request, page }, testInfo) => {
  250 |   await setAiMode(request, 'slow');
  251 |   const started = Date.now();
  252 |   const response = await request.get('/orders/A1001/recommendations');
  253 |   const elapsedMs = Date.now() - started;
  254 |   const text = await response.text();
  255 |   await attachEvidence(
  256 |     testInfo,
  257 |     'Slow AI API behavior',
  258 |     'HTTP 200; fallback best-sellers within 2 seconds; 3 bought-item-excluding cards; reason Popular with other customers.',
  259 |     `HTTP ${response.status()} in ${elapsedMs} ms. Body: ${text}`,
  260 |     { status: response.status(), elapsedMs, body: text },
  261 |   );
  262 | 
  263 |   await page.goto('/');
  264 |   await page.getByTestId('order-id').fill('A1001');
  265 |   await page.getByTestId('look-up').click();
  266 |   await attachPageScreenshot(testInfo, page, 'order-A1001-slow');
  267 | 
  268 |   expect(elapsedMs).toBeLessThan(2000);
  269 |   expect(response.status()).toBe(200);
  270 |   expect(text).not.toContain('error');
  271 | });
  272 | 
  273 | test('Failing AI mode falls back within 2 seconds', async ({ request, page }, testInfo) => {
  274 |   await setAiMode(request, 'failing');
  275 |   const started = Date.now();
  276 |   const response = await request.get('/orders/A1002/recommendations');
  277 |   const elapsedMs = Date.now() - started;
  278 |   const body = await response.text();
  279 |   await attachEvidence(
  280 |     testInfo,
  281 |     'Failing AI API behavior',
  282 |     'HTTP 200; fallback best-sellers within 2 seconds; no visible/provider error.',
  283 |     `HTTP ${response.status()} in ${elapsedMs} ms. Body: ${body}`,
  284 |     { status: response.status(), elapsedMs, body },
  285 |   );
  286 | 
  287 |   await page.goto('/');
  288 |   await page.getByTestId('order-id').fill('A1002');
  289 |   await page.getByTestId('look-up').click();
  290 |   await attachPageScreenshot(testInfo, page, 'order-A1002-failing');
  291 | 
  292 |   expect(elapsedMs).toBeLessThan(2000);
```