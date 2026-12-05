---
title: Жизненный цикл передачи
language: ru
layout: dashboard
theme: midnight
scheme: light
motion: expressive
topbar: false
attribution: false
---

# Жизненный цикл передачи

При расчёте кадра Report получает команду `transfer` с источником и получателем. Для значения **42** меняется место хранения. В течение полёта значение ещё принадлежит источнику.

::::composition{id="route" title="Когда значение переходит к получателю" kind="lifecycle"}
:::object{id="ready" role="source" title="До команды"}
Источник **42** · получатель пуст
:::
:::object{id="flight" role="visual" title="В полёте"}
Источник **42** · кадр содержит траекторию
:::
:::object{id="done" role="result" title="Доставлено"}
Источник пуст · получатель **42**
:::
::cue{at="0" action="connect" target="ready" to="flight" value="старт" relation="event"}
::cue{at="0" action="connect" target="flight" to="done" value="конец" relation="event"}
::cue{at="b1+0.4@launch" action="trace" target="ready" to="flight" duration="1.25" effect="beam"}
::cue{at="b2@flight" action="trace" target="flight" to="done" duration="1.5" effect="packet"}
::cue{at="b3@arrival" action="focus" target="done" emphasis="outline"}
::::

В `src/composition.ts` функция `compositionFrame` добавляет траекторию в кадр, пока `progress < 1`. При завершении она присваивает содержимое источника получателю. Команда `transfer` затем очищает источник. Команда `copy` оставила бы у источника его содержимое.
