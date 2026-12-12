---
title: Почему счёт за двадцать оттисков изменился
language: ru
layout: dashboard
scheme: dark
theme: midnight
motion: expressive
topbar: false
attribution: false
---

# Почему счёт за двадцать оттисков изменился

В учебной печатной мастерской заказ от 20 оттисков включительно даёт скидку на весь тираж. За штуку берут 3 монеты, за меньший тираж — 4. При заказе ровно 20 штук предварительная цена составляла 60 монет, а счёт приходил на 80. Откуда разница?

::::composition{id="split" kind="before-after" title="Один и тот же тираж на границе скидки"}
:::object{id="batch" title="Заказ" role="source"}
20 оттисков
:::
:::object{id="estimate" role="result" title="Предварительная цена"}
`count >= 20` · 60 монет
:::
:::object{id="bill" role="result" title="Прежний счёт"}
`count > 20` · 80 монет
:::
::cue{at="0" action="connect" target="batch" to="estimate" value="20 штук" relation="data"}
::cue{at="0" action="connect" target="batch" to="bill" value="20 штук" relation="data"}
::cue{at="b2" action="compare" target="estimate" to="bill" emphasis="outline"}
::::

В каждой функции было своё условие скидки. От него зависела ставка, то есть цена одного оттиска. В прежней функции `oldInvoice` строгое сравнение исключает граничное значение. В предварительной цене равенство уже давало скидку. На 19 и 21 оттиске обе формулы совпадали, и такие примеры скрывали ошибку.

::::::composition{id="shared" kind="layers" title="Общее правило в функции price"}
::::scene-group{id="clients" title="Две функции запрашивают стоимость" layout="row"}
:::object{id="preview" title="preview"}
Показывает сумму перед заказом.
:::
:::object{id="invoice" title="invoice"}
Выписывает счёт.
:::
::::
:::object{id="tariff" title="price"}
Получает тираж. Возвращает стоимость в монетах.
:::
::cue{at="0" action="connect" target="preview" to="tariff" relation="call" value="price(20) → 60"}
::cue{at="0" action="connect" target="invoice" to="tariff" relation="call" value="price(20) → 60"}
::cue{at="b2" action="focus" target="tariff" emphasis="brackets"}
::::::

Теперь `preview` и `invoice` получают сумму от одной функции. Если у мастерской изменится порог, обновить правило можно в одном месте. Если ошибиться в `price`, обе функции вернут неверную сумму. Поэтому проверяем цену на границе и по обе стороны от неё.

::::composition{id="boundary" title="Когда ставка меняется для всего тиража" kind="decision"}
:::object{id="test" role="source" title="Порог"}
`count >= 20`
:::
:::object{id="small" role="result" title="19 оттисков"}
19 × 4 = 76 монет
:::
:::object{id="large" role="result" title="20 оттисков"}
20 × 3 = 60 монет
:::
:::object{id="formula" role="code" title="price.mjs · price" lineStart="6"}

```js
const rate = count >= 20 ? 3 : 4;
return count * rate;
```

:::
::cue{at="0" action="connect" target="test" to="small" value="нет"}
::cue{at="0" action="connect" target="test" to="large" value="да"}
::cue{at="b2" action="focus" target="formula" lines="1" expression="count >= 20" emphasis="underline"}
::cue{at="b3" action="compare" target="small" to="large"}
::::

Почему 20 оттисков дешевле 19? При достижении порога новая ставка применяется ко всем оттискам сразу. При заказе 21 оттиска обе функции вернут 63 монеты.

:::disclosure{title="Проверить расчёт"}
Для 21 оттиска функция выбирает 3 монеты за штуку. Умножаем 21 на 3 и получаем 63 монеты. Полный код примера лежит в `price.mjs`.
:::
