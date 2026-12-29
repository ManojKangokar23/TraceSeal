import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { QrCode, ArrowRight, ShieldCheck, CheckCircle2, Layers, ScanLine } from 'lucide-react';
import { motion } from 'motion/react';
import { subscribeGlobalStats, GlobalStats } from '../services/productService';
import BrandLogo from '../components/BrandLogo';

const LandingPage: React.FC = () => {
  const [stats, setStats] = useState<GlobalStats>({
    totalProducts: 0,
    authenticScans: 0,
    fakeScans: 0,
  });

  useEffect(() => {
    const unsubscribe = subscribeGlobalStats(setStats);
    return () => unsubscribe();
  }, []);

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-slate-50/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-7"
            >
              <p className="text-xs sm:text-sm font-semibold text-emerald-700 mb-2.5">
                TraceSeal Product Provenance Network
              </p>
              <h1
                className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Cryptographic QR seals for every unit you ship.
              </h1>
              <p className="mt-4 sm:mt-5 text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                Register manufacturing batches on an immutable ledger, bind tamper-evident QR
                codes to physical goods, and let buyers verify origin in one scan.
              </p>
              <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                <Link
                  to="/scan"
                  className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-sm font-semibold rounded-xl text-white bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] transition-all whitespace-nowrap"
                >
                  <QrCode className="h-4 w-4" />
                  Verify a Product
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] border border-slate-300 text-sm font-semibold rounded-xl text-slate-800 bg-white hover:bg-slate-50 active:scale-[0.99] transition-all whitespace-nowrap"
                >
                  Manufacturer Portal
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>

            {/* Live Verification Preview Card */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="lg:col-span-5"
            >
              <div className="bg-white rounded-2xl border border-slate-200 p-7">
                <div className="flex items-center justify-between pb-5 border-b border-slate-100">
                  <BrandLogo size="sm" />
                  <span className="text-xs font-medium text-emerald-700">Ledger Verification</span>
                </div>

                <div className="py-6 space-y-4">
                  <div className="flex items-start gap-4 p-4 rounded-xl bg-slate-50">
                    <div className="h-10 w-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <ScanLine className="h-5 w-5 text-slate-700" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">SHA-256 Unit Hash</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Unique cryptographic digest encoded into each product QR seal
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-4 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                    <div className="h-10 w-10 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
                      <ShieldCheck className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-emerald-950">Authentic Origin Confirmed</p>
                      <p className="text-xs text-emerald-800 mt-0.5">
                        Full custody trail from factory floor to retail shelf
                      </p>
                    </div>
                  </div>
                </div>

                {/* Live Aggregate Metrics */}
                <div className="pt-5 border-t border-slate-100 grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-slate-900 tabular-nums">{stats.totalProducts}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Sealed Units</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-emerald-700 tabular-nums">{stats.authenticScans}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Verified</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-600 tabular-nums">{stats.fakeScans}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Flagged</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Capabilities Flow */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <h2 className="font-display text-3xl font-bold text-slate-900">
            End-to-end counterfeit defense in three stages
          </h2>
          <p className="mt-3 text-slate-600">
            Designed for manufacturers, logistics handlers, and end buyers who require verifiable
            proof of authenticity without specialized hardware.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-7 rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-mono font-semibold text-slate-400">01</span>
              <Layers className="h-5 w-5 text-emerald-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Register &amp; Seal</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Manufacturers record batch metadata, origin country, and manufacture dates to mint a
              tamper-evident cryptographic ID.
            </p>
          </div>

          <div className="p-7 rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-mono font-semibold text-slate-400">02</span>
              <QrCode className="h-5 w-5 text-emerald-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Track Custody Checkpoints</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every warehouse handoff, shipment, and retail arrival is appended chronologically to
              the product&apos;s provenance timeline.
            </p>
          </div>

          <div className="p-7 rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between mb-6">
              <span className="text-xs font-mono font-semibold text-slate-400">03</span>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Instant Buyer Verification</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Customers scan the package QR code with any camera to inspect authenticity proof,
              scan frequency, and full route history.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
