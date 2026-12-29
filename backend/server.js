import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { init as initSocket } from './socket.js';

// Routes
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import verifyRoutes from './routes/verify.js';
import supplyChainRoutes from './routes/supplychain.js';
import analyticsRoutes from './routes/analytics.js';
import chainRoutes from './routes/chain.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = initSocket(httpServer);

  app.use(cors());
  app.use(express.json());

  // Health Check
  app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/verify', verifyRoutes);
  app.use('/api/supplychain', supplyChainRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/chain', chainRoutes);

  // Vite integration
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      const url = req.originalUrl;
      try {
        let template = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    app.use(express.static(path.join(__dirname, '../dist')));
    app.get('*', (req, res) => res.sendFile(path.resolve(__dirname, '../dist', 'index.html')));
  }

  const PORT = process.env.PORT || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
