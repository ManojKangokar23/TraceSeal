import crypto from 'crypto';
import QRCode from 'qrcode';
import { db } from '../config/firebase-admin.js';
import { registerProductOnChain, verifyProductOnChain } from '../services/blockchainService.js';

export const registerProduct = async (req, res) => {
  try {
    const { name, description, category, batchNumber, manufacturedDate, expiryDate, originCountry, price } = req.body;
    const manufacturerId = req.user.uid;
    const manufacturerName = req.user.name;

    // Generate unique productId
    const timestamp = Date.now();
    const productId = crypto.createHash('sha256')
      .update(`${name}${batchNumber}${manufacturerId}${timestamp}`)
      .digest('hex');

    // Generate QR Code
    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const qrUrl = `${appUrl}/verify?id=${productId}`;
    const qrCodeData = await QRCode.toDataURL(qrUrl);

    // Register on Blockchain
    let blockchainTxHash = '';
    let blockchainStatus = 'pending';
    try {
      const tx = await registerProductOnChain(productId, name, batchNumber, Math.floor(timestamp / 1000));
      blockchainTxHash = tx.hash;
      blockchainStatus = 'confirmed';
    } catch (bcError) {
      console.error('Blockchain registration failed:', bcError);
      blockchainStatus = 'failed';
    }

    const productData = {
      productId,
      name,
      description: description || '',
      category: category || '',
      batchNumber,
      manufacturerId,
      manufacturerName,
      manufacturedDate: new Date(manufacturedDate),
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      originCountry: originCountry || '',
      price: price ? Number(price) : 0,
      blockchainTxHash,
      blockchainStatus,
      qrCodeData,
      qrCodeUrl: qrUrl,
      isAuthentic: true,
      scanCount: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await db.collection('products').doc(productId).set(productData);

    // Initial Supply Chain Step
    const supplyChainStep = {
      productId,
      stage: 'manufactured',
      handledBy: manufacturerName,
      location: originCountry || 'Factory',
      notes: 'Product registered and manufactured',
      blockchainTxHash,
      timestamp: new Date()
    };

    await db.collection('supplychain').add(supplyChainStep);

    res.status(201).json(productData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProductById = async (req, res) => {
  try {
    const productDoc = await db.collection('products').doc(req.params.productId).get();
    if (!productDoc.exists) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const product = productDoc.data();

    // Cross-verify with blockchain
    let blockchainData = null;
    try {
      blockchainData = await verifyProductOnChain(req.params.productId);
    } catch (err) {
      console.error('Blockchain verification failed:', err);
    }

    res.json({ product, blockchainData });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getManufacturerProducts = async (req, res) => {
  try {
    const snapshot = await db.collection('products')
      .where('manufacturerId', '==', req.params.manufacturerId)
      .get();
    
    const products = [];
    snapshot.forEach(doc => products.push(doc.data()));
    
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllProducts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    const snapshot = await db.collection('products')
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();
    
    const products = [];
    snapshot.forEach(doc => products.push(doc.data()));
    
    const totalSnapshot = await db.collection('products').count().get();
    const total = totalSnapshot.data().count;

    res.json({
      products,
      page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
