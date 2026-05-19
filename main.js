/**
 * Crumbs & Loops | BY AKOSUA
 * Core Logic & State Management
 */

// ---------- DATA & STATE ----------
let orders = [];
let inventory = [];
let config = {
    flavors: ["Classic Vanilla", "Rich Chocolate", "Moist Banana", "Red Velvet"],
    toppings: ["Chocolate chips", "Oreo crumble", "Coconut flakes", "Granola"],
    products: {
        miniLoaves: [
            { qty: 1, price: 25, label: "1 Loaf (25₵)" },
            { qty: 4, price: 95, label: "Box of 4 (95₵)" },
            { qty: 6, price: 145, label: "Box of 6 (145₵)" },
            { qty: 8, price: 195, label: "Box of 8 (195₵)" }
        ],
        smallLoaves: [
            { qty: 1, price: 50, label: "1 Loaf (50₵)" },
            { qty: 2, price: 95, label: "Box of 2 (95₵)" },
            { qty: 4, price: 195, label: "Box of 4 (195₵)" }
        ],
        miniSquares: [
            { qty: 2, price: 30, label: "Box of 2 (30₵)" },
            { qty: 4, price: 60, label: "Box of 4 (60₵)" },
            { qty: 6, price: 90, label: "Box of 6 (90₵)" },
            { qty: 8, price: 120, label: "Box of 8 (120₵)" }
        ]
    }
};

let currentDraft = {
    flavours: [],
    miniLoaves: null,
    smallLoaves: null,
    miniSquares: null,
    toppings: [],
    type: "Pickup",
    notes: ""
};

let chartInstances = {};

// ---------- CORE FUNCTIONS ----------

function loadLocal() {
    const storedOrders = localStorage.getItem('crumbs_orders_v2');
    orders = storedOrders ? JSON.parse(storedOrders) : [];
    
    const storedInv = localStorage.getItem('crumbs_inventory_v1');
    inventory = storedInv ? JSON.parse(storedInv) : [
        { id: 1, name: "Flour (kg)", qty: 10, min: 2 },
        { id: 2, name: "Sugar (kg)", qty: 5, min: 1 },
        { id: 3, name: "Butter (kg)", qty: 3, min: 1 },
        { id: 4, name: "Bakery Boxes", qty: 50, min: 10 }
    ];

    const storedConfig = localStorage.getItem('crumbs_config_v1');
    if (storedConfig) {
        let sc = JSON.parse(storedConfig);
        // Migration to 3 categories if needed
        if (!sc.products.miniLoaves) {
            sc.products = config.products;
        }
        config = sc;
    }

    initTheme();
    renderAll();
}

function initTheme() {
    const savedTheme = localStorage.getItem('crumbs_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('crumbs_theme', next);
    updateThemeIcon(next);
    renderAll(); 
}

function updateThemeIcon(theme) {
    const icon = document.querySelector('#themeToggle i');
    if (icon) icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
}

function saveLocal() {
    localStorage.setItem('crumbs_orders_v2', JSON.stringify(orders));
    localStorage.setItem('crumbs_inventory_v1', JSON.stringify(inventory));
    localStorage.setItem('crumbs_config_v1', JSON.stringify(config));
    triggerAutoCheckpoint();
    syncConfigToCloud();
    renderAll();
}

function computeTotals() {
    let productTotal = (currentDraft.miniLoaves?.price || 0) + (currentDraft.smallLoaves?.price || 0) + (currentDraft.miniSquares?.price || 0);
    let toppingsTotal = currentDraft.toppings.length * 5;
    return { productTotal, toppingsTotal, grand: productTotal + toppingsTotal };
}

function updateUI() {
    let { productTotal, toppingsTotal, grand } = computeTotals();
    const preTotalEl = document.getElementById('preTotal');
    const topTotalEl = document.getElementById('topTotal');
    const finalTotalEl = document.getElementById('finalTotal');
    if (preTotalEl) preTotalEl.innerText = productTotal + "₵";
    if (topTotalEl) topTotalEl.innerText = toppingsTotal + "₵";
    if (finalTotalEl) finalTotalEl.innerText = grand + "₵";
}

// ---------- RENDERERS ----------

function renderSelectors() {
    const cats = [
        { id: 'miniLoavesContainer', key: 'miniLoaves', icon: '🍞', type: 'miniLoave' },
        { id: 'smallLoavesContainer', key: 'smallLoaves', icon: '🥖', type: 'smallLoave' },
        { id: 'miniSquaresContainer', key: 'miniSquares', icon: '🧊', type: 'miniSquare' }
    ];

    cats.forEach(cat => {
        const div = document.getElementById(cat.id);
        if (div) {
            div.innerHTML = config.products[cat.key].map(p => `
                <div class="product-card ${currentDraft[cat.key]?.label === p.label ? 'active' : ''}" 
                     data-type="${cat.type}" data-qty="${p.qty}" data-price="${p.price}" data-label="${p.label}">
                    <span class="icon">${cat.icon}</span> 
                    <span class="label">${p.label}</span>
                    <span class="price-tag">${p.price}₵</span>
                </div>
            `).join('');
        }
    });

    document.querySelectorAll('.product-card').forEach(el => {
        el.onclick = () => {
            let type = el.dataset.type;
            let price = parseInt(el.dataset.price);
            let label = el.dataset.label;
            let qty = parseInt(el.dataset.qty);

            if (type === 'miniLoave') {
                if (currentDraft.miniLoaves?.label === label) currentDraft.miniLoaves = null;
                else currentDraft.miniLoaves = { qty, price, label };
            } else if (type === 'smallLoave') {
                if (currentDraft.smallLoaves?.label === label) currentDraft.smallLoaves = null;
                else currentDraft.smallLoaves = { qty, price, label };
            } else if (type === 'miniSquare') {
                if (currentDraft.miniSquares?.label === label) currentDraft.miniSquares = null;
                else currentDraft.miniSquares = { qty, price, label };
            }
            renderSelectors(); updateUI();
        };
    });
}

function renderFlavorsAndToppings() {
    const flavorDiv = document.getElementById('flavorsContainer');
    if (flavorDiv) {
        flavorDiv.innerHTML = config.flavors.map(f => `
            <div class="flavor-chip ${currentDraft.flavours.includes(f) ? 'selected' : ''}" data-flavor="${f}">
                🍰 ${f}
            </div>
        `).join('');
    }

    const toppingDiv = document.getElementById('toppingsContainer');
    if (toppingDiv) {
        toppingDiv.innerHTML = config.toppings.map(t => `
            <div class="topping-chip ${currentDraft.toppings.includes(t) ? 'selected' : ''}" data-topping="${t}">
                🍫 ${t} <span class="badge">+5₵</span>
            </div>
        `).join('');
    }

    document.querySelectorAll('.flavor-chip').forEach(chip => {
        chip.onclick = () => {
            let flavor = chip.dataset.flavor;
            if (currentDraft.flavours.includes(flavor)) currentDraft.flavours = currentDraft.flavours.filter(f => f !== flavor);
            else currentDraft.flavours.push(flavor);
            chip.classList.toggle('selected');
        };
    });

    document.querySelectorAll('.topping-chip').forEach(chip => {
        chip.onclick = () => {
            let topping = chip.dataset.topping;
            if (currentDraft.toppings.includes(topping)) currentDraft.toppings = currentDraft.toppings.filter(t => t !== topping);
            else currentDraft.toppings.push(topping);
            chip.classList.toggle('selected');
            updateUI();
        };
    });
}

// ---------- ACTIONS ----------

function captureOrder(status) {
    let name = document.getElementById('custName').value.trim();
    if (!name) { showToast("☕️ Customer name needed", "error"); return null; }
    if (!currentDraft.miniLoaves && !currentDraft.smallLoaves && !currentDraft.miniSquares) { 
        showToast("Select at least one product", "error"); return null; 
    }

    let prodDesc = [];
    if (currentDraft.miniLoaves) prodDesc.push(currentDraft.miniLoaves.label);
    if (currentDraft.smallLoaves) prodDesc.push(currentDraft.smallLoaves.label);
    if (currentDraft.miniSquares) prodDesc.push(currentDraft.miniSquares.label);

    let { productTotal, toppingsTotal, grand } = computeTotals();

    return {
        id: Date.now(),
        customer: name,
        phone: document.getElementById('custPhone').value.trim(),
        type: document.getElementById('orderType').value,
        notes: document.getElementById('orderNotes').value.trim(),
        flavours: [...currentDraft.flavours],
        productsDesc: prodDesc.join(' + '),
        toppings: [...currentDraft.toppings],
        productPrice: productTotal,
        toppingsCost: toppingsTotal,
        total: grand,
        status: status,
        createdAt: new Date().toISOString(),
        miniLoafQty: currentDraft.miniLoaves?.qty || 0,
        smallLoafQty: currentDraft.smallLoaves?.qty || 0,
        miniSquareQty: currentDraft.miniSquares?.qty || 0,
        miniLoafLabel: currentDraft.miniLoaves?.label,
        smallLoafLabel: currentDraft.smallLoaves?.label,
        miniSquareLabel: currentDraft.miniSquares?.label
    };
}

function resetForm() {
    document.getElementById('custName').value = '';
    document.getElementById('custPhone').value = '';
    document.getElementById('orderNotes').value = '';
    document.getElementById('orderType').value = 'Pickup';
    currentDraft = { flavours: [], miniLoaves: null, smallLoaves: null, miniSquares: null, toppings: [], type: "Pickup", notes: "" };
    renderSelectors(); renderFlavorsAndToppings(); updateUI();
}

function addOrderToSystem(order) {
    if (order) {
        orders.unshift(order);
        saveLocal();
        syncDocumentToCloud('orders', order.id, order);
        resetForm();
        if (order.status === 'Paid') triggerConfetti();
        showToast(`✅ Order for ${order.customer} saved`);
    }
}

// ---------- UTILS ----------

function triggerConfetti() {
    if (typeof confetti === 'function') {
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 }, colors: ['#c47a44', '#f2e4d6', '#2c7a3e'] });
    }
}

