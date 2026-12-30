# @atee/inactive

Браузерные модули для отложенного запуска кода, проверки видимости и загрузки ресурсов.
Внешних npm-зависимостей нет. Подключайте нужный файл в браузере после создания элемента.
См. [соглашения @atee](../README.md).

## Когда запускать код

```js
import inViewport from '/-inactive/inViewport.js'

const block = document.querySelector('#map')
if (block) {
    await inViewport(block)
    block.classList.add('show')
}
```

[inActive](inActive.js) — общий промис. Он разрешается после первого mouseover,
keydown или touchstart с момента загрузки модуля. Одна прокрутка его не разрешает.
Если модуль нужен для первого взаимодействия, импортируйте его заранее.

- [inViewport(el, callback)](inViewport.js) ждёт inActive, затем проверяет элемент
  в ближайшем кадре и при scroll или resize. При первом появлении снимает слушатели,
  вызывает необязательный callback и разрешает промис. Завершения асинхронного callback
  не ждёт. Так [controller](../controller/onlyclient.html.js) откладывает показ слоя onlyclient.
- [hoverViewport(el, over, out)](hoverViewport.js) после inActive сообщает начальное
  состояние, затем переходы между состояниями. Обработчики scroll и resize остаются
  на окне. Возврат false из callback их не снимает.
- [isViewport(el, delta = 0)](isViewport.js) синхронно проверяет пересечение по вертикали.
  Положительный delta в пикселях расширяет область проверки с обеих сторон.
- [isBelowViewport(el)](isBelowViewport.js) возвращает true, когда нижняя граница
  элемента уже выше окна. [hoverBelowViewport](hoverBelowViewport.js) отслеживает этот
  признак при scroll и resize, а также запускает проверку при первом click или mouseover.

## Загрузка

Для [load](load.js) заранее поместите в head элемент
`<script class="extra" data-src="/extra.js"></script>`. Вызов `await load('extra')`
переносит data-src в src и ждёт события load или error. Повторный вызов возвращает
тот же промис. Если src уже задан при первом вызове, ожидания события нет.

[Img.load(img)](Img.js) возвращает промис с признаком успешной загрузки и переводит
ленивое изображение в eager. Результат привязан к DOM-элементу, смена src его не сбрасывает.
Именованные экспорты [AVIFCheck](AVIFCheck.js), [WebPCheck](WebPCheck.js) и
[JXLCheck](JXLCheck.js) проверяют декодирование встроенного изображения один раз
и возвращают промис с логическим результатом.

## Повторные вызовы

[CallFrame(fn, t = 200)](CallFrame.js) объединяет вызовы с одной и той же ссылкой
на функцию. Первый запуск происходит в ближайшем кадре. При повторных запросах возможен
ещё один запуск после таймера. Если первый вызов вернул значение, отличное от null
и undefined, накопленные к этому моменту повторы сбрасываются.

Именованный экспорт [Just](Just.js) предоставляет getStore(el) и once(el, name, fn).
Последний вызывает функцию один раз для пары из элемента и имени.
