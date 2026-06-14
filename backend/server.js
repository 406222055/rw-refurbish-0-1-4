const http = require('http');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const PORT = Number(process.env.PORT || 4190);
const DATA_FILE = path.join(__dirname, 'data', 'store.json');
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

const statusLabels = {
  intake: '待诊断',
  quoted: '待确认',
  approved: '待翻新',
  refurbishing: '翻新中',
  qc: '待质检',
  ready: '待交付',
  delivered: '已交付',
  cancelled: '已取消'
};

const defaultStore = {
  parts: [
    { id: 'part-demo-001', supplier: '深圳恒信电子', name: '笔记本电池', spec: 'ThinkPad T14 内置', brand: 'Lenovo', unitCost: 260, createdAt: '2026-06-10T00:00:00.000Z', updatedAt: '2026-06-10T00:00:00.000Z' },
    { id: 'part-demo-002', supplier: '深圳恒信电子', name: '键盘键帽套装', spec: 'ThinkPad 通用', brand: 'Lenovo', unitCost: 40, createdAt: '2026-06-10T00:00:00.000Z', updatedAt: '2026-06-10T00:00:00.000Z' },
    { id: 'part-demo-003', supplier: '广州锐讯配件', name: 'iPhone 尾插组件', spec: 'iPhone 13', brand: 'Apple', unitCost: 90, createdAt: '2026-06-11T00:00:00.000Z', updatedAt: '2026-06-11T00:00:00.000Z' },
    { id: 'part-demo-004', supplier: '广州锐讯配件', name: 'iPhone 电池', spec: 'iPhone 13 大容量', brand: 'Apple', unitCost: 140, createdAt: '2026-06-11T00:00:00.000Z', updatedAt: '2026-06-11T00:00:00.000Z' },
    { id: 'part-demo-005', supplier: '上海清洁大师', name: '屏幕抛光膏', spec: '100g 装', brand: 'TechClean', unitCost: 30, createdAt: '2026-06-12T00:00:00.000Z', updatedAt: '2026-06-12T00:00:00.000Z' }
  ],
  workOrders: [
    {
      id: 'wo-demo-001',
      orderNo: 'RW20260614001',
      status: 'refurbishing',
      priority: 'urgent',
      source: '门店回收',
      createdAt: '2026-06-14T09:20:00.000Z',
      updatedAt: '2026-06-14T10:50:00.000Z',
      customer: {
        name: '林知远',
        phone: '13800001111'
      },
      device: {
        category: '笔记本电脑',
        brand: 'Lenovo',
        model: 'ThinkPad T14',
        serialNo: 'PF3R0019',
        appearance: 'B级',
        accessories: '电源适配器'
      },
      diagnosis: {
        fault: '电池衰减明显，C面轻微磨损，键盘两枚键帽松动。',
        result: '更换电池和键帽，清灰后可进入二次销售。',
        technician: '周岚',
        checkedAt: '2026-06-14T10:10:00.000Z'
      },
      quote: {
        items: [
          { id: 'qi-demo-001', partId: 'part-demo-001', source: 'library', name: '电池更换', cost: 260, price: 420, partSnapshot: { id: 'part-demo-001', supplier: '深圳恒信电子', name: '笔记本电池', spec: 'ThinkPad T14 内置', brand: 'Lenovo', unitCost: 260 } },
          { id: 'qi-demo-002', partId: 'part-demo-002', source: 'library', name: '键帽与清洁', cost: 40, price: 120, partSnapshot: { id: 'part-demo-002', supplier: '深圳恒信电子', name: '键盘键帽套装', spec: 'ThinkPad 通用', brand: 'Lenovo', unitCost: 40 } }
        ],
        costTotal: 300,
        priceTotal: 540,
        confirmed: true,
        confirmedAt: '2026-06-14T10:35:00.000Z'
      },
      refurbishments: [
        {
          id: 'rf-demo-001',
          content: '已完成拆机清灰，电池到货后继续处理。',
          operator: '陈一',
          hours: 1.5,
          createdAt: '2026-06-14T10:50:00.000Z'
        }
      ],
      qualityCheck: null,
      delivery: null
    },
    {
      id: 'wo-demo-002',
      orderNo: 'RW20260614002',
      status: 'ready',
      priority: 'normal',
      source: '线上寄修',
      createdAt: '2026-06-13T07:30:00.000Z',
      updatedAt: '2026-06-14T08:40:00.000Z',
      customer: {
        name: '唐予',
        phone: '13900002222'
      },
      device: {
        category: '手机',
        brand: 'Apple',
        model: 'iPhone 13',
        serialNo: 'F17X2JQ2Q05D',
        appearance: 'C级',
        accessories: '无'
      },
      diagnosis: {
        fault: '屏幕划痕、尾插接触不稳、电池健康度 78%。',
        result: '更换尾插与电池，外观抛光后可出库。',
        technician: '周岚',
        checkedAt: '2026-06-13T09:10:00.000Z'
      },
      quote: {
        items: [
          { id: 'qi-demo-003', partId: 'part-demo-003', source: 'library', name: '尾插组件', cost: 90, price: 180, partSnapshot: { id: 'part-demo-003', supplier: '广州锐讯配件', name: 'iPhone 尾插组件', spec: 'iPhone 13', brand: 'Apple', unitCost: 90 } },
          { id: 'qi-demo-004', partId: 'part-demo-004', source: 'library', name: '电池', cost: 140, price: 260, partSnapshot: { id: 'part-demo-004', supplier: '广州锐讯配件', name: 'iPhone 电池', spec: 'iPhone 13 大容量', brand: 'Apple', unitCost: 140 } },
          { id: 'qi-demo-005', partId: null, source: 'manual', name: '外观清洁抛光', cost: 30, price: 90, partSnapshot: null }
        ],
        costTotal: 260,
        priceTotal: 530,
        confirmed: true,
        confirmedAt: '2026-06-13T10:00:00.000Z'
      },
      refurbishments: [
        {
          id: 'rf-demo-002',
          content: '尾插、电池已更换，整机充放电正常。',
          operator: '罗立',
          hours: 2,
          createdAt: '2026-06-13T16:10:00.000Z'
        }
      ],
      qualityCheck: {
        result: 'pass',
        inspector: '秦望',
        notes: '屏幕触控、相机、充电、Wi-Fi 和通话测试通过。',
        checkedAt: '2026-06-14T08:40:00.000Z'
      },
      delivery: null
    }
  ]
};

