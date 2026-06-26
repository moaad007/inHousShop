import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { prisma } from './src/lib/db.ts';

async function startServer() {
  const app = express();
  app.use(express.json());

  const PORT = 3000;

  // Simple SHA-256 helper for admin password
  function hashPassword(password: string): string {
    return crypto.createHash('sha256').update(password).digest('hex');
  }

  // In-memory admin sessions to work reliably in iframe sandboxes without cookies
  const activeSessions = new Map<string, { username: string; expiresAt: number }>();

  // Auth Middleware
  function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }
    const token = authHeader.split(' ')[1];
    const session = activeSessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      if (session) activeSessions.delete(token);
      return res.status(401).json({ error: 'Unauthorized: Session expired or invalid' });
    }
    next();
  }

  // Database Seeding Helper
  async function seedDatabase() {
    try {
      // 1. Check if admin user exists, create if not
      const adminCount = await prisma.adminUser.count();
      if (adminCount === 0) {
        const defaultHash = hashPassword('admin123');
        await prisma.adminUser.create({
          data: {
            username: 'admin',
            passwordHash: defaultHash,
          }
        });
        console.log('Seeded default admin user: admin / admin123');
      }

      // 2. Check if Riads exist, create if not
      const riadCount = await prisma.riad.count();
      if (riadCount === 0) {
        await prisma.riad.createMany({
          data: [
            {
              slug: 'riad-yasmine',
              name: 'Riad Yasmine',
              logo: 'RY',
              commission: 0.20,
              username: 'riad-yasmine',
              password: 'marrakech123'
            },
            {
              slug: 'riad-el-fenn',
              name: 'Riad El Fenn',
              logo: 'EF',
              commission: 0.20,
              username: 'riad-el-fenn',
              password: 'marrakech123'
            },
            {
              slug: 'riad-kniza',
              name: 'Riad Kniza',
              logo: 'RK',
              commission: 0.25,
              username: 'riad-kniza',
              password: 'marrakech123'
            }
          ]
        });
        console.log('Seeded partner Riads');
      }

      // Self-heal: ensure all Riads have credentials if they were seeded without them
      const existingRiads = await prisma.riad.findMany();
      for (const r of existingRiads) {
        if (!r.username || !r.password) {
          await prisma.riad.update({
            where: { id: r.id },
            data: {
              username: r.username || r.slug,
              password: r.password || 'marrakech123'
            }
          });
        }
      }

      // 3. Check if Products exist, create if not
      const productCount = await prisma.product.count();
      if (productCount === 0) {
        await prisma.product.createMany({
          data: [
            {
              name: 'Handcrafted Leather Babouches',
              description: 'Soft, organic sheepskin leather slippers handcrafted in Marrakech Medinas using centuries-old natural vegetable tanning. Premium luxury quality, extremely comfortable.',
              price: 400.0,
              wholesaleCost: 200.0,
              artisanName: 'Abdellah Al-Tazi',
              artisanPhone: '+212612345678',
              image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?q=80&w=600&auto=format&fit=crop',
            },
            {
              name: 'Premium Atlas Wool Rug (Beni Ourain)',
              description: 'Stunning premium Beni Ourain style rug, 100% natural virgin sheep wool, hand-knotted by local Atlas mountain women artisans. Beautiful geometric tribal patterns.',
              price: 2500.0,
              wholesaleCost: 1400.0,
              artisanName: 'Fatima Ait-Ali',
              artisanPhone: '+212622334455',
              image: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?q=80&w=600&auto=format&fit=crop',
            },
            {
              name: 'Engraved Moroccan Brass Pendant Lamp',
              description: 'Exquisite solid brass ceiling pendant lamp, painstakingly hand-engraved with micro-perforations that cast warm, intricate starry shadows when illuminated.',
              price: 850.0,
              wholesaleCost: 450.0,
              artisanName: 'Youssef El-Ameen',
              artisanPhone: '+212633445566',
              image: 'https://images.unsplash.com/photo-1540518614846-7eded433c457?q=80&w=600&auto=format&fit=crop',
            },
            {
              name: 'Pure Organic Argan Oil (250ml)',
              description: '100% pure, cold-pressed cosmetic Argan Oil certified organic by local women cooperatives in Essaouira. Liquid gold for luxurious skin and hair treatment.',
              price: 300.0,
              wholesaleCost: 150.0,
              artisanName: 'Malika Cooperatives',
              artisanPhone: '+212644556677',
              image: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?q=80&w=600&auto=format&fit=crop',
            }
          ]
        });
        console.log('Seeded luxury products');
      }

      // 4. Check if Orders exist, create if not
      const orderCount = await prisma.order.count();
      if (orderCount === 0) {
        const allRiads = await prisma.riad.findMany();
        const allProducts = await prisma.product.findMany();
        
        if (allRiads.length > 0 && allProducts.length > 0) {
          const yasmine = allRiads.find(r => r.slug === 'riad-yasmine') || allRiads[0];
          const elFenn = allRiads.find(r => r.slug === 'riad-el-fenn') || allRiads[0];
          const kniza = allRiads.find(r => r.slug === 'riad-kniza') || allRiads[0];

          const babouches = allProducts.find(p => p.name.includes('Babouches')) || allProducts[0];
          const rug = allProducts.find(p => p.name.includes('Rug')) || allProducts[0];
          const lamp = allProducts.find(p => p.name.includes('Lamp')) || allProducts[0];
          const oil = allProducts.find(p => p.name.includes('Argan')) || allProducts[0];

          const baseDate = new Date();
          
          // Seed orders individually to allow proper field resolution and timing
          await prisma.order.create({
            data: {
              guestToken: 'device-guest-1',
              guestName: 'Sarah Jenkins',
              roomNumber: 'Suite 5',
              guestPhone: '+14155552671',
              status: 'DELIVERED',
              productId: rug.id,
              riadId: yasmine.id,
              createdAt: new Date(baseDate.getTime() - 2 * 24 * 60 * 60 * 1000)
            }
          });

          await prisma.order.create({
            data: {
              guestToken: 'device-guest-2',
              guestName: 'Marcello Rossi',
              roomNumber: 'Room 12',
              guestPhone: '+393456789012',
              status: 'DELIVERED',
              productId: babouches.id,
              riadId: elFenn.id,
              createdAt: new Date(baseDate.getTime() - 1 * 24 * 60 * 60 * 1000)
            }
          });

          await prisma.order.create({
            data: {
              guestToken: 'device-guest-3',
              guestName: 'Emma Watson',
              roomNumber: 'Amber Room',
              guestPhone: '+447911123456',
              status: 'CONFIRMED',
              productId: lamp.id,
              riadId: kniza.id,
              createdAt: new Date(baseDate.getTime() - 6 * 60 * 60 * 1000)
            }
          });

          await prisma.order.create({
            data: {
              guestToken: 'device-guest-4',
              guestName: 'Jean Dupont',
              roomNumber: 'Room 3',
              guestPhone: '+33612345678',
              status: 'PENDING',
              productId: oil.id,
              riadId: yasmine.id,
              createdAt: new Date()
            }
          });

          console.log('Seeded demo guest orders');
        }
      }
    } catch (error) {
      console.error('Database seeding failed:', error);
    }
  }

  // Run database seeding immediately
  await seedDatabase();

  // API ROUTES

  // 1. ADMIN AUTH
  app.post('/api/admin/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    try {
      const admin = await prisma.adminUser.findUnique({ where: { username } });
      if (!admin || admin.passwordHash !== hashPassword(password)) {
        return res.status(401).json({ error: 'Invalid username or password' });
      }
      const token = crypto.randomBytes(32).toString('hex');
      activeSessions.set(token, {
        username: admin.username,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
      });
      res.json({ token, username: admin.username });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admin/session', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.json({ authenticated: false });
    }
    const token = authHeader.split(' ')[1];
    const session = activeSessions.get(token);
    if (!session || session.expiresAt < Date.now()) {
      if (session) activeSessions.delete(token);
      return res.json({ authenticated: false });
    }
    res.json({ authenticated: true, username: session.username });
  });

  app.post('/api/admin/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      activeSessions.delete(token);
    }
    res.json({ success: true });
  });

  // Riad Desk Credentials Verification Login
  app.post('/api/riad/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }
    try {
      const riad = await prisma.riad.findFirst({
        where: {
          username: { equals: username },
          password: { equals: password }
        }
      });
      if (riad) {
        res.json({ success: true, riad });
      } else {
        res.status(401).json({ error: 'Invalid Riad credentials. Please check with your onboarding admin.' });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 2. RIADS CRUD
  app.get('/api/riads', async (req, res) => {
    try {
      const riads = await prisma.riad.findMany({ orderBy: { name: 'asc' } });
      res.json(riads);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/riads', requireAdmin, async (req, res) => {
    const { name, slug, logo, commission, username, password } = req.body;
    if (!name || !slug || !logo || commission === undefined) {
      return res.status(400).json({ error: 'All fields are required.' });
    }
    try {
      const riad = await prisma.riad.create({
        data: { 
          name, 
          slug, 
          logo, 
          commission: parseFloat(commission),
          username: username || slug,
          password: password || 'marrakech123'
        }
      });
      res.json(riad);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put('/api/riads/:id', requireAdmin, async (req, res) => {
    const { name, slug, logo, commission, username, password } = req.body;
    try {
      const riad = await prisma.riad.update({
        where: { id: parseInt(req.params.id) },
        data: { 
          name, 
          slug, 
          logo, 
          commission: parseFloat(commission),
          username: username !== undefined ? username : slug,
          password: password !== undefined ? password : 'marrakech123'
        }
      });
      res.json(riad);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/riads/:id', requireAdmin, async (req, res) => {
    try {
      await prisma.riad.delete({ where: { id: parseInt(req.params.id) } });
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // 3. PRODUCTS CRUD
  app.get('/api/products', async (req, res) => {
    try {
      const products = await prisma.product.findMany({ orderBy: { name: 'asc' } });
      res.json(products);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/products', requireAdmin, async (req, res) => {
    const { name, description, price, wholesaleCost, artisanName, artisanPhone, image } = req.body;
    if (!name || !description || price === undefined || wholesaleCost === undefined || !artisanName || !artisanPhone || !image) {
      return res.status(400).json({ error: 'All product fields are required.' });
    }
    try {
      const product = await prisma.product.create({
        data: {
          name,
          description,
          price: parseFloat(price),
          wholesaleCost: parseFloat(wholesaleCost),
          artisanName,
          artisanPhone,
          image
        }
      });
      res.json(product);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put('/api/products/:id', requireAdmin, async (req, res) => {
    const { name, description, price, wholesaleCost, artisanName, artisanPhone, image } = req.body;
    try {
      const product = await prisma.product.update({
        where: { id: parseInt(req.params.id) },
        data: {
          name,
          description,
          price: parseFloat(price),
          wholesaleCost: parseFloat(wholesaleCost),
          artisanName,
          artisanPhone,
          image
        }
      });
      res.json(product);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/products/:id', requireAdmin, async (req, res) => {
    try {
      await prisma.product.delete({ where: { id: parseInt(req.params.id) } });
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // 4. ORDERS PIPELINE
  app.get('/api/orders', async (req, res) => {
    const { riad } = req.query;
    try {
      let filter: any = {};
      if (riad) {
        filter = { riad: { slug: riad as string } };
      }
      const orders = await prisma.order.findMany({
        where: filter,
        include: { product: true, riad: true },
        orderBy: { createdAt: 'desc' }
      });
      res.json(orders);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/orders', async (req, res) => {
    const { guestToken, guestName, roomNumber, guestPhone, productId, riadId } = req.body;
    if (!guestToken || !guestName || !roomNumber || !guestPhone || !productId || !riadId) {
      return res.status(400).json({ error: 'All guest details and selections are required.' });
    }
    try {
      // Check device suspended/banned token
      const isBanned = await prisma.bannedToken.findUnique({ where: { token: guestToken } });
      if (isBanned) {
        return res.status(403).json({ error: 'Device suspended. Your request has been blocked by the Riad Desk receptionist due to suspicious idle activity.' });
      }

      const order = await prisma.order.create({
        data: {
          guestToken,
          guestName,
          roomNumber,
          guestPhone,
          productId: parseInt(productId),
          riadId: parseInt(riadId),
          status: 'PENDING'
        },
        include: { product: true, riad: true }
      });
      res.json(order);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put('/api/orders/:id/status', async (req, res) => {
    const { status } = req.body;
    if (!['PENDING', 'CONFIRMED', 'DELIVERED', 'CANCELLED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }
    try {
      const order = await prisma.order.update({
        where: { id: parseInt(req.params.id) },
        data: { status },
        include: { product: true, riad: true }
      });
      res.json(order);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // 5. BAN TRIGGER CHANNELS
  app.get('/api/bans', async (req, res) => {
    try {
      const bans = await prisma.bannedToken.findMany({ orderBy: { createdAt: 'desc' } });
      res.json(bans);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/bans', async (req, res) => {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: 'Token is required' });
    try {
      const ban = await prisma.bannedToken.create({ data: { token } });
      res.json(ban);
    } catch (err: any) {
      res.json({ success: true, alreadyBanned: true });
    }
  });

  app.delete('/api/bans/:token', async (req, res) => {
    try {
      await prisma.bannedToken.delete({ where: { token: req.params.token } });
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // 6. MASTER LEDGER FINANCIAL REPORT
  app.get('/api/analytics', async (req, res) => {
    try {
      const allOrders = await prisma.order.findMany({
        include: { product: true, riad: true },
        orderBy: { createdAt: 'asc' }
      });

      const totalOrders = allOrders.length;
      const pendingCount = allOrders.filter(o => o.status === 'PENDING').length;
      const confirmedCount = allOrders.filter(o => o.status === 'CONFIRMED').length;
      const deliveredCount = allOrders.filter(o => o.status === 'DELIVERED').length;
      const cancelledCount = allOrders.filter(o => o.status === 'CANCELLED').length;

      let grossRevenue = 0;
      let totalWholesale = 0;
      let totalCommission = 0;

      allOrders.filter(o => o.status === 'DELIVERED').forEach(o => {
        grossRevenue += o.product.price;
        totalWholesale += o.product.wholesaleCost;
        totalCommission += o.product.price * o.riad.commission;
      });

      const netProfit = grossRevenue - totalWholesale - totalCommission;

      // Group orders by date (last 7 days)
      const dailyStats: Record<string, { count: number; revenue: number; commission: number }> = {};
      allOrders.forEach(o => {
        const dateStr = o.createdAt.toISOString().split('T')[0];
        if (!dailyStats[dateStr]) {
          dailyStats[dateStr] = { count: 0, revenue: 0, commission: 0 };
        }
        dailyStats[dateStr].count += 1;
        if (o.status === 'DELIVERED') {
          dailyStats[dateStr].revenue += o.product.price;
          dailyStats[dateStr].commission += o.product.price * o.riad.commission;
        }
      });

      const chartData = Object.keys(dailyStats).sort().map(date => ({
        date,
        orders: dailyStats[date].count,
        revenue: dailyStats[date].revenue,
        commission: dailyStats[date].commission
      }));

      res.json({
        counts: {
          total: totalOrders,
          pending: pendingCount,
          confirmed: confirmedCount,
          delivered: deliveredCount,
          cancelled: cancelledCount
        },
        financials: {
          grossRevenue,
          totalWholesale,
          totalCommission,
          netProfit
        },
        chartData
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // VITE DEV SERVER OR STATIC SERVING MIDDLEWARE
  if (process.env.DISABLE_HMR === 'true') {
    // In production environment, serve compiled static client files
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    // In dev mode, mount Vite middleware to handle static files and hot reloading
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Riadsoq Server running on http://localhost:${PORT}`);
  });
}

startServer();
