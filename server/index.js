import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { DuckDbAdapter } from './dbAdapter.js';
import { TursoDbAdapter } from './tursoDbAdapter.js';
import { join } from 'path';
import fs from 'fs';
import { exec } from 'child_process';


const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

// Initialize SQL database connection from config.json if exists
const configPath = join(process.cwd(), 'config.json');
let dbDir = process.cwd();

try {
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (config.db_dir) {
      dbDir = config.db_dir;
    }
  }
} catch (err) {
  console.warn("Failed to read config.json, using default directory:", err);
}

const dbFile = join(dbDir, 'database.db');
console.log(`[Offline Local DB] Connecting to SQLite database file at: ${dbFile}`);
const localDb = new DuckDbAdapter(dbFile);

const tursoUrl = process.env.TURSO_DATABASE_URL || 'libsql://fitterglass-iamshahrex.aws-ap-south-1.turso.io';
const tursoToken = process.env.TURSO_AUTH_TOKEN || '';
console.log(`[Turso Cloud DB] Initializing Turso connection...`);
const tursoDb = new TursoDbAdapter(tursoUrl, tursoToken);

// Parallel Dual Database Adapter Wrapper
const db = {
  async run(sql, params = []) {
    const promises = [localDb.run(sql, params)];
    if (tursoDb.connected) {
      promises.push(tursoDb.run(sql, params).catch(err => console.warn('[Turso Write Sync Warning]:', err.message)));
    }
    await Promise.allSettled(promises);
  },
  async all(sql, params = []) {
    if (tursoDb.connected) {
      try {
        const rows = await tursoDb.all(sql, params);
        if (rows && rows.length > 0) return rows;
      } catch (err) {
        console.warn('[Turso Query Fallback to Local DB]:', err.message);
      }
    }
    return await localDb.all(sql, params);
  },
  async get(sql, params = []) {
    if (tursoDb.connected) {
      try {
        const row = await tursoDb.get(sql, params);
        if (row) return row;
      } catch (err) {
        console.warn('[Turso Get Fallback to Local DB]:', err.message);
      }
    }
    return await localDb.get(sql, params);
  }
};

