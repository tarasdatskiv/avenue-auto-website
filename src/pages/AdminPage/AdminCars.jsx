import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import ConfirmButton from './ConfirmButton'

const sorters = {
    newest: (a, b) => b.id - a.id,
    name: (a, b) => `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`),
    priceDesc: (a, b) => b.price - a.price,
    priceAsc: (a, b) => a.price - b.price,
}

// Список авто: пошук, сортування, редагування, видалення
function AdminCars({ cars, onAdd, onEdit, onDelete }) {
    const [search, setSearch] = useState('')
    const [sortBy, setSortBy] = useState('newest')

    const visibleCars = useMemo(() => {
        const query = search.trim().toLowerCase()
        return cars
            .filter((car) => !query || `${car.brand} ${car.model} ${car.year}`.toLowerCase().includes(query))
            .sort(sorters[sortBy])
    }, [cars, search, sortBy])

    return (
        <section className='AdminPanel'>
            <div className='AdminToolbar'>
                <input
                    className='AdminInput AdminSearch'
                    type='search'
                    placeholder='Пошук за маркою, моделлю або роком'
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <select className='AdminInput AdminSelect' value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                    <option value='newest'>Спочатку додані останніми</option>
                    <option value='name'>За назвою</option>
                    <option value='priceDesc'>Від дорогих</option>
                    <option value='priceAsc'>Від дешевих</option>
                </select>
            </div>

            {cars.length === 0 ? (
                <div className='AdminEmpty'>
                    <p>У каталозі ще немає авто.</p>
                    <button className='AdminButton' type='button' onClick={onAdd}>+ Додати перше авто</button>
                </div>
            ) : visibleCars.length === 0 ? (
                <div className='AdminEmpty'><p>Нічого не знайдено.</p></div>
            ) : (
                <ul className='AdminCarList'>
                    {visibleCars.map((car) => (
                        <li className='AdminCarRow' key={car.id}>
                            <div className='AdminCarThumb'>
                                {car.images[0] ? <img src={car.images[0]} alt='' /> : <span>Немає фото</span>}
                            </div>

                            <div className='AdminCarMain'>
                                <div className='AdminCarTitle'>
                                    <strong>{car.brand} {car.model}</strong>
                                    {car.isNew && <span className='AdminBadge'>Новинка</span>}
                                </div>
                                <p className='AdminCarMeta'>
                                    {[car.year, `${car.mileage.toLocaleString('uk-UA')} км`, car.fuel, car.bodyType, car.transmission]
                                        .filter(Boolean).join(' · ')}
                                </p>
                                <p className='AdminCarMeta AdminCarMetaMuted'>ID {car.id} · фото: {car.images.length}</p>
                            </div>

                            <p className='AdminCarPrice'>{car.price.toLocaleString('uk-UA')} $</p>

                            <div className='AdminCarActions'>
                                <Link className='AdminSmallButton' to={`/cars/${car.id}`} target='_blank'>Переглянути</Link>
                                <button className='AdminSmallButton AdminSmallButtonPrimary' type='button' onClick={() => onEdit(car.id)}>Редагувати</button>
                                <ConfirmButton onConfirm={() => onDelete(car)}>Видалити</ConfirmButton>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

export default AdminCars
