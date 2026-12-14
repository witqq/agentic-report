---
title: Can a single subscriber expose this defect?
language: en
extensions: [subscription.yaml]
---

# Can a single subscriber expose this defect?

If A is the only subscriber, both a group check and a direct abort stop the request when A leaves. Try the smallest change that separates the two policies. Add B before A leaves.

:::island{name="compare-subscriptions" hydrate="load" title="Three traces for a shared operation"}
With only A the group is empty after departure. With two subscribers the group keeps the request for B. Direct cancellation by A stops both. These traces assume the request is still in flight.
:::

A check with just one subscriber cannot detect premature cancellation. To test that risk, observe whether B can still receive a successful result.
