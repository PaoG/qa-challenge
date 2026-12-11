# Story: "You might also like" recommendations

**Status:** Ready for QA · **Release:** planned for tomorrow

> As a shopper looking at my order, I want to see a few products I'm likely
> to want next, with a short reason for each, so that I can find useful gear
> without searching.

The orders page and a partner API show product recommendations. They come
from an outside AI model that scores every product the customer hasn't
bought yet. If the AI model can't help, customers see best-sellers instead.

## Acceptance criteria

### Recommendations

1. Looking up an order shows the order's items and **3 recommendations**.
2. Each recommendation has a product id, a product name and a short reason,
   and the API also returns the model's score (0 to 1).
3. Recommendations are the **best matches first**: highest score at the top.
4. A customer is never recommended something already in that order.
5. Reasons display correctly for every product, including names with
   accents or other non-English characters.

### Speed and the AI model

6. The order page and the API answer in **under 2 seconds**, for any order.
7. If the AI model is **slow** (no answer within about 1.5 seconds) or
   **failing**, customers get the best-selling products they haven't bought,
   each with the reason "Popular with other customers", still in under 2
   seconds. They never see an error because of the AI model.

### Partner API

`GET /orders/{orderId}/recommendations?limit={n}`

8. `limit` is optional and defaults to 3. It must be between **1 and 5**.
   Anything else returns **400 Bad Request** with a message saying why.
9. An unknown order id returns **404 Not Found**.
10. The response is `{ "order_id": "...", "recommendations": [ ... ] }`.

### Privacy

11. No customer personal data (name or email) is sent to the AI provider.
12. No customer personal data appears in telemetry (traces) or logs.

### Observability

13. One order lookup shows in Grafana as **one connected trace** through
    orders, recommendations and the call to the AI model.
14. The AI model call is its own step in the trace, showing which model was
    used and how many tokens it took.

### Alerting (follow-up from incident INC-2291)

15. On-call is paged for a sustained rise in order errors like
    [INC-2291](alert-exercise/INC-2291.md), within 15 minutes of it starting.
16. On-call is **not** paged for the known noise listed in INC-2291: short
    spikes, deploys, or the nightly batch job.

## Test data

| Order | Customer | Items |
| --- | --- | --- |
| A1001 | Jordan Lee | Trail Running Shoes, Wool Hiking Socks |
| A1002 | Sam Rivera | Insulated Water Bottle |
| A1003 | Alex Chen | Snowboard, Snowboard Bindings |
| A1004 | Priya Nair | Rain Shell Jacket |
| A1005 | Mateo Silva | Trekking Poles, Headlamp, Daypack 20L, Merino Base Layer |
| A1006 | Jordan Lee | Ski Goggles |

The catalog has 12 products (P-101 to P-112). Best-sellers, in order:
Wool Hiking Socks, Insulated Water Bottle, Headlamp, Rain Shell Jacket,
Camp Stove.
