const express = require('express');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync('faparcampo.db');
db.exec(`CREATE TABLE IF NOT EXISTS pontos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL, cobertura TEXT NOT NULL, observacao TEXT,
  latitude REAL NOT NULL, longitude REAL NOT NULL,
  foto TEXT, fapar REAL, criado_em TEXT DEFAULT CURRENT_TIMESTAMP)`);

const app = express();
app.use(express.json());

const campos = b => [b.nome, b.cobertura, b.observacao ?? '', b.latitude, b.longitude, b.foto ?? null];
const valido = b => b.nome && b.cobertura && Number.isFinite(b.latitude) && Number.isFinite(b.longitude);
const buscar = id => db.prepare('SELECT * FROM pontos WHERE id = ?').get(id);

// Listagem, com filtros opcionais
app.get('/pontos', (req, res) => {
  const { nome, cobertura, faparMin } = req.query;
  const onde = [], args = [];
  if (nome) { onde.push('nome LIKE ?'); args.push(`%${nome}%`); }
  if (cobertura) { onde.push('cobertura = ?'); args.push(cobertura); }
  if (faparMin) { onde.push('fapar >= ?'); args.push(Number(String(faparMin).replace(',', '.'))); }
  const where = onde.length ? `WHERE ${onde.join(' AND ')}` : '';
  res.json(db.prepare(`SELECT * FROM pontos ${where} ORDER BY id DESC`).all(...args));
});

// Cadastro
app.post('/pontos', (req, res) => {
  if (!valido(req.body)) return res.status(400).json({ erro: 'Informe nome, cobertura e coordenadas.' });
  const r = db.prepare('INSERT INTO pontos (nome,cobertura,observacao,latitude,longitude,foto) VALUES (?,?,?,?,?,?)')
    .run(...campos(req.body));
  res.status(201).json(buscar(r.lastInsertRowid));
});

// Atualização (se as coordenadas mudarem, o FAPAR antigo é descartado)
app.put('/pontos/:id', (req, res) => {
  const antigo = buscar(req.params.id);
  if (!antigo) return res.status(404).json({ erro: 'Ponto não encontrado.' });
  if (!valido(req.body)) return res.status(400).json({ erro: 'Dados incompletos.' });
  const mudou = antigo.latitude !== req.body.latitude || antigo.longitude !== req.body.longitude;
  db.prepare('UPDATE pontos SET nome=?,cobertura=?,observacao=?,latitude=?,longitude=?,foto=?,fapar=? WHERE id=?')
    .run(...campos(req.body), mudou ? null : antigo.fapar, antigo.id);
  res.json(buscar(antigo.id));
});

// API externa: FAPAR do MODIS (MCD15A2H) no ORNL DAAC
app.get('/pontos/:id/fapar', async (req, res) => {
  const p = buscar(req.params.id);
  if (!p) return res.status(404).json({ erro: 'Ponto não encontrado.' });
  const url = 'https://modis.ornl.gov/rst/api/v1/MCD15A2H/subset?' + new URLSearchParams({
    latitude: p.latitude, longitude: p.longitude, band: 'Fpar_500m',
    startDate: 'A2025145', endDate: 'A2025217', kmAboveBelow: 0, kmLeftRight: 0,
  });
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const { subset } = await r.json();
    // valores acima de 100 são códigos de preenchimento; escala 0,01
    const serie = subset.filter(s => s.data[0] >= 0 && s.data[0] <= 100)
      .map(s => ({ data: s.calendar_date, fapar: s.data[0] / 100 }));
    if (!serie.length) return res.status(404).json({ erro: 'Sem FAPAR válido neste local.' });
    const media = serie.reduce((t, s) => t + s.fapar, 0) / serie.length;
    db.prepare('UPDATE pontos SET fapar=? WHERE id=?').run(media, p.id);
    res.json({ media, serie });
  } catch (e) {
    console.error(e);
    res.status(502).json({ erro: 'Não foi possível consultar o satélite. Tente de novo.' });
  }
});

app.listen(3000, () => console.log('API em http://localhost:3000'));
