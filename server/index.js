import express from 'express'
import multer from 'multer'
import { randomUUID, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { mkdir, rm, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pool } from './db.js'

const app = express()
const PORT = process.env.API_PORT || 3001
const MAX_PHOTOS = 10

// ---------- Папка для фото ----------
// У кожного авто своя папка: <проєкт>/uploads/cars/<id авто>/
// У базу пишемо шлях '/uploads/cars/<id>/<ім'я файлу>'.
// Головне фото — те, що має position = 0 у таблиці car_images.
const UPLOADS_ROOT = path.resolve('uploads')
const CARS_DIR = path.join(UPLOADS_ROOT, 'cars')
mkdirSync(CARS_DIR, { recursive: true })

const carDir = (carId) => path.join(CARS_DIR, String(carId))
// '/uploads/cars/7/abc.webp' -> '<проєкт>/uploads/cars/7/abc.webp'
const urlToPath = (url) => path.join(UPLOADS_ROOT, url.replace(/^\/uploads\//, ''))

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
  // Тримаємо файли в пам'яті, а не одразу пишемо на диск:
  // для нового авто id стане відомий лише після INSERT, і тільки тоді ми знаємо, в яку папку їх класти.
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: MAX_PHOTOS }, // до 10 фото, кожне до 10 МБ
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES[file.mimetype]) cb(null, true)
    else cb(httpError(400, 'Можна завантажувати лише JPG, PNG, WEBP або AVIF'))
  },
})

// Помилка з HTTP-статусом, яку обробник помилок унизу віддасть клієнту як є
function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

// Обгортка, щоб не писати try/catch у кожному маршруті: помилка сама піде в next()
const route = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)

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

async function findCar(id) {
  const { rows } = await pool.query(CARS_QUERY + ' WHERE c.id = $1', [id])
  return rows[0]
}

// =====================================================================
//  Публічні маршрути (для каталогу)
// =====================================================================

// Усі авто
app.get('/api/cars', route(async (req, res) => {
  const { rows } = await pool.query(CARS_QUERY + ' ORDER BY c.id')
  res.json(rows)
}))

// Одне авто
app.get('/api/cars/:id', route(async (req, res) => {
  const car = await findCar(req.params.id)
  if (!car) throw httpError(404, 'Авто не знайдено')
  res.json(car)
}))

// Довідники для форм
app.get('/api/options', route(async (req, res) => {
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
}))

// =====================================================================
//  Панель керування: усе під /api/admin, доступ лише з правильним ключем
// =====================================================================

// Фронтенд надсилає ключ із посилання /admin/<ключ> у заголовку X-Admin-Key.
// Сервер порівнює його з ADMIN_KEY із файлу .env.
function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_KEY
  if (!expected) return next(httpError(500, 'На сервері не задано ADMIN_KEY у .env'))

  const given = Buffer.from(req.get('X-Admin-Key') ?? '')
  const wanted = Buffer.from(expected)
  // timingSafeEqual порівнює за однаковий час, щоб ключ не можна було підібрати за швидкістю відповіді
  const ok = given.length === wanted.length && timingSafeEqual(given, wanted)
  if (!ok) return next(httpError(401, 'Доступ заборонено'))
  next()
}

app.use('/api/admin', requireAdmin)

// Перевірка ключа: сторінка викликає це одразу при відкритті
app.get('/api/admin/check', (req, res) => res.json({ ok: true }))

