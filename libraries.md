# Карта библиотек @atee

Срез от 28 декабря 2026 года, @atee `80c5ffc`. Карта охватывает 33 пакета после удаления fire, modal, csv и grammar.
Начните с [соглашений по разработке](README.md).

## Как читать карту

- В строке собраны основные файлы API, включая все объявленные `main`, обработчики `rest.js` и описания `layers.json`. Для пакетов без main обращайтесь к конкретному файлу. Отдельные методы и аргументы проверяйте по коду и README пакета.
- Внутренние связи идут от потребителя к поставщику. Без скобок указаны импорты, включая динамические со строковым путём и код в шаблонах. В скобках указаны дополнительные ссылки из HTML, CSS, Layers и запросов. Это связи всего пакета. Например, `config/rest.js` требует controller и rest, чтение настроек через `config/index.js` их не загружает.
- Для сверки использованы пути `@atee/`, `/@atee/` и `/-` в отслеживаемых JS, JSON и CSS без тестов и манифестов. Поиск по тексту может пропустить вычисляемые пути и захватить неисполняемый код. Последний столбец взят из dependencies. После удаления csv в dependencies оставшихся пакетов нет внутренних связей @atee.
- [Корни поиска](overriding/roots.js) начинаются с проекта. Явный массив overriding заменяет стандартный список из @atee. [Обнаружение маршрутов](controller/discover.js) подключает REST и Layers даже без явного импорта из проекта. Файлы вроде `rest.mail.js` подключаются отдельно.

## Пакеты и зависимости

| Пакет | Назначение | Точки входа | Связи внутри @atee | Внешние зависимости |
|---|---|---|---|---|
| [nicked](nicked/) | Транслитерация и ключи | `nicked.js`, `unique.js` | — | — |
| [words](words/) | Склонение, даты и цены | `words.html.js`, `date.html.js`, `cost.js` | — | — |
| [inactive](inactive/README.md) | Видимость элементов и отложенная загрузка | `inActive.js`, `hoverViewport.js`, `inViewport.js`, `load.js`, `Img.js` | — | — |
| [waitshow](waitshow/README.md) | Показ элементов при прокрутке | `Waitshow.js`, `style.css` | — | — |
| [notreset](notreset/README.md) | Базовые стили и таблицы | `style.css`, `table.css`, `compact.css`, `revscroll.css` | — | — |
| [float-label](float-label/README.md) | Плавающие подписи полей | `style.css`, `icons/` | (notreset, переменные темы) | — |
| [cproc](cproc/README.md) | Объединение вызовов и очередь по ключу | `index.js`, `kcproc.js` | — | — |
| [overriding](overriding/README.md) | Загрузка ESM и подмена файлов | `register.js`, `loader.js`, `roots.js`, `resolve.js` | — | file-icon-vectors |
| [config](config/README.md) | Чтение настроек и выдача разрешённых параметров | `index.js`, `rest.js` | controller, rest | — |
| [rest](rest/README.md) | Регистрация действий, аргументов и ответов | `Rest.js`, `View.js`, `rest.funcs.js` | controller, nicked | — |
| [controller](controller/README.md) | Запуск HTTP, маршруты, SSR и переходы | `start.js`, `start-overriding.js`, `Server.js`, `Client.js`, `sw.js`, `layers.json`, `rest.js` | config, inactive, overriding, rest, sitemap, (float-label), (notreset) | busboy |
| [db](db/README.md) | Соединение с БД и доступ из REST | `Db.js`, `rest.db.js`, `layers.json`, `rest.js` | config, controller, rest, (notreset) | mysql2 |
| [recalc](recalc/README.md) | Очередь писателей и транзакция | `Recalc.js` | controller, db | — |
| [form](form/README.md) | Автосохранение, UTM и шаблоны | `Autosave.js`, `Ses.js`, `UTM.js`, `layout.html.js`, `terms.html.js` | — | — |
| [mail](mail/README.md) | Отправка писем и уведомлений | `index.js`, `rest.mail.js` | config, form, rest | nodemailer |
| [dialog](dialog/README.md) | Диалоги, поля и запросы | `Dialog.js`, `field.html.js`, `send.js`, `rest.js` | controller, cproc, form, mail, nicked, note, rest, words, (config), (float-label) | — |
| [drag](drag/README.md) | Перетаскивание и сохранение порядка | `Drag.js` | dialog | file-icon-vectors |
| [user](user/README.md) | Аккаунты и авторизация | `User.js`, `Acc.js`, `layers.json`, `rest.js` | config, controller, db, dialog, drag, form, mail, nicked, rest, words, (float-label), (sitemap) | — |
| [note](note/README.md) | Редактор заметок и синхронизация | `Note.js`, `Area.js`, `WS.js`, `layers.json`, `rest.js` | config, controller, db, dialog, drag, form, mail, nicked, rest, user, words, (notreset), (sitemap) | — |
| [notion](notion/README.md) | Страницы Notion и публикация | `Notion.js`, `layers.json`, `pub/rest.js`, `rest.js` | config, controller, rest, (notreset) | probe-image-size, @notionhq/client |
| [imager](imager/README.md) | Обработка и просмотр изображений | `Sharp.js`, `showBig.js`, `rest.js` | config, controller, inactive, nicked, rest | sharp |
| [docx](docx/README.md) | Преобразование DOCX в HTML | `index.js`, `rest.js` | controller, cproc, nicked, rest, words | mammoth |
| [dabudi](dabudi/README.md) | Старый разбор табличных данных | `index.js` | nicked | — |
| [xlsx](xlsx/README.md) | Чтение XLSX и разбор листов | `index.js`, `Dabudi.js`, `rest.js` | cproc, nicked, rest | node-xlsx |
| [drive](drive/README.md) | Google Drive и таблицы | `index.js`, `rest.js` | config, controller, cproc, nicked, rest, xlsx | googleapis, easy-sheets |
| [sitemap](sitemap/README.md) | Карта сайта, заголовки и SEO | `HtmlHead.js`, `rest.seo.js`, `rest.js` | config, controller, nicked, rest, words, (notreset) | — |
| [params](params/README.md) | Выдача таблиц, листов и блоков | `rest.js` | config, controller, drive, nicked, rest, sitemap, words, xlsx | — |
| [showcase](showcase/README.md) | Deprecated. Загрузка старого каталога и файлов | `Showcase.js`, `Upload.js`, `layers.json`, `rest.js` | config, controller, cproc, dabudi, db, dialog, nicked, rest, words, xlsx, (notreset) | — |
| [catalog](catalog/README.md) | Каталог и подбор товаров | `Catalog.js`, `Live.js`, `rest.js` | config, controller, db, dialog, docx, form, imager, mail, nicked, rest, showcase, words, (float-label) | — |
| [cart](cart/README.md) | Deprecated. Корзина старого каталога и заказы. Для новых проектов используйте корзину из [shop](shop/README.md) | `Cart.js`, `Basket.js`, `layers.json`, `rest.js` | catalog, controller, db, dialog, form, mail, nicked, rest, user, words, (float-label), (sitemap) | — |
| [sources](sources/README.md) | Импорт, пересчёт и восстановление | `Sources.js`, `Recalc.js`, `agent/rest.js`, `layers.json`, `rest.js` | config, controller, db, dialog, drag, nicked, recalc, rest, words, xlsx, (sitemap) | fast-xml-parser |
| [shop](shop/README.md) | Публикация, витрина и корзина | `Shop.js`, `admin/ShopAdmin.js`, `admin/rest.js`, `agent/rest.js`, `cart/rest.js`, `layers.json`, `rest.js` | config, controller, cproc, db, dialog, docx, drag, form, imager, mail, nicked, recalc, rest, sources, user, words, (catalog), (float-label), (sitemap) | — |
| [yml](yml/README.md) | Товарные фиды, get-feeds и get-yandex | `index.js`, `rest.js` | config, cproc, db, docx, nicked, rest, shop | — |

