# @atee/params

[rest.js](rest.js) читает данные из [Google Sheets](../drive/README.md)
или [XLSX](../xlsx/README.md). В .params.json параметр gid выбирает книгу
Google и имеет приоритет над src. По умолчанию используется data/Параметры.xlsx.
Для Google Sheets читается диапазон A1:Z1000.

## Листы и маршруты

- /-params/get-sheets возвращает имена листов.
- /-params/get-table?name=SEO возвращает table с descr, head_titles, indexes
  и rows_body. В первой строке заголовков нужны хотя бы три заполненные ячейки.
- get-head принимает name и path без начального слеша. Для get-sitemap укажите name.
  Оба читают href, title, description, keywords, robots, key и image_src.
  Колонка group задаёт раздел [карты сайта](../sitemap/README.md).
- get-blocks использует лист REL с колонками Где, Что, Обратно и лист SEO.
  В REL пути начинаются со слеша. Непустое Обратно включает обратную связь.
- get-menu принимает name. Колонка Уровень определяет вложенность меню.
  Дочерние пункты находятся в childs.

Маршрут get-tables возвращает list со всеми листами. Для каждого листа доступны
name, descr, head_titles, indexes и rows_body как для XLSX, так и для Google Sheets.
