const state = {
  dashboard: null,
  statusFilter: 'all',
  pendingSubmit: null,
  activeTab: 'orders',
  partSearch: ''
};

const money = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  maximumFractionDigits: 0
});

const MONEY_MAX = 999999.99;
const MONEY_DECIMALS = 2;

function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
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

function formatMoney(value) {
  return money.format(roundMoney(value));
}

const els = {
  statusFilter: document.querySelector('#statusFilter'),
  refreshBtn: document.querySelector('#refreshBtn'),
  intakeForm: document.querySelector('#intakeForm'),
  formMessage: document.querySelector('#formMessage'),
  orderList: document.querySelector('#orderList'),
  totalOrders: document.querySelector('#totalOrders'),
  pendingDiagnosis: document.querySelector('#pendingDiagnosis'),
  inRefurbishment: document.querySelector('#inRefurbishment'),
  readyCount: document.querySelector('#readyCount'),
  quotedAmount: document.querySelector('#quotedAmount'),
  grossProfit: document.querySelector('#grossProfit'),
  actionDialog: document.querySelector('#actionDialog'),
  actionForm: document.querySelector('#actionForm'),
  closeDialogBtn: document.querySelector('#closeDialogBtn'),
  dialogCancelBtn: document.querySelector('#dialogCancelBtn'),
  dialogTitle: document.querySelector('#dialogTitle'),
  dialogBody: document.querySelector('#dialogBody'),
  dialogSubmitBtn: document.querySelector('#dialogSubmitBtn'),
  tabButtons: document.querySelectorAll('.tab-btn'),
  tabContents: document.querySelectorAll('.tab-content'),
  partsList: document.querySelector('#partsList'),
  partSearch: document.querySelector('#partSearch'),
  addPartBtn: document.querySelector('#addPartBtn')
};

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || '请求失败');
  }
  return data;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function badgeClass(order) {
  if (['delivered', 'ready'].includes(order.status)) return 'done';
  if (['intake', 'quoted', 'approved'].includes(order.status)) return 'warning';
  if (order.status === 'cancelled') return 'danger';
  return '';
}

async function loadDashboard() {
  state.dashboard = await request('/api/dashboard');
  render();
}

function renderStatusOptions() {
  const current = state.statusFilter;
  els.statusFilter.innerHTML = [
    '<option value="all">全部状态</option>',
    ...Object.entries(state.dashboard.statuses).map(([value, label]) => `<option value="${value}">${label}</option>`)
  ].join('');
  els.statusFilter.value = current;
}

function renderStats() {
  const stats = state.dashboard.stats;
  els.totalOrders.textContent = stats.total;
  els.pendingDiagnosis.textContent = stats.pendingDiagnosis;
  els.inRefurbishment.textContent = stats.inRefurbishment;
  els.readyCount.textContent = stats.ready;
  els.quotedAmount.textContent = formatMoney(stats.quotedAmount);
  els.grossProfit.textContent = formatMoney(stats.grossProfit);
}

