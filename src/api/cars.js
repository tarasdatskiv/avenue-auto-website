// Функції для звернення до нашого бекенду (server/index.js).
// Адреси починаються з /api — Vite у режимі розробки перенаправляє їх на localhost:3001.
import { fuelLabels, bodyTypeLabels, transmissionLabels, drivetrainLabels, translate } from '../data/options'

async function request(url, options) {
  const response = await fetch(url, options)
  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error ?? `Помилка ${response.status}`)
  }
  return data
}

// Перекладаємо значення з бази на українську для показу
const toDisplayCar = (car) => ({
  ...car,
  fuel: translate(fuelLabels, car.fuel),
  bodyType: translate(bodyTypeLabels, car.bodyType),
  transmission: translate(transmissionLabels, car.transmission),
  drivetrain: translate(drivetrainLabels, car.drivetrain),
})

export async function getCars() {
  const cars = await request('/api/cars')
  return cars.map(toDisplayCar)
}

export function getOptions() {
  return request('/api/options')
}

// formData — об'єкт FormData з полями авто і файлами в полі "photos"
export async function createCar(formData) {
  const car = await request('/api/cars', { method: 'POST', body: formData })
  return toDisplayCar(car)
}
