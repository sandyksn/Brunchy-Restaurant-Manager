import type { SQLiteDatabase } from 'expo-sqlite';

export type ClubCatalogRow = {
  id: string; name: string; kind: 'membership' | 'campaign'; price_paise: number;
  validity_days: number | null; status: string; summary: string; rules_json: string;
};

const CATALOG: Omit<ClubCatalogRow, 'rules_json'>[] = [
  {id:'smart_monthly',name:'Smart Monthly',kind:'membership',price_paise:29900,validity_days:30,status:'ready_for_owner_review',summary:'5% eligible-item discount · minimum bill ₹199 · max ₹100 per bill · ₹400 per 30-day cycle · ₹30 birthday coupon'},
  {id:'silver_annual',name:'Silver Annual',kind:'membership',price_paise:99900,validity_days:365,status:'ready_for_owner_review',summary:'5% eligible-item discount · minimum bill ₹299 · max ₹150 per bill · ₹300 per 30-day cycle · ₹50 birthday coupon'},
  {id:'gold_annual',name:'Gold Annual',kind:'membership',price_paise:199900,validity_days:365,status:'ready_for_owner_review',summary:'10% eligible-item discount · minimum bill ₹499 · max ₹300 per bill · ₹600 per 30-day cycle · owner-configured birthday treat'},
  {id:'chai_lover_30d',name:'Chai Lover Pass',kind:'membership',price_paise:99900,validity_days:30,status:'ready_for_owner_review',summary:'Kulhad Tea only · max 4 cups/day · 3-hour interval · 120 cups total · no carry-forward'},
  {id:'chai_trial_7d',name:'Chai Lover Challenge – 7 Day Trial',kind:'campaign',price_paise:9900,validity_days:7,status:'pilot',summary:'₹99 · 1 Kulhad Tea/day · max 7 cups · first 100 customers · one trial/customer · ₹50 upgrade coupon within 7 days'},
  {id:'bring_a_friend',name:'Bring a Friend Referral',kind:'campaign',price_paise:0,validity_days:30,status:'pilot',summary:'After a new customer’s first paid eligible non-combo purchase, both receive ₹30 coupon · next bill min ₹199 · one use'},
  {id:'happy_hours',name:'Happy Hours',kind:'campaign',price_paise:0,validity_days:null,status:'pilot',summary:'Daily 3 PM–5 PM · 10% off owner-selected high-margin regular items · min bill ₹149 · max discount ₹50'},
  {id:'brunchy_rewards',name:'Brunchy Rewards Stamps',kind:'campaign',price_paise:0,validity_days:30,status:'pilot',summary:'1 stamp per ₹100 eligible net paid spend · 10 stamps = ₹50 coupon · next bill min ₹199 · no combo earning'},
  {id:'birthday_celebration',name:'Birthday Celebration',kind:'campaign',price_paise:0,validity_days:7,status:'pilot',summary:'Active membership + verified DOB · Smart ₹30 (min ₹199), Silver ₹50 (min ₹299), Gold owner-configured treat (min ₹499)'},
  {id:'social_star',name:'Brunchy Social Star',kind:'campaign',price_paise:0,validity_days:30,status:'pilot',summary:'Staff-verified original Brunchy visit post/reel/story · ₹30 coupon · next bill min ₹199 · one/customer/month · separate repost consent'},
  {id:'lucky_bill',name:'Brunchy Lucky Bill',kind:'campaign',price_paise:0,validity_days:null,status:'disabled_pending_legal_review',summary:'Proposed ₹299+ bill entry · one monthly winner · prize budget cap ₹499 · disabled until published rules and local legal/tax review'}
];

export async function initializeClubCatalog(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS brunchy_club_catalog (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
      price_paise INTEGER NOT NULL DEFAULT 0, validity_days INTEGER,
      status TEXT NOT NULL, summary TEXT NOT NULL, rules_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  for (const row of CATALOG) {
    const rules = JSON.stringify({
      source: 'brunchy-club.json', version: '1.0',
      comboExclusion: true, termsAcceptanceRequired: true,
      customerBound: true, noStacking: true, timezone: 'Asia/Kolkata'
    });
    await db.runAsync(
      'INSERT OR IGNORE INTO brunchy_club_catalog(id,name,kind,price_paise,validity_days,status,summary,rules_json,updated_at) VALUES(?,?,?,?,?,?,?,?,?)',
      row.id,row.name,row.kind,row.price_paise,row.validity_days,row.status,row.summary,rules,new Date().toISOString()
    );
  }
}

export async function listClubCatalog(db: SQLiteDatabase) {
  return db.getAllAsync<ClubCatalogRow>(
    "SELECT id,name,kind,price_paise,validity_days,status,summary,rules_json FROM brunchy_club_catalog ORDER BY CASE kind WHEN 'membership' THEN 0 ELSE 1 END, name"
  );
}