function renderOrders() {
  const orders = state.dashboard.orders.filter(order => {
    return state.statusFilter === 'all' || order.status === state.statusFilter;
  });

  if (!orders.length) {
    els.orderList.innerHTML = '<div class="empty">当前筛选下没有工单</div>';
    return;
  }

  els.orderList.innerHTML = orders.map(order => {
    const quote = order.quote;
    const qcText = order.qualityCheck
      ? `${order.qualityCheck.result === 'pass' ? '质检通过' : '质检退回'}：${escapeHtml(order.qualityCheck.notes || '无备注')}`
      : '尚未质检';
    const refurbishText = order.refurbishments.length
      ? order.refurbishments.map(item => `${escapeHtml(item.operator)} ${escapeHtml(item.content)} (${item.hours}h)`).join('；')
      : '尚未记录翻新动作';

    const partsInfo = order.partsInfo || { libraryCount: 0, manualCount: 0, suppliers: [] };
    const partsSummary = partsInfo.libraryCount > 0
      ? `<span class="info-chip">采购库：${partsInfo.libraryCount} 项 · 供应商 ${partsInfo.suppliers.length} 家</span>`
      : '';

    const partsSection = quote?.items?.length ? `
      <div class="parts-section">
        <h4>报价明细 · 零部件关联</h4>
        ${quote.items.map(item => `
          <div class="part-item">
            <div>
              <span class="part-badge ${item.source === 'manual' ? 'manual' : ''}">${item.source === 'library' ? '采购库' : '手动'}</span>
              <strong>${escapeHtml(item.name)}</strong>
              ${item.partSnapshot ? `<div class="part-supplier">供应商：${escapeHtml(item.partSnapshot.supplier)} · ${escapeHtml(item.partSnapshot.name)}${item.partSnapshot.spec ? ' · ' + escapeHtml(item.partSnapshot.spec) : ''}</div>` : ''}
            </div>
            <div>成本 ${money.format(item.cost)} · 报价 ${money.format(item.price)}</div>
          </div>
        `).join('')}
      </div>
    ` : '';

    const settlementSection = order.delivery && order.status === 'delivered' ? `
      <div class="parts-section">
        <h4>结算信息</h4>
        <div class="part-item">
          <div>应收金额</div>
          <div>${formatMoney(order.delivery.payableAmount || 0)}</div>
        </div>
        <div class="part-item">
          <div>优惠金额</div>
          <div style="color: var(--danger);">-${formatMoney(order.delivery.discount || 0)}</div>
        </div>
        <div class="part-item" style="font-weight: bold; border-top: 1px dashed var(--border); padding-top: 8px;">
          <div>实付金额</div>
          <div style="color: var(--primary);">${formatMoney(order.delivery.paidAmount || 0)}</div>
        </div>
      </div>
    ` : '';

    return `
      <article class="order-card">
        <div class="card-main">
          <div>
            <div class="badge-row">
              <span class="badge ${badgeClass(order)}">${escapeHtml(order.statusLabel)}</span>
              <span class="badge">${order.priority === 'urgent' ? '加急' : order.priority === 'low' ? '低优先级' : '普通'}</span>
              <span class="badge">${escapeHtml(order.source)}</span>
            </div>
            <h3>${escapeHtml(order.orderNo)} · ${escapeHtml(order.device.brand)} ${escapeHtml(order.device.model)}</h3>
            <p class="meta">
              ${escapeHtml(order.customer.name)} ${escapeHtml(order.customer.phone)}<br>
              ${escapeHtml(order.device.category)} · ${escapeHtml(order.device.appearance)} · 序列号 ${escapeHtml(order.device.serialNo || '未填')}
            </p>
          </div>
          <div class="quote-row">
            <span class="quote-chip">报价<strong>${formatMoney(quote?.priceTotal || 0)}</strong></span>
            <span class="quote-chip">成本<strong>${formatMoney(quote?.costTotal || 0)}</strong></span>
            <span class="quote-chip">毛利<strong>${formatMoney(order.grossProfit || 0)}</strong></span>
          </div>
        </div>

        <div class="info-row">
          <span class="info-chip">诊断：${escapeHtml(order.diagnosis?.result || '未诊断')}</span>
          <span class="info-chip">翻新：${order.refurbishments.length} 条记录</span>
          <span class="info-chip">${qcText}</span>
          ${partsSummary}
        </div>

        <div class="timeline">
          <p><strong>问题：</strong>${escapeHtml(order.diagnosis?.fault || '等待技师诊断')}</p>
          <p><strong>翻新记录：</strong>${refurbishText}</p>
          <p><strong>更新：</strong>${formatTime(order.updatedAt)}</p>
        </div>

        ${partsSection}

        ${settlementSection}

        <div class="card-actions">
          <button class="secondary-btn" data-action="diagnosis" data-id="${order.id}" ${order.status === 'cancelled' || order.status === 'delivered' ? 'disabled' : ''}>诊断</button>
          <button class="secondary-btn" data-action="quote" data-id="${order.id}" ${!order.canQuote ? 'disabled' : ''}>报价</button>
          <button class="primary-btn" data-action="approve" data-id="${order.id}" ${!order.canApprove ? 'disabled' : ''}>确认报价</button>
          <button class="secondary-btn" data-action="refurbishment" data-id="${order.id}" ${!order.canRefurbish ? 'disabled' : ''}>翻新记录</button>
          <button class="secondary-btn" data-action="quality-check" data-id="${order.id}" ${!order.canQualityCheck ? 'disabled' : ''}>质检</button>
          <button class="primary-btn" data-action="deliver" data-id="${order.id}" ${!order.canDeliver ? 'disabled' : ''}>交付</button>
          <button class="danger-btn" data-action="cancel" data-id="${order.id}" ${order.status === 'delivered' || order.status === 'cancelled' ? 'disabled' : ''}>取消</button>
        </div>
      </article>
    `;
  }).join('');
}

