import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { createAdminApi } from '../../api/admin'
import { getCars, getOptions } from '../../api/cars'
import CarForm from '../../components/CarForm/CarForm'
import AdminCars from './AdminCars'
import AdminBrands from './AdminBrands'
import './AdminPage.css'

// Сторінка відкривається лише за посиланням /admin/<ключ>.
// Ключ береться з адреси й надсилається з кожним запитом; сервер порівнює його з ADMIN_KEY у .env.
function AdminPage() {
    const { key } = useParams()
    const api = useMemo(() => createAdminApi(key), [key])

    const [access, setAccess] = useState('checking') // 'checking' | 'ok' | 'denied' | 'error'
    const [tab, setTab] = useState('cars') // 'cars' | 'brands'
    const [view, setView] = useState({ type: 'list' }) // list | add | edit (з car)
    const [cars, setCars] = useState([])
    const [options, setOptions] = useState(null)
    const [toast, setToast] = useState(null)

    const notify = useCallback((type, text) => setToast({ type, text, id: Date.now() }), [])

    // Повідомлення ховається саме через 3.5 секунди
    useEffect(() => {
        if (!toast) return
        const timer = setTimeout(() => setToast(null), 3500)
        return () => clearTimeout(timer)
    }, [toast])

    const reloadCars = useCallback(() => getCars().then(setCars), [])
    const reloadOptions = useCallback(() => getOptions().then(setOptions), [])

    // При відкритті: перевіряємо ключ, потім вантажимо дані
    useEffect(() => {
        let ignore = false
        api.check()
            .then(() => Promise.all([getCars(), getOptions()]))
            .then(([carsData, optionsData]) => {
                if (ignore) return
                setCars(carsData)
                setOptions(optionsData)
                setAccess('ok')
            })
            .catch((error) => {
                if (!ignore) setAccess(error.status === 401 ? 'denied' : 'error')
            })
        return () => { ignore = true }
    }, [api])

    const showView = (nextView) => {
        setView(nextView)
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const openEdit = async (id) => {
        try {
            const car = await api.getCar(id)
            showView({ type: 'edit', car })
        } catch (error) {
            notify('error', error.message)
        }
    }

    const handleCreate = async (formData) => {
        const car = await api.createCar(formData)
        await reloadCars()
        showView({ type: 'list' })
        notify('success', `${car.brand} ${car.model} додано`)
    }

    const handleUpdate = async (formData) => {
        const car = await api.updateCar(view.car.id, formData)
        await reloadCars()
        showView({ type: 'list' })
        notify('success', `${car.brand} ${car.model} збережено`)
    }

    const handleDelete = async (car) => {
        try {
            await api.deleteCar(car.id)
            await reloadCars()
            notify('success', `${car.brand} ${car.model} видалено`)
        } catch (error) {
            notify('error', error.message)
        }
    }

    // ---------- Немає доступу / завантаження ----------
    if (access !== 'ok') {
        const messages = {
            checking: ['Перевірка доступу…', ''],
            denied: ['Доступ заборонено', 'Посилання неправильне або застаріло. Перевір ADMIN_KEY у файлі .env.'],
            error: ['Сервер недоступний', 'Перевір, чи запущено бекенд (npm run server).'],
        }
        const [title, text] = messages[access]

        return (
            <main className='AdminPage'>
                <div className='AdminContainer'>
                    <div className='AdminGate'>
                        <h1>{title}</h1>
                        {text && <p>{text}</p>}
                        {access !== 'checking' && <Link className='AdminButton' to='/'>На головну</Link>}
                    </div>
                </div>
            </main>
        )
    }

    const newCount = cars.filter((car) => car.isNew).length
    const photoCount = cars.reduce((sum, car) => sum + car.images.length, 0)
    const isForm = view.type !== 'list'

    return (
        <main className='AdminPage'>
            <div className='AdminContainer'>
                {/* ---------- Шапка ---------- */}
                <div className='AdminHeading'>
                    <div>
                        <p className='AdminLabel'>Панель керування</p>
                        <h1>
                            {view.type === 'add' && 'Нове авто'}
                            {view.type === 'edit' && 'Редагування авто'}
                            {view.type === 'list' && 'Керування каталогом'}
                        </h1>
                    </div>
                    <div className='AdminHeadingActions'>
                        <Link className='AdminButton AdminButtonSecondary' to='/' target='_blank'>Відкрити сайт ↗</Link>
                        {!isForm && tab === 'cars' && (
                            <button className='AdminButton' type='button' onClick={() => showView({ type: 'add' })}>+ Додати авто</button>
                        )}
                    </div>
                </div>

                {isForm ? (
                    // ---------- Форма додавання / редагування ----------
                    <>
                        <button className='AdminBack' type='button' onClick={() => showView({ type: 'list' })}>← До списку</button>
                        <CarForm
                            key={view.type === 'edit' ? view.car.id : 'new'}
                            options={options}
                            car={view.type === 'edit' ? view.car : null}
                            onSubmit={view.type === 'edit' ? handleUpdate : handleCreate}
                            onCancel={() => showView({ type: 'list' })}
                            submitLabel={view.type === 'edit' ? 'Зберегти зміни' : 'Додати авто'}
                        />
                    </>
                ) : (
                    <>
                        {/* ---------- Цифри ---------- */}
                        <div className='AdminStats'>
                            <div className='AdminStat'><span>Авто в каталозі</span><strong>{cars.length}</strong></div>
                            <div className='AdminStat'><span>Новинки</span><strong>{newCount}</strong></div>
                            <div className='AdminStat'><span>Фото</span><strong>{photoCount}</strong></div>
                            <div className='AdminStat'><span>Марок / моделей</span><strong>{options.brands.length} / {options.models.length}</strong></div>
                        </div>

                        {/* ---------- Вкладки ---------- */}
                        <div className='AdminTabs' role='tablist'>
                            <button type='button' role='tab' aria-selected={tab === 'cars'} className={tab === 'cars' ? 'active' : ''} onClick={() => setTab('cars')}>
                                Автомобілі
                            </button>
                            <button type='button' role='tab' aria-selected={tab === 'brands'} className={tab === 'brands' ? 'active' : ''} onClick={() => setTab('brands')}>
                                Марки та моделі
                            </button>
                        </div>

                        {tab === 'cars' ? (
                            <AdminCars
                                cars={cars}
                                onAdd={() => showView({ type: 'add' })}
                                onEdit={openEdit}
                                onDelete={handleDelete}
                            />
                        ) : (
                            <AdminBrands api={api} notify={notify} onChanged={reloadOptions} />
                        )}
                    </>
                )}
            </div>

            {toast && (
                <div key={toast.id} className={`AdminToast AdminToast-${toast.type}`} role='status'>
                    {toast.text}
                </div>
            )}
        </main>
    )
}

export default AdminPage
