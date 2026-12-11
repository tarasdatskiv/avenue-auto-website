// Створює таблиці cars і car_images (якщо їх ще немає).
// Запуск: npm run db:schema
import { readFile } from 'node:fs/promises'
import { pool } from './db.js'

const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
await pool.query(sql)
console.log('Таблиці cars і car_images готові')
await pool.end()
