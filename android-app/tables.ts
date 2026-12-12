import type { SQLiteDatabase } from 'expo-sqlite';

export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning';
export type ReservationStatus = 'booked' | 'seated' | 'cancelled' | 'completed';
export type RestaurantTable = { id:number; label:string; capacity:number; status:TableStatus; created_at:string; updated_at:string };
export type Reservation = { id:number; customer_name:string; customer_phone:string|null; table_id:number|null; party_size:number; reserved_for:string; duration_minutes:number; status:ReservationStatus; notes:string|null; created_at:string };

export function deriveTableStatus(openOrderCount:number,reservations:Pick<Reservation,'status'>[]):TableStatus {
  if(openOrderCount>0||reservations.some(r=>r.status==='seated')) return 'occupied';
  if(reservations.some(r=>r.status==='booked')) return 'reserved';
  return 'available';
}

export function reservationOverlaps(aStart:string,aDuration:number,bStart:string,bDuration:number) {
  const a=Date.parse(aStart), b=Date.parse(bStart);
  if(!Number.isFinite(a)||!Number.isFinite(b)||aDuration<=0||bDuration<=0) throw new Error('Invalid reservation time or duration.');
  return a < b + bDuration*60000 && b < a + aDuration*60000;
}

export async function initializeTablesSchema(db:SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS restaurant_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL UNIQUE,
      capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 30),
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','occupied','reserved','cleaning')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT,
      table_id INTEGER,
      party_size INTEGER NOT NULL CHECK(party_size BETWEEN 1 AND 50),
      reserved_for TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 90 CHECK(duration_minutes BETWEEN 15 AND 480),
      status TEXT NOT NULL DEFAULT 'booked' CHECK(status IN ('booked','seated','cancelled','completed')),
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(table_id) REFERENCES restaurant_tables(id)
    );
    CREATE INDEX IF NOT EXISTS idx_reservations_time ON reservations(reserved_for,status);
  `);
}

export async function addRestaurantTable(db:SQLiteDatabase,label:string,capacity:number) {
  const name=label.trim();
  if(!name||!Number.isInteger(capacity)||capacity<1||capacity>30) throw new Error('Enter a table name and capacity from 1 to 30.');
  const now=new Date().toISOString();
  const result=await db.runAsync('INSERT INTO restaurant_tables(label,capacity,status,created_at,updated_at) VALUES(?,?,\'available\',?,?)',name,capacity,now,now);
  return result.lastInsertRowId;
}

export async function listRestaurantTables(db:SQLiteDatabase) {
  return db.getAllAsync<RestaurantTable>('SELECT * FROM restaurant_tables ORDER BY label COLLATE NOCASE');
}

export async function updateTableStatus(db:SQLiteDatabase,id:number,status:TableStatus) {
  if(!Number.isInteger(id)||id<=0||!['available','occupied','reserved','cleaning'].includes(status)) throw new Error('Invalid table status update.');
  await db.runAsync('UPDATE restaurant_tables SET status=?,updated_at=? WHERE id=?',status,new Date().toISOString(),id);
}

export async function createReservation(db:SQLiteDatabase,input:{customerName:string;phone?:string;tableId?:number|null;partySize:number;reservedFor:string;durationMinutes?:number;notes?:string}) {
  const duration=input.durationMinutes??90;
  if(!input.customerName.trim()||!Number.isInteger(input.partySize)||input.partySize<1||input.partySize>50||!Number.isInteger(duration)||duration<15||duration>480||!Number.isFinite(Date.parse(input.reservedFor))) throw new Error('Enter valid reservation name, party size, date/time and duration.');
  if(input.tableId){
    const table=await db.getFirstAsync<RestaurantTable>('SELECT * FROM restaurant_tables WHERE id=?',input.tableId);
    if(!table) throw new Error('Selected table does not exist.');
    if(table.status==='cleaning') throw new Error('Selected table is being cleaned and cannot be reserved.');
    if(input.partySize>table.capacity) throw new Error('Party size exceeds the selected table capacity.');
    const existing=await db.getAllAsync<Reservation>('SELECT * FROM reservations WHERE table_id=? AND status IN (\'booked\',\'seated\')',input.tableId);
    if(existing.some(r=>reservationOverlaps(r.reserved_for,r.duration_minutes,input.reservedFor,duration))) throw new Error('This table already has an overlapping reservation.');
  }
  const result=await db.runAsync('INSERT INTO reservations(customer_name,customer_phone,table_id,party_size,reserved_for,duration_minutes,status,notes,created_at) VALUES(?,?,?,?,?,?,\'booked\',?,?)',input.customerName.trim(),input.phone?.trim()||null,input.tableId??null,input.partySize,input.reservedFor,duration,input.notes?.trim()||null,new Date().toISOString());
  if(input.tableId) await db.runAsync('UPDATE restaurant_tables SET status=\'reserved\',updated_at=? WHERE id=? AND status=\'available\'',new Date().toISOString(),input.tableId);
  return result.lastInsertRowId;
}

export async function listReservations(db:SQLiteDatabase) {
  return db.getAllAsync<Reservation & {table_label:string|null}>('SELECT r.*,t.label AS table_label FROM reservations r LEFT JOIN restaurant_tables t ON t.id=r.table_id ORDER BY r.reserved_for DESC LIMIT 100');
}

export async function updateReservationStatus(db:SQLiteDatabase,id:number,status:ReservationStatus) {
  if(!Number.isInteger(id)||id<=0||!['booked','seated','cancelled','completed'].includes(status)) throw new Error('Invalid reservation status.');
  await db.runAsync('UPDATE reservations SET status=? WHERE id=?',status,id);
}
