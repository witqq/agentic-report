---
title: Who owns cancellation?
extensions: [subscription.yaml]
language: en
---

# Who owns cancellation?

In this model two callers share a request. Caller A leaves. With group ownership, remove A and abort only if the set is empty. With caller ownership, A aborts the request directly. Predict what happens to B. Then keep the group policy but remove B from the initial conditions.

:::island{name="compare-subscriptions" hydrate="load" title="Shared work · cancellation policy"}
Group with A and B → B remains, so keep running. Group with A alone → nobody remains, so abort. Caller with A and B → A aborts even though B remains. A successful response is never guaranteed.
:::

A local unsubscribe and an upstream cancellation are separate operations. In a real implementation, look for the owner of the cancellation handle.