## Что проверить до изменений

1. **От nicked до cproc.** Сохранить примеры ключей, форм слов и форматирования. В браузере проверить события, отложенный показ и стили на существующих формах. Для очередей проверить совмещение одинаковых вызовов, порядок разных групп, независимость ключей и повтор после ошибки.
2. **От overriding до recalc.** Проверить запуск загрузчика отдельно, затем с controller. У config, rest и controller есть взаимные ссылки на уровне пакетов. Проверять отдельно чтение конфигурации, регистрацию REST, доступ, 404, SSR и первый переход SPA. Для db и recalc проверить откат и освобождение очереди на изолированной БД.
3. **От form до imager.** Проверить отправку формы без реальной почты, доступ разных пользователей, редактор и загрузку изображений. В [dialog/field.html.js](dialog/field.html.js) и prompt есть импорт редактора note/Area.js. Проверить, какие поля требуют note и работает ли остальной диалог без него.
4. **От docx до params.** Сравнить выходные данные на одинаковых документах и таблицах. Старый dabudi помечен устаревшим, но [showcase/Excel.js](showcase/Excel.js) его импортирует. Сравнить с xlsx/Dabudi.js на пустых ячейках, заголовках и нескольких листах. Проверить URL и метаданные страниц.
5. **От showcase до yml.** Раздельно проверить цепочки showcase → catalog → cart и sources → shop → shop/cart. Проверить цены, права, сбой публикации, заказ и XML. У [партнёрской формы](shop/partner.html.js) JavaScript отменяет отправку на старый адрес catalog. Восстановление Sources получает функцию уведомления из проекта, поэтому прямого импорта mail в строке sources нет.

