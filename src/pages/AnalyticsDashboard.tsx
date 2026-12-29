import React, { useEffect, useState } from 'react';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { TrendingUp, AlertTriangle, CheckCircle, Map, Clock, BarChart3, Loader2 } from 'lucide-react';
import { getAnalyticsDashboardData } from '../services/productService';

const COLORS = ['#10b981', '#ef4444', '#f59e0b', '#3b82f6', '#0f172a'];

const AnalyticsDashboard: React.FC = () => {
  const [trends, setTrends] = useState<{ _id: string; count: number; authentic: number; fake: number }[]>([]);
  const [geo, setGeo] = useState<{ _id: string; count: number }[]>([]);
  const [manufacturers, setManufacturers] = useState<
    { _id: string; totalProducts: number; authenticScans: number; fakeScans: number }[]
  >([]);
  const [bottlenecks, setBottlenecks] = useState<{ path: string; avgTimeHours: string }[]>([]);
  const [stats, setStats] = useState({ totalScans: 0, authenticScans: 0, fakeScans: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await getAnalyticsDashboardData();
        setTrends(res.trends);
        setGeo(res.geo);
        setManufacturers(res.manufacturers);
        setBottlenecks(res.bottlenecks);
        setStats(res.stats);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  const authRate =
    stats.totalScans > 0 ? ((stats.authenticScans / stats.totalScans) * 100).toFixed(1) : '0.0';
  const fakeRate =
    stats.totalScans > 0 ? ((stats.fakeScans / stats.totalScans) * 100).toFixed(1) : '0.0';

  return (
    <div className="px-4 py-8 sm:p-8 bg-slate-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            TraceSeal Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time insights into verification telemetry and supply chain throughput.
          </p>
        </header>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
            {error}
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-8">
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-slate-500 text-sm font-medium">Total Scans</span>
              <BarChart3 className="text-slate-400" size={20} />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {stats.totalScans}
            </p>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-slate-500 text-sm font-medium">Authentic Detections</span>
              <CheckCircle className="text-emerald-600" size={20} />
            </div>
            <div className="flex items-baseline justify-between">
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                {stats.authenticScans}
              </p>
              <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                {authRate}% pass rate
              </span>
            </div>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-2 sm:mb-3">
              <span className="text-slate-500 text-sm font-medium">Flagged / Counterfeit</span>
              <AlertTriangle className="text-red-600" size={20} />
            </div>
            <div className="flex items-baseline justify-between">
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                {stats.fakeScans}
              </p>
              <span className="text-xs font-semibold text-red-600 tabular-nums">
                {fakeRate}% flagged
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 mb-8">
          {/* Scan Trends */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 min-w-0">
            <h3 className="text-base font-bold text-slate-900 mb-6 flex items-center gap-2">
              <TrendingUp size={18} className="text-emerald-600" />
              Scan Activity Over Time
            </h3>
            <div className="h-72">
              {trends.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trends}>
                    <defs>
                      <linearGradient id="colorAuth" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorFake" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="_id" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        boxShadow: 'none',
                      }}
                    />
                    <Legend verticalAlign="top" align="right" height={36} />
                    <Area
                      type="monotone"
                      dataKey="authentic"
                      stroke="#10b981"
                      fillOpacity={1}
                      fill="url(#colorAuth)"
                      name="Authentic"
                    />
                    <Area
                      type="monotone"
                      dataKey="fake"
                      stroke="#ef4444"
                      fillOpacity={1}
                      fill="url(#colorFake)"
                      name="Flagged"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  No scan trend data yet.
                </div>
              )}
            </div>
          </div>

          {/* Manufacturer Breakdown */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 min-w-0">
            <h3 className="text-base font-bold text-slate-900 mb-6 flex items-center gap-2">
              <BarChart3 size={18} className="text-emerald-600" />
              Manufacturer Verification Volume
            </h3>
            <div className="h-72">
              {manufacturers.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={manufacturers} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis
                      dataKey="_id"
                      type="category"
                      stroke="#64748b"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      width={110}
                    />
                    <Tooltip
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        boxShadow: 'none',
                      }}
                    />
                    <Legend verticalAlign="top" align="right" height={36} />
                    <Bar dataKey="authenticScans" fill="#10b981" name="Authentic" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="fakeScans" fill="#ef4444" name="Flagged" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-400">
                  No manufacturer activity yet.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Geo Distribution */}
          <div className="lg:col-span-2 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 min-w-0">
            <h3 className="text-base font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Map size={18} className="text-emerald-600" />
              Geographic Scan Distribution
            </h3>
            {geo.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={geo}
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={82}
                        paddingAngle={4}
                        dataKey="count"
                        nameKey="_id"
                      >
                        {geo.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-3">
                  {geo.map((item, index) => (
                    <div
                      key={item._id}
                      className="flex items-center justify-between p-3 bg-slate-50 rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        <span className="text-sm font-medium text-slate-700">{item._id}</span>
                      </div>
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        {item.count} scans
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-slate-400">
                No geographic scan records yet.
              </div>
            )}
          </div>

          {/* Bottlenecks */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 min-w-0">
            <h3 className="text-base font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Clock size={18} className="text-emerald-600" />
              Stage Transit Averages
            </h3>
            <div className="space-y-5">
              {bottlenecks.length > 0 ? (
                bottlenecks.map((item, index) => (
                  <div key={index}>
                    <div className="flex justify-between mb-1.5 text-sm">
                      <span className="font-medium text-slate-700 capitalize">{item.path}</span>
                      <span className="font-semibold text-emerald-700 tabular-nums">
                        {item.avgTimeHours}h
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                      <div
                        className="bg-emerald-600 h-2 rounded-full"
                        style={{
                          width: `${Math.min((parseFloat(item.avgTimeHours) / 48) * 100, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-slate-400 text-sm text-center py-8">
                  No multi-stage transit intervals recorded yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
