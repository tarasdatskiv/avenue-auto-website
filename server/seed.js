// Переносить стартові 6 авто в базу і копіює їхні фото в uploads/cars/<id авто>/.
// Запуск: npm run db:seed  (нічого не робить, якщо в таблиці cars уже є записи)
import { copyFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { pool } from './db.js'

const cars = [
  { brand: 'Porsche', model: 'Taycan', trim: '4S', year: 2023, mileage: 8600, price: 156000, fuel: 'Electric', body: 'Sedan', transmission: 'Automatic', drivetrain: 'AWD', isNew: false, image: 'porsche-taycan-1.webp' },
  { brand: 'BMW', model: '3 Series', trim: 'M340i', year: 2022, mileage: 30000, price: 132000, fuel: 'Petrol', body: 'Sedan', transmission: 'Automatic', drivetrain: 'AWD', isNew: true, image: 'bmw-m340i-1.webp' },
  { brand: 'Toyota', model: 'Land Cruiser', trim: '300', year: 2026, mileage: 16, price: 96400, fuel: 'Diesel', body: 'SUV', transmission: 'Automatic', drivetrain: '4WD', isNew: true, image: 'toyota-land-cruiser-300-1.webp' },
  { brand: 'BMW', model: 'X5', trim: null, year: 2018, mileage: 154000, price: 53900, fuel: 'Diesel', body: 'SUV', transmission: 'Automatic', drivetrain: 'AWD', isNew: false, image: 'bmw-x5-1.webp' },
  { brand: 'Mercedes-Benz', model: 'C-Class', trim: null, year: 2008, mileage: 75000, price: 105700, fuel: 'Petrol', body: 'Sedan', transmission: 'Automatic', drivetrain: 'RWD', isNew: false, image: 'mercedes-c-class-1.webp' },
  { brand: 'Audi', model: 'R8', trim: null, year: 2022, mileage: 9000, price: 180000, fuel: 'Petrol', body: 'Hatchback', transmission: 'DCT', drivetrain: 'AWD', isNew: true, image: 'audi-r8-1.webp' },
]

const { rows: [{ count }] } = await pool.query('SELECT count(*)::int AS count FROM cars')
if (count > 0) {
  console.log(`У таблиці cars уже є ${count} записів — пропускаю`)
  await pool.end()
  process.exit(0)
}

const sourceDir = path.resolve('src/assets/cars')
const carsDir = path.resolve('uploads/cars')

const client = await pool.connect()
try {
  await client.query('BEGIN')

  for (const car of cars) {
    const { rows } = await client.query(
      `INSERT INTO cars (model_id, trim, year, mileage, price,
                         fuel_type_id, body_type_id, transmission_id, drivetrain_id, is_new)
       VALUES (
         (SELECT m.id FROM models m JOIN brands b ON b.id = m.brand_id WHERE b.name = $1 AND m.name = $2),
         $3, $4, $5, $6,
         (SELECT id FROM fuel_types    WHERE fuel = $7),
         (SELECT id FROM body_types    WHERE body_name = $8),
         (SELECT id FROM transmissions WHERE transmission_name = $9),
         (SELECT id FROM drivetrains   WHERE drivetrain_name = $10),
         $11)
       RETURNING id`,
      [car.brand, car.model, car.trim, car.year, car.mileage, car.price,
        car.fuel, car.body, car.transmission, car.drivetrain, car.isNew],
    )

    // Кожне авто отримує свою папку uploads/cars/<id>
    const carId = rows[0].id
    await mkdir(path.join(carsDir, String(carId)), { recursive: true })
    await copyFile(path.join(sourceDir, car.image), path.join(carsDir, String(carId), car.image))
    await client.query(
      'INSERT INTO car_images (car_id, url, position) VALUES ($1, $2, 0)',
      [carId, `/uploads/cars/${carId}/${car.image}`],
    )
    console.log(`+ ${car.brand} ${car.model} ${car.trim ?? ''}`)
  }

  await client.query('COMMIT')
  console.log('Готово')
} catch (err) {
  await client.query('ROLLBACK')
  throw err
} finally {
  client.release()
  await pool.end()
}
