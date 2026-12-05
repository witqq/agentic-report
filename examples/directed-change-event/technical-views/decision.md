---
title: Как команда выбирает адрес
language: ru
layout: dashboard
theme: midnight
scheme: dark
motion: expressive
topbar: false
attribution: false
---

# Как команда выбирает адрес

Команда изменения кадра в Report указывает объект и, при необходимости, область внутри него. По адресу цели `compositionFrame` находит запись для обновления.

::::composition{id="address" title="Один аргумент меняет адрес цели" kind="decision"}
:::object{id="predicate" role="source" title="Условие"}
`slot === undefined`
:::
:::object{id="whole" role="result" title="Целиком"}
`compositionAddress("local")`
:::
:::object{id="part" role="result" title="Область внутри объекта"}
`compositionAddress("local", "value")`
:::
:::object{id="code" role="code" title="compositionAddress · src/composition.ts" }

```ts
export function compositionAddress(object: string, slot?: string): string {
  return slot === undefined ? object : `${object}:${slot}`;
}
```

:::
::cue{at="0" action="connect" target="predicate" to="whole" value="да"}
::cue{at="0" action="connect" target="predicate" to="part" value="нет"}
::cue{at="b1+0.3" action="trace" target="predicate" to="part" duration="1.25" effect="beam"}
::cue{at="b2" action="focus" target="code" lines="2" expression="slot === undefined" emphasis="underline"}
::cue{at="b3+0.5" action="trace" target="predicate" to="whole" duration="1.25" effect="packet"}
::::

Какие два ключа получит `compositionFrame` для этих вызовов? Проследите условие в функции, затем откройте результат.

:::disclosure{title="Проверить оба ключа" open="false"}
Для `compositionAddress("local")` функция возвращает **local**. Для `compositionAddress("local", "value")` она возвращает **local:value**. По первому ключу `compositionFrame` находит весь объект в `frame.objects`, по второму — только область значения.
:::
