---
title: Куда ушла вода к полудню
language: ru
layout: dashboard
scheme: light
motion: expressive
topbar: false
attribution: false
---

# Куда ушла вода к полудню

Учебное наблюдение за накопителем дождевой воды в саду. В начале дня в баке было 40 литров, к полудню осталось 30. За это время прошёл дождь. Чтобы понять итог, сопоставим записи датчика с действиями садовника.

::::chart{type="line" title="Запас в баке" description="Запас вырос с 40 до 60 литров. В 11:00 данных нет. К полудню осталось 30 литров." x-label="Время" y-label="Запас, л"}
:::series{label="Объём, л"}
::point{label="08:00" value="40"}
::point{label="09:00" value="60"}
::point{label="10:00" value="60"}
::point{label="11:00" missing="true"}
::point{label="12:00" value="30"}
:::
::::

В девять и в десять датчик показал одинаковый уровень. Двух показаний недостаточно, чтобы исключить промежуточный приток или расход. В одиннадцать замера не было. Поэтому на графике оставлен разрыв.

::::composition{id="water" title="Три состояния одного бака" kind="lifecycle"}
:::object{id="dawn" role="source" title="08:00 · старт"}
40 литров
:::
:::object{id="rain" role="visual" title="09:00 · после дождя"}
60 литров
:::
:::object{id="garden" role="result" title="12:00 · после полива"}
30 литров
:::
::cue{at="0" action="connect" target="dawn" to="rain" relation="event" value="дождь +20 л"}
::cue{at="0" action="connect" target="rain" to="garden" relation="event" value="полив −30 л"}
::cue{at="b1" action="focus" target="dawn" emphasis="outline"}
::cue{at="b2" action="focus" target="rain" emphasis="outline"}
::cue{at="b3" action="focus" target="garden" emphasis="outline"}
::::

В нашем журнале дождь добавил 20 литров, затем на полив ушло 30. Разница между утренним и конечным запасом равна 10 литрам. Для оценки расхода нужен ещё и приток.

:::disclosure{title="Посмотреть учебный журнал за один день"}

| Время | Операция          | Объём в баке |
| ----- | ----------------- | ------------ |
| 08:00 | Начальный замер   | 40 л         |
| 09:00 | Приток 20 л       | 60 л         |
| 10:00 | Контрольный замер | 60 л         |
| 12:00 | Расход 30 л       | 30 л         |

:::

Цифры придуманы для объяснения водного баланса. В этой модели все поступления и расходы записаны, испарение и утечки отсутствуют.
