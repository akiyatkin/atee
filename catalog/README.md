# @atee/catalog

Каталог для проектов на [@atee/showcase](../showcase/README.md). Для новых витрин используйте @atee/sources и @atee/shop.

- Catalog.js читает модели, варианты товаров и свойства из таблиц showcase_*. Base.js из showcase разрешает идентификаторы и хранит кеш запроса.
- Catalog.getItemByNick(db, base, brand_nick, model_nick, item_num, partner) возвращает товар с учётом условий партнёра. Например, при цене 500 и discount 10 цена составит 450.
- rest.js подключает обработчики каталога. Проверьте локальные подмены /-catalog/ в проекте перед изменением шаблонов или API.

При смене партнёра в одном Base кеш может вернуть цену предыдущего партнёра. Для проверки сравните цены с отдельными Base и Visitor для каждого запроса.

Проверка из репозитория admin — node developer/framework/checks/user-note.mjs. Стенд создаёт временную MariaDB и проверяет каталог вместе с [корзиной](../cart/README.md).
