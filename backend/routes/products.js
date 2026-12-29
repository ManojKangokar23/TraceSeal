import express from 'express';
import { registerProduct, getProductById, getManufacturerProducts, getAllProducts } from '../controllers/productController.js';
import { protect, manufacturer, admin } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', protect, manufacturer, registerProduct);
router.get('/all', protect, admin, getAllProducts);
router.get('/:productId', getProductById);
router.get('/manufacturer/:manufacturerId', getManufacturerProducts);

export default router;
