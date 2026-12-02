---
name: cancel-coffee-order
description: Handle a customer's request to cancel a coffee order, including cancellations conditional on shipping status.
---

1. Identify the order the customer wants to cancel. If several orders fit, ask which one.
2. Call `getOrder` for that ID. Check the items against the request. If they conflict, ask the customer to clarify.
3. If the status is anything other than `processing`, tell the customer the status and stop.
4. Name the order and its items, then request `cancelOrder` for that same ID. The customer reviews the call.
5. Report the result. If the customer declines, leave the order open and stop.
