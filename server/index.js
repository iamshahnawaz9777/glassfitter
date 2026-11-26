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

let dbFile = join(dbDir, 'database.db');
console.log(`[Offline Local DB] Connecting to SQLite database file at: ${dbFile}`);
let localDb = new DuckDbAdapter(dbFile);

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
  },
  close() {
    if (localDb && typeof localDb.close === 'function') {
      localDb.close();
    }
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

    await db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR PRIMARY KEY,
        username VARCHAR UNIQUE,
        email VARCHAR,
        password VARCHAR,
        name VARCHAR,
        role VARCHAR DEFAULT 'Fitter',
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

    // Seed default Admin User if empty
    try {
      const uCheck = await db.all("SELECT COUNT(*) as count FROM users");
      if ((uCheck[0]?.count || 0) === 0) {
        console.log("Seeding default admin user account...");
        await db.run(
          "INSERT INTO users (id, username, email, password, name, role) VALUES (?, ?, ?, ?, ?, ?)",
          ['usr-admin', 'admin', 'admin@antigravity.com', 'admin123', 'Shahnawaz Khan', 'Admin']
        );
      }
    } catch (err) {
      console.warn("Users seeding check failed:", err.message);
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
      ('t-1', 'hw-1', 'IN', 100, 'Apex Supplier Inv-3921', 'Restocked premium black nylon rollers.', 'en')
    `);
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

// ----------------------------------------------------
// USER MANAGEMENT & AUTHENTICATION ROUTES
// ----------------------------------------------------

// GET All Users
app.get('/api/users', async (req, res) => {
  try {
    const list = await db.all("SELECT id, username, email, password, name, role, created_at FROM users ORDER BY created_at ASC");
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Create or Update User
app.post('/api/users', async (req, res) => {
  const { id, username, email, password, name, role } = req.body;
  try {
    if (!username || !password || !name) {
      return res.status(400).json({ error: "Username, password, and display name are required." });
    }

    if (id) {
      // Check username uniqueness if changed
      const existing = await db.get("SELECT id FROM users WHERE LOWER(username) = ? AND id != ?", [username.trim().toLowerCase(), id]);
      if (existing) {
        return res.status(400).json({ error: `Username "${username}" is already taken.` });
      }

      await db.run(
        "UPDATE users SET username = ?, email = ?, password = ?, name = ?, role = ? WHERE id = ?",
        [username.trim(), (email || '').trim(), password, name.trim(), role || 'Fitter', id]
      );
      const updated = await db.get("SELECT id, username, email, password, name, role, created_at FROM users WHERE id = ?", [id]);
      return res.json(updated);
    } else {
      // Check duplicate username
      const existing = await db.get("SELECT id FROM users WHERE LOWER(username) = ?", [username.trim().toLowerCase()]);
      if (existing) {
        return res.status(400).json({ error: `Username "${username}" already exists.` });
      }

      const newId = makeId('usr');
      await db.run(
        "INSERT INTO users (id, username, email, password, name, role) VALUES (?, ?, ?, ?, ?, ?)",
        [newId, username.trim(), (email || '').trim(), password, name.trim(), role || 'Fitter']
      );
      const created = await db.get("SELECT id, username, email, password, name, role, created_at FROM users WHERE id = ?", [newId]);
      return res.json(created);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT Update User by ID
app.put('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  const { username, email, password, name, role } = req.body;
  try {
    const current = await db.get("SELECT * FROM users WHERE id = ?", [id]);
    if (!current) {
      return res.status(404).json({ error: "User not found" });
    }

    if (username) {
      const existing = await db.get("SELECT id FROM users WHERE LOWER(username) = ? AND id != ?", [username.trim().toLowerCase(), id]);
      if (existing) {
        return res.status(400).json({ error: `Username "${username}" is already taken.` });
      }
    }

    const updatedUsername = username ? username.trim() : current.username;
    const updatedEmail = email !== undefined ? (email || '').trim() : current.email;
    const updatedPassword = password ? password : current.password;
    const updatedName = name ? name.trim() : current.name;
    const updatedRole = role ? role : current.role;

    await db.run(
      "UPDATE users SET username = ?, email = ?, password = ?, name = ?, role = ? WHERE id = ?",
      [updatedUsername, updatedEmail, updatedPassword, updatedName, updatedRole, id]
    );
    const user = await db.get("SELECT id, username, email, password, name, role, created_at FROM users WHERE id = ?", [id]);
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE User by ID
app.delete('/api/users/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const allUsers = await db.all("SELECT id, role FROM users");
    if (allUsers.length <= 1) {
      return res.status(400).json({ error: "Cannot delete the only remaining user account." });
    }
    const target = allUsers.find(u => u.id === id);
    if (target && target.role === 'Admin') {
      const adminCount = allUsers.filter(u => u.role === 'Admin').length;
      if (adminCount <= 1) {
        return res.status(400).json({ error: "Cannot delete the only Admin account in the system." });
      }
    }

    await db.run("DELETE FROM users WHERE id = ?", [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST Authenticate / Login
app.post('/api/auth/login', async (req, res) => {
  const { usernameOrEmail, password } = req.body;
  try {
    if (!usernameOrEmail || !password) {
      return res.status(400).json({ error: "Please enter your username or email, and password." });
    }
    const identifier = usernameOrEmail.trim().toLowerCase();
    const user = await db.get(
      "SELECT id, username, email, password, name, role, created_at FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?",
      [identifier, identifier]
    );
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials: User not found." });
    }
    if (user.password !== password) {
      return res.status(401).json({ error: "Invalid credentials: Password incorrect." });
    }

    // Return user info
    const { password: _, ...safeUser } = user;
    res.json({ success: true, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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
      const existing = await db.get("SELECT id FROM window_types WHERE id = ?", [id]);
      if (existing) {
        // Update
        await db.run(
          "UPDATE window_types SET name = ?, name_hi = ?, tracks = ?, width_formula = ?, height_formula = ?, glass_deduction_constant = ? WHERE id = ?",
          [name, name_hi || null, tracks, width_formula, height_formula, glass_deduction_constant, id]
        );
      } else {
        // Insert with specified id
        await db.run(
          "INSERT INTO window_types (id, name, name_hi, tracks, width_formula, height_formula, glass_deduction_constant) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [id, name, name_hi || null, tracks, width_formula, height_formula, glass_deduction_constant]
        );
      }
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
      const existing = await db.get("SELECT id FROM hardware_inventory WHERE id = ?", [id]);
      if (existing) {
        await db.run(
          "UPDATE hardware_inventory SET item_name = ?, item_name_hi = ?, item_type = ?, item_type_hi = ?, color = ?, current_stock = ?, min_stock_alert = ? WHERE id = ?",
          [item_name, item_name_hi || null, item_type, item_type_hi || null, color, current_stock, min_stock_alert, id]
        );
      } else {
        await db.run(
          "INSERT INTO hardware_inventory (id, item_name, item_name_hi, item_type, item_type_hi, color, wireframe_url, current_stock, min_stock_alert) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)",
          [id, item_name, item_name_hi || null, item_type, item_type_hi || null, color, current_stock, min_stock_alert]
        );
      }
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
      localDb.close();

      // Open new connection
      localDb = new DuckDbAdapter(newPath);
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
    localDb.close();

    // Write file directly
    fs.writeFileSync(dbFile, req.body);

    // Reconnect
    localDb = new DuckDbAdapter(dbFile);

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
// FABRICATOR SYSTEMS API
// ----------------------------------------------------

const DEFAULT_SERVER_FABRICATOR_SYSTEMS = [
  // ==========================================
  // TELESCOPIC SERIES (DOORS & WINDOWS)
  // ==========================================
  {
    id: 'sys-telescopic-4516-4t-door',
    name: 'TELESCOPIC 4516 4-Track Heavy Patio & Villa Sliding Door System',
    description: '4-Track Telescopic heavy architectural sliding door system with 1 fixed/parking shutter + 3 moving sequential shutters (994mm x 2870mm sash reference). Ideal for wide-span patios, balconies, and villa facades.',
    tracks: 4,
    systemType: 'Sliding Door',
    seriesBrand: 'Telescopic 4516 Heavy Series',
    defaultWidthMm: 4381,
    defaultHeightMm: 2946,
    minWidthMm: 2000,
    maxWidthMm: 6000,
    minHeightMm: 1800,
    maxHeightMm: 3600,
    applyToleranceDefault: false,
    shutterWidthFormula: '(W - 405) / 4',
    shutterHeightFormula: 'H - 76',
    glassWidthFormula: 'ShutterW - 4',
    glassHeightFormula: 'ShutterH - 4',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 4,
    frameDeductionWidthMm: 405,
    frameDeductionHeightMm: 76,
    hardwareList: [
      { hardwareId: 'hw-nylon-roller', itemName: 'Heavy Duty Nylon Roller', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 85, notes: '2 per moving panel (3 moving panels x 2 = 6 pcs)' },
      { hardwareId: 'hw-d-pull', itemName: 'D-Pull Handle Lock Set', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 250, notes: 'For moving shutters S2, S3, S4' },
      { hardwareId: 'hw-telescopic-connector', itemName: 'Telescopic Guide & Catch Connector', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 180, notes: 'Inter-shutter sequential pull' },
      { hardwareId: 'hw-epdm-gasket', itemName: 'EPDM Rubber Glass Gasket', quantityPerUnit: 32, unit: 'meters', pricePerUnit: 25, notes: 'Glazing seal for 8mm/10mm toughened' },
      { hardwareId: 'hw-wool-pile', itemName: 'Interlock Wool Pile Weather Strip', quantityPerUnit: 28, unit: 'meters', pricePerUnit: 18, notes: 'Between tracks & interlocks' },
      { hardwareId: 'hw-corner-cleat', itemName: 'Corner Joint Cleats', quantityPerUnit: 16, unit: 'pcs', pricePerUnit: 30, notes: '4 sashes x 4 corners = 16 pcs' },
      { hardwareId: 'hw-anti-lift', itemName: 'Anti-Lift Safety Block', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 20, notes: 'Top track sash retainers' }
    ],
    profileList: [
      { profileCode: 'APTS-T1', profileName: 'Outer Track 4-Track Base', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'APTS-TB-4516', profileName: 'Sash Top / Bottom Rail', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'APTS-SP-4516', profileName: 'Sash Vertical Stile', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'APTS-1411', profileName: 'Telescopic Interlock Profile', category: 'Interlock', piecesPerWindow: 6 },
      { profileCode: 'APTS-TC-T1', profileName: 'Track Concealer / Cover', category: 'Clip', piecesPerWindow: 4 }
    ],
    fitterNotes: 'Site Opening: 4381mm x 2946mm. Track 1 = Fixed Panel, Tracks 2,3,4 = Moving Right. Verified physical test sash height = 2870mm, sash widths = 994mm.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-3t-door',
    name: 'TELESCOPIC 3-Track Architectural Sliding Door System',
    description: '3-Track 3-Panel Telescopic sliding door system with sequential interlocking hardware. 2 active sliding panels stack behind 1 fixed panel or slide into a wall pocket.',
    tracks: 3,
    systemType: 'Sliding Door',
    seriesBrand: 'Telescopic 3-Track Heavy Door',
    defaultWidthMm: 3000,
    defaultHeightMm: 2400,
    minWidthMm: 1800,
    maxWidthMm: 4800,
    minHeightMm: 1800,
    maxHeightMm: 3000,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 60) / 3',
    shutterHeightFormula: 'H - 72',
    glassWidthFormula: 'ShutterW - 85',
    glassHeightFormula: 'ShutterH - 85',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 85,
    frameDeductionWidthMm: -60,
    frameDeductionHeightMm: 72,
    hardwareList: [
      { hardwareId: 'hw-tandem-roller', itemName: 'Heavy-Duty Double Tandem Roller (120kg)', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 140, notes: '2 per panel' },
      { hardwareId: 'hw-tele-catch', itemName: 'Telescopic Hook Catchers', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 160, notes: 'Interlocking sequential drag' },
      { hardwareId: 'hw-mortise-lock', itemName: 'Flush Multi-Point Mortise Handle', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 350, notes: 'End panel locking' },
      { hardwareId: 'hw-wool-seal', itemName: 'Dense Fin Weather Seal (7mm)', quantityPerUnit: 22, unit: 'meters', pricePerUnit: 18, notes: 'Perimeter acoustic seal' },
      { hardwareId: 'hw-epdm-gasket', itemName: 'EPDM Heavy Gasket', quantityPerUnit: 18, unit: 'meters', pricePerUnit: 24, notes: '10mm/12mm toughened glass' },
      { hardwareId: 'hw-corner-joints', itemName: 'Cast Aluminum Cleats', quantityPerUnit: 12, unit: 'pcs', pricePerUnit: 28, notes: 'Structural joints' }
    ],
    profileList: [
      { profileCode: 'TL-3T-01', profileName: '3-Track Heavy Sub-Frame (90mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TL-3T-02', profileName: 'Heavy Door Sash Rail', category: 'Shutter', piecesPerWindow: 6 },
      { profileCode: 'TL-3T-03', profileName: 'Telescopic Interlock Profile', category: 'Interlock', piecesPerWindow: 4 },
      { profileCode: 'TL-3T-04', profileName: 'Bottom Guide Rail Cover', category: 'Clip', piecesPerWindow: 3 }
    ],
    fitterNotes: 'Ensure tracks are leveled with laser spirit before frame anchoring. Lubricate sequential hook catchers during assembly.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-2t-door',
    name: 'TELESCOPIC 2-Track Heavy Sliding Door System',
    description: '2-Track Heavy duty telescopic sliding door system designed for compact balcony exits, study partitions, and hotel rooms.',
    tracks: 2,
    systemType: 'Sliding Door',
    seriesBrand: 'Telescopic 2-Track Door Series',
    defaultWidthMm: 2400,
    defaultHeightMm: 2100,
    minWidthMm: 1400,
    maxWidthMm: 3600,
    minHeightMm: 1800,
    maxHeightMm: 2700,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 30) / 2',
    shutterHeightFormula: 'H - 65',
    glassWidthFormula: 'ShutterW - 80',
    glassHeightFormula: 'ShutterH - 80',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 80,
    frameDeductionWidthMm: -30,
    frameDeductionHeightMm: 65,
    hardwareList: [
      { hardwareId: 'hw-door-roller', itemName: 'Precision Bearing Door Rollers', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 95, notes: '2 per shutter' },
      { hardwareId: 'hw-flush-lever', itemName: 'Flush Lever Hook Lock Set', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 280, notes: 'Keyed security' },
      { hardwareId: 'hw-wool-pile', itemName: 'Silicone Treated Weather Strip', quantityPerUnit: 16, unit: 'meters', pricePerUnit: 14, notes: 'Dust & air sealing' },
      { hardwareId: 'hw-gasket', itemName: 'Glazing Rubber Gasket', quantityPerUnit: 14, unit: 'meters', pricePerUnit: 20, notes: '8mm/10mm glass' }
    ],
    profileList: [
      { profileCode: 'TL-2T-01', profileName: '2-Track Deep Frame (60mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TL-2T-02', profileName: 'Door Sash Rail (Wide)', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'TL-2T-03', profileName: 'Slim Interlock Profile', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Fasten corner joint with L-Key hex wrench. Apply anti-lift block on top rail to prevent sash detachment.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-4t-window',
    name: 'TELESCOPIC 4-Track Panoramic Sliding Window System',
    description: '4-Track Telescopic window system with 4 sliding sashes providing 75% unobstructed clear opening for panoramic living spaces and luxury villas.',
    tracks: 4,
    systemType: 'Sliding Window',
    seriesBrand: 'Telescopic Window 4-Track',
    defaultWidthMm: 3200,
    defaultHeightMm: 1600,
    minWidthMm: 1600,
    maxWidthMm: 4500,
    minHeightMm: 900,
    maxHeightMm: 2200,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 75) / 4',
    shutterHeightFormula: 'H - 55',
    glassWidthFormula: 'ShutterW - 68',
    glassHeightFormula: 'ShutterH - 68',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 68,
    frameDeductionWidthMm: -75,
    frameDeductionHeightMm: 55,
    hardwareList: [
      { hardwareId: 'hw-win-roller', itemName: 'Nylon Double Bearing Window Roller', quantityPerUnit: 8, unit: 'pcs', pricePerUnit: 40, notes: '2 per sash' },
      { hardwareId: 'hw-tele-catch-win', itemName: 'Compact Telescopic Window Catches', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 90, notes: 'Sequential drag' },
      { hardwareId: 'hw-touch-lock', itemName: 'Concealed Touch Locks', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 110, notes: 'End sash locking' },
      { hardwareId: 'hw-wool-strip', itemName: 'Grey Fin Wool Pile', quantityPerUnit: 24, unit: 'meters', pricePerUnit: 12, notes: 'Weather seal' }
    ],
    profileList: [
      { profileCode: 'TW-4T-01', profileName: '4-Track Window Outer Base', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TW-4T-02', profileName: 'Slimline Window Sash', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'TW-4T-03', profileName: 'Window Interlock Profile', category: 'Interlock', piecesPerWindow: 6 }
    ],
    fitterNotes: 'Ensure 8mm tolerance cushion at site sill. Check drainage weep holes are drilled on outer track base.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-3t-window',
    name: 'TELESCOPIC 3-Track Window with SS Mesh System',
    description: '3-Track Telescopic window system featuring 2 glass sliding sashes + 1 stainless steel SS304 mosquito mesh sash.',
    tracks: 3,
    systemType: 'Mesh Combo',
    seriesBrand: 'Telescopic 3-Track Window & Mesh',
    defaultWidthMm: 2400,
    defaultHeightMm: 1400,
    minWidthMm: 1200,
    maxWidthMm: 3600,
    minHeightMm: 800,
    maxHeightMm: 1800,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 40) / 3',
    shutterHeightFormula: 'H - 58',
    glassWidthFormula: 'ShutterW - 78',
    glassHeightFormula: 'ShutterH - 78',
    meshWidthFormula: 'ShutterW - 12',
    meshHeightFormula: 'ShutterH - 12',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 78,
    frameDeductionWidthMm: -40,
    frameDeductionHeightMm: 58,
    hardwareList: [
      { hardwareId: 'hw-roller-6', itemName: 'Steel Bearing Window Rollers', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 38, notes: '2 per shutter' },
      { hardwareId: 'hw-mesh-spline', itemName: 'SS Mesh PVC Locking Spline', quantityPerUnit: 10, unit: 'meters', pricePerUnit: 15, notes: 'Secures SS304 mesh' },
      { hardwareId: 'hw-touch-latches', itemName: 'Touch Lock Fasteners', quantityPerUnit: 3, unit: 'pcs', pricePerUnit: 115, notes: 'For all sashes' },
      { hardwareId: 'hw-wool-pile', itemName: 'Wool Pile Seal (6mm)', quantityPerUnit: 18, unit: 'meters', pricePerUnit: 12, notes: 'Acoustic seal' }
    ],
    profileList: [
      { profileCode: 'TW-3T-01', profileName: '3-Track Window Frame (65mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TW-3T-02', profileName: 'Glass Sash Profile', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'TW-3T-03', profileName: 'SS Mesh Sash Profile', category: 'Shutter', piecesPerWindow: 2 },
      { profileCode: 'TW-3T-04', profileName: 'Interlock Profile', category: 'Interlock', piecesPerWindow: 4 }
    ],
    fitterNotes: 'Tension SS304 wire mesh tightly before pressing spline. Fit drainage caps on all weep holes.',
    isDefaultPreset: true
  },
  {
    id: 'sys-telescopic-2t-window',
    name: 'TELESCOPIC 2-Track Slimline Sliding Window System',
    description: 'Standard 2-Track 2-Sash slimline sliding window system with smooth glide profile geometry for modern bedrooms and kitchens.',
    tracks: 2,
    systemType: 'Sliding Window',
    seriesBrand: 'Telescopic Slimline Window',
    defaultWidthMm: 1600,
    defaultHeightMm: 1200,
    minWidthMm: 800,
    maxWidthMm: 2400,
    minHeightMm: 600,
    maxHeightMm: 1600,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 25) / 2',
    shutterHeightFormula: 'H - 50',
    glassWidthFormula: 'ShutterW - 70',
    glassHeightFormula: 'ShutterH - 70',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 70,
    frameDeductionWidthMm: -25,
    frameDeductionHeightMm: 50,
    hardwareList: [
      { hardwareId: 'hw-roller-4', itemName: 'Smooth Glide Ball Bearing Roller', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 35, notes: '2 per sash' },
      { hardwareId: 'hw-crescent-lock', itemName: 'Crescent Window Cam Lock', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 85, notes: 'Center meeting lock' },
      { hardwareId: 'hw-wool-pile', itemName: 'Standard Grey Weather Strip', quantityPerUnit: 12, unit: 'meters', pricePerUnit: 12, notes: 'Perimeter seal' }
    ],
    profileList: [
      { profileCode: 'TW-2T-01', profileName: '2-Track Slim Frame (50mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'TW-2T-02', profileName: '27mm Window Shutter Rail', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'TW-2T-03', profileName: 'Slim Interlock Profile', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Fasten corner cleats firmly with hex key. Ensure interlock overlap is aligned at vertical midpoint.',
    isDefaultPreset: true
  },

  // ==========================================
  // SYNCHRO (SYNCHRONIZED) SERIES (DOORS & WINDOWS)
  // ==========================================
  {
    id: 'sys-synchro-2t-door',
    name: 'SYNCHRO Bi-Parting 2-Panel Synchronized Sliding Door System',
    description: '2-Panel Bi-Parting Synchronized sliding door system with continuous stainless steel wire rope and tension pulley drive. Pulling one door effortlessly opens both sashes simultaneously in opposite directions.',
    tracks: 2,
    systemType: 'Sliding Door',
    seriesBrand: 'Synchro Synchronized Series',
    defaultWidthMm: 2400,
    defaultHeightMm: 2200,
    minWidthMm: 1400,
    maxWidthMm: 4000,
    minHeightMm: 1800,
    maxHeightMm: 2800,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 30) / 2',
    shutterHeightFormula: 'H - 68',
    glassWidthFormula: 'ShutterW - 90',
    glassHeightFormula: 'ShutterH - 90',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 90,
    frameDeductionWidthMm: -30,
    frameDeductionHeightMm: 68,
    hardwareList: [
      { hardwareId: 'hw-synchro-kit', itemName: 'Synchro Bi-Parting Pulley & Gear Kit', quantityPerUnit: 1, unit: 'set', pricePerUnit: 750, notes: 'Complete wire transmission' },
      { hardwareId: 'hw-ss-cable', itemName: 'High-Tensile SS316 Wire Rope (1.5mm)', quantityPerUnit: 6, unit: 'meters', pricePerUnit: 45, notes: 'Non-stretch steel cable' },
      { hardwareId: 'hw-soft-close', itemName: 'Hydraulic Soft-Close & Open Dampers', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 320, notes: 'Prevents slamming' },
      { hardwareId: 'hw-tandem-rollers', itemName: 'Heavy Duty Tandem Rollers (100kg)', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 160, notes: '2 per sash' },
      { hardwareId: 'hw-magnetic-strip', itemName: 'Magnetic Center Meeting Weather Strip', quantityPerUnit: 2.2, unit: 'meters', pricePerUnit: 80, notes: 'Airtight closure' },
      { hardwareId: 'hw-flush-lock', itemName: 'Flush Hook Lock Set', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 260, notes: 'Center meeting lock' }
    ],
    profileList: [
      { profileCode: 'SY-2T-01', profileName: 'Synchro Top Header Track & Concealer', category: 'Frame', piecesPerWindow: 2 },
      { profileCode: 'SY-2T-02', profileName: 'Synchronized Heavy Door Stile', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'SY-2T-03', profileName: 'Center Meeting Magnetic Stile', category: 'Interlock', piecesPerWindow: 2 },
      { profileCode: 'SY-2T-04', profileName: 'Concealed Bottom Guide Floor Channel', category: 'Frame', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Anchor top synchro track to structural lintel. Calibrate cable tension turnbuckle until both doors meet evenly at dead center.',
    isDefaultPreset: true
  },
  {
    id: 'sys-synchro-4panel-door',
    name: 'SYNCHRO Quad 4-Panel Center-Meeting Synchronized Door System',
    description: '4-Panel Synchronized sliding door system: 2 outer fixed panels + 2 center sliding panels linked with synchro drive cable that glide apart simultaneously for massive opening span.',
    tracks: 2,
    systemType: 'Sliding Door',
    seriesBrand: 'Synchro Quad Series',
    defaultWidthMm: 3600,
    defaultHeightMm: 2400,
    minWidthMm: 2200,
    maxWidthMm: 6000,
    minHeightMm: 1800,
    maxHeightMm: 3200,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 50) / 4',
    shutterHeightFormula: 'H - 75',
    glassWidthFormula: 'ShutterW - 95',
    glassHeightFormula: 'ShutterH - 95',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 95,
    frameDeductionWidthMm: -50,
    frameDeductionHeightMm: 75,
    hardwareList: [
      { hardwareId: 'hw-synchro-quad-kit', itemName: 'Heavy Dual Synchro Drive Cable Mechanism', quantityPerUnit: 1, unit: 'set', pricePerUnit: 1100, notes: 'Synchronized dual direction drive' },
      { hardwareId: 'hw-soft-dampers', itemName: 'Dual Hydraulic Soft-Close Dampers', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 320, notes: 'Left and right dampers' },
      { hardwareId: 'hw-steel-roller', itemName: 'Steel Bearing Tandem Rollers (150kg)', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 210, notes: 'For center moving panels' },
      { hardwareId: 'hw-mortise-multilock', itemName: 'Multi-Point Center Mortise Lock', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 480, notes: 'Heavy duty security lock' },
      { hardwareId: 'hw-epdm-heavy', itemName: 'EPDM Acoustic & Weather Gasket', quantityPerUnit: 28, unit: 'meters', pricePerUnit: 25, notes: 'For 10mm toughened glass' }
    ],
    profileList: [
      { profileCode: 'SY-4P-01', profileName: 'Synchro Heavy 2-Track Subframe', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'SY-4P-02', profileName: 'Door Sash Vertical Stile', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'SY-4P-03', profileName: 'Center Meeting Interlock Stile', category: 'Interlock', piecesPerWindow: 2 },
      { profileCode: 'SY-4P-04', profileName: 'Flush Floor Bottom Track', category: 'Frame', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Mount outer panels as fixed datum references. Test cable sync with center doors before glass installation.',
    isDefaultPreset: true
  },
  {
    id: 'sys-synchro-telescopic-3t-door',
    name: 'SYNCHRO-TELESCOPIC 3-Panel Stacking Door System',
    description: 'Hybrid Synchro-Telescopic door system with proportional 2:1 gear ratio cable drive. Pulling the lead panel simultaneously accelerates the second panel into a synchronized 3-leaf stack.',
    tracks: 3,
    systemType: 'Sliding Door',
    seriesBrand: 'Synchro-Telescopic Hybrid',
    defaultWidthMm: 3300,
    defaultHeightMm: 2600,
    minWidthMm: 1800,
    maxWidthMm: 5400,
    minHeightMm: 1800,
    maxHeightMm: 3200,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 70) / 3',
    shutterHeightFormula: 'H - 80',
    glassWidthFormula: 'ShutterW - 100',
    glassHeightFormula: 'ShutterH - 100',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 100,
    frameDeductionWidthMm: -70,
    frameDeductionHeightMm: 80,
    hardwareList: [
      { hardwareId: 'hw-synchro-tele-drive', itemName: '2:1 Proportional Synchro Wire Cable Drive', quantityPerUnit: 1, unit: 'set', pricePerUnit: 1250, notes: 'Multi-speed proportional sync' },
      { hardwareId: 'hw-heavy-rollers', itemName: 'Heavy Tandem Stainless Steel Rollers', quantityPerUnit: 6, unit: 'pcs', pricePerUnit: 180, notes: '2 per panel' },
      { hardwareId: 'hw-tele-guides', itemName: 'Telescopic Guide Blocks & Interlock Retainers', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 130, notes: 'Smooth stack alignment' },
      { hardwareId: 'hw-lever-lock', itemName: 'Architectural Lever Mortise Lock', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 420, notes: 'Front panel security' }
    ],
    profileList: [
      { profileCode: 'ST-3T-01', profileName: '3-Track Base Header Subframe', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'ST-3T-02', profileName: 'Heavy Synchronized Sash Rail', category: 'Shutter', piecesPerWindow: 6 },
      { profileCode: 'ST-3T-03', profileName: 'Telescopic Overlap Interlock', category: 'Interlock', piecesPerWindow: 4 },
      { profileCode: 'ST-3T-04', profileName: 'Synchro Cable Enclosure Cover', category: 'Clip', piecesPerWindow: 3 }
    ],
    fitterNotes: 'Verify 2:1 pulley cable routing matches top rail schematics. Calibrate soft-dampers at full stack open position.',
    isDefaultPreset: true
  },
  {
    id: 'sys-synchro-2panel-window',
    name: 'SYNCHRO 2-Shutter Synchronized Sliding Window System',
    description: '2-Shutter Synchronized counter-sliding window system with top-track concealed sync pulley. Moving one sash counter-glides the opposite sash for effortless ventilation.',
    tracks: 2,
    systemType: 'Sliding Window',
    seriesBrand: 'Synchro Window Series',
    defaultWidthMm: 1600,
    defaultHeightMm: 1200,
    minWidthMm: 1000,
    maxWidthMm: 2400,
    minHeightMm: 600,
    maxHeightMm: 1600,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 20) / 2',
    shutterHeightFormula: 'H - 48',
    glassWidthFormula: 'ShutterW - 68',
    glassHeightFormula: 'ShutterH - 68',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 68,
    frameDeductionWidthMm: -20,
    frameDeductionHeightMm: 48,
    hardwareList: [
      { hardwareId: 'hw-win-synchro', itemName: 'Compact Synchro Window Pulley Kit', quantityPerUnit: 1, unit: 'set', pricePerUnit: 480, notes: 'Top-track sync linkage' },
      { hardwareId: 'hw-nylon-bearings', itemName: 'Precision Ball Bearing Rollers', quantityPerUnit: 4, unit: 'pcs', pricePerUnit: 36, notes: '2 per sash' },
      { hardwareId: 'hw-center-latch', itemName: 'Touch Lock Center Latch', quantityPerUnit: 1, unit: 'pcs', pricePerUnit: 95, notes: 'Center meeting latch' },
      { hardwareId: 'hw-wool-pile', itemName: 'Acoustic Wool Strip (6.5mm)', quantityPerUnit: 12, unit: 'meters', pricePerUnit: 12, notes: 'Perimeter seal' }
    ],
    profileList: [
      { profileCode: 'SY-WIN-01', profileName: 'Synchro Window Track (50mm)', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'SY-WIN-02', profileName: 'Synchronized Window Sash Rail', category: 'Shutter', piecesPerWindow: 4 },
      { profileCode: 'SY-WIN-03', profileName: 'Center Meeting Gasket Profile', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Tension small sync cable with Allen key until both window sashes travel with zero backlash.',
    isDefaultPreset: true
  },
  {
    id: 'sys-synchro-4panel-window',
    name: 'SYNCHRO 4-Shutter Bi-Parting Synchronized Window System',
    description: '4-Shutter Bi-Parting Synchronized window system: 2 outer sashes + 2 synchronized center meeting sashes that part simultaneously for wide-view kitchens and living halls.',
    tracks: 2,
    systemType: 'Sliding Window',
    seriesBrand: 'Synchro Window Quad Series',
    defaultWidthMm: 2800,
    defaultHeightMm: 1400,
    minWidthMm: 1800,
    maxWidthMm: 4000,
    minHeightMm: 800,
    maxHeightMm: 1800,
    applyToleranceDefault: true,
    shutterWidthFormula: '(W + 35) / 4',
    shutterHeightFormula: 'H - 52',
    glassWidthFormula: 'ShutterW - 72',
    glassHeightFormula: 'ShutterH - 72',
    outerFrameWidthFormula: 'W',
    outerFrameHeightFormula: 'H',
    glassDeductionConstant: 72,
    frameDeductionWidthMm: -35,
    frameDeductionHeightMm: 52,
    hardwareList: [
      { hardwareId: 'hw-quad-sync', itemName: 'Dual Direction Synchro Window Mechanism', quantityPerUnit: 1, unit: 'set', pricePerUnit: 680, notes: 'Synchronized bi-parting cable' },
      { hardwareId: 'hw-win-rollers', itemName: 'Smooth Nylon Double Bearing Rollers', quantityPerUnit: 8, unit: 'pcs', pricePerUnit: 36, notes: '2 per sash' },
      { hardwareId: 'hw-twin-latch', itemName: 'Twin Center Touch Locks', quantityPerUnit: 2, unit: 'pcs', pricePerUnit: 110, notes: 'Center meeting locks' },
      { hardwareId: 'hw-wool-pile', itemName: 'Dense Weather Stripping', quantityPerUnit: 20, unit: 'meters', pricePerUnit: 12, notes: 'Between tracks & interlocks' }
    ],
    profileList: [
      { profileCode: 'SY-W4-01', profileName: '2-Track Quad Window Subframe', category: 'Frame', piecesPerWindow: 4 },
      { profileCode: 'SY-W4-02', profileName: 'Quad Window Sash Rail', category: 'Shutter', piecesPerWindow: 8 },
      { profileCode: 'SY-W4-03', profileName: 'Center Overlap Interlock', category: 'Interlock', piecesPerWindow: 2 }
    ],
    fitterNotes: 'Ensure equal pane alignment before locking wire tensioners. Verify center latch operates with light touch.',
    isDefaultPreset: true
  }
];

// GET fabricator systems
app.get('/api/fabricator-systems', async (req, res) => {
  try {
    const rows = await db.all("SELECT json_data FROM fabricator_systems ORDER BY name");
    
    // Check if we need to sync preset systems
    if (!rows || rows.length === 0) {
      for (const sys of DEFAULT_SERVER_FABRICATOR_SYSTEMS) {
        await db.run(
          "INSERT INTO fabricator_systems (id, name, description, tracks, system_type, series_brand, json_data) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [sys.id, sys.name, sys.description || '', sys.tracks, sys.systemType, sys.seriesBrand || '', JSON.stringify(sys)]
        );
      }
      return res.json(DEFAULT_SERVER_FABRICATOR_SYSTEMS);
    }
    
    // Ensure all default preset systems exist in DB
    const existingIds = new Set(rows.map(r => {
      try { return JSON.parse(r.json_data).id; } catch { return null; }
    }).filter(Boolean));

    let needReload = false;
    for (const sys of DEFAULT_SERVER_FABRICATOR_SYSTEMS) {
      if (!existingIds.has(sys.id)) {
        await db.run(
          "INSERT INTO fabricator_systems (id, name, description, tracks, system_type, series_brand, json_data) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [sys.id, sys.name, sys.description || '', sys.tracks, sys.systemType, sys.seriesBrand || '', JSON.stringify(sys)]
        );
        needReload = true;
      }
    }

    const finalRows = needReload ? await db.all("SELECT json_data FROM fabricator_systems ORDER BY name") : rows;
    const systems = finalRows.map(r => JSON.parse(r.json_data));
    res.json(systems);
  } catch (err) {
    console.error("Failed to fetch fabricator systems:", err);
    res.status(500).json({ error: err.message });
  }
});

// POST save/update fabricator system
app.post('/api/fabricator-systems', async (req, res) => {
  try {
    const system = req.body;
    if (!system || !system.id || !system.name) {
      return res.status(400).json({ error: "Invalid fabricator system data format." });
    }

    const jsonStr = JSON.stringify(system);
    const existing = await db.all("SELECT id FROM fabricator_systems WHERE id = ?", [system.id]);

    if (existing && existing.length > 0) {
      await db.run(
        "UPDATE fabricator_systems SET name = ?, description = ?, tracks = ?, system_type = ?, series_brand = ?, json_data = ? WHERE id = ?",
        [system.name, system.description || '', system.tracks, system.systemType, system.seriesBrand || '', jsonStr, system.id]
      );
    } else {
      await db.run(
        "INSERT INTO fabricator_systems (id, name, description, tracks, system_type, series_brand, json_data) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [system.id, system.name, system.description || '', system.tracks, system.systemType, system.seriesBrand || '', jsonStr]
      );
    }

    res.json(system);
  } catch (err) {
    console.error("Failed to save fabricator system:", err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE fabricator system
app.delete('/api/fabricator-systems/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await db.run("DELETE FROM fabricator_systems WHERE id = ?", [id]);
    res.json({ success: true });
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

// ----------------------------------------------------
// BACKUP & CLOUD-SYNC SYSTEM
// ----------------------------------------------------

function createBackupFile(customReason = '') {
  try {
    const backupsDir = join(dbDir, 'backups');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }
    
    if (!fs.existsSync(dbFile)) {
      console.warn("[Backup] Database file not found on disk:", dbFile);
      return null;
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
    console.log(`[Backup] Local backup created: ${backupName} ${customReason ? `(${customReason})` : ''}`);

    // Auto-prune old backups (keep maximum 30 latest backups)
    try {
      const files = fs.readdirSync(backupsDir)
        .filter(f => f.startsWith('database_backup_') && f.endsWith('.db'))
        .map(f => ({ name: f, time: fs.statSync(join(backupsDir, f)).mtime.getTime() }))
        .sort((a, b) => b.time - a.time);

      if (files.length > 30) {
        const toDelete = files.slice(30);
        for (const file of toDelete) {
          try {
            fs.unlinkSync(join(backupsDir, file.name));
            console.log(`[Backup] Pruned older backup: ${file.name}`);
          } catch (e) {}
        }
      }
    } catch (pruneErr) {
      console.warn("[Backup] Pruning warning:", pruneErr.message);
    }

    return { backup_file: backupFile, name: backupName };
  } catch (err) {
    console.error("[Backup] Backup creation failed:", err);
    throw err;
  }
}

// Automatic scheduled backup every 6 hours
setInterval(() => {
  try {
    createBackupFile('Automatic 6-Hour Interval');
  } catch (e) {
    console.warn('[Auto-Backup] Interval error:', e.message);
  }
}, 6 * 60 * 60 * 1000);

// POST Create Backup
app.post('/api/database/backup', async (req, res) => {
  try {
    const result = createBackupFile('Manual User Request');
    if (!result) {
      return res.status(500).json({ error: "Failed to create backup: database file missing" });
    }
    res.json({ success: true, ...result });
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

// GET Download specific Backup file
app.get('/api/database/backups/:name/download', (req, res) => {
  const { name } = req.params;
  const backupsDir = join(dbDir, 'backups');
  const backupPath = join(backupsDir, name);
  if (!fs.existsSync(backupPath)) {
    return res.status(404).json({ error: "Backup file not found." });
  }
  res.download(backupPath, name);
});

// DELETE specific Backup file
app.delete('/api/database/backups/:name', (req, res) => {
  const { name } = req.params;
  const backupsDir = join(dbDir, 'backups');
  const backupPath = join(backupsDir, name);
  try {
    if (fs.existsSync(backupPath)) {
      fs.unlinkSync(backupPath);
      return res.json({ success: true, deleted: name });
    }
    res.status(404).json({ error: "Backup file not found." });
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
    
    // Safety snapshot of current database before restoring
    createBackupFile('Pre-Restore Safety Snapshot');

    // Close active connection
    localDb.close();
    
    // Overwrite current database with backup
    fs.copyFileSync(backupPath, dbFile);
    
    // Reconnect
    localDb = new DuckDbAdapter(dbFile);
    
    // Re-verify schema
    await initDatabase();
    
    res.json({ success: true });
  } catch (err) {
    console.error("Failed to restore backup:", err);
    res.status(500).json({ error: err.message });
  }
});

// POST Bi-directional Cloud & Local Sync
app.post('/api/database/sync', async (req, res) => {
  try {
    if (!tursoDb.connected) {
      return res.json({
        success: true,
        cloudConnected: false,
        message: 'Turso Cloud DB is not connected. Local SQLite database is active and saving all data locally.'
      });
    }

    let syncedCount = 0;
    const tables = [
      'window_types',
      'hardware_inventory',
      'window_hardware_mapping',
      'window_assembly_steps',
      'inventory_transactions',
      'profile_series',
      'fabricator_systems',
      'users'
    ];

    for (const table of tables) {
      try {
        const localRows = await localDb.all(`SELECT * FROM ${table}`);
        const tursoRows = await tursoDb.all(`SELECT * FROM ${table}`);

        const localMap = new Map(localRows.map(r => [r.id, r]));
        const tursoMap = new Map(tursoRows.map(r => [r.id, r]));

        // Sync local to Turso
        for (const [id, row] of localMap.entries()) {
          if (!tursoMap.has(id)) {
            const cols = Object.keys(row);
            const placeholders = cols.map(() => '?').join(', ');
            const values = cols.map(c => row[c]);
            await tursoDb.run(`INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`, values);
            syncedCount++;
          }
        }

        // Sync Turso to local
        for (const [id, row] of tursoMap.entries()) {
          if (!localMap.has(id)) {
            const cols = Object.keys(row);
            const placeholders = cols.map(() => '?').join(', ');
            const values = cols.map(c => row[c]);
            await localDb.run(`INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`, values);
            syncedCount++;
          }
        }
      } catch (tableErr) {
        console.warn(`[Sync Warning on ${table}]:`, tableErr.message);
      }
    }

    res.json({
      success: true,
      cloudConnected: true,
      syncedRecords: syncedCount,
      message: `Sync complete. ${syncedCount} missing records synchronized between Local SQLite and Turso Cloud.`
    });
  } catch (err) {
    console.error("Database sync failed:", err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(port, () => {
  console.log(`DuckDB local server listening at http://localhost:${port}`);
  // Initial startup backup if needed
  try {
    const backupsDir = join(dbDir, 'backups');
    const existingBackups = fs.existsSync(backupsDir) ? fs.readdirSync(backupsDir).filter(f => f.endsWith('.db')) : [];
    if (existingBackups.length === 0) {
      createBackupFile('Initial Server Startup');
    }
  } catch (e) {}
});
