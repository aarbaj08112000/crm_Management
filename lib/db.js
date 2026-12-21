import mysql from 'mysql2/promise';

const dbConfig = {
  host: process.env.MYSQL_HOST || 'localhost',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || 'Root@123',
  database: process.env.MYSQL_DATABASE || 'enquiry_db',
  timezone: '+05:30',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

function attachTimezone(p) {
  if (p && !p.__tzAttached) {
    p.on('connection', (connection) => {
      connection.query("SET time_zone = '+05:30'");
    });
    p.__tzAttached = true;
  }
  return p;
}

// Prevent multiple pools in development due to HMR
let pool;
if (process.env.NODE_ENV === 'production') {
  pool = attachTimezone(mysql.createPool(dbConfig));
} else {
  if (!global.mysqlPool) {
    global.mysqlPool = attachTimezone(mysql.createPool(dbConfig));
  }
  pool = global.mysqlPool;
}

export { pool };

export async function query(sql, params) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}