// Одне авто для форми редагування: з id довідників і фото разом з їхніми id
app.get('/api/admin/cars/:id', route(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, m.brand_id AS "brandId", c.model_id AS "modelId", c.trim, c.year, c.mileage, c.price,
            c.fuel_type_id AS "fuelTypeId", c.body_type_id AS "bodyTypeId",
            c.transmission_id AS "transmissionId", c.drivetrain_id AS "drivetrainId", c.is_new AS "isNew",
            COALESCE((SELECT json_agg(json_build_object('id', ci.id, 'url', ci.url) ORDER BY ci.position, ci.id)
                        FROM car_images ci WHERE ci.car_id = c.id), '[]') AS images
       FROM cars c JOIN models m ON m.id = c.model_id
      WHERE c.id = $1`,
    [req.params.id],
  )
  if (rows.length === 0) throw httpError(404, 'Авто не знайдено')
  res.json(rows[0])
}))

// Текстові поля форми -> значення для INSERT/UPDATE
function readCarFields(body) {
  const toId = (value) => (value ? Number(value) : null)

  if (!body.modelId || !body.year || body.mileage === undefined || body.mileage === '' || !body.price) {
    throw httpError(400, 'Заповни модель, рік, пробіг і ціну')
  }

  return [
    Number(body.modelId),
    body.trim?.trim() || null,
    Number(body.year),
    Number(body.mileage),
    Number(body.price),
    toId(body.fuelTypeId),
    toId(body.bodyTypeId),
    toId(body.transmissionId),
    toId(body.drivetrainId),
    body.isNew === 'true',
  ]
}

// Порядок фото надходить у полі "order" як JSON-масив, напр. ["e:12", "n:0", "e:15"]:
//   "e:12" — фото, що вже є в базі (id 12), "n:0" — нове фото, перший файл у полі "photos".
// Перший елемент масиву стає головним фото (position 0).
// Фото, яких немає в масиві, видаляються.
async function saveCarImages(client, carId, files, order, existingImages = []) {
  if (order.length > MAX_PHOTOS) throw httpError(400, `Можна додати не більше ${MAX_PHOTOS} фото`)

  const existingIds = new Set(existingImages.map((image) => image.id))
  const keptIds = new Set()
  const writtenFiles = []

  const folder = carDir(carId)
  await mkdir(folder, { recursive: true })

  try {
    for (const [position, token] of order.entries()) {
      const [kind, value] = String(token).split(':')
      const number = Number(value)

      if (kind === 'e' && existingIds.has(number)) {
        await client.query('UPDATE car_images SET position = $1 WHERE id = $2', [position, number])
        keptIds.add(number)
      } else if (kind === 'n' && files[number]) {
        const file = files[number]
        // Випадкове ім'я, щоб два "photo.jpg" не перезаписали одне одного
        const filename = randomUUID() + ALLOWED_TYPES[file.mimetype]
        const filePath = path.join(folder, filename)
        await writeFile(filePath, file.buffer)
        writtenFiles.push(filePath)
        await client.query(
          'INSERT INTO car_images (car_id, url, position) VALUES ($1, $2, $3)',
          [carId, `/uploads/cars/${carId}/${filename}`, position],
        )
      } else {
        throw httpError(400, 'Невірний список фото')
      }
    }

    const removed = existingImages.filter((image) => !keptIds.has(image.id))
    if (removed.length > 0) {
      await client.query('DELETE FROM car_images WHERE id = ANY($1)', [removed.map((image) => image.id)])
    }

    return { writtenFiles, removedUrls: removed.map((image) => image.url) }
  } catch (err) {
    // Якщо щось пішло не так — прибираємо вже записані нові файли
    await Promise.all(writtenFiles.map((file) => unlink(file).catch(() => {})))
    throw err
  }
}

function readOrder(body, files) {
  if (!body.order) return files.map((_, index) => `n:${index}`) // за замовчуванням — у порядку файлів
  try {
    const order = JSON.parse(body.order)
    if (Array.isArray(order)) return order
  } catch {
    // впадемо нижче
  }
  throw httpError(400, 'Невірний список фото')
}

// Додати авто з фото.
// Форма надсилає multipart/form-data: текстові поля + файли в полі "photos".
app.post('/api/admin/cars', upload.array('photos', MAX_PHOTOS), route(async (req, res) => {
  const files = req.files ?? []
  const values = readCarFields(req.body)
  const order = readOrder(req.body, files)
  const client = await pool.connect()
  let carId = null

  try {
    // Транзакція: або записується авто разом з усіма фото, або нічого
    await client.query('BEGIN')

    const { rows } = await client.query(
      `INSERT INTO cars (model_id, trim, year, mileage, price,
                         fuel_type_id, body_type_id, transmission_id, drivetrain_id, is_new)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      values,
    )
    carId = rows[0].id

    await saveCarImages(client, carId, files, order)
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    if (carId) await rm(carDir(carId), { recursive: true, force: true })
    throw err
  } finally {
    client.release()
  }

  res.status(201).json(await findCar(carId))
}))

