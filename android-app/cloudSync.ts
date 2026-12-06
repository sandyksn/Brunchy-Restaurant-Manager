import * as SQLite from 'expo-sqlite';

export type PendingCloudOrder = {
  id: number;
  event_id: string;
  payload_json: string;
  attempts: number;
};

export async function initializeCloudSyncSchema(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS cloud_sync_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL UNIQUE,
      entity_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','synced','failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_cloud_sync_outbox_status
      ON cloud_sync_outbox(status, created_at);
  `);
}

export async function enqueueCloudOrder(
  db: SQLite.SQLiteDatabase,
  eventId: string,
  payload: Record<string, unknown>,
) {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO cloud_sync_outbox(event_id,entity_type,payload_json,status,created_at,updated_at)
     VALUES(?, 'pos_order', ?, 'pending', ?, ?)
     ON CONFLICT(event_id) DO NOTHING`,
    eventId, JSON.stringify(payload), now, now,
  );
}

export async function getPendingCloudOrders(db: SQLite.SQLiteDatabase, limit = 25) {
  return db.getAllAsync<PendingCloudOrder>(
    `SELECT id,event_id,payload_json,attempts
     FROM cloud_sync_outbox WHERE status IN ('pending','failed')
     ORDER BY id ASC LIMIT ?`, limit,
  );
}

export async function markCloudOrderSynced(db: SQLite.SQLiteDatabase, id: number) {
  await db.runAsync(
    `UPDATE cloud_sync_outbox SET status='synced',last_error=NULL,updated_at=? WHERE id=?`,
    new Date().toISOString(), id,
  );
}

export async function markCloudOrderFailed(db: SQLite.SQLiteDatabase, id: number, error: string) {
  await db.runAsync(
    `UPDATE cloud_sync_outbox SET status='failed',attempts=attempts+1,last_error=?,updated_at=? WHERE id=?`,
    error.slice(0, 1000), new Date().toISOString(), id,
  );
}

export async function getCloudSyncCounts(db: SQLite.SQLiteDatabase) {
  return db.getFirstAsync<{ pending: number; failed: number; synced: number }>(
    `SELECT
      SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status='synced' THEN 1 ELSE 0 END) AS synced
     FROM cloud_sync_outbox`,
  );
}
