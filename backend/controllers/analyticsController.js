import { db } from '../config/firebase-admin.js';

export const getScanStats = async (req, res) => {
  try {
    const totalSnapshot = await db.collection('scanlogs').count().get();
    const authenticSnapshot = await db.collection('scanlogs').where('verificationResult', '==', 'authentic').count().get();
    const fakeSnapshot = await db.collection('scanlogs').where('verificationResult', '==', 'fake').count().get();
    
    res.json({ 
      totalScans: totalSnapshot.data().count, 
      authenticScans: authenticSnapshot.data().count, 
      fakeScans: fakeSnapshot.data().count 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getScanTrends = async (req, res) => {
  try {
    // Fetch last 100 scans and group in JS
    const snapshot = await db.collection('scanlogs')
      .orderBy('timestamp', 'desc')
      .limit(100)
      .get();
    
    const trendsMap = {};
    snapshot.forEach(doc => {
      const data = doc.data();
      const date = new Date(data.timestamp.toDate()).toISOString().split('T')[0];
      if (!trendsMap[date]) trendsMap[date] = { _id: date, count: 0, authentic: 0, fake: 0 };
      trendsMap[date].count += 1;
      if (data.verificationResult === 'authentic') trendsMap[date].authentic += 1;
      if (data.verificationResult === 'fake') trendsMap[date].fake += 1;
    });

    const trends = Object.values(trendsMap).sort((a, b) => a._id.localeCompare(b._id));
    res.json(trends);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getGeoDistribution = async (req, res) => {
  try {
    const snapshot = await db.collection('scanlogs').limit(200).get();
    const distMap = {};
    snapshot.forEach(doc => {
      const data = doc.data();
      const country = data.scanLocation?.country || 'Unknown';
      if (!distMap[country]) {
        distMap[country] = { 
          _id: country, 
          count: 0, 
          lat: data.scanLocation?.lat || 0, 
          lng: data.scanLocation?.lng || 0 
        };
      }
      distMap[country].count += 1;
    });
    res.json(Object.values(distMap));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getManufacturerBreakdown = async (req, res) => {
  try {
    const productsSnapshot = await db.collection('products').get();
    const breakdownMap = {};
    
    productsSnapshot.forEach(doc => {
      const data = doc.data();
      const name = data.manufacturerName || 'Unknown';
      if (!breakdownMap[name]) {
        breakdownMap[name] = { _id: name, totalProducts: 0, authenticScans: 0, fakeScans: 0 };
      }
      breakdownMap[name].totalProducts += 1;
      // Note: In a real app we'd aggregate scans separately or store counts on product
      breakdownMap[name].authenticScans += (data.isAuthentic ? data.scanCount : 0);
    });

    res.json(Object.values(breakdownMap));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getSupplyChainBottlenecks = async (req, res) => {
  try {
    const snapshot = await db.collection('supplychain')
      .orderBy('productId')
      .orderBy('timestamp', 'asc')
      .limit(500)
      .get();
    
    const productSteps = {};
    snapshot.forEach(doc => {
      const data = doc.data();
      if (!productSteps[data.productId]) productSteps[data.productId] = [];
      productSteps[data.productId].push({ stage: data.stage, time: data.timestamp.toDate() });
    });

    const bottlenecks = {};
    Object.values(productSteps).forEach(steps => {
      for (let i = 0; i < steps.length - 1; i++) {
        const key = `${steps[i].stage} -> ${steps[i+1].stage}`;
        const diff = steps[i+1].time - steps[i].time;
        if (!bottlenecks[key]) bottlenecks[key] = { totalTime: 0, count: 0 };
        bottlenecks[key].totalTime += diff;
        bottlenecks[key].count += 1;
      }
    });

    const result = Object.keys(bottlenecks).map(key => ({
      path: key,
      avgTimeHours: (bottlenecks[key].totalTime / bottlenecks[key].count / (1000 * 60 * 60)).toFixed(2)
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProductStats = async (req, res) => {
  try {
    const snapshot = await db.collection('products').get();
    const statsMap = {};
    snapshot.forEach(doc => {
      const category = doc.data().category || 'Uncategorized';
      statsMap[category] = (statsMap[category] || 0) + 1;
    });
    const stats = Object.keys(statsMap).map(cat => ({ _id: cat, count: statsMap[cat] }));
    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getSuspiciousActivity = async (req, res) => {
  try {
    const snapshot = await db.collection('scanlogs')
      .orderBy('timestamp', 'desc')
      .limit(500)
      .get();
    
    const activityMap = {};
    snapshot.forEach(doc => {
      const data = doc.data();
      if (!activityMap[data.productId]) activityMap[data.productId] = { _id: data.productId, locations: new Set(), count: 0 };
      activityMap[data.productId].count += 1;
      if (data.scanLocation?.country) activityMap[data.productId].locations.add(data.scanLocation.country);
    });

    const suspicious = Object.values(activityMap)
      .filter(a => a.count > 10 || a.locations.size > 2)
      .map(a => ({ ...a, locations: Array.from(a.locations) }));

    res.json(suspicious);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
