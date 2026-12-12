import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeClubCatalog, listClubCatalog } from '../clubCatalog.ts';


function fakeDb() {
  const rows = new Map();
  return {
    rows,
    async execAsync() {},
    async runAsync(_sql, ...args) {
      if (!rows.has(args[0])) rows.set(args[0], {
        id:args[0],name:args[1],kind:args[2],price_paise:args[3],
        validity_days:args[4],status:args[5],summary:args[6],rules_json:args[7]
      });
      return { changes:1 };
    },
    async getAllAsync() { return [...rows.values()]; }
  };
}

test('website Brunchy Club catalogue imports all membership plans and campaigns', async () => {
  const db=fakeDb();
  await initializeClubCatalog(db);
  const rows=await listClubCatalog(db);
  assert.equal(rows.length,11);
  assert.equal(rows.filter(x=>x.kind==='membership').length,4);
  assert.equal(rows.filter(x=>x.kind==='campaign').length,7);
  assert.ok(rows.some(x=>x.id==='smart_monthly'&&x.price_paise===29900));
  assert.ok(rows.some(x=>x.id==='chai_lover_30d'&&x.price_paise===99900));
  assert.ok(rows.some(x=>x.id==='lucky_bill'&&x.status==='disabled_pending_legal_review'));
  assert.ok(rows.every(x=>x.summary.length>10));
});

test('catalogue import is idempotent and preserves owner-reviewed statuses', async () => {
  const db=fakeDb();
  await initializeClubCatalog(db);
  await initializeClubCatalog(db);
  assert.equal((await listClubCatalog(db)).length,11);
  assert.equal(db.rows.get('lucky_bill').status,'disabled_pending_legal_review');
});

