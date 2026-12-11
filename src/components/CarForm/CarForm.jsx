import { useEffect, useRef, useState } from 'react'
import {
    fuelLabels, bodyTypeLabels, transmissionLabels, drivetrainLabels, translate,
} from '../../data/options'
import './CarForm.css'

const MAX_PHOTOS = 10
const currentYear = new Date().getFullYear()

// Фото у формі буває двох видів:
//   { kind: 'existing', id, url }   — вже збережене на сервері
//   { kind: 'new', file, preview }  — щойно вибране, preview це тимчасова адреса для показу
const toExistingPhoto = (image) => ({ kind: 'existing', id: image.id, url: image.url, key: `e${image.id}` })
const photoSrc = (photo) => (photo.kind === 'existing' ? photo.url : photo.preview)

/**
 * Форма авто — однакова для додавання й редагування.
 *  options  — довідники з /api/options
 *  car      — авто для редагування (з /api/admin/cars/:id) або null для нового
 *  onSubmit — отримує FormData, має повернути Promise
 */
function CarForm({ options, car = null, onSubmit, onCancel, submitLabel = 'Зберегти' }) {
    const [brandId, setBrandId] = useState(car ? String(car.brandId) : '')
    const [photos, setPhotos] = useState(() => (car ? car.images.map(toExistingPhoto) : []))
    const [sending, setSending] = useState(false)
    const [error, setError] = useState('')

    // Звільняємо тимчасові адреси нових фото, коли форму закривають
    const photosRef = useRef(photos)
    useEffect(() => { photosRef.current = photos }, [photos])
    useEffect(() => () => {
        photosRef.current.forEach((photo) => photo.kind === 'new' && URL.revokeObjectURL(photo.preview))
    }, [])

    const models = options.models.filter((model) => model.brandId === Number(brandId))

    const addPhotos = (event) => {
        const files = [...event.target.files]
        event.target.value = '' // щоб можна було вибрати той самий файл ще раз

        setPhotos((previous) => {
            const free = MAX_PHOTOS - previous.length
            const added = files.slice(0, free).map((file) => {
                const preview = URL.createObjectURL(file)
                return { kind: 'new', file, preview, key: preview }
            })
            return [...previous, ...added]
        })
    }

    const removePhoto = (index) => {
        const photo = photos[index]
        if (photo.kind === 'new') URL.revokeObjectURL(photo.preview)
        setPhotos((previous) => previous.filter((_, i) => i !== index))
    }

    const makeMain = (index) => {
        setPhotos((previous) => [previous[index], ...previous.filter((_, i) => i !== index)])
    }

    const move = (index, step) => {
        setPhotos((previous) => {
            const target = index + step
            if (target < 0 || target >= previous.length) return previous
            const next = [...previous]
            ;[next[index], next[target]] = [next[target], next[index]]
            return next
        })
    }

    const submit = async (event) => {
        event.preventDefault()
        const form = event.currentTarget

        // FormData збирає всі поля форми за їхніми name="..."
        const formData = new FormData(form)
        formData.set('isNew', form.elements.isNew.checked ? 'true' : 'false')

        // Нові файли йдуть у поле "photos", а "order" описує порядок усіх фото:
        // "e:<id>" — фото, що вже є на сервері, "n:<номер>" — новий файл. Перше фото — головне.
        const order = []
        let newIndex = 0
        for (const photo of photos) {
            if (photo.kind === 'existing') {
                order.push(`e:${photo.id}`)
            } else {
                formData.append('photos', photo.file)
                order.push(`n:${newIndex++}`)
            }
        }
        formData.set('order', JSON.stringify(order))

        setSending(true)
        setError('')
        try {
            await onSubmit(formData)
        } catch (submitError) {
            setError(submitError.message)
            setSending(false)
        }
    }

    const renderOptions = (items, labels) => items.map((item) => (
        <option key={item.id} value={item.id}>{translate(labels, item.name)}</option>
    ))

    const value = (field) => car?.[field] ?? ''

    return (
        <form className='CarForm' onSubmit={submit}>
            <fieldset disabled={sending}>
                <section className='CarFormSection'>
                    <h2>Основне</h2>
                    <div className='CarFormGrid'>
                        <label>
                            <span>Марка *</span>
                            <select name='brandId' value={brandId} onChange={(event) => setBrandId(event.target.value)} required>
                                <option value='' disabled>Оберіть марку</option>
                                {renderOptions(options.brands)}
                            </select>
                        </label>

                        <label>
                            <span>Модель *</span>
                            {/* key={brandId}: при зміні марки список моделей створюється заново й вибір скидається */}
                            <select
                                name='modelId'
                                key={brandId}
                                defaultValue={car && String(car.brandId) === brandId ? car.modelId : ''}
                                required
                                disabled={!brandId}
                            >
                                <option value='' disabled>{brandId ? 'Оберіть модель' : 'Спершу оберіть марку'}</option>
                                {renderOptions(models)}
                            </select>
                        </label>

                        <label>
                            <span>Версія / комплектація</span>
                            <input name='trim' type='text' placeholder='Напр. 4S, M340i, 300' maxLength={100} defaultValue={value('trim')} />
                        </label>

                        <label>
                            <span>Рік випуску *</span>
                            <input name='year' type='number' min='1900' max={currentYear + 1} placeholder={currentYear} required defaultValue={value('year')} />
                        </label>

                        <label>
                            <span>Пробіг, км *</span>
                            <input name='mileage' type='number' min='0' placeholder='0' required defaultValue={value('mileage')} />
                        </label>

                        <label>
                            <span>Ціна, $ *</span>
                            <input name='price' type='number' min='0' placeholder='50000' required defaultValue={value('price')} />
                        </label>
                    </div>
                </section>

                <section className='CarFormSection'>
                    <h2>Характеристики</h2>
                    <div className='CarFormGrid'>
                        <label>
                            <span>Пальне</span>
                            <select name='fuelTypeId' defaultValue={value('fuelTypeId')}>
                                <option value=''>Не вказано</option>
                                {renderOptions(options.fuelTypes, fuelLabels)}
                            </select>
                        </label>

                        <label>
                            <span>Кузов</span>
                            <select name='bodyTypeId' defaultValue={value('bodyTypeId')}>
                                <option value=''>Не вказано</option>
                                {renderOptions(options.bodyTypes, bodyTypeLabels)}
                            </select>
                        </label>

                        <label>
                            <span>Коробка передач</span>
                            <select name='transmissionId' defaultValue={value('transmissionId')}>
                                <option value=''>Не вказано</option>
                                {renderOptions(options.transmissions, transmissionLabels)}
                            </select>
                        </label>

                        <label>
                            <span>Привід</span>
                            <select name='drivetrainId' defaultValue={value('drivetrainId')}>
                                <option value=''>Не вказано</option>
                                {renderOptions(options.drivetrains, drivetrainLabels)}
                            </select>
                        </label>
                    </div>

                    <label className='CarFormCheckbox'>
                        <input name='isNew' type='checkbox' defaultChecked={Boolean(car?.isNew)} />
                        <span>Позначити як «Новинка»</span>
                    </label>
                </section>

                <section className='CarFormSection'>
                    <div className='CarFormPhotosHeading'>
                        <h2>Фото</h2>
                        <small>{photos.length} / {MAX_PHOTOS} · JPG, PNG, WEBP, AVIF до 10 МБ · перше фото — головне</small>
                    </div>

                    <div className='PhotoGrid'>
                        {photos.map((photo, index) => (
                            <div className='PhotoItem' key={photo.key}>
                                <img src={photoSrc(photo)} alt={`Фото ${index + 1}`} />
                                {index === 0 && <span className='PhotoMainBadge'>Головне</span>}
                                {photo.kind === 'new' && <span className='PhotoNewBadge'>Нове</span>}
                                <div className='PhotoActions'>
                                    <button type='button' onClick={() => move(index, -1)} disabled={index === 0} aria-label='Перемістити ліворуч'>←</button>
                                    <button type='button' onClick={() => move(index, 1)} disabled={index === photos.length - 1} aria-label='Перемістити праворуч'>→</button>
                                    {index !== 0 && (
                                        <button type='button' onClick={() => makeMain(index)}>Головне</button>
                                    )}
                                    <button type='button' className='PhotoRemove' onClick={() => removePhoto(index)} aria-label='Видалити фото'>✕</button>
                                </div>
                            </div>
                        ))}

                        {photos.length < MAX_PHOTOS && (
                            <label className='PhotoAdd'>
                                <input type='file' accept='image/jpeg,image/png,image/webp,image/avif' multiple onChange={addPhotos} />
                                <span>+</span>
                                <small>Додати фото</small>
                            </label>
                        )}
                    </div>
                </section>

                {error && <p className='CarFormError'>{error}</p>}

                <div className='CarFormButtons'>
                    {onCancel && (
                        <button className='CarFormButton CarFormButtonSecondary' type='button' onClick={onCancel}>Скасувати</button>
                    )}
                    <button className='CarFormButton' type='submit'>
                        {sending ? 'Збереження…' : submitLabel}
                    </button>
                </div>
            </fieldset>
        </form>
    )
}

export default CarForm
