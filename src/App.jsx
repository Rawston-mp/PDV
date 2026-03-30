import { useEffect, useMemo, useState } from 'react'
import './App.css'
import productsData from './data/products.json'
import JsBarcode from 'jsbarcode'
import { loadPersistedState, savePersistedState } from './services/persistence'

const caixaModules = [
  'Efetuar Venda',
  'Clientes',
  'Produtos',
  'Comandas',
  'Pagamento',
  'Cancelar Item',
  'Fechamento Caixa',
  'Sangria',
  'Suprimento',
  'Relatório Diário',
  'Consulta Preços',
]

const users = ['Atendente', 'Gerente', 'Admin']

const caixaViews = [
  { id: 'venda', label: 'Efetuar Venda' },
  { id: 'painel', label: 'Painel Caixa' },
  { id: 'produtos', label: 'Produtos' },
  { id: 'comandas', label: 'Comandas' },
]

const productTabs = [
  { id: 'produto', label: 'Produto' },
  { id: 'fiscal', label: 'Fiscal' },
  { id: 'preco', label: 'Preco' },
  { id: 'estoque', label: 'Estoque' },
]

const comandaStatus = {
  LIVRE: 'Livre',
  ABERTA: 'Aberta',
  UTILIZADA: 'Utilizada',
}

const comandaFilters = [
  { id: 'todas', label: 'Todas' },
  { id: 'livre', label: 'Livre' },
  { id: 'aberta', label: 'Aberta' },
  { id: 'utilizada', label: 'Utilizada' },
]

const shifts = [
  { id: 'manha', label: 'Manhã' },
  { id: 'almoco', label: 'Almoço' },
  { id: 'jantar', label: 'Jantar' },
]

const fiscalOrigins = [
  '0 - Nacional',
  '1 - Estrangeira importação direta',
  '2 - Estrangeira adquirida no mercado interno',
]

const cstCsosnOptions = [
  'CST 00',
  'CST 10',
  'CST 20',
  'CST 40',
  'CST 60',
  'CSOSN 102',
  'CSOSN 500',
]

const cfopOptions = [
  { code: '5102', label: '5102 - Venda de mercadoria adquirida ou recebida de terceiros' },
  { code: '5405', label: '5405 - Venda de mercadoria com ST anteriormente retida' },
  { code: '5101', label: '5101 - Venda de producao com base de calculo reduzida' },
]

const tipoProdutoOptions = [
  'Mercadoria para revenda',
  'Produto proprio',
  'Bebida',
  'Sobremesa',
  'Servico interno',
]

const tipoProdutoFiscalOptions = [
  'Sem substituicao tributaria',
  'Com substituicao tributaria',
  'Monofasico',
  'Isento',
]

const tributacaoSatOptions = [
  'Tributada integralmente',
  'Tributada com ST',
  'Tributada com BC reduzida',
  'Isenta',
]

const cstIcmsOptions = ['00', '10', '20', '40', '41', '60']
const cstPisCofinsOptions = ['01', '04', '06', '07', '49']

const emptyProductForm = {
  code: '',
  name: '',
  price: '',
  categoria: '',
  grupo: '',
  subGrupo: '',
  unidade: 'UN',
  tipoProduto: tipoProdutoOptions[0],
  tipoProdutoFiscal: tipoProdutoFiscalOptions[0],
  ncm: '',
  cest: '',
  exTipi: '',
  cfop: '5102',
  origem: fiscalOrigins[0],
  cstCsosn: cstCsosnOptions[0],
  tributacaoSat: tributacaoSatOptions[0],
  cstIcms: cstIcmsOptions[0],
  baseIcms: '100',
  reducaoBc: '0',
  aliqIcms: '12',
  aliqIpi: '0',
  cstPis: cstPisCofinsOptions[0],
  aliqPis: '1.65',
  cstCofins: cstPisCofinsOptions[0],
  aliqCofins: '7.60',
  baixaEstoque: 'Sim',
  ibptFederalImportada: '0',
  ibptFederalNacional: '0',
  ibptMunicipal: '0',
  ibptEstadual: '0',
  ibptCodigo: '',
  ibptFonte: 'IBPT',
}

const defaultPricePerKgByShift = {
  manha: 72.9,
  almoco: 79.9,
  jantar: 86.9,
}

const formatCurrency = (value) =>
  value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })

const parseNumericInput = (value) => {
  if (typeof value === 'number') return value
  const normalized = String(value || '').trim().replace(',', '.')
  return Number(normalized)
}

const generateRandomProductCode = (productsList) => {
  let attempts = 0

  while (attempts < 100) {
    const candidate = String(Math.floor(10000000 + Math.random() * 90000000))
    const exists = productsList.some((item) => item.code === candidate)
    if (!exists) return candidate
    attempts += 1
  }

  return `${Date.now()}`.slice(-8)
}

const normalizeText = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const textHasAny = (value, terms) => {
  const normalizedValue = normalizeText(value)
  return terms.some((term) => normalizedValue.includes(normalizeText(term)))
}

const formatComandaCode = (rawCode) => {
  const digits = String(rawCode).replace(/\D/g, '')
  if (!digits) return ''

  const parsed = Number(digits)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 200) return ''

  return String(parsed).padStart(2, '0')
}

const createComandasBatch = () =>
  Array.from({ length: 200 }, (_, index) => ({
    code: String(index + 1).padStart(2, '0'),
    status: comandaStatus.LIVRE,
    openAt: '',
    usedAt: '',
    source: '',
  }))

const createEmptyComandaOrder = (comanda = '') => ({
  comanda,
  items: [],
  status: 'aberta',
  paymentMethod: '',
  paymentNote: '',
  receivedAmount: '',
  changeAmount: 0,
  totalAtClose: 0,
  closedAt: '',
  closedAtIso: '',
})

const paymentMethods = [
  'Dinheiro',
  'Pix',
  'Cartao debito',
  'Cartao credito',
  'Voucher',
]

const normalizeOrder = (comanda, order) => ({
  ...createEmptyComandaOrder(comanda),
  ...(order || {}),
  comanda,
  items: Array.isArray(order?.items) ? order.items : [],
})

const createHistoryFilters = () => ({
  startDate: '',
  endDate: '',
  paymentMethod: 'todas',
  comanda: '',
})

const toDateInputValue = (date) => {
  const timezoneOffset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 10)
}

const getOrderClosedAtDate = (order) => {
  if (order.closedAtIso) {
    const parsedIso = new Date(order.closedAtIso)
    if (!Number.isNaN(parsedIso.getTime())) return parsedIso
  }

  if (order.closedAt) {
    const [datePart, timePart = '00:00:00'] = order.closedAt.split(', ')
    const [day, month, year] = (datePart || '').split('/')

    if (day && month && year) {
      const parsedLocal = new Date(`${year}-${month}-${day}T${timePart}`)
      if (!Number.isNaN(parsedLocal.getTime())) return parsedLocal
    }
  }

  return null
}

