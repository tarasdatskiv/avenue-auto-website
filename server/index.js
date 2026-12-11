import express from 'express'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { unlink } from 'node:fs/promises'
import path from 'node:path'
import { pool } from './db.js'

const app = express()
const PORT = process.env.API_PORT || 3001

// ---------- Папка для фото ----------
// Файли лежать у <проєкт>/uploads/cars, а в базу пишемо шлях '/uploads/cars/<ім'я>'.
const UPLOADS_ROOT = path.resolve('uploads')
const CARS_DIR = path.join(UPLOADS_ROOT, 'cars')
mkdirSync(CARS_DIR, { recursive: true })

// Express віддає файли з папки uploads за адресою /uploads/...
app.use('/uploads', express.static(UPLOADS_ROOT))
app.use(express.json())

// ---------- Налаштування multer ----------
const ALLOWED_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
}

const upload = multer({
  storage: multer.diskStorage({
    destination: CARS_DIR,
    // Даємо файлу випадкове унікальне ім'я, щоб два "photo.jpg" не перезаписали одне одного
    filename: (req, file, cb) => cb(null, randomUUID() + ALLOWED_TYPES[file.mimetype]),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 10 }, // до 10 фото, кожне до 10 МБ
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES[file.mimetype]) cb(null, true)
    else cb(Object.assign(new Error('Можна завантажувати лише JPG, PNG, WEBP або AVIF'), { status: 400 }))
  },
})

// ---------- SQL ----------
// Один запит збирає авто разом з назвами з довідників і масивом фото
const CARS_QUERY = `
  SELECT
    c.id,
    b.name                               AS brand,
    TRIM(m.name || ' ' || COALESCE(c.trim, '')) AS model,
    c.year,
    c.mileage,
    c.price,
    f.fuel                               AS fuel,
    bt.body_name                         AS "bodyType",
    t.transmission_name                  AS transmission,
    d.drivetrain_name                    AS drivetrain,
    c.is_new                             AS "isNew",
    COALESCE(
      (SELECT json_agg(ci.url ORDER BY ci.position, ci.id)
         FROM car_images ci WHERE ci.car_id = c.id),
      '[]'
    )                                    AS images
  FROM cars c
  JOIN models m            ON m.id  = c.model_id
  JOIN brands b            ON b.id  = m.brand_id
  LEFT JOIN fuel_types f   ON f.id  = c.fuel_type_id
  LEFT JOIN body_types bt  ON bt.id = c.body_type_id
  LEFT JOIN transmissions t ON t.id = c.transmission_id
  LEFT JOIN drivetrains d  ON d.id  = c.drivetrain_id
`

// ---------- Маршрути API ----------

// Усі авто
app.get('/api/cars', async (req, res, next) => {
  try {
    const { rows } = await pool.query(CARS_QUERY + ' ORDER BY c.id')
    res.json(rows)
  } catch (err) {
    next(err)
  }
})

// Одне авто
app.get('/api/cars/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(CARS_QUERY + ' WHERE c.id = $1', [req.params.id])
    if (rows.length === 0) return res.status(404).json({ error: 'Авто не знайдено' })
    res.json(rows[0])
  } catch (err) {
    next(err)
  }
})

// Довідники для форми додавання
app.get('/api/options', async (req, res, next) => {
  try {
    const [brands, models, fuels, bodies, transmissions, drivetrains] = await Promise.all([
      pool.query('SELECT id, name FROM brands ORDER BY name'),
      pool.query('SELECT id, brand_id AS "brandId", name FROM models ORDER BY name'),
      pool.query('SELECT id, fuel AS name FROM fuel_types ORDER BY id'),
      pool.query('SELECT id, body_name AS name FROM body_types ORDER BY id'),
      pool.query('SELECT id, transmission_name AS name FROM transmissions ORDER BY id'),
      pool.query('SELECT id, drivetrain_name AS name FROM drivetrains ORDER BY id'),
    ])
    res.json({
      brands: brands.rows,
      models: models.rows,
      fuelTypes: fuels.rows,
      bodyTypes: bodies.rows,
      transmissions: transmissions.rows,
      drivetrains: drivetrains.rows,
    })
  } catch (err) {
    next(err)
  }
})

// Додати авто з фото.
// Форма надсилає multipart/form-data: текстові поля + файли в полі "photos".
app.post('/api/cars', upload.array('photos', 10), async (req, res, next) => {
  const files = req.files ?? []
  const client = await pool.connect()

  try {
    const b = req.body
    const toId = (value) => (value ? Number(value) : null)

    if (!b.modelId || !b.year || b.mileage === undefined || !b.price) {
      throw Object.assign(new Error('Заповни модель, рік, пробіг і ціну'), { status: 400 })
    }

    // Транзакція: або записується авто разом з усіма фото, або нічого
    await client.query('BEGIN')

    const { rows } = await client.query(
      `INSERT INTO cars (model_id, trim, year, mileage, price,
                         fuel_type_id, body_type_id, transmission_id, drivetrain_id, is_new)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        Number(b.modelId),
        b.trim?.trim() || null,
        Number(b.year),
        Number(b.mileage),
        Number(b.price),
        toId(b.fuelTypeId),
        toId(b.bodyTypeId),
        toId(b.transmissionId),
        toId(b.drivetrainId),
        b.isNew === 'true',
      ],
    )
    const carId = rows[0].id

    for (const [index, file] of files.entries()) {
      await client.query(
        'INSERT INTO car_images (car_id, url, position) VALUES ($1, $2, $3)',
        [carId, `/uploads/cars/${file.filename}`, index],
      )
    }

    await client.query('COMMIT')

    const created = await pool.query(CARS_QUERY + ' WHERE c.id = $1', [carId])
    res.status(201).json(created.rows[0])
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    // Якщо в базу не записалося — прибираємо вже збережені файли
    await Promise.all(files.map((file) => unlink(file.path).catch(() => {})))
    next(err)
  } finally {
    client.release()
  }
})

// Видалити авто разом з його фото з диска
app.delete('/api/cars/:id', async (req, res, next) => {
  try {
    const images = await pool.query('SELECT url FROM car_images WHERE car_id = $1', [req.params.id])
    const result = await pool.query('DELETE FROM cars WHERE id = $1', [req.params.id])
    if (result.rowCount === 0) return res.status(404).json({ error: 'Авто не знайдено' })

    await Promise.all(
      images.rows.map(({ url }) =>
        unlink(path.join(UPLOADS_ROOT, url.replace(/^\/uploads\//, ''))).catch(() => {}),
      ),
    )
    res.status(204).end()
  } catch (err) {
    next(err)
  }
})

// ---------- Обробка помилок ----------
// Express розпізнає обробник помилок саме за 4 параметрами, тому _next лишаємо
app.use((err, req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: 'Фото завелике (максимум 10 МБ)',
      LIMIT_FILE_COUNT: 'Можна додати не більше 10 фото',
      LIMIT_UNEXPECTED_FILE: 'Можна додати не більше 10 фото',
    }
    return res.status(400).json({ error: messages[err.code] ?? err.message })
  }
  // 23503 — немає такого id у довіднику (порушення зовнішнього ключа)
  if (err.code === '23503') return res.status(400).json({ error: 'Невідома модель або параметр' })
  if (err.code === '23514') return res.status(400).json({ error: 'Перевір рік, пробіг і ціну' })

  console.error(err)
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Помилка сервера' })
})

app.listen(PORT, () => {
  console.log(`API працює на http://localhost:${PORT}`)
})
