import express from 'express';
import { auth } from '../config/firebase-admin.js';
import {
  registerProductOnChain,
  verifyProductOnChain,
  updateSupplyChainOnChain,
  getProductHistoryFromChain,
} from '../services/blockchainService.js';

const router = express.Router();

const verifyTokenOnly = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
  try {
    const token = header.split(' ')[1];
    req.decodedUser = await auth.verifyIdToken(token);
    next();
  } catch {
    return res.status(401).json({ message: 'Not authorized, invalid token' });
  }
};

router.post('/register', verifyTokenOnly, async (req, res) => {
  try {
    const { productId, name, batchNumber, timestamp } = req.body;
    const tx = await registerProductOnChain(
      productId,
      name,
      batchNumber,
      timestamp || Math.floor(Date.now() / 1000)
    );
    res.json({ txHash: tx.hash, status: 'confirmed' });
  } catch (err) {
    res.status(200).json({ txHash: '', status: 'pending', note: err.message });
  }
});

router.get('/verify/:productId', async (req, res) => {
  try {
    const data = await verifyProductOnChain(req.params.productId);
    res.json({ blockchainData: data });
  } catch (err) {
    res.status(200).json({ blockchainData: null, note: err.message });
  }
});

router.post('/supplychain', verifyTokenOnly, async (req, res) => {
  try {
    const { productId, stage, location, notes } = req.body;
    const tx = await updateSupplyChainOnChain(productId, stage, location || '', notes || '');
    res.json({ txHash: tx.hash, status: 'confirmed' });
  } catch (err) {
    res.status(200).json({ txHash: '', status: 'pending', note: err.message });
  }
});

router.get('/history/:productId', async (req, res) => {
  try {
    const history = await getProductHistoryFromChain(req.params.productId);
    res.json({ blockchainHistory: history });
  } catch (err) {
    res.status(200).json({ blockchainHistory: [], note: err.message });
  }
});

export default router;
