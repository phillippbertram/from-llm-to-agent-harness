---
name: return-coffee-order
description: Handle a customer's request to return an order, or a question about whether an order can still be returned.
---

1. Identify the order the customer wants to return. If several orders fit, ask which one.
2. Call `getOrder` for that ID. If the status is anything other than `delivered`, say that only a delivered order can be returned and stop.
3. Tell the customer the delivery date and that a return is possible within 30 days of it. You do not know today's date, so do not say whether that deadline has passed.
4. The shop has no tool for returns. Offer to pass the request on to the support team.
