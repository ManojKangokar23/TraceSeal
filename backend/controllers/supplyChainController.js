import { db } from '../config/firebase-admin.js';
import { updateSupplyChainOnChain, getProductHistoryFromChain } from '../services/blockchainService.js';

export const updateSupplyChain = async (req, res) => {
  try {
    const { productId, stage, location, notes } = req.body;
    const handledBy = req.user.name;

    // Update on Blockchain
    let blockchainTxHash = '';
    try {
      const tx = await updateSupplyChainOnChain(productId, stage, location, notes);
      blockchainTxHash = tx.hash;
    } catch (err) {
      console.error('Blockchain supply chain update failed:', err);
    }

    const entry = {
      productId,
      stage,
      handledBy,
      location,
      notes,
      blockchainTxHash,
      timestamp: new Date()
    };

    await db.collection('supplychain').add(entry);

    res.status(201).json(entry);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProductHistory = async (req, res) => {
  try {
    const { productId } = req.params;
    const snapshot = await db.collection('supplychain')
      .where('productId', '==', productId)
      .orderBy('timestamp', 'asc')
      .get();
    
    const history = [];
    snapshot.forEach(doc => history.push(doc.data()));
    
    let blockchainHistory = [];
    try {
      blockchainHistory = await getProductHistoryFromChain(productId);
    } catch (err) {
      console.error('Blockchain history fetch failed:', err);
    }

    res.json({ history, blockchainHistory });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