## Загрузка и кеширование

### Расширения проекта в Node.js

На временном проекте с `--import @atee/overriding/register.js` проверены ссылки и копии пакетов.
При конфликте двух библиотек для `/-ui/main.js` выбирается первая в `overriding`. Если есть файл проекта, выбирается он.
У `inspectOverride` путь `selected` совпал с результатами `resolveFile` и ESM. Для отсутствующего файла
`candidate.exists` вернул `undefined`, поэтому при фильтрации проверяйте значение на истинность.

Расширение должно изменить и вернуть исходный объект до первого вызова. Сохранённый заранее
`mergeguest` вызвал новый `User.mergeuser`. Через ранее импортированный `config/rest.js` доступны
исходный и добавленный ответы, а через объект `controller/layout.html.js` — новый метод `ERROR`.
Сохранённая отдельно функция `ERROR` продолжает выполнять исходный код.
Для `controller/Access.js`, `controller/rest.js` и `rest/Rest.js` пакетный импорт и пути
`/@atee/` и `/-` дали один и тот же экспорт каждого файла. Проверка относится к Node.js.

### Регистр путей JSON на Windows

В каталоге Windows без учёта регистра шесть вариантов пути к `Samples/Item.JsOn`
дали один физический путь и общий объект данных. HTTP вернул `application/json`.
После перезаписи файла HTTP и SSR видели прежнее значение до `Access.setAccessTime()`,
затем оба вернули новое. Отсутствующий JSON дал 404. Запросы к `/layers.json` и
`/LAYERS.JSON` вернули 403 при имени файла на диске `layers.json`.

[discover.js](controller/discover.js) ищет именно `layers.json`.
На стенде с корневой страницей ошибки каталог с `Layers.JSON` не стал контроллером.
Маршрут `/demo` вернул 200, `/DEMO` — 404. В ссылках сохраняйте написание из Git,
включая имена каталогов.

### Объекты в ключах кеша и индексов

| Механизм | Как получается ключ |
|---|---|
| [Access.poke, blink, wait](controller/Access.js), [Once.proxy](controller/Once.js) | `args.join(':')` вызывает строковое преобразование. Два обычных объекта дают одинаковый ключ. Число и строка с теми же цифрами также совпадают. |
| [Relate](controller/Relate.js) | Внутренние ключи `once`, `konce`, чтения и записи индексируют обычное хранилище через квадратные скобки. Объект преобразуется в ключ свойства. |
| Access.relate, Access.relup, [Visitor.relate](controller/Visitor.js) | Внешний Map различает объекты по ссылке. Полученный Relate использует правила из предыдущей строки. |
| [Rest.addFunction](rest/Rest.js) и [View](rest/View.js) | Имя функции и parentvalue образуют строковый ключ proc. При одинаковом ключе функция выполняется заново. Для addVariable ключом служит имя переменной. |
| Access.mcache, View.getStore, [Shop.cached](shop/Shop.js) | Ключ строится через JSON.stringify. У обычной позиции собственный toString при этом не вызывается. |

В Shop в ключ Access попадает объект Db (`Db.toString()` возвращает `Db`), затем, если требуется, идентификатор или ник.
В sitemap ключ getHeadings содержит root и массив адресов sitemap в порядке обхода. В Shop цепочки group#required и prop#required
передают в required объекты группы и свойства. [Корзина](shop/cart/rest.cart.js)
проверяет item#required внутри переменной без передачи позиции в required.

Исторически Cart.basket.createHashStore передавал позицию в Access.poke. Строка из Бренда и Арта
могла совпасть у разных пар с дефисами и оставалась прежней при смене цены.
Для индекса варианта внутри заказа подходит `JSON.stringify([brendart_nick, art_nick])`.
Для сравнения снимков [Cart](shop/cart/Cart.js) заново вычисляет хеш нормализованного JSON.

### Кеширование ответов с данными из БД

Общие данные допустимо кешировать, если после каждого изменения видимых данных обновляется access_time.
Это касается также импорта и фоновой публикации. [set-access](controller/rest.js)
меняет метку и сбрасывает кеши Access текущего процесса. [Service Worker](controller/sw.js)
использует новую метку для навигации и динамических GET после её получения. Старый ответ по старому
URL остаётся в HTTP-кеше. Запросы с уже заданным t обходят подстановку, а запросы файлов вроде
prices.json вне навигации обычно используют update_time. При нескольких процессах нужна согласованная
версия. Проверяйте также клиентов без Service Worker и промежуточные кеши.

У /-db/get-state доступность меняется без записи в БД, а admin зависит от cookie.
Поэтому ответ имеет no-store. При SSR этот флаг распространяется на HTML с данным слоем.
На отдельном стенде страница с общим результатом SELECT 1 и её REST сохранили public, max-age=31536000.
