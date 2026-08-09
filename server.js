require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files directly from the current root folder
app.use(express.static(__dirname));

// DB Connection
const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/hashira';
mongoose.connect(mongoURI)
  .then(() => {
    console.log('Connected to MongoDB.');
    seedProducts();
  })
  .catch(err => console.error('Database connection error:', err));

// --- DATABASE SCHEMAS & MODELS ---

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  addresses: [{
    street: String,
    city: String,
    state: String,
    zip: String,
    country: { type: String, default: 'India' }
  }],
  wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  cart: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    quantity: { type: Number, default: 1 },
    selectedColor: String,
    selectedStorage: String
  }],
  createdAt: { type: Date, default: Date.now }
});

const ProductSchema = new mongoose.Schema({
  name: { type: String, required: true },
  brand: { type: String, required: true },
  category: { type: String, required: true },
  price: { type: Number, required: true },
  mrp: { type: Number, required: true },
  description: { type: String, required: true },
  images: [{ type: String }],
  stock: { type: Number, required: true, default: 10 },
  specifications: { type: Map, of: String },
  features: [{ type: String }],
  ratings: {
    average: { type: Number, default: 4.2 },
    count: { type: Number, default: 12 }
  },
  colors: [{ type: String }],
  storage: [{ type: String }],
  reviews: [{
    userName: String,
    rating: Number,
    comment: String,
    date: { type: Date, default: Date.now }
  }],
  createdAt: { type: Date, default: Date.now }
});

const OrderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
  guestDetails: {
    name: String,
    email: String,
    phone: String
  },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    price: Number,
    quantity: Number,
    selectedColor: String,
    selectedStorage: String
  }],
  shippingAddress: {
    street: String,
    city: String,
    state: String,
    zip: String,
    country: String
  },
  paymentMethod: { type: String, required: true },
  paymentStatus: { type: String, enum: ['Pending', 'Completed', 'Failed'], default: 'Pending' },
  orderStatus: { type: String, enum: ['Processing', 'Shipped', 'Delivered', 'Cancelled'], default: 'Processing' },
  subtotal: Number,
  tax: Number,
  discount: Number,
  deliveryCharge: Number,
  total: Number,
  trackingNumber: String,
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', UserSchema);
const Product = mongoose.model('Product', ProductSchema);
const Order = mongoose.model('Order', OrderSchema);

