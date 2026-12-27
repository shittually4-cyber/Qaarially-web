import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useCms } from '../../../context/CmsContext';
import { useInstitute } from '../../../context/InstituteContext';
import { CmsCourse } from '../../../types/cms';
import { ClassFormat, ClassMode } from '../../../types';
import { ConfirmDialog } from '../../common/UiPrimitives';
import {
  CmsImageField,
  CmsInput,
  CmsStringListEditor,
  CmsTextarea,
  EditorActionBar,
} from '../EditorControls';

const CATEGORIES: CmsCourse['category'][] = [
  "Qur'an",
  'Foundational Sciences',
  'Language',
  'Islamic Studies',
];

export function CoursesEditor() {
  const { draftContent, updateDraftSection } = useCms();
  const { showToast } = useInstitute();
  const coursesData = draftContent.courses;
  const sorted = [...coursesData.items].sort((a, b) => a.displayOrder - b.displayOrder);

  const [editingId, setEditingId] = useState<string | null>(sorted[0]?.id ?? null);
  const [deleteTarget, setDeleteTarget] = useState<CmsCourse | null>(null);

  const editingCourse = sorted.find((c) => c.id === editingId) ?? null;

  const updateMeta = (key: 'eyebrow' | 'title' | 'introduction', val: string) => {
    updateDraftSection('courses', { ...coursesData, [key]: val }, 'courses');
  };

  const updateItems = (next: CmsCourse[]) => {
    const normalized = next.map((item, idx) => ({ ...item, displayOrder: idx + 1 }));
    updateDraftSection('courses', { ...coursesData, items: normalized }, 'courses');
  };

  const updateCourse = <K extends keyof CmsCourse>(id: string, key: K, val: CmsCourse[K]) => {
    updateItems(sorted.map((c) => (c.id === id ? { ...c, [key]: val } : c)));
  };

  const handleAddCourse = () => {
    const created: CmsCourse = {
      id: `crs-${Date.now()}`,
      code: `QAI-${Math.floor(600 + Math.random() * 99)}`,
      title: 'New Course Programme',
      shortTitle: 'New Course',
      category: "Qur'an",
      level: 'Beginner to Intermediate',
      targetAgeGroup: 'Children, Youth & Adults',
      duration: '12 Weeks',
      weeklyHours: '2 Hours / Week',
      formats: ['Online', 'Physical'],
      modes: ['Individual', 'Group'],
      availability: 'Open',
      imageUrl: '',
      summary: 'Brief overview of what students learn in this course.',
      description: 'Full description of the course, structure, and learning outcomes.',
      objectives: ['Key learning objective 1'],
      syllabus: ['Core syllabus topic 1'],
      prerequisites: 'None.',
      tutorAssignmentNote: 'Qualified tutor assigned upon admission confirmation.',
      enrolCtaLabel: 'Enrol Now',
      displayOrder: sorted.length + 1,
    };
    updateItems([...sorted, created]);
    setEditingId(created.id);
    showToast('New course added to draft. Edit its details and publish when ready.');
  };

  const moveCourse = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sorted.length) return;
    const copy = [...sorted];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    updateItems(copy);
  };

  const toggleFormat = (course: CmsCourse, fmt: ClassFormat) => {
    const exists = course.formats.includes(fmt);
    const next = exists ? course.formats.filter((f) => f !== fmt) : [...course.formats, fmt];
    if (next.length === 0) return;
    updateCourse(course.id, 'formats', next);
  };

  const toggleMode = (course: CmsCourse, m: ClassMode) => {
    const exists = course.modes.includes(m);
    const next = exists ? course.modes.filter((x) => x !== m) : [...course.modes, m];
    if (next.length === 0) return;
    updateCourse(course.id, 'modes', next);
  };

  return (
    <div className="space-y-6">
      <EditorActionBar
        pageId="courses"
        pageLabel="Courses Page"
        title="Courses & Programmes Management"
        subtitle="Add new courses, edit descriptions, images, availability, learning objectives, and reorder course display."
        previewPublicPage="courses"
        returnTab="page-courses"
      />

      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h2 className="font-serif text-xl font-semibold text-[#0F1E36]">Courses Page Header</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CmsInput label="Eyebrow" value={coursesData.eyebrow} onChange={(v) => updateMeta('eyebrow', v)} />
          <CmsInput label="Page Title" value={coursesData.title} onChange={(v) => updateMeta('title', v)} />
          <div className="md:col-span-2">
            <CmsTextarea label="Introduction" value={coursesData.introduction} onChange={(v) => updateMeta('introduction', v)} rows={2} />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Course List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden self-start">
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-[#0F1E36]">Courses ({sorted.length})</h2>
            <button
              type="button"
              onClick={handleAddCourse}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-royal-800 text-white rounded hover:bg-royal-900 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              Add Course
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
            {sorted.map((c, idx) => (
              <div
                key={c.id}
                className={`p-3 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  editingId === c.id ? 'bg-royal-50' : 'hover:bg-slate-50'
                }`}
                onClick={() => setEditingId(c.id)}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F1E36] truncate">{c.title}</p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {c.code} · {c.availability}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => moveCourse(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-slate-500 hover:text-royal-800 disabled:opacity-30 cursor-pointer"
                    aria-label="Move course up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCourse(idx, 1)}
                    disabled={idx === sorted.length - 1}
                    className="p-1 text-slate-500 hover:text-royal-800 disabled:opacity-30 cursor-pointer"
                    aria-label="Move course down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Selected Course Editor */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          {!editingCourse ? (
            <p className="text-sm text-slate-500 text-center py-12">
              Select a course on the left to edit it, or add a new course.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs font-mono text-royal-800">{editingCourse.code}</p>
                  <h3 className="font-serif text-2xl font-semibold text-[#0F1E36]">
                    {editingCourse.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(editingCourse)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50 rounded-md hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Course
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CmsInput label="Course Name" value={editingCourse.title} onChange={(v) => updateCourse(editingCourse.id, 'title', v)} />
                <CmsInput label="Short Title" value={editingCourse.shortTitle} onChange={(v) => updateCourse(editingCourse.id, 'shortTitle', v)} />
                <CmsInput label="Course Code" value={editingCourse.code} onChange={(v) => updateCourse(editingCourse.id, 'code', v)} />
                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Category</span>
                  <select
                    value={editingCourse.category}
                    onChange={(e) => updateCourse(editingCourse.id, 'category', e.target.value as CmsCourse['category'])}
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </label>
                <CmsInput label="Target Age Group" value={editingCourse.targetAgeGroup} onChange={(v) => updateCourse(editingCourse.id, 'targetAgeGroup', v)} />
                <CmsInput label="Level" value={editingCourse.level} onChange={(v) => updateCourse(editingCourse.id, 'level', v)} />
                <CmsInput label="Course Duration" value={editingCourse.duration} onChange={(v) => updateCourse(editingCourse.id, 'duration', v)} />
                <CmsInput label="Weekly Hours" value={editingCourse.weeklyHours} onChange={(v) => updateCourse(editingCourse.id, 'weeklyHours', v)} />
                <label className="block text-xs">
                  <span className="font-medium text-slate-700">Availability Status</span>
                  <select
                    value={editingCourse.availability}
                    onChange={(e) => updateCourse(editingCourse.id, 'availability', e.target.value as CmsCourse['availability'])}
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="Open">Open</option>
                    <option value="Waitlist">Waitlist</option>
                    <option value="Closed">Closed</option>
                  </select>
                </label>
                <CmsInput label="Enrolment CTA Button Label" value={editingCourse.enrolCtaLabel} onChange={(v) => updateCourse(editingCourse.id, 'enrolCtaLabel', v)} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="font-medium text-slate-700 block mb-1.5">Learning Formats</span>
                  <div className="flex gap-2">
                    {(['Online', 'Physical'] as ClassFormat[]).map((fmt) => (
                      <label key={fmt} className="inline-flex items-center gap-2 px-3 py-1.5 border border-slate-200 rounded cursor-pointer">
                        <input type="checkbox" checked={editingCourse.formats.includes(fmt)} onChange={() => toggleFormat(editingCourse, fmt)} />
                        <span>{fmt}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="font-medium text-slate-700 block mb-1.5">Class Modes</span>
                  <div className="flex gap-2">
                    {(['Individual', 'Group'] as ClassMode[]).map((m) => (
                      <label key={m} className="inline-flex items-center gap-2 px-3 py-1.5 border border-slate-200 rounded cursor-pointer">
                        <input type="checkbox" checked={editingCourse.modes.includes(m)} onChange={() => toggleMode(editingCourse, m)} />
                        <span>{m}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <CmsImageField label="Course Image (Optional)" value={editingCourse.imageUrl} onChange={(v) => updateCourse(editingCourse.id, 'imageUrl', v)} category="Image" />
              <CmsTextarea label="Card Summary" value={editingCourse.summary} onChange={(v) => updateCourse(editingCourse.id, 'summary', v)} rows={2} />
              <CmsTextarea label="Full Course Description" value={editingCourse.description} onChange={(v) => updateCourse(editingCourse.id, 'description', v)} rows={3} />
              <CmsStringListEditor label="Learning Objectives" items={editingCourse.objectives} onChange={(v) => updateCourse(editingCourse.id, 'objectives', v)} placeholder="Add objective..." />
              <CmsStringListEditor label="Syllabus Topics" items={editingCourse.syllabus} onChange={(v) => updateCourse(editingCourse.id, 'syllabus', v)} placeholder="Add syllabus topic..." />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CmsInput label="Prerequisites" value={editingCourse.prerequisites} onChange={(v) => updateCourse(editingCourse.id, 'prerequisites', v)} />
                <CmsInput label="Tutor Assignment Note" value={editingCourse.tutorAssignmentNote} onChange={(v) => updateCourse(editingCourse.id, 'tutorAssignmentNote', v)} />
              </div>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Course?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title}" from the draft course catalogue? This change becomes public when you publish.`
            : ''
        }
        confirmLabel="Delete Course"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            const next = sorted.filter((c) => c.id !== deleteTarget.id);
            updateItems(next);
            setEditingId(next[0]?.id ?? null);
            showToast(`Removed "${deleteTarget.title}" from draft courses.`);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
