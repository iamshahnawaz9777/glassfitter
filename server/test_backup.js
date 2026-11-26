import { DuckDbAdapter } from './dbAdapter.js';
import { TursoDbAdapter } from './tursoDbAdapter.js';
import dotenv from 'dotenv';
import { join } from 'path';

dotenv.config();

const localDb = new DuckDbAdapter(join(process.cwd(), 'database.db'));
const tursoUrl = process.env.TURSO_DATABASE_URL || 'libsql://fitterglass-iamshahrex.aws-ap-south-1.turso.io';
const tursoToken = process.env.TURSO_AUTH_TOKEN || '';
const tursoDb = new TursoDbAdapter(tursoUrl, tursoToken);

async function runTests() {
  console.log('=== 1. CHECK LOCAL SQLITE DATABASE ===');
  const tables = ['window_types', 'hardware_inventory', 'window_hardware_mapping', 'window_assembly_steps', 'inventory_transactions', 'profile_series', 'fabricator_systems', 'users'];
  for (const t of tables) {
    try {
      const rows = await localDb.all(`SELECT count(*) as cnt FROM ${t}`);
      console.log(`Local DB [${t}]: ${rows[0]?.cnt} rows`);
    } catch (e) {
      console.log(`Local DB [${t}]: Error - ${e.message}`);
    }
  }

  console.log('\n=== 2. CHECK TURSO CLOUD DATABASE ===');
  if (tursoDb.connected) {
    for (const t of tables) {
      try {
        const rows = await tursoDb.all(`SELECT count(*) as cnt FROM ${t}`);
        console.log(`Turso DB [${t}]: ${rows[0]?.cnt} rows`);
      } catch (e) {
        console.log(`Turso DB [${t}]: Error - ${e.message}`);
      }
    }
  } else {
    console.log('Turso DB: Not Connected');
  }

  console.log('\n=== 3. TEST BACKUP API ===');
  try {
    const backupRes = await fetch('http://localhost:3001/api/database/backup', { method: 'POST' });
    const backupData = await backupRes.json();
    console.log('Backup creation response:', backupData);

    const listRes = await fetch('http://localhost:3001/api/database/backups');
    const listData = await listRes.json();
    console.log(`Backups found (${listData.length}):`, listData.slice(0, 3).map(b => `${b.name} (${b.size} bytes)`));
  } catch (err) {
    console.error('Backup API Test Error:', err);
  }

  console.log('\n=== 4. TEST BI-DIRECTIONAL CLOUD & LOCAL SYNC ===');
  try {
    const syncRes = await fetch('http://localhost:3001/api/database/sync', { method: 'POST' });
    const syncData = await syncRes.json();
    console.log('Sync Response:', syncData);
  } catch (err) {
    console.error('Sync Error:', err);
  }

  console.log('\n=== 5. TEST DATA PERSISTENCE ACROSS SAVES ===');
  const testId = 'hw-test-' + Date.now();
  try {
    // Insert a test item via API
    const insertRes = await fetch('http://localhost:3001/api/hardware-inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: testId,
        item_name: 'Backup Verification Lock',
        item_name_hi: 'बैकअप सत्यापन ताला',
        item_type: 'Lock',
        item_type_hi: 'ताला',
        color: 'Gold',
        current_stock: 50,
        min_stock_alert: 5
      })
    });
    console.log('API Insert status:', insertRes.status);
    const createdItem = await insertRes.json();
    console.log('API Inserted Item:', createdItem.item_name);

    // Verify local SQLite has the item
    const localCheck = await localDb.get('SELECT * FROM hardware_inventory WHERE id = ?', [testId]);
    console.log('Verified in Local SQLite database.db:', localCheck?.item_name === 'Backup Verification Lock' ? 'PASS (Saved Locally)' : 'FAIL');

    // Verify Turso has the item
    if (tursoDb.connected) {
      const tursoCheck = await tursoDb.get('SELECT * FROM hardware_inventory WHERE id = ?', [testId]);
      console.log('Verified in Turso Cloud:', tursoCheck?.item_name === 'Backup Verification Lock' ? 'PASS (Saved in Cloud)' : 'FAIL');
    }

    // Clean up test item
    await fetch(`http://localhost:3001/api/hardware-inventory/${testId}`, { method: 'DELETE' });
    console.log('Cleaned up test item via API DELETE.');

    const localAfterDelete = await localDb.get('SELECT * FROM hardware_inventory WHERE id = ?', [testId]);
    console.log('Verified local delete:', localAfterDelete === null ? 'PASS' : 'FAIL');
  } catch (err) {
    console.error('API Save Test Error:', err);
  }
}

runTests();
