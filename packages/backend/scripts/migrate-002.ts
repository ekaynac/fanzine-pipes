import mysql from 'mysql2/promise';
import 'dotenv/config';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3312', 10),
  database: process.env.DB_NAME || 'mevzular_fms',
  user: process.env.DB_USER || 'mevzular',
  password: process.env.DB_PASSWORD || 'mevzular123',
});

async function migrate() {
  try {
    console.log('Running migration 002: Add publication fields...');

    // Add publication_type to submissions
    try {
      await pool.execute(`
        ALTER TABLE submissions
        ADD COLUMN publication_type ENUM('PRINT', 'WEBSITE') NULL
        AFTER status
      `);
      console.log('✓ Added publication_type column to submissions');
    } catch (e: any) {
      if (e.errno === 1060) {
        console.log('- publication_type column already exists');
      } else {
        throw e;
      }
    }

    // Add cover_image_key to issues
    try {
      await pool.execute(`
        ALTER TABLE issues
        ADD COLUMN cover_image_key VARCHAR(500) NULL
        AFTER status
      `);
      console.log('✓ Added cover_image_key column to issues');
    } catch (e: any) {
      if (e.errno === 1060) {
        console.log('- cover_image_key column already exists');
      } else {
        throw e;
      }
    }

    // Add index
    try {
      await pool.execute(`
        CREATE INDEX idx_publication_type ON submissions(publication_type)
      `);
      console.log('✓ Added index for publication_type');
    } catch (e: any) {
      if (e.errno === 1061) {
        console.log('- Index already exists');
      } else {
        throw e;
      }
    }

    console.log('\n✅ Migration completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
