/* global process */

import express from 'express'
import cors from 'cors'
import { promises as fs } from 'fs'
import path from 'path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3001

const storePath = path.join(__dirname, 'data', 'store.json')
const dbPath = path.join(__dirname, 'data', 'pdv.sqlite')
const productsSeedPath = path.join(__dirname, '..', 'src', 'data', 'products.json')

const database = new DatabaseSync(dbPath)

database.exec(`
  CREATE TABLE IF NOT EXISTS products (
    code TEXT PRIMARY KEY,
    payload TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS comandas (
    code TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    open_at TEXT,
    used_at TEXT,
    source TEXT
  );

  CREATE TABLE IF NOT EXISTS orders_store (
    comanda TEXT PRIMARY KEY,
    payload TEXT NOT NULL
  );
`)

app.use(cors())
app.use(express.json({ limit: '1mb' }))

const createComandasBatch = () =>
  Array.from({ length: 200 }, (_, index) => ({
    code: String(index + 1).padStart(2, '0'),
    status: 'Livre',
    openAt: '',
    usedAt: '',
    source: '',
  }))

const toFiscalProduct = (item) => ({
  code: item.code,
  name: item.name,
  price: Number(item.price),
  categoria: item.categoria || '',
  grupo: item.grupo || '',
  subGrupo: item.subGrupo || '',
  unidade: item.unidade || 'UN',
  tipoProduto: item.tipoProduto || 'Mercadoria para revenda',
  tipoProdutoFiscal: item.tipoProdutoFiscal || 'Sem substituicao tributaria',
  ncm: item.ncm || '',
  cest: item.cest || '',
  exTipi: item.exTipi || '',
  cfop: item.cfop || '5102',
  origem: item.origem || '0 - Nacional',
  cstCsosn: item.cstCsosn || 'CST 00',
  tributacaoSat: item.tributacaoSat || 'Tributada integralmente',
  cstIcms: item.cstIcms || '00',
  baseIcms: Number(item.baseIcms ?? 100),
  reducaoBc: Number(item.reducaoBc ?? 0),
  aliqIcms: Number(item.aliqIcms ?? 12),
  aliqIpi: Number(item.aliqIpi ?? 0),
  cstPis: item.cstPis || '01',
  aliqPis: Number(item.aliqPis ?? 1.65),
  cstCofins: item.cstCofins || '01',
  aliqCofins: Number(item.aliqCofins ?? 7.6),
  baixaEstoque: item.baixaEstoque || 'Sim',
  ibptFederalImportada: Number(item.ibptFederalImportada ?? 0),
  ibptFederalNacional: Number(item.ibptFederalNacional ?? 0),
  ibptMunicipal: Number(item.ibptMunicipal ?? 0),
  ibptEstadual: Number(item.ibptEstadual ?? 0),
  ibptCodigo: item.ibptCodigo || '',
  ibptFonte: item.ibptFonte || 'IBPT',
})

async function createDefaultState() {
  const rawProducts = await fs.readFile(productsSeedPath, 'utf8')
  const parsedProducts = JSON.parse(rawProducts)

  return {
    products: parsedProducts.map(toFiscalProduct),
    comandas: createComandasBatch(),
    orders: {},
  }
}

function getCounts() {
  const productsCount = database.prepare('SELECT COUNT(*) as count FROM products').get().count
  const comandasCount = database.prepare('SELECT COUNT(*) as count FROM comandas').get().count

  return {
    productsCount,
    comandasCount,
  }
}

function readStateFromDatabase() {
  const products = database
    .prepare('SELECT payload FROM products ORDER BY code')
    .all()
    .map((row) => toFiscalProduct(JSON.parse(row.payload)))

  const comandas = database
    .prepare('SELECT code, status, open_at, used_at, source FROM comandas ORDER BY code')
    .all()
    .map((row) => ({
      code: row.code,
      status: row.status,
      openAt: row.open_at || '',
      usedAt: row.used_at || '',
      source: row.source || '',
    }))

  const orders = database
    .prepare('SELECT comanda, payload FROM orders_store ORDER BY comanda')
    .all()
    .reduce((acc, row) => {
      acc[row.comanda] = JSON.parse(row.payload)
      return acc
    }, {})

  return {
    products,
    comandas,
    orders,
  }
}

function writeStateToDatabase(nextState) {
  const clearProducts = database.prepare('DELETE FROM products')
  const clearComandas = database.prepare('DELETE FROM comandas')
  const clearOrders = database.prepare('DELETE FROM orders_store')
  const insertProduct = database.prepare('INSERT INTO products (code, payload) VALUES (?, ?)')
  const insertComanda = database.prepare(
    'INSERT INTO comandas (code, status, open_at, used_at, source) VALUES (?, ?, ?, ?, ?)',
  )
  const insertOrder = database.prepare('INSERT INTO orders_store (comanda, payload) VALUES (?, ?)')

  const transaction = database.transaction(() => {
    clearProducts.run()
    clearComandas.run()
    clearOrders.run()

    nextState.products.forEach((product) => {
      const normalized = toFiscalProduct(product)
      insertProduct.run(normalized.code, JSON.stringify(normalized))
    })

    nextState.comandas.forEach((comanda) => {
      insertComanda.run(
        comanda.code,
        comanda.status,
        comanda.openAt || '',
        comanda.usedAt || '',
        comanda.source || '',
      )
    })

    Object.entries(nextState.orders || {}).forEach(([comanda, order]) => {
      insertOrder.run(comanda, JSON.stringify(order))
    })
  })

  transaction()
}

async function bootstrapDatabase() {
  const counts = getCounts()
  if (counts.comandasCount > 0) {
    return
  }

  try {
    const rawLegacy = await fs.readFile(storePath, 'utf8')
    const parsedLegacy = JSON.parse(rawLegacy)

    if (Array.isArray(parsedLegacy.products) && Array.isArray(parsedLegacy.comandas)) {
      writeStateToDatabase({
        products: parsedLegacy.products.map(toFiscalProduct),
        comandas: parsedLegacy.comandas,
        orders: parsedLegacy.orders && typeof parsedLegacy.orders === 'object' ? parsedLegacy.orders : {},
      })
      return
    }
  } catch {
    // Ignora legado inexistente ou invalido.
  }

  const initialState = await createDefaultState()
  writeStateToDatabase(initialState)
}

async function readStore() {
  await bootstrapDatabase()
  return readStateFromDatabase()
}

async function writeStore(nextState) {
  await bootstrapDatabase()
  writeStateToDatabase(nextState)
}

app.get('/api/health', (_, res) => {
  res.json({ ok: true, service: 'alegre-pdv-api' })
})

app.get('/api/state', async (_, res) => {
  try {
    const state = await readStore()
    res.json(state)
  } catch {
    res.status(500).json({ error: 'Failed to load state' })
  }
})

app.put('/api/state', async (req, res) => {
  try {
    const body = req.body || {}

    if (!Array.isArray(body.products) || !Array.isArray(body.comandas)) {
      res.status(400).json({ error: 'Invalid payload schema' })
      return
    }

    const nextState = {
      products: body.products.map(toFiscalProduct),
      comandas: body.comandas,
      orders: body.orders && typeof body.orders === 'object' ? body.orders : {},
    }

    await writeStore(nextState)
    res.json({ ok: true })
  } catch {
    res.status(500).json({ error: 'Failed to save state' })
  }
})

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`)
})
