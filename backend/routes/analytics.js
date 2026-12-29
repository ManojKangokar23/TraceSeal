import express from 'express';
import { 
  getScanStats, 
  getProductStats, 
  getSuspiciousActivity,
  getScanTrends,
  getGeoDistribution,
  getManufacturerBreakdown,
  getSupplyChainBottlenecks
} from '../controllers/analyticsController.js';
import { protect, admin } from '../middleware/auth.js';

const router = express.Router();

router.get('/scans', protect, admin, getScanStats);
router.get('/trends', protect, admin, getScanTrends);
router.get('/geo', protect, admin, getGeoDistribution);
router.get('/manufacturers', protect, admin, getManufacturerBreakdown);
router.get('/bottlenecks', protect, admin, getSupplyChainBottlenecks);
router.get('/products', protect, admin, getProductStats);
router.get('/suspicious', protect, admin, getSuspiciousActivity);

export default router;
