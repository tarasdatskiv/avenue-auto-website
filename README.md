# Авеню Авто

Сайт автосалону: фронтенд на React + Vite, бекенд на Express, база PostgreSQL.

## Як запустити

1. Скопіюй `.env.example` у `.env`, впиши пароль від PostgreSQL і придумай `ADMIN_KEY` (команда для генерації є в `.env.example`).
2. Один раз створи таблиці й заповни стартові авто:
   ```
   npm run db:schema
   npm run db:seed
   ```
3. Запусти два процеси в окремих терміналах:
   ```
   npm run server   # бекенд на http://localhost:3001
   npm run dev      # сайт на http://localhost:5173
   ```

## Панель керування

Відкривається лише за посиланням `http://localhost:5173/admin/<ADMIN_KEY>`, де `ADMIN_KEY` береться з `.env`. На сайті посилання на неї немає.

- **Автомобілі** — пошук, додавання, редагування, видалення; фото можна додавати, прибирати, міняти місцями й вибирати головне.
- **Марки та моделі** — додавання, перейменування й видалення (марку з моделями чи модель, яку використовують авто, видалити не можна).

Ключ передається на сервер у заголовку `X-Admin-Key`; без правильного ключа всі `/api/admin/*` повертають 401. Щоб змінити посилання, зміни `ADMIN_KEY` у `.env` і перезапусти `npm run server`.

## Як влаштовані фото

- У кожного авто своя папка `uploads/cars/<id авто>/`, файли в ній мають випадкові імена (в git папка `uploads` не потрапляє).
- У таблиці `car_images` лежить лише шлях до файлу, напр. `/uploads/cars/7/3f2a….webp`. Фото з `position = 0` головне: воно на картці в каталозі, а всі фото видно в галереї на сторінці `/cars/<id>`.
- Бекенд віддає ці файли за адресою `/uploads/...`, а Vite в режимі розробки перенаправляє туди запити (див. `vite.config.js`).

## API

| Метод | Адреса | Що робить |
|---|---|---|
| GET | `/api/cars` | Список авто з фото |
| GET | `/api/cars/:id` | Одне авто |
| GET | `/api/options` | Довідники: марки, моделі, пальне, кузов… |

Маршрути керування (потрібен заголовок `X-Admin-Key`):

| Метод | Адреса | Що робить |
|---|---|---|
| GET | `/api/admin/check` | Перевірити ключ |
| GET | `/api/admin/cars/:id` | Авто для форми редагування (з id довідників і фото) |
| POST | `/api/admin/cars` | Додати авто (`multipart/form-data`, фото в полі `photos`) |
| PUT | `/api/admin/cars/:id` | Змінити авто; поле `order` задає порядок фото: `["e:12","n:0"]` |
| DELETE | `/api/admin/cars/:id` | Видалити авто разом із папкою фото |
| GET | `/api/admin/brands` | Марки з моделями й кількістю авто |
| POST / PATCH / DELETE | `/api/admin/brands[/:id]` | Додати / перейменувати / видалити марку |
| POST / PATCH / DELETE | `/api/admin/models[/:id]` | Додати / перейменувати / видалити модель |

---

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