function showToast(msg, type = 'success') {
    let t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.innerText = msg;
    document.body.appendChild(t);
    setTimeout(() => {
        t.classList.add('fade-out');
        setTimeout(() => t.remove(), 500);
    }, 2500);
}

function shareToWhatsApp(order) {
    const text = `*New Order from Crumbs & Loops*%0A%0A` +
        `*Customer:* ${order.customer}%0A` +
        `*Type:* ${order.type.toUpperCase()}%0A` +
        `*Products:* ${order.productsDesc}%0A` +
        `*Flavours:* ${order.flavours.join(', ') || 'None selected'}%0A` +
        `*Toppings:* ${order.toppings.join(', ') || 'None selected'}%0A` +
        `${order.notes ? `*Notes:* ${order.notes}%0A` : ''}%0A` +
        `*Total:* ${order.total}₵%0A` +
        `*Status:* ${order.status.toUpperCase()}%0A%0A` +
        `Thank you for choosing Crumbs & Loops! 🥐`;
    window.open(`https://wa.me/${order.phone.replace(/\D/g, '')}?text=${text}`, '_blank');
}

// ---------- INVENTORY LOGIC ----------

function renderInventory() {
    const container = document.getElementById('inventoryList');
    if (!container) return;
    container.innerHTML = inventory.map(item => `
        <div class="order-row glass" style="margin-bottom: 8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; width:100%;">
                <div>
                    <strong>${item.name}</strong>
                    <div style="font-size:0.8rem; color:${item.qty <= item.min ? 'var(--danger)' : 'var(--text-muted)'}">
                        Stock: ${item.qty} ${item.qty <= item.min ? '(LOW STOCK)' : ''}
                    </div>
                </div>
                <div class="order-actions" style="border:none; padding:0;">
                    <button onclick="window.updateStock(${item.id}, -1)"><i class="fas fa-minus"></i></button>
                    <button onclick="window.updateStock(${item.id}, 1)"><i class="fas fa-plus"></i></button>
                    <button class="btn-delete" onclick="window.deleteInvItem(${item.id})"><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>
        </div>
    `).join('');
}

window.updateStock = (id, change) => {
    const item = inventory.find(i => i.id === id);
    if (item) { 
        item.qty = Math.max(0, item.qty + change); 
        saveLocal(); 
        syncDocumentToCloud('inventory', id, item);
    }
};

window.deleteInvItem = (id) => { 
    if (confirm("Delete inventory item?")) { 
        triggerAutoCheckpoint(true); 
        inventory = inventory.filter(i => i.id !== id); 
        saveLocal(); 
        syncDocumentToCloud('inventory', id, null);
    } 
};

function addInventoryItem() {
    const name = document.getElementById('invItemName').value.trim();
    const qty = parseInt(document.getElementById('invItemQty').value);
    if (!name || isNaN(qty)) { showToast("Please enter valid name and quantity", "error"); return; }
    const newItem = { id: Date.now(), name, qty, min: 2 };
    inventory.push(newItem);
    document.getElementById('invItemName').value = '';
    document.getElementById('invItemQty').value = '';
    saveLocal();
    syncDocumentToCloud('inventory', newItem.id, newItem);
}

