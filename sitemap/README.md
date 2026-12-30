# @atee/sitemap

[rest.seo.js](rest.seo.js) собирает карту из массива sitemap в layers.json.
Каждый адрес возвращает headings. Внутри раздела нужны title и items,
где ключи — пути страниц без ведущего слеша.

```json
{
  "sitemap": ["/-params/get-sitemap?name=SEO"]
}
```

Чтобы отдавать sitemap.xml и robots.txt из корня сайта, подключите rest.seo.js
в корневом REST. Разделы кешируются через Access.poke. После изменения
источника сбросьте Access перед проверкой результата.

## Заголовки страниц

- [rest.js](rest.js) собирает get-head из правила страницы, данных head.json
  или head.jsontpl и стилей шаблона. get-layers-sitemap включает статические
  страницы с заголовком и пропускает скрытые и динамические записи.
- [rest.pages.js](rest.pages.js) читает заголовки HTML из каталогов pages и events,
  указанных в конфигурации sitemap. Для get-page-head передайте dir и name без расширения.
- [layout.html.js](layout.html.js) формирует HEAD и после события crossing
  запрашивает метаданные новой страницы. По завершении отправляет
  crossing-sitemap-headready. Если открытая страница следует за скрытой,
  явно задайте robots, чтобы заменить прежний noindex,nofollow.
