//app.js
// --- CENTRAL APPLICATION STATE STATE ---
const state = {
  currentView: 'home',
  products: [],
  categories: [],
  cart: [],
  wishlist: [],
  compareList: [],
  currentUser: null,
  authToken: localStorage.getItem('token') || null,
  activeCoupon: null,
  selectedPincodeValidated: false,
  deliveryEstimationDays: 3,
  currentProductDetail: null
};

// Auto-parse existing login
if (localStorage.getItem('user')) {
  state.currentUser = JSON.parse(localStorage.getItem('user'));
}

// Set up server base url dynamically
const API_BASE = window.location.origin;

// Initialize app components on load
document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  await loadCoreData();
  renderApp();
  updateHeaderCounts();
});

// Theme Selector
function initTheme() {
  const isDark = localStorage.getItem('theme') === 'dark' || 
    (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (isDark) {
    document.documentElement.classList.add('dark');
    document.getElementById('theme-icon').className = 'fa-solid fa-sun';
  } else {
    document.documentElement.classList.remove('dark');
    document.getElementById('theme-icon').className = 'fa-solid fa-moon';
  }
}

function toggleTheme() {
  if (document.documentElement.classList.contains('dark')) {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('theme', 'light');
    document.getElementById('theme-icon').className = 'fa-solid fa-moon';
  } else {
    document.documentElement.classList.add('dark');
    localStorage.setItem('theme', 'dark');
    document.getElementById('theme-icon').className = 'fa-solid fa-sun';
  }
}

// --- NETWORK CORE API REQS ---
async function loadCoreData() {
  try {
    const pRes = await fetch(`${API_BASE}/api/products`);
    state.products = await pRes.json();

    const cRes = await fetch(`${API_BASE}/api/categories`);
    state.categories = await cRes.json();

    if (state.authToken) {
      await fetchUserCart();
    }
  } catch (error) {
    console.error('Core loading system exception:', error);
  }
}

async function fetchUserCart() {
  try {
    const res = await fetch(`${API_BASE}/api/cart`, {
      headers: { 'Authorization': `Bearer ${state.authToken}` }
    });
    if (res.ok) {
      state.cart = await res.json();
    }
  } catch (err) {
    console.error('Cart fetching issue:', err);
  }
}

// --- SPA VIEW ROUTER ---
function navigateTo(view, detailsId = null) {
  state.currentView = view;
  
  // Hide all screens
  document.querySelectorAll('.view').forEach(elem => elem.classList.add('hidden'));
  
  // Transition focus area
  const target = document.getElementById(`view-${view}`);
  if (target) target.classList.remove('hidden');

  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Custom screen actions
  if (view === 'home') renderHomepage();
  else if (view === 'catalog') renderCatalog();
  else if (view === 'cart') renderCart();
  else if (view === 'wishlist') renderWishlist();
  else if (view === 'comparison') renderComparison();
  else if (view === 'admin') renderAdminDashboard();
  else if (view === 'product-details' && detailsId) renderProductDetails(detailsId);
  else if (view === 'orders') renderOrderHistory();

  // Highlight bottom navigation items
  document.getElementById('user-dropdown').classList.add('hidden');
}

// --- SCREEN RENDERING LOGIC ---

// 1. Home
function renderHomepage() {
  // Categories Pill container
  const catGrid = document.getElementById('home-categories-grid');
  catGrid.innerHTML = state.categories.map(cat => `
    <div onclick="filterByCategory('${cat}')" class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl text-center cursor-pointer hover:border-blue-500 hover:shadow-md transition">
      <div class="text-sm font-bold tracking-tight">${cat}</div>
    </div>
  `).join('');

  // Featured Products
  const featGrid = document.getElementById('homepage-featured-grid');
  const hotTech = state.products.slice(0, 4);
  featGrid.innerHTML = hotTech.map(p => renderProductCardHTML(p)).join('');
}

// Helper card rendering
function renderProductCardHTML(p) {
  const discount = Math.round(((p.mrp - p.price) / p.mrp) * 100);
  const emiVal = Math.round(p.price / 12);
  const isInWishlist = state.wishlist.some(w => w._id === p._id);
  const ratingStars = Array(5).fill().map((_, i) => 
    i < Math.floor(p.ratings?.average || 4) 
      ? '<i class="fa-solid fa-star text-yellow-400"></i>' 
      : '<i class="fa-regular fa-star text-slate-300"></i>'
  ).join('');

  return `
    <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden p-4 relative group flex flex-col justify-between hover:shadow-lg transition duration-200">
      
      <!-- Top Badges -->
      <div class="flex justify-between items-center mb-3">
        <span class="bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 text-[10px] font-bold px-2 py-0.5 rounded-full">${discount}% OFF</span>
        <button onclick="toggleWishlist('${p._id}', event)" class="text-slate-400 hover:text-red-500 transition">
          <i class="${isInWishlist ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart'} text-sm"></i>
        </button>
      </div>

      <!-- Image Area -->
      <div onclick="navigateTo('product-details', '${p._id}')" class="h-36 w-full flex items-center justify-center cursor-pointer mb-3">
        <img src="${p.images[0]}" alt="${p.name}" class="max-h-full max-w-full object-contain rounded-xl transform group-hover:scale-105 transition duration-300">
      </div>

      <!-- Detail details -->
      <div class="space-y-1">
        <span class="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">${p.brand}</span>
        <h4 onclick="navigateTo('product-details', '${p._id}')" class="font-bold text-sm leading-tight text-slate-800 dark:text-white cursor-pointer hover:text-blue-500 line-clamp-1">${p.name}</h4>
        
        <!-- Ratings -->
        <div class="flex items-center gap-1.5 text-xs">
          <div class="flex">${ratingStars}</div>
          <span class="text-slate-400 text-[10px]">(${p.ratings?.count || 12})</span>
        </div>

        <!-- Prices -->
        <div class="pt-2">
          <div class="text-xs text-slate-400 line-through">MRP ₹${p.mrp.toLocaleString('en-IN')}</div>
          <div class="flex items-baseline gap-2">
            <span class="font-mono font-extrabold text-base text-blue-600 dark:text-blue-400">₹${p.price.toLocaleString('en-IN')}</span>
            <span class="text-[10px] text-green-500 font-semibold">Save ₹${(p.mrp - p.price).toLocaleString('en-IN')}</span>
          </div>
          <p class="text-[9px] text-slate-400 mt-1">EMI from ₹${emiVal.toLocaleString('en-IN')}/mo</p>
        </div>
      </div>

      <!-- Action Footer buttons -->
      <div class="grid grid-cols-2 gap-2 mt-4">
        <button onclick="toggleCompare('${p._id}', event)" class="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold py-1.5 rounded-xl hover:bg-slate-200 transition">Compare</button>
        <button onclick="addToCart('${p._id}')" class="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold py-1.5 rounded-xl transition">Buy</button>
      </div>
    </div>
  `;
}

// 2. Catalog rendering with selector integration
function renderCatalog() {
  // Setup selectors
  const catFilter = document.getElementById('filter-category');
  catFilter.innerHTML = '<option value="">All Categories</option>' + 
    state.categories.map(c => `<option value="${c}">${c}</option>`).join('');

  applyFilters();
}

function updatePriceLabel(val) {
  document.getElementById('price-slider-label').innerText = `₹${Number(val).toLocaleString('en-IN')}`;
}

async function applyFilters() {
  const cat = document.getElementById('filter-category').value;
  const brand = document.getElementById('filter-brand').value;
  const maxPrice = document.getElementById('filter-price').value;
  const sort = document.getElementById('sort-selector').value;

  // Query construction
  const url = new URL(`${API_BASE}/api/products`);
  if (cat) url.searchParams.append('category', cat);
  if (brand) url.searchParams.append('brand', brand);
  if (maxPrice) url.searchParams.append('maxPrice', maxPrice);
  if (sort) url.searchParams.append('sort', sort);

  try {
    const res = await fetch(url);
    const filteredProducts = await res.json();
    
    document.getElementById('catalog-count').innerText = filteredProducts.length;
    const grid = document.getElementById('catalog-grid');
    
    if (filteredProducts.length === 0) {
      grid.innerHTML = `
        <div class="col-span-full py-16 text-center space-y-4">
          <i class="fa-solid fa-ban text-4xl text-slate-300"></i>
          <p class="text-slate-500">No tech devices match your configuration filters.</p>
        </div>
      `;
    } else {
      grid.innerHTML = filteredProducts.map(p => renderProductCardHTML(p)).join('');
    }
  } catch (error) {
    console.error('Filter application error:', error);
  }
}

function filterByCategory(cat) {
  navigateTo('catalog');
  setTimeout(() => {
    document.getElementById('filter-category').value = cat;
    applyFilters();
  }, 100);
}

function clearAllFilters() {
  document.getElementById('filter-category').value = '';
  document.getElementById('filter-brand').value = '';
  document.getElementById('filter-price').value = 100000;
  updatePriceLabel(100000);
  applyFilters();
}

// 3. Product Detail Rendering
async function renderProductDetails(id) {
  try {
    const res = await fetch(`${API_BASE}/api/products/${id}`);
    const p = await res.json();
    state.currentProductDetail = p;

    const discount = Math.round(((p.mrp - p.price) / p.mrp) * 100);
    const detailContainer = document.getElementById('product-detail-container');

    const specRows = Object.entries(p.specifications || {}).map(([key, val]) => `
      <div class="grid grid-cols-3 border-b border-slate-100 dark:border-slate-800/50 py-2.5 text-xs">
        <span class="text-slate-400 font-medium">${key}</span>
        <span class="col-span-2 text-slate-800 dark:text-slate-200 font-semibold">${val}</span>
      </div>
    `).join('');

    const colorsHTML = (p.colors || []).map(col => `
      <label class="border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl cursor-pointer hover:border-blue-500 text-xs flex items-center gap-1">
        <input type="radio" name="detail-color" value="${col}" checked>
        <span>${col}</span>
      </label>
    `).join('');

    const storageHTML = (p.storage || []).map(st => `
      <label class="border border-slate-200 dark:border-slate-800 px-3 py-1.5 rounded-xl cursor-pointer hover:border-blue-500 text-xs flex items-center gap-1">
        <input type="radio" name="detail-storage" value="${st}" checked>
        <span>${st}</span>
      </label>
    `).join('');

    detailContainer.innerHTML = `
      <!-- Left image stack -->
      <div class="space-y-4">
        <div class="w-full h-80 bg-slate-50 dark:bg-slate-800 rounded-3xl flex items-center justify-center p-6 border border-slate-100 dark:border-slate-800">
          <img src="${p.images[0]}" id="main-detail-image" alt="${p.name}" class="max-h-full max-w-full object-contain">
        </div>
        <div class="flex gap-4">
          ${p.images.map(img => `
            <div onclick="document.getElementById('main-detail-image').src='${img}'" class="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center p-2 border border-slate-100 dark:border-slate-800 cursor-pointer">
              <img src="${img}" class="max-h-full max-w-full object-contain">
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Right spec info column -->
      <div class="space-y-6">
        <div>
          <span class="text-xs font-semibold text-slate-400 uppercase tracking-widest">${p.brand}</span>
          <h1 class="text-2xl md:text-3xl font-black text-slate-800 dark:text-white mt-1">${p.name}</h1>
          <p class="text-slate-500 dark:text-slate-400 text-sm mt-3 leading-relaxed">${p.description}</p>
        </div>

        <!-- Price matrix -->
        <div class="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
          <div class="text-xs text-slate-400 line-through">MRP: ₹${p.mrp.toLocaleString('en-IN')}</div>
          <div class="flex items-baseline gap-4 mt-1">
            <span class="text-3xl font-mono font-black text-blue-600 dark:text-blue-400">₹${p.price.toLocaleString('en-IN')}</span>
            <span class="bg-green-500/10 text-green-500 border border-green-500/20 text-xs font-bold px-2 py-0.5 rounded-lg">${discount}% OFF</span>
          </div>
          <div class="text-xs text-green-500 font-semibold mt-1">You save ₹${(p.mrp - p.price).toLocaleString('en-IN')} (Inclusive of all dynamic Indian GST parameters)</div>
        </div>

        <!-- Custom configurations options -->
        ${colorsHTML.length ? `<div class="space-y-2"><h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider">Select Theme Color</h4><div class="flex flex-wrap gap-3">${colorsHTML}</div></div>` : ''}
        ${storageHTML.length ? `<div class="space-y-2"><h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider">Storage Capacity</h4><div class="flex flex-wrap gap-3">${storageHTML}</div></div>` : ''}

        <!-- India Pincode checker -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-slate-400 uppercase tracking-wider">Indian Pincode Checker</label>
          <div class="flex max-w-xs gap-2">
            <input type="text" id="pincode-input" placeholder="e.g. 400001" class="w-full px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs border focus:outline-none focus:border-blue-500 text-slate-800 dark:text-white">
            <button onclick="checkDeliveryAvailability()" class="bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 hover:dark:bg-slate-600 text-white font-bold text-xs px-4 rounded-xl transition">Check</button>
          </div>
          <span id="pincode-result" class="text-[11px] block text-slate-400"></span>
        </div>

        <!-- Quantity & Buy stack -->
        <div class="flex items-center gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div class="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
            <button onclick="adjustDetailQuantity(-1)" class="w-8 h-8 flex items-center justify-center font-bold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg">-</button>
            <span id="detail-qty" class="w-10 text-center text-sm font-bold font-mono">1</span>
            <button onclick="adjustDetailQuantity(1)" class="w-8 h-8 flex items-center justify-center font-bold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg">+</button>
          </div>
          <button onclick="addProductFromDetailToCart()" class="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition text-sm">Add to Cart Bag</button>
        </div>

        <!-- Specs Details Grid -->
        <div class="pt-4 border-t border-slate-100 dark:border-slate-800">
          <h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Technical Matrix</h4>
          <div>${specRows || '<p class="text-xs text-slate-400">Universal specifications apply.</p>'}</div>
        </div>
      </div>
    `;
  } catch (err) {
    console.error('Detail fetch error:', err);
  }
}

// Helper methods on product details page
let detailQuantity = 1;
function adjustDetailQuantity(delta) {
  detailQuantity = Math.max(1, detailQuantity + delta);
  document.getElementById('detail-qty').innerText = detailQuantity;
}

function addProductFromDetailToCart() {
  if (!state.currentProductDetail) return;
  const colRadio = document.querySelector('input[name="detail-color"]:checked');
  const stRadio = document.querySelector('input[name="detail-storage"]:checked');
  
  addToCart(
    state.currentProductDetail._id, 
    detailQuantity, 
    colRadio ? colRadio.value : null, 
    stRadio ? stRadio.value : null
  );
}

// Pincode lookup algorithm
function checkDeliveryAvailability() {
  const pin = document.getElementById('pincode-input').value.trim();
  const resLabel = document.getElementById('pincode-result');

  if (!/^\d{6}$/.test(pin)) {
    resLabel.className = "text-red-500 text-[11px]";
    resLabel.innerText = "Please input a valid 6-digit Indian Pincode format.";
    return;
  }

  const isMetropolitan = /^[1-4]/.test(pin); // Simplistic mock rule matching major hubs
  if (isMetropolitan) {
    resLabel.className = "text-green-500 text-[11px]";
    resLabel.innerText = "Fast Metro dispatch active! Delivery guaranteed inside 24-48 Hours.";
  } else {
    resLabel.className = "text-blue-500 text-[11px]";
    resLabel.innerText = "Standard dispatch route active. Estimated delivery: 3 to 5 business days.";
  }
}

// 4. Cart Rendering
function renderCart() {
  const container = document.getElementById('cart-items-wrapper');
  
  if (state.cart.length === 0) {
    container.innerHTML = `
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center space-y-4 shadow-sm">
        <i class="fa-solid fa-basket-shopping text-4xl text-slate-300"></i>
        <h3 class="font-bold text-lg">Your Cart is Empty</h3>
        <p class="text-slate-500 text-sm">Add some amazing tech gears on catalog directory.</p>
        <button onclick="navigateTo('catalog')" class="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-6 py-2.5 rounded-xl transition">Shop Now</button>
      </div>
    `;
    updateSummaryCalculation(0);
    return;
  }

  container.innerHTML = state.cart.map(item => {
    const p = item.product;
    if (!p) return '';
    return `
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row items-center gap-4 justify-between">
        <div class="flex items-center gap-4 w-full sm:w-auto">
          <img src="${p.images[0]}" class="w-16 h-16 object-contain bg-slate-50 dark:bg-slate-800 rounded-xl p-1">
          <div>
            <h4 class="font-bold text-sm leading-tight text-slate-800 dark:text-white">${p.name}</h4>
            <div class="text-[10px] text-slate-400 mt-1 space-x-2">
              ${item.selectedColor ? `<span>Theme: ${item.selectedColor}</span>` : ''}
              ${item.selectedStorage ? `<span>Storage: ${item.selectedStorage}</span>` : ''}
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto mt-3 sm:mt-0">
          <div class="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
            <button onclick="updateCartItemQuantity('${item._id}', ${item.quantity - 1})" class="w-6 h-6 flex items-center justify-center font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 rounded">-</button>
            <span class="w-8 text-center text-xs font-bold font-mono">${item.quantity}</span>
            <button onclick="updateCartItemQuantity('${item._id}', ${item.quantity + 1})" class="w-6 h-6 flex items-center justify-center font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 rounded">+</button>
          </div>
          <div class="text-right">
            <div class="font-mono font-bold text-sm">₹${(p.price * item.quantity).toLocaleString('en-IN')}</div>
            <button onclick="removeCartItem('${item._id}')" class="text-slate-400 hover:text-red-500 text-xs mt-1 transition">Delete</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  const subtotal = state.cart.reduce((acc, current) => acc + (current.product ? current.product.price * current.quantity : 0), 0);
  updateSummaryCalculation(subtotal);
}

function updateSummaryCalculation(subtotal) {
  let discount = 0;
  if (state.activeCoupon === 'HASHIRA10') {
    discount = Math.round(subtotal * 0.1);
  }

  const tax = Math.round((subtotal - discount) * 0.18); // Indian 18% standard electronic GST parameters
  const finalTotal = subtotal - discount + tax;

  document.getElementById('cart-summary-subtotal').innerText = `₹${subtotal.toLocaleString('en-IN')}`;
  document.getElementById('cart-summary-discount').innerText = `-₹${discount.toLocaleString('en-IN')}`;
  document.getElementById('cart-summary-tax').innerText = `₹${tax.toLocaleString('en-IN')}`;
  document.getElementById('cart-summary-total').innerText = `₹${finalTotal.toLocaleString('en-IN')}`;
}

function applyPromoCoupon() {
  const code = document.getElementById('cart-coupon-input').value.trim().toUpperCase();
  const label = document.getElementById('coupon-message');
  
  if (code === 'HASHIRA10') {
    state.activeCoupon = 'HASHIRA10';
    label.className = "text-green-500 text-xs mt-1";
    label.innerText = "Promo Code Active! 10% Flat reduction calculated.";
  } else {
    state.activeCoupon = null;
    label.className = "text-red-500 text-xs mt-1";
    label.innerText = "Invalid coupon code identifier.";
  }
  renderCart();
}

// 5. Wishlist Rendering
function renderWishlist() {
  const grid = document.getElementById('wishlist-grid');
  if (state.wishlist.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-16 text-center space-y-4">
        <i class="fa-regular fa-heart text-4xl text-slate-300"></i>
        <p class="text-slate-500">Your custom wishlist repository is empty.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = state.wishlist.map(p => renderProductCardHTML(p)).join('');
}

// 6. Technology Comparison Table Matrix
function renderComparison() {
  const wrapper = document.getElementById('comparison-table-wrapper');
  
  if (state.compareList.length === 0) {
    wrapper.innerHTML = `
      <div class="p-12 text-center space-y-4">
        <i class="fa-solid fa-scale-balanced text-4xl text-slate-300"></i>
        <p class="text-slate-500">Add up to 3 products to compare structural specifications matrix side-by-side.</p>
        <button onclick="navigateTo('catalog')" class="bg-blue-600 text-white text-xs px-4 py-2 rounded-xl">Search Devices</button>
      </div>
    `;
    return;
  }

  const columns = state.compareList.map(p => `
    <th class="p-4 border-b border-slate-200 dark:border-slate-800 text-center w-64 min-w-[200px]">
      <div class="flex flex-col items-center space-y-2">
        <img src="${p.images[0]}" class="h-16 object-contain bg-slate-50 dark:bg-slate-800 rounded-xl p-1">
        <h4 class="font-bold text-xs line-clamp-2">${p.name}</h4>
        <span class="text-blue-500 font-bold font-mono text-xs">₹${p.price.toLocaleString('en-IN')}</span>
        <button onclick="toggleCompare('${p._id}', event)" class="text-red-500 text-[10px] hover:underline">Remove</button>
      </div>
    </th>
  `).join('');

  const featuresList = ["brand", "category", "stock"];
  const featureRows = featuresList.map(feature => `
    <tr class="border-b border-slate-100 dark:border-slate-800/50">
      <td class="p-4 font-bold text-xs text-slate-400 capitalize bg-slate-50 dark:bg-slate-900/50">${feature}</td>
      ${state.compareList.map(p => `<td class="p-4 text-xs font-semibold text-center">${p[feature]}</td>`).join('')}
    </tr>
  `).join('');

  wrapper.innerHTML = `
    <table class="w-full text-left border-collapse">
      <thead>
        <tr class="bg-slate-50 dark:bg-slate-900/50">
          <th class="p-4 border-b border-slate-200 dark:border-slate-800 text-xs uppercase tracking-wider font-bold text-slate-400">Structural Specs</th>
          ${columns}
        </tr>
      </thead>
      <tbody>
        ${featureRows}
      </tbody>
    </table>
  `;
}

// 7. Order history view
async function renderOrderHistory() {
  const container = document.getElementById('orders-list-wrapper');
  if (!state.authToken) {
    container.innerHTML = `<p class="text-slate-500">Sign in to review account specific invoice orders.</p>`;
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/orders/my-orders`, {
      headers: { 'Authorization': `Bearer ${state.authToken}` }
    });
    const orders = await res.json();
    
    if (orders.length === 0) {
      container.innerHTML = `<p class="text-slate-500 text-sm">No transaction orders logged against this digital profile.</p>`;
      return;
    }

    container.innerHTML = orders.map(ord => `
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl space-y-4 shadow-sm">
        <div class="flex flex-col sm:flex-row justify-between border-b border-slate-100 dark:border-slate-800 pb-3 gap-2">
          <div>
            <div class="text-xs text-slate-400">Order Placed Date</div>
            <div class="text-xs font-bold">${new Date(ord.createdAt).toLocaleDateString('en-IN')}</div>
          </div>
          <div>
            <div class="text-xs text-slate-400">Tracking Code</div>
            <div class="text-xs font-bold font-mono text-blue-500">${ord.trackingNumber}</div>
          </div>
          <div>
            <div class="text-xs text-slate-400">Status</div>
            <span class="bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded-full">${ord.orderStatus}</span>
          </div>
          <div>
            <div class="text-xs text-slate-400">Grand Total Paid</div>
            <div class="text-xs font-extrabold font-mono">₹${ord.total.toLocaleString('en-IN')}</div>
          </div>
        </div>

        <div class="space-y-3">
          ${ord.items.map(it => `
            <div class="flex justify-between items-center text-xs">
              <span>${it.name} <span class="text-slate-400">x${it.quantity}</span></span>
              <span class="font-mono font-semibold">₹${it.price.toLocaleString('en-IN')}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');

  } catch (err) {
    console.error('Invoice retrieval exception:', err);
  }
}

// 8. Admin Control view
async function renderAdminDashboard() {
  if (!state.currentUser || state.currentUser.role !== 'admin') {
    navigateTo('home');
    return;
  }

  try {
    const statsRes = await fetch(`${API_BASE}/api/admin/stats`, {
      headers: { 'Authorization': `Bearer ${state.authToken}` }
    });
    const stats = await statsRes.json();

    document.getElementById('admin-revenue-metric').innerText = `₹${stats.totalRevenue.toLocaleString('en-IN')}`;
    document.getElementById('admin-orders-metric').innerText = stats.totalOrders;
    document.getElementById('admin-products-metric').innerText = stats.totalProducts;
    document.getElementById('admin-users-metric').innerText = stats.totalUsers;

    // Render Admin Products
    const productsRes = await fetch(`${API_BASE}/api/products`);
    const products = await productsRes.json();
    const pTableBody = document.getElementById('admin-products-table-body');
    
    pTableBody.innerHTML = products.map(p => `
      <tr class="border-b border-slate-100 dark:border-slate-800/50">
        <td class="p-3 font-semibold">${p.name}</td>
        <td class="p-3">${p.category}</td>
        <td class="p-3 font-mono">₹${p.price.toLocaleString('en-IN')}</td>
        <td class="p-3 font-mono">${p.stock}</td>
        <td class="p-3 text-right space-x-2">
          <button onclick="loadProductIntoModal('${p._id}')" class="text-blue-500 hover:underline">Edit</button>
          <button onclick="deleteProductFromInventory('${p._id}')" class="text-red-500 hover:underline">Delete</button>
        </td>
      </tr>
    `).join('');

    // Render Admin System Orders
    const ordersRes = await fetch(`${API_BASE}/api/admin/orders`, {
      headers: { 'Authorization': `Bearer ${state.authToken}` }
    });
    const orders = await ordersRes.json();
    const oTableBody = document.getElementById('admin-orders-table-body');

    oTableBody.innerHTML = orders.map(ord => `
      <tr class="border-b border-slate-100 dark:border-slate-800/50">
        <td class="p-3 font-mono">${ord.trackingNumber}</td>
        <td class="p-3 font-mono">₹${ord.total.toLocaleString('en-IN')}</td>
        <td class="p-3"><span class="bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-[10px] font-bold px-2 py-0.5 rounded-full">${ord.orderStatus}</span></td>
        <td class="p-3 text-right">
          <select onchange="updateOrderStatus('${ord._id}', this.value)" class="bg-slate-100 dark:bg-slate-800 border-0 rounded text-xs p-1">
            <option value="">Update Status</option>
            <option value="Processing">Processing</option>
            <option value="Shipped">Shipped</option>
            <option value="Delivered">Delivered</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </td>
      </tr>
    `).join('');

  } catch (error) {
    console.error('Admin loading screen issue:', error);
  }
}

// --- UTILITY ACTION HANDLERS ---

// Auth System Action Handles
function toggleUserDropdown() {
  const dd = document.getElementById('user-dropdown');
  dd.classList.toggle('hidden');

  if (state.currentUser) {
    dd.innerHTML = `
      <div class="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
        <div class="font-bold text-sm truncate">${state.currentUser.name}</div>
        <div class="text-xs text-slate-400 truncate">${state.currentUser.email}</div>
      </div>
      ${state.currentUser.role === 'admin' ? `<a href="#" onclick="navigateTo('admin')" class="block px-4 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-500 font-bold">Admin Panel</a>` : ''}
      <a href="#" onclick="navigateTo('orders')" class="block px-4 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800">My Orders</a>
      <a href="#" onclick="handleLogout()" class="block px-4 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 text-red-500 border-t border-slate-100 dark:border-slate-800 mt-2">Log Out</a>
    `;
  } else {
    dd.innerHTML = `
      <a href="#" onclick="navigateTo('auth')" class="block px-4 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-center text-blue-500">Sign In / Register</a>
    `;
  }
}

function switchAuthTab(tab) {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabLogin = document.getElementById('auth-tab-login');
  const tabRegister = document.getElementById('auth-tab-register');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    tabLogin.className = "font-bold text-lg border-b-2 border-blue-600 pb-2";
    tabRegister.className = "font-bold text-lg text-slate-400 pb-2";
  } else {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    tabRegister.className = "font-bold text-lg border-b-2 border-blue-600 pb-2";
    tabLogin.className = "font-bold text-lg text-slate-400 pb-2";
  }
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('register-name').value;
  const email = document.getElementById('register-email').value;
  const password = document.getElementById('register-password').value;
  const adminCode = document.getElementById('register-admin-code').value;

  try {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, isAdminCode: adminCode })
    });
    const data = await res.json();
    if (res.ok) {
      processLoginPayload(data);
    } else {
      alert(data.error);
    }
  } catch (error) {
    console.error('Registration dispatch issue:', error);
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (res.ok) {
      processLoginPayload(data);
    } else {
      alert(data.error);
    }
  } catch (error) {
    console.error('Login dispatch error:', error);
  }
}

function processLoginPayload(payload) {
  state.authToken = payload.token;
  state.currentUser = payload.user;
  localStorage.setItem('token', payload.token);
  localStorage.setItem('user', JSON.stringify(payload.user));
  
  // Set profile avatar
  document.getElementById('user-avatar-initials').innerText = payload.user.name[0].toUpperCase();
  
  // Reload details
  loadCoreData().then(() => {
    navigateTo('home');
    updateHeaderCounts();
  });
}

function handleLogout() {
  state.authToken = null;
  state.currentUser = null;
  state.cart = [];
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  document.getElementById('user-avatar-initials').innerText = 'G';
  navigateTo('home');
  updateHeaderCounts();
}

// Global search autocomplete system query
async function handleSearchSuggestions(q) {
  const dd = document.getElementById('search-suggestions');
  if (q.trim().length === 0) {
    dd.classList.add('hidden');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/search?q=${encodeURIComponent(q)}`);
    const suggestions = await res.json();

    if (suggestions.length === 0) {
      dd.innerHTML = `<div class="p-3 text-xs text-slate-400 text-center">No structural matching models.</div>`;
    } else {
      dd.innerHTML = suggestions.map(s => `
        <div onclick="navigateTo('product-details', '${s._id}'); document.getElementById('search-suggestions').classList.add('hidden');" class="flex items-center gap-3 p-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
          <img src="${s.images[0]}" class="w-8 h-8 object-contain bg-slate-100 dark:bg-slate-700 rounded-lg">
          <div>
            <div class="text-xs font-bold leading-tight">${s.name}</div>
            <div class="text-[10px] text-slate-400 font-mono">₹${s.price.toLocaleString('en-IN')}</div>
          </div>
        </div>
      `).join('');
    }
    dd.classList.remove('hidden');
  } catch (err) {
    console.error('Autocomplete API issue:', err);
  }
}

// Cart mutations
async function addToCart(productId, quantity = 1, color = null, storage = null) {
  if (!state.authToken) {
    alert("Please sign in or register to purchase items and add to your cart.");
    navigateTo('auth');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/cart`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.authToken}`
      },
      body: JSON.stringify({ productId, quantity, color, storage })
    });
    
    if (res.ok) {
      state.cart = await res.json();
      updateHeaderCounts();
      alert("Added to your secure shipping bag.");
    }
  } catch (error) {
    console.error('Cart push error:', error);
  }
}

async function updateCartItemQuantity(itemId, quantity) {
  if (quantity < 1) {
    removeCartItem(itemId);
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/cart/${itemId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.authToken}`
      },
      body: JSON.stringify({ quantity })
    });
    if (res.ok) {
      state.cart = await res.json();
      renderCart();
      updateHeaderCounts();
    }
  } catch (error) {
    console.error('Quantity update exception:', error);
  }
}

async function removeCartItem(itemId) {
  try {
    const res = await fetch(`${API_BASE}/api/cart/${itemId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${state.authToken}` }
    });
    if (res.ok) {
      state.cart = await res.json();
      renderCart();
      updateHeaderCounts();
    }
  } catch (error) {
    console.error('Cart item removal exception:', error);
  }
}

// Wishlist interaction logic
function toggleWishlist(id, event) {
  event.stopPropagation();
  const index = state.wishlist.findIndex(item => item._id === id);
  const targetProduct = state.products.find(p => p._id === id);

  if (index > -1) {
    state.wishlist.splice(index, 1);
  } else if (targetProduct) {
    state.wishlist.push(targetProduct);
  }

  updateHeaderCounts();
  // Live render catalog changes if active view
  if (state.currentView === 'catalog') renderCatalog();
  else if (state.currentView === 'home') renderHomepage();
  else if (state.currentView === 'wishlist') renderWishlist();
}

// Side-by-side comparison arrays
function toggleCompare(id, event) {
  event.stopPropagation();
  const index = state.compareList.findIndex(item => item._id === id);
  const targetProduct = state.products.find(p => p._id === id);

  if (index > -1) {
    state.compareList.splice(index, 1);
  } else if (targetProduct) {
    if (state.compareList.length >= 3) {
      alert("Can only compare up to 3 models simultaneously.");
      return;
    }
    state.compareList.push(targetProduct);
  }

  updateHeaderCounts();
  if (state.currentView === 'comparison') renderComparison();
}

function updateHeaderCounts() {
  document.getElementById('wishlist-count').innerText = state.wishlist.length;
  
  const totalCartQty = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  document.getElementById('cart-count').innerText = totalCartQty;
  document.getElementById('mobile-cart-count').innerText = totalCartQty;

  const compBadge = document.getElementById('compare-badge');
  compBadge.innerText = state.compareList.length;
  if (state.compareList.length > 0) compBadge.classList.remove('hidden');
  else compBadge.classList.add('hidden');
}

// Checkout Form handling
function validateCheckoutPincode(pin) {
  const pinStatus = document.getElementById('pincode-status');
  if (/^\d{6}$/.test(pin)) {
    state.selectedPincodeValidated = true;
    const isMetropolitan = /^[1-4]/.test(pin);
    state.deliveryEstimationDays = isMetropolitan ? 2 : 4;
    
    pinStatus.className = "text-green-500 text-xs mt-1 block font-semibold";
    pinStatus.innerText = `Shipping Address Verified. Est. delivery in ${state.deliveryEstimationDays} Days.`;
  } else {
    state.selectedPincodeValidated = false;
    pinStatus.className = "text-red-500 text-xs mt-1 block";
    pinStatus.innerText = "Please supply a 6-digit PIN.";
  }
}

function goToStepTwo() {
  if (!state.selectedPincodeValidated) {
    alert("Please provide a valid Indian 6-digit shipping Pincode.");
    return;
  }
  document.getElementById('checkout-step-1').classList.add('hidden');
  document.getElementById('checkout-step-2').classList.remove('hidden');
  
  // Calculate and show total
  const subtotal = state.cart.reduce((acc, c) => acc + (c.product ? c.product.price * c.quantity : 0), 0);
  let discount = 0;
  if (state.activeCoupon === 'HASHIRA10') discount = Math.round(subtotal * 0.1);
  const tax = Math.round((subtotal - discount) * 0.18);
  const grandTotal = subtotal - discount + tax;

  document.getElementById('checkout-grand-total').innerText = `₹${grandTotal.toLocaleString('en-IN')}`;
}

function goToStepOne() {
  document.getElementById('checkout-step-2').classList.add('hidden');
  document.getElementById('checkout-step-1').classList.remove('hidden');
}

async function handleCheckoutSubmit(e) {
  e.preventDefault();

  const subtotal = state.cart.reduce((acc, c) => acc + (c.product ? c.product.price * c.quantity : 0), 0);
  let discount = 0;
  if (state.activeCoupon === 'HASHIRA10') discount = Math.round(subtotal * 0.1);
  const tax = Math.round((subtotal - discount) * 0.18);
  const total = subtotal - discount + tax;

  const payload = {
    items: state.cart.map(item => ({
      product: item.product._id,
      name: item.product.name,
      price: item.product.price,
      quantity: item.quantity,
      selectedColor: item.selectedColor,
      selectedStorage: item.selectedStorage
    })),
    shippingAddress: {
      street: document.getElementById('shipping-street').value,
      city: document.getElementById('shipping-city').value,
      state: document.getElementById('shipping-state').value,
      zip: document.getElementById('shipping-zip').value,
      country: 'India'
    },
    paymentMethod: document.querySelector('input[name="paymentMethod"]:checked').value,
    totals: { subtotal, discount, tax, total }
  };

  try {
    const res = await fetch(`${API_BASE}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.authToken}`
      },
      body: JSON.stringify(payload)
    });

    const orderData = await res.json();
    if (res.ok) {
      state.cart = [];
      updateHeaderCounts();
      
      // Update view confirmation
      document.getElementById('confirm-tracking-no').innerText = orderData.trackingNumber;
      document.getElementById('confirm-payment-status').innerText = orderData.paymentStatus;
      document.getElementById('confirm-method').innerText = orderData.paymentMethod;
      
      navigateTo('confirmation');
    } else {
      alert(orderData.error);
    }
  } catch (error) {
    console.error('Checkout processing failed:', error);
  }
}

// Mock Invoice Download
function downloadGSTInvoice() {
  alert("Invoice downloaded. Dynamic GST computation breakdown details successfully exported.");
}

// --- ADMIN CONTROL CRUD MUTATIONS ---

function toggleProductAddModal() {
  const m = document.getElementById('product-modal');
  m.classList.toggle('hidden');
  document.getElementById('product-form').reset();
  document.getElementById('product-id-field').value = '';
  document.getElementById('product-modal-title').innerText = "Add New Product";
}

async function loadProductIntoModal(id) {
  try {
    const res = await fetch(`${API_BASE}/api/products/${id}`);
    const p = await res.json();

    document.getElementById('product-id-field').value = p._id;
    document.getElementById('modal-p-name').value = p.name;
    document.getElementById('modal-p-brand').value = p.brand;
    document.getElementById('modal-p-category').value = p.category;
    document.getElementById('modal-p-stock').value = p.stock;
    document.getElementById('modal-p-price').value = p.price;
    document.getElementById('modal-p-mrp').value = p.mrp;
    document.getElementById('modal-p-image').value = p.images[0];
    document.getElementById('modal-p-description').value = p.description;

    document.getElementById('product-modal-title').innerText = "Edit Tech Product";
    document.getElementById('product-modal').classList.remove('hidden');
  } catch (err) {
    console.error('Admin edit pre-fill error:', err);
  }
}

async function handleProductFormSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('product-id-field').value;
  const payload = {
    name: document.getElementById('modal-p-name').value,
    brand: document.getElementById('modal-p-brand').value,
    category: document.getElementById('modal-p-category').value,
    stock: Number(document.getElementById('modal-p-stock').value),
    price: Number(document.getElementById('modal-p-price').value),
    mrp: Number(document.getElementById('modal-p-mrp').value),
    images: [document.getElementById('modal-p-image').value],
    description: document.getElementById('modal-p-description').value
  };

  const url = id ? `${API_BASE}/api/products/${id}` : `${API_BASE}/api/products`;
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.authToken}`
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      toggleProductAddModal();
      await loadCoreData();
      renderAdminDashboard();
    } else {
      const err = await res.json();
      alert(err.error);
    }
  } catch (error) {
    console.error('CRUD Mutation Exception:', error);
  }
}

async function deleteProductFromInventory(id) {
  if (!confirm("Are you sure you want to permanently remove this device from active storage?")) return;
  try {
    const res = await fetch(`${API_BASE}/api/products/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${state.authToken}` }
    });
    if (res.ok) {
      await loadCoreData();
      renderAdminDashboard();
    }
  } catch (error) {
    console.error('Delete item failure:', error);
  }
}

async function updateOrderStatus(orderId, orderStatus) {
  if (!orderStatus) return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/orders/${orderId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.authToken}`
      },
      body: JSON.stringify({ orderStatus })
    });
    if (res.ok) {
      renderAdminDashboard();
    }
  } catch (error) {
    console.error('Order state update failure:', error);
  }
}

function renderApp() {
  navigateTo('home');
}