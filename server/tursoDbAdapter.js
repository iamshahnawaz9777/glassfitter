import { createClient } from '@libsql/client';

export class TursoDbAdapter {
  constructor(url, authToken) {
    this.url = url;
    this.authToken = authToken;
    this.connected = false;

    if (!url || !authToken) {
      console.warn("Turso credentials missing. Cloud sync disabled.");
      return;
    }

    try {
      // Normalize turso:// URL scheme to libsql:// if needed for @libsql/client
      const normalizedUrl = url.replace(/^turso:\/\//i, 'libsql://');
      this.client = createClient({
        url: normalizedUrl,
        authToken: authToken
      });
      this.connected = true;
      console.log(`[Turso Cloud DB] Connected successfully to: ${normalizedUrl}`);
    } catch (err) {
      console.error("[Turso Cloud DB] Initialization error:", err);
      this.connected = false;
    }
  }

  async run(sql, params = []) {
    if (!this.connected || !this.client) return null;
    try {
      return await this.client.execute({ sql, args: params });
    } catch (err) {
      console.error("[Turso Cloud DB] Execute error:", err.message);
      throw err;
    }
  }

  async all(sql, params = []) {
    if (!this.connected || !this.client) return [];
    try {
      const res = await this.client.execute({ sql, args: params });
      return res.rows || [];
    } catch (err) {
      console.error("[Turso Cloud DB] Query error:", err.message);
      return [];
    }
  }

  async get(sql, params = []) {
    const rows = await this.all(sql, params);
    return rows && rows.length > 0 ? rows[0] : null;
  }
}