function render() {
  if (!state.dashboard) return;
  renderStatusOptions();
  renderStats();
  renderOrders();
  renderParts();
}

function switchTab(tabName) {
  state.activeTab = tabName;
  els.tabButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  els.tabContents.forEach(content => {
    content.classList.toggle('active', content.id === `tab-${tabName}`);
  });
}

function getFilteredParts() {
  const parts = state.dashboard?.parts || [];
  const kw = state.partSearch.toLowerCase().trim();
  if (!kw) return parts;
  return parts.filter(p =>
    p.supplier.toLowerCase().includes(kw) ||
    p.name.toLowerCase().includes(kw) ||
    String(p.brand || '').toLowerCase().includes(kw) ||
    String(p.spec || '').toLowerCase().includes(kw)
  );
}

function renderParts() {
  const parts = getFilteredParts();
  if (!parts.length) {
    els.partsList.innerHTML = '<div class="empty">暂无采购记录</div>';
    return;
  }

  els.partsList.innerHTML = parts.map(part => {
    const usageCount = state.dashboard?.orders?.reduce((count, order) => {
      if (order.quote?.items?.some(item => item.partId === part.id)) {
        return count + 1;
      }
      return count;
    }, 0) || 0;

    return `
      <div class="part-card">
        <div class="part-main">
          <h3>
            ${escapeHtml(part.name)}
            ${usageCount > 0 ? `<span class="usage-badge">已关联 ${usageCount} 个工单</span>` : ''}
          </h3>
          <p class="part-meta">
            <strong>供应商：</strong>${escapeHtml(part.supplier)}
            ${part.brand ? `<br><strong>品牌：</strong>${escapeHtml(part.brand)}` : ''}
            ${part.spec ? `<br><strong>规格：</strong>${escapeHtml(part.spec)}` : ''}
            <br><strong>更新：</strong>${formatTime(part.updatedAt)}
          </p>
          <div class="part-price">${money.format(part.unitCost)}</div>
        </div>
        <div class="part-actions">
          <button class="secondary-btn" data-part-action="edit" data-part-id="${part.id}">编辑</button>
          <button class="danger-btn" data-part-action="delete" data-part-id="${part.id}">删除</button>
        </div>
      </div>
    `;
  }).join('');
}

function findPart(id) {
  return state.dashboard?.parts?.find(p => p.id === id);
}

async function loadParts() {
  try {
    const parts = await request(`/api/parts?keyword=${encodeURIComponent(state.partSearch)}`);
    if (state.dashboard) {
      state.dashboard.parts = parts;
      renderParts();
    }
  } catch (error) {
    console.error('加载零部件失败:', error);
  }
}

