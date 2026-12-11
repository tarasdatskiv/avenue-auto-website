// У базі довідники зберігаються англійською (Petrol, Sedan, ...).
// Тут — переклади для показу на сайті. Порядок ключів = порядок у фільтрах.

export const fuelLabels = {
  Petrol: 'Бензин',
  Diesel: 'Дизель',
  LPG: 'Газ/бензин',
  Hybrid: 'Гібрид',
  'Plug-in Hybrid': 'Плагін-гібрид',
  Electric: 'Електро',
  Hydrogen: 'Водень',
}

export const bodyTypeLabels = {
  Sedan: 'Седан',
  Hatchback: 'Хетчбек',
  Wagon: 'Універсал',
  SUV: 'SUV',
  Coupe: 'Купе',
  Convertible: 'Кабріолет',
  Liftback: 'Ліфтбек',
  Minivan: 'Мінівен',
  Pickup: 'Пікап',
  Van: 'Фургон',
  Roadster: 'Родстер',
  Fastback: 'Фастбек',
}

export const transmissionLabels = {
  Manual: 'Механіка',
  Automatic: 'Автомат',
  CVT: 'Варіатор',
  DCT: 'Робот (DCT)',
  AMT: 'Робот (AMT)',
}

export const drivetrainLabels = {
  FWD: 'Передній',
  RWD: 'Задній',
  AWD: 'Повний (AWD)',
  '4WD': 'Повний (4WD)',
}

// Якщо перекладу немає — показуємо як є
export const translate = (labels, value) => labels?.[value] ?? value
