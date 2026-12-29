import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

let contract = null;

const getWallet = () => {
  const pk = process.env.PRIVATE_KEY;
  if (!pk) return null;
  const provider = new ethers.JsonRpcProvider(
    process.env.BLOCKCHAIN_NODE_URL || 'http://127.0.0.1:8545'
  );
  try {
    return new ethers.Wallet(pk, provider);
  } catch {
    return null;
  }
};

const contractAddress = process.env.CONTRACT_ADDRESS;
const abiPath = path.resolve(
  process.cwd(),
  'blockchain/artifacts/contracts/ProductRegistry.sol/ProductRegistry.json'
);

const getContract = () => {
  if (contract) return contract;

  if (!contractAddress || !ethers.isAddress(contractAddress)) {
    return null;
  }

  const wallet = getWallet();
  if (!wallet) return null;

  try {
    if (!fs.existsSync(abiPath)) return null;
    const contractJson = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
    contract = new ethers.Contract(contractAddress, contractJson.abi, wallet);
    return contract;
  } catch {
    return null;
  }
};

export const registerProductOnChain = async (productId, name, batchNo, timestamp) => {
  const c = getContract();
  if (!c) throw new Error('Contract not initialized');
  // Use ethers.Typed.string to prevent ethers from misinterpreting strings starting with 0x as hex
  const tx = await c.registerProduct(
    ethers.Typed.string(productId), 
    ethers.Typed.string(name), 
    ethers.Typed.string(batchNo), 
    timestamp
  );
  await tx.wait();
  return tx;
};

export const verifyProductOnChain = async (productId) => {
  const c = getContract();
  if (!c) return null;
  const result = await c.verifyProduct(ethers.Typed.string(productId));
  return {
    isRegistered: result[0],
    manufacturer: result[1],
    timestamp: Number(result[2]),
    name: result[3],
    batchNo: result[4]
  };
};

export const updateSupplyChainOnChain = async (productId, stage, location, notes) => {
  const c = getContract();
  if (!c) throw new Error('Contract not initialized');
  const tx = await c.updateSupplyChain(
    ethers.Typed.string(productId), 
    ethers.Typed.string(stage), 
    ethers.Typed.string(location), 
    ethers.Typed.string(notes)
  );
  await tx.wait();
  return tx;
};

export const getProductHistoryFromChain = async (productId) => {
  const c = getContract();
  if (!c) return [];
  const result = await c.getProductHistory(ethers.Typed.string(productId));
  return result.map(step => ({
    stage: step.stage,
    handledBy: step.handledBy,
    location: step.location,
    timestamp: Number(step.timestamp),
    notes: step.notes
  }));
};
