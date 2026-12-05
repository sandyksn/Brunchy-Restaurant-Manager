import type { SQLiteDatabase } from 'expo-sqlite';

export type KitchenStatus = 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled';
export type StockMovement = 'purchase' | 'adjustment' | 'waste' | 'sale';
export type RecipeLine = { ingredientId: number; quantity: number };
export type KitchenLine = { name: string; quantity: number; notes?: string };

const transitions: Record<KitchenStatus, KitchenStatus[]> = {
  pending: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['served'],
  served: [],
  cancelled: [],
};

export async function initializeOperationsSchema(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      unit TEXT NOT NULL,
      current_qty REAL NOT NULL DEFAULT 0,
      low_stock_qty REAL NOT NULL DEFAULT 0,
      cost_per_unit_paise INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ingredient_id INTEGER NOT NULL,
      movement TEXT NOT NULL CHECK(movement IN ('purchase','adjustment','waste','sale')),
      quantity REAL NOT NULL,
      unit_cost_paise INTEGER NOT NULL DEFAULT 0,
      reference TEXT,
      note TEXT,
      created_at TEXT NOT NULL,
      actor_role TEXT,
      FOREIGN KEY(ingredient_id) REFERENCES ingredients(id)
    );
    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      menu_item_id INTEGER NOT NULL UNIQUE,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(menu_item_id) REFERENCES menu_items(id)
    );
    CREATE TABLE IF NOT EXISTS recipe_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      ingredient_id INTEGER NOT NULL,
      quantity REAL NOT NULL CHECK(quantity > 0),
      UNIQUE(recipe_id, ingredient_id),
      FOREIGN KEY(recipe_id) REFERENCES recipes(id),
      FOREIGN KEY(ingredient_id) REFERENCES ingredients(id)
    );
    CREATE TABLE IF NOT EXISTS kitchen_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','preparing','ready','served','cancelled')),
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(order_id) REFERENCES orders(id)
    );
    CREATE TABLE IF NOT EXISTS kitchen_ticket_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      notes TEXT,
      FOREIGN KEY(ticket_id) REFERENCES kitchen_tickets(id)
    );
    CREATE INDEX IF NOT EXISTS idx_kitchen_tickets_status ON kitchen_tickets(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_stock_movements_ingredient ON stock_movements(ingredient_id, created_at);
  `);
}

export async function createKitchenTicket(
  db: SQLiteDatabase,
  orderId: number,
  lines: KitchenLine[],
  notes?: string,
) {
  if (!Number.isInteger(orderId) || orderId <= 0 || !lines.length) {
    throw new Error('A saved order and at least one kitchen line are required.');
  }
  const now = new Date().toISOString();
  let ticketId = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      'INSERT INTO kitchen_tickets(order_id,status,notes,created_at,updated_at) VALUES(?,?,?,?,?)',
      orderId, 'pending', notes?.trim() || null, now, now,
    );
    ticketId = result.lastInsertRowId;
    for (const line of lines) {
      if (!line.name.trim() || !Number.isInteger(line.quantity) || line.quantity < 1) {
        throw new Error('Kitchen lines need a name and a positive whole-number quantity.');
      }
      await db.runAsync(
        'INSERT INTO kitchen_ticket_lines(ticket_id,item_name,quantity,notes) VALUES(?,?,?,?)',
        ticketId, line.name.trim(), line.quantity, line.notes?.trim() || null,
      );
    }
  });
  return ticketId;
}

export async function changeKitchenStatus(
  db: SQLiteDatabase,
  ticketId: number,
  next: KitchenStatus,
  actorRole: string,
) {
  const current = await db.getFirstAsync<{ status: KitchenStatus }>(
    'SELECT status FROM kitchen_tickets WHERE id=?', ticketId,
  );
  if (!current) throw new Error('Kitchen ticket not found.');
  if (!transitions[current.status].includes(next)) {
    throw new Error(`Invalid kitchen status transition: ${current.status} → ${next}`);
  }
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE kitchen_tickets SET status=?,updated_at=? WHERE id=?', next, now, ticketId);
    await db.runAsync(
      'INSERT INTO audit_log(action,detail,created_at,actor_role) VALUES(?,?,?,?)',
      'kitchen_status_changed', JSON.stringify({ ticketId, from: current.status, to: next }), now, actorRole,
    );
  });
}

export async function addIngredient(
  db: SQLiteDatabase,
  input: { name: string; unit: string; openingQty: number; lowStockQty: number; costPerUnitPaise: number },
  actorRole: string,
) {
  const name = input.name.trim();
  if (!name || !input.unit.trim() || input.openingQty < 0 || input.lowStockQty < 0 || input.costPerUnitPaise < 0) {
    throw new Error('Ingredient details and quantities must be valid non-negative values.');
  }
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      'INSERT INTO ingredients(name,unit,current_qty,low_stock_qty,cost_per_unit_paise,updated_at) VALUES(?,?,?,?,?,?)',
      name, input.unit.trim(), input.openingQty, input.lowStockQty, Math.round(input.costPerUnitPaise), now,
    );
    if (input.openingQty > 0) {
      await db.runAsync(
        'INSERT INTO stock_movements(ingredient_id,movement,quantity,unit_cost_paise,reference,created_at,actor_role) VALUES(?,?,?,?,?,?,?)',
        result.lastInsertRowId, 'adjustment', input.openingQty, Math.round(input.costPerUnitPaise), 'opening_stock', now, actorRole,
      );
    }
  });
}

export async function recordStockMovement(
  db: SQLiteDatabase,
  input: { ingredientId: number; movement: StockMovement; quantity: number; unitCostPaise?: number; note?: string },
  actorRole: string,
) {
  if (!Number.isInteger(input.ingredientId) || input.quantity <= 0 || !Number.isFinite(input.quantity)) {
    throw new Error('Select an ingredient and enter a positive quantity.');
  }
  const ingredient = await db.getFirstAsync<{ current_qty: number }>(
    'SELECT current_qty FROM ingredients WHERE id=? AND active=1', input.ingredientId,
  );
  if (!ingredient) throw new Error('Ingredient not found or inactive.');
  const delta = input.movement === 'purchase' || input.movement === 'adjustment'
    ? input.quantity : -input.quantity;
  if (ingredient.current_qty + delta < 0) throw new Error('Insufficient stock. Stock cannot become negative.');
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE ingredients SET current_qty=current_qty+?,updated_at=? WHERE id=?', delta, now, input.ingredientId);
    await db.runAsync(
      'INSERT INTO stock_movements(ingredient_id,movement,quantity,unit_cost_paise,note,created_at,actor_role) VALUES(?,?,?,?,?,?,?)',
      input.ingredientId, input.movement, input.quantity, Math.round(input.unitCostPaise || 0), input.note?.trim() || null, now, actorRole,
    );
    await db.runAsync(
      'INSERT INTO audit_log(action,detail,created_at,actor_role) VALUES(?,?,?,?)',
      'stock_movement_recorded', JSON.stringify(input), now, actorRole,
    );
  });
}

export async function getLowStockIngredients(db: SQLiteDatabase) {
  return db.getAllAsync<{ id: number; name: string; unit: string; current_qty: number; low_stock_qty: number }>(
    'SELECT id,name,unit,current_qty,low_stock_qty FROM ingredients WHERE active=1 AND current_qty<=low_stock_qty ORDER BY name',
  );
}

export async function setRecipe(
  db: SQLiteDatabase,
  menuItemId: number,
  lines: RecipeLine[],
) {
  if (!Number.isInteger(menuItemId) || !lines.length || lines.some(x => !Number.isInteger(x.ingredientId) || x.quantity <= 0)) {
    throw new Error('A menu item and positive ingredient quantities are required.');
  }
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO recipes(menu_item_id,updated_at) VALUES(?,?) ON CONFLICT(menu_item_id) DO UPDATE SET updated_at=excluded.updated_at',
      menuItemId, now,
    );
    const recipe = await db.getFirstAsync<{ id: number }>('SELECT id FROM recipes WHERE menu_item_id=?', menuItemId);
    if (!recipe) throw new Error('Recipe could not be saved.');
    await db.runAsync('DELETE FROM recipe_lines WHERE recipe_id=?', recipe.id);
    for (const line of lines) {
      await db.runAsync(
        'INSERT INTO recipe_lines(recipe_id,ingredient_id,quantity) VALUES(?,?,?)',
        recipe.id, line.ingredientId, line.quantity,
      );
    }
  });
}

export async function getRecipeCostPaise(db: SQLiteDatabase, menuItemId: number) {
  const row = await db.getFirstAsync<{ cost: number }>(
    'SELECT COALESCE(SUM(rl.quantity * i.cost_per_unit_paise),0) AS cost FROM recipes r JOIN recipe_lines rl ON rl.recipe_id=r.id JOIN ingredients i ON i.id=rl.ingredient_id WHERE r.menu_item_id=? AND i.active=1',
    menuItemId,
  );
  return Math.round(row?.cost || 0);
}

export async function getRecipeLines(db: SQLiteDatabase, menuItemId?: number) {
  return db.getAllAsync<{ menu_item_id: number; menu_name: string; ingredient_id: number; ingredient_name: string; unit: string; quantity: number; unit_cost_paise: number }>(
    `SELECT r.menu_item_id,m.name AS menu_name,rl.ingredient_id,i.name AS ingredient_name,i.unit,rl.quantity,i.cost_per_unit_paise AS unit_cost_paise
     FROM recipes r JOIN menu_items m ON m.id=r.menu_item_id JOIN recipe_lines rl ON rl.recipe_id=r.id
     JOIN ingredients i ON i.id=rl.ingredient_id WHERE i.active=1 ${menuItemId ? 'AND r.menu_item_id=?' : ''}
     ORDER BY m.name,i.name`, ...(menuItemId ? [menuItemId] : []),
  );
}

/** Deducts every configured recipe ingredient atomically. Missing recipes are reported, not silently treated as zero-cost recipes. */
export async function deductRecipeStockForSale(
  db: SQLiteDatabase,
  items: { menuItemId: number; quantity: number }[],
  reference: string,
  actorRole: string,
) {
  const missing: string[] = [];
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const totals = new Map<number, { quantity: number; unitCost: number; name: string; unit: string; available: number }>();
    for (const item of items) {
      if (!Number.isInteger(item.menuItemId) || !Number.isInteger(item.quantity) || item.quantity < 1) throw new Error('Sale quantities must be positive whole numbers.');
      const recipe = await db.getFirstAsync<{ id: number }>('SELECT id FROM recipes WHERE menu_item_id=?', item.menuItemId);
      const menu = await db.getFirstAsync<{ name: string }>('SELECT name FROM menu_items WHERE id=?', item.menuItemId);
      if (!recipe) { missing.push(menu?.name || `Menu item ${item.menuItemId}`); continue; }
      const lines = await db.getAllAsync<{ ingredient_id: number; name: string; unit: string; quantity: number; current_qty: number; cost_per_unit_paise: number }>(
        `SELECT i.id AS ingredient_id,i.name,i.unit,rl.quantity,i.current_qty,i.cost_per_unit_paise FROM recipe_lines rl JOIN ingredients i ON i.id=rl.ingredient_id WHERE rl.recipe_id=? AND i.active=1`, recipe.id,
      );
      if (!lines.length) { missing.push(menu?.name || `Menu item ${item.menuItemId}`); continue; }
      for (const line of lines) {
        const prev = totals.get(line.ingredient_id);
        totals.set(line.ingredient_id, { quantity: (prev?.quantity || 0) + line.quantity * item.quantity, unitCost: line.cost_per_unit_paise, name: line.name, unit: line.unit, available: line.current_qty });
      }
    }
    const shortages = [...totals.values()].filter(x => x.available + 1e-9 < x.quantity).map(x => `${x.name}: need ${x.quantity} ${x.unit}, available ${x.available} ${x.unit}`);
    if (shortages.length) throw new Error('Insufficient stock — sale not saved. ' + shortages.join('; '));
    for (const [ingredientId, line] of totals) {
      await db.runAsync('UPDATE ingredients SET current_qty=current_qty-?,updated_at=? WHERE id=?', line.quantity, now, ingredientId);
      await db.runAsync('INSERT INTO stock_movements(ingredient_id,movement,quantity,unit_cost_paise,reference,note,created_at,actor_role) VALUES(?,?,?,?,?,?,?,?)', ingredientId,'sale',line.quantity,line.unitCost,reference,'Recipe usage for completed sale',now,actorRole);
    }
    await db.runAsync('INSERT INTO audit_log(action,detail,created_at,actor_role) VALUES(?,?,?,?)','recipe_stock_deducted',JSON.stringify({reference,items,missingRecipes:missing}),now,actorRole);
  });
  return { missingRecipes: missing };
}