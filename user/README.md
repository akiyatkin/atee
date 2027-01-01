# @atee/user

Аккаунты, вход по ссылке из письма и адреса пользователя. Схема таблиц
user_users и user_uemails находится в [update.sql](update.sql).
Для писем нужны [настройки mail](../mail/README.md). Параметры managers
и autosentconfirm задаются в конфигурации user.

## Подключение

[rest.js](rest.js) объединяет чтение и изменение аккаунта. Чтобы получить
пользователя в обработчике другого пакета, подключите общий набор переменных.

```js
import Rest from '@atee/rest'
import restUser from '/-user/rest.user.js'

const rest = new Rest(restUser)
rest.addResponse('get-profile', async view => {
    const user = await view.get('user#verify')
    view.ans.email = user.email
    return view.ret()
})
export default rest
```

| Переменная | Что проверяет |
| --- | --- |
| user | Возвращает аккаунт из cookie или false |
| user#required | Аккаунт существует, в том числе гостевой |
| user#signup | У аккаунта есть основной email |
| user#verify | Основной адрес подтверждён |
| manager#required | В общей реализации основной адрес входит в managers |

Проверку подтверждения и проверку роли запрашивайте отдельно.
[Acc.js](Acc.js) читает cookie в браузере. На сервере используйте переменные
[rest.user.js](rest.user.js), которые обращаются к БД.

## Адреса и вход

- Основной адрес имеет ordain = 1. Новый адрес становится первым.
  После смены порядка аккаунт получает email и дату подтверждения нового
  основного адреса. Удалять первый адрес через set-email-delete нельзя.
- [User.sendup](User.js) добавляет адрес. При autosentconfirm отправляется
  письмо по [шаблону](mail.html.js). Ссылку принимает set-email-verified.
- set-signin-token устанавливает cookie, set-logout удаляет её в текущем браузере.
- Если SMTP не принял письмо ни для одного адреса, set-signin-email и
  set-email-verify возвращают ошибку. Прежний код и дата запроса сохраняются.
  Новый код записывается после принятия письма сервером SMTP.
- При сбое отправки set-signup-email сохраняет регистрацию и возвращает успех
  с предупреждением. Письмо можно запросить через set-email-verify.
  При отключённом autosentconfirm ответ подтверждает только регистрацию.

Перед изменениями проверьте подмены /-user/User.js и /-user/rest.set.js.
Проекты расширяют объединение гостя с аккаунтом и удаление связанных данных.