// --- AUTO-SEED DATABASE ON INITIALIZATION ---
async function seedProducts() {
  try {
    const count = await Product.countDocuments();
    if (count > 0) return;

    const defaultProducts = [
      {
        name: "Apple iPhone 15", price: 59999, mrp: 69900, category: "Smartphones", brand: "Apple",
        description: "Experience high performance with the A16 Bionic chip, Dynamic Island, and an advanced 48MP main camera.",
        images: ["https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=600&q=80"],
        stock: 15, colors: ["Black", "Blue", "Green"], storage: ["128GB", "256GB"],
        features: ["Dynamic Island", "48MP Main Camera", "USB-C compatibility"],
        specifications: { "Display": "6.1-inch Super Retina XDR", "Chip": "A16 Bionic", "OS": "iOS 17" }
      },
      {
        name: "Samsung Galaxy S24", price: 64999, mrp: 74999, category: "Smartphones", brand: "Samsung",
        description: "Harness intelligence with Galaxy AI, a stunning AMOLED 2X display, and pro-grade photo capture.",
        images: ["https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=600&q=80"],
        stock: 12, colors: ["Onyx Black", "Marble Gray"], storage: ["256GB", "512GB"],
        features: ["Galaxy AI Translate", "Nightography", "Armor Aluminum Frame"],
        specifications: { "Display": "6.2-inch Dynamic AMOLED 2X", "Processor": "Exynos 2400", "OS": "Android 14" }
      },
      {
        name: "OnePlus 13R", price: 42999, mrp: 49999, category: "Smartphones", brand: "OnePlus",
        description: "Equipped with rapid charging, ultra-fluid 120Hz display, and robust processing capabilities.",
        images: ["https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=600&q=80"],
        stock: 20, colors: ["Iron Gray", "Cool Blue"], storage: ["128GB", "256GB"],
        features: ["100W SuperVOOC Charge", "Snapdragon Elite Gen 2", "50MP Sony Sensor"],
        specifications: { "Battery": "5500mAh", "RAM": "8GB / 12GB", "Charging": "100W Wired" }
      },
      {
        name: "ASUS Vivobook 15", price: 54990, mrp: 69990, category: "Laptops", brand: "ASUS",
        description: "Thin and light laptop for everyday productivity, featuring an ErgoSense keyboard and vibrant display.",
        images: ["https://images.unsplash.com/photo-1496181130204-755241524eab?auto=format&fit=crop&w=600&q=80"],
        stock: 10, colors: ["Quiet Blue", "Cool Silver"], storage: ["512GB SSD"],
        features: ["180-degree hinge", "AI Noise-canceling audio", "Military grade durability"],
        specifications: { "CPU": "Intel Core i5 12th Gen", "RAM": "16GB DDR4", "Storage": "512GB PCIe NVMe SSD" }
      },
      {
        name: "HP Pavilion 14", price: 62990, mrp: 74990, category: "Laptops", brand: "HP",
        description: "Power-packed compact performance designed to keep up with multitasking demands.",
        images: ["https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80"],
        stock: 8, colors: ["Natural Silver", "Warm Gold"], storage: ["512GB SSD"],
        features: ["Micro-edge display", "HP Fast Charge", "Audio by B&O"],
        specifications: { "CPU": "Intel Core i5 13th Gen", "RAM": "16GB DDR4", "Weight": "1.41 kg" }
      },
      {
        name: "Lenovo IdeaPad Slim 5", price: 59990, mrp: 72990, category: "Laptops", brand: "Lenovo",
        description: "Engineered for reliable on-the-go computing with a sleek form factor and dynamic thermal design.",
        images: ["https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80"],
        stock: 9, colors: ["Cloud Grey", "Abyss Blue"], storage: ["1TB SSD"],
        features: ["Rapid Charge Boost", "FHD Privacy Shutter Camera", "Dolby Audio Speakers"],
        specifications: { "CPU": "AMD Ryzen 7 7730U", "RAM": "16GB LPDDR5", "Display": "15.6-inch WUXGA IPS" }
      },
      {
        name: "Apple iPad 10th Generation", price: 34999, mrp: 39900, category: "Tablets", brand: "Apple",
        description: "Striking all-screen design with a 10.9-inch Liquid Retina display, powered by the A14 Bionic chip.",
        images: ["https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=600&q=80"],
        stock: 14, colors: ["Silver", "Blue", "Pink", "Yellow"], storage: ["64GB", "256GB"],
        features: ["Landscape 12MP Ultra Wide front camera", "Wi-Fi 6", "USB-C connector"],
        specifications: { "Display": "10.9-inch Liquid Retina", "Chip": "A14 Bionic", "Security": "Touch ID" }
      },
      {
        name: "Samsung Galaxy Tab S9 FE", price: 29999, mrp: 44999, category: "Tablets", brand: "Samsung",
        description: "Expand your productivity horizons with an included IP68-rated S Pen and clean, responsive UI.",
        images: ["https://images.unsplash.com/photo-1561154464-82e9adf32764?auto=format&fit=crop&w=600&q=80"],
        stock: 11, colors: ["Gray", "Mint", "Lavender"], storage: ["128GB"],
        features: ["In-box IP68 S Pen", "90Hz Refresh rate", "Dual Speakers by AKG"],
        specifications: { "Screen": "10.9 inches", "Processor": "Exynos 1380", "Battery": "8000mAh" }
      },
      {
        name: "Sony WH-1000XM5", price: 26990, mrp: 34990, category: "Headphones", brand: "Sony",
        description: "Industry-leading active noise cancellation paired with exceptional, high-fidelity sound clarity.",
        images: ["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80"],
        stock: 25, colors: ["Silver", "Black"], storage: [],
        features: ["Auto NC Optimizer", "Speak-to-Chat tech", "Up to 30-hour battery life"],
        specifications: { "Driver unit": "30mm", "Bluetooth": "Version 5.2", "Weight": "250g" }
      },
      {
        name: "boAt Nirvana 751", price: 2499, mrp: 7990, category: "Headphones", brand: "boAt",
        description: "Affordable over-ear active noise cancellation headphone delivering signature deep bass.",
        images: ["https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=600&q=80"],
        stock: 50, colors: ["Active Black", "Gunmetal Grey"], storage: [],
        features: ["Hybrid ANC (up to 33dB)", "ASAP fast charge", "65 Hours battery life"],
        specifications: { "Drivers": "40mm", "Charging time": "1 Hour", "Warranty": "1 Year" }
      },
      {
        name: "Apple Watch SE", price: 24999, mrp: 29900, category: "Smart Watches", brand: "Apple",
        description: "Essential tools to keep you connected, active, healthy, and safe.",
        images: ["https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?auto=format&fit=crop&w=600&q=80"],
        stock: 18, colors: ["Midnight", "Starlight", "Silver"], storage: [],
        features: ["Crash Detection", "Heart Rate Notifications", "Sleep stage tracking"],
        specifications: { "Size": "40mm or 44mm", "Water Resistance": "50m swimproof", "Chip": "S8 SiP" }
      },
      {
        name: "Samsung Galaxy Watch", price: 27999, mrp: 34999, category: "Smart Watches", brand: "Samsung",
        description: "Track fitness progress and metrics on our first smartwatch with dynamic body composition analysis.",
        images: ["https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=600&q=80"],
        stock: 15, colors: ["Graphite", "Silver"], storage: [],
        features: ["BIA Body Composition", "Advanced Sleep Coaching", "Auto Workout Tracking"],
        specifications: { "OS": "Wear OS Powered by Samsung", "Display": "Super AMOLED", "RAM": "2GB" }
      },
      {
        name: "Sony Bravia 55-inch 4K TV", price: 64990, mrp: 89990, category: "TVs", brand: "Sony",
        description: "Lifelike visuals optimized by the powerful 4K Processor X1, showcasing rich real-world color gradients.",
        images: ["https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=600&q=80"],
        stock: 7, colors: ["Black"], storage: [],
        features: ["Google TV interface", "Motionflow XR 200", "Dolby Audio technology"],
        specifications: { "Resolution": "3840x2160", "Refresh Rate": "60Hz", "Sound Output": "20W" }
      },
      {
        name: "LG 55-inch 4K Smart TV", price: 49990, mrp: 69990, category: "TVs", brand: "LG",
        description: "True immersion with thin-bezel structural aesthetics, WebOS smart interface, and AI picture enhancements.",
        images: ["https://images.unsplash.com/photo-1593789198777-f29bc259780e?auto=format&fit=crop&w=600&q=80"],
        stock: 10, colors: ["Black"], storage: [],
        features: ["WebOS 23", "α5 AI Processor 4K Gen6", "Game Optimizer Settings"],
        specifications: { "Display Type": "LED 4K UHD", "HDMI Ports": "3", "Sound": "2.0 Ch / 20W" }
      },
      {
        name: "Canon EOS R50", price: 59999, mrp: 74995, category: "Cameras", brand: "Canon",
        description: "Lightweight, travel-ready mirrorless camera for creators who want to step up from standard smartphones.",
        images: ["https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80"],
        stock: 5, colors: ["Black", "White"], storage: [],
        features: ["24.2MP APS-C Sensor", "Dual Pixel CMOS AF II", "Uncropped 4K 30p Video"],
        specifications: { "Megapixels": "24.2 MP", "Weight": "375g", "Lens Mount": "RF Mount" }
      },
      {
        name: "Logitech MX Master 3S", price: 7995, mrp: 9995, category: "Computer Accessories", brand: "Logitech",
        description: "An iconic ergonomic productivity mouse re-engineered with 8000 DPI track-anywhere optical technology.",
        images: ["https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80"],
        stock: 30, colors: ["Graphite", "Pale Grey"], storage: [],
        features: ["MagSpeed Electromagnetic scrolling", "Quiet Clicks tactile sensation", "Easy-Switch multi-device control"],
        specifications: { "DPI": "200 to 8000 DPI", "Battery Life": "Up to 70 days", "Connectivity": "Bluetooth / Logi Bolt" }
      },
      {
        name: "Samsung 1TB Portable SSD", price: 8999, mrp: 14999, category: "Storage", brand: "Samsung",
        description: "Blazing-fast external solid state storage with a rugged exterior protective layer.",
        images: ["https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=600&q=80"],
        stock: 40, colors: ["Titan Gray", "Indigo Blue"], storage: ["1TB", "2TB"],
        features: ["Up to 1050 MB/s speeds", "IP65 Dust & Water resistance", "3-meter drop durability"],
        specifications: { "Interface": "USB 3.2 Gen 2", "Encryption": "AES 256-bit Hardware", "Weight": "98g" }
      },
      {
        name: "Sony PlayStation 5", price: 54990, mrp: 59900, category: "Gaming", brand: "Sony",
        description: "Experience lightning-fast loading speeds with a high-speed SSD, deeper immersion, and ultra-realistic graphics.",
        images: ["https://images.unsplash.com/photo-1606813907291-d86efa9b94db?auto=format&fit=crop&w=600&q=80"],
        stock: 6, colors: ["Standard White"], storage: ["825GB SSD"],
        features: ["Ultra-High Speed SSD", "Ray Tracing visuals", "Tempest 3D AudioTech"],
        specifications: { "CPU": "AMD Ryzen Zen 2", "GPU": "AMD Radeon RDNA 2", "Resolution": "8K/4K 120Hz" }
      }
    ];

    await Product.insertMany(defaultProducts);
    console.log('Electronics database successfully initialized with default products.');
  } catch (error) {
    console.error('Failed to seed default product records:', error);
  }
}

