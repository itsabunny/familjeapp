const express = require('express');
const initSqlJs = require('sql.js');
const fs = require('node:fs');
const cors = require('cors');
const path = require('node:path');

const app = express();
const DB_PATH = 'familjeapp.db';

let db;

async function initDatabase() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      day INTEGER NOT NULL,
      recurrence TEXT NOT NULL,
      participants TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS medicines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      person INTEGER NOT NULL,
      frequency TEXT NOT NULL,
      times TEXT,
      taken TEXT DEFAULT '[]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS shopping_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      quantity TEXT,
      checked INTEGER DEFAULT 0,
      archived INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  saveDatabase();
}

function saveDatabase() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

app.get('/api/activities', (req, res) => {
  const stmt = db.prepare('SELECT * FROM activities ORDER BY day, start_time');
  const activities = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    activities.push({
      ...row,
      participants: JSON.parse(row.participants)
    });
  }
  stmt.free();
  res.json(activities);
});

app.post('/api/activities', (req, res) => {
  const { name, start_time, end_time, day, recurrence, participants } = req.body;
  db.run('INSERT INTO activities (name, start_time, end_time, day, recurrence, participants) VALUES (?, ?, ?, ?, ?, ?)',
    [name, start_time, end_time, day, recurrence, JSON.stringify(participants)]);
  const result = db.exec('SELECT last_insert_rowid() as id');
  saveDatabase();
  res.json({ id: result[0].values[0][0] });
});

app.delete('/api/activities/:id', (req, res) => {
  db.run('DELETE FROM activities WHERE id = ?', [req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

app.get('/api/medicines', (req, res) => {
  const stmt = db.prepare('SELECT * FROM medicines ORDER BY person, name');
  const medicines = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    medicines.push({
      ...row,
      taken: JSON.parse(row.taken)
    });
  }
  stmt.free();
  res.json(medicines);
});

app.post('/api/medicines', (req, res) => {
  const { name, person, frequency, times } = req.body;
  db.run('INSERT INTO medicines (name, person, frequency, times) VALUES (?, ?, ?, ?)',
    [name, person, frequency, times]);
  const result = db.exec('SELECT last_insert_rowid() as id');
  saveDatabase();
  res.json({ id: result[0].values[0][0] });
});

app.put('/api/medicines/:id/toggle-dose', (req, res) => {
  const { doseIndex } = req.body;
  const stmt = db.prepare('SELECT taken FROM medicines WHERE id = ?');
  stmt.bind([Number.parseInt(req.params.id)]);
  stmt.step();
  const row = stmt.getAsObject();
  stmt.free();

  const taken = JSON.parse(row.taken);
  taken[doseIndex] = !taken[doseIndex];

  db.run('UPDATE medicines SET taken = ? WHERE id = ?', [JSON.stringify(taken), req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

app.delete('/api/medicines/:id', (req, res) => {
  db.run('DELETE FROM medicines WHERE id = ?', [req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

app.get('/api/shopping', (req, res) => {
  const stmt = db.prepare('SELECT * FROM shopping_items WHERE archived = 0 ORDER BY checked, created_at DESC');
  const items = [];
  while (stmt.step()) {
    items.push(stmt.getAsObject());
  }
  stmt.free();
  res.json(items);
});

app.get('/api/shopping/suggestions', (req, res) => {
  const stmt = db.prepare('SELECT DISTINCT name FROM shopping_items ORDER BY name');
  const suggestions = [];
  while (stmt.step()) {
    suggestions.push(stmt.getAsObject().name);
  }
  stmt.free();
  res.json(suggestions);
});

app.post('/api/shopping', (req, res) => {
  const { name, quantity } = req.body;
  db.run('INSERT INTO shopping_items (name, quantity) VALUES (?, ?)', [name, quantity]);
  const result = db.exec('SELECT last_insert_rowid() as id');
  saveDatabase();
  res.json({ id: result[0].values[0][0] });
});

app.put('/api/shopping/:id/toggle', (req, res) => {
  const stmt = db.prepare('SELECT checked FROM shopping_items WHERE id = ?');
  stmt.bind([Number.parseInt(req.params.id)]);
  stmt.step();
  const row = stmt.getAsObject();
  stmt.free();

  db.run('UPDATE shopping_items SET checked = ? WHERE id = ?', [row.checked ? 0 : 1, req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

app.delete('/api/shopping/:id', (req, res) => {
  db.run('UPDATE shopping_items SET archived = 1 WHERE id = ?', [req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

const PORT = process.env.PORT || 3000;

(async () => {
  await initDatabase();
  app.listen(PORT, () => {
    console.log(`Server körs på port ${PORT}`);
  });
})();
