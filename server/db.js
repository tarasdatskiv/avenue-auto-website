import pg from 'pg'

// Pool сам бере PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD зі змінних середовища.
// Їх підвантажує з файлу .env прапорець `node --env-file=.env` (див. package.json).
export const pool = new pg.Pool()
