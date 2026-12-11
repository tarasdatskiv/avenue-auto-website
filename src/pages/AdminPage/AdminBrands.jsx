import { useCallback, useEffect, useState } from 'react'
import ConfirmButton from './ConfirmButton'

// Назва з кнопкою «Змінити»: перетворюється на поле вводу
function EditableName({ value, onSave, className = '' }) {
    const [editing, setEditing] = useState(false)
    const [draft, setDraft] = useState(value)

    if (!editing) {
        return (
            <span className={`AdminEditable ${className}`}>
                <span>{value}</span>
                <button className='AdminSmallButton' type='button' onClick={() => { setDraft(value); setEditing(true) }}>Змінити</button>
            </span>
        )
    }

    const save = async (event) => {
        event.preventDefault()
        if (draft.trim() === value) return setEditing(false)
        const ok = await onSave(draft)
        if (ok) setEditing(false)
    }

    return (
        <form className='AdminInlineForm' onSubmit={save}>
            <input className='AdminInput' value={draft} onChange={(event) => setDraft(event.target.value)} autoFocus maxLength={100} />
            <button className='AdminSmallButton AdminSmallButtonPrimary' type='submit'>Зберегти</button>
            <button className='AdminSmallButton' type='button' onClick={() => setEditing(false)}>Скасувати</button>
        </form>
    )
}

// Невелика форма «назва + кнопка» для додавання марки чи моделі
function AddForm({ placeholder, buttonLabel, onAdd }) {
    const [name, setName] = useState('')

    const submit = async (event) => {
        event.preventDefault()
        if (!name.trim()) return
        const ok = await onAdd(name)
        if (ok) setName('')
    }

    return (
        <form className='AdminInlineForm' onSubmit={submit}>
            <input className='AdminInput' placeholder={placeholder} value={name} onChange={(event) => setName(event.target.value)} maxLength={100} />
            <button className='AdminSmallButton AdminSmallButtonPrimary' type='submit'>{buttonLabel}</button>
        </form>
    )
}

// Довідник марок і моделей: додавання, перейменування, видалення
function AdminBrands({ api, notify, onChanged }) {
    const [brands, setBrands] = useState(null)
    const [selectedId, setSelectedId] = useState(null)
    const [search, setSearch] = useState('')

    const reload = useCallback(() => api.getBrands().then(setBrands), [api])

    useEffect(() => {
        reload().catch((error) => notify('error', error.message))
    }, [reload, notify])

    // Обгортка для дій: виконує запит, оновлює списки й показує повідомлення.
    // Повертає true, якщо все вдалося — так форми знають, чи очищати поле.
    const run = async (action, successText) => {
        try {
            const result = await action()
            await reload()
            onChanged()
            notify('success', successText)
            return result ?? true
        } catch (error) {
            notify('error', error.message)
            return false
        }
    }

    if (!brands) return <section className='AdminPanel'><p className='AdminEmpty'>Завантаження…</p></section>

    const query = search.trim().toLowerCase()
    const visibleBrands = brands.filter((brand) => !query || brand.name.toLowerCase().includes(query))
    const selected = brands.find((brand) => brand.id === selectedId) ?? null
    const selectedCarCount = selected?.models.reduce((sum, model) => sum + model.carCount, 0) ?? 0

    const addBrand = async (name) => {
        const brand = await run(() => api.createBrand(name), `Марку «${name.trim()}» додано`)
        if (brand?.id) setSelectedId(brand.id)
        return Boolean(brand)
    }

    return (
        <div className='AdminBrands'>
            {/* ---------- Список марок ---------- */}
            <section className='AdminPanel AdminBrandList'>
                <h2>Марки <small>{brands.length}</small></h2>
                <AddForm placeholder='Нова марка' buttonLabel='Додати' onAdd={addBrand} />
                <input
                    className='AdminInput AdminBrandSearch'
                    type='search'
                    placeholder='Пошук марки'
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                />
                <ul>
                    {visibleBrands.map((brand) => (
                        <li key={brand.id}>
                            <button
                                type='button'
                                className={brand.id === selectedId ? 'active' : ''}
                                onClick={() => setSelectedId(brand.id)}
                            >
                                <span>{brand.name}</span>
                                <small>{brand.models.length}</small>
                            </button>
                        </li>
                    ))}
                </ul>
            </section>

            {/* ---------- Моделі вибраної марки ---------- */}
            <section className='AdminPanel AdminModelPanel'>
                {!selected ? (
                    <p className='AdminEmpty'>Обери марку зліва, щоб керувати її моделями.</p>
                ) : (
                    <>
                        <div className='AdminModelHeading'>
                            <EditableName
                                key={selected.id}
                                className='AdminBrandName'
                                value={selected.name}
                                onSave={(name) => run(() => api.renameBrand(selected.id, name), 'Марку перейменовано')}
                            />
                            <ConfirmButton
                                question='Видалити марку?'
                                disabled={selected.models.length > 0}
                                title={selected.models.length > 0 ? 'Спершу видали всі моделі цієї марки' : ''}
                                onConfirm={async () => {
                                    const ok = await run(() => api.deleteBrand(selected.id), `Марку «${selected.name}» видалено`)
                                    if (ok) setSelectedId(null)
                                }}
                            >
                                Видалити марку
                            </ConfirmButton>
                        </div>
                        <p className='AdminModelSummary'>
                            Моделей: {selected.models.length} · авто в каталозі: {selectedCarCount}
                        </p>

                        <AddForm
                            placeholder='Нова модель'
                            buttonLabel='Додати модель'
                            onAdd={(name) => run(() => api.createModel(selected.id, name), `Модель «${name.trim()}» додано`)}
                        />

                        {selected.models.length === 0 ? (
                            <p className='AdminEmpty'>У цієї марки ще немає моделей.</p>
                        ) : (
                            <ul className='AdminModelList'>
                                {selected.models.map((model) => (
                                    <li key={model.id}>
                                        <EditableName
                                            value={model.name}
                                            onSave={(name) => run(() => api.renameModel(model.id, name), 'Модель перейменовано')}
                                        />
                                        <span className='AdminModelCount'>{model.carCount > 0 ? `авто: ${model.carCount}` : ''}</span>
                                        <ConfirmButton
                                            question='Видалити?'
                                            disabled={model.carCount > 0}
                                            title={model.carCount > 0 ? 'Цю модель використовують авто в каталозі' : ''}
                                            onConfirm={() => run(() => api.deleteModel(model.id), `Модель «${model.name}» видалено`)}
                                        >
                                            Видалити
                                        </ConfirmButton>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )}
            </section>
        </div>
    )
}

export default AdminBrands
