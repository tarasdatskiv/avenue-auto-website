import favourite_dark from "../../assets/icons/favorite-dark.svg"
import keyboard_arrow_right from "../../assets/icons/chevron-right.svg"
import './CarCard.css'
import { Link, useNavigate } from 'react-router'

function CarCard({ car }){
    const navigate = useNavigate()
    const carUrl = `/cars/${car.id}`

    return(
        // Клік по будь-якому місцю картки відкриває сторінку авто
        <div className='CarCard' onClick={() => navigate(carUrl)}>
            <div className='CardHeader'>
                {car.images.length > 0 ? (
                    <img className='CarImage' src={car.images[0]} alt={`${car.brand} ${car.model}`} />
                ) : (
                    <div className='CarImage CarImagePlaceholder'>Немає фото</div>
                )}
                {car.isNew && <span className='CardBadge'>Новинка</span>}
                <button className='LikeButton' type='button' aria-label='Додати в обране' onClick={(event) => event.stopPropagation()}>
                    <img src={favourite_dark} alt='' />
                </button>
            </div>
            <div className='CardContent'>
                <div className='CardTitleRow'>
                    <p className='CarBrand'>{car.brand}</p>
                    <p className='CarYear'>{car.year}</p>
                </div>
                <h2 className='CarModel'>{car.model}</h2>

                <div className='CarSpecs'>
                    <div className='CarSpec'>
                        <span>Пробіг</span>
                        <strong>{car.mileage.toLocaleString('uk-UA')} км</strong>
                    </div>
                    <div className='CarSpec'>
                        <span>Пальне</span>
                        <strong>{car.fuel}</strong>
                    </div>
                    <div className='CarSpec'>
                        <span>Кузов</span>
                        <strong>{car.bodyType}</strong>
                    </div>
                </div>

                <div className='Price'>
                    <div>
                        <span>Ціна</span>
                        <p>{car.price.toLocaleString('uk-UA')} $</p>
                    </div>
                    <Link className='OpenButton' to={carUrl} aria-label={`Відкрити ${car.brand} ${car.model}`} onClick={(event) => event.stopPropagation()}>
                        <img src={keyboard_arrow_right} alt='' />
                    </Link>
                </div>
            </div>
        </div>
    )
}

export default CarCard
