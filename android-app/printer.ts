import type { SQLiteDatabase } from 'expo-sqlite';

export type PrintKind = 'receipt' | 'kitchen_kot' | 'beverage_kot' | 'test';
export type PrinterWidth = 58 | 80;
export type PrinterProfile = {
  id: number; name: string; station: string; paper_width: PrinterWidth;
  connection_type: 'system_dialog' | 'bluetooth' | 'usb' | 'lan';
  enabled: number; copies: number; created_at: string; updated_at: string;
};
export type PrintJob = {
  id: number; job_key: string; order_id: number | null; ticket_id: number | null;
  profile_id: number; kind: PrintKind; status: 'queued' | 'handed_off' | 'failed';
  attempts: number; last_error: string | null; created_at: string; updated_at: string;
};

export async function initializePrinterSchema(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS printer_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      station TEXT NOT NULL CHECK(station IN ('receipt','hot_kitchen','beverage','office')),
      paper_width INTEGER NOT NULL DEFAULT 80 CHECK(paper_width IN (58,80)),
      connection_type TEXT NOT NULL DEFAULT 'system_dialog' CHECK(connection_type IN ('system_dialog','bluetooth','usb','lan')),
      enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
      copies INTEGER NOT NULL DEFAULT 1 CHECK(copies BETWEEN 1 AND 3),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS print_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_key TEXT NOT NULL UNIQUE,
      order_id INTEGER,
      ticket_id INTEGER,
      profile_id INTEGER NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('receipt','kitchen_kot','beverage_kot','test')),
      status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','handed_off','failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(profile_id) REFERENCES printer_profiles(id)
    );
    CREATE INDEX IF NOT EXISTS idx_print_jobs_status_created ON print_jobs(status,created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_print_jobs_order ON print_jobs(order_id,kind);
  `);
  const count = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM printer_profiles');
  if (!count?.count) {
    const now = new Date().toISOString();
    await db.withTransactionAsync(async () => {
      for (const p of [
        ['Receipt printer','receipt',80],
        ['Hot kitchen KOT','hot_kitchen',80],
        ['Beverage KOT','beverage',80],
      ] as const) {
        await db.runAsync(
          'INSERT OR IGNORE INTO printer_profiles(name,station,paper_width,connection_type,enabled,copies,created_at,updated_at) VALUES(?,?,?,\'system_dialog\',1,1,?,?)',
          p[0],p[1],p[2],now,now,
        );
      }
    });
  }
}

export async function listPrinterProfiles(db: SQLiteDatabase) {
  return db.getAllAsync<PrinterProfile>('SELECT * FROM printer_profiles ORDER BY station,id');
}

export async function savePrinterProfile(db: SQLiteDatabase, input: {
  id?: number; name: string; station: PrinterProfile['station']; paperWidth: PrinterWidth;
  connectionType: PrinterProfile['connection_type']; enabled: boolean; copies: number;
}) {
  if (!input.name.trim() || ![58,80].includes(input.paperWidth) ||
      !['receipt','hot_kitchen','beverage','office'].includes(input.station) ||
      !['system_dialog','bluetooth','usb','lan'].includes(input.connectionType) ||
      !Number.isInteger(input.copies) || input.copies < 1 || input.copies > 3) {
    throw new Error('Invalid printer profile configuration.');
  }
  const now = new Date().toISOString();
  if (input.id) {
    await db.runAsync(
      'UPDATE printer_profiles SET name=?,station=?,paper_width=?,connection_type=?,enabled=?,copies=?,updated_at=? WHERE id=?',
      input.name.trim(),input.station,input.paperWidth,input.connectionType,input.enabled?1:0,input.copies,now,input.id,
    );
    return input.id;
  }
  const result = await db.runAsync(
    'INSERT INTO printer_profiles(name,station,paper_width,connection_type,enabled,copies,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
    input.name.trim(),input.station,input.paperWidth,input.connectionType,input.enabled?1:0,input.copies,now,now,
  );
  return result.lastInsertRowId;
}

/** One original job per order/ticket/station. Explicit reprints must use a fresh reprint key. */
export async function enqueuePrintJob(db: SQLiteDatabase, input: {
  jobKey: string; orderId?: number; ticketId?: number; profileId: number; kind: PrintKind;
}) {
  if (!input.jobKey.trim() || !Number.isInteger(input.profileId) || input.profileId <= 0) {
    throw new Error('Print job needs a stable key and printer profile.');
  }
  const now = new Date().toISOString();
  await db.runAsync(
    'INSERT OR IGNORE INTO print_jobs(job_key,order_id,ticket_id,profile_id,kind,status,created_at,updated_at) VALUES(?,?,?,?,?,\'queued\',?,?)',
    input.jobKey,input.orderId??null,input.ticketId??null,input.profileId,input.kind,now,now,
  );
  const job = await db.getFirstAsync<PrintJob>('SELECT * FROM print_jobs WHERE job_key=?',input.jobKey);
  if (!job) throw new Error('Could not create or retrieve print job.');
  return { job, duplicate: job.created_at !== now };
}

export async function updatePrintJob(db: SQLiteDatabase, jobId: number, status: 'handed_off'|'failed', error?: string) {
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE print_jobs SET status=?,attempts=attempts+1,last_error=?,updated_at=? WHERE id=?',
    status,error??null,now,jobId,
  );
}

export async function listPrintJobs(db: SQLiteDatabase, limit = 50) {
  return db.getAllAsync<PrintJob & { profile_name: string }>(
    'SELECT j.*,p.name AS profile_name FROM print_jobs j JOIN printer_profiles p ON p.id=j.profile_id ORDER BY j.id DESC LIMIT ?',
    Math.max(1,Math.min(200,Math.floor(limit))),
  );
}

export function makePrintJobKey(kind: PrintKind, orderId: number, ticketId: number | null, profileId: number, reprintId?: string) {
  return reprintId
    ? `reprint:${reprintId}`
    : `original:${kind}:order:${orderId}:ticket:${ticketId??'none'}:profile:${profileId}`;
}
