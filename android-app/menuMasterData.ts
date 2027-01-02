import type * as SQLite from 'expo-sqlite';

type MasterData = {
  brand: string;
  currency: string;
  version: number;
  lastUpdated: string;
  categories: { cat: string; items: [string, string, number, [string, number][]?][] }[];
  combos: [string, string, string, number][];
};

const BUNDLED_MASTER: MasterData = {
  "brand": "Brunchy Restaurant",
  "currency": "INR",
  "version": 1,
  "lastUpdated": "2026-12-10",
  "categories": [
    {
      "cat": "☕ Tea & Coffee",
      "items": [
        [
          "Kulhad Tea",
          "₹15",
          15
        ],
        [
          "Lemon Tea",
          "₹30",
          30
        ],
        [
          "Coffee",
          "₹40",
          40
        ],
        [
          "Black Coffee",
          "₹40",
          40
        ],
        [
          "Café Special Tea",
          "₹50",
          50
        ]
      ]
    },
    {
      "cat": "🥤 Cold Drinks & Shakes",
      "items": [
        [
          "Cold Coffee",
          "₹100",
          100
        ],
        [
          "Cold Drink",
          "₹25",
          25
        ],
        [
          "Lemon Chia Drink",
          "₹30",
          30
        ],
        [
          "Lassi",
          "₹60",
          60
        ],
        [
          "KitKat Shake",
          "₹80",
          80
        ],
        [
          "Oreo Shake",
          "₹80",
          80
        ],
        [
          "Banana Shake",
          "₹80",
          80
        ]
      ]
    },
    {
      "cat": "🍹 Mojitos",
      "items": [
        [
          "Lemon Soda Mojito",
          "₹80",
          80
        ],
        [
          "Strawberry Mojito",
          "₹100",
          100
        ],
        [
          "Blackberry Mojito",
          "₹100",
          100
        ],
        [
          "Blue Lagoon Mojito",
          "₹100",
          100
        ],
        [
          "Orange Mojito",
          "₹100",
          100
        ],
        [
          "Green Apple Mojito",
          "₹100",
          100
        ],
        [
          "Mango Mojito",
          "₹100",
          100
        ]
      ]
    },
    {
      "cat": "🍔 Burgers",
      "items": [
        [
          "Veg Burger",
          "₹30",
          30
        ],
        [
          "Fully Loaded Burger",
          "₹40",
          40
        ],
        [
          "Paneer Burger",
          "₹50",
          50
        ],
        [
          "King Burger",
          "₹60",
          60
        ],
        [
          "Veg Cheese Burger",
          "₹70",
          70
        ],
        [
          "Chicken Burger",
          "₹90",
          90
        ],
        [
          "Chicken Cheese Burger",
          "₹100",
          100
        ]
      ]
    },
    {
      "cat": "🥪 Sandwiches",
      "items": [
        [
          "Bun Maska",
          "₹30",
          30
        ],
        [
          "Grilled Sandwich",
          "₹50",
          50
        ],
        [
          "Double Layered Grilled Sandwich",
          "₹90",
          90
        ],
        [
          "Cheesy Paneer Sandwich",
          "₹100",
          100
        ]
      ]
    },
    {
      "cat": "🥟 Momos",
      "items": [
        [
          "Veg Momos",
          "Half ₹30 / Full ₹60",
          30,
          [
            [
              "Half",
              30
            ],
            [
              "Full",
              60
            ]
          ]
        ],
        [
          "Veg Crispy / Fried Momos",
          "Half ₹40 / Full ₹80",
          40,
          [
            [
              "Half",
              40
            ],
            [
              "Full",
              80
            ]
          ]
        ],
        [
          "Chicken Momos",
          "Half ₹50 / Full ₹100",
          50,
          [
            [
              "Half",
              50
            ],
            [
              "Full",
              100
            ]
          ]
        ],
        [
          "Paneer Momos",
          "Half ₹50 / Full ₹100",
          50,
          [
            [
              "Half",
              50
            ],
            [
              "Full",
              100
            ]
          ]
        ],
        [
          "Chicken Crispy / Fried Momos",
          "Half ₹60 / Full ₹120",
          60,
          [
            [
              "Half",
              60
            ],
            [
              "Full",
              120
            ]
          ]
        ],
        [
          "Paneer Crispy / Fried Momos",
          "Half ₹60 / Full ₹120",
          60,
          [
            [
              "Half",
              60
            ],
            [
              "Full",
              120
            ]
          ]
        ]
      ]
    },
    {
      "cat": "🍟 Snacks & Starters",
      "items": [
        [
          "French Fries",
          "Half ₹50 / Full ₹100",
          50,
          [
            [
              "Half",
              50
            ],
            [
              "Full",
              100
            ]
          ]
        ],
        [
          "Chilli Paneer",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ]
      ]
    },
    {
      "cat": "🥘 Manchurian",
      "items": [
        [
          "Veg Manchurian",
          "Half ₹60 / Full ₹120",
          60,
          [
            [
              "Half",
              60
            ],
            [
              "Full",
              120
            ]
          ]
        ],
        [
          "Paneer Manchurian",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ],
        [
          "Chicken Manchurian",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ]
      ]
    },
    {
      "cat": "🍲 Soups",
      "items": [
        [
          "Veg Soup",
          "₹50",
          50
        ],
        [
          "Veg Manchow Soup",
          "₹70",
          70
        ],
        [
          "Hot & Sour Soup",
          "₹70",
          70
        ],
        [
          "Egg Soup",
          "₹80",
          80
        ],
        [
          "Sweet Corn Soup",
          "₹80",
          80
        ],
        [
          "Chicken Soup",
          "₹100",
          100
        ]
      ]
    },
    {
      "cat": "🍕 Pizza",
      "items": [
        [
          "Margherita Pizza",
          "Regular ₹150 / Large ₹250",
          150,
          [
            [
              "Regular",
              150
            ],
            [
              "Large",
              250
            ]
          ]
        ],
        [
          "Cheese & Corn Pizza",
          "Regular ₹150 / Large ₹250",
          150,
          [
            [
              "Regular",
              150
            ],
            [
              "Large",
              250
            ]
          ]
        ],
        [
          "Cheese & Onion Pizza",
          "Regular ₹150 / Large ₹250",
          150,
          [
            [
              "Regular",
              150
            ],
            [
              "Large",
              250
            ]
          ]
        ],
        [
          "Cheese & Tomato Pizza",
          "Regular ₹150 / Large ₹250",
          150,
          [
            [
              "Regular",
              150
            ],
            [
              "Large",
              250
            ]
          ]
        ],
        [
          "Cheese & Capsicum Pizza",
          "Regular ₹150 / Large ₹250",
          150,
          [
            [
              "Regular",
              150
            ],
            [
              "Large",
              250
            ]
          ]
        ],
        [
          "Cheese & Paneer Pizza",
          "Regular ₹200 / Large ₹300",
          200,
          [
            [
              "Regular",
              200
            ],
            [
              "Large",
              300
            ]
          ]
        ],
        [
          "Peppy Paneer Pizza",
          "Regular ₹200 / Large ₹350",
          200,
          [
            [
              "Regular",
              200
            ],
            [
              "Large",
              350
            ]
          ]
        ],
        [
          "Farmhouse Pizza",
          "Regular ₹200 / Large ₹350",
          200,
          [
            [
              "Regular",
              200
            ],
            [
              "Large",
              350
            ]
          ]
        ],
        [
          "Chicken Delight Pizza",
          "Regular ₹250 / Large ₹350",
          250,
          [
            [
              "Regular",
              250
            ],
            [
              "Large",
              350
            ]
          ]
        ],
        [
          "All in One Pizza",
          "Regular ₹250 / Large ₹350",
          250,
          [
            [
              "Regular",
              250
            ],
            [
              "Large",
              350
            ]
          ]
        ],
        [
          "Starter Pizza",
          "₹99",
          99
        ]
      ]
    },
    {
      "cat": "🍚 Rice",
      "items": [
        [
          "Plain Rice",
          "Half ₹50 / Full ₹100",
          50,
          [
            [
              "Half",
              50
            ],
            [
              "Full",
              100
            ]
          ]
        ],
        [
          "Jeera Rice",
          "Half ₹60 / Full ₹120",
          60,
          [
            [
              "Half",
              60
            ],
            [
              "Full",
              120
            ]
          ]
        ],
        [
          "Veg Fried Rice",
          "Half ₹60 / Full ₹120",
          60,
          [
            [
              "Half",
              60
            ],
            [
              "Full",
              120
            ]
          ]
        ],
        [
          "Paneer Fried Rice",
          "Half ₹80 / Full ₹160",
          80,
          [
            [
              "Half",
              80
            ],
            [
              "Full",
              160
            ]
          ]
        ],
        [
          "Chicken Fried Rice",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ],
        [
          "Egg Fried Rice",
          "Half ₹80 / Full ₹160",
          80,
          [
            [
              "Half",
              80
            ],
            [
              "Full",
              160
            ]
          ]
        ]
      ]
    },
    {
      "cat": "🍜 Noodles",
      "items": [
        [
          "Veg Noodles",
          "Half ₹80 / Full ₹160",
          80,
          [
            [
              "Half",
              80
            ],
            [
              "Full",
              160
            ]
          ]
        ],
        [
          "Special Noodles",
          "Half ₹70 / Full ₹130",
          70,
          [
            [
              "Half",
              70
            ],
            [
              "Full",
              130
            ]
          ]
        ],
        [
          "Schezwan Noodles",
          "Half ₹70 / Full ₹140",
          70,
          [
            [
              "Half",
              70
            ],
            [
              "Full",
              140
            ]
          ]
        ],
        [
          "Egg Noodles",
          "Half ₹80 / Full ₹160",
          80,
          [
            [
              "Half",
              80
            ],
            [
              "Full",
              160
            ]
          ]
        ],
        [
          "Paneer Noodles",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ],
        [
          "Chicken Noodles",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ]
      ]
    },
    {
      "cat": "🍝 Maggi & Pasta",
      "items": [
        [
          "Plain Maggi",
          "Half ₹40 / Full ₹80",
          40,
          [
            [
              "Half",
              40
            ],
            [
              "Full",
              80
            ]
          ]
        ],
        [
          "Veg Maggi",
          "Half ₹50 / Full ₹100",
          50,
          [
            [
              "Half",
              50
            ],
            [
              "Full",
              100
            ]
          ]
        ],
        [
          "Veg Pasta",
          "Half ₹70 / Full ₹140",
          70,
          [
            [
              "Half",
              70
            ],
            [
              "Full",
              140
            ]
          ]
        ],
        [
          "White Sauce Pasta",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ],
        [
          "Pasta in Hot Sauce",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ],
        [
          "Masala Pasta",
          "Half ₹50 / Full ₹100",
          50,
          [
            [
              "Half",
              50
            ],
            [
              "Full",
              100
            ]
          ]
        ]
      ]
    },
    {
      "cat": "🌯 Rolls",
      "items": [
        [
          "Spring Roll",
          "Half ₹35 / Full ₹60",
          35,
          [
            [
              "Half",
              35
            ],
            [
              "Full",
              60
            ]
          ]
        ],
        [
          "Veg Roll",
          "Half ₹60 / Full ₹110",
          60,
          [
            [
              "Half",
              60
            ],
            [
              "Full",
              110
            ]
          ]
        ],
        [
          "Egg Roll",
          "Half ₹70 / Full ₹130",
          70,
          [
            [
              "Half",
              70
            ],
            [
              "Full",
              130
            ]
          ]
        ],
        [
          "Paneer Roll",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ],
        [
          "Chicken Roll",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ]
      ]
    },
    {
      "cat": "🍳 Egg Specials",
      "items": [
        [
          "Boiled Egg",
          "Half ₹40 / Full ₹80",
          40,
          [
            [
              "Half",
              40
            ],
            [
              "Full",
              80
            ]
          ]
        ],
        [
          "Fried Egg / Poached Egg",
          "Half ₹40 / Full ₹80",
          40,
          [
            [
              "Half",
              40
            ],
            [
              "Full",
              80
            ]
          ]
        ],
        [
          "Egg Omelette",
          "Half ₹40 / Full ₹80",
          40,
          [
            [
              "Half",
              40
            ],
            [
              "Full",
              80
            ]
          ]
        ]
      ]
    },
    {
      "cat": "🍗 Chicken Specials",
      "items": [
        [
          "Chicken Chawal",
          "Half ₹100 / Full ₹200",
          100,
          [
            [
              "Half",
              100
            ],
            [
              "Full",
              200
            ]
          ]
        ],
        [
          "Chicken Biryani",
          "Half ₹120 / Full ₹240",
          120,
          [
            [
              "Half",
              120
            ],
            [
              "Full",
              240
            ]
          ]
        ],
        [
          "Leg Kebab",
          "Half ₹120 / Full ₹240",
          120,
          [
            [
              "Half",
              120
            ],
            [
              "Full",
              240
            ]
          ]
        ],
        [
          "Chicken Fried",
          "Half ₹200 / Full ₹400",
          200,
          [
            [
              "Half",
              200
            ],
            [
              "Full",
              400
            ]
          ]
        ]
      ]
    }
  ],
  "combos": [
    [
      "Couple Combo",
      "A sharing combo for two",
      "₹349",
      349
    ],
    [
      "Friends Combo",
      "A tasty combo for friends",
      "₹499",
      499
    ],
    [
      "Group Combo",
      "A sharing feast for a group",
      "₹699",
      699
    ],
    [
      "Family First Combo",
      "A family-sized Brunchy treat",
      "₹999",
      999
    ],
    [
      "Burger Date & Momo Combo",
      "A date-night combo with burgers and momos",
      "₹189",
      189
    ]
  ]
};