// --- SECURE AUTHORIZATION MIDDLEWARES ---

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) throw new Error();
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
    const user = await User.findById(decoded.id);
    if (!user) throw new Error();
    req.user = user;
    next();
  } catch (e) {
    res.status(401).json({ error: 'Please authenticate.' });
  }
};

const adminAuth = async (req, res, next) => {
  await auth(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Admin rights required.' });
    }
    next();
  });
};

// --- API AUTHENTICATION ENDPOINTS ---

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, isAdminCode } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already registered.' });

    const hashedPassword = await bcrypt.hash(password, 8);
    const role = isAdminCode === "ADMIN123" ? "admin" : "user";
    const user = new User({ name, email, password: hashedPassword, role });
    await user.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '7d' });
    res.status(201).json({ user: { id: user._id, name: user.name, email: user.email, role: user.role }, token });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid login credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid login credentials' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '7d' });
    res.json({ user: { id: user._id, name: user.name, email: user.email, role: user.role }, token });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- PRODUCT CATALOG ENDPOINTS ---

app.get('/api/products', async (req, res) => {
  try {
    const { category, brand, minPrice, maxPrice, search, sort } = req.query;
    let query = {};

    if (category) query.category = category;
    if (brand) query.brand = brand;
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    let sortOptions = {};
    if (sort) {
      if (sort === 'price_asc') sortOptions.price = 1;
      else if (sort === 'price_desc') sortOptions.price = -1;
      else if (sort === 'rating') sortOptions['ratings.average'] = -1;
      else if (sort === 'newest') sortOptions.createdAt = -1;
    }

    const products = await Product.find(query).sort(sortOptions);
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products', adminAuth, async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/products/:id', adminAuth, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/products/:id', adminAuth, async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json({ message: 'Product successfully deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    const categories = await Product.distinct('category');
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json([]);
    const suggestions = await Product.find({
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { brand: { $regex: q, $options: 'i' } }
      ]
    }).limit(6).select('name brand category price images');
    res.json(suggestions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- CART ENDPOINTS ---

app.post('/api/cart', auth, async (req, res) => {
  try {
    const { productId, quantity, color, storage } = req.body;
    const user = req.user;
    
    const existingIndex = user.cart.findIndex(item => 
      item.product.toString() === productId && 
      item.selectedColor === color && 
      item.selectedStorage === storage
    );

    if (existingIndex > -1) {
      user.cart[existingIndex].quantity += (quantity || 1);
    } else {
      user.cart.push({ product: productId, quantity: quantity || 1, selectedColor: color, selectedStorage: storage });
    }
    
    await user.save();
    const updatedUser = await user.populate('cart.product');
    res.json(updatedUser.cart);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/cart', auth, async (req, res) => {
  try {
    const populated = await req.user.populate('cart.product');
    res.json(populated.cart);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/cart/:itemId', auth, async (req, res) => {
  try {
    const { quantity } = req.body;
    const user = req.user;
    const item = user.cart.id(req.params.itemId);
    if (item) {
      item.quantity = quantity;
      await user.save();
    }
    const populated = await user.populate('cart.product');
    res.json(populated.cart);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/cart/:itemId', auth, async (req, res) => {
  try {
    req.user.cart.pull({ _id: req.params.itemId });
    await req.user.save();
    const populated = await req.user.populate('cart.product');
    res.json(populated.cart);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ORDERS ENDPOINTS ---

app.post('/api/orders', async (req, res) => {
  try {
    const { guestDetails, items, shippingAddress, paymentMethod, totals } = req.body;
    let userId = null;

    const authHeader = req.header('Authorization');
    if (authHeader) {
      try {
        const token = authHeader.replace('Bearer ', '');
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
        userId = decoded.id;
      } catch (e) {
        // Fallback to guest order if authentication parses as invalid
      }
    }

    const trackingNumber = 'HS-' + Math.floor(100000 + Math.random() * 900000);
    const order = new Order({
      user: userId,
      guestDetails: userId ? undefined : guestDetails,
      items,
      shippingAddress,
      paymentMethod,
      paymentStatus: paymentMethod === 'COD' ? 'Pending' : 'Completed',
      orderStatus: 'Processing',
      subtotal: totals.subtotal,
      tax: totals.tax,
      discount: totals.discount || 0,
      deliveryCharge: totals.deliveryCharge || 0,
      total: totals.total,
      trackingNumber
    });

    await order.save();

    // Adjust catalog stock counts
    for (let item of items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: -item.quantity }
      });
    }

    if (userId) {
      await User.findByIdAndUpdate(userId, { $set: { cart: [] } });
    }

    res.status(201).json(order);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/orders/my-orders', auth, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN SYSTEM ANALYTICS ---

app.get('/api/admin/stats', adminAuth, async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalUsers = await User.countDocuments();
    
    const orders = await Order.find();
    const totalRevenue = orders.reduce((acc, order) => acc + (order.total || 0), 0);
    
    res.json({ totalOrders, totalProducts, totalUsers, totalRevenue });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/orders', adminAuth, async (req, res) => {
  try {
    const orders = await Order.find().populate('user', 'name email').sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/orders/:id', adminAuth, async (req, res) => {
  try {
    const { orderStatus, paymentStatus } = req.body;
    const order = await Order.findByIdAndUpdate(req.params.id, { orderStatus, paymentStatus }, { new: true });
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve frontend SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server executing cleanly on port ${PORT}`);
});