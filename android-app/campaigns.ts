import { isCampaignItemEligible } from './campaignRules';
import type { SQLiteDatabase } from 'expo-sqlite';
import * as Crypto from 'expo-crypto';

export type CampaignInput = {
  name: string; pricePaise: number; intervalHours: number;
  dailyLimit: number; totalLimit: number; durationDays: number;
  eligibleCategory?: string;
};
export type CampaignRow = {
  id: number; name: string; price_paise: number; interval_hours: number;
  daily_limit: number; total_limit: number; duration_days: number;
  eligible_category: string | null; active: number;
};
export type SubscriptionRow = {
  id: number; customer_name: string; customer_phone: string;
  campaign_name: string; qr_token: string; starts_at: string; expires_at: string;
  remaining: number; last_redeemed_at: string | null; active: number;
};

export async function initializeCampaignTables(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS local_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
      price_paise INTEGER NOT NULL CHECK(price_paise>=0),
      interval_hours INTEGER NOT NULL CHECK(interval_hours>0),
      daily_limit INTEGER NOT NULL CHECK(daily_limit>0),
      total_limit INTEGER NOT NULL CHECK(total_limit>0),
      duration_days INTEGER NOT NULL CHECK(duration_days>0),
      eligible_category TEXT, active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS local_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL, customer_phone TEXT NOT NULL,
      qr_token TEXT NOT NULL UNIQUE, starts_at TEXT NOT NULL, expires_at TEXT NOT NULL,
      remaining INTEGER NOT NULL, last_redeemed_at TEXT,
      active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL,
      FOREIGN KEY(campaign_id) REFERENCES local_campaigns(id)
    );
    CREATE TABLE IF NOT EXISTS local_subscription_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, subscription_id INTEGER NOT NULL,
      redeemed_at TEXT NOT NULL, menu_item_name TEXT NOT NULL,
      FOREIGN KEY(subscription_id) REFERENCES local_subscriptions(id)
    );
    CREATE INDEX IF NOT EXISTS idx_local_redemptions_day
      ON local_subscription_redemptions(subscription_id, redeemed_at);
  `);
}

export async function seedWebsiteTeaPasses(db: SQLiteDatabase) {
  const plans = [
    { name: 'Chai Lover Pass', pricePaise: 99900, intervalHours: 3, dailyLimit: 4, totalLimit: 120, durationDays: 30, eligibleCategory: 'Kulhad Tea' },
    { name: 'Chai Lover Challenge – 7 Day Trial', pricePaise: 9900, intervalHours: 24, dailyLimit: 1, totalLimit: 7, durationDays: 7, eligibleCategory: 'Kulhad Tea' },
  ];
  for (const plan of plans) {
    const existing = await db.getFirstAsync<{id:number}>(
      'SELECT id FROM local_campaigns WHERE lower(name)=lower(?) LIMIT 1', plan.name
    );
    if (!existing) await createLocalCampaign(db, plan);
  }
}

export async function createLocalCampaign(db: SQLiteDatabase, input: CampaignInput) {
  const name = input.name.trim();
  if (!name || !Number.isInteger(input.pricePaise) || input.pricePaise < 0 ||
      !Number.isInteger(input.intervalHours) || input.intervalHours < 1 ||
      !Number.isInteger(input.dailyLimit) || input.dailyLimit < 1 ||
      !Number.isInteger(input.totalLimit) || input.totalLimit < 1 ||
      !Number.isInteger(input.durationDays) || input.durationDays < 1) {
    throw new Error('Campaign name, price and valid limits are required.');
  }
  const result = await db.runAsync(
    'INSERT INTO local_campaigns(name,price_paise,interval_hours,daily_limit,total_limit,duration_days,eligible_category,created_at) VALUES(?,?,?,?,?,?,?,?)',
    name, input.pricePaise, input.intervalHours, input.dailyLimit, input.totalLimit,
    input.durationDays, input.eligibleCategory?.trim() || null, new Date().toISOString(),
  );
  return result.lastInsertRowId;
}

export async function issueLocalSubscription(db: SQLiteDatabase, campaignId: number, customerName: string, customerPhone: string) {
  const name = customerName.trim(), phone = customerPhone.replace(/\D/g, '');
  if (!name || !/^\d{10}$/.test(phone)) throw new Error('Customer name and valid 10-digit mobile are required.');
  const campaign = await db.getFirstAsync<CampaignRow>('SELECT * FROM local_campaigns WHERE id=? AND active=1', campaignId);
  if (!campaign) throw new Error('Active campaign not found.');
  const now = new Date(), start = now.toISOString(), expiry = new Date(now.getTime() + campaign.duration_days * 86400000).toISOString();
  const token = Crypto.randomUUID() + '-' + Crypto.randomUUID();
  const result = await db.runAsync(
    'INSERT INTO local_subscriptions(campaign_id,customer_name,customer_phone,qr_token,starts_at,expires_at,remaining,created_at) VALUES(?,?,?,?,?,?,?,?)',
    campaignId, name, phone, token, start, expiry, campaign.total_limit, start,
  );
  return { id: result.lastInsertRowId, token, expiresAt: expiry, remaining: campaign.total_limit };
}

export async function listLocalCampaigns(db: SQLiteDatabase) {
  return db.getAllAsync<CampaignRow>('SELECT * FROM local_campaigns ORDER BY id DESC');
}
export async function listLocalSubscriptions(db: SQLiteDatabase) {
  return db.getAllAsync<SubscriptionRow>(
    `SELECT s.*, c.name AS campaign_name FROM local_subscriptions s
     JOIN local_campaigns c ON c.id=s.campaign_id ORDER BY s.id DESC LIMIT 500`,
  );
}

export async function redeemLocalSubscription(db: SQLiteDatabase, token: string, itemName: string, category: string) {
  const cleanToken = token.trim(), item = itemName.trim();
  if (!cleanToken || !item) throw new Error('QR token and menu item are required.');
  const now = new Date(), nowIso = now.toISOString();
  let output: { remaining: number; nextEligibleAt: string } | null = null;
  await db.withTransactionAsync(async () => {
    const sub = await db.getFirstAsync<any>(
      `SELECT s.*, c.interval_hours,c.daily_limit,c.eligible_category,c.name AS campaign_name
       FROM local_subscriptions s JOIN local_campaigns c ON c.id=s.campaign_id
       WHERE s.qr_token=? AND s.active=1 AND c.active=1`, cleanToken,
    );
    if (!sub) throw new Error('QR invalid, inactive, or not found.');
    if (nowIso < sub.starts_at || nowIso > sub.expires_at) throw new Error('Subscription is outside its validity period.');
    if (sub.remaining <= 0) throw new Error('Subscription entitlement exhausted.');
    const menuItem = await db.getFirstAsync<{name:string;category:string;available:number}>(
      'SELECT name,category,available FROM menu_items WHERE lower(name)=lower(?)', item,
    );
    if (!menuItem || !menuItem.available) throw new Error('Select an available item from the current Brunchy menu.');
    if (category.trim().toLowerCase() !== menuItem.category.toLowerCase()) {
      throw new Error('Selected category does not match the actual menu item category.');
    }
    if (!isCampaignItemEligible(sub.eligible_category,menuItem.name,menuItem.category)) {
      throw new Error('This menu item is not eligible for the campaign.');
    }
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate()+1).toISOString();
    const today = await db.getFirstAsync<{n:number}>(
      'SELECT COUNT(*) AS n FROM local_subscription_redemptions WHERE subscription_id=? AND redeemed_at>=? AND redeemed_at<?',
      sub.id, dayStart, dayEnd,
    );
    if ((today?.n || 0) >= sub.daily_limit) throw new Error('Today\'s redemption limit reached.');
    if (sub.last_redeemed_at) {
      const next = new Date(new Date(sub.last_redeemed_at).getTime() + sub.interval_hours * 3600000);
      if (now < next) throw new Error('Next redemption available at ' + next.toLocaleString('en-IN'));
    }
    await db.runAsync(
      'INSERT INTO local_subscription_redemptions(subscription_id,redeemed_at,menu_item_name) VALUES(?,?,?)',
      sub.id, nowIso, item,
    );
    await db.runAsync(
      'UPDATE local_subscriptions SET remaining=remaining-1,last_redeemed_at=? WHERE id=?',
      nowIso, sub.id,
    );
    output = { remaining: sub.remaining - 1, nextEligibleAt: new Date(now.getTime()+sub.interval_hours*3600000).toISOString() };
  });
  if (!output) throw new Error('Redemption was not recorded.');
  return output;
}
