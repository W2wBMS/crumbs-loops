const express = require('express');
const cors = require('cors');
const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key';

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection Client Pool
const uri = process.env.MONGODB_URI;
if (!uri) {
    console.error("❌ MONGODB_URI environment variable is missing!");
    process.exit(1);
}

const client = new MongoClient(uri);
let db = null;

async function connectDatabase() {
    try {
        console.log("Connecting to MongoDB Atlas...");
        await client.connect();
        db = client.db('crumbs_loops');
        console.log("🍃 Connected to MongoDB Atlas online successfully!");
    } catch (err) {
        console.error("❌ Failed to connect to MongoDB Atlas online:", err);
        setTimeout(connectDatabase, 5000); // Reconnect retry
    }
}
connectDatabase();

// JWT Bearer Token Authenticator Middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Access token missing' });
    }
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Access token expired or invalid' });
        }
        req.user = user;
        next();
    });
}

// ---------- AUTH ENDPOINTS ----------

app.post('/api/auth/register', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password required' });
    }
    
    try {
        const usersCol = db.collection('users');
        const existingUser = await usersCol.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({ error: 'Email already registered' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        await usersCol.insertOne({
            email: email.toLowerCase(),
            password: hashedPassword,
            createdAt: new Date()
        });
        
        res.status(201).json({ message: 'User created successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password required' });
    }
    
    try {
        const usersCol = db.collection('users');
        const user = await usersCol.findOne({ email: email.toLowerCase() });
        if (!user) {
            return res.status(400).json({ error: 'Invalid email or password' });
        }
        
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ error: 'Invalid email or password' });
        }
        
        // Generate stateless user JWT token valid for 30 days
        const token = jwt.sign(
            { id: user._id.toString(), email: user.email },
            JWT_SECRET,
            { expiresIn: '30d' }
        );
        
        res.json({ token, email: user.email });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ---------- ORDERS ENDPOINTS ----------

app.get('/api/orders', authenticateToken, async (req, res) => {
    try {
        const data = await db.collection('orders').find({ owner_id: req.user.id }).toArray();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders', authenticateToken, async (req, res) => {
    try {
        const order = req.body;
        const ownerId = req.user.id;
        const payload = { ...order, owner_id: ownerId };
        
        // Ensure no internal _id conflicts
        delete payload._id;
        
        await db.collection('orders').updateOne(
            { id: order.id, owner_id: ownerId },
            { $set: payload },
            { upsert: true }
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/orders/:id', authenticateToken, async (req, res) => {
    try {
        const id = isNaN(req.params.id) ? req.params.id : Number(req.params.id);
        await db.collection('orders').deleteOne({ id: id, owner_id: req.user.id });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ---------- INVENTORY ENDPOINTS ----------

app.get('/api/inventory', authenticateToken, async (req, res) => {
    try {
        const data = await db.collection('inventory').find({ owner_id: req.user.id }).toArray();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/inventory', authenticateToken, async (req, res) => {
    try {
        const item = req.body;
        const ownerId = req.user.id;
        const payload = { ...item, owner_id: ownerId };
        
        delete payload._id;
        
        await db.collection('inventory').updateOne(
            { id: item.id, owner_id: ownerId },
            { $set: payload },
            { upsert: true }
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/inventory/:id', authenticateToken, async (req, res) => {
    try {
        const id = isNaN(req.params.id) ? req.params.id : Number(req.params.id);
        await db.collection('inventory').deleteOne({ id: id, owner_id: req.user.id });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ---------- CONFIG ENDPOINTS ----------

app.get('/api/config', authenticateToken, async (req, res) => {
    try {
        const data = await db.collection('config').findOne({ type: 'pricing', owner_id: req.user.id });
        res.json(data || {});
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/config', authenticateToken, async (req, res) => {
    try {
        const payload = { ...req.body, type: 'pricing', owner_id: req.user.id };
        delete payload._id;
        
        await db.collection('config').updateOne(
            { type: 'pricing', owner_id: req.user.id },
            { $set: payload },
            { upsert: true }
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Start Express Server
app.listen(PORT, () => {
    console.log(`🚀 Secure Express API Server listening on port ${PORT}`);
});
