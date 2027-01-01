import 'dotenv/config.js';
import pool from './config/dbconfig.js';
try {
    const [rows] = await pool.query(`select version() as mysql_version,database() as database_name`);
    console.log('MySQL connection successful!');
    console.log('MySQL Version:', rows[0].mysql_version);
    console.log('Database:', rows[0].database_name);
    
}catch (error) {
    console.error('MySQL connection failed:', error.message);

} finally {
    await pool.end();
}