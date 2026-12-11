import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { getCar } from '../../api/cars'
import './CarPage.css'

function CarPageContent({ id }) {
    const [car, setCar] = useState(null)
    const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
    const [activeIndex, setActiveIndex] = useState(0)

    useEffect(() => {
        let ignore = false

        getCar(id)
            .then((data) => {
                if (ignore) return
                setCar(data)
                setStatus('ready')
            })
            .catch(() => {
                if (!ignore) setStatus('error')
            })

        return () => { ignore = true }
    }, [id])

    if (status === 'loading') {
        return <main className='CarPage'><p className='CarPageMessage'>Завантаження…</p></main>
    }

    if (status === 'error') {
        return (
            <main className='CarPage'>
                <div className='CarPageContainer'>
                    <p className='CarPageMessage'>Авто не знайдено.</p>
                    <Link className='CarPageBack' to='/'>← До каталогу</Link>
                </div>
            </main>
        )
    }

    const title = `${car.brand} ${car.model}`
    const images = car.images
    const hasManyPhotos = images.length > 1

    const showPrevious = () => setActiveIndex((index) => (index - 1 + images.length) % images.length)
    const showNext = () => setActiveIndex((index) => (index + 1) % images.length)

    const specs = [
        ['Рік випуску', car.year],
        ['Пробіг', `${car.mileage.toLocaleString('uk-UA')} км`],
        ['Пальне', car.fuel],
        ['Кузов', car.bodyType],
        ['Коробка передач', car.transmission],
        ['Привід', car.drivetrain],
    ].filter(([, value]) => value) // не показуємо те, що не вказано

    return (
        <main className='CarPage'>
            <div className='CarPageContainer'>
                <Link className='CarPageBack' to='/'>← До каталогу</Link>

                <div className='CarPageLayout'>
                    {/* ---------- Галерея ---------- */}
                    <section className='CarGallery'>
                        <div className='CarGalleryMain'>
                            {images.length > 0 ? (
                                <img src={images[activeIndex]} alt={`${title}, фото ${activeIndex + 1}`} />
                            ) : (
                                <div className='CarGalleryEmpty'>Немає фото</div>
                            )}

                            {car.isNew && <span className='CarPageBadge'>Новинка</span>}

                            {hasManyPhotos && (
                                <>
                                    <button className='CarGalleryArrow CarGalleryArrowLeft' type='button' onClick={showPrevious} aria-label='Попереднє фото'>‹</button>
                                    <button className='CarGalleryArrow CarGalleryArrowRight' type='button' onClick={showNext} aria-label='Наступне фото'>›</button>
                                    <span className='CarGalleryCounter'>{activeIndex + 1} / {images.length}</span>
                                </>
                            )}
                        </div>

                        {hasManyPhotos && (
                            <div className='CarGalleryThumbs'>
                                {images.map((image, index) => (
                                    <button
                                        key={image}
                                        type='button'
                                        className={index === activeIndex ? 'CarGalleryThumb active' : 'CarGalleryThumb'}
                                        onClick={() => setActiveIndex(index)}
                                        aria-label={`Показати фото ${index + 1}`}
                                    >
                                        <img src={image} alt='' />
                                    </button>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* ---------- Інформація ---------- */}
                    <aside className='CarInfo'>
                        <p className='CarInfoBrand'>{car.brand}</p>
                        <h1>{car.model}</h1>
                        <p className='CarInfoPrice'>{car.price.toLocaleString('uk-UA')} $</p>

                        <dl className='CarInfoSpecs'>
                            {specs.map(([label, value]) => (
                                <div key={label}>
                                    <dt>{label}</dt>
                                    <dd>{value}</dd>
                                </div>
                            ))}
                        </dl>

                        <a className='CarInfoCall' href='tel:+380671234567'>Зателефонувати</a>
                        <p className='CarInfoNote'>Авто можна оглянути у нашому салоні в Києві.</p>
                    </aside>
                </div>
            </div>
        </main>
    )
}

// id беремо з адреси /cars/:id. key={id} змушує React створити сторінку заново
// при переході на інше авто, тож стан (фото, завантаження) скидається сам.
function CarPage() {
    const { id } = useParams()
    return <CarPageContent key={id} id={id} />
}

export default CarPage
