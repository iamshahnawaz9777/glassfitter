import { DatabaseSync } from 'node:sqlite';

export class DuckDbAdapter {
  constructor(dbPath) {
    // Replace extension to .db for SQLite standard
    const sqlitePath = dbPath.replace(/\.duckdb$/, '.db');
    this.db = new DatabaseSync(sqlitePath);
  }

  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      try {
        const stmt = this.db.prepare(sql);
        stmt.run(...params);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      try {
        const stmt = this.db.prepare(sql);
        const rows = stmt.all(...params);
        resolve(rows || []);
      } catch (err) {
        reject(err);
      }
    });
  }

  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      try {
        const stmt = this.db.prepare(sql);
        const rows = stmt.all(...params);
        resolve(rows && rows.length > 0 ? rows[0] : null);
      } catch (err) {
        reject(err);
      }
    });
  }

  close() {
    try {
      this.db.close();
      console.log("Database connection closed.");
    } catch (err) {
      console.warn("Failed to close database:", err);
    }
  }
}