function ensureStore() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(defaultStore, null, 2));
  }
}

function readStore() {
  ensureStore();
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeStore(store) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('请求内容过大'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error('JSON 格式不正确'));
      }
    });
  });
}

function required(payload, fields) {
  const missing = fields.filter(field => !String(payload[field] || '').trim());
  if (missing.length) {
    throw new Error(`缺少必填字段：${missing.join(', ')}`);
  }
}

function asNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

const MONEY_MAX = 999999.99;
const MONEY_DECIMALS = 2;

function roundMoney(value) {
  const num = asNumber(value, 0);
  const factor = Math.pow(10, MONEY_DECIMALS);
  return Math.round(num * factor) / factor;
}

function clampMoney(value, min = 0, max = MONEY_MAX) {
  const num = roundMoney(value);
  const minVal = roundMoney(min);
  const maxVal = roundMoney(max);
  if (num < minVal) return minVal;
  if (num > maxVal) return maxVal;
  return num;
}

function toMoney(value, min = 0) {
  return clampMoney(value, min, MONEY_MAX);
}

function safeAdd(a, b) {
  return roundMoney(roundMoney(a) + roundMoney(b));
}

function safeSubtract(a, b) {
  return roundMoney(roundMoney(a) - roundMoney(b));
}

function nowIso() {
  return new Date().toISOString();
}

function nextOrderNo(store) {
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const count = store.workOrders.filter(item => item.orderNo.startsWith(`RW${day}`)).length + 1;
  return `RW${day}${String(count).padStart(3, '0')}`;
}

function getWorkOrder(store, id) {
  return store.workOrders.find(item => item.id === id);
}

function getPart(store, id) {
  return store.parts.find(item => item.id === id);
}

function getPartUsageCount(store, partId) {
  const orderIds = new Set();
  store.workOrders.forEach(order => {
    if (order.quote?.items) {
      const hasPart = order.quote.items.some(item => item.partId === partId);
      if (hasPart) {
        orderIds.add(order.id);
      }
    }
  });
  return orderIds.size;
}

