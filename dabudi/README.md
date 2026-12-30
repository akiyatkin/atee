# @atee/dabudi

Устаревший разборщик таблиц для [showcase/Excel.js](../showcase/Excel.js).
Для новых импортов см. [@atee/xlsx](../xlsx/README.md).
Пакет получает уже прочитанные строки и меняет массивы при разборе.

## Интерфейс Showcase

- splitDescr(rows) отделяет описание от таблицы по первой строке
  с тремя или более заполненными ячейками.
- splitHead(rows_table, base) возвращает heads и rows_body. В heads находятся
  head_titles и head_nicks. Пустые и начинающиеся с точки заголовки удаляются
  вместе с ячейками соответствующих колонок.
- recColIndex и recColIndexOrRename добавляют и переименовывают колонки
  с учётом base.LONG и base.onicked.
- splitGroups(rows_body, heads, root_title, index_group, base, groups)
  записывает ключ группы в колонку index_group. Родитель доступен через
  groups[group_nick].parent_nick.

[Новый разборщик](../xlsx/Dabudi.js) возвращает head, выравнивает длину
коротких строк и записывает названия группы и родителя в две колонки.
Перед заменой импорта в Showcase нужно сохранить ключи групп, имена колонок
и соответствие строк моделям.
