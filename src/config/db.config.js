import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const poolPromise = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000,
});

poolPromise
  .getConnection()
  .then(() => {
    console.log('✅ Conectado a MySQL');
  })
  .catch((err) => {
    console.error('❌ Error de conexión a la base de datos:', err.message);
    process.exit(1);
  });

// Exportar como 'poolPromise' (existente) y también como 'db' (para compatibilidad)
export { poolPromise };
export const db = poolPromise;