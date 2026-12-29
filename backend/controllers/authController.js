import { auth, db } from '../config/firebase-admin.js';

export const register = async (req, res) => {
  try {
    const { name, email, password, role, walletAddress } = req.body;

    // Note: In a Firebase-first app, registration usually happens on the client
    // and then the profile is created in Firestore. 
    // This endpoint can be used for admin-created users or as a fallback.
    
    const userRecord = await auth.createUser({
      email,
      password,
      displayName: name,
    });

    const userProfile = {
      name,
      email,
      role: role || 'customer',
      walletAddress: walletAddress || '',
      createdAt: new Date()
    };

    await db.collection('users').doc(userRecord.uid).set(userProfile);

    res.status(201).json({
      uid: userRecord.uid,
      ...userProfile
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const login = async (req, res) => {
  // Firebase login happens on the client side. 
  // This endpoint is generally not needed for Firebase Auth, 
  // but we can provide a placeholder or redirect to client-side logic.
  res.status(400).json({ message: 'Login should be handled on the client side using Firebase SDK.' });
};

export const getProfile = async (req, res) => {
  try {
    // req.user is populated by the 'protect' middleware using Firebase Admin
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (userDoc.exists) {
      res.json({ uid: req.user.uid, ...userDoc.data() });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