// ---------- SETTINGS LOGIC ----------

function renderSettings() {
    const flavorCont = document.getElementById('settingsFlavors');
    const toppingCont = document.getElementById('settingsToppings');
    const productCont = document.getElementById('settingsProducts');
    if (flavorCont) {
        flavorCont.innerHTML = config.flavors.map(f => `
            <div class="flavor-chip" style="background:var(--primary-light); border:1px solid var(--primary);">
                ${f} <i class="fas fa-times" style="margin-left:8px; cursor:pointer;" onclick="window.removeFlavor('${f}')"></i>
            </div>
        `).join('');
    }
    if (toppingCont) {
        toppingCont.innerHTML = config.toppings.map(t => `
            <div class="topping-chip" style="background:var(--accent-light); border:1px solid var(--accent);">
                ${t} <i class="fas fa-times" style="margin-left:8px; cursor:pointer;" onclick="window.removeTopping('${t}')"></i>
            </div>
        `).join('');
    }
    if (productCont) {
        let html = '';
        ['miniLoaves', 'smallLoaves', 'miniSquares'].forEach(cat => {
            html += `<h4 style="margin:1rem 0 0.5rem; color:var(--text-muted); text-transform:uppercase; font-size:0.8rem;">${cat}</h4>`;
            html += config.products[cat].map((p, i) => `
                <div class="order-row glass" style="margin-bottom:8px; padding:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-weight:600;">${p.label}</span>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <input type="number" value="${p.price}" style="width:60px; padding:4px; border-radius:4px; border:1px solid #ccc;" 
                                   onchange="window.updateProductPrice('${cat}', ${i}, this.value)">
                            <span style="font-size:0.8rem;">₵</span>
                        </div>
                    </div>
                </div>
            `).join('');
        });
        productCont.innerHTML = html;
    }
}

window.removeFlavor = (f) => { triggerAutoCheckpoint(true); config.flavors = config.flavors.filter(x => x !== f); saveLocal(); };
window.removeTopping = (t) => { triggerAutoCheckpoint(true); config.toppings = config.toppings.filter(x => x !== t); saveLocal(); };
window.updateProductPrice = (cat, index, newPrice) => { 
    config.products[cat][index].price = parseInt(newPrice); 
    const p = config.products[cat][index];
    p.label = p.label.split('(')[0] + `(${newPrice}₵)`;
    saveLocal(); 
};

function addNewFlavor() {
    const val = document.getElementById('newFlavorName').value.trim();
    if (val && !config.flavors.includes(val)) { config.flavors.push(val); document.getElementById('newFlavorName').value = ''; saveLocal(); }
}

function addNewTopping() {
    const val = document.getElementById('newToppingName').value.trim();
    if (val && !config.toppings.includes(val)) { config.toppings.push(val); document.getElementById('newToppingName').value = ''; saveLocal(); }
}

// ---------- CUSTOMER HISTORY LOGIC ----------

function renderCustomers() {
    const container = document.getElementById('customersList');
    const search = document.getElementById('searchCustomers')?.value.toLowerCase() || '';
    if (!container) return;
    const customerMap = new Map();
    orders.forEach(o => {
        const key = o.customer.toLowerCase();
        if (!customerMap.has(key)) {
            customerMap.set(key, { name: o.customer, phone: o.phone, orderCount: 0, totalSpent: 0, lastOrder: o.createdAt });
        }
        const data = customerMap.get(key);
        data.orderCount++; data.totalSpent += o.total;
        if (new Date(o.createdAt) > new Date(data.lastOrder)) data.lastOrder = o.createdAt;
    });
    const customers = [...customerMap.values()].filter(c => c.name.toLowerCase().includes(search) || (c.phone && c.phone.includes(search)));
    if (customers.length === 0) { container.innerHTML = `<div class="empty-state"><i class="fas fa-user-slash"></i><p>No customers found</p></div>`; return; }
    container.innerHTML = customers.map(c => `
        <div class="order-row glass">
            <div style="display:flex; justify-content:space-between; align-items:start;">
                <div><strong>${c.name} ${c.phone ? `<span style="font-weight:400; font-size:0.8rem; color:#888;">(${c.phone})</span>` : ''}</strong><div class="order-date">Last active: ${new Date(c.lastOrder).toLocaleDateString()}</div></div>
                <div style="text-align:right;"><div class="price-val">${c.totalSpent}₵</div><div class="status-badge status-paid">${c.orderCount} Orders</div></div>
            </div>
            <button class="btn btn-pending" style="margin-top:10px; width:100%; font-size:0.8rem;" onclick="window.viewCustomerHistory('${c.name.replace(/'/g, "\\'")}')">View History</button>
        </div>
    `).join('');
}

window.viewCustomerHistory = (name) => {
    const searchInput = document.getElementById('searchOrders');
    const dateSelect = document.getElementById('dateSelect');
    const dashboardTab = document.querySelector('[data-tab="dashboard"]');
    if (dashboardTab) dashboardTab.click();
    if (searchInput) searchInput.value = name;
    if (dateSelect) dateSelect.value = 'all';
    renderDashboardAndList();
    showToast(`History for ${name}`);
};

// ---------- DASHBOARD & ANALYTICS ----------

