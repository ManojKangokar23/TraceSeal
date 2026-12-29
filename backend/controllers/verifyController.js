import { db } from '../config/firebase-admin.js';
import { verifyProductOnChain } from '../services/blockchainService.js';
import { notifyUser, notifyAdmins } from '../socket.js';

export const verifyScan = async (req, res) => {
  try {
    const { productId, location, deviceInfo } = req.body;
    const ipAddress = req.ip;

    const productDoc = await db.collection('products').doc(productId).get();
    let blockchainData = null;
    let authentic = false;
    let verificationResult = 'not_found';
    let product = null;

    if (productDoc.exists) {
      product = productDoc.data();
      try {
        blockchainData = await verifyProductOnChain(productId);
        // Step 3: Compare results
        if (blockchainData && blockchainData.isRegistered) {
          authentic = true;
          verificationResult = 'authentic';
        } else {
          verificationResult = 'fake';
        }
      } catch (err) {
        console.error('Blockchain verification failed:', err);
        verificationResult = 'fake'; // If DB exists but BC fails/mismatch
      }
      
      // Update scan count
      await db.collection('products').doc(productId).update({
        scanCount: (product.scanCount || 0) + 1,
        updatedAt: new Date()
      });

      // Notification Logic
      if (verificationResult === 'fake') {
        notifyUser(product.manufacturerId, 'FRAUD_ALERT', `Fake product detected! Product ID: ${productId}`, { productId, location });
        notifyAdmins('FRAUD_ALERT', `Potential counterfeit detected for product ${product.name}`, { productId, manufacturerId: product.manufacturerId });
      }

      // Suspicious activity check: multiple scans from different countries
      const recentScansSnapshot = await db.collection('scanlogs')
        .where('productId', '==', productId)
        .orderBy('timestamp', 'desc')
        .limit(5)
        .get();
      
      const countries = new Set();
      recentScansSnapshot.forEach(s => {
        const data = s.data();
        if (data.scanLocation?.country) countries.add(data.scanLocation.country);
      });

      if (countries.size > 2) {
        notifyUser(product.manufacturerId, 'SUSPICIOUS_ACTIVITY', `Multiple scans from different countries for product: ${product.name}`, { productId, countries: Array.from(countries) });
      }
    } else {
      // Product not found in DB
      notifyAdmins('UNKNOWN_SCAN', `Scan attempt for unregistered product ID: ${productId}`, { productId, location });
    }

    // Log the scan
    const scanLogData = {
      productId,
      scannedBy: req.user ? req.user.uid : null,
      scanLocation: location || null,
      ipAddress: ipAddress || '',
      deviceInfo: deviceInfo || '',
      verificationResult,
      timestamp: new Date()
    };

    await db.collection('scanlogs').add(scanLogData);

    res.json({
      authentic,
      verificationResult,
      product: product || null,
      blockchainData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