function partDialog(part = null) {
  const isEdit = Boolean(part);
  const title = isEdit ? '编辑采购记录' : '新增采购记录';
  openDialog(title, `
    <label class="full">
      供应商
      <input name="supplier" required value="${escapeHtml(part?.supplier || '')}" placeholder="如：深圳恒信电子" />
    </label>
    <label class="full">
      零件名称
      <input name="name" required value="${escapeHtml(part?.name || '')}" placeholder="如：笔记本电池" />
    </label>
    <label>
      品牌
      <input name="brand" value="${escapeHtml(part?.brand || '')}" placeholder="如：Lenovo" />
    </label>
    <label>
      规格
      <input name="spec" value="${escapeHtml(part?.spec || '')}" placeholder="如：ThinkPad T14 内置" />
    </label>
    <label class="full">
      单价（成本）
      <input name="unitCost" type="number" min="0" step="0.01" required value="${part?.unitCost ?? ''}" placeholder="如：260" />
    </label>
  `, isEdit ? '保存修改' : '新增', async payload => {
    if (isEdit) {
      await request(`/api/parts/${part.id}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await request('/api/parts', { method: 'POST', body: JSON.stringify(payload) });
    }
  });
}

async function deletePartDialog(part) {
  const detail = await request(`/api/parts/${part.id}`);
  const usageCount = detail.usageCount || 0;

  let confirmText = `确定要删除「${escapeHtml(part.name)}」吗？`;
  if (usageCount > 0) {
    confirmText = `该采购记录已关联 <strong>${usageCount}</strong> 个工单。删除后，已关联的报价明细将保留快照数据不受影响。确定要删除吗？`;
  }

  openDialog('删除采购记录', `
    <p class="full">${confirmText}</p>
    <p class="full" style="color: var(--muted); font-size: 13px;">
      供应商：${escapeHtml(part.supplier)}<br>
      单价：${money.format(part.unitCost)}
    </p>
  `, '确认删除', async () => {
    await request(`/api/parts/${part.id}`, { method: 'DELETE' });
  });
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function submitIntake(event) {
  event.preventDefault();
  els.formMessage.textContent = '';
  try {
    await request('/api/workorders', {
      method: 'POST',
      body: JSON.stringify(formValues(els.intakeForm))
    });
    els.formMessage.textContent = '工单已创建';
    await loadDashboard();
  } catch (error) {
    els.formMessage.textContent = error.message;
  }
}

function findOrder(id) {
  return state.dashboard.orders.find(order => order.id === id);
}

function openDialog(title, bodyHtml, submitText, onSubmit) {
  els.dialogTitle.textContent = title;
  els.dialogBody.innerHTML = bodyHtml;
  els.dialogSubmitBtn.textContent = submitText;
  state.pendingSubmit = onSubmit;
  els.actionDialog.showModal();
}

function diagnosisDialog(order) {
  openDialog(`诊断 ${order.orderNo}`, `
    <label class="full">故障描述<textarea name="fault" required>${escapeHtml(order.diagnosis?.fault || '')}</textarea></label>
    <label class="full">诊断结果<textarea name="result" required>${escapeHtml(order.diagnosis?.result || '')}</textarea></label>
    <label>技师<input name="technician" required value="${escapeHtml(order.diagnosis?.technician || '周岚')}" /></label>
  `, '保存诊断', async payload => {
    await request(`/api/workorders/${order.id}/diagnosis`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function quoteDialog(order) {
  const items = order.quote?.items?.length ? order.quote.items : [
    { name: '主要配件', cost: 120, price: 220, partId: null, source: 'manual', partSnapshot: null }
  ];
  const parts = state.dashboard?.parts || [];

  const buildQuoteLine = (item, index) => {
    const isLibrary = item.source === 'library' && item.partId;
    const partOptions = parts.map(p =>
      `<option value="${p.id}" ${item.partId === p.id ? 'selected' : ''}>${escapeHtml(p.name)} - ${escapeHtml(p.supplier)} (${money.format(p.unitCost)})</option>`
    ).join('');

    return `
      <div class="quote-line" data-line-index="${index}">
        <div class="source-toggle">
          <label><input type="radio" name="source_${index}" value="manual" ${!isLibrary ? 'checked' : ''} data-source-toggle /> 手动填写</label>
          <label><input type="radio" name="source_${index}" value="library" ${isLibrary ? 'checked' : ''} data-source-toggle /> 从采购库选取</label>
        </div>

        <div class="part-select" data-part-select style="${isLibrary ? 'display: block;' : 'display: none;'}">
          <select name="partId_${index}" data-part-id>
            <option value="">-- 请选择零部件 --</option>
            ${partOptions}
          </select>
        </div>

        ${item.partSnapshot ? `
          <div class="part-info" data-part-info>
            <strong>当前快照：</strong>${escapeHtml(item.partSnapshot.supplier)} · ${escapeHtml(item.partSnapshot.name)}${item.partSnapshot.spec ? ' · ' + escapeHtml(item.partSnapshot.spec) : ''} · 成本 ${money.format(item.partSnapshot.unitCost)}
            <br><span style="opacity: 0.8;">注：此为报价时的快照数据，不受后续采购记录变更影响</span>
          </div>
        ` : ''}

        <input name="itemName" required value="${escapeHtml(item.name)}" placeholder="项目" data-item-name />
        <input name="itemCost" type="number" min="0" required value="${item.cost}" placeholder="成本" data-item-cost />
        <input name="itemPrice" type="number" min="0" required value="${item.price}" placeholder="报价" />
        <input type="hidden" name="itemPartId" value="${item.partId || ''}" data-item-part-id />
        <input type="hidden" name="itemId" value="${item.id || ''}" />
      </div>
    `;
  };

  const linesHtml = items.map((item, i) => buildQuoteLine(item, i)).join('') + `
    <div class="quote-line" data-line-index="${items.length}">
      <div class="source-toggle">
        <label><input type="radio" name="source_${items.length}" value="manual" checked data-source-toggle /> 手动填写</label>
        <label><input type="radio" name="source_${items.length}" value="library" data-source-toggle /> 从采购库选取</label>
      </div>
      <div class="part-select" data-part-select style="display: none;">
        <select name="partId_${items.length}" data-part-id>
          <option value="">-- 请选择零部件 --</option>
          ${parts.map(p => `<option value="${p.id}">${escapeHtml(p.name)} - ${escapeHtml(p.supplier)} (${money.format(p.unitCost)})</option>`).join('')}
        </select>
      </div>
      <input name="itemName" value="" placeholder="项目" data-item-name />
      <input name="itemCost" type="number" min="0" value="" placeholder="成本" data-item-cost />
      <input name="itemPrice" type="number" min="0" value="" placeholder="报价" />
      <input type="hidden" name="itemPartId" value="" data-item-part-id />
      <input type="hidden" name="itemId" value="" />
    </div>
  `;

  openDialog(`报价 ${order.orderNo}`, `
    <div class="quote-lines" data-quote-lines>
      ${linesHtml}
    </div>
    <p class="full" style="color: var(--muted); font-size: 12px; margin: 0;">
      提示：从采购库选取的零部件会自动带入成本价并保存快照，后续采购记录变更不影响已保存的报价。
    </p>
  `, '保存报价', async payload => {
    const form = els.actionForm;
    const formData = new FormData(form);

    const lineElements = form.querySelectorAll('[data-line-index]');
    const itemsPayload = [];

    lineElements.forEach((lineEl, index) => {
      const name = formData.getAll('itemName')[index] || '';
      const cost = toMoney(formData.getAll('itemCost')[index] || 0);
      const price = toMoney(formData.getAll('itemPrice')[index] || 0);
      const partId = formData.getAll('itemPartId')[index] || null;
      const id = formData.getAll('itemId')[index] || null;

      if (name && price > 0) {
        itemsPayload.push({
          id,
          name,
          cost,
          price,
          partId
        });
      }
    });

    await request(`/api/workorders/${order.id}/quote`, {
      method: 'POST',
      body: JSON.stringify({ items: itemsPayload })
    });
  });

  setTimeout(() => {
    const form = els.actionForm;
    const lineElements = form.querySelectorAll('[data-line-index]');

    lineElements.forEach(lineEl => {
      const sourceToggles = lineEl.querySelectorAll('[data-source-toggle]');
      const partSelect = lineEl.querySelector('[data-part-select]');
      const partIdSelect = lineEl.querySelector('[data-part-id]');
      const itemName = lineEl.querySelector('[data-item-name]');
      const itemCost = lineEl.querySelector('[data-item-cost]');
      const itemPartId = lineEl.querySelector('[data-item-part-id]');

      sourceToggles.forEach(toggle => {
        toggle.addEventListener('change', () => {
          const isLibrary = lineEl.querySelector('[data-source-toggle]:checked')?.value === 'library';
          partSelect.style.display = isLibrary ? 'block' : 'none';
          if (!isLibrary) {
            partIdSelect.value = '';
            itemPartId.value = '';
          }
        });
      });

      partIdSelect.addEventListener('change', () => {
        const selectedPartId = partIdSelect.value;
        itemPartId.value = selectedPartId;
        if (selectedPartId) {
          const part = parts.find(p => p.id === selectedPartId);
          if (part) {
            itemName.value = part.name;
            itemCost.value = part.unitCost;
          }
        }
      });

      const itemPrice = lineEl.querySelector('input[name="itemPrice"]');
      [itemCost, itemPrice].forEach(input => {
        input.addEventListener('blur', () => {
          if (input.value !== '') {
            input.value = toMoney(input.value);
          }
        });
      });
    });

    const addNewLine = () => {
      const linesContainer = form.querySelector('[data-quote-lines]');
      const currentLines = linesContainer.querySelectorAll('[data-line-index]');
      const newIndex = currentLines.length;

      const newLine = document.createElement('div');
      newLine.className = 'quote-line';
      newLine.setAttribute('data-line-index', newIndex);
      newLine.innerHTML = `
        <div class="source-toggle">
          <label><input type="radio" name="source_${newIndex}" value="manual" checked data-source-toggle /> 手动填写</label>
          <label><input type="radio" name="source_${newIndex}" value="library" data-source-toggle /> 从采购库选取</label>
        </div>
        <div class="part-select" data-part-select style="display: none;">
          <select name="partId_${newIndex}" data-part-id>
            <option value="">-- 请选择零部件 --</option>
            ${parts.map(p => `<option value="${p.id}">${escapeHtml(p.name)} - ${escapeHtml(p.supplier)} (${money.format(p.unitCost)})</option>`).join('')}
          </select>
        </div>
        <input name="itemName" value="" placeholder="项目" data-item-name />
        <input name="itemCost" type="number" min="0" value="" placeholder="成本" data-item-cost />
        <input name="itemPrice" type="number" min="0" value="" placeholder="报价" />
        <input type="hidden" name="itemPartId" value="" data-item-part-id />
        <input type="hidden" name="itemId" value="" />
      `;

      linesContainer.appendChild(newLine);

      const newSourceToggles = newLine.querySelectorAll('[data-source-toggle]');
      const newPartSelect = newLine.querySelector('[data-part-select]');
      const newPartIdSelect = newLine.querySelector('[data-part-id]');
      const newItemName = newLine.querySelector('[data-item-name]');
      const newItemCost = newLine.querySelector('[data-item-cost]');
      const newItemPartId = newLine.querySelector('[data-item-part-id]');

      newSourceToggles.forEach(toggle => {
        toggle.addEventListener('change', () => {
          const isLibrary = newLine.querySelector('[data-source-toggle]:checked')?.value === 'library';
          newPartSelect.style.display = isLibrary ? 'block' : 'none';
          if (!isLibrary) {
            newPartIdSelect.value = '';
            newItemPartId.value = '';
          }
        });
      });

      newPartIdSelect.addEventListener('change', () => {
        const selectedPartId = newPartIdSelect.value;
        newItemPartId.value = selectedPartId;
        if (selectedPartId) {
          const part = parts.find(p => p.id === selectedPartId);
          if (part) {
            newItemName.value = part.name;
            newItemCost.value = part.unitCost;
          }
        }
      });

      const newItemPrice = newLine.querySelector('input[name="itemPrice"]');
      [newItemCost, newItemPrice].forEach(input => {
        input.addEventListener('blur', () => {
          if (input.value !== '') {
            input.value = toMoney(input.value);
          }
        });
      });

      newItemName.addEventListener('input', () => {
        const allLines = linesContainer.querySelectorAll('[data-line-index]');
        const lastLine = allLines[allLines.length - 1];
        const lastName = lastLine.querySelector('[data-item-name]').value.trim();
        if (lastName && lastLine === newLine) {
          addNewLine();
        }
      });
    };

    lineElements.forEach(lineEl => {
      const itemName = lineEl.querySelector('[data-item-name]');
      itemName.addEventListener('input', () => {
        const linesContainer = form.querySelector('[data-quote-lines]');
        const allLines = linesContainer.querySelectorAll('[data-line-index]');
        const lastLine = allLines[allLines.length - 1];
        const lastName = lastLine.querySelector('[data-item-name]').value.trim();
        if (lastName && lastLine === lineEl) {
          addNewLine();
        }
      });
    });
  }, 50);
}

function approveDialog(order) {
  openDialog(`确认报价 ${order.orderNo}`, `
    <p class="full">客户已确认报价 ${money.format(order.quote?.priceTotal || 0)}，确认后工单进入待翻新。</p>
  `, '确认', async () => {
    await request(`/api/workorders/${order.id}/approve`, { method: 'POST', body: '{}' });
  });
}

function refurbishmentDialog(order) {
  openDialog(`翻新记录 ${order.orderNo}`, `
    <label class="full">处理内容<textarea name="content" required>更换损耗件并完成整机清洁，功能复测正常。</textarea></label>
    <label>操作人<input name="operator" required value="陈一" /></label>
    <label>工时<input name="hours" type="number" min="0" step="0.5" value="1.5" /></label>
  `, '保存记录', async payload => {
    await request(`/api/workorders/${order.id}/refurbishment`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function qualityCheckDialog(order) {
  openDialog(`质检 ${order.orderNo}`, `
    <label>结果
      <select name="result">
        <option value="pass">通过</option>
        <option value="fail">退回翻新</option>
      </select>
    </label>
    <label>质检人<input name="inspector" required value="秦望" /></label>
    <label class="full">备注<textarea name="notes">外观、开机、充电、联网、核心功能测试通过。</textarea></label>
  `, '保存质检', async payload => {
    await request(`/api/workorders/${order.id}/quality-check`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function deliverDialog(order) {
  const payableAmount = toMoney(order.quote?.priceTotal || 0);

  openDialog(`交付 ${order.orderNo}`, `
    <div class="settlement-summary" style="background: var(--bg-muted); padding: 12px 16px; border-radius: 8px; margin-bottom: 12px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
        <span style="color: var(--muted);">应收金额</span>
        <strong data-payable-amount>${formatMoney(payableAmount)}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
        <span style="color: var(--muted);">优惠金额</span>
        <span style="color: var(--danger);" data-discount-display>¥0.00</span>
      </div>
      <div style="display: flex; justify-content: space-between; border-top: 1px dashed var(--border); padding-top: 8px; margin-top: 8px;">
        <span style="color: var(--text);">实付金额</span>
        <strong style="font-size: 16px; color: var(--primary);" data-paid-amount>${formatMoney(payableAmount)}</strong>
      </div>
    </div>
    <label>优惠金额
      <input name="discount" type="number" min="0" step="0.01" value="0" placeholder="输入优惠金额" data-discount-input />
    </label>
    <label>接收人<input name="receiver" required value="${escapeHtml(order.customer.name)}" /></label>
    <label>交付方式
      <select name="method">
        <option>门店自提</option>
        <option>顺丰寄送</option>
        <option>批量出库</option>
      </select>
    </label>
    <label class="full">备注<textarea name="notes">已告知质保范围和设备检测结果。</textarea></label>
  `, '确认交付', async payload => {
    payload.discount = toMoney(payload.discount || 0);
    await request(`/api/workorders/${order.id}/deliver`, { method: 'POST', body: JSON.stringify(payload) });
  });

  setTimeout(() => {
    const form = els.actionForm;
    const discountInput = form.querySelector('[data-discount-input]');
    const discountDisplay = form.querySelector('[data-discount-display]');
    const paidAmountDisplay = form.querySelector('[data-paid-amount]');

    const updateSettlement = () => {
      const discountRaw = Number(discountInput.value || 0);
      const discount = clampMoney(discountRaw, 0, payableAmount);
      const paid = toMoney(Math.max(0, payableAmount - discount));

      discountInput.value = discount;
      discountDisplay.textContent = formatMoney(discount);
      paidAmountDisplay.textContent = formatMoney(paid);
    };

    discountInput.addEventListener('input', updateSettlement);
    discountInput.addEventListener('blur', updateSettlement);
  }, 50);
}

function cancelDialog(order) {
  openDialog(`取消 ${order.orderNo}`, `
    <label class="full">取消原因<textarea name="reason" required>客户取消翻新。</textarea></label>
  `, '确认取消', async payload => {
    await request(`/api/workorders/${order.id}/cancel`, { method: 'POST', body: JSON.stringify(payload) });
  });
}

function handleOrderAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const order = findOrder(button.dataset.id);
  if (!order) return;

  const dialogs = {
    diagnosis: diagnosisDialog,
    quote: quoteDialog,
    approve: approveDialog,
    refurbishment: refurbishmentDialog,
    'quality-check': qualityCheckDialog,
    deliver: deliverDialog,
    cancel: cancelDialog
  };
  dialogs[button.dataset.action]?.(order);
}

async function submitAction(event) {
  event.preventDefault();
  if (!state.pendingSubmit) return;
  const payload = formValues(els.actionForm);
  els.dialogSubmitBtn.disabled = true;
  try {
    await state.pendingSubmit(payload);
    els.actionDialog.close();
    await loadDashboard();
  } catch (error) {
    alert(error.message);
  } finally {
    els.dialogSubmitBtn.disabled = false;
  }
}

els.refreshBtn.addEventListener('click', loadDashboard);
els.statusFilter.addEventListener('change', event => {
  state.statusFilter = event.target.value;
  renderOrders();
});
els.intakeForm.addEventListener('submit', submitIntake);
els.orderList.addEventListener('click', handleOrderAction);
els.actionForm.addEventListener('submit', submitAction);
els.closeDialogBtn.addEventListener('click', () => els.actionDialog.close());
els.dialogCancelBtn.addEventListener('click', () => els.actionDialog.close());

els.tabButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    switchTab(btn.dataset.tab);
  });
});

els.addPartBtn?.addEventListener('click', () => {
  partDialog();
});

els.partSearch?.addEventListener('input', event => {
  state.partSearch = event.target.value;
  renderParts();
});

els.partsList?.addEventListener('click', event => {
  const actionBtn = event.target.closest('button[data-part-action]');
  if (!actionBtn) return;
  const partId = actionBtn.dataset.partId;
  const part = findPart(partId);
  if (!part) return;

  const action = actionBtn.dataset.partAction;
  if (action === 'edit') {
    partDialog(part);
  } else if (action === 'delete') {
    deletePartDialog(part);
  }
});

loadDashboard().catch(error => {
  els.orderList.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
});
