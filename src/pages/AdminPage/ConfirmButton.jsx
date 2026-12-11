import { useState } from 'react'

// Кнопка небезпечної дії (видалення): перший клік питає «Точно?», другий — виконує.
function ConfirmButton({ children, question = 'Точно видалити?', onConfirm, disabled = false, title }) {
    const [asking, setAsking] = useState(false)
    const [busy, setBusy] = useState(false)

    if (!asking) {
        return (
            <button className='AdminSmallButton AdminSmallButtonDanger' type='button' onClick={() => setAsking(true)} disabled={disabled} title={title}>
                {children}
            </button>
        )
    }

    const confirm = async () => {
        setBusy(true)
        try {
            await onConfirm()
        } finally {
            setBusy(false)
            setAsking(false)
        }
    }

    return (
        <span className='AdminConfirm'>
            <span>{question}</span>
            <button className='AdminSmallButton AdminSmallButtonDangerFilled' type='button' onClick={confirm} disabled={busy}>Так</button>
            <button className='AdminSmallButton' type='button' onClick={() => setAsking(false)} disabled={busy}>Ні</button>
        </span>
    )
}

export default ConfirmButton
