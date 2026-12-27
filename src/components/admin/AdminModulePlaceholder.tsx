import { ArrowLeft, CheckCircle2, Clock, ExternalLink } from 'lucide-react';
import { AdminRouteConfig } from './adminRoutes';

interface AdminModulePlaceholderProps {
  route: AdminRouteConfig;
  onReturnToDashboard: () => void;
  onViewPublicSite: () => void;
}

export function AdminModulePlaceholder({
  route,
  onReturnToDashboard,
  onViewPublicSite,
}: AdminModulePlaceholderProps) {
  const Icon = route.icon;
  const showPublicSiteAction = route.key === 'cms' || route.key === 'courses';

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-lg bg-royal-50 border border-royal-100 text-royal-800 flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-gold-700">
                <Clock className="w-3.5 h-3.5" />
                Scheduled for {route.plannedStage} · Not Yet Implemented
              </p>
              <h1 className="font-serif text-3xl font-semibold text-[#0F1E36] leading-tight">
                {route.label}
              </h1>
              <p className="text-xs font-mono text-slate-400">Protected Route: {route.path}</p>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm text-slate-700 leading-relaxed">{route.description}</p>
          <p className="text-xs text-slate-500 leading-relaxed">
            This protected route is registered inside the administrative navigation shell, and its dedicated interface and database connections will be implemented in a subsequent development stage.
          </p>
        </div>

        {route.plannedFeatures.length > 0 && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-3">
            <h2 className="text-xs font-semibold text-[#0F1E36] uppercase tracking-wider">
              Planned Capabilities
            </h2>
            <ul className="space-y-2.5 text-xs text-slate-600">
              {route.plannedFeatures.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-royal-800/70 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onReturnToDashboard}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-royal-900 text-white rounded-md hover:bg-royal-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Dashboard Overview
          </button>
          {showPublicSiteAction && (
            <button
              type="button"
              onClick={onViewPublicSite}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              View Live Public Website
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