function renderCharts() {
    if (typeof Chart === 'undefined') return;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#c2a085' : '#8b694c';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

    const last7Days = [...Array(7)].map((_, i) => {
        const d = new Date(); d.setDate(d.getDate() - i);
        return d.toISOString().slice(0, 10);
    }).reverse();

    const revenueData = last7Days.map(date => {
        return orders.filter(o => o.createdAt.slice(0, 10) === date && o.status === 'Paid').reduce((s, o) => s + o.total, 0);
    });

    if (chartInstances.revenue) chartInstances.revenue.destroy();
    const revCtx = document.getElementById('revenueChart')?.getContext('2d');
    if (revCtx) {
        chartInstances.revenue = new Chart(revCtx, {
            type: 'line',
            data: {
                labels: last7Days.map(d => d.slice(5)),
                datasets: [{
                    label: 'Revenue (₵)',
                    data: revenueData,
                    borderColor: '#c47a44',
                    backgroundColor: 'rgba(196, 122, 68, 0.1)',
                    fill: true, tension: 0.4, borderWidth: 3, pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: {
                    x: { ticks: { color: textColor }, grid: { display: false } },
                    y: { ticks: { color: textColor }, grid: { color: gridColor } }
                }
            }
        });
    }

    const totalML = orders.reduce((s, o) => s + (o.miniLoafQty || 0), 0);
    const totalSL = orders.reduce((s, o) => s + (o.smallLoafQty || 0), 0);
    const totalMS = orders.reduce((s, o) => s + (o.miniSquareQty || 0), 0);

    if (chartInstances.mix) chartInstances.mix.destroy();
    const mixCtx = document.getElementById('mixChart')?.getContext('2d');
    if (mixCtx) {
        chartInstances.mix = new Chart(mixCtx, {
            type: 'doughnut',
            data: {
                labels: ['Mini Loaves', 'Small Loaves', 'Mini Squares'],
                datasets: [{
                    data: [totalML, totalSL, totalMS],
                    backgroundColor: ['#c47a44', '#2c7a3e', '#e09351'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { position: 'bottom', labels: { color: textColor, font: { size: 10 } } } },
                cutout: '70%'
            }
        });
    }
}

function exportSalesToCSV() {
    if (orders.length === 0) { showToast("No orders to export", "error"); return; }
    let csv = "ID,Date,Customer,Phone,Type,Products,Total,Status,Notes\n";
    orders.forEach(o => {
        const row = [o.id, o.createdAt.slice(0, 10), o.customer, o.phone, o.type, o.productsDesc.replace(/,/g, '|'), o.total, o.status, (o.notes || '').replace(/,/g, '|')];
        csv += row.join(',') + "\n";
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', ''); a.setAttribute('href', url); a.setAttribute('download', `CrumbsLoops_Sales_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    showToast("CSV Exported successfully 📊");
}

function renderDashboardAndList() {
    let todayStr = new Date().toISOString().slice(0, 10);
    let now = new Date();
    let startWeek = new Date(now); startWeek.setDate(now.getDate() - now.getDay()); startWeek.setHours(0, 0, 0, 0);

    let filterStatus = document.getElementById('statusSelect')?.value || 'all';
    let filterDate = document.getElementById('dateSelect')?.value || 'today';
    let search = document.getElementById('searchOrders')?.value.toLowerCase() || '';

    let filtered = orders.filter(o => {
        let oDate = o.createdAt.slice(0, 10);
        if (filterDate === 'today' && oDate !== todayStr) return false;
        if (filterDate === 'week' && new Date(o.createdAt) < startWeek) return false;
        if (filterStatus !== 'all' && o.status !== filterStatus) return false;
        if (search && !o.customer.toLowerCase().includes(search)) return false;
        return true;
    });

    let todaysOrders = orders.filter(o => o.createdAt.slice(0, 10) === todayStr);
    let revenueToday = todaysOrders.reduce((s, o) => o.status === 'Paid' ? s + o.total : s, 0);

    const updateText = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
    updateText('quickRevenue', revenueToday + "₵");
    updateText('quickOrders', todaysOrders.length);
    updateText('dTotalOrders', todaysOrders.length);
    updateText('dRevenue', revenueToday + "₵");
    updateText('dPending', todaysOrders.filter(o => o.status === 'Pending').length);
    updateText('dPaidCount', todaysOrders.filter(o => o.status === 'Paid').length);
    
    updateText('totalMiniLoavesSold', orders.reduce((s, o) => s + (o.miniLoafQty || 0), 0));
    updateText('totalSmallLoavesSold', orders.reduce((s, o) => s + (o.smallLoafQty || 0), 0));

    let flavorCount = new Map();
    orders.forEach(o => o.flavours?.forEach(f => flavorCount.set(f, (flavorCount.get(f) || 0) + 1)));
    let topF = flavorCount.size ? [...flavorCount.entries()].sort((a, b) => b[1] - a[1])[0][0] : "—";
    updateText('topFlavor', topF);

    const container = document.getElementById('ordersListModern');
    if (!container) return;
    if (filtered.length === 0) { container.innerHTML = `<div class="empty-state"><i class="fas fa-cookie-bite"></i><p>No orders found</p></div>`; return; }
    container.innerHTML = filtered.map(o => `
        <div class="order-row glass">
            <div class="order-flex"><div class="order-main"><div style="display:flex; align-items:center; gap:8px;"><strong>${escapeHtml(o.customer)}</strong><span class="status-badge" style="background:#eee; color:#666; font-size:0.6rem;">${o.type}</span></div><div class="order-meta">${o.productsDesc}</div><div class="order-date">${new Date(o.createdAt).toLocaleDateString()} ${new Date(o.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div></div><div class="order-status"><span class="status-badge status-${o.status.toLowerCase()}">${o.status}</span><div class="price-val">${o.total}₵</div></div></div>
            ${o.notes ? `<div style="font-size:0.75rem; color:var(--text-muted); background:#f9f5f0; padding:6px 10px; border-radius:8px; margin:8px 0; border-left:3px solid var(--primary);">📝 ${o.notes}</div>` : ''}
            <div class="order-actions">
                <button title="Receipt" onclick="window.viewReceipt(${o.id})"><i class="fas fa-receipt"></i></button>
                <button title="Edit" onclick="window.copyToEdit(${o.id})"><i class="fas fa-edit"></i></button>
                <button title="WhatsApp" onclick="window.shareWA(${o.id})"><i class="fab fa-whatsapp"></i></button>
                <button title="Delete" class="btn-delete" onclick="window.deleteOrd(${o.id})"><i class="fas fa-trash-alt"></i></button>
                ${o.status === 'Pending' ? `<button title="Mark Paid" class="btn-success" onclick="window.markPaidQuick(${o.id})"><i class="fas fa-check-circle"></i></button>` : ''}
            </div>
        </div>
    `).join('');
    renderCharts();
}

// ---------- GLOBAL WINDOW EXPORTS ----------

window.viewReceipt = (id) => { let o = orders.find(o => o.id === id); if (o) openReceipt(o); };
window.deleteOrd = (id) => { 
    if (confirm("Delete order?")) { 
        triggerAutoCheckpoint(true); 
        orders = orders.filter(o => o.id !== id); 
        saveLocal(); 
        syncDocumentToCloud('orders', id, null);
    } 
};
window.markPaidQuick = (id) => { 
    let ord = orders.find(o => o.id === id); 
    if (ord) { 
        ord.status = 'Paid'; 
        saveLocal(); 
        syncDocumentToCloud('orders', id, ord);
        triggerConfetti(); 
    } 
};
window.shareWA = (id) => { let o = orders.find(o => o.id === id); if (o) shareToWhatsApp(o); };
window.copyToEdit = (id) => {
    let o = orders.find(o => o.id === id);
    if (o) {
        const orderTabBtn = document.querySelector('[data-tab="order"]');
        if (orderTabBtn) orderTabBtn.click();
        document.getElementById('custName').value = o.customer;
        document.getElementById('custPhone').value = o.phone || '';
        document.getElementById('orderType').value = o.type || 'Pickup';
        document.getElementById('orderNotes').value = o.notes || '';
        currentDraft.flavours = [...o.flavours];
        currentDraft.miniLoaves = config.products.miniLoaves.find(p => p.label === o.miniLoafLabel) || null;
        currentDraft.smallLoaves = config.products.smallLoaves.find(p => p.label === o.smallLoafLabel) || null;
        currentDraft.miniSquares = config.products.miniSquares.find(p => p.label === o.miniSquareLabel) || null;
        currentDraft.toppings = [...o.toppings];
        renderSelectors(); renderFlavorsAndToppings(); updateUI();
        showToast("Order loaded for editing 🥐");
    }
};

// ---------- CRUMBS VAULT SECURITY & RECOVERY CENTER ----------

let lastCheckpointTime = 0;
let proposedRestoreData = null;

function triggerAutoCheckpoint(force = false) {
    const now = Date.now();
    // Throttle checkpoints to every 5 minutes unless forced (e.g. destructive action)
    if (force || (now - lastCheckpointTime > 300000)) {
        captureCheckpoint(force ? "Manual Safe Rollback" : `Auto Snapshot - ${new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}`);
        lastCheckpointTime = now;
    }
}

function captureCheckpoint(name) {
    try {
        let checkpoints = JSON.parse(localStorage.getItem('crumbs_auto_checkpoints') || '[]');
        const newCp = {
            id: Date.now(),
            timestamp: new Date().toISOString(),
            name: name,
            ordersCount: orders.length,
            invCount: inventory.length,
            data: {
                orders: JSON.parse(JSON.stringify(orders)),
                inventory: JSON.parse(JSON.stringify(inventory)),
                config: JSON.parse(JSON.stringify(config))
            }
        };
        checkpoints.unshift(newCp);
        checkpoints = checkpoints.slice(0, 5); // Keep rolling last 5
        localStorage.setItem('crumbs_auto_checkpoints', JSON.stringify(checkpoints));
        renderCheckpointsList();
    } catch (e) {
        console.error("Error creating auto checkpoint:", e);
    }
}

function renderCheckpointsList() {
    const container = document.getElementById('autoCheckpointsContainer');
    if (!container) return;
    
    let checkpoints = [];
    try {
        checkpoints = JSON.parse(localStorage.getItem('crumbs_auto_checkpoints') || '[]');
    } catch (e) {
        checkpoints = [];
    }
    
    if (checkpoints.length === 0) {
        container.innerHTML = `
            <div style="font-size: 0.8rem; color: var(--text-muted); font-style: italic; text-align: center; padding: 10px 0;">
              No auto checkpoints captured yet. Checkpoints are automatically taken on database modifications.
            </div>
        `;
        return;
    }
    
    container.innerHTML = checkpoints.map(cp => {
        const dateStr = new Date(cp.timestamp).toLocaleString();
        return `
            <div class="order-row glass" style="margin-bottom: 4px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
                <div style="flex: 1; min-width: 150px; text-align: left;">
                    <strong style="font-size: 0.85rem; color: var(--primary-dark); display: block;">${escapeHtml(cp.name)}</strong>
                    <span style="font-size: 0.7rem; color: var(--text-muted);">${dateStr} (${cp.ordersCount} Orders, ${cp.invCount} Items)</span>
                </div>
                <button class="btn btn-pending" style="padding: 6px 12px; font-size: 0.75rem; border-radius: 8px; height: auto;" onclick="window.prepareCheckpointRestore(${cp.id})">
                    <i class="fas fa-undo"></i> Restore
                </button>
            </div>
        `;
    }).join('');
}

window.prepareCheckpointRestore = (id) => {
    try {
        const checkpoints = JSON.parse(localStorage.getItem('crumbs_auto_checkpoints') || '[]');
        const cp = checkpoints.find(c => c.id === id);
        if (!cp) {
            showToast("Checkpoint not found", "error");
            return;
        }
        proposedRestoreData = cp.data;
        showRestoreModal(cp.data);
    } catch (e) {
        showToast("Failed to parse checkpoint", "error");
    }
};

function showRestoreModal(proposed) {
    const modal = document.getElementById('restoreModal');
    if (!modal) return;
    
    document.getElementById('restoreActiveOrders').innerText = orders.length;
    document.getElementById('restoreActiveInv').innerText = inventory.length;
    document.getElementById('restoreActiveFlavors').innerText = config.flavors ? config.flavors.length : 0;
    document.getElementById('restoreActiveToppings').innerText = config.toppings ? config.toppings.length : 0;
    
    document.getElementById('restoreBackupOrders').innerText = proposed.orders ? proposed.orders.length : 0;
    document.getElementById('restoreBackupInv').innerText = proposed.inventory ? proposed.inventory.length : 0;
    document.getElementById('restoreBackupFlavors').innerText = (proposed.config && proposed.config.flavors) ? proposed.config.flavors.length : 0;
    document.getElementById('restoreBackupToppings').innerText = (proposed.config && proposed.config.toppings) ? proposed.config.toppings.length : 0;
    
    modal.classList.add('active');
}

function validateBackupSchema(data) {
    if (!data || typeof data !== 'object') return false;
    if (!data.orders || !Array.isArray(data.orders)) return false;
    if (!data.inventory || !Array.isArray(data.inventory)) return false;
    if (!data.config || typeof data.config !== 'object') return false;
    if (!data.config.flavors || !Array.isArray(data.config.flavors)) return false;
    if (!data.config.toppings || !Array.isArray(data.config.toppings)) return false;
    if (!data.config.products || typeof data.config.products !== 'object') return false;
    return true;
}

function handleFileImport(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const parsed = JSON.parse(evt.target.result);
            if (!validateBackupSchema(parsed)) {
                showToast("❌ Invalid backup file format", "error");
                e.target.value = '';
                return;
            }
            proposedRestoreData = parsed;
            showRestoreModal(parsed);
            e.target.value = '';
        } catch (err) {
            showToast("❌ Error parsing JSON file", "error");
            e.target.value = '';
        }
    };
    reader.readAsText(file);
}

function applyProposedRestore() {
    if (!proposedRestoreData) {
        showToast("No restore data loaded", "error");
        return;
    }
    try {
        captureCheckpoint("Pre-Restore Safe Rollback");
        orders = proposedRestoreData.orders;
        inventory = proposedRestoreData.inventory;
        config = proposedRestoreData.config;
        saveLocal();
        
        const modal = document.getElementById('restoreModal');
        if (modal) modal.classList.remove('active');
        proposedRestoreData = null;
        
        triggerConfetti();
        showToast("🎉 Database restored successfully!");
    } catch (e) {
        showToast("Restoration failed", "error");
        console.error(e);
    }
}

function exportDatabase() {
    try {
        const backupObj = {
            version: "2.0.0",
            timestamp: new Date().toISOString(),
            orders: orders,
            inventory: inventory,
            config: config
        };
        
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupObj, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        
        const dateStr = new Date().toISOString().slice(0, 10);
        downloadAnchor.setAttribute("download", `crumbs_loops_backup_${dateStr}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        
        showToast("📥 Backup exported successfully!");
    } catch (e) {
        showToast("Backup export failed", "error");
        console.error(e);
    }
}

async function checkStoragePersistence() {
    const statusPill = document.getElementById('persistenceStatusPill');
    const requestBtn = document.getElementById('requestPersistenceBtn');
    const infoEl = document.getElementById('storageEstimateInfo');
    
    if (!statusPill || !infoEl) return;
    
    if (!navigator.storage || !navigator.storage.persist) {
        statusPill.innerHTML = `<i class="fas fa-triangle-exclamation"></i> UNSUPPORTED`;
        statusPill.style.background = 'var(--danger)';
        infoEl.innerText = "Persistence API is not supported on this browser version.";
        return;
    }
    
    try {
        const isPersisted = await navigator.storage.persisted();
        if (isPersisted) {
            statusPill.innerHTML = `<i class="fas fa-lock"></i> SECURE PERSISTENCE`;
            statusPill.style.background = 'var(--accent)';
            if (requestBtn) requestBtn.style.display = 'none';
        } else {
            statusPill.innerHTML = `<i class="fas fa-triangle-exclamation"></i> BEST EFFORT`;
            statusPill.style.background = 'var(--warning)';
            if (requestBtn) requestBtn.style.display = 'inline-flex';
        }
        
        if (navigator.storage.estimate) {
            const estimate = await navigator.storage.estimate();
            const usedKB = (estimate.usage / 1024).toFixed(1);
            const totalMB = (estimate.quota / (1024 * 1024)).toFixed(0);
            const percent = ((estimate.usage / estimate.quota) * 100).toFixed(4);
            infoEl.innerHTML = `<i class="fas fa-chart-pie"></i> Using <strong>${usedKB} KB</strong> of ~<strong>${totalMB} MB</strong> quota (${percent}%)`;
        } else {
            infoEl.innerText = "Storage estimate not available.";
        }
    } catch (err) {
        console.error("Error checking storage persistence:", err);
    }
}

async function requestStoragePersistence() {
    if (!navigator.storage || !navigator.storage.persist) return;
    try {
        showToast("Requesting persistent storage...");
        const granted = await navigator.storage.persist();
        if (granted) {
            showToast("🔒 Storage persistence secured!", "success");
            triggerConfetti();
        } else {
            showToast("⚠️ Persistence denied (Best Effort active)", "warning");
        }
        checkStoragePersistence();
    } catch (err) {
        showToast("Request failed", "error");
        console.error(err);
    }
}

// ---------- CRUMBS CLOUD BACKEND REST API INTEGRATION ----------

let mongoApiUrl = '';
let isMongoConnected = false;
let isCloudSyncActive = false;
let syncInterval = null;
let pendingCloudData = null;
let userToken = '';
let userEmail = '';

function loadMongoConfig() {
    try {
        const stored = localStorage.getItem('crumbs_mongo_config');
        if (stored) {
            const config = JSON.parse(stored);
            document.getElementById('mongoApiUrl').value = config.apiUrl || 'http://localhost:5000';
            initializeMongo(config.apiUrl);
        }
    } catch (e) {
        console.error("Failed to load MongoDB config:", e);
    }
}

function saveMongoConfig() {
    const apiUrl = document.getElementById('mongoApiUrl').value.trim();
    
    if (!apiUrl) {
        showToast("Please fill in the Server API URL", "error");
        return;
    }
    
    const config = { apiUrl };
    localStorage.setItem('crumbs_mongo_config', JSON.stringify(config));
    
    showToast("Connecting to backend server...");
    initializeMongo(apiUrl, true);
}

function disconnectMongo() {
    if (confirm("Disconnect and unlink this server? You will revert to offline-only storage.")) {
        clearCloudSyncListeners();
        localStorage.removeItem('crumbs_mongo_config');
        localStorage.removeItem('crumbs_user_token');
        localStorage.removeItem('crumbs_user_email');
        location.reload();
    }
}

function initializeMongo(apiUrl, forceAlert = false) {
    mongoApiUrl = apiUrl;
    isMongoConnected = true;
    
    document.getElementById('mongoConfigForm').style.display = 'none';
    document.getElementById('mongoConfigConnected').style.display = 'flex';
    document.getElementById('connectedMongoApiUrl').innerText = apiUrl;
    document.getElementById('cloudPortalCard').style.display = 'block';
    
    userToken = localStorage.getItem('crumbs_user_token') || '';
    userEmail = localStorage.getItem('crumbs_user_email') || '';
    
    setupMongoAuthListener();
    
    if (forceAlert) {
        showToast("🔗 Linked to server: " + apiUrl);
        triggerConfetti();
    }
}

function setupMongoAuthListener() {
    if (userToken && userEmail) {
        isCloudSyncActive = true;
        document.getElementById('cloudAuthLoggedOut').style.display = 'none';
        document.getElementById('cloudAuthLoggedIn').style.display = 'block';
        document.getElementById('loggedInUserEmail').innerText = userEmail;
        
        const pill = document.getElementById('headerCloudSyncPill');
        if (pill) pill.style.display = 'flex';
        
        showToast("☁️ Logged in: " + userEmail);
        checkCloudSyncStatus();
    } else {
        clearCloudSyncListeners();
        isCloudSyncActive = false;
        document.getElementById('cloudAuthLoggedOut').style.display = 'block';
        document.getElementById('cloudAuthLoggedIn').style.display = 'none';
        
        const pill = document.getElementById('headerCloudSyncPill');
        if (pill) pill.style.display = 'none';
    }
}

async function checkCloudSyncStatus() {
    try {
        document.getElementById('cloudSyncStatusText').innerText = "Analyzing cloud alignment...";
        
        const ordersRes = await fetch(`${mongoApiUrl}/api/orders`, {
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        const invRes = await fetch(`${mongoApiUrl}/api/inventory`, {
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        
        if (!ordersRes.ok || !invRes.ok) {
            document.getElementById('cloudSyncStatusText').innerText = "Sync alignment issue";
            return;
        }
        
        const cloudOrders = await ordersRes.json();
        const cloudInv = await invRes.json();
        
        const hasCloudData = cloudOrders.length > 0 || cloudInv.length > 0;
        const hasLocalData = orders.length > 0;
        
        if (hasCloudData && hasLocalData) {
            document.getElementById('syncMergeLocalOrders').innerText = orders.length;
            document.getElementById('syncMergeLocalInv').innerText = inventory.length;
            document.getElementById('syncMergeCloudOrders').innerText = cloudOrders.length;
            document.getElementById('syncMergeCloudInv').innerText = cloudInv.length;
            
            pendingCloudData = {
                orders: cloudOrders,
                inventory: cloudInv
            };
            
            const configRes = await fetch(`${mongoApiUrl}/api/config`, {
                headers: { 'Authorization': `Bearer ${userToken}` }
            });
            if (configRes.ok) {
                const cloudConfig = await configRes.json();
                if (cloudConfig && cloudConfig.type === 'pricing') {
                    pendingCloudData.config = cloudConfig;
                }
            }
            
            document.getElementById('syncMergeModal').classList.add('active');
        } else if (hasCloudData && !hasLocalData) {
            showToast("📥 Syncing database from server...");
            await pullCloudDatabase();
            setupRealtimeSyncListeners();
        } else {
            if (hasLocalData) {
                showToast("📤 Backing up local data to cloud...");
                await uploadLocalToCloud();
            }
            setupRealtimeSyncListeners();
        }
        
        document.getElementById('cloudSyncStatusText').innerText = "Cloud Sync active & secure";
    } catch (e) {
        console.error("Sync alignment error:", e);
        document.getElementById('cloudSyncStatusText').innerText = "Sync alignment issue";
    }
}

async function uploadLocalToCloud() {
    try {
        for (let order of orders) {
            await fetch(`${mongoApiUrl}/api/orders`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${userToken}`
                },
                body: JSON.stringify(order)
            });
        }
        
        for (let item of inventory) {
            await fetch(`${mongoApiUrl}/api/inventory`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${userToken}`
                },
                body: JSON.stringify(item)
            });
        }
        
        await fetch(`${mongoApiUrl}/api/config`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userToken}`
            },
            body: JSON.stringify(config)
        });
        
        showToast("🎉 Real-time cloud mirror initialized!");
    } catch (e) {
        showToast("Cloud synchronization upload failed", "error");
        console.error(e);
    }
}

