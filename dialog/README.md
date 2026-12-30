# @atee/dialog

Браузерные диалоги, поля с автосохранением и отправка форм.
[Dialog.js](Dialog.js) при импорте подключает style.css и регистрирует Escape.
На сервере подключайте шаблоны и REST отдельно.

## Окна

```js
import Dialog from '/-dialog/Dialog.js'
import Prompt from '/-dialog/prompt/Prompt.js'

await Dialog.alert('<p>Изменения сохранены</p>')
await Prompt.open({ placeholder: 'Название', click: value => console.log(value) })
```

Dialog.alert принимает HTML. Dialog.open({ tpl, sub, data }) загружает шаблон
и вызывает его функцию sub с данными и окружением сайта. Нужен window.getClient().
Dialog.hide() и Escape закрывают верхнее окно. В Prompt возвращайте false
из click, если после проверки введённого значения окно должно остаться открытым.

## Поля и отправка

- [field.text](field.html.js) принимает name, label, value, action и дополнительные args.
  Событие input отправляет значение на action. Поле получает событие field-saved
  с ответом в detail. Проверяйте detail.result.
- field.area и Prompt с type: 'area' подключают [note/Area.js](../note/Area.js)
  для обработки клавиш и мыши. Обычные текстовые поля работают без редактора.
- [send](send.js) передаёт FormData или параметры формы. [sendit](sendit.js)
  меняет классы элемента, [senditmsg](senditmsg.js) показывает сообщение об ошибке
  или текст ответа в диалоге.
- [rest.js](rest.js) обрабатывает set-callback и set-contacts. Нужны reCAPTCHA,
  согласие, телефон и [настройки почты](../mail/README.md). Перед проверкой
  конкретного проекта сверяйте переопределения rest.js и шаблонов.
