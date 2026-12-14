---
description: Развёрнутый документ с устойчивой навигацией и доказательствами.
language: ru
---

# Запись об архитектурном решении

**Вымышленный пример.** Все показатели, статусы, организации и решения на этой странице нужны только для
демонстрации движка отчётов; перед использованием замените их проверенными данными проекта.

Документ, в котором решение и его обоснование выстроены от ограничений до внедрения.

::::::section{title="Контекст решения" id="context" nav="Контекст" width="wide" tone="contrast" composition="stage" viewport="bounded" section-density="compact" type="display" media="natural" media-fit="cover" media-aspect="cinematic" surface="tint" transition="stagger" choreography="cascade"}
:::callout{kind="info" title="Статус решения"}
Решение принято для следующего этапа реализации после локальной проверки.
:::

Продукт превращает декларативный Markdown в переносимую интерактивную браузерную страницу. Автор задаёт
смысл, а пакет управляет компоновкой, токенами, навигацией и поведением фокуса.

![Многоуровневая модель страницы](page-model.ru.svg){dark="page-model-dark.ru.svg"}
::::::

::::::section{title="Варианты и решение" id="options" nav="Варианты" width="wide" tone="soft" composition="split" viewport="bounded" section-density="editorial" type="editorial" surface="grid" transition="reveal" scene="progress"}

| Вариант                   | Переносимость | Работа автора | Среда выполнения |
| ------------------------- | ------------: | ------------: | ---------------- |
| Модель страницы из пакета |       Высокая |        Низкая | Ограниченная     |
| Приложение ручной сборки  |     Различная |       Высокая | Специальная      |
| Облачный редактор         | Низкая офлайн |       Средняя | Удалённая        |

:::decision{title="Использовать единую модель страницы из реестра"}
Храните варианты компоновки и оформления как проверяемые значения. Не допускайте произвольный CSS или
код компонентов.
:::
::::::

::::::section{title="Реализация и проверка" id="implementation" nav="Реализация" width="wide" tone="accent" composition="story" viewport="adaptive" section-density="editorial" type="editorial" surface="grain" transition="stagger" interaction="depth"}

```yaml
layout: document
scheme: system
theme:
  extends: calm-paper
  width: narrow
```

:::steps{title="Путь внедрения"}

1. Выберите компоновку и тему.
2. Добавьте смысловые блоки содержимого.
3. Соберите и откройте артефакт; используйте `validate` или `inspect` только для точечной диагностики.
   :::

## Проверка

Страница остаётся читаемой в узком окне, оглавление доступно с клавиатуры, а широкие таблицы прокручиваются
внутри области чтения и не ломают страницу.
::::::