function BalancePanel({
  station,
  onScan,
  scanHistory,
  activeComanda,
  onReadComanda,
  onReadProduct,
  onClearComanda,
  currentWeight,
  onWeightChange,
  order,
  currentPricePerKg,
}) {
  const [comandaCode, setComandaCode] = useState('')
  const [productCode, setProductCode] = useState('')
  const [warning, setWarning] = useState('')
  const [notice, setNotice] = useState('')

  const canReadProduct = activeComanda.trim().length > 0

  const handleScan = (type, value, clearInput) => {
    const normalized = value.trim()
    if (!normalized) return

    if (type === 'Produto' && !canReadProduct) {
      setWarning('Leia primeiro a comanda para liberar a leitura de produto.')
      setNotice('')
      return
    }

    if (type === 'Comanda') {
      const result = onReadComanda(station, normalized)
      if (!result.ok) {
        setWarning(result.message)
        setNotice('')
        return
      }

      setWarning('')
      setNotice(result.message)
      onScan(station, type, normalized)
      clearInput('')
      return
    }

    if (type === 'Produto') {
      const result = onReadProduct(station, normalized)
      if (!result.ok) {
        setWarning(result.message)
        setNotice('')
        return
      }

      setWarning('')
      setNotice(result.message)
      onScan(station, type, normalized)
      clearInput('')
      return
    }

    setWarning('')
    setNotice('')
  }

  const orderTotal = useMemo(
    () => order.items.reduce((acc, item) => acc + item.total, 0),
    [order.items],
  )

  return (
    <article className="balance-card" aria-label={`Balança ${station}`}>
      <header className="balance-head">
        <h3>Balança {station}</h3>
        <p>2 leitores: comanda + produto</p>
      </header>

      <div className="scanner-grid">
        <p className={canReadProduct ? 'gate-ok' : 'gate-warn'}>
          {canReadProduct
            ? `Comanda ativa na balança ${station}: ${activeComanda}`
            : `Balança ${station} sem comanda ativa.`}
        </p>

        <label>
          Peso atual na balança (kg)
          <input
            type="number"
            min="0"
            step="0.001"
            value={currentWeight}
            onChange={(event) => onWeightChange(station, event.target.value)}
            placeholder="Ex.: 0.650"
          />
        </label>

        <p className="weight-tip">
          Ao ler a comanda, o peso atual é transferido automaticamente como item de buffet por quilo ({formatCurrency(currentPricePerKg)}/kg).
        </p>

        <label>
          Leitor 1 - Comanda
          <input
            value={comandaCode}
            onChange={(event) => setComandaCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleScan('Comanda', comandaCode, setComandaCode)
              }
            }}
            placeholder="Leia ou digite código da comanda"
          />
        </label>

        <button type="button" className="ghost-action" onClick={() => onClearComanda(station)}>
          Encerrar Comanda da Balança {station}
        </button>

        <label>
          Leitor 2 - Produto
          <input
            value={productCode}
            onChange={(event) => setProductCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleScan('Produto', productCode, setProductCode)
              }
            }}
            disabled={!canReadProduct}
            placeholder="Leia ou digite código do produto"
          />
        </label>

        {notice ? <p className="gate-ok">{notice}</p> : null}
        {warning ? <p className="gate-warn">{warning}</p> : null}
      </div>

      <section className="order-box" aria-label={`Itens da comanda na balança ${station}`}>
        <h4>Itens da Comanda {activeComanda || '-'}</h4>
        <ul>
          {order.items.length === 0 ? <li>Nenhum item adicionado</li> : null}
          {order.items.map((item) => (
            <li key={item.id}>
              <span>{item.description}</span>
              <strong>{formatCurrency(item.total)}</strong>
            </li>
          ))}
        </ul>
        <p className="order-total">Total: {formatCurrency(orderTotal)}</p>
      </section>

      <ul className="scan-history" aria-label={`Últimas leituras da balança ${station}`}>
        {scanHistory.length === 0 ? <li>Nenhuma leitura ainda</li> : null}
        {scanHistory.map((item) => (
          <li key={item.id}>
            <span>{item.type}</span>
            <strong>{item.code}</strong>
            <time>{item.time}</time>
          </li>
        ))}
      </ul>
    </article>
  )
}

