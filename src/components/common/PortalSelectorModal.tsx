import { ArrowRight, BookOpen, GraduationCap, Users, X } from 'lucide-react';
import { PortalRole } from '../../types';
import { BrandMark } from './BrandMark';

interface PortalSelectorModalProps {
  open: boolean;
  onClose: () => void;
  onSelectPortal: (role: PortalRole) => void;
}

const PORTAL_OPTIONS: Array<{
  role: PortalRole;
  title: string;
  subtitle: string;
  statusNote: string;
  icon: typeof BookOpen;
}> = [
  {
    role: 'student',
    title: 'Student Portal',
    subtitle: 'Access your timetable, separate Hifz & Muraja\'ah trackers, assessments, and progress reports.',
    statusNote: 'Student login · Recognised accounts only',
    icon: GraduationCap,
  },
  {
    role: 'parent',
    title: 'Parent / Guardian Portal',
    subtitle: 'Monitor linked children\'s attendance, separate memorisation & revision records, tutor notes, and tuition history.',
    statusNote: 'Parent login · Linked family accounts only',
    icon: Users,
  },
  {
    role: 'tutor',
    title: 'Tutor Portal — Apply to Teach',
    subtitle: 'Prospective tutors may complete and submit an official teaching application directly via email.',
    statusNote: 'Open application gateway · No tutors recruited yet',
    icon: BookOpen,
  },
];

/**
 * Portal entry selector for Student, Parent/Guardian, and Tutor sections ONLY.
 * No Administrator portal entry is included in this phase.
 */
export function PortalSelectorModal({ open, onClose, onSelectPortal }: PortalSelectorModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-selector-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-royal-900 text-white flex items-center justify-between gap-4 islamic-lattice">
          <div className="flex items-center gap-3">
            <BrandMark size={36} variant="light" />
            <div>
              <h2 id="portal-selector-title" className="font-serif text-xl font-semibold leading-tight">
                Select a Portal
              </h2>
              <p className="text-xs text-slate-200 mt-0.5">
                Student login, Parent/Guardian login, or Tutor Application gateway
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-200 hover:text-white rounded-md cursor-pointer"
            aria-label="Close portal selector"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 divide-y divide-slate-100">
          {PORTAL_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.role}
                type="button"
                onClick={() => {
                  onSelectPortal(opt.role);
                  onClose();
                }}
                className="w-full py-4 first:pt-1 last:pb-1 text-left flex items-center justify-between gap-5 group cursor-pointer"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-royal-50 border border-royal-100 flex items-center justify-center text-royal-800 shrink-0 group-hover:bg-royal-800 group-hover:text-white transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F1E36] group-hover:text-royal-800 transition-colors">
                      {opt.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{opt.subtitle}</p>
                    <p className="mt-1.5 text-[11px] font-mono text-slate-500">{opt.statusNote}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-royal-800 group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            );
          })}
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between gap-3">
          <span>Authentication services will connect in a future backend phase.</span>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-700 font-medium hover:text-royal-800 whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