function listParts(store, keyword = '') {
  const kw = String(keyword || '').trim().toLowerCase();
  if (!kw) return store.parts.slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return store.parts.filter(p =>
    p.supplier.toLowerCase().includes(kw) ||
    p.name.toLowerCase().includes(kw) ||
    String(p.brand || '').toLowerCase().includes(kw) ||
    String(p.spec || '').toLowerCase().includes(kw)
  ).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function createPart(store, payload) {
  required(payload, ['supplier', 'name', 'unitCost']);
  const now = nowIso();
  const part = {
    id: `part-${randomUUID()}`,
    supplier: String(payload.supplier).trim(),
    name: String(payload.name).trim(),
    spec: String(payload.spec || '').trim(),
    brand: String(payload.brand || '').trim(),
    unitCost: toMoney(payload.unitCost),
    createdAt: now,
    updatedAt: now
  };
  store.parts.push(part);
  return part;
}

function updatePart(store, id, payload) {
  const part = getPart(store, id);
  if (!part) throw new Error('采购记录不存在');
  required(payload, ['supplier', 'name', 'unitCost']);
  part.supplier = String(payload.supplier).trim();
  part.name = String(payload.name).trim();
  part.spec = String(payload.spec || '').trim();
  part.brand = String(payload.brand || '').trim();
  part.unitCost = toMoney(payload.unitCost);
  part.updatedAt = nowIso();
  return part;
}

function deletePart(store, id) {
  const part = getPart(store, id);
  if (!part) throw new Error('采购记录不存在');
  const usageCount = getPartUsageCount(store, id);
  store.parts = store.parts.filter(p => p.id !== id);
  return { deleted: true, usageCount };
}

function quoteTotals(items) {
  const totals = items.reduce((acc, item) => {
    acc.costTotal = safeAdd(acc.costTotal, item.cost);
    acc.priceTotal = safeAdd(acc.priceTotal, item.price);
    return acc;
  }, { costTotal: 0, priceTotal: 0 });
  return {
    costTotal: toMoney(totals.costTotal),
    priceTotal: toMoney(totals.priceTotal)
  };
}

function normalizeQuoteItems(store, items) {
  const rows = Array.isArray(items) ? items : [];
  const normalized = rows
    .map(item => {
      const partId = item.partId || null;
      const source = partId ? 'library' : 'manual';
      let partSnapshot = null;
      let cost = toMoney(item.cost);
      let name = String(item.name || '').trim();
      let price = toMoney(item.price);

      if (partId) {
        const part = getPart(store, partId);
        if (!part) {
          throw new Error(`采购记录不存在：${partId}`);
        }
        partSnapshot = {
          id: part.id,
          supplier: part.supplier,
          name: part.name,
          spec: part.spec,
          brand: part.brand,
          unitCost: part.unitCost
        };
        cost = toMoney(part.unitCost);
        if (!name) {
          name = part.name;
        }
      }

      return {
        id: item.id || `qi-${randomUUID()}`,
        partId,
        source,
        name,
        cost,
        price,
        partSnapshot
      };
    })
    .filter(item => item.name && item.price > 0);

  if (!normalized.length) {
    throw new Error('至少需要一条报价明细');
  }

  return normalized;
}

function buildOrderView(order) {
  const quote = order.quote || { costTotal: 0, priceTotal: 0, items: [] };
  const partsInfo = quote.items?.length ? {
    libraryCount: quote.items.filter(item => item.source === 'library').length,
    manualCount: quote.items.filter(item => item.source === 'manual').length,
    suppliers: [...new Set(quote.items.filter(item => item.partSnapshot).map(item => item.partSnapshot.supplier))]
  } : { libraryCount: 0, manualCount: 0, suppliers: [] };
  return {
    ...order,
    statusLabel: statusLabels[order.status] || order.status,
    grossProfit: toMoney(safeSubtract(quote.priceTotal, quote.costTotal), -MONEY_MAX),
    canDiagnose: order.status === 'intake',
    canQuote: ['intake', 'quoted'].includes(order.status) && Boolean(order.diagnosis),
    canApprove: order.status === 'quoted' && order.quote && !order.quote.confirmed,
    canRefurbish: ['approved', 'refurbishing'].includes(order.status),
    canQualityCheck: ['refurbishing', 'qc'].includes(order.status) && order.refurbishments.length > 0,
    canDeliver: order.status === 'ready',
    partsInfo
  };
}

function getDashboard(store) {
  const orders = store.workOrders
    .slice()
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .map(buildOrderView);
  const active = orders.filter(item => !['delivered', 'cancelled'].includes(item.status));
  const quotedAmount = toMoney(orders.reduce((sum, item) => sum + (item.quote?.priceTotal || 0), 0));
  const grossProfit = toMoney(orders.reduce((sum, item) => sum + item.grossProfit, 0), -MONEY_MAX);

  return {
    statuses: statusLabels,
    stats: {
      total: orders.length,
      pendingDiagnosis: orders.filter(item => item.status === 'intake').length,
      inRefurbishment: orders.filter(item => ['approved', 'refurbishing', 'qc'].includes(item.status)).length,
      ready: orders.filter(item => item.status === 'ready').length,
      quotedAmount,
      grossProfit
    },
    active,
    orders,
    parts: listParts(store)
  };
}

function createWorkOrder(store, payload) {
  required(payload, ['customerName', 'customerPhone', 'category', 'brand', 'model', 'appearance']);
  const now = nowIso();
  const order = {
    id: `wo-${randomUUID()}`,
    orderNo: nextOrderNo(store),
    status: 'intake',
    priority: payload.priority || 'normal',
    source: String(payload.source || '门店回收').trim(),
    createdAt: now,
    updatedAt: now,
    customer: {
      name: String(payload.customerName).trim(),
      phone: String(payload.customerPhone).trim()
    },
    device: {
      category: String(payload.category).trim(),
      brand: String(payload.brand).trim(),
      model: String(payload.model).trim(),
      serialNo: String(payload.serialNo || '').trim(),
      appearance: String(payload.appearance).trim(),
      accessories: String(payload.accessories || '无').trim()
    },
    diagnosis: null,
    quote: null,
    refurbishments: [],
    qualityCheck: null,
    delivery: null
  };
  store.workOrders.push(order);
  return buildOrderView(order);
}

function addDiagnosis(order, payload) {
  required(payload, ['fault', 'result', 'technician']);
  order.diagnosis = {
    fault: String(payload.fault).trim(),
    result: String(payload.result).trim(),
    technician: String(payload.technician).trim(),
    checkedAt: nowIso()
  };
  if (order.status === 'intake') {
    order.status = 'quoted';
  }
  order.updatedAt = nowIso();
}

function saveQuote(store, order, payload) {
  if (!order.diagnosis) {
    throw new Error('请先完成诊断再报价');
  }
  const items = normalizeQuoteItems(store, payload.items);
  const totals = quoteTotals(items);
  order.quote = {
    items,
    ...totals,
    confirmed: false,
    confirmedAt: null
  };
  order.status = 'quoted';
  order.updatedAt = nowIso();
}

function confirmQuote(order) {
  if (!order.quote) {
    throw new Error('请先保存报价');
  }
  order.quote.confirmed = true;
  order.quote.confirmedAt = nowIso();
  order.status = 'approved';
  order.updatedAt = nowIso();
}

function addRefurbishment(order, payload) {
  if (!order.quote?.confirmed) {
    throw new Error('客户确认报价后才能开始翻新');
  }
  required(payload, ['content', 'operator']);
  order.refurbishments.push({
    id: `rf-${randomUUID()}`,
    content: String(payload.content).trim(),
    operator: String(payload.operator).trim(),
    hours: Math.max(0, asNumber(payload.hours)),
    createdAt: nowIso()
  });
  order.status = 'refurbishing';
  order.updatedAt = nowIso();
}

function qualityCheck(order, payload) {
  if (!order.refurbishments.length) {
    throw new Error('请先记录翻新动作再质检');
  }
  required(payload, ['result', 'inspector']);
  order.qualityCheck = {
    result: payload.result === 'fail' ? 'fail' : 'pass',
    inspector: String(payload.inspector).trim(),
    notes: String(payload.notes || '').trim(),
    checkedAt: nowIso()
  };
  order.status = order.qualityCheck.result === 'pass' ? 'ready' : 'refurbishing';
  order.updatedAt = nowIso();
}

function deliver(order, payload) {
  if (order.status !== 'ready') {
    throw new Error('质检通过后才能交付');
  }
  required(payload, ['receiver', 'method']);

  const payableAmount = toMoney(order.quote?.priceTotal || 0);
  const discountInput = toMoney(payload.discount || 0);
  const discount = Math.min(discountInput, payableAmount);
  const paidAmount = toMoney(Math.max(0, payableAmount - discount));

  order.delivery = {
    receiver: String(payload.receiver).trim(),
    method: String(payload.method).trim(),
    notes: String(payload.notes || '').trim(),
    payableAmount,
    discount,
    paidAmount,
    deliveredAt: nowIso()
  };
  order.status = 'delivered';
  order.updatedAt = nowIso();
}

function cancelOrder(order, payload) {
  if (order.status === 'delivered') {
    throw new Error('已交付工单不能取消');
  }
  order.status = 'cancelled';
  order.cancelReason = String(payload.reason || '手动取消').trim();
  order.updatedAt = nowIso();
}

async function handleApi(req, res, pathname) {
  const store = readStore();

  if (req.method === 'GET' && pathname === '/api/dashboard') {
    sendJson(res, 200, getDashboard(store));
    return;
  }

  const partMatch = pathname.match(/^\/api\/parts\/([^/]+)$/);
  if (partMatch) {
    const [, partId] = partMatch;
    const part = getPart(store, partId);
    if (!part) {
      sendError(res, 404, '采购记录不存在');
      return;
    }

    if (req.method === 'GET') {
      const usageCount = getPartUsageCount(store, partId);
      sendJson(res, 200, { ...part, usageCount });
      return;
    }

    if (req.method === 'PUT') {
      const payload = await readBody(req);
      const updated = updatePart(store, partId, payload);
      writeStore(store);
      sendJson(res, 200, updated);
      return;
    }

    if (req.method === 'DELETE') {
      const result = deletePart(store, partId);
      writeStore(store);
      sendJson(res, 200, result);
      return;
    }

    sendError(res, 405, '请求方法不支持');
    return;
  }

  if (req.method === 'GET' && pathname === '/api/parts') {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const keyword = url.searchParams.get('keyword') || '';
    sendJson(res, 200, listParts(store, keyword));
    return;
  }

  if (req.method === 'POST' && pathname === '/api/parts') {
    const payload = await readBody(req);
    const part = createPart(store, payload);
    writeStore(store);
    sendJson(res, 201, part);
    return;
  }

  if (req.method === 'POST' && pathname === '/api/workorders') {
    const payload = await readBody(req);
    const order = createWorkOrder(store, payload);
    writeStore(store);
    sendJson(res, 201, order);
    return;
  }

  const match = pathname.match(/^\/api\/workorders\/([^/]+)(?:\/([^/]+))?$/);
  if (!match) {
    sendError(res, 404, '接口不存在');
    return;
  }

  const [, id, action] = match;
  const order = getWorkOrder(store, id);
  if (!order) {
    sendError(res, 404, '工单不存在');
    return;
  }

  if (req.method === 'GET' && !action) {
    sendJson(res, 200, buildOrderView(order));
    return;
  }

  if (req.method !== 'POST') {
    sendError(res, 405, '请求方法不支持');
    return;
  }

  const payload = await readBody(req);
  if (action === 'diagnosis') addDiagnosis(order, payload);
  else if (action === 'quote') saveQuote(store, order, payload);
  else if (action === 'approve') confirmQuote(order);
  else if (action === 'refurbishment') addRefurbishment(order, payload);
  else if (action === 'quality-check') qualityCheck(order, payload);
  else if (action === 'deliver') deliver(order, payload);
  else if (action === 'cancel') cancelOrder(order, payload);
  else {
    sendError(res, 404, '工单动作不存在');
    return;
  }

  writeStore(store);
  sendJson(res, 200, buildOrderView(order));
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml; charset=utf-8'
  }[ext] || 'application/octet-stream';
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(FRONTEND_DIR, safePath));
  if (!filePath.startsWith(FRONTEND_DIR)) {
    sendError(res, 403, '访问被拒绝');
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendError(res, 404, '页面不存在');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType(filePath) });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url.pathname);
      return;
    }
    serveStatic(req, res, url.pathname);
  } catch (error) {
    sendError(res, 400, error.message || '请求处理失败');
  }
});

ensureStore();
server.listen(PORT, () => {
  console.log(`rw-refurbish server running at http://localhost:${PORT}`);
});
