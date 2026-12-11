import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { createCar, getOptions } from '../../api/cars'
import {
    fuelLabels, bodyTypeLabels, transmissionLabels, drivetrainLabels, translate,
} from '../../data/options'
import './AddCarPage.css'

const MAX_PHOTOS = 10
const currentYear = new Date().getFullYear()

function AddCarPage() {
    const [options, setOptions] = useState(null)
    const [brandId, setBrandId] = useState('')
    // Кожне фото: { file, preview } — preview це тимчасова адреса для показу в браузері
    const [photos, setPhotos] = useState([])
    const [status, setStatus] = useState({ type: 'idle', message: '' })

    useEffect(() => {
        getOptions()
            .then(setOptions)
            .catch(() => setStatus({ type: 'error', message: 'Не вдалося завантажити довідники. Чи запущено сервер?' }))
    }, [])

    // Звільняємо тимчасові адреси фото, коли сторінку закривають
    const photosRef = useRef(photos)
    useEffect(() => { photosRef.current = photos }, [photos])
    useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview)), [])

    const models = options?.models.filter((model) => model.brandId === Number(brandId)) ?? []

    const addPhotos = (event) => {
        const files = [...event.target.files]
        event.target.value = '' // щоб можна було вибрати той самий файл ще раз

        setPhotos((previous) => {
            const free = MAX_PHOTOS - previous.length
            const added = files.slice(0, free).map((file) => ({ file, preview: URL.createObjectURL(file) }))
            return [...previous, ...added]
        })
    }

    const removePhoto = (index) => {
        URL.revokeObjectURL(photos[index].preview)
        setPhotos((previous) => previous.filter((_, i) => i !== index))
    }

    const makeMain = (index) => {
        setPhotos((previous) => [previous[index], ...previous.filter((_, i) => i !== index)])
    }

    const submit = async (event) => {
        event.preventDefault()
        const form = event.currentTarget

        // FormData збирає всі поля форми за їхніми name="..."
        const formData = new FormData(form)
        formData.set('isNew', form.elements.isNew.checked ? 'true' : 'false')
        photos.forEach((photo) => formData.append('photos', photo.file))

        setStatus({ type: 'sending', message: '' })
        try {
            const car = await createCar(formData)
            setStatus({ type: 'success', message: `${car.brand} ${car.model} додано в каталог` })
            form.reset()
            setBrandId('')
            photos.forEach((photo) => URL.revokeObjectURL(photo.preview))
            setPhotos([])
        } catch (error) {
            setStatus({ type: 'error', message: error.message })
        }
    }

    const renderOptions = (items, labels) => items.map((item) => (
        <option key={item.id} value={item.id}>{translate(labels, item.name)}</option>
    ))

    return (
        <main className='AddCarPage'>
            <div className='AddCarContainer'>
                <p className='AddCarLabel'>Адмін-панель</p>
                <h1>Додати авто</h1>

                <form className='AddCarForm' onSubmit={submit}>
                    <fieldset disabled={!options || status.type === 'sending'}>
                        <div className='AddCarGrid'>
                            <label>
                                <span>Марка *</span>
                                <select name='brandId' value={brandId} onChange={(event) => setBrandId(event.target.value)} required>
                                    <option value='' disabled>Оберіть марку</option>
                                    {options && renderOptions(options.brands)}
                                </select>
                            </label>

                            <label>
                                <span>Модель *</span>
                                <select name='modelId' defaultValue='' key={brandId} required disabled={!brandId}>
                                    <option value='' disabled>{brandId ? 'Оберіть модель' : 'Спершу оберіть марку'}</option>
                                    {renderOptions(models)}
                                </select>
                            </label>

                            <label>
                                <span>Версія / комплектація</span>
                                <input name='trim' type='text' placeholder='Напр. 4S, M340i, 300' maxLength={100} />
                            </label>

                            <label>
                                <span>Рік випуску *</span>
                                <input name='year' type='number' min='1900' max={currentYear + 1} placeholder={currentYear} required />
                            </label>

                            <label>
                                <span>Пробіг, км *</span>
                                <input name='mileage' type='number' min='0' placeholder='0' required />
                            </label>

                            <label>
                                <span>Ціна, $ *</span>
                                <input name='price' type='number' min='0' placeholder='50000' required />
                            </label>

                            <label>
                                <span>Пальне</span>
                                <select name='fuelTypeId' defaultValue=''>
                                    <option value=''>Не вказано</option>
                                    {options && renderOptions(options.fuelTypes, fuelLabels)}
                                </select>
                            </label>

                            <label>
                                <span>Кузов</span>
                                <select name='bodyTypeId' defaultValue=''>
                                    <option value=''>Не вказано</option>
                                    {options && renderOptions(options.bodyTypes, bodyTypeLabels)}
                                </select>
                            </label>

                            <label>
                                <span>Коробка передач</span>
                                <select name='transmissionId' defaultValue=''>
                                    <option value=''>Не вказано</option>
                                    {options && renderOptions(options.transmissions, transmissionLabels)}
                                </select>
                            </label>

                            <label>
                                <span>Привід</span>
                                <select name='drivetrainId' defaultValue=''>
                                    <option value=''>Не вказано</option>
                                    {options && renderOptions(options.drivetrains, drivetrainLabels)}
                                </select>
                            </label>
                        </div>

                        <label className='AddCarCheckbox'>
                            <input name='isNew' type='checkbox' />
                            <span>Позначити як «Новинка»</span>
                        </label>

                        <section className='AddCarPhotos'>
                            <div className='AddCarPhotosHeading'>
                                <h2>Фото</h2>
                                <small>{photos.length} / {MAX_PHOTOS} · JPG, PNG, WEBP, AVIF до 10 МБ</small>
                            </div>

                            <div className='PhotoGrid'>
                                {photos.map((photo, index) => (
                                    <div className='PhotoItem' key={photo.preview}>
                                        <img src={photo.preview} alt={`Фото ${index + 1}`} />
                                        {index === 0 && <span className='PhotoMainBadge'>Головне</span>}
                                        <div className='PhotoActions'>
                                            {index !== 0 && (
                                                <button type='button' onClick={() => makeMain(index)}>Зробити головним</button>
                                            )}
                                            <button type='button' onClick={() => removePhoto(index)} aria-label='Видалити фото'>✕</button>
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

                        <button className='AddCarButton' type='submit'>
                            {status.type === 'sending' ? 'Збереження…' : 'Зберегти авто'}
                        </button>
                    </fieldset>

                    {status.type === 'success' && (
                        <p className='AddCarMessage AddCarMessageSuccess'>
                            {status.message}. <Link to='/'>Перейти до каталогу</Link>
                        </p>
                    )}
                    {status.type === 'error' && (
                        <p className='AddCarMessage AddCarMessageError'>{status.message}</p>
                    )}
                </form>
            </div>
        </main>
    )
}

export default AddCarPage