async function pullCloudDatabase() {
    try {
        const ordersRes = await fetch(`${mongoApiUrl}/api/orders`, {
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        const invRes = await fetch(`${mongoApiUrl}/api/inventory`, {
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        const configRes = await fetch(`${mongoApiUrl}/api/config`, {
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        
        if (ordersRes.ok) {
            const data = await ordersRes.json();
            orders = data || [];
            orders.sort((a, b) => b.id - a.id);
        }
        
        if (invRes.ok) {
            const data = await invRes.json();
            if (data && data.length > 0) {
                inventory = data;
            }
        }
        
        if (configRes.ok) {
            const data = await configRes.json();
            if (data && data.type === 'pricing') {
                delete data._id;
                delete data.owner_id;
                delete data.type;
                config = data;
            }
        }
        
        localStorage.setItem('crumbs_orders_v2', JSON.stringify(orders));
        localStorage.setItem('crumbs_inventory_v1', JSON.stringify(inventory));
        localStorage.setItem('crumbs_config_v1', JSON.stringify(config));
        
        renderAll();
        triggerConfetti();
    } catch (e) {
        showToast("Failed to pull cloud database", "error");
        console.error(e);
    }
}

function setupRealtimeSyncListeners() {
    clearCloudSyncListeners();
    
    // Auto-poll backend for updates every 30 seconds when active
    syncInterval = setInterval(async () => {
        if (document.visibilityState === 'visible' && isCloudSyncActive && userToken) {
            try {
                const ordersRes = await fetch(`${mongoApiUrl}/api/orders`, {
                    headers: { 'Authorization': `Bearer ${userToken}` }
                });
                if (ordersRes.ok) {
                    const cloudOrders = await ordersRes.json();
                    if (JSON.stringify(orders) !== JSON.stringify(cloudOrders)) {
                        orders = cloudOrders;
                        orders.sort((a, b) => b.id - a.id);
                        localStorage.setItem('crumbs_orders_v2', JSON.stringify(orders));
                        renderAll();
                    }
                }
            } catch (e) {
                console.warn("Poll sync failed:", e.message);
            }
        }
    }, 30000);
}

function clearCloudSyncListeners() {
    if (syncInterval) {
        clearInterval(syncInterval);
        syncInterval = null;
    }
}

async function handleCloudRegister() {
    const email = document.getElementById('cloudEmail').value.trim();
    const password = document.getElementById('cloudPassword').value;
    
    if (!email || !password) {
        showToast("Email and password required", "error");
        return;
    }
    
    if (password.length < 6) {
        showToast("Password must be at least 6 characters", "error");
        return;
    }
    
    showToast("Creating secure backend account...");
    try {
        const res = await fetch(`${mongoApiUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Registration failed');
        
        showToast("Account created! Logging in...");
        await loginUser(email, password);
    } catch (err) {
        showToast("Registration failed: " + err.message, "error");
        console.error(err);
    }
}

async function handleCloudLogin() {
    const email = document.getElementById('cloudEmail').value.trim();
    const password = document.getElementById('cloudPassword').value;
    
    if (!email || !password) {
        showToast("Email and password required", "error");
        return;
    }
    
    showToast("Authenticating with server...");
    try {
        await loginUser(email, password);
    } catch (err) {
        showToast("Login failed: " + err.message, "error");
        console.error(err);
    }
}

async function loginUser(email, password) {
    const res = await fetch(`${mongoApiUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
    
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Authentication failed');
    
    userToken = data.token;
    userEmail = data.email;
    
    localStorage.setItem('crumbs_user_token', userToken);
    localStorage.setItem('crumbs_user_email', userEmail);
    
    document.getElementById('cloudEmail').value = '';
    document.getElementById('cloudPassword').value = '';
    
    setupMongoAuthListener();
    triggerConfetti();
}

function handleCloudLogout() {
    if (confirm("Logout from cloud sync? You will revert to offline browser cache.")) {
        clearCloudSyncListeners();
        userToken = '';
        userEmail = '';
        localStorage.removeItem('crumbs_user_token');
        localStorage.removeItem('crumbs_user_email');
        isCloudSyncActive = false;
        setupMongoAuthListener();
        showToast("🔒 Logged out of Backend");
        triggerConfetti();
    }
}

async function syncDocumentToCloud(collection, id, data) {
    if (!isCloudSyncActive || !userToken) return;
    try {
        if (data === null) {
            await fetch(`${mongoApiUrl}/api/${collection}/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${userToken}` }
            });
        } else {
            await fetch(`${mongoApiUrl}/api/${collection}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${userToken}`
                },
                body: JSON.stringify(data)
            });
        }
    } catch (e) {
        console.error(`Sync error in ${collection}/${id}:`, e);
    }
}

async function syncConfigToCloud() {
    if (!isCloudSyncActive || !userToken) return;
    try {
        await fetch(`${mongoApiUrl}/api/config`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userToken}`
            },
            body: JSON.stringify(config)
        });
    } catch (e) {
        console.error("Sync error in config:", e);
    }
}

function escapeHtml(str) { if (!str) return ''; return str.replace(/[&<>]/g, m => ({'&':'&amp;', '<':'&lt;', '>':'&gt;'}[m])); }

// ---------- INITIALIZATION ----------

function init() {
    loadLocal();
    loadMongoConfig();
    renderSelectors(); renderFlavorsAndToppings(); updateUI();

    document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        b.classList.add('active');
        let tab = b.dataset.tab;
        const panels = ['orderPanel', 'dashboardPanel', 'inventoryPanel', 'customersPanel', 'settingsPanel', 'cloudPanel'];
        panels.forEach(p => { const el = document.getElementById(p); if (el) el.style.display = p === (tab + 'Panel') ? 'block' : 'none'; });
        if (tab === 'dashboard') renderDashboardAndList();
        if (tab === 'inventory') renderInventory();
        if (tab === 'customers') renderCustomers();
        if (tab === 'settings') renderSettings();
    }));

    document.getElementById('searchOrders')?.addEventListener('input', renderDashboardAndList);
    document.getElementById('searchCustomers')?.addEventListener('input', renderCustomers);
    document.getElementById('statusSelect')?.addEventListener('change', renderDashboardAndList);
    document.getElementById('dateSelect')?.addEventListener('change', renderDashboardAndList);
    document.getElementById('saveOrderAction').onclick = () => addOrderToSystem(captureOrder("Pending"));
    document.getElementById('markPaidAction').onclick = () => addOrderToSystem(captureOrder("Paid"));
    document.getElementById('markPendingAction').onclick = () => addOrderToSystem(captureOrder("Pending"));
    document.getElementById('addInvItem').onclick = addInventoryItem;
    document.getElementById('addFlavorAction').onclick = addNewFlavor;
    document.getElementById('addToppingAction').onclick = addNewTopping;
    document.getElementById('themeToggle').onclick = toggleTheme;
    document.getElementById('exportSales').onclick = exportSalesToCSV;

    // Crumbs Vault Bindings
    document.getElementById('exportVaultBtn').onclick = exportDatabase;
    document.getElementById('importVaultFile').onchange = handleFileImport;
    document.getElementById('confirmRestoreBtn').onclick = applyProposedRestore;
    document.getElementById('closeRestoreBtn').onclick = () => document.getElementById('restoreModal').classList.remove('active');
    document.getElementById('requestPersistenceBtn').onclick = requestStoragePersistence;

    // MongoDB Bindings
    document.getElementById('saveMongoConfigBtn').onclick = saveMongoConfig;
    document.getElementById('disconnectMongoConfigBtn').onclick = disconnectMongo;
    document.getElementById('cloudLoginBtn').onclick = handleCloudLogin;
    document.getElementById('cloudRegisterBtn').onclick = handleCloudRegister;
    document.getElementById('cloudLogoutBtn').onclick = handleCloudLogout;
    document.getElementById('forceSyncCloudBtn').onclick = () => {
        if (userToken) {
            showToast("Syncing Database...");
            uploadLocalToCloud();
        }
    };
    document.getElementById('syncMergeUploadBtn').onclick = async () => {
        if (userToken) {
            document.getElementById('syncMergeModal').classList.remove('active');
            await uploadLocalToCloud();
            setupRealtimeSyncListeners();
        }
    };
    document.getElementById('syncMergeDownloadBtn').onclick = async () => {
        if (userToken) {
            document.getElementById('syncMergeModal').classList.remove('active');
            await pullCloudDatabase();
            setupRealtimeSyncListeners();
        }
    };
    document.getElementById('closeSyncMergeBtn').onclick = () => {
        document.getElementById('syncMergeModal').classList.remove('active');
        if (userToken) {
            setupRealtimeSyncListeners();
        }
    };
}

function generateReceiptHtml(order) {
    let date = new Date(order.createdAt).toLocaleString();
    return `<div class="receipt-paper"><div class="receipt-header"><span class="receipt-emoji-large">🧁</span><h3>Crumbs & Loops</h3><p>Artisan Bakery OS</p><small>${date}</small></div><div class="receipt-divider"></div><div class="receipt-customer"><strong>Customer:</strong> ${order.customer} (${order.type})<br>${order.phone ? `<strong>Phone:</strong> ${order.phone}` : ''}</div><div class="receipt-items"><div class="item"><span>${order.productsDesc}</span><span>${order.productPrice}₵</span></div>${order.flavours.length ? `<div class="item-meta">🍰 Flavours: ${order.flavours.join(', ')}</div>` : ''}${order.toppings.length ? `<div class="item"><span>Toppings (${order.toppings.join(', ')})</span><span>${order.toppingsCost}₵</span></div>` : ''}${order.notes ? `<div class="item-meta" style="border-top:1px dashed #eee; padding-top:5px; margin-top:5px;">📝 Notes: ${order.notes}</div>` : ''}</div><div class="receipt-divider"></div><div class="receipt-total"><span>TOTAL</span><span>${order.total}₵</span></div><div class="receipt-footer"><p>Status: ${order.status.toUpperCase()}</p><div class="receipt-divider" style="border-style: dotted; opacity:0.3;"></div><p>Thank you for your support! 🥐</p></div></div>`;
}

function openReceipt(order) { const modal = document.getElementById('receiptModal'); const inner = document.getElementById('receiptInner'); if (modal && inner) { inner.innerHTML = generateReceiptHtml(order); modal.classList.add('active'); window.currentReceiptOrder = order; } }

document.getElementById('closeReceiptModern').onclick = () => document.getElementById('receiptModal').classList.remove('active');
document.getElementById('printReceiptModern').onclick = () => {
    window.print();
};

function renderAll() { renderSelectors(); renderFlavorsAndToppings(); renderDashboardAndList(); renderInventory(); renderCustomers(); renderSettings(); updateUI(); renderCheckpointsList(); checkStoragePersistence(); }
document.addEventListener('DOMContentLoaded', init);
