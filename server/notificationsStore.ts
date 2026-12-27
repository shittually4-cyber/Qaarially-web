import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'notifications-store.json');

export type NotificationAudience = 'All' | 'Students' | 'Parents' | 'Tutors' | 'Specific Users';

export type NotificationCategory =
  | 'General Announcement'
  | 'Admission Update'
  | 'Schedule Change'
  | 'Report Published'
  | 'Tuition Reminder'
  | 'Academic Notice';

export type NotificationStatus = 'Draft' | 'Scheduled' | 'Sent';

export interface NotificationTemplateRecord {
  id: string;
  name: string;
  category: NotificationCategory;
  subject: string;
  body: string;
  updatedAt: string;
}

export interface NotificationReadReceipt {
  userId: string;
  accountId: string;
  fullName: string;
  role: 'students' | 'parents' | 'tutors';
  readAt: string;
}

export interface NotificationDeliveryLogEntry {
  id: string;
  notificationId: string;
  notificationTitle: string;
  recipientUserId: string;
  recipientEmail: string;
  recipientName: string;
  channel: 'portal' | 'email';
  status: 'delivered' | 'not_configured' | 'failed';
  provider: 'portal' | 'resend' | 'none';
  messageId?: string;
  error?: string;
  timestamp: string;
}

export interface NotificationRecord {
  id: string;
  referenceCode: string; // QAI-NTF-YYYY-XXXX
  title: string;
  category: NotificationCategory;
  message: string;
  audience: NotificationAudience;
  targetUserIds: string[]; // used when audience === 'Specific Users'
  targetRoleSummary: string;
  status: NotificationStatus;
  scheduledFor: string | null; // ISO string or YYYY-MM-DDTHH:MM
  sendEmail: boolean;
  emailSummary: {
    attempted: number;
    sent: number;
    notConfigured: number;
    failed: number;
  };
  readReceipts: NotificationReadReceipt[];
  createdBy: string;
  createdAt: string;
  publishedAt: string | null;
  updatedAt: string;
}

export interface NotificationsStoreData {
  counters: Record<string, number>;
  templates: NotificationTemplateRecord[];
  notifications: NotificationRecord[];
  deliveryLogs: NotificationDeliveryLogEntry[];
}

export const DEFAULT_TEMPLATES: NotificationTemplateRecord[] = [
  {
    id: 'tpl-admission-update',
    name: 'Admission Status Update',
    category: 'Admission Update',
    subject: 'Update Regarding Your Admission Application',
    body: 'We are writing to share an update regarding your admission application at QAARI Ally Institute. Please review your correspondence and reply to the admissions office if any additional information is required.',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'tpl-schedule-change',
    name: 'Class Schedule Change Notice',
    category: 'Schedule Change',
    subject: 'Notice of Updated Class Timetable',
    body: 'Please note that there has been an update to the scheduled class timetable. Log in to your portal to review your confirmed class time, tutor assignment, and meeting or classroom details.',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'tpl-report-published',
    name: 'Academic Report Published',
    category: 'Report Published',
    subject: 'Academic Progress Summary Available',
    body: 'An updated academic progress or attendance summary has been prepared by the institute. Authorised students and linked guardians may sign in to review the latest updates.',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'tpl-tuition-reminder',
    name: 'Tuition Payment Reminder',
    category: 'Tuition Reminder',
    subject: 'Friendly Reminder: Tuition Fee Due',
    body: 'This is a courteous reminder regarding an upcoming or outstanding tuition balance. Please view your fee details inside your portal or contact administration with your transfer reference for confirmation and an official receipt.',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

function ensureSafeStorePath(): string {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Notifications store path escapes allowed data directory.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return STORE_PATH;
}

export function loadNotificationsStore(): NotificationsStoreData {
  const safePath = ensureSafeStorePath();
  if (!fs.existsSync(safePath)) {
    return {
      counters: {},
      templates: structuredClone(DEFAULT_TEMPLATES),
      notifications: [],
      deliveryLogs: [],
    };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(safePath, 'utf8')) as Partial<NotificationsStoreData>;
    return {
      counters: parsed.counters && typeof parsed.counters === 'object' ? parsed.counters : {},
      templates:
        Array.isArray(parsed.templates) && parsed.templates.length > 0
          ? parsed.templates
          : structuredClone(DEFAULT_TEMPLATES),
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      deliveryLogs: Array.isArray(parsed.deliveryLogs) ? parsed.deliveryLogs : [],
    };
  } catch {
    return {
      counters: {},
      templates: structuredClone(DEFAULT_TEMPLATES),
      notifications: [],
      deliveryLogs: [],
    };
  }
}

export function saveNotificationsStore(store: NotificationsStoreData): void {
  const safePath = ensureSafeStorePath();
  const tmpPath = path.resolve(DATA_DIR, `notifications-store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Temp notifications store path escapes allowed data directory.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, safePath);
}

export function generateNotificationRef(store: NotificationsStoreData): string {
  const year = String(new Date().getUTCFullYear());
  const next = Number(store.counters[year] || 0) + 1;
  store.counters[year] = next;
  return `QAI-NTF-${year}-${String(next).padStart(4, '0')}`;
}

export function appendDeliveryLog(
  store: NotificationsStoreData,
  entry: Omit<NotificationDeliveryLogEntry, 'id' | 'timestamp'>
): void {
  store.deliveryLogs.unshift({
    id: `dlv-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (store.deliveryLogs.length > 1000) {
    store.deliveryLogs = store.deliveryLogs.slice(0, 1000);
  }
}

/** Promote scheduled notifications whose scheduledFor time has arrived to Sent (portal visibility). */
export function promoteDueScheduledNotifications(store: NotificationsStoreData): boolean {
  const nowMs = Date.now();
  let changed = false;
  for (const n of store.notifications) {
    if (n.status === 'Scheduled' && n.scheduledFor) {
      const targetMs = Date.parse(n.scheduledFor);
      if (!Number.isNaN(targetMs) && targetMs <= nowMs) {
        n.status = 'Sent';
        n.publishedAt = n.publishedAt || new Date().toISOString();
        n.updatedAt = new Date().toISOString();
        changed = true;
      }
    }
  }
  return changed;
}

export function isUserTargetedByNotification(
  notification: NotificationRecord,
  userId: string,
  category: 'students' | 'parents' | 'tutors'
): boolean {
  if (notification.status !== 'Sent') return false;
  if (notification.audience === 'All') return true;
  if (notification.audience === 'Students' && category === 'students') return true;
  if (notification.audience === 'Parents' && category === 'parents') return true;
  if (notification.audience === 'Tutors' && category === 'tutors') return true;
  if (notification.audience === 'Specific Users') {
    return notification.targetUserIds.includes(userId);
  }
  return false;
}