// Редагувати авто: поля + фото (нові, видалені, новий порядок)
app.put('/api/admin/cars/:id', upload.array('photos', MAX_PHOTOS), route(async (req, res) => {
  const files = req.files ?? []
  const values = readCarFields(req.body)
  const order = readOrder(req.body, files)
  const client = await pool.connect()
  let removedUrls = []

  try {
    await client.query('BEGIN')

    const updated = await client.query(
      `UPDATE cars SET model_id = $1, trim = $2, year = $3, mileage = $4, price = $5,
                       fuel_type_id = $6, body_type_id = $7, transmission_id = $8, drivetrain_id = $9, is_new = $10
        WHERE id = $11
        RETURNING id`,
      [...values, req.params.id],
    )
    if (updated.rowCount === 0) throw httpError(404, 'Авто не знайдено')
    const carId = updated.rows[0].id

    const existing = await client.query('SELECT id, url FROM car_images WHERE car_id = $1', [carId])
    const result = await saveCarImages(client, carId, files, order, existing.rows)
    removedUrls = result.removedUrls

    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }

  // Файли видалених фото прибираємо лише після успішного COMMIT
  await Promise.all(removedUrls.map((url) => unlink(urlToPath(url)).catch(() => {})))
  res.json(await findCar(req.params.id))
}))

// Видалити авто разом з папкою його фото
app.delete('/api/admin/cars/:id', route(async (req, res) => {
  // RETURNING id повертає id видаленого рядка — так ми отримуємо безпечне число для шляху
  const result = await pool.query('DELETE FROM cars WHERE id = $1 RETURNING id', [req.params.id])
  if (result.rowCount === 0) throw httpError(404, 'Авто не знайдено')

  // Записи в car_images видаляються самі (ON DELETE CASCADE), а файли — тут
  await rm(carDir(result.rows[0].id), { recursive: true, force: true })
  res.status(204).end()
}))

// ---------- Марки й моделі ----------

