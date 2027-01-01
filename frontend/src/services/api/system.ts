import { apiRequest } from "./client";

export interface BackupStatus {
  ok: boolean;
  last_success_at: string | null;
  second_copy_ok: boolean;
  message: string;
}

export interface AuditEntry {
  id: string;
  created_at: string;
  user_name: string | null;
  action: string;
  entity_type: string | null;
  label: string;
  /** field: [old, new] for a change, field: value for a new or removed record */
  changes: Record<string, unknown>;
}

export const systemApi = {
  backupStatus: () => apiRequest<BackupStatus>("/system/backup-status"),
  sellingRules: () => apiRequest<{ max_discount_percent: number }>("/system/selling-rules"),
  audit: (params: { from_date?: string; to_date?: string; entity_type?: string; limit?: number; offset?: number } = {}) =>
    apiRequest<AuditEntry[]>("/audit", { params }),
};
