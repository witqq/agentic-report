---
title: От запроса до выполнения
language: ru
layout: dashboard
scheme: light
motion: expressive
topbar: false
---

# От запроса до выполнения

Два вида одной системы. Границы ответственности объясняют устройство. Дорожки показывают, в каком порядке участники передают конкретное задание.

:::::composition{id="architecture" title="Слои обработки задания" kind="layers"}
::::scene-group{id="api" title="Входной слой"}
:::object{id="endpoint" title="API"}
Принимает запрос и возвращает идентификатор.
:::
::::
::::scene-group{id="execution" title="Слой выполнения"}
:::object{id="queue" title="Очередь"}
Хранит ожидающие задания.
:::
:::object{id="worker" title="Исполнитель"}
Принимает следующее задание из очереди.
:::
::::
::cue{at="0" action="connect" target="endpoint" to="queue" relation="call" value="enqueue(job)"}
::cue{at="0" action="connect" target="worker" to="queue" relation="call" value="take()"}
:::::

:::::composition{id="handoff" title="Путь задания K7" kind="swimlane"}
::::scene-group{id="caller" title="API"}
:::object{id="receive" title="Принять запрос"}
Создаёт K7.
:::
::::
::::scene-group{id="buffer" title="Очередь"}
:::object{id="pending" title="Сохранить K7"}
Ждёт свободного исполнителя.
:::
::::
::::scene-group{id="runner" title="Исполнитель"}
:::object{id="current" title="Начать выполнение"}
Получает K7.
:::
::::
::cue{at="0" action="connect" target="receive" to="pending" relation="data" value="поставить K7"}
::cue{at="0" action="connect" target="pending" to="current" relation="data" value="выдать K7"}
::cue{at="b2@enqueue" action="trace" target="receive" to="pending" duration="0.8" effect="beam"}
::cue{at="b3@take" action="trace" target="pending" to="current" duration="0.8" effect="packet"}
:::::
