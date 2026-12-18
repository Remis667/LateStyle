import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
export function database() {
  mkdirSync(".data", { recursive: true });
  const db = new DatabaseSync(".data/accounts.db");
  db.exec(`PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT NOT NULL,digest BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,email TEXT REFERENCES users(email) ON DELETE CASCADE,created INTEGER);
 CREATE TABLE IF NOT EXISTS discord_profiles(account TEXT PRIMARY KEY,name TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY,count INTEGER,reset INTEGER);`);
  return db;
}