// Марки з моделями і кількістю авто кожної моделі
app.get('/api/admin/brands', route(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT b.id, b.name,
           COALESCE(json_agg(json_build_object(
             'id', m.id, 'name', m.name,
             'carCount', (SELECT count(*)::int FROM cars c WHERE c.model_id = m.id)
           ) ORDER BY m.name) FILTER (WHERE m.id IS NOT NULL), '[]') AS models
      FROM brands b
      LEFT JOIN models m ON m.brand_id = b.id
     GROUP BY b.id
     ORDER BY b.name`)
  res.json(rows)
}))

const readName = (body) => {
  const name = String(body.name ?? '').trim()
  if (!name) throw httpError(400, 'Вкажи назву')
  if (name.length > 100) throw httpError(400, 'Назва задовга')
  return name
}

app.post('/api/admin/brands', route(async (req, res) => {
  const { rows } = await pool.query('INSERT INTO brands (name) VALUES ($1) RETURNING id, name', [readName(req.body)])
  res.status(201).json(rows[0])
}))

app.patch('/api/admin/brands/:id', route(async (req, res) => {
  const { rows } = await pool.query('UPDATE brands SET name = $1 WHERE id = $2 RETURNING id, name', [readName(req.body), req.params.id])
  if (rows.length === 0) throw httpError(404, 'Марку не знайдено')
  res.json(rows[0])
}))

app.delete('/api/admin/brands/:id', route(async (req, res) => {
  const models = await pool.query('SELECT count(*)::int AS count FROM models WHERE brand_id = $1', [req.params.id])
  if (models.rows[0].count > 0) throw httpError(409, 'Спершу видали всі моделі цієї марки')

  const result = await pool.query('DELETE FROM brands WHERE id = $1', [req.params.id])
  if (result.rowCount === 0) throw httpError(404, 'Марку не знайдено')
  res.status(204).end()
}))

// Перевірка, що в марки ще немає моделі з такою назвою (у таблиці models немає UNIQUE на це)
async function ensureModelNameFree(brandId, name, exceptId = null) {
  const { rows } = await pool.query(
    'SELECT 1 FROM models WHERE brand_id = $1 AND lower(name) = lower($2) AND id IS DISTINCT FROM $3',
    [brandId, name, exceptId],
  )
  if (rows.length > 0) throw httpError(409, 'Така модель у цієї марки вже є')
}

app.post('/api/admin/models', route(async (req, res) => {
  const name = readName(req.body)
  const brandId = Number(req.body.brandId)
  if (!brandId) throw httpError(400, 'Вкажи марку')
  await ensureModelNameFree(brandId, name)

  const { rows } = await pool.query(
    'INSERT INTO models (brand_id, name) VALUES ($1, $2) RETURNING id, brand_id AS "brandId", name',
    [brandId, name],
  )
  res.status(201).json(rows[0])
}))

app.patch('/api/admin/models/:id', route(async (req, res) => {
  const name = readName(req.body)
  const current = await pool.query('SELECT brand_id FROM models WHERE id = $1', [req.params.id])
  if (current.rows.length === 0) throw httpError(404, 'Модель не знайдено')
  await ensureModelNameFree(current.rows[0].brand_id, name, Number(req.params.id))

  const { rows } = await pool.query(
    'UPDATE models SET name = $1 WHERE id = $2 RETURNING id, brand_id AS "brandId", name',
    [name, req.params.id],
  )
  res.json(rows[0])
}))

app.delete('/api/admin/models/:id', route(async (req, res) => {
  const cars = await pool.query('SELECT count(*)::int AS count FROM cars WHERE model_id = $1', [req.params.id])
  if (cars.rows[0].count > 0) throw httpError(409, 'Цю модель використовують авто в каталозі — спершу видали їх')

  const result = await pool.query('DELETE FROM models WHERE id = $1', [req.params.id])
  if (result.rowCount === 0) throw httpError(404, 'Модель не знайдено')
  res.status(204).end()
}))

// ---------- Обробка помилок ----------
// Express розпізнає обробник помилок саме за 4 параметрами, тому _next лишаємо
app.use((err, req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE: 'Фото завелике (максимум 10 МБ)',
      LIMIT_FILE_COUNT: `Можна додати не більше ${MAX_PHOTOS} фото`,
      LIMIT_UNEXPECTED_FILE: `Можна додати не більше ${MAX_PHOTOS} фото`,
    }
    return res.status(400).json({ error: messages[err.code] ?? err.message })
  }
  // 23503 — немає такого id у довіднику (порушення зовнішнього ключа)
  if (err.code === '23503') return res.status(400).json({ error: 'Невідома модель або параметр' })
  if (err.code === '23505') return res.status(409).json({ error: 'Така назва вже існує' })
  if (err.code === '23514') return res.status(400).json({ error: 'Перевір рік, пробіг і ціну' })
  // 22P02 — замість числа прийшов текст, напр. /api/cars/abc
  if (err.code === '22P02') return res.status(404).json({ error: 'Не знайдено' })

  if (!err.status) console.error(err)
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Помилка сервера' })
})

app.listen(PORT, () => {
  console.log(`API працює на http://localhost:${PORT}`)
})