function App() {
  const [activeUser, setActiveUser] = useState('Atendente')
  const [activeModule, setActiveModule] = useState('caixa')
  const [activeCaixaView, setActiveCaixaView] = useState('painel')
  const [activeProductTab, setActiveProductTab] = useState('produto')
  const [activeBalance, setActiveBalance] = useState('A')
  const [comandas, setComandas] = useState(createComandasBatch)
  const [comandaFilter, setComandaFilter] = useState('todas')
  const [comandaSearch, setComandaSearch] = useState('')
  const [historyFilters, setHistoryFilters] = useState(() => createHistoryFilters())
  const [historyExpanded, setHistoryExpanded] = useState(false)
  const [comandaFeedback, setComandaFeedback] = useState('')
  const [showLabelsSheet, setShowLabelsSheet] = useState(false)
  const [persistReady, setPersistReady] = useState(false)
  const [persistNotice, setPersistNotice] = useState('')
  const [products, setProducts] = useState(
    productsData.map((item) => ({
      ...item,
      categoria: item.categoria || '',
      grupo: item.grupo || '',
      subGrupo: item.subGrupo || '',
      unidade: 'UN',
      tipoProduto: item.tipoProduto || tipoProdutoOptions[0],
      tipoProdutoFiscal: item.tipoProdutoFiscal || tipoProdutoFiscalOptions[0],
      ncm: '',
      cest: '',
      exTipi: '',
      cfop: '5102',
      origem: fiscalOrigins[0],
      cstCsosn: cstCsosnOptions[0],
      tributacaoSat: tributacaoSatOptions[0],
      cstIcms: cstIcmsOptions[0],
      baseIcms: 100,
      reducaoBc: 0,
      aliqIcms: 12,
      aliqIpi: 0,
      cstPis: cstPisCofinsOptions[0],
      aliqPis: 1.65,
      cstCofins: cstPisCofinsOptions[0],
      aliqCofins: 7.6,
      baixaEstoque: 'Sim',
      ibptFederalImportada: 0,
      ibptFederalNacional: 0,
      ibptMunicipal: 0,
      ibptEstadual: 0,
      ibptCodigo: '',
      ibptFonte: 'IBPT',
    })),
  )
  const [editingProductCode, setEditingProductCode] = useState('')
  const [productForm, setProductForm] = useState(emptyProductForm)
  const [productFeedback, setProductFeedback] = useState('')
  const [clock, setClock] = useState(new Date())
  const [scans, setScans] = useState({ A: [], B: [] })
  const [balanceComandas, setBalanceComandas] = useState({ A: '', B: '' })
  const [balanceWeights, setBalanceWeights] = useState({ A: '0.000', B: '0.000' })
  const [balanceOrders, setBalanceOrders] = useState({
    A: { comanda: '', items: [] },
    B: { comanda: '', items: [] },
  })
  const [comandaOrders, setComandaOrders] = useState({})
  const [activeShift, setActiveShift] = useState('almoco')
  const [pricePerKgByShift, setPricePerKgByShift] = useState(defaultPricePerKgByShift)
  const [caixaComandaInput, setCaixaComandaInput] = useState('')
  const [activeComanda, setActiveComanda] = useState('')

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let isMounted = true

    async function loadState() {
      try {
        const state = await loadPersistedState()
        if (!isMounted) return

        if (Array.isArray(state.products)) {
          setProducts(state.products)
        }

        if (Array.isArray(state.comandas)) {
          setComandas(state.comandas)
        }

        if (state.orders && typeof state.orders === 'object') {
          setComandaOrders(state.orders)
        }

        setPersistNotice('Dados carregados da API local com sucesso.')
      } catch {
        if (isMounted) {
          setPersistNotice('API indisponivel no momento. Usando dados locais em memoria.')
        }
      } finally {
        if (isMounted) {
          setPersistReady(true)
        }
      }
    }

    loadState()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (!persistReady) return

    const timeoutId = setTimeout(() => {
      savePersistedState({ products, comandas, orders: comandaOrders }).catch(() => {
        setPersistNotice('Falha ao salvar na API. Verifique se o servidor local esta ativo.')
      })
    }, 250)

    return () => clearTimeout(timeoutId)
  }, [products, comandas, comandaOrders, persistReady])

  useEffect(() => {
    if (!showLabelsSheet) return

    const barcodes = document.querySelectorAll('.labels-grid svg[data-code]')
    barcodes.forEach((node) => {
      const code = node.getAttribute('data-code')
      if (!code) return

      JsBarcode(node, code, {
        format: 'CODE128',
        displayValue: true,
        fontSize: 14,
        height: 44,
        margin: 0,
      })
    })
  }, [showLabelsSheet])

  const formattedDate = useMemo(
    () => clock.toLocaleDateString('pt-BR'),
    [clock],
  )

  const formattedTime = useMemo(
    () => clock.toLocaleTimeString('pt-BR', { hour12: false }),
    [clock],
  )

  const productCatalog = useMemo(
    () =>
      products.reduce((acc, item) => {
        acc[item.code] = {
          code: item.code,
          name: item.name,
          price: Number(item.price),
        }
        return acc
      }, {}),
    [products],
  )

  const comandaSummary = useMemo(() => {
    const livre = comandas.filter((item) => item.status === comandaStatus.LIVRE).length
    const aberta = comandas.filter((item) => item.status === comandaStatus.ABERTA).length
    const utilizada = comandas.filter((item) => item.status === comandaStatus.UTILIZADA).length

    return {
      total: comandas.length,
      livre,
      aberta,
      utilizada,
    }
  }, [comandas])

  const filteredComandas = useMemo(() => {
    const query = comandaSearch.trim()
    const codeQuery = query ? formatComandaCode(query) : ''

    return comandas.filter((item) => {
      if (comandaFilter === 'livre' && item.status !== comandaStatus.LIVRE) return false
      if (comandaFilter === 'aberta' && item.status !== comandaStatus.ABERTA) return false
      if (comandaFilter === 'utilizada' && item.status !== comandaStatus.UTILIZADA) return false
      if (codeQuery && item.code !== codeQuery) return false
      return true
    })
  }, [comandaFilter, comandaSearch, comandas])

  const currentPricePerKg = useMemo(
    () => pricePerKgByShift[activeShift] ?? defaultPricePerKgByShift.almoco,
    [activeShift, pricePerKgByShift],
  )

  const currentCaixaOrder = useMemo(
    () => normalizeOrder(activeComanda, comandaOrders[activeComanda]),
    [activeComanda, comandaOrders],
  )

  const currentCaixaItems = useMemo(
    () => currentCaixaOrder.items.filter((item) => item.itemStatus !== 'estornado'),
    [currentCaixaOrder.items],
  )

  const currentCaixaTotal = useMemo(
    () => currentCaixaItems.reduce((acc, item) => acc + item.total, 0),
    [currentCaixaItems],
  )

  const salesHistory = useMemo(() => {
    const comandaQuery = formatComandaCode(historyFilters.comanda)
    const startDate = historyFilters.startDate
      ? new Date(`${historyFilters.startDate}T00:00:00`)
      : null
    const endDate = historyFilters.endDate
      ? new Date(`${historyFilters.endDate}T23:59:59.999`)
      : null

    return Object.values(comandaOrders)
      .map((order) => normalizeOrder(order.comanda, order))
      .filter((order) => order.status === 'fechada' && order.closedAt)
      .filter((order) => {
        const closedAtDate = getOrderClosedAtDate(order)
        if (!closedAtDate) return false
        if (historyFilters.paymentMethod !== 'todas' && order.paymentMethod !== historyFilters.paymentMethod) {
          return false
        }
        if (comandaQuery && order.comanda !== comandaQuery) return false
        if (startDate && closedAtDate < startDate) return false
        if (endDate && closedAtDate > endDate) return false
        return true
      })
      .sort((left, right) => {
        const leftDate = getOrderClosedAtDate(left)?.getTime() || 0
        const rightDate = getOrderClosedAtDate(right)?.getTime() || 0
        return rightDate - leftDate
      })
  }, [comandaOrders, historyFilters])

  const salesHistorySummary = useMemo(() => {
    const totalSales = salesHistory.reduce((acc, order) => acc + Number(order.totalAtClose || 0), 0)
    const totalItems = salesHistory.reduce((acc, order) => {
      const activeItems = Array.isArray(order.items)
        ? order.items.filter((item) => item.itemStatus !== 'estornado').length
        : 0

      return acc + activeItems
    }, 0)

    return {
      salesCount: salesHistory.length,
      totalSales,
      totalItems,
    }
  }, [salesHistory])

  const todayFilterValue = useMemo(() => toDateInputValue(clock), [clock])

  const addScan = (station, type, code) => {
    setScans((current) => {
      const nextItem = {
        id: `${station}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        type,
        code,
        time: new Date().toLocaleTimeString('pt-BR', { hour12: false }),
      }

      return {
        ...current,
        [station]: [nextItem, ...current[station]].slice(0, 8),
      }
    })
  }

  const canSell = activeComanda.trim().length > 0

  const setComandaStatusByCode = (code, nextStatus, source = '') => {
    const now = new Date().toLocaleString('pt-BR')

    setComandas((current) =>
      current.map((item) => {
        if (item.code !== code) return item

        const nextItem = {
          ...item,
          status: nextStatus,
          source,
        }

        if (nextStatus === comandaStatus.ABERTA) {
          nextItem.openAt = now
          nextItem.usedAt = ''
        }

        if (nextStatus === comandaStatus.UTILIZADA) {
          nextItem.usedAt = now
        }

        if (nextStatus === comandaStatus.LIVRE) {
          nextItem.openAt = ''
          nextItem.usedAt = ''
          nextItem.source = ''
        }

        return nextItem
      }),
    )
  }

  const getComandaByCode = (code) => comandas.find((item) => item.code === code)

  const setBalanceComanda = (station, comanda) => {
    setBalanceComandas((current) => ({
      ...current,
      [station]: comanda,
    }))
  }

  const setWeight = (station, weightValue) => {
    setBalanceWeights((current) => ({
      ...current,
      [station]: weightValue,
    }))
  }

  const addOrderItem = (station, comanda, item) => {
    const nextItem = {
      ...item,
      id: `${station}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      station,
      createdAt: new Date().toLocaleTimeString('pt-BR', { hour12: false }),
    }

    setBalanceOrders((current) => {
      const currentOrder = current[station]
      const shouldReset = currentOrder.comanda !== comanda
      const baseItems = shouldReset ? [] : currentOrder.items

      return {
        ...current,
        [station]: {
          comanda,
          items: [nextItem, ...baseItems],
        },
      }
    })

    setComandaOrders((current) => {
      const currentOrder = normalizeOrder(comanda, current[comanda])

      return {
        ...current,
        [comanda]: {
          ...currentOrder,
          items: [nextItem, ...currentOrder.items],
        },
      }
    })
  }

  const ensureComandaOrder = (comanda) => {
    setComandaOrders((current) => {
      if (current[comanda]) return current

      return {
        ...current,
        [comanda]: createEmptyComandaOrder(comanda),
      }
    })
  }

  const updateComandaOrder = (comanda, updater) => {
    setComandaOrders((current) => {
      const currentOrder = normalizeOrder(comanda, current[comanda])
      const nextOrder = updater(currentOrder)

      return {
        ...current,
        [comanda]: normalizeOrder(comanda, nextOrder),
      }
    })
  }

  const updateBalanceOrderItem = (station, itemId, updater) => {
    setBalanceOrders((current) => {
      const stationOrder = current[station]
      if (!stationOrder?.items?.some((item) => item.id === itemId)) {
        return current
      }

      return {
        ...current,
        [station]: {
          ...stationOrder,
          items: stationOrder.items.map((item) =>
            item.id === itemId ? updater(item) : item,
          ),
        },
      }
    })
  }

  const removeOrderItem = (itemId) => {
    if (!activeComanda) return

    const item = currentCaixaOrder.items.find((entry) => entry.id === itemId)
    if (!item) return

    updateComandaOrder(activeComanda, (order) => ({
      ...order,
      items: order.items.filter((entry) => entry.id !== itemId),
    }))

    if (item.station) {
      setBalanceOrders((current) => {
        const stationOrder = current[item.station]
        if (!stationOrder) return current

        return {
          ...current,
          [item.station]: {
            ...stationOrder,
            items: stationOrder.items.filter((entry) => entry.id !== itemId),
          },
        }
      })
    }

    setComandaFeedback(`Item removido da comanda ${activeComanda}.`)
  }

  const estornarOrderItem = (itemId) => {
    if (!activeComanda) return

    const item = currentCaixaOrder.items.find((entry) => entry.id === itemId)
    if (!item || item.itemStatus === 'estornado') return

    updateComandaOrder(activeComanda, (order) => ({
      ...order,
      items: order.items.map((entry) =>
        entry.id === itemId
          ? {
              ...entry,
              itemStatus: 'estornado',
              estornadoAt: new Date().toLocaleString('pt-BR'),
            }
          : entry,
      ),
    }))

    if (item.station) {
      updateBalanceOrderItem(item.station, itemId, (entry) => ({
        ...entry,
        itemStatus: 'estornado',
        estornadoAt: new Date().toLocaleString('pt-BR'),
      }))
    }

    setComandaFeedback(`Item estornado da comanda ${activeComanda}.`)
  }

  const updateCurrentOrderPayment = (field, value) => {
    if (!activeComanda) return

    updateComandaOrder(activeComanda, (order) => ({
      ...order,
      [field]: value,
    }))
  }

  const finalizeCurrentSale = () => {
    if (!activeComanda) return
    if (currentCaixaItems.length === 0) {
      setComandaFeedback('Nao ha itens ativos para finalizar esta venda.')
      return
    }
    if (!currentCaixaOrder.paymentMethod) {
      setComandaFeedback('Selecione a forma de pagamento antes de finalizar.')
      return
    }

    const receivedAmount = Number(currentCaixaOrder.receivedAmount || 0)
    const isCash = currentCaixaOrder.paymentMethod === 'Dinheiro'
    if (isCash && (!Number.isFinite(receivedAmount) || receivedAmount < currentCaixaTotal)) {
      setComandaFeedback('Em dinheiro, o valor recebido deve ser maior ou igual ao total.')
      return
    }

    const changeAmount = isCash ? receivedAmount - currentCaixaTotal : 0

    const closedAt = new Date()

    updateComandaOrder(activeComanda, (order) => ({
      ...order,
      status: 'fechada',
      totalAtClose: currentCaixaTotal,
      changeAmount,
      closedAt: closedAt.toLocaleString('pt-BR'),
      closedAtIso: closedAt.toISOString(),
    }))

    setComandaStatusByCode(activeComanda, comandaStatus.UTILIZADA, 'Caixa')
    setBalanceComandas((current) => ({
      A: current.A === activeComanda ? '' : current.A,
      B: current.B === activeComanda ? '' : current.B,
    }))
    setBalanceOrders((current) => ({
      A: current.A.comanda === activeComanda ? createEmptyComandaOrder('') : current.A,
      B: current.B.comanda === activeComanda ? createEmptyComandaOrder('') : current.B,
    }))
    setComandaFeedback(
      `Venda da comanda ${activeComanda} finalizada em ${currentCaixaOrder.paymentMethod}.`,
    )
    setActiveComanda('')
  }

  const readBalanceComanda = (station, comandaCode) => {
    const normalizedCode = formatComandaCode(comandaCode)
    if (!normalizedCode) {
      return {
        ok: false,
        message: 'Comanda inválida. Use códigos de 01 a 200.',
      }
    }

    const comanda = getComandaByCode(normalizedCode)
    if (!comanda) {
      return {
        ok: false,
        message: 'Comanda nao encontrada no cadastro de 01 a 200.',
      }
    }

    if (comanda.status === comandaStatus.UTILIZADA) {
      return {
        ok: false,
        message: `Comanda ${normalizedCode} ja utilizada. Reabra na aba Comandas para novo uso.`,
      }
    }

    setComandaStatusByCode(normalizedCode, comandaStatus.ABERTA, `Balanca ${station}`)
    setBalanceComanda(station, normalizedCode)
    ensureComandaOrder(normalizedCode)

    const weight = Number(balanceWeights[station])
    if (!Number.isFinite(weight) || weight <= 0) {
      setBalanceOrders((current) => ({
        ...current,
        [station]: { comanda: normalizedCode, items: [] },
      }))
      return {
        ok: true,
        message: 'Comanda lida. Informe um peso maior que zero para lancar buffet por kilo.',
      }
    }

    const total = weight * currentPricePerKg
    addOrderItem(station, normalizedCode, {
      type: 'Peso',
      code: 'BUFFET-KG',
      description: `Buffet por Kilo (${shifts.find((shift) => shift.id === activeShift)?.label || 'Turno'}) - ${weight.toFixed(3)}kg`,
      total,
    })

    setWeight(station, '0.000')

    return {
      ok: true,
      message: `Peso reconhecido ${weight.toFixed(3)}kg e transferido para a comanda.`,
    }
  }

  const readBalanceProduct = (station, productCodeRead) => {
    const comanda = balanceComandas[station]
    if (!comanda) {
      return {
        ok: false,
        message: 'Sem comanda ativa. Leia a comanda antes de incluir produtos.',
      }
    }

    const normalizedRead = String(productCodeRead || '').trim()
    const normalizedDigits = normalizedRead.replace(/\D/g, '')

    const catalogEntries = Object.entries(productCatalog)
    const exactByCode = productCatalog[normalizedRead]
    const byDigits = normalizedDigits
      ? productCatalog[normalizedDigits]
      : null
    const byName = catalogEntries.find(([, item]) =>
      normalizeText(item.name).includes(normalizeText(normalizedRead)),
    )?.[1]

    const product = exactByCode || byDigits || byName

    if (!product) {
      return {
        ok: false,
        message: `Produto ${productCodeRead} nao cadastrado. Leia o codigo de barras ou informe uma descricao valida.`,
      }
    }

    addOrderItem(station, comanda, {
      type: 'Produto',
      code: product.code,
      description: `${product.name} (${product.code})`,
      total: product.price,
    })

    return {
      ok: true,
      message: `${product.name} adicionado na comanda ${comanda}.`,
    }
  }

  const clearBalanceComanda = (station) => {
    const stationComanda = balanceComandas[station]
    if (stationComanda) {
      setComandaStatusByCode(stationComanda, comandaStatus.UTILIZADA, `Balanca ${station}`)
    }

    setBalanceComandas((current) => ({
      ...current,
      [station]: '',
    }))

    setBalanceOrders((current) => ({
      ...current,
      [station]: { comanda: '', items: [] },
    }))
  }

  const updatePricePerKg = (shiftId, value) => {
    const numericValue = Number(value)
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      return
    }

    setPricePerKgByShift((current) => ({
      ...current,
      [shiftId]: numericValue,
    }))
  }

  const confirmCaixaComanda = () => {
    const normalized = formatComandaCode(caixaComandaInput)
    if (!normalized) {
      setComandaFeedback('Comanda inválida. Use código de 01 a 200.')
      return
    }

    const comanda = getComandaByCode(normalized)
    if (!comanda) {
      setComandaFeedback('Comanda nao encontrada no cadastro de 01 a 200.')
      return
    }

    if (comanda.status === comandaStatus.UTILIZADA) {
      setComandaFeedback(`Comanda ${normalized} ja utilizada. Reabra na aba Comandas.`)
      return
    }

    setComandaStatusByCode(normalized, comandaStatus.ABERTA, 'Caixa')
    ensureComandaOrder(normalized)
    setActiveComanda(normalized)
    setActiveCaixaView('venda')
    setCaixaComandaInput('')
    setComandaFeedback(`Comanda ${normalized} aberta no Caixa.`)
  }

  const closeCaixaComanda = () => {
    if (!activeComanda) return
    setComandaStatusByCode(activeComanda, comandaStatus.UTILIZADA, 'Caixa')
    setComandaFeedback(`Comanda ${activeComanda} finalizada no Caixa.`)
    setActiveComanda('')
  }

  const handleModuleClick = (item) => {
    if (item === 'Produtos') {
      setActiveProductTab('produto')
      setActiveCaixaView('produtos')
      return
    }
    if (item === 'Efetuar Venda') {
      setActiveCaixaView('venda')
      return
    }
    if (item === 'Comandas') {
      setActiveCaixaView('comandas')
      return
    }
    setActiveCaixaView('painel')
  }

  const updateHistoryFilter = (field, value) => {
    setHistoryFilters((current) => ({
      ...current,
      [field]: value,
    }))
  }

  const resetHistoryFilters = () => {
    setHistoryFilters(createHistoryFilters())
  }

  const applyComandaAction = (code, action) => {
    if (action === 'abrir') {
      setComandaStatusByCode(code, comandaStatus.ABERTA, 'Caixa')
      setComandaOrders((current) => ({
        ...current,
        [code]: createEmptyComandaOrder(code),
      }))
      setComandaFeedback(`Comanda ${code} marcada como Aberta.`)
      return
    }

    if (action === 'utilizar') {
      setComandaStatusByCode(code, comandaStatus.UTILIZADA, 'Caixa')
      if (activeComanda === code) {
        setActiveComanda('')
      }
      setComandaFeedback(`Comanda ${code} marcada como Utilizada.`)
      return
    }

    if (action === 'liberar') {
      setComandaStatusByCode(code, comandaStatus.LIVRE, 'Caixa')
      setComandaOrders((current) => {
        const nextState = { ...current }
        delete nextState[code]
        return nextState
      })
      if (activeComanda === code) {
        setActiveComanda('')
      }
      setComandaFeedback(`Comanda ${code} liberada para novo uso.`)
    }
  }

  const resetComandasBatch = () => {
    setComandas(createComandasBatch())
    setActiveComanda('')
    setBalanceComandas({ A: '', B: '' })
    setBalanceOrders({
      A: { comanda: '', items: [] },
      B: { comanda: '', items: [] },
    })
    setComandaOrders({})
    setComandaFeedback('Lote de comandas reiniciado de 01 a 200.')
  }

  const generateLabelsSheet = () => {
    setShowLabelsSheet(true)
    setComandaFeedback('Etiquetas 01-200 geradas para conferencia/impressao.')
  }

  const printLabelsSheet = () => {
    if (!showLabelsSheet) {
      setShowLabelsSheet(true)
      setTimeout(() => window.print(), 150)
      return
    }

    window.print()
  }

  const updateProductForm = (field, value) => {
    setProductForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  const validateProductForm = () => {
    const informedCode = productForm.code.trim()
    if (informedCode && !/^\d{8,14}$/.test(informedCode)) {
      return 'Código deve conter de 8 a 14 dígitos numéricos.'
    }

    const price = parseNumericInput(productForm.price)
    if (!Number.isFinite(price) || price <= 0) {
      return 'Preço de venda deve ser maior que zero.'
    }

    if (!/^\d{8}$/.test(productForm.ncm.trim())) {
      return 'NCM deve conter 8 dígitos.'
    }

    if (productForm.cest.trim() && !/^\d{7}$/.test(productForm.cest.trim())) {
      return 'CEST deve conter 7 dígitos quando informado.'
    }

    if (!/^\d{4}$/.test(productForm.cfop.trim())) {
      return 'CFOP deve conter 4 dígitos.'
    }

    if (!cfopOptions.some((item) => item.code === productForm.cfop.trim())) {
      return 'CFOP deve ser 5102, 5405 ou 5101 conforme a operação de venda.'
    }

    if (!productForm.origem.trim()) return 'Origem fiscal obrigatória.'
    if (!productForm.cstCsosn.trim()) return 'CST/CSOSN obrigatório.'
    if (!productForm.cstIcms.trim()) return 'CST ICMS obrigatório.'
    if (!productForm.cstPis.trim()) return 'CST PIS obrigatório.'
    if (!productForm.cstCofins.trim()) return 'CST COFINS obrigatório.'

    const baseIcms = parseNumericInput(productForm.baseIcms)
    const reducaoBc = parseNumericInput(productForm.reducaoBc)
    const aliqIcms = parseNumericInput(productForm.aliqIcms)
    const aliqIpi = parseNumericInput(productForm.aliqIpi)
    const aliqPis = parseNumericInput(productForm.aliqPis)
    const aliqCofins = parseNumericInput(productForm.aliqCofins)
    const ibptFederalImportada = parseNumericInput(productForm.ibptFederalImportada)
    const ibptFederalNacional = parseNumericInput(productForm.ibptFederalNacional)
    const ibptMunicipal = parseNumericInput(productForm.ibptMunicipal)
    const ibptEstadual = parseNumericInput(productForm.ibptEstadual)

    if (!Number.isFinite(baseIcms) || baseIcms < 0) {
      return 'Base ICMS inválida.'
    }
    if (!Number.isFinite(reducaoBc) || reducaoBc < 0) {
      return 'Redução de base inválida.'
    }

    if (!Number.isFinite(aliqIcms) || aliqIcms < 0) {
      return 'Alíquota ICMS inválida.'
    }
    if (!Number.isFinite(aliqIpi) || aliqIpi < 0) {
      return 'Alíquota IPI inválida.'
    }
    if (!Number.isFinite(aliqPis) || aliqPis < 0) {
      return 'Alíquota PIS inválida.'
    }
    if (!Number.isFinite(aliqCofins) || aliqCofins < 0) {
      return 'Alíquota COFINS inválida.'
    }
    if (!Number.isFinite(ibptFederalImportada) || ibptFederalImportada < 0) {
      return 'Alíquota IBPT federal importada inválida.'
    }
    if (!Number.isFinite(ibptFederalNacional) || ibptFederalNacional < 0) {
      return 'Alíquota IBPT federal nacional inválida.'
    }
    if (!Number.isFinite(ibptMunicipal) || ibptMunicipal < 0) {
      return 'Alíquota IBPT municipal inválida.'
    }
    if (!Number.isFinite(ibptEstadual) || ibptEstadual < 0) {
      return 'Alíquota IBPT estadual inválida.'
    }

    if (
      informedCode &&
      products.some((item) => item.code === informedCode && item.code !== editingProductCode)
    ) {
      return 'Já existe produto cadastrado com este código.'
    }

    return ''
  }

  const focusProductTabByError = (error) => {
    const normalized = normalizeText(error)

    if (normalized.includes('preco')) {
      setActiveProductTab('preco')
      return
    }

    if (
      normalized.includes('ncm') ||
      normalized.includes('cest') ||
      normalized.includes('cfop') ||
      normalized.includes('origem') ||
      normalized.includes('cst') ||
      normalized.includes('aliquota') ||
      normalized.includes('ibpt') ||
      normalized.includes('base icms') ||
      normalized.includes('reducao')
    ) {
      setActiveProductTab('fiscal')
      return
    }

    setActiveProductTab('produto')
  }

  const submitProductForm = () => {
    const error = validateProductForm()
    if (error) {
      focusProductTabByError(error)
      setProductFeedback(`Erro ao salvar: ${error}`)
      return
    }

    const resolvedCode = productForm.code.trim() || editingProductCode || generateRandomProductCode(products)
    const resolvedName = productForm.name.trim() || `Produto ${resolvedCode}`
    const isEditing = Boolean(editingProductCode)

    const nextProduct = {
      code: resolvedCode,
      name: resolvedName,
      price: parseNumericInput(productForm.price),
      categoria: productForm.categoria.trim(),
      grupo: productForm.grupo.trim(),
      subGrupo: productForm.subGrupo.trim(),
      unidade: productForm.unidade.trim() || 'UN',
      tipoProduto: productForm.tipoProduto,
      tipoProdutoFiscal: productForm.tipoProdutoFiscal,
      ncm: productForm.ncm.trim(),
      cest: productForm.cest.trim(),
      exTipi: productForm.exTipi.trim(),
      cfop: productForm.cfop.trim(),
      origem: productForm.origem,
      cstCsosn: productForm.cstCsosn,
      tributacaoSat: productForm.tributacaoSat,
      cstIcms: productForm.cstIcms,
      baseIcms: parseNumericInput(productForm.baseIcms),
      reducaoBc: parseNumericInput(productForm.reducaoBc),
      aliqIcms: parseNumericInput(productForm.aliqIcms),
      aliqIpi: parseNumericInput(productForm.aliqIpi),
      cstPis: productForm.cstPis,
      aliqPis: parseNumericInput(productForm.aliqPis),
      cstCofins: productForm.cstCofins,
      aliqCofins: parseNumericInput(productForm.aliqCofins),
      baixaEstoque: productForm.baixaEstoque,
      ibptFederalImportada: parseNumericInput(productForm.ibptFederalImportada),
      ibptFederalNacional: parseNumericInput(productForm.ibptFederalNacional),
      ibptMunicipal: parseNumericInput(productForm.ibptMunicipal),
      ibptEstadual: parseNumericInput(productForm.ibptEstadual),
      ibptCodigo: productForm.ibptCodigo.trim(),
      ibptFonte: productForm.ibptFonte.trim(),
    }

    setProducts((current) => {
      if (!isEditing) {
        return [nextProduct, ...current]
      }

      return current.map((item) =>
        item.code === editingProductCode ? nextProduct : item,
      )
    })

    setEditingProductCode('')
    setProductForm(emptyProductForm)
    setProductFeedback(
      `${isEditing ? 'Produto atualizado' : 'Produto salvo'} com regras fiscais preenchidas. Código: ${resolvedCode}. Descrição: ${resolvedName}.`,
    )
  }

  const saveProductForm = () => {
    submitProductForm()
  }

  const editProduct = (product) => {
    setEditingProductCode(product.code)
    setActiveProductTab('produto')
    setProductForm({
      ...emptyProductForm,
      ...product,
      price: String(product.price ?? ''),
      baseIcms: String(product.baseIcms ?? ''),
      reducaoBc: String(product.reducaoBc ?? ''),
      aliqIcms: String(product.aliqIcms ?? ''),
      aliqIpi: String(product.aliqIpi ?? ''),
      aliqPis: String(product.aliqPis ?? ''),
      aliqCofins: String(product.aliqCofins ?? ''),
      ibptFederalImportada: String(product.ibptFederalImportada ?? ''),
      ibptFederalNacional: String(product.ibptFederalNacional ?? ''),
      ibptMunicipal: String(product.ibptMunicipal ?? ''),
      ibptEstadual: String(product.ibptEstadual ?? ''),
    })
    setProductFeedback(`Editando produto ${product.code}.`) 
  }

  const cancelProductEdit = () => {
    setEditingProductCode('')
    setProductForm(emptyProductForm)
    setProductFeedback('Edição cancelada.')
  }

  const deleteProduct = (code) => {
    if (!window.confirm(`Deseja realmente excluir o produto ${code}?`)) {
      return
    }

    setProducts((current) => current.filter((item) => item.code !== code))

    if (editingProductCode === code) {
      setEditingProductCode('')
      setProductForm(emptyProductForm)
    }

    setProductFeedback(`Produto ${code} excluído.`)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="brand">Alegre PDV - Buffet por Kilo</p>
          <p className="subtitle">Terminal principal do caixa</p>
        </div>

        <div className="badge-row" role="group" aria-label="Perfil em uso">
          {users.map((user) => (
            <button
              key={user}
              className={activeUser === user ? 'chip chip-active' : 'chip'}
              onClick={() => setActiveUser(user)}
            >
              {user}
            </button>
          ))}
        </div>

        <div className="status-box">
          <span>{formattedDate}</span>
          <span>{formattedTime}</span>
          <span>Usuario: {activeUser}</span>
          <span>{persistReady ? 'API: ON' : 'API: carregando'}</span>
        </div>
      </header>

      <nav className="module-tabs" aria-label="Modulos principais">
        <button
          className={activeModule === 'caixa' ? 'tab tab-active' : 'tab'}
          onClick={() => setActiveModule('caixa')}
        >
          Caixa
        </button>
        <button
          className={activeModule === 'balancas' ? 'tab tab-active' : 'tab'}
          onClick={() => setActiveModule('balancas')}
        >
          Balanças
        </button>
      </nav>

      <main className="content">
        {activeModule === 'caixa' ? (
          <section>
            <h1>Painel do Caixa</h1>
            <p className="lead">
              Acesso exclusivo para Atendente, Gerente e Admin no terminal principal.
            </p>

            <section className="comanda-gate" aria-label="Leitura da comanda no caixa">
              <h2>Leitura obrigatória da comanda</h2>
              <p>Somente após ler a comanda a venda é liberada.</p>
              <div className="comanda-row">
                <input
                  value={caixaComandaInput}
                  onChange={(event) => setCaixaComandaInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      confirmCaixaComanda()
                    }
                  }}
                  placeholder="Leia ou digite o código da comanda"
                />
                <button type="button" onClick={confirmCaixaComanda}>
                  Confirmar Comanda
                </button>
                <button
                  type="button"
                  className="ghost-action"
                  onClick={closeCaixaComanda}
                >
                  Encerrar Comanda
                </button>
              </div>
              <p className={canSell ? 'gate-ok' : 'gate-warn'}>
                {canSell
                  ? `Comanda ativa: ${activeComanda} - venda liberada.`
                  : 'Sem comanda ativa - venda bloqueada.'}
              </p>
              {comandaFeedback ? (
                <p className={textHasAny(comandaFeedback, ['invalida', 'utilizada']) ? 'gate-warn' : 'gate-ok'}>
                  {comandaFeedback}
                </p>
              ) : null}
              {persistNotice ? (
                <p className={textHasAny(persistNotice, ['falha', 'indisponivel']) ? 'gate-warn' : 'gate-ok'}>
                  {persistNotice}
                </p>
              ) : null}
            </section>

            <div className="module-grid">
              {caixaModules.map((item) => (
                <button
                  key={item}
                  className={item === 'Efetuar Venda' && !canSell ? 'module-card module-card-disabled' : 'module-card'}
                  type="button"
                  disabled={item === 'Efetuar Venda' && !canSell}
                  title={item === 'Efetuar Venda' && !canSell ? 'Leia a comanda para liberar a venda' : ''}
                  onClick={() => handleModuleClick(item)}
                >
                  <span>{item}</span>
                </button>
              ))}
            </div>

            <section className="caixa-view-tabs" aria-label="Abas do modulo caixa">
              {caixaViews.map((view) => (
                <button
                  key={view.id}
                  type="button"
                  className={activeCaixaView === view.id ? 'tab tab-active' : 'tab'}
                  onClick={() => setActiveCaixaView(view.id)}
                >
                  {view.label}
                </button>
              ))}
            </section>

            {activeCaixaView === 'venda' ? (
              <section className="comanda-gate" aria-label="Efetuar venda da comanda ativa">
                <h2>Efetuar Venda</h2>
                <p>
                  Ao informar a comanda no Caixa, os itens lançados nas balanças aparecem aqui para conferência e fechamento.
                </p>

                {activeComanda ? (
                  <section className="sale-panel">
                    <header className="sale-panel-head">
                      <div>
                        <h4>Comanda {activeComanda}</h4>
                        <p>{currentCaixaItems.length} item(ns) ativo(s) vinculado(s) a esta venda.</p>
                      </div>
                      <strong>{formatCurrency(currentCaixaTotal)}</strong>
                    </header>

                    <ul className="sale-items-list">
                      {currentCaixaOrder.items.length === 0 ? (
                        <li>Nenhum it lançado ainda para esta comanda.</li>
                      ) : null}
                      {currentCaixaOrder.items.map((item) => (
                        <li key={item.id} className={item.itemStatus === 'estornado' ? 'sale-item-estornado' : ''}>
                          <div>
                            <span>{item.description}</span>
                            <small>
                              Origem: Balança {item.station} | Hora: {item.createdAt}
                            </small>
                            {item.itemStatus === 'estornado' ? (
                              <small>Estornado em: {item.estornadoAt}</small>
                            ) : null}
                          </div>
                          <div className="sale-item-actions-wrap">
                            <strong>{formatCurrency(item.total)}</strong>
                            {item.itemStatus !== 'estornado' ? (
                              <div className="table-actions">
                                <button type="button" onClick={() => estornarOrderItem(item.id)}>
                                  Estornar
                                </button>
                                <button type="button" className="ghost-action" onClick={() => removeOrderItem(item.id)}>
                                  Excluir
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>

                    <section className="sale-payment-panel" aria-label="Pagamento da venda">
                      <h4>Pagamento</h4>
                      <div className="product-form-grid product-form-grid-compact">
                        <label>
                          Forma de pagamento
                          <select
                            value={currentCaixaOrder.paymentMethod}
                            onChange={(event) => updateCurrentOrderPayment('paymentMethod', event.target.value)}
                          >
                            <option value="">Selecione</option>
                            {paymentMethods.map((method) => (
                              <option key={method} value={method}>
                                {method}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label>
                          Valor recebido
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={currentCaixaOrder.receivedAmount}
                            onChange={(event) => updateCurrentOrderPayment('receivedAmount', event.target.value)}
                            placeholder="Opcional para pagamentos nao em dinheiro"
                          />
                        </label>

                        <label className="product-wide">
                          Observação do pagamento
                          <input
                            value={currentCaixaOrder.paymentNote}
                            onChange={(event) => updateCurrentOrderPayment('paymentNote', event.target.value)}
                            placeholder="Ex.: mesa fechada pelo gerente"
                          />
                        </label>
                      </div>

                      <div className="sale-payment-summary">
                        <span>Total: {formatCurrency(currentCaixaTotal)}</span>
                        <span>
                          Troco previsto: {formatCurrency(
                            currentCaixaOrder.paymentMethod === 'Dinheiro'
                              ? Math.max(Number(currentCaixaOrder.receivedAmount || 0) - currentCaixaTotal, 0)
                              : 0,
                          )}
                        </span>
                      </div>

                      <div className="product-actions">
                        <button type="button" onClick={finalizeCurrentSale}>
                          Finalizar Venda
                        </button>
                      </div>
                    </section>
                  </section>
                ) : (
                  <p className="gate-warn">
                    Digite ou leia uma comanda para carregar os produtos em Efetuar Venda.
                  </p>
                )}
              </section>
            ) : null}

            {activeCaixaView === 'produtos' ? (
              <section className="comanda-gate" aria-label="Cadastro fiscal de produtos">
                <h2>Cadastro de Produtos com Regras Fiscais</h2>
                <p>
                  Preencha os campos fiscais para emissão correta de NF-e/NFC-e conforme exigências da Receita Federal.
                </p>

                <section className="product-subtabs" aria-label="Subtabs do cadastro de produto">
                  {productTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={activeProductTab === tab.id ? 'tab tab-active' : 'tab'}
                      onClick={() => setActiveProductTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </section>

                {activeProductTab === 'produto' ? (
                  <section className="product-tab-panel" aria-label="Dados principais do produto">
                    <div className="product-form-grid">
                      <label>
                        Categoria
                        <input
                          value={productForm.categoria}
                          onChange={(event) => updateProductForm('categoria', event.target.value)}
                          placeholder="Ex.: Bebidas"
                        />
                      </label>

                      <label>
                        Grupo
                        <input
                          value={productForm.grupo}
                          onChange={(event) => updateProductForm('grupo', event.target.value)}
                          placeholder="Ex.: Refrigerantes"
                        />
                      </label>

                      <label>
                        Subgrupo
                        <input
                          value={productForm.subGrupo}
                          onChange={(event) => updateProductForm('subGrupo', event.target.value)}
                          placeholder="Ex.: Lata 350ml"
                        />
                      </label>

                      <label>
                        Código de barras (opcional)
                        <input
                          value={productForm.code}
                          onChange={(event) => updateProductForm('code', event.target.value)}
                          placeholder="Ex.: 789100000009 (se vazio, gera automático)"
                        />
                      </label>

                      <label className="product-wide">
                        Descricao do produto
                        <input
                          value={productForm.name}
                          onChange={(event) => updateProductForm('name', event.target.value)}
                          placeholder="Ex.: Pudim Diet Fatia"
                        />
                      </label>

                      <label>
                        Tipo produto
                        <select
                          value={productForm.tipoProduto}
                          onChange={(event) => updateProductForm('tipoProduto', event.target.value)}
                        >
                          {tipoProdutoOptions.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Tipo produto fiscal
                        <select
                          value={productForm.tipoProdutoFiscal}
                          onChange={(event) => updateProductForm('tipoProdutoFiscal', event.target.value)}
                        >
                          {tipoProdutoFiscalOptions.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </section>
                ) : null}

                {activeProductTab === 'fiscal' ? (
                  <section className="product-tab-panel" aria-label="Dados fiscais do produto">
                    <section className="fiscal-section-block">
                      <h4>Configurações Fiscais da Venda</h4>
                      <div className="product-form-grid">
                        <label>
                          NCM
                          <input
                            value={productForm.ncm}
                            onChange={(event) => updateProductForm('ncm', event.target.value)}
                            placeholder="8 dígitos"
                          />
                        </label>

                        <label>
                          CEST (opcional)
                          <input
                            value={productForm.cest}
                            onChange={(event) => updateProductForm('cest', event.target.value)}
                            placeholder="7 dígitos"
                          />
                        </label>

                        <label>
                          EX TIPI
                          <input
                            value={productForm.exTipi}
                            onChange={(event) => updateProductForm('exTipi', event.target.value)}
                            placeholder="Opcional"
                          />
                        </label>

                    <label className="product-wide">
                      CFOP de venda
                      <select
                        value={productForm.cfop}
                        onChange={(event) => updateProductForm('cfop', event.target.value)}
                      >
                        {cfopOptions.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Tributacao SAT
                      <select
                        value={productForm.tributacaoSat}
                        onChange={(event) => updateProductForm('tributacaoSat', event.target.value)}
                      >
                        {tributacaoSatOptions.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Origem
                      <select
                        value={productForm.origem}
                        onChange={(event) => updateProductForm('origem', event.target.value)}
                      >
                        {fiscalOrigins.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      CST/CSOSN
                      <select
                        value={productForm.cstCsosn}
                        onChange={(event) => updateProductForm('cstCsosn', event.target.value)}
                      >
                        {cstCsosnOptions.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      CST ICMS
                      <select
                        value={productForm.cstIcms}
                        onChange={(event) => updateProductForm('cstIcms', event.target.value)}
                      >
                        {cstIcmsOptions.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Base ICMS (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.baseIcms}
                        onChange={(event) => updateProductForm('baseIcms', event.target.value)}
                      />
                    </label>

                    <label>
                      Reducao BC (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.reducaoBc}
                        onChange={(event) => updateProductForm('reducaoBc', event.target.value)}
                      />
                    </label>

                    <label>
                      Aliquota ICMS (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.aliqIcms}
                        onChange={(event) => updateProductForm('aliqIcms', event.target.value)}
                      />
                    </label>

                    <label>
                      CST PIS
                      <select
                        value={productForm.cstPis}
                        onChange={(event) => updateProductForm('cstPis', event.target.value)}
                      >
                        {cstPisCofinsOptions.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Aliquota PIS (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.aliqPis}
                        onChange={(event) => updateProductForm('aliqPis', event.target.value)}
                      />
                    </label>

                    <label>
                      CST COFINS
                      <select
                        value={productForm.cstCofins}
                        onChange={(event) => updateProductForm('cstCofins', event.target.value)}
                      >
                        {cstPisCofinsOptions.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Aliquota COFINS (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.aliqCofins}
                        onChange={(event) => updateProductForm('aliqCofins', event.target.value)}
                      />
                    </label>

                    <label>
                      Aliquota IPI (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.aliqIpi}
                        onChange={(event) => updateProductForm('aliqIpi', event.target.value)}
                      />
                    </label>

                    <label>
                      IBPT Federal importada (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.ibptFederalImportada}
                        onChange={(event) => updateProductForm('ibptFederalImportada', event.target.value)}
                      />
                    </label>

                    <label>
                      IBPT Federal nacional (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.ibptFederalNacional}
                        onChange={(event) => updateProductForm('ibptFederalNacional', event.target.value)}
                      />
                    </label>

                    <label>
                      IBPT Municipal (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.ibptMunicipal}
                        onChange={(event) => updateProductForm('ibptMunicipal', event.target.value)}
                      />
                    </label>

                    <label>
                      IBPT Estadual (%)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={productForm.ibptEstadual}
                        onChange={(event) => updateProductForm('ibptEstadual', event.target.value)}
                      />
                    </label>

                    <label>
                      Chave IBPT
                      <input
                        value={productForm.ibptCodigo}
                        onChange={(event) => updateProductForm('ibptCodigo', event.target.value)}
                        placeholder="Opcional"
                      />
                    </label>

                    <label>
                      Fonte IBPT
                      <input
                        value={productForm.ibptFonte}
                        onChange={(event) => updateProductForm('ibptFonte', event.target.value)}
                      />
                    </label>
                      </div>
                    </section>
                  </section>
                ) : null}

                {activeProductTab === 'preco' ? (
                  <section className="product-tab-panel" aria-label="Preco do produto">
                    <section className="fiscal-section-block">
                      <h4>Formacao do Preco</h4>
                      <div className="product-form-grid product-form-grid-compact">
                        <label>
                          Preco de venda (R$)
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={productForm.price}
                            onChange={(event) => updateProductForm('price', event.target.value)}
                          />
                        </label>

                        <article className="price-highlight-card">
                          <h4>Resumo</h4>
                          <p>CFOP selecionado: {productForm.cfop}</p>
                          <p>ICMS: {productForm.aliqIcms}%</p>
                          <strong>
                            Preco atual: {productForm.price ? formatCurrency(parseNumericInput(productForm.price) || 0) : formatCurrency(0)}
                          </strong>
                        </article>
                      </div>
                    </section>
                  </section>
                ) : null}

                {activeProductTab === 'estoque' ? (
                  <section className="product-tab-panel" aria-label="Dados de estoque do produto">
                    <section className="fiscal-section-block">
                      <h4>Configurações de Estoque</h4>
                      <div className="product-form-grid product-form-grid-compact">
                        <label>
                          Unidade
                          <input
                            value={productForm.unidade}
                            onChange={(event) => updateProductForm('unidade', event.target.value)}
                          />
                        </label>

                        <label>
                          Baixa estoque
                          <select
                            value={productForm.baixaEstoque}
                            onChange={(event) => updateProductForm('baixaEstoque', event.target.value)}
                          >
                            <option value="Sim">Sim</option>
                            <option value="Nao">Nao</option>
                          </select>
                        </label>
                      </div>
                    </section>
                  </section>
                ) : null}

                <div className="product-actions">
                  <button type="button" onClick={saveProductForm}>
                    {editingProductCode ? 'Salvar Edição' : 'Salvar Produto'}
                  </button>
                  <button
                    type="button"
                    className="ghost-action"
                    onClick={() => {
                      setEditingProductCode('')
                      setProductForm(emptyProductForm)
                      setProductFeedback('Formulario limpo.')
                    }}
                  >
                    Limpar
                  </button>
                  {editingProductCode ? (
                    <button
                      type="button"
                      className="ghost-action"
                      onClick={cancelProductEdit}
                    >
                      Cancelar Edição
                    </button>
                  ) : null}
                </div>

                {productFeedback ? (
                  <p className={textHasAny(productFeedback, ['cadastrado', 'salvo', 'atualizado', 'editando', 'excluido', 'excluído', 'cancelada']) ? 'gate-ok' : 'gate-warn'}>
                    {productFeedback}
                  </p>
                ) : null}

                <section className="products-table" aria-label="Produtos cadastrados">
                  <h4>Produtos Cadastrados</h4>
                  <div className="products-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Código</th>
                          <th>Descrição</th>
                          <th>Preço</th>
                          <th>Categoria</th>
                          <th>NCM</th>
                          <th>CEST</th>
                          <th>CFOP</th>
                          <th>CST ICMS</th>
                          <th>CST/CSOSN</th>
                          <th>Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {products.map((item) => (
                          <tr key={item.code}>
                            <td>{item.code}</td>
                            <td>{item.name}</td>
                            <td>{formatCurrency(Number(item.price))}</td>
                            <td>{item.categoria || '-'}</td>
                            <td>{item.ncm || '-'}</td>
                            <td>{item.cest || '-'}</td>
                            <td>{item.cfop || '-'}</td>
                            <td>{item.cstIcms || '-'}</td>
                            <td>{item.cstCsosn || '-'}</td>
                            <td>
                              <div className="table-actions product-icon-actions">
                                <button
                                  type="button"
                                  className="icon-action-btn"
                                  title="Editar produto"
                                  aria-label="Editar produto"
                                  onClick={() => editProduct(item)}
                                >
                                  <span className="icon-glyph" aria-hidden="true">✎</span>
                                </button>
                                <button
                                  type="button"
                                  className="ghost-action icon-action-btn"
                                  title="Excluir produto"
                                  aria-label="Excluir produto"
                                  onClick={() => deleteProduct(item.code)}
                                >
                                  <span className="icon-glyph" aria-hidden="true">🗑︎</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </section>
            ) : null}

            {activeCaixaView === 'comandas' ? (
              <section className="comanda-gate" aria-label="Gestão de comandas">
                <h2>Gestão de Comandas 01 a 200</h2>
                <p>
                  Controle de status das comandas com opções para abrir, finalizar e liberar para novo uso.
                </p>

                <div className="comanda-summary-grid">
                  <article>
                    <h4>Total</h4>
                    <strong>{comandaSummary.total}</strong>
                  </article>
                  <article>
                    <h4>Livres</h4>
                    <strong>{comandaSummary.livre}</strong>
                  </article>
                  <article>
                    <h4>Abertas</h4>
                    <strong>{comandaSummary.aberta}</strong>
                  </article>
                  <article>
                    <h4>Utilizadas</h4>
                    <strong>{comandaSummary.utilizada}</strong>
                  </article>
                </div>

                <div className="comanda-filters">
                  <label>
                    Buscar comanda
                    <input
                      value={comandaSearch}
                      onChange={(event) => setComandaSearch(event.target.value)}
                      placeholder="Digite 01 ate 200"
                    />
                  </label>

                  <div className="filter-tabs" role="tablist" aria-label="Filtro de comandas">
                    {comandaFilters.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={comandaFilter === item.id ? 'tab tab-active' : 'tab'}
                        onClick={() => setComandaFilter(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="product-actions">
                    <button type="button" onClick={resetComandasBatch}>
                      Reiniciar Comandas 01-200
                    </button>
                    <button type="button" onClick={generateLabelsSheet}>
                      Gerar Etiquetas 01-200
                    </button>
                    <button type="button" onClick={printLabelsSheet}>
                      Imprimir Etiquetas
                    </button>
                    <button
                      type="button"
                      className="ghost-action"
                      onClick={() => setShowLabelsSheet(false)}
                    >
                      Ocultar Etiquetas
                    </button>
                  </div>
                </div>

                <section className="products-table" aria-label="Lista de comandas">
                  <h4>Comandas</h4>
                  <div className="products-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Comanda</th>
                          <th>Status</th>
                          <th>Abertura</th>
                          <th>Finalização</th>
                          <th>Origem</th>
                          <th>Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredComandas.map((item) => (
                          <tr key={item.code}>
                            <td>{item.code}</td>
                            <td>
                              <span className={`status-pill status-${item.status.toLowerCase()}`}>
                                {item.status}
                              </span>
                            </td>
                            <td>{item.openAt || '-'}</td>
                            <td>{item.usedAt || '-'}</td>
                            <td>{item.source || '-'}</td>
                            <td>
                              <div className="table-actions">
                                <button type="button" onClick={() => applyComandaAction(item.code, 'abrir')}>
                                  Abrir
                                </button>
                                <button type="button" onClick={() => applyComandaAction(item.code, 'utilizar')}>
                                  Finalizar
                                </button>
                                <button type="button" className="ghost-action" onClick={() => applyComandaAction(item.code, 'liberar')}>
                                  Liberar
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {showLabelsSheet ? (
                  <section className="labels-print-area" aria-label="Etiquetas de código de barras das comandas">
                    <h4>Etiquetas de Comandas 01-200</h4>
                    <div className="labels-grid">
                      {comandas.map((item) => (
                        <article key={`label-${item.code}`} className="label-card">
                          <p>Comanda {item.code}</p>
                          <svg data-code={item.code} />
                        </article>
                      ))}
                    </div>
                  </section>
                ) : null}

                <section className="comanda-gate" aria-label="Historico de vendas fechadas">
                  <div className="history-toggle-row">
                    <div>
                      <h2>Historico de Vendas Fechadas</h2>
                      <p>
                        Consulte vendas concluidas por periodo, forma de pagamento e numero da comanda.
                      </p>
                    </div>

                    <button
                      type="button"
                      className="tab"
                      onClick={() => setHistoryExpanded((current) => !current)}
                      aria-expanded={historyExpanded}
                      aria-controls="history-content"
                    >
                      {historyExpanded ? 'Recolher Historico' : 'Expandir Historico'}
                    </button>
                  </div>

                  {historyExpanded ? (
                    <div id="history-content">
                      <div className="comanda-summary-grid history-summary-grid">
                        <article>
                          <h4>Vendas</h4>
                          <strong>{salesHistorySummary.salesCount}</strong>
                        </article>
                        <article>
                          <h4>Itens ativos</h4>
                          <strong>{salesHistorySummary.totalItems}</strong>
                        </article>
                        <article>
                          <h4>Total vendido</h4>
                          <strong>{formatCurrency(salesHistorySummary.totalSales)}</strong>
                        </article>
                        <article>
                          <h4>Periodo padrao</h4>
                          <strong>{todayFilterValue}</strong>
                        </article>
                      </div>

                      <div className="history-filters">
                        <label>
                          Data inicial
                          <input
                            type="date"
                            value={historyFilters.startDate}
                            onChange={(event) => updateHistoryFilter('startDate', event.target.value)}
                          />
                        </label>

                        <label>
                          Data final
                          <input
                            type="date"
                            value={historyFilters.endDate}
                            onChange={(event) => updateHistoryFilter('endDate', event.target.value)}
                          />
                        </label>

                        <label>
                          Forma de pagamento
                          <select
                            value={historyFilters.paymentMethod}
                            onChange={(event) => updateHistoryFilter('paymentMethod', event.target.value)}
                          >
                            <option value="todas">Todas</option>
                            {paymentMethods.map((method) => (
                              <option key={method} value={method}>
                                {method}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label>
                          Comanda
                          <input
                            value={historyFilters.comanda}
                            onChange={(event) => updateHistoryFilter('comanda', event.target.value)}
                            placeholder="Digite 01 ate 200"
                          />
                        </label>
                      </div>

                      <div className="product-actions">
                        <button
                          type="button"
                          onClick={() =>
                            setHistoryFilters((current) => ({
                              ...current,
                              startDate: todayFilterValue,
                              endDate: todayFilterValue,
                            }))
                          }
                        >
                          Filtrar Hoje
                        </button>
                        <button type="button" className="ghost-action" onClick={resetHistoryFilters}>
                          Limpar Filtros
                        </button>
                      </div>

                      <section className="products-table" aria-label="Tabela de vendas fechadas">
                        <h4>Vendas Registradas</h4>
                        <div className="products-table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>Comanda</th>
                                <th>Fechamento</th>
                                <th>Pagamento</th>
                                <th>Itens</th>
                                <th>Total</th>
                                <th>Troco</th>
                                <th>Observacao</th>
                              </tr>
                            </thead>
                            <tbody>
                              {salesHistory.length === 0 ? (
                                <tr>
                                  <td colSpan="7">Nenhuma venda fechada encontrada para os filtros informados.</td>
                                </tr>
                              ) : null}

                              {salesHistory.map((order) => {
                                const activeItems = order.items.filter((item) => item.itemStatus !== 'estornado')

                                return (
                                  <tr key={`${order.comanda}-${order.closedAtIso || order.closedAt}`}>
                                    <td>{order.comanda}</td>
                                    <td>{order.closedAt}</td>
                                    <td>{order.paymentMethod || '-'}</td>
                                    <td>{activeItems.length}</td>
                                    <td>{formatCurrency(Number(order.totalAtClose || 0))}</td>
                                    <td>{formatCurrency(Number(order.changeAmount || 0))}</td>
                                    <td>{order.paymentNote || '-'}</td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    </div>
                  ) : null}
                </section>
              </section>
            ) : null}
          </section>
        ) : (
          <section>
            <h1>Janela das Balanças</h1>
            <p className="lead">
              Base pronta para integrar 2 leitores de código de barras em cada balança.
            </p>

            <section className="comanda-gate" aria-label="Configuração de preço por quilo">
              <h2>Configuração de Peso e Preço</h2>
              <p>
                O lançamento automático da pesagem usa o valor por quilo do turno ativo.
              </p>

              <div className="shift-row">
                <label>
                  Turno ativo
                  <select value={activeShift} onChange={(event) => setActiveShift(event.target.value)}>
                    {shifts.map((shift) => (
                      <option key={shift.id} value={shift.id}>
                        {shift.label}
                      </option>
                    ))}
                  </select>
                </label>

                {shifts.map((shift) => (
                  <label key={shift.id}>
                    {shift.label} (R$/kg)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={pricePerKgByShift[shift.id]}
                      onChange={(event) => updatePricePerKg(shift.id, event.target.value)}
                    />
                  </label>
                ))}
              </div>

              <p className="gate-ok">
                Turno ativo: {shifts.find((shift) => shift.id === activeShift)?.label} | Preco atual: {formatCurrency(currentPricePerKg)}/kg
              </p>
            </section>

            <div className="balance-tabs" role="tablist" aria-label="Abas das balanças">
              <button
                className={activeBalance === 'A' ? 'tab tab-active' : 'tab'}
                onClick={() => setActiveBalance('A')}
                type="button"
                role="tab"
                aria-selected={activeBalance === 'A'}
              >
                Balança A
              </button>
              <button
                className={activeBalance === 'B' ? 'tab tab-active' : 'tab'}
                onClick={() => setActiveBalance('B')}
                type="button"
                role="tab"
                aria-selected={activeBalance === 'B'}
              >
                Balança B
              </button>
            </div>

            <div className="balances-layout">
              {activeBalance === 'A' ? (
                <BalancePanel
                  station="A"
                  onScan={addScan}
                  scanHistory={scans.A}
                  activeComanda={balanceComandas.A}
                  onReadComanda={readBalanceComanda}
                  onReadProduct={readBalanceProduct}
                  onClearComanda={clearBalanceComanda}
                  currentWeight={balanceWeights.A}
                  onWeightChange={setWeight}
                  order={balanceOrders.A}
                  currentPricePerKg={currentPricePerKg}
                />
              ) : (
                <BalancePanel
                  station="B"
                  onScan={addScan}
                  scanHistory={scans.B}
                  activeComanda={balanceComandas.B}
                  onReadComanda={readBalanceComanda}
                  onReadProduct={readBalanceProduct}
                  onClearComanda={clearBalanceComanda}
                  currentWeight={balanceWeights.B}
                  onWeightChange={setWeight}
                  order={balanceOrders.B}
                  currentPricePerKg={currentPricePerKg}
                />
              )}
            </div>

            <section className="order-box" aria-label="Catálogo de produtos">
              <h4>Catálogo rápido de produtos por código</h4>
              <ul>
                {products.map((product) => (
                  <li key={product.code}>
                    <span>{product.name} ({product.code})</span>
                    <strong>{formatCurrency(Number(product.price))}</strong>
                  </li>
                ))}
              </ul>
            </section>
          </section>
        )}
      </main>

      <footer className="statusbar">
        <span>Terminal: PDV-01</span>
        <span>Setor: Buffet por Kilo</span>
        <span>Status: Online</span>
      </footer>
    </div>
  )
}

export default App
