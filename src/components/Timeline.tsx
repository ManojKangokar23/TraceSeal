import React from 'react';
import { CheckCircle2, MapPin, User, Clock } from 'lucide-react';
import { formatFirestoreDate, SupplyChainStep } from '../services/productService';

interface TimelineProps {
  steps: SupplyChainStep[];
}

const Timeline: React.FC<TimelineProps> = ({ steps }) => {
  if (!steps || steps.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-slate-500">
        No supply chain checkpoints recorded yet.
      </div>
    );
  }

  return (
    <div className="flow-root">
      <ul className="-mb-8">
        {steps.map((step, stepIdx) => {
          const dt = formatFirestoreDate(step.timestamp);
          return (
            <li key={step.id || stepIdx}>
              <div className="relative pb-8">
                {stepIdx !== steps.length - 1 ? (
                  <span
                    className="absolute left-4 top-4 -ml-px h-full w-0.5 bg-slate-200"
                    aria-hidden="true"
                  />
                ) : null}
                <div className="relative flex space-x-3.5">
                  <div>
                    <span className="h-8 w-8 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center ring-4 ring-white">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-1 justify-between gap-4 pt-1">
                    <div>
                      <p className="text-sm text-slate-900 font-semibold capitalize">
                        {step.stage}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" /> {step.location || 'Unspecified'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3.5 w-3.5 text-slate-400" /> {step.handledBy || 'Verified Handler'}
                        </span>
                      </div>
                      {step.notes && (
                        <p className="text-xs text-slate-600 mt-2 bg-slate-50 border border-slate-100 px-3 py-2 rounded-lg">
                          {step.notes}
                        </p>
                      )}
                    </div>
                    <div className="whitespace-nowrap text-right text-xs text-slate-500 tabular-nums shrink-0">
                      <div className="flex items-center justify-end gap-1">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {dt.toLocaleDateString()}
                      </div>
                      <div className="mt-0.5 text-slate-400">
                        {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default Timeline;