// ----------------------------------------------------
// DATABASE INITIALIZATION & SCHEMA
// ----------------------------------------------------
async function initDatabase() {
  try {
    // 1. Create Tables (with Hindi and image support)
    await db.run(`
      CREATE TABLE IF NOT EXISTS window_types (
        id VARCHAR PRIMARY KEY,
        name VARCHAR UNIQUE,
        name_hi VARCHAR,
        tracks INTEGER,
        width_formula VARCHAR,
        height_formula VARCHAR,
        glass_deduction_constant INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await db.run(`
      CREATE TABLE IF NOT EXISTS hardware_inventory (
        id VARCHAR PRIMARY KEY,
        item_name VARCHAR,
        item_name_hi VARCHAR,
        item_type VARCHAR,
        item_type_hi VARCHAR,
        color VARCHAR,
        wireframe_url VARCHAR,
        current_stock INTEGER,
        min_stock_alert INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await db.run(`
      CREATE TABLE IF NOT EXISTS window_hardware_mapping (
        id VARCHAR PRIMARY KEY,
        window_type_id VARCHAR,
        hardware_id VARCHAR,
        quantity_required INTEGER
      )
    `);

    await db.run(`
      CREATE TABLE IF NOT EXISTS window_assembly_steps (
        id VARCHAR PRIMARY KEY,
        window_type_id VARCHAR,
        step_number INTEGER,
        title VARCHAR,
        title_hi VARCHAR,
        instruction_template VARCHAR,
        instruction_template_hi VARCHAR,
        checkpoint_note VARCHAR,
        step_image_url VARCHAR,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await db.run(`
      CREATE TABLE IF NOT EXISTS inventory_transactions (
        id VARCHAR PRIMARY KEY,
        hardware_id VARCHAR,
        transaction_type VARCHAR,
        quantity INTEGER,
        fitter_or_source VARCHAR,
        notes VARCHAR,
        language_used VARCHAR DEFAULT 'en',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await db.run(`
      CREATE TABLE IF NOT EXISTS profile_series (
        id VARCHAR PRIMARY KEY,
        series_code VARCHAR UNIQUE,
        series_name VARCHAR,
        type VARCHAR,
        json_data VARCHAR,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await db.run(`
      CREATE TABLE IF NOT EXISTS ai_feedback_logs (
        id VARCHAR PRIMARY KEY,
        profile_id VARCHAR,
        input_width DOUBLE,
        input_height DOUBLE,
        adjusted_formula VARCHAR,
        user_correction VARCHAR,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 2. Migration: Self-healing check to alter existing databases to add V2 columns
    try { await db.run("ALTER TABLE window_types ADD COLUMN name_hi VARCHAR"); } catch(e) {}
    try { await db.run("ALTER TABLE hardware_inventory ADD COLUMN item_name_hi VARCHAR"); } catch(e) {}
    try { await db.run("ALTER TABLE hardware_inventory ADD COLUMN item_type_hi VARCHAR"); } catch(e) {}
    try { await db.run("ALTER TABLE window_assembly_steps ADD COLUMN title_hi VARCHAR"); } catch(e) {}
    try { await db.run("ALTER TABLE window_assembly_steps ADD COLUMN instruction_template_hi VARCHAR"); } catch(e) {}
    try { await db.run("ALTER TABLE window_assembly_steps ADD COLUMN step_image_url VARCHAR"); } catch(e) {}
    try { await db.run("ALTER TABLE inventory_transactions ADD COLUMN language_used VARCHAR DEFAULT 'en'"); } catch(e) {}

    console.log("Database schema initialized successfully.");

    // 3. Check if seeding is needed
    const wtCheck = await db.all("SELECT COUNT(*) as count FROM window_types");
    const count = wtCheck[0]?.count || 0;

    if (count === 0) {
      console.log("Database is empty. Seeding default Glassology Bhopal data...");
      await seedDatabase();
    } else {
      console.log("Database already contains data. Seeding skipped.");
    }

    // Seed Profile Series if empty
    try {
      const psCheck = await db.all("SELECT COUNT(*) as count FROM profile_series");
      if ((psCheck[0]?.count || 0) === 0) {
        console.log("Seeding Nakoda profile catalog...");
        await seedProfileSeries();
      }
    } catch (err) {
      console.warn("Profile series seeding check failed:", err.message);
    }
  } catch (err) {
    console.error("Database initialization failed:", err);
  }
}

async function seedProfileSeries() {
  const nakodaSamples = [
    {
      id: 'nakoda-s27',
      seriesCode: 'S-27MM',
      seriesName: 'Nakoda 27mm Premium Sliding Series',
      type: 'Sliding',
      defaultDeductions: { frameDeductionWidthMm: 10, frameDeductionHeightMm: 10, sashOverlapMm: 25, glassClearanceMm: 6 },
      formulas: { outerFrameWidth: 'W', outerFrameHeight: 'H', sashWidth: '(W + 25) / 2', sashHeight: 'H - 41.1', glassWidth: 'SashW - 65', glassHeight: 'SashH - 65' },
      profiles: [
        { code: 'AT-27002', name: '2 Track Outer Frame', category: 'Frame', dimensions: { widthMm: 50.6, heightMm: 41.1, thicknessMm: 1.3 }, weightPer16ftKg: 4.00 },
        { code: 'AT-27003', name: 'Single Track Frame', category: 'Frame', dimensions: { widthMm: 51.3, heightMm: 43.9, thicknessMm: 1.4 }, weightPer16ftKg: 3.40 },
        { code: 'AT-27016', name: '3 Track Frame With Leg', category: 'Frame', dimensions: { widthMm: 96.1, heightMm: 46.2, thicknessMm: 1.0 }, weightPer16ftKg: 6.80 },
        { code: 'AT-27004', name: '65mm DGU Shutter', category: 'Shutter', dimensions: { widthMm: 65.0, heightMm: 27.0, thicknessMm: 1.3 }, weightPer16ftKg: 4.00 },
        { code: 'AT-27011', name: '65mm Single Glass Shutter', category: 'Shutter', dimensions: { widthMm: 65.0, heightMm: 27.0, thicknessMm: 1.2 }, weightPer16ftKg: 3.70 },
        { code: 'AT-27005', name: '22mm DGU KPA Interlock', category: 'Interlock', dimensions: { widthMm: 85.2, heightMm: 22.0, thicknessMm: 1.5 }, weightPer16ftKg: 5.70 },
        { code: 'AT-27006', name: '22mm DGU Slim Interlock', category: 'Interlock', dimensions: { widthMm: 35.2, heightMm: 22.0, thicknessMm: 2.0 }, weightPer16ftKg: 2.80 }
      ]
    },
    {
      id: 'nakoda-s30',
      seriesCode: 'S-30MM',
      seriesName: 'Nakoda 30mm Heavy Duty Sliding Series',
      type: 'Sliding',
      defaultDeductions: { frameDeductionWidthMm: 12, frameDeductionHeightMm: 12, sashOverlapMm: 30, glassClearanceMm: 6 },
      formulas: { outerFrameWidth: 'W', outerFrameHeight: 'H', sashWidth: '(W + 30) / 2', sashHeight: 'H - 48', glassWidth: 'SashW - 70', glassHeight: 'SashH - 70' },
      profiles: [
        { code: 'AT-30001', name: '2 Track Outer Frame (Heavy)', category: 'Frame', dimensions: { widthMm: 60.0, heightMm: 48.0, thicknessMm: 1.6 }, weightPer16ftKg: 5.20 },
        { code: 'AT-30002', name: '3 Track Outer Frame (Heavy)', category: 'Frame', dimensions: { widthMm: 110.0, heightMm: 48.0, thicknessMm: 1.6 }, weightPer16ftKg: 8.50 },
        { code: 'AT-30005', name: '30mm Shutter Section', category: 'Shutter', dimensions: { widthMm: 75.0, heightMm: 30.0, thicknessMm: 1.5 }, weightPer16ftKg: 4.80 },
        { code: 'AT-30008', name: 'Heavy Interlock Section', category: 'Interlock', dimensions: { widthMm: 42.0, heightMm: 30.0, thicknessMm: 1.8 }, weightPer16ftKg: 3.60 }
      ]
    },
    {
      id: 'nakoda-c40',
      seriesCode: 'C-40',
      seriesName: 'Nakoda C-40 Casement Series',
      type: 'Casement',
      defaultDeductions: { frameDeductionWidthMm: 12, frameDeductionHeightMm: 12, sashOverlapMm: 0, glassClearanceMm: 5 },
      formulas: { outerFrameWidth: 'W', outerFrameHeight: 'H', sashWidth: 'W - 80', sashHeight: 'H - 80', glassWidth: 'SashW - 56.6', glassHeight: 'SashH - 56.6' },
      profiles: [
        { code: 'AT-4001', name: 'Small Outer Frame', category: 'Frame', dimensions: { widthMm: 40.0, heightMm: 40.0, thicknessMm: 1.2 }, weightPer16ftKg: 2.90 },
        { code: 'AT-4002', name: 'Big Outer Frame', category: 'Frame', dimensions: { widthMm: 49.2, heightMm: 40.0, thicknessMm: 1.2 }, weightPer16ftKg: 3.20 },
        { code: 'AT-4003', name: 'Small Mullion', category: 'Mullion', dimensions: { widthMm: 55.4, heightMm: 40.0, thicknessMm: 1.2 }, weightPer16ftKg: 3.30 },
        { code: 'AT-4007', name: 'Small Shutter', category: 'Shutter', dimensions: { widthMm: 56.6, heightMm: 40.0, thicknessMm: 1.2 }, weightPer16ftKg: 3.40 },
        { code: 'AT-4014', name: 'Single Glass Clip', category: 'Clip', dimensions: { widthMm: 32.5, heightMm: 17.6, thicknessMm: 1.2 }, weightPer16ftKg: 1.20 }
      ]
    },
    {
      id: 'nakoda-c50',
      seriesCode: 'C-50',
      seriesName: 'Nakoda C-50 Heavy Casement Series',
      type: 'Casement',
      defaultDeductions: { frameDeductionWidthMm: 14, frameDeductionHeightMm: 14, sashOverlapMm: 0, glassClearanceMm: 6 },
      formulas: { outerFrameWidth: 'W', outerFrameHeight: 'H', sashWidth: 'W - 100', sashHeight: 'H - 100', glassWidth: 'SashW - 68', glassHeight: 'SashH - 68' },
      profiles: [
        { code: 'AT-5001', name: 'C-50 Outer Frame', category: 'Frame', dimensions: { widthMm: 50.0, heightMm: 50.0, thicknessMm: 1.5 }, weightPer16ftKg: 4.10 },
        { code: 'AT-5003', name: 'C-50 Heavy Mullion', category: 'Mullion', dimensions: { widthMm: 68.0, heightMm: 50.0, thicknessMm: 1.5 }, weightPer16ftKg: 4.60 },
        { code: 'AT-5007', name: 'C-50 Shutter Section', category: 'Shutter', dimensions: { widthMm: 68.0, heightMm: 50.0, thicknessMm: 1.5 }, weightPer16ftKg: 4.50 }
      ]
    },
    {
      id: 'nakoda-b50',
      seriesCode: 'B-50',
      seriesName: 'Nakoda B-50 Premium Bifold Series',
      type: 'Bifold',
      defaultDeductions: { frameDeductionWidthMm: 15, frameDeductionHeightMm: 15, sashOverlapMm: 10, glassClearanceMm: 6 },
      formulas: { outerFrameWidth: 'W', outerFrameHeight: 'H', sashWidth: '(W - 60) / 3', sashHeight: 'H - 95', glassWidth: 'SashW - 72', glassHeight: 'SashH - 72' },
      profiles: [
        { code: 'AT-B5001', name: 'Bifold Track Frame', category: 'Frame', dimensions: { widthMm: 55.0, heightMm: 60.0, thicknessMm: 2.0 }, weightPer16ftKg: 6.10 },
        { code: 'AT-B5005', name: 'Bifold Leaf Shutter', category: 'Shutter', dimensions: { widthMm: 72.0, heightMm: 45.0, thicknessMm: 1.8 }, weightPer16ftKg: 5.30 }
      ]
    }
  ];

  for (const item of nakodaSamples) {
    await db.run(
      "INSERT INTO profile_series (id, series_code, series_name, type, json_data) VALUES (?, ?, ?, ?, ?)",
      [item.id, item.seriesCode, item.seriesName, item.type, JSON.stringify(item)]
    );
  }
  console.log("Nakoda profile series catalog seeded successfully.");
}

async function seedDatabase() {
  try {
    // Window Types (with Hindi names)
    await db.run(`
      INSERT INTO window_types (id, name, name_hi, tracks, width_formula, height_formula, glass_deduction_constant) VALUES
      ('wt-1', '3-Track Glassology Bhopal (65mm Face)', '३-ट्रैक ग्लासोलॉजी भोपाल (६५ मिमी फेस)', 3, '(W - 14) / 2', 'H - 75', 106),
      ('wt-2', '2-Track Glassology Bhopal (50mm Face)', '२-ट्रैक ग्लासोलॉजी भोपाल (५० मिमी फेस)', 2, '(W - 10) / 2', 'H - 60', 90),
      ('wt-3', 'Fixed Glazing (Slim Section)', 'फिक्स्ड ग्लेज़िंग (स्लिम सेक्शन)', 1, 'W - 20', 'H - 20', 30)
    `);

    // Hardware (with Hindi names)
    await db.run(`
      INSERT INTO hardware_inventory (id, item_name, item_name_hi, item_type, item_type_hi, color, wireframe_url, current_stock, min_stock_alert) VALUES
      ('hw-1', 'Nylon Roller (Heavy-Duty)', 'नायलॉन रोलर (भारी कर्तव्य)', 'Roller', 'रोलर', 'Black', NULL, 45, 15),
      ('hw-2', 'Heavy-Duty Double Steel Roller', 'हैवी-ड्यूटी डबल स्टील रोलर', 'Roller', 'रोलर', 'Silver', NULL, 8, 12),
      ('hw-3', 'Wool Pile / Weather Stripping', 'ऊन ढेर / मौसम अलग करना', 'Stripping', 'पार्ट', 'Grey', NULL, 120, 30),
      ('hw-4', 'Rubber Weather Gasket', 'रबर मौसम गैस्केट', 'Stripping', 'पार्ट', 'Black', NULL, 5, 20),
      ('hw-5', 'L-Key Corner Joints', 'एल-की कॉर्नर जॉइंट्स', 'Joint', 'जॉइंट', 'Silver', NULL, 200, 40),
      ('hw-6', 'Star Fastening Screws (Box)', 'स्टार बन्धन शिकंजा (स्क्रू बॉक्स)', 'Fastener', 'शिकंजा', 'Zinc', NULL, 350, 100)
    `);

    // Mappings
    await db.run(`
      INSERT INTO window_hardware_mapping (id, window_type_id, hardware_id, quantity_required) VALUES
      ('m-1', 'wt-1', 'hw-1', 4),
      ('m-2', 'wt-1', 'hw-3', 1),
      ('m-3', 'wt-1', 'hw-5', 8),
      ('m-4', 'wt-1', 'hw-6', 16),
      ('m-5', 'wt-2', 'hw-1', 4),
      ('m-6', 'wt-2', 'hw-4', 1),
      ('m-7', 'wt-2', 'hw-5', 4),
      ('m-8', 'wt-2', 'hw-6', 8),
      ('m-9', 'wt-3', 'hw-4', 1),
      ('m-10', 'wt-3', 'hw-6', 6)
    `);

    // Assembly Steps (with Hindi translation columns)
    await db.run(`
      INSERT INTO window_assembly_steps (id, window_type_id, step_number, title, title_hi, instruction_template, instruction_template_hi, checkpoint_note) VALUES
      ('step-1', 'wt-1', 1, 'Outer Frame Cutting', 'बाहरी फ्रेम काटना', 'Cut the 3-Track outer frame rails. Width = {{outer_W}}mm, Height = {{outer_H}}mm. Ensure a perfect 90-degree corner mitering for on-site alignment.', '३-ट्रैक बाहरी फ्रेम रेल काटें। चौड़ाई = {{outer_W}}mm, ऊंचाई = {{outer_H}}mm। बाहरी फिटिंग के सही कोने के लिए परिशुद्ध ९० डिग्री कट सुनिश्चित करें।', 'Double-check wall squareness before cutting outer profile frame rails.'),
      ('step-2', 'wt-1', 2, 'Shutter Rail Cutting', 'शटर रेल काटना', 'Cut the sliding shutter horizontal rails and vertical styles. Shutter Width = {{shutter_W}}mm, Shutter Height = {{shutter_H}}mm.', 'स्लाइडिंग शटर क्षैतिज रेल और ऊर्ध्वाधर स्टाइल काटें। शटर चौड़ाई = {{shutter_W}}mm, शटर ऊंचाई = {{shutter_H}}mm।', 'Verify height deduction constant matches the 65mm face profile.'),
      ('step-3', 'wt-1', 3, 'Glass Panel Cutting', 'कांच काटना', 'Cut the glass sheets to size. Glass Width = {{glass_W}}mm ({{shutter_W}}mm - 106mm), Glass Height = {{glass_H}}mm ({{shutter_H}}mm - 106mm).', 'ग्लास शीट को आकार में काटें। ग्लास चौड़ाई = {{glass_W}}mm ({{shutter_W}}mm - 106mm), ग्लास ऊंचाई = {{glass_H}}mm ({{shutter_H}}mm - 106mm)।', 'Clean edges and apply safety tape before inserting into shutter gasket.'),
      ('step-4', 'wt-1', 4, 'Stripping & Gasket Application', 'स्ट्रिपिंग और गैसकेट लगाना', 'Fit grey wool pile brush stripping along the shutter grooves. Insert black rubber gaskets in the glass channels.', 'शटर खांचे के साथ ग्रे ऊन ढेर ब्रश स्ट्रिपिंग फिट करें। ग्लास चैनलों में काले रबर गैसकेट डालें।', 'Do not stretch rubber; leave 5mm extra padding at corners.'),
      ('step-5', 'wt-1', 5, 'Corner Key Assembly', 'कॉर्नर की असेंबली', 'Install L-Key corner joints into the vertical styles. Connect horizontal rails and styles together.', 'ऊर्ध्वाधर शैलियों में एल-कुंजी कोने के जोड़ों को स्थापित करें। क्षैतिज रेल और शैलियों को एक साथ जोड़ें।', 'Use 4 corner joints per shutter panel (total 8 or 12 joints).'),
      ('step-6', 'wt-1', 6, 'Roller & Screw Fastening', 'रोलर और स्क्रू कसना', 'Mount Nylon Rollers at the bottom of each sliding shutter. Secure each roller using Star Screws.', 'प्रत्येक स्लाइडिंग शटर के निचले हिस्से में नायलॉन रोलर्स माउंट करें। स्टार स्क्रू का उपयोग करके प्रत्येक रोलर को सुरक्षित करें।', 'Test roller rotation by hand before tightening completely.'),
      ('step-7', 'wt-1', 7, 'Erection & Track Leveling', 'खड़ा करना और ट्रैक समतलीकरण', 'Mount the completed outer frame to the wall opening. Fit the completed shutters into the tracks. Adjust bottom rollers for level sliding.', 'दीवार के खुलने पर पूर्ण बाहरी फ्रेम माउंट करें। पूर्ण शटर को पटरियों (ट्रैक) में फिट करें। स्तर फिसलने के लिए नीचे के रोलर्स को समायोजित करें।', 'Ensure shutters slide smoothly without dragging on the center tracks.'),
      ('step-8', 'wt-2', 1, 'Outer Frame Prep', 'बाहरी फ्रेम तैयारी', 'Cut outer frame sections to W = {{outer_W}}mm, H = {{outer_H}}mm.', 'बाहरी फ्रेम अनुभागों को W = {{outer_W}}mm, H = {{outer_H}}mm पर काटें।', 'Take diagonal measurements to check for squareness.'),
      ('step-9', 'wt-2', 2, 'Shutter Cutting', 'शटर काटना', 'Cut shutter styles and rails. Shutter Width = {{shutter_W}}mm, Shutter Height = {{shutter_H}}mm.', 'शटर स्टाइल और रेल काटें। शटर चौड़ाई = {{shutter_W}}mm, शटर ऊंचाई = {{shutter_H}}mm।', 'Use 50mm face section parameters.'),
      ('step-10', 'wt-2', 3, 'Glass Panel Prep', 'कांच तैयार करना', 'Cut glass sheets to size. Glass Width = {{glass_W}}mm ({{shutter_W}}mm - 90mm), Glass Height = {{glass_H}}mm ({{shutter_H}}mm - 90mm).', 'कांच की चादरें आकार में काटें। ग्लास चौड़ाई = {{glass_W}}mm ({{shutter_W}}mm - 90mm), ग्लास ऊंचाई = {{glass_H}}mm ({{shutter_H}}mm - 90mm)।', 'Add glass spacers to prevent rattles.')
    `);

    // Transactions
    await db.run(`
      INSERT INTO inventory_transactions (id, hardware_id, transaction_type, quantity, fitter_or_source, notes, language_used) VALUES
      ('t-1', 'hw-1', 'IN', 100, 'Apex Supplier Inv-3921', 'Restocked premium black nylon rollers.', 'en'),
    await db.run(`
      CREATE TABLE IF NOT EXISTS fabricator_systems (
        id VARCHAR PRIMARY KEY,
        name VARCHAR,
        description VARCHAR,
        tracks INTEGER,
        system_type VARCHAR,
        series_brand VARCHAR,
        json_data VARCHAR,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log("Database schema initialized successfully (Turso Cloud + Local SQLite).");
  } catch (err) {
    console.error("Error initializing database schema:", err);
  }
}

app.get('/api/db-status', (req, res) => {
  res.json({
    turso: {
      connected: tursoDb.connected,
      url: tursoUrl
    },
    offline: {
      connected: true,
      file: dbFile
    },
    mode: tursoDb.connected ? 'Parallel Dual DB (Turso Cloud + Local SQLite)' : 'Offline Local Database Mode'
  });
});

// Initialize on start
initDatabase();

// Helper to generate IDs
const makeId = (prefix) => `${prefix}-${Math.random().toString(36).substr(2, 9)}`;

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'duckdb', file: dbFile });
});

// GET Window Types
app.get('/api/window-types', async (req, res) => {
  try {
    const list = await db.all("SELECT * FROM window_types ORDER BY name");
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Window Type (Create or Update + associated mappings/steps)
app.post('/api/window-types', async (req, res) => {
  const { id, name, name_hi, tracks, width_formula, height_formula, glass_deduction_constant, mappings = [], steps = [] } = req.body;

  try {
    let savedId = id;
    if (id) {
      // Update
      await db.run(
        "UPDATE window_types SET name = ?, name_hi = ?, tracks = ?, width_formula = ?, height_formula = ?, glass_deduction_constant = ? WHERE id = ?",
        [name, name_hi || null, tracks, width_formula, height_formula, glass_deduction_constant, id]
      );
    } else {
      // Insert
      savedId = makeId('wt');
      await db.run(
        "INSERT INTO window_types (id, name, name_hi, tracks, width_formula, height_formula, glass_deduction_constant) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [savedId, name, name_hi || null, tracks, width_formula, height_formula, glass_deduction_constant]
      );
    }

    // Replace mappings
    await db.run("DELETE FROM window_hardware_mapping WHERE window_type_id = ?", [savedId]);
    for (const m of mappings) {
      await db.run(
        "INSERT INTO window_hardware_mapping (id, window_type_id, hardware_id, quantity_required) VALUES (?, ?, ?, ?)",
        [makeId('m'), savedId, m.hardware_id, m.quantity_required]
      );
    }

    // Replace steps
    await db.run("DELETE FROM window_assembly_steps WHERE window_type_id = ?", [savedId]);
    for (const s of steps) {
      await db.run(
        "INSERT INTO window_assembly_steps (id, window_type_id, step_number, title, title_hi, instruction_template, instruction_template_hi, checkpoint_note, step_image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [makeId('step'), savedId, s.step_number, s.title, s.title_hi || null, s.instruction_template, s.instruction_template_hi || null, s.checkpoint_note, s.step_image_url || null]
      );
    }

    const savedRecord = await db.get("SELECT * FROM window_types WHERE id = ?", [savedId]);
    res.json(savedRecord);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE Window Type
app.delete('/api/window-types/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.run("DELETE FROM window_types WHERE id = ?", [id]);
    await db.run("DELETE FROM window_hardware_mapping WHERE window_type_id = ?", [id]);
    await db.run("DELETE FROM window_assembly_steps WHERE window_type_id = ?", [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Hardware Inventory
app.get('/api/hardware-inventory', async (req, res) => {
  try {
    const list = await db.all("SELECT * FROM hardware_inventory ORDER BY item_name");
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Hardware Item
app.post('/api/hardware-inventory', async (req, res) => {
  const { id, item_name, item_name_hi, item_type, item_type_hi, color, current_stock, min_stock_alert } = req.body;

  try {
    let savedId = id;
    if (id) {
      await db.run(
        "UPDATE hardware_inventory SET item_name = ?, item_name_hi = ?, item_type = ?, item_type_hi = ?, color = ?, current_stock = ?, min_stock_alert = ? WHERE id = ?",
        [item_name, item_name_hi || null, item_type, item_type_hi || null, color, current_stock, min_stock_alert, id]
      );
    } else {
      savedId = makeId('hw');
      await db.run(
        "INSERT INTO hardware_inventory (id, item_name, item_name_hi, item_type, item_type_hi, color, wireframe_url, current_stock, min_stock_alert) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)",
        [savedId, item_name, item_name_hi || null, item_type, item_type_hi || null, color, current_stock, min_stock_alert]
      );
    }
    const record = await db.get("SELECT * FROM hardware_inventory WHERE id = ?", [savedId]);
    res.json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE Hardware Item
app.delete('/api/hardware-inventory/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await db.run("DELETE FROM hardware_inventory WHERE id = ?", [id]);
    await db.run("DELETE FROM window_hardware_mapping WHERE hardware_id = ?", [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Hardware Mappings
app.get('/api/hardware-mappings', async (req, res) => {
  const { window_type_id } = req.query;
  try {
    let list;
    if (window_type_id) {
      list = await db.all("SELECT * FROM window_hardware_mapping WHERE window_type_id = ?", [window_type_id]);
    } else {
      list = await db.all("SELECT * FROM window_hardware_mapping");
    }
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Assembly Steps
app.get('/api/assembly-steps', async (req, res) => {
  const { window_type_id } = req.query;
  try {
    let list;
    if (window_type_id) {
      list = await db.all("SELECT * FROM window_assembly_steps WHERE window_type_id = ? ORDER BY step_number", [window_type_id]);
    } else {
      list = await db.all("SELECT * FROM window_assembly_steps ORDER BY step_number");
    }
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET Transactions
app.get('/api/transactions', async (req, res) => {
  try {
    const list = await db.all("SELECT * FROM inventory_transactions ORDER BY created_at DESC");
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Transaction (updates stock levels inline)
app.post('/api/transactions', async (req, res) => {
  const { hardware_id, transaction_type, quantity, fitter_or_source, notes, language_used } = req.body;

  try {
    const id = makeId('tx');
    
    // 1. Insert transaction
    await db.run(
      "INSERT INTO inventory_transactions (id, hardware_id, transaction_type, quantity, fitter_or_source, notes, language_used) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [id, hardware_id, transaction_type, quantity, fitter_or_source, notes, language_used || 'en']
    );

    // 2. Adjust stock count
    const change = transaction_type === 'IN' ? quantity : -quantity;
    await db.run(
      "UPDATE hardware_inventory SET current_stock = CASE WHEN current_stock + ? < 0 THEN 0 ELSE current_stock + ? END WHERE id = ?",
      [change, change, hardware_id]
    );

    const record = await db.get("SELECT * FROM inventory_transactions WHERE id = ?", [id]);
    res.json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST File Upload (receives raw binary payload for technical drawings and sketches)
app.post('/api/upload', express.raw({ type: 'image/*', limit: '10mb' }), (req, res) => {
  try {
    const fileExt = req.headers['x-file-extension'] || 'png';
    const fileName = `${Date.now()}-${Math.random().toString(36).substr(2, 5)}.${fileExt}`;
    const uploadDir = join(process.cwd(), 'public', 'uploads');
    
    // Ensure upload directory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    
    fs.writeFileSync(join(uploadDir, fileName), req.body);
    res.json({ publicUrl: `/uploads/${fileName}` });
  } catch (err) {
    console.error("Local file upload failed:", err);
    res.status(500).json({ error: err.message });
  }
});

// PUT Assembly Step (V2 Upgrade: inline step editor overrides)
app.put('/api/assembly-steps/:id', async (req, res) => {
  const { id } = req.params;
  const { title, title_hi, instruction_template, instruction_template_hi, checkpoint_note, step_image_url } = req.body;

  try {
    await db.run(
      "UPDATE window_assembly_steps SET title = ?, title_hi = ?, instruction_template = ?, instruction_template_hi = ?, checkpoint_note = ?, step_image_url = ? WHERE id = ?",
      [title, title_hi || null, instruction_template, instruction_template_hi || null, checkpoint_note || null, step_image_url || null, id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("Failed to update assembly step:", err);
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// DATABASE SETTINGS & IMPORT/EXPORT ROUTES
// ----------------------------------------------------

// GET Settings
app.get('/api/settings', (req, res) => {
  res.json({ db_dir: dbDir, db_file: dbFile });
});

// POST Settings (updates folder, moves/copies database file, re-attaches connection)
app.post('/api/settings', async (req, res) => {
  const { db_dir } = req.body;
  if (!db_dir) {
    return res.status(400).json({ error: "db_dir parameter is required" });
  }

  try {
    const resolvedDir = join(db_dir);
    if (!fs.existsSync(resolvedDir)) {
      fs.mkdirSync(resolvedDir, { recursive: true });
    }

    const newPath = join(resolvedDir, 'database.db');
    if (dbFile !== newPath) {
      console.log(`Migrating database from ${dbFile} to ${newPath}`);

      // Copy file to new location to preserve data if new file doesn't exist
      if (fs.existsSync(dbFile) && !fs.existsSync(newPath)) {
        fs.copyFileSync(dbFile, newPath);
      }

      // Safely close connection before switching file handles
      db.close();

      // Open new connection
      db = new DuckDbAdapter(newPath);
      dbFile = newPath;
      dbDir = resolvedDir;

      // Save persistent configuration
      fs.writeFileSync(configPath, JSON.stringify({ db_dir: dbDir }, null, 2));

      // Re-verify schemas
      await initDatabase();
    }
    res.json({ success: true, db_dir: dbDir, db_file: dbFile });
  } catch (err) {
    console.error("Failed to update database directory:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET Export Database File
app.get('/api/database/export', (req, res) => {
  try {
    if (!fs.existsSync(dbFile)) {
      return res.status(404).json({ error: "Database file not found on disk." });
    }
    res.download(dbFile, 'database.db');
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Import Database File (accepts raw binary buffer)
app.post('/api/database/import', express.raw({ type: '*/*', limit: '50mb' }), async (req, res) => {
  try {
    if (!req.body || req.body.length === 0) {
      return res.status(400).json({ error: "Empty database buffer received." });
    }

    console.log(`Replacing database file at ${dbFile} with uploaded backup.`);
    
    // Close the file handle
    db.close();

    // Write file directly
    fs.writeFileSync(dbFile, req.body);

    // Reconnect
    db = new DuckDbAdapter(dbFile);

    // Re-verify schemas
    await initDatabase();

    res.json({ success: true });
  } catch (err) {
    console.error("Failed to import database file:", err);
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// PROFILE SERIES CATALOG API
// ----------------------------------------------------

// GET all profile series
app.get('/api/profiles', async (req, res) => {
  try {
    const rows = await db.all("SELECT json_data FROM profile_series ORDER BY series_code");
    const profiles = rows.map(r => JSON.parse(r.json_data));
    res.json(profiles);
  } catch (err) {
    console.error("Failed to fetch profile series:", err);
    res.status(500).json({ error: err.message });
  }
});

// POST save/update profile series
app.post('/api/profiles', async (req, res) => {
  try {
    const profile = req.body;
    if (!profile || !profile.id || !profile.seriesCode) {
      return res.status(400).json({ error: "Invalid profile data format." });
    }

    const jsonStr = JSON.stringify(profile);
    const existing = await db.all("SELECT id FROM profile_series WHERE id = ?", [profile.id]);

    if (existing && existing.length > 0) {
      await db.run(
        "UPDATE profile_series SET series_code = ?, series_name = ?, type = ?, json_data = ? WHERE id = ?",
        [profile.seriesCode, profile.seriesName, profile.type, jsonStr, profile.id]
      );
    } else {
      await db.run(
        "INSERT INTO profile_series (id, series_code, series_name, type, json_data) VALUES (?, ?, ?, ?, ?)",
        [profile.id, profile.seriesCode, profile.seriesName, profile.type, jsonStr]
      );
    }

    res.json({ success: true, id: profile.id });
  } catch (err) {
    console.error("Failed to save profile series:", err);
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// AI FEEDBACK & LEARNING LOG API
// ----------------------------------------------------

// POST log calculation feedback for AI continuous learning
app.post('/api/ai/learn-feedback', async (req, res) => {
  try {
    const { profileId, inputWidth, inputHeight, adjustedFormula, userCorrection } = req.body;
    const logId = makeId('aifb');

    await db.run(
      "INSERT INTO ai_feedback_logs (id, profile_id, input_width, input_height, adjusted_formula, user_correction) VALUES (?, ?, ?, ?, ?, ?)",
      [logId, profileId || null, inputWidth || 0, inputHeight || 0, adjustedFormula || '', userCorrection || '']
    );

    res.json({ success: true, id: logId });
  } catch (err) {
    console.error("Failed to log AI feedback:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET list AI feedback logs
app.get('/api/ai/learn-feedback', async (req, res) => {
  try {
    const logs = await db.all("SELECT * FROM ai_feedback_logs ORDER BY created_at DESC LIMIT 50");
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Select Folder (triggers Windows native folder picker dialog)
app.post('/api/database/select-folder', (req, res) => {
  const scriptPath = join(process.cwd(), 'server', 'selectFolder.ps1');
  exec(`powershell -ExecutionPolicy Bypass -File "${scriptPath}"`, (error, stdout, stderr) => {
    if (error) {
      console.error("PowerShell folder picker error:", error);
      return res.status(500).json({ error: "Failed to open folder picker dialog." });
    }
    const path = stdout.trim();
    if (!path) {
      return res.json({ cancelled: true });
    }
    res.json({ success: true, path });
  });
});

// POST Create Backup
app.post('/api/database/backup', async (req, res) => {
  try {
    const backupsDir = join(dbDir, 'backups');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }
    
    const now = new Date();
    const timestamp = now.getFullYear() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0') + '_' +
      String(now.getHours()).padStart(2, '0') +
      String(now.getMinutes()).padStart(2, '0') +
      String(now.getSeconds()).padStart(2, '0');
      
    const backupName = `database_backup_${timestamp}.db`;
    const backupFile = join(backupsDir, backupName);
    
    // Copy active DB file safely to the backups folder
    fs.copyFileSync(dbFile, backupFile);
    
    res.json({ success: true, backup_file: backupFile, name: backupName });
  } catch (err) {
    console.error("Failed to create database backup:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET List Backups
app.get('/api/database/backups', (req, res) => {
  try {
    const backupsDir = join(dbDir, 'backups');
    if (!fs.existsSync(backupsDir)) {
      return res.json([]);
    }
    const files = fs.readdirSync(backupsDir)
      .filter(f => f.startsWith('database_backup_') && f.endsWith('.db'))
      .map(f => {
        const stats = fs.statSync(join(backupsDir, f));
        return {
          name: f,
          size: stats.size,
          createdAt: stats.mtime
        };
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Restore Backup
app.post('/api/database/backups/restore', async (req, res) => {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: "Backup file name is required." });
  }
  
  try {
    const backupsDir = join(dbDir, 'backups');
    const backupPath = join(backupsDir, name);
    if (!fs.existsSync(backupPath)) {
      return res.status(404).json({ error: "Backup file not found." });
    }
    
    // Close active connection
    db.close();
    
    // Overwrite current database with backup
    fs.copyFileSync(backupPath, dbFile);
    
    // Reconnect
    db = new DuckDbAdapter(dbFile);
    
    // Re-verify schema
    await initDatabase();
    
    res.json({ success: true });
  } catch (err) {
    console.error("Failed to restore backup:", err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(port, () => {
  console.log(`DuckDB local server listening at http://localhost:${port}`);
});
