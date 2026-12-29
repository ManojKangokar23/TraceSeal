import express from 'express';
import { verifyScan } from '../controllers/verifyController.js';

const router = express.Router();

router.post('/scan', verifyScan);

export default router;
