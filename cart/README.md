# @atee/cart

**Deprecated.** Устаревший пакет. Для новых проектов используйте корзину из @atee/shop.

Корзина и заказы старого [каталога](../catalog/README.md). У @atee/shop своя корзина.

- update.sql содержит схему заказов и позиций. Cart.js работает с базой, rest.get.js и rest.set.js обслуживают запросы панели и действия с заказами.
- Cart.addItem(db, order_id, item, count) задаёт количество для позиции по brand_nick, model_nick и item_num. Повторный вызов заменяет количество.
- Cart.recalcOrder(db, base, order_id, partner) пересчитывает сумму и число позиций. Три единицы одного товара по 500 дают sum 1500 и count 1 в cart_orders.
- Cart.freeze сохраняет снимки товаров в cart_basket.json и выставляет cart_orders.freeze. При чтении через getBasketFreeze элементы списка сейчас являются Promise. Прямая сериализация списка теряет поля товаров.

Проверка из репозитория admin — node developer/framework/checks/user-note.mjs. Стенд меняет цену в тестовом каталоге после фиксации заказа и сравнивает её с сохранённой. Отправка заказа покупателю не проверяется.
