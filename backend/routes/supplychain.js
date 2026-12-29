import express from 'express';
import { updateSupplyChain, getProductHistory } from '../controllers/supplyChainController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.post('/update', protect, updateSupplyChain);
router.get('/:productId', getProductHistory);

export default router;