const MASTER_URL = 'https://raw.githubusercontent.com/sandyksn/Brunchy-Restaurant-Manager/release/prep-2027-01/menu-master-data.js';

function categoryName(label: string) {
  return label.replace(/^[^ ]+\s*/, '').trim();
}

function legacyAliases(name: string): string[] {
  const aliases: Record<string, string[]> = {
    'Cold Drink': ['Cold Drinks'],
    'Café Special Tea': ['Cafe Special Tea'],
    'Veg Manchow Soup': ['Veg Manchow'],
    'Burger Date & Momo Combo': ['Burger + Momos Combo'],
    'Schezwan Noodles Half': ['Schezwan Noodles'],
    'Veg Crispy / Fried Momos Half': ['Veg Fried Momos Half'],
    'Veg Crispy / Fried Momos Full': ['Veg Fried Momos Full'],
    'Chicken Crispy / Fried Momos Half': ['Chicken Fried Momos Half'],
    'Chicken Crispy / Fried Momos Full': ['Chicken Fried Momos Full'],
    'Paneer Crispy / Fried Momos Half': ['Paneer Fried Momos Half'],
    'Paneer Crispy / Fried Momos Full': ['Paneer Fried Momos Full'],
  };
  return aliases[name] || [];
}

async function fetchMaster(): Promise<{ data: MasterData; source: 'remote' | 'bundled' }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(MASTER_URL, { headers: { 'Cache-Control': 'no-cache' }, signal: controller.signal });
    if (!response.ok) throw new Error('Master data download failed: HTTP ' + response.status);
    const text = await response.text();
    const match = text.match(/window\.BRUNCHY_MENU_MASTER\s*=\s*([\s\S]*);\s*$/);
    if (!match) throw new Error('Master data format is invalid');
    const data = JSON.parse(match[1]) as MasterData;
    if (!Array.isArray(data.categories) || !Array.isArray(data.combos) || !data.categories.length) {
      throw new Error('Master data is incomplete');
    }
    return { data, source: 'remote' };
  } catch {
    return { data: BUNDLED_MASTER, source: 'bundled' };
  } finally {
    clearTimeout(timeout);
  }
}

