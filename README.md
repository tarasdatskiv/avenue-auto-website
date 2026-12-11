# Авеню Авто

Сайт автосалону: фронтенд на React + Vite, бекенд на Express, база PostgreSQL.

## Як запустити

1. Скопіюй `.env.example` у `.env` і впиши пароль від PostgreSQL.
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

Додати авто з фото можна на сторінці `/admin/add-car`.

## Як влаштовані фото

- Файли зберігаються в папці `uploads/cars/` під випадковими іменами (в git вона не потрапляє).
- У таблиці `car_images` лежить лише шлях до файлу, напр. `/uploads/cars/3f2a….webp`.
- Бекенд віддає ці файли за адресою `/uploads/...`, а Vite в режимі розробки перенаправляє туди запити (див. `vite.config.js`).

## API

| Метод | Адреса | Що робить |
|---|---|---|
| GET | `/api/cars` | Список авто з фото |
| GET | `/api/cars/:id` | Одне авто |
| GET | `/api/options` | Довідники: марки, моделі, пальне, кузов… |
| POST | `/api/cars` | Додати авто (`multipart/form-data`, фото в полі `photos`) |
| DELETE | `/api/cars/:id` | Видалити авто разом із файлами фото |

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
