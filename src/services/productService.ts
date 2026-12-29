import axios from 'axios';
import QRCode from 'qrcode';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  increment,
  setDoc,
  updateDoc,
  Timestamp,
  onSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile } from '../context/AuthContext';

export interface ProductRecord {
  productId: string;
  name: string;
  description: string;
  category: string;
  batchNumber: string;
  manufacturerId: string;
  manufacturerName: string;
  manufacturerVerified?: boolean;
  manufacturedDate: unknown;
  expiryDate?: unknown;
  originCountry: string;
  price: number;
  blockchainTxHash: string;
  blockchainStatus: 'pending' | 'confirmed' | 'failed';
  sealStatus?: 'active' | 'revoked' | 'recalled';
  recallReason?: string;
  qrCodeData: string;
  qrCodeUrl: string;
  isAuthentic: boolean;
  scanCount: number;
  maxAllowedScans?: number;
  anomalyFlagged?: boolean;
  anomalyReason?: string;
  lastScanCity?: string;
  lastScanCountry?: string;
  lastScanAt?: unknown;
  claimedBy?: string | null;
  claimedByName?: string;
  claimedAt?: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface SupplyChainStep {
  id?: string;
  productId: string;
  stage: 'manufactured' | 'warehouse' | 'shipped' | 'retailer' | 'sold';
  handledBy: string;
  location: string;
  notes: string;
  blockchainTxHash: string;
  timestamp: unknown;
}

export interface ScanLogRecord {
  id: string;
  productId: string;
  manufacturerId?: string | null;
  scannedBy?: string | null;
  scanLocation?: {
    city?: string;
    country?: string;
  } | null;
  deviceInfo?: string;
  verificationResult: 'authentic' | 'fake' | 'not_found';
  anomalyDetected?: boolean;
  anomalyReason?: string;
  timestamp: unknown;
}

export type ReportReason =
  | 'unregistered_qr'
  | 'suspected_clone'
  | 'tampered_seal'
  | 'suspicious_seller'
  | 'recalled_sale';

export interface CounterfeitReportRecord {
  reportId: string;
  productId: string;
  productName: string;
  manufacturerId: string | null;
  reason: ReportReason;
  storeName: string;
  city: string;
  country: string;
  notes: string;
  reportedBy: string | null;
  reporterName: string;
  status: 'open' | 'investigating' | 'resolved';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AdminUserRecord {
  uid: string;
  name: string;
  email: string;
  role: 'customer' | 'manufacturer' | 'admin';
  walletAddress?: string;
  isVerifiedBrand?: boolean;
  accountStatus?: 'active' | 'suspended';
  createdAt?: unknown;
}

export interface GlobalStats {
  totalProducts: number;
  authenticScans: number;
  fakeScans: number;
}

const OFFLINE_CACHE_KEY = 'traceseal_offline_cache_v1';

interface CachedVerificationEntry {
  product: ProductRecord;
  history: SupplyChainStep[];
  cachedAt: number;
}

function saveToOfflineCache(product: ProductRecord, history: SupplyChainStep[]) {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    const map: Record<string, CachedVerificationEntry> = raw ? JSON.parse(raw) : {};
    map[product.productId] = {
      product: {
        ...product,
        manufacturedDate: formatFirestoreDate(product.manufacturedDate).toISOString(),
        createdAt: formatFirestoreDate(product.createdAt).toISOString(),
        updatedAt: formatFirestoreDate(product.updatedAt).toISOString(),
        claimedAt: product.claimedAt ? formatFirestoreDate(product.claimedAt).toISOString() : null,
        lastScanAt: product.lastScanAt ? formatFirestoreDate(product.lastScanAt).toISOString() : null,
      },
      history: history.map((h) => ({
        ...h,
        timestamp: formatFirestoreDate(h.timestamp).toISOString(),
      })),
      cachedAt: Date.now(),
    };

    const keys = Object.keys(map);
    if (keys.length > 50) {
      keys.sort((a, b) => map[a].cachedAt - map[b].cachedAt);
      for (let i = 0; i < keys.length - 50; i++) {
        delete map[keys[i]];
      }
    }
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function getFromOfflineCache(productId: string): CachedVerificationEntry | null {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return null;
    const map: Record<string, CachedVerificationEntry> = JSON.parse(raw);
    return map[productId] || null;
  } catch {
    return null;
  }
}

export function formatFirestoreDate(value: unknown): Date {
  if (!value) return new Date();
  if (value instanceof Date) return value;
  if (value instanceof Timestamp) return value.toDate();
  if (typeof value === 'object' && value !== null) {
    const obj = value as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof obj.toDate === 'function') return obj.toDate();
    if (typeof obj.seconds === 'number') return new Date(obj.seconds * 1000);
    if (typeof obj._seconds === 'number') return new Date(obj._seconds * 1000);
  }
  const parsed = new Date(value as string | number);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

async function generateProductHash(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function generateStepId(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${randomPart}`;
}

export interface ProductRegistrationInput {
  name: string;
  description: string;
  category: string;
  batchNumber: string;
  manufacturedDate: string;
  expiryDate: string;
  originCountry: string;
  price: string;
  maxAllowedScans?: string;
}

export async function registerProductBatch(
  formData: ProductRegistrationInput,
  quantity: number,
  user: UserProfile
): Promise<ProductRecord[]> {
  if (user.accountStatus === 'suspended') {
    throw new Error('Your manufacturer account is currently suspended. Contact an administrator.');
  }

  const safeQty = Math.max(1, Math.min(25, Math.floor(quantity || 1)));
  const maxScansParsed = Number(formData.maxAllowedScans || 25);
  const maxAllowedScans = Number.isFinite(maxScansParsed)
    ? Math.max(1, Math.min(10000, Math.floor(maxScansParsed)))
    : 25;

  const baseTimestamp = Date.now();
  const createdProducts: ProductRecord[] = [];
  const batch = writeBatch(db);

  for (let i = 0; i < safeQty; i++) {
    const unitSuffix = safeQty > 1 ? `-${String(i + 1).padStart(3, '0')}` : '';
    const unitBatchNumber = `${formData.batchNumber.trim()}${unitSuffix}`.slice(0, 100);
    const productId = await generateProductHash(
      `${formData.name}-${unitBatchNumber}-${user.uid}-${baseTimestamp}-${i}`
    );

    const qrUrl = `${window.location.origin}/verify?id=${productId}`;
    const qrCodeData = await QRCode.toDataURL(qrUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });

    let blockchainTxHash = '';
    let blockchainStatus: 'pending' | 'confirmed' | 'failed' = 'pending';

    if (i === 0 || safeQty <= 5) {
      try {
        const chainRes = await axios.post(
          '/api/chain/register',
          {
            productId,
            name: formData.name,
            batchNumber: unitBatchNumber,
            timestamp: Math.floor(baseTimestamp / 1000),
          },
          { timeout: 3500 }
        );
        if (chainRes.data?.txHash) {
          blockchainTxHash = chainRes.data.txHash;
          blockchainStatus = 'confirmed';
        }
      } catch {
        blockchainStatus = 'pending';
      }
    }

    const productData: ProductRecord = {
      productId,
      name: formData.name.trim().slice(0, 200),
      description: (formData.description || '').trim().slice(0, 2000),
      category: (formData.category || '').trim().slice(0, 100),
      batchNumber: unitBatchNumber,
      manufacturerId: user.uid,
      manufacturerName: (user.name || 'Manufacturer').slice(0, 120),
      manufacturerVerified: Boolean(user.isVerifiedBrand),
      manufacturedDate: Timestamp.fromDate(new Date(formData.manufacturedDate)),
      expiryDate: formData.expiryDate ? Timestamp.fromDate(new Date(formData.expiryDate)) : null,
      originCountry: (formData.originCountry || '').trim().slice(0, 100),
      price: formData.price ? Math.max(0, Number(formData.price)) : 0,
      blockchainTxHash,
      blockchainStatus,
      sealStatus: 'active',
      recallReason: '',
      qrCodeData,
      qrCodeUrl: qrUrl,
      isAuthentic: true,
      scanCount: 0,
      maxAllowedScans,
      anomalyFlagged: false,
      anomalyReason: '',
      claimedBy: null,
      claimedByName: '',
      claimedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const stepId = generateStepId(`step_${i}`);
    const initialStep: SupplyChainStep = {
      productId,
      stage: 'manufactured',
      handledBy: (user.name || 'Manufacturer').slice(0, 120),
      location: (formData.originCountry || 'Factory').trim().slice(0, 200),
      notes: 'Product registered and sealed with cryptographic QR provenance',
      blockchainTxHash,
      timestamp: serverTimestamp(),
    };

    batch.set(doc(db, 'products', productId), productData);
    batch.set(doc(db, 'supplychain', stepId), initialStep);

    createdProducts.push({
      ...productData,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  const statsRef = doc(db, 'stats', 'global');
  let statsExists = false;
  try {
    const statsSnap = await getDoc(statsRef);
    statsExists = statsSnap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'stats/global');
  }

  if (statsExists) {
    batch.update(statsRef, {
      totalProducts: increment(safeQty),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(statsRef, {
      totalProducts: safeQty,
      authenticScans: 0,
      fakeScans: 0,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'products');
  }

  return createdProducts;
}

export async function registerProduct(
  formData: ProductRegistrationInput,
  user: UserProfile
): Promise<ProductRecord> {
  const [single] = await registerProductBatch(formData, 1, user);
  return single;
}

export async function getManufacturerProducts(manufacturerId: string): Promise<ProductRecord[]> {
  try {
    const q = query(collection(db, 'products'), where('manufacturerId', '==', manufacturerId));
    const snapshot = await getDocs(q);
    const items: ProductRecord[] = [];
    snapshot.forEach((docSnap) => {
      items.push(docSnap.data() as ProductRecord);
    });
    return items.sort(
      (a, b) => formatFirestoreDate(b.createdAt).getTime() - formatFirestoreDate(a.createdAt).getTime()
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'products');
  }
}

export async function getProductWithHistory(productId: string): Promise<{
  product: ProductRecord | null;
  history: SupplyChainStep[];
  blockchainData: {
    isRegistered: boolean;
    manufacturer?: string;
    timestamp?: number;
  } | null;
}> {
  const cleanId = productId.trim();
  if (!cleanId || !/^[a-zA-Z0-9_-]+$/.test(cleanId)) {
    return { product: null, history: [], blockchainData: null };
  }

  let product: ProductRecord | null = null;
  try {
    const prodSnap = await getDoc(doc(db, 'products', cleanId));
    if (prodSnap.exists()) {
      product = prodSnap.data() as ProductRecord;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `products/${cleanId}`);
  }

  let history: SupplyChainStep[] = [];
  if (product) {
    try {
      const histQuery = query(collection(db, 'supplychain'), where('productId', '==', cleanId));
      const histSnap = await getDocs(histQuery);
      histSnap.forEach((d) => {
        history.push({ id: d.id, ...(d.data() as SupplyChainStep) });
      });
      history.sort(
        (a, b) => formatFirestoreDate(a.timestamp).getTime() - formatFirestoreDate(b.timestamp).getTime()
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'supplychain');
    }
  }

  let blockchainData = null;
  try {
    const chainRes = await axios.get(`/api/chain/verify/${cleanId}`, { timeout: 3000 });
    blockchainData = chainRes.data?.blockchainData || null;
  } catch {
    blockchainData = null;
  }

  if (product) {
    saveToOfflineCache(product, history);
  }

  return { product, history, blockchainData };
}

export async function addSupplyChainStage(
  productId: string,
  stage: 'warehouse' | 'shipped' | 'retailer' | 'sold',
  location: string,
  notes: string,
  handledBy: string
): Promise<SupplyChainStep> {
  let blockchainTxHash = '';
  try {
    const chainRes = await axios.post(
      '/api/chain/supplychain',
      { productId, stage, location, notes },
      { timeout: 4000 }
    );
    blockchainTxHash = chainRes.data?.txHash || '';
  } catch {
    blockchainTxHash = '';
  }

  const stepId = generateStepId('step');
  const entry: SupplyChainStep = {
    productId,
    stage,
    handledBy: (handledBy || 'Verified Handler').slice(0, 120),
    location: location.trim().slice(0, 200),
    notes: notes.trim().slice(0, 500),
    blockchainTxHash,
    timestamp: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'supplychain', stepId), entry);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `supplychain/${stepId}`);
  }

  return { ...entry, id: stepId, timestamp: new Date() };
}

export async function updateProductSealStatus(
  productId: string,
  sealStatus: 'active' | 'revoked' | 'recalled',
  recallReason: string = '',
  clearAnomaly: boolean = false
): Promise<void> {
  const payload: Record<string, unknown> = {
    sealStatus,
    recallReason: recallReason.trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  };
  if (clearAnomaly) {
    payload.anomalyFlagged = false;
    payload.anomalyReason = '';
  }
  try {
    await updateDoc(doc(db, 'products', productId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function claimProductOwnership(productId: string, user: UserProfile): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      claimedBy: user.uid,
      claimedByName: (user.name || user.email || 'Verified Owner').slice(0, 120),
      claimedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function verifyProductScan(
  rawProductId: string,
  location: { city?: string; country?: string; lat?: number; lng?: number } | null,
  deviceInfo: string,
  userId?: string | null
) {
  let cleanId = rawProductId.trim();
  if (cleanId.includes('?id=')) {
    cleanId = cleanId.split('?id=')[1].split('&')[0].trim();
  }

  if (!cleanId || !/^[a-zA-Z0-9_-]+$/.test(cleanId)) {
    return {
      authentic: false,
      verificationResult: 'not_found' as const,
      product: null,
      history: [] as SupplyChainStep[],
      blockchainData: null,
      anomalyDetected: false,
      anomalyReason: '',
      fromOfflineCache: false,
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const cached = getFromOfflineCache(cleanId);
    if (cached) {
      const p = cached.product;
      const isRevoked = p.sealStatus === 'revoked' || p.sealStatus === 'recalled';
      return {
        authentic: Boolean(p.isAuthentic && !isRevoked),
        verificationResult: (isRevoked ? 'fake' : p.isAuthentic ? 'authentic' : 'fake') as
          | 'authentic'
          | 'fake',
        product: p,
        history: cached.history,
        blockchainData: null,
        anomalyDetected: Boolean(p.anomalyFlagged),
        anomalyReason: p.anomalyReason || '',
        fromOfflineCache: true,
      };
    }
  }

  let product: ProductRecord | null = null;
  let history: SupplyChainStep[] = [];
  let blockchainData: { isRegistered: boolean; manufacturer?: string; timestamp?: number } | null =
    null;

  try {
    const res = await getProductWithHistory(cleanId);
    product = res.product;
    history = res.history;
    blockchainData = res.blockchainData;
  } catch (err) {
    const cached = getFromOfflineCache(cleanId);
    if (cached) {
      const p = cached.product;
      const isRevoked = p.sealStatus === 'revoked' || p.sealStatus === 'recalled';
      return {
        authentic: Boolean(p.isAuthentic && !isRevoked),
        verificationResult: (isRevoked ? 'fake' : p.isAuthentic ? 'authentic' : 'fake') as
          | 'authentic'
          | 'fake',
        product: p,
        history: cached.history,
        blockchainData: null,
        anomalyDetected: Boolean(p.anomalyFlagged),
        anomalyReason: p.anomalyReason || '',
        fromOfflineCache: true,
      };
    }
    throw err;
  }

  let authentic = false;
  let verificationResult: 'authentic' | 'fake' | 'not_found' = 'not_found';
  let anomalyDetected = false;
  let anomalyReason = '';

  const scanCity = (location?.city || 'Unknown').slice(0, 100);
  const scanCountry = (location?.country || 'Unknown').slice(0, 100);

  if (product) {
    const isRevokedOrRecalled = product.sealStatus === 'revoked' || product.sealStatus === 'recalled';
    if (isRevokedOrRecalled) {
      authentic = false;
      verificationResult = 'fake';
    } else if (blockchainData?.isRegistered || product.isAuthentic) {
      authentic = true;
      verificationResult = 'authentic';
    } else {
      authentic = false;
      verificationResult = 'fake';
    }

    const nextScanCount = (product.scanCount || 0) + 1;
    const scanLimit = product.maxAllowedScans || 25;
    if (nextScanCount > scanLimit) {
      anomalyDetected = true;
      anomalyReason = `High scan velocity: ${nextScanCount} scans on a single unit seal (threshold: ${scanLimit}). Possible QR cloning.`;
    } else if (
      product.lastScanCountry &&
      product.lastScanCountry !== 'Unknown' &&
      scanCountry !== 'Unknown' &&
      product.lastScanCountry !== scanCountry &&
      product.lastScanAt
    ) {
      const hoursSinceLastScan =
        (Date.now() - formatFirestoreDate(product.lastScanAt).getTime()) / (1000 * 60 * 60);
      if (hoursSinceLastScan < 6) {
        anomalyDetected = true;
        anomalyReason = `Cross-border scan anomaly: ${product.lastScanCountry} → ${scanCountry} within ${Math.max(1, Math.round(hoursSinceLastScan))}h.`;
      }
    }

    if (!anomalyDetected && product.anomalyFlagged) {
      anomalyDetected = true;
      anomalyReason = product.anomalyReason || 'Previously flagged for clone review.';
    }
  }

  const logId = generateStepId('scan');
  const scanLogData = {
    productId: cleanId,
    manufacturerId: product?.manufacturerId || null,
    scannedBy: userId || null,
    scanLocation: location
      ? {
          city: scanCity,
          country: scanCountry,
        }
      : null,
    deviceInfo: deviceInfo.slice(0, 480),
    verificationResult,
    anomalyDetected,
    anomalyReason: anomalyReason.slice(0, 300),
    timestamp: serverTimestamp(),
  };

  const statsRef = doc(db, 'stats', 'global');
  let statsExists = false;
  try {
    const statsSnap = await getDoc(statsRef);
    statsExists = statsSnap.exists();
  } catch {
    statsExists = false;
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'scanlogs', logId), scanLogData);

  if (product) {
    batch.update(doc(db, 'products', cleanId), {
      scanCount: increment(1),
      lastScanCity: scanCity,
      lastScanCountry: scanCountry,
      lastScanAt: serverTimestamp(),
      anomalyFlagged: anomalyDetected || Boolean(product.anomalyFlagged),
      anomalyReason: (anomalyReason || product.anomalyReason || '').slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  }

  if (statsExists) {
    batch.update(statsRef, {
      ...(verificationResult === 'authentic' ? { authenticScans: increment(1) } : {}),
      ...(verificationResult === 'fake' || verificationResult === 'not_found'
        ? { fakeScans: increment(1) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(statsRef, {
      totalProducts: product ? 1 : 0,
      authenticScans: verificationResult === 'authentic' ? 1 : 0,
      fakeScans: verificationResult !== 'authentic' ? 1 : 0,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `scanlogs/${logId}`);
  }

  const updatedProduct = product
    ? {
        ...product,
        scanCount: (product.scanCount || 0) + 1,
        lastScanCity: scanCity,
        lastScanCountry: scanCountry,
        anomalyFlagged: anomalyDetected || Boolean(product.anomalyFlagged),
        anomalyReason: anomalyReason || product.anomalyReason || '',
      }
    : null;

  if (updatedProduct) {
    saveToOfflineCache(updatedProduct, history);
  }

  return {
    authentic,
    verificationResult,
    product: updatedProduct,
    history,
    blockchainData,
    anomalyDetected,
    anomalyReason,
    fromOfflineCache: false,
  };
}

export async function submitCounterfeitReport(input: {
  productId: string;
  productName?: string;
  manufacturerId?: string | null;
  reason: ReportReason;
  storeName: string;
  city: string;
  country: string;
  notes: string;
  user?: UserProfile | null;
}): Promise<CounterfeitReportRecord> {
  const reportId = generateStepId('rep');
  const report: CounterfeitReportRecord = {
    reportId,
    productId: (input.productId || 'UNKNOWN').trim().slice(0, 128),
    productName: (input.productName || 'Unregistered Item').trim().slice(0, 200),
    manufacturerId: input.manufacturerId || null,
    reason: input.reason,
    storeName: input.storeName.trim().slice(0, 160),
    city: input.city.trim().slice(0, 100),
    country: input.country.trim().slice(0, 100),
    notes: input.notes.trim().slice(0, 1000),
    reportedBy: input.user?.uid || null,
    reporterName: (input.user?.name || 'Anonymous Buyer').slice(0, 120),
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'reports', reportId), report);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }

  return { ...report, createdAt: new Date(), updatedAt: new Date() };
}

export async function getManufacturerScanLogs(
  manufacturerId: string,
  maxItems = 60
): Promise<ScanLogRecord[]> {
  try {
    const q = query(
      collection(db, 'scanlogs'),
      where('manufacturerId', '==', manufacturerId),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const items: ScanLogRecord[] = [];
    snap.forEach((d) => items.push({ id: d.id, ...(d.data() as Omit<ScanLogRecord, 'id'>) }));
    return items.sort(
      (a, b) => formatFirestoreDate(b.timestamp).getTime() - formatFirestoreDate(a.timestamp).getTime()
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'scanlogs');
  }
}

export async function getAllScanLogsAdmin(maxItems = 100): Promise<ScanLogRecord[]> {
  try {
    const q = query(collection(db, 'scanlogs'), orderBy('timestamp', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    const items: ScanLogRecord[] = [];
    snap.forEach((d) => items.push({ id: d.id, ...(d.data() as Omit<ScanLogRecord, 'id'>) }));
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'scanlogs');
  }
}

export async function getReportsForManufacturer(
  manufacturerId: string
): Promise<CounterfeitReportRecord[]> {
  try {
    const q = query(collection(db, 'reports'), where('manufacturerId', '==', manufacturerId));
    const snap = await getDocs(q);
    const items: CounterfeitReportRecord[] = [];
    snap.forEach((d) => items.push(d.data() as CounterfeitReportRecord));
    return items.sort(
      (a, b) => formatFirestoreDate(b.createdAt).getTime() - formatFirestoreDate(a.createdAt).getTime()
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function getAllReportsAdmin(maxItems = 100): Promise<CounterfeitReportRecord[]> {
  try {
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    const items: CounterfeitReportRecord[] = [];
    snap.forEach((d) => items.push(d.data() as CounterfeitReportRecord));
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reports');
  }
}

export async function updateReportStatus(
  reportId: string,
  status: 'open' | 'investigating' | 'resolved'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function getAllUsersAdmin(maxItems = 100): Promise<AdminUserRecord[]> {
  try {
    const q = query(collection(db, 'users'), limit(maxItems));
    const snap = await getDocs(q);
    const users: AdminUserRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      users.push({
        uid: d.id,
        name: data.name || 'User',
        email: data.email || '',
        role: data.role || 'customer',
        walletAddress: data.walletAddress || '',
        isVerifiedBrand: Boolean(data.isVerifiedBrand),
        accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
        createdAt: data.createdAt,
      });
    });
    return users.sort(
      (a, b) => formatFirestoreDate(b.createdAt).getTime() - formatFirestoreDate(a.createdAt).getTime()
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateUserAdminControls(
  uid: string,
  updates: {
    isVerifiedBrand?: boolean;
    accountStatus?: 'active' | 'suspended';
    role?: 'customer' | 'manufacturer' | 'admin';
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });

    if (typeof updates.isVerifiedBrand === 'boolean') {
      const prodSnap = await getDocs(
        query(collection(db, 'products'), where('manufacturerId', '==', uid), limit(50))
      );
      if (!prodSnap.empty) {
        const batch = writeBatch(db);
        prodSnap.forEach((d) => {
          batch.update(d.ref, {
            manufacturerVerified: updates.isVerifiedBrand,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function getGlobalStats(): Promise<GlobalStats> {
  try {
    const snap = await getDoc(doc(db, 'stats', 'global'));
    if (snap.exists()) {
      const data = snap.data();
      return {
        totalProducts: data.totalProducts || 0,
        authenticScans: data.authenticScans || 0,
        fakeScans: data.fakeScans || 0,
      };
    }
  } catch {
    // Gracefully return zeros if stats doc hasn't been initialized yet
  }
  return { totalProducts: 0, authenticScans: 0, fakeScans: 0 };
}

export function subscribeGlobalStats(onUpdate: (stats: GlobalStats) => void): () => void {
  return onSnapshot(
    doc(db, 'stats', 'global'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        onUpdate({
          totalProducts: data.totalProducts || 0,
          authenticScans: data.authenticScans || 0,
          fakeScans: data.fakeScans || 0,
        });
      }
    },
    (err) => {
      if (err.message.includes('permission')) {
        handleFirestoreError(err, OperationType.GET, 'stats/global');
      }
    }
  );
}

export async function getAllProductsAdmin(maxItems = 50): Promise<ProductRecord[]> {
  try {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(maxItems));
    const snapshot = await getDocs(q);
    const items: ProductRecord[] = [];
    snapshot.forEach((d) => items.push(d.data() as ProductRecord));
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'products');
  }
}

export async function getAnalyticsDashboardData() {
  try {
    const [scanSnap, prodSnap, chainSnap] = await Promise.all([
      getDocs(query(collection(db, 'scanlogs'), orderBy('timestamp', 'desc'), limit(250))),
      getDocs(query(collection(db, 'products'), limit(250))),
      getDocs(query(collection(db, 'supplychain'), limit(500))),
    ]);

    let totalScans = 0;
    let authenticScans = 0;
    let fakeScans = 0;
    const trendsMap: Record<string, { _id: string; count: number; authentic: number; fake: number }> = {};
    const geoMap: Record<string, { _id: string; count: number }> = {};

    scanSnap.forEach((docSnap) => {
      const data = docSnap.data();
      totalScans += 1;
      const isAuth = data.verificationResult === 'authentic';
      if (isAuth) authenticScans += 1;
      else fakeScans += 1;

      const dateKey = formatFirestoreDate(data.timestamp).toISOString().split('T')[0];
      if (!trendsMap[dateKey]) {
        trendsMap[dateKey] = { _id: dateKey, count: 0, authentic: 0, fake: 0 };
      }
      trendsMap[dateKey].count += 1;
      if (isAuth) trendsMap[dateKey].authentic += 1;
      else trendsMap[dateKey].fake += 1;

      const country = data.scanLocation?.country || 'Unknown';
      if (!geoMap[country]) geoMap[country] = { _id: country, count: 0 };
      geoMap[country].count += 1;
    });

    const mfgMap: Record<
      string,
      { _id: string; totalProducts: number; authenticScans: number; fakeScans: number }
    > = {};
    prodSnap.forEach((docSnap) => {
      const data = docSnap.data();
      const name = data.manufacturerName || 'Unknown';
      if (!mfgMap[name]) {
        mfgMap[name] = { _id: name, totalProducts: 0, authenticScans: 0, fakeScans: 0 };
      }
      mfgMap[name].totalProducts += 1;
      if (data.isAuthentic) mfgMap[name].authenticScans += data.scanCount || 0;
      else mfgMap[name].fakeScans += data.scanCount || 0;
    });

    const productSteps: Record<string, { stage: string; time: number }[]> = {};
    chainSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!productSteps[data.productId]) productSteps[data.productId] = [];
      productSteps[data.productId].push({
        stage: data.stage,
        time: formatFirestoreDate(data.timestamp).getTime(),
      });
    });

    const bottlenecksMap: Record<string, { totalTime: number; count: number }> = {};
    Object.values(productSteps).forEach((steps) => {
      steps.sort((a, b) => a.time - b.time);
      for (let i = 0; i < steps.length - 1; i++) {
        const key = `${steps[i].stage} -> ${steps[i + 1].stage}`;
        const diff = Math.max(0, steps[i + 1].time - steps[i].time);
        if (!bottlenecksMap[key]) bottlenecksMap[key] = { totalTime: 0, count: 0 };
        bottlenecksMap[key].totalTime += diff;
        bottlenecksMap[key].count += 1;
      }
    });

    const bottlenecks = Object.keys(bottlenecksMap).map((key) => ({
      path: key,
      avgTimeHours: (
        bottlenecksMap[key].totalTime /
        bottlenecksMap[key].count /
        (1000 * 60 * 60)
      ).toFixed(2),
    }));

    return {
      stats: { totalScans, authenticScans, fakeScans },
      trends: Object.values(trendsMap).sort((a, b) => a._id.localeCompare(b._id)),
      geo: Object.values(geoMap).sort((a, b) => b.count - a.count),
      manufacturers: Object.values(mfgMap),
      bottlenecks,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'scanlogs');
  }
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) {
  const escapeCell = (val: string | number | boolean | null | undefined) => {
    const str = String(val ?? '');
    const safeStr = /^[=+\-@]/.test(str) ? `'${str}` : str;
    return `"${safeStr.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