export async function syncMenuMasterToLocal(db: SQLite.SQLiteDatabase) {
  const { data, source } = await fetchMaster();
  const rows: { name: string; category: string; pricePaise: number }[] = [];

  for (const group of data.categories) {
    const category = categoryName(group.cat);
    for (const item of group.items) {
      const [name, _label, basePrice, variants] = item;
      if (Array.isArray(variants) && variants.length) {
        for (const [variant, price] of variants) {
          rows.push({ name: name + ' ' + variant, category, pricePaise: Math.round(price * 100) });
        }
      } else {
        rows.push({ name, category, pricePaise: Math.round(basePrice * 100) });
      }
    }
  }

  for (const combo of data.combos) {
    rows.push({ name: combo[0], category: 'Combos', pricePaise: Math.round(combo[3] * 100) });
  }

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS menu_master_sync (
      id INTEGER PRIMARY KEY CHECK(id=1),
      version INTEGER NOT NULL,
      last_updated TEXT NOT NULL,
      synced_at TEXT NOT NULL,
      source TEXT NOT NULL,
      item_count INTEGER NOT NULL,
      category_count INTEGER NOT NULL
    );
  `);

  await db.withTransactionAsync(async () => {
    // Retire the old one-size Veg Momos seed; the approved master uses Half and Full variants.
    await db.runAsync("UPDATE menu_items SET available=0 WHERE lower(name)='veg momos'");
    for (const row of rows) {
      const candidates = [row.name, ...legacyAliases(row.name)];
      const placeholders = candidates.map(() => '?').join(',');
      const existing = await db.getFirstAsync<{ id: number }>(
        `SELECT id FROM menu_items WHERE lower(name) IN (${placeholders}) ORDER BY available DESC, id ASC LIMIT 1`,
        ...candidates.map(value => value.toLowerCase()),
      );
      if (existing) {
        await db.runAsync(
          'UPDATE menu_items SET name=?,category=?,price_paise=? WHERE id=?',
          row.name, row.category, row.pricePaise, existing.id,
        );
      } else {
        await db.runAsync(
          'INSERT INTO menu_items(name,category,price_paise,available) VALUES(?,?,?,1)',
          row.name, row.category, row.pricePaise,
        );
      }
    }
    await db.runAsync(
      `INSERT INTO menu_master_sync(id,version,last_updated,synced_at,source,item_count,category_count)
       VALUES(1,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET version=excluded.version,last_updated=excluded.last_updated,
       synced_at=excluded.synced_at,source=excluded.source,item_count=excluded.item_count,
       category_count=excluded.category_count`,
      data.version, data.lastUpdated, new Date().toISOString(), source, rows.length, data.categories.length,
    );
  });

  return { itemCount: rows.length, categoryCount: data.categories.length, source, version: data.version };
}
