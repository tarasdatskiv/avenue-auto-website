-- Таблиці для оголошень про авто та їхніх фото.
-- Довідники (brands, models, fuel_types, ...) вже є в базі avenue_auto.
-- Запуск: npm run db:schema

CREATE TABLE IF NOT EXISTS cars (
  id              SERIAL PRIMARY KEY,
  model_id        INT     NOT NULL REFERENCES models(id),
  trim            VARCHAR(100),                          -- версія/комплектація: "4S", "M340i", "300"
  year            INT     NOT NULL CHECK (year BETWEEN 1900 AND 2100),
  mileage         INT     NOT NULL CHECK (mileage >= 0),
  price           INT     NOT NULL CHECK (price >= 0),
  fuel_type_id    INT     REFERENCES fuel_types(id),
  body_type_id    INT     REFERENCES body_types(id),
  transmission_id INT     REFERENCES transmissions(id),
  drivetrain_id   INT     REFERENCES drivetrains(id),
  is_new          BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Один автомобіль -> багато фото. Сам файл лежить у папці uploads/,
-- а тут зберігається лише шлях до нього.
CREATE TABLE IF NOT EXISTS car_images (
  id        SERIAL PRIMARY KEY,
  car_id    INT  NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  url       TEXT NOT NULL,             -- наприклад '/uploads/cars/7/3f2a...webp' (папка = id авто)
  position  INT  NOT NULL DEFAULT 0    -- порядок у галереї, 0 = головне фото
);

CREATE INDEX IF NOT EXISTS car_images_car_id_idx ON car_images(car_id);
