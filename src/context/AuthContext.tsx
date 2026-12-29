import React, { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: 'customer' | 'manufacturer' | 'admin';
  walletAddress?: string;
  isVerifiedBrand?: boolean;
  accountStatus?: 'active' | 'suspended';
  createdAt?: unknown;
}

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: 'customer' | 'manufacturer';
  walletAddress?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (userData: RegisterInput) => Promise<void>;
  loginWithGoogle: (role?: 'customer' | 'manufacturer', walletAddress?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ADMIN_EMAIL = 'manojkangokar23@gmail.com';

export function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const message = err instanceof Error ? err.message : String(err);

  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Console yet. Please use "Continue with Google" above, or enable Email/Password under Authentication → Sign-in method.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in or using Google Sign-In.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. If you signed up with Google, please use "Continue with Google".';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (message.includes('Missing or insufficient permissions') || message.includes('permission-denied')) {
    return 'Database permission error while saving your profile. Please try again.';
  }
  return message || 'Authentication failed. Please try again.';
}

function buildFallbackProfile(
  firebaseUser: FirebaseUser,
  preferredRole: 'customer' | 'manufacturer' = 'customer'
): UserProfile {
  const isBootstrappedAdmin =
    firebaseUser.email === ADMIN_EMAIL && firebaseUser.emailVerified === true;
  return {
    uid: firebaseUser.uid,
    email: firebaseUser.email || '',
    name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
    role: isBootstrappedAdmin ? 'admin' : preferredRole,
    walletAddress: '',
    isVerifiedBrand: isBootstrappedAdmin,
    accountStatus: 'active',
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken();
          axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

          const userRef = doc(db, 'users', firebaseUser.uid);
          let userDoc;
          try {
            userDoc = await getDoc(userRef);
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
          }

          if (userDoc && userDoc.exists()) {
            const data = userDoc.data();
            const isBootstrappedAdmin =
              firebaseUser.email === ADMIN_EMAIL && firebaseUser.emailVerified === true;
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email || data.email,
              name: data.name || firebaseUser.displayName || 'User',
              role: isBootstrappedAdmin ? 'admin' : data.role || 'customer',
              walletAddress: data.walletAddress || '',
              isVerifiedBrand: Boolean(data.isVerifiedBrand || isBootstrappedAdmin),
              accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
              createdAt: data.createdAt,
            });
          } else {
            setUser(buildFallbackProfile(firebaseUser));
          }
        } catch (error) {
          console.error('Error loading user profile:', error);
          setUser(buildFallbackProfile(firebaseUser));
        }
      } else {
        setUser(null);
        delete axios.defaults.headers.common['Authorization'];
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const register = async (userData: RegisterInput) => {
    const { email, password, name, role, walletAddress } = userData;
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const firebaseUser = userCredential.user;

    await updateProfile(firebaseUser, { displayName: name });

    const isBootstrappedAdmin = email === ADMIN_EMAIL && firebaseUser.emailVerified === true;
    const assignedRole: 'customer' | 'manufacturer' | 'admin' =
      isBootstrappedAdmin ? 'admin' : role || 'customer';

    const userProfile = {
      name: name.trim(),
      email: email.trim(),
      role: assignedRole,
      walletAddress: (walletAddress || '').trim(),
      isVerifiedBrand: isBootstrappedAdmin,
      accountStatus: 'active' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', firebaseUser.uid), userProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}`);
    }

    setUser({
      uid: firebaseUser.uid,
      name: userProfile.name,
      email: userProfile.email,
      role: assignedRole,
      walletAddress: userProfile.walletAddress,
      isVerifiedBrand: userProfile.isVerifiedBrand,
      accountStatus: 'active',
    });
  };

  const loginWithGoogle = async (
    preferredRole: 'customer' | 'manufacturer' = 'customer',
    walletAddress: string = ''
  ) => {
    const result = await signInWithPopup(auth, googleProvider);
    const firebaseUser = result.user;
    const token = await firebaseUser.getIdToken();
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

    const userRef = doc(db, 'users', firebaseUser.uid);
    let existingDoc;
    try {
      existingDoc = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
    }

    const isBootstrappedAdmin =
      firebaseUser.email === ADMIN_EMAIL && firebaseUser.emailVerified === true;

    if (!existingDoc.exists()) {
      const assignedRole: 'customer' | 'manufacturer' | 'admin' = isBootstrappedAdmin
        ? 'admin'
        : preferredRole;

      const userProfile = {
        name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'TraceSeal User',
        email: firebaseUser.email || '',
        role: assignedRole,
        walletAddress: walletAddress.trim(),
        isVerifiedBrand: isBootstrappedAdmin,
        accountStatus: 'active' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(userRef, userProfile);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}`);
      }

      setUser({
        uid: firebaseUser.uid,
        name: userProfile.name,
        email: userProfile.email,
        role: assignedRole,
        walletAddress: userProfile.walletAddress,
        isVerifiedBrand: userProfile.isVerifiedBrand,
        accountStatus: 'active',
      });
    } else {
      const data = existingDoc.data();
      setUser({
        uid: firebaseUser.uid,
        email: firebaseUser.email || data.email,
        name: data.name || firebaseUser.displayName || 'User',
        role: isBootstrappedAdmin ? 'admin' : data.role || 'customer',
        walletAddress: data.walletAddress || '',
        isVerifiedBrand: Boolean(data.isVerifiedBrand || isBootstrappedAdmin),
        accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
        createdAt: data.createdAt,
      });
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
