# Larn — личный планер

Larn помогает студентам и специалистам распланировать неделю, когда параллельно идут несколько проектов. Задачу можно создать в списке, назначить ей время в планере и изменить этап на доске проекта. Открытые вкладки получают изменения по WebSocket.

Учебный проект ИТМО на React, TypeScript и TanStack Query.

## Запуск

Рекомендуемая версия Node.js — 24. Запустите приложение из корня репозитория.

```sh
npm ci
npm run dev
```

Откройте [планер](http://127.0.0.1:5174/) или адрес, который выведет Vite. Без файла `.env` приложение запускается в режиме `mock`. MSW обрабатывает запросы в браузере. Чтобы проверить обновления, откройте один адрес в двух вкладках и отметьте задачу выполненной в первой.

## Доменная модель

В `src/domain.ts` описаны пять сущностей. У каждого пользователя один профиль. Через участие в проекте пользователь получает роль владельца, редактора или наблюдателя. Один пользователь может участвовать в нескольких проектах. Каждая задача относится к одному проекту.

```mermaid
erDiagram
    User ||--|| Profile : has
    User ||--o{ Membership : holds
    Project ||--|{ Membership : includes
    Project ||--o{ Task : contains

    User {
        string id PK
        string email UK
    }
    Profile {
        string userId PK, FK
        string name
    }
    Project {
        string id PK
        string name
        string color
    }
    Membership {
        string id PK
        string userId FK
        string projectId FK
        string role
    }
    Task {
        string id PK
        int version
        string projectId FK
        string title
        string priority
        string stage
        string date
        string start
        string end
        string deadline
        string notes
    }
```

## HTTP и WebSocket

В режиме `mock` клиент обращается к `/api/v1` и `/events` на текущем сайте. Для подключения своего сервера укажите его адреса в `.env.local` и перезапустите Vite. Пример для локального сервера приведён ниже.

```dotenv
VITE_DATA_MODE=prod
VITE_API_URL=http://localhost:3000/api/v1
VITE_WS_URL=ws://localhost:3000/events
```

В режиме `prod` MSW отключён. Клиент отправляет JSON и использует сессионные cookie.

| Запрос от корня API | Назначение |
| --- | --- |
| `POST /auth/register`, `/auth/login`, `/auth/logout` | Регистрация, вход и выход. При успехе сервер возвращает 204. |
| `POST /auth/oauth/:provider/start`, `/auth/oauth/callback` | Получить URL Google или GitHub и завершить вход по `code` и `state`. |
| `GET /workspace` | Получить `user`, `profile`, `projects`, `tasks` и `today`. |
| `PUT /tasks/:id` | Создать задачу с `If-None-Match: *` или изменить с `If-Match` для текущей версии. Вернуть задачу с новой версией. |
| `DELETE /tasks/:id` | Удалить задачу с проверкой версии через `If-Match`. При успехе сервер возвращает 204. |

При записи задач клиент передаёт `X-User-Id`. При ошибке сервер возвращает JSON с полем `code`. Статус 400 означает ошибку данных, 401 — ошибку входа или отсутствие сессии, 403 — отказ в доступе, 404 — отсутствие ресурса, 409 — конфликт версий.

WebSocket передаёт JSON с полем `type`. По событию `workspace.changed` клиент обновляет данные через `GET /workspace`. По событию `session.changed` он очищает кэш и заново проверяет сессию.

## Проверки

`npm test` запускает тесты модели данных, `npm run lint` проверяет код, а `npm run build` проверяет типы и собирает приложение.

После сборки выполните `npx playwright install chromium` и `npm run test:browser`. Playwright откроет собранное приложение на порту 4191 и проверит управление с клавиатуры, конфликт двух правок, повтор запроса и восстановление данных.

В режиме `mock` задачи хранятся в этом браузере. Если данные повреждены, кнопка «Сохранить копию и восстановить» запишет исходное значение в `larn.mock.v1.backup.<id>` и вернёт планер к демо-данным. Если места для копии нет, исходная запись останется на месте.
