import { FormEvent, useEffect, useState } from "react";
import { Database, Download } from "lucide-react";
import {
  AppSettings,
  backupApi,
  BackupItem,
  downloadExportFile,
  settingsApi,
} from "../lib/api";

export function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [exporting, setExporting] = useState<string | null>(null);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [backingUp, setBackingUp] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  useEffect(() => {
    settingsApi
      .get()
      .then((data) => {
        setSettings(data);
        setTimezone(data.timezone);
      })
      .catch(() => setError("Failed to load settings."));

    backupApi
      .list()
      .then((res) => setBackups(res.backups))
      .catch(() => setBackups([]));
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const updated = await settingsApi.update({
        ...settings,
        timezone,
      });
      setSettings(updated);
      setMessage("Settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDownload(key: string, path: string, fallback: string) {
    setExporting(key);
    setExportMsg(null);
    setExportErr(null);
    try {
      await downloadExportFile(path, fallback);
      setExportMsg(`Downloaded ${fallback}.`);
    } catch (err) {
      setExportErr(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(null);
    }
  }

  async function handleCreateBackup() {
    setBackingUp(true);
    setBackupMsg(null);
    setExportErr(null);
    try {
      const created = await backupApi.create();
      setBackupMsg(`Created backup: ${created.filename} (${Math.round(created.size_bytes / 1024)} KB)`);
      const list = await backupApi.list();
      setBackups(list.backups);
    } catch (err) {
      setExportErr(err instanceof Error ? err.message : "Backup failed.");
    } finally {
      setBackingUp(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-medium tracking-tight text-[#1A1918]">
          Settings
        </h1>
        <p className="text-sm text-[#6B6963] mt-1">
          Configure timezone, service catalog, data exports, and SQLite backups.
        </p>
      </div>

      {!settings && !error && (
        <div className="bg-white border border-[#E6E4DD] rounded-2xl p-6 text-sm text-[#6B6963]">
          Loading settings...
        </div>
      )}

      {error && (
        <div className="bg-[#FDF2F0] border border-[#F3D0CA] rounded-2xl p-4 text-sm text-[#B43C2E]">
          {error}
        </div>
      )}

      {settings && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#E6E4DD] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(20,20,19,0.03)]"
        >
          <div>
            <label htmlFor="timezone" className="block text-xs font-medium text-[#4A4843] mb-1.5">
              Timezone (IANA)
            </label>
            <input
              id="timezone"
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full max-w-sm px-3.5 py-2 text-sm bg-[#FAF9F5] border border-[#DFDDD4] rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#D97757]/25 focus:border-[#D97757]"
            />
            <p className="text-xs text-[#6B6963] mt-1">Default: Asia/Kolkata</p>
          </div>

          <div>
            <h2 className="text-xs font-medium text-[#4A4843] mb-2">Service Catalog</h2>
            <ul className="divide-y divide-[#EFECE6] border border-[#E6E4DD] rounded-xl overflow-hidden">
              {settings.service_catalog.map((item) => (
                <li key={item.name} className="px-4 py-3 bg-[#FAF9F5]/40">
                  <div className="text-sm font-medium text-[#1A1918]">{item.name}</div>
                  <div className="text-xs text-[#6B6963] mt-0.5">{item.description}</div>
                </li>
              ))}
            </ul>
          </div>

          {message && <p className="text-xs text-[#2F6F4E] font-medium">{message}</p>}

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#D97757] hover:bg-[#C6613F] disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors cursor-pointer"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </form>
      )}

      {/* Export & Backup */}
      <div className="bg-white border border-[#E6E4DD] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(20,20,19,0.03)]">
        <div>
          <h2 className="text-base font-semibold text-[#1A1918]">Data Export &amp; SQLite Backup</h2>
          <p className="text-xs text-[#6B6963] mt-0.5">
            Exports include archived contacts and AI records, excluding all secrets and credentials.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleDownload("json", "/export", "amplify_export.json")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1A1918] hover:bg-[#32302E] disabled:opacity-50 text-white rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting === "json" ? "Exporting..." : "Full JSON Export"}
          </button>

          {(
            [
              ["contacts", "Contacts CSV"],
              ["interactions", "Interactions CSV"],
              ["follow_ups", "Follow-ups CSV"],
              ["tasks", "Tasks CSV"],
            ] as const
          ).map(([entity, label]) => (
            <button
              key={entity}
              type="button"
              disabled={exporting !== null}
              onClick={() =>
                handleDownload(entity, `/export/csv/${entity}`, `amplify_${entity}.csv`)
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#DFDDD4] bg-white hover:bg-[#F4F3EE] disabled:opacity-50 text-[#1A1918] rounded-xl cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting === entity ? "Exporting..." : label}
            </button>
          ))}
        </div>

        {exportMsg && <p className="text-xs text-[#2F6F4E] font-medium">{exportMsg}</p>}
        {exportErr && <p className="text-xs text-[#B43C2E]">{exportErr}</p>}

        <div className="pt-4 border-t border-[#EFECE6] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-sm font-medium text-[#1A1918]">Consistent SQLite Online Backup</h3>
              <p className="text-xs text-[#6B6963]">
                Uses SQLite&apos;s online backup API. See docs/BACKUP_AND_RESTORE.md for restore steps.
              </p>
            </div>
            <button
              type="button"
              disabled={backingUp}
              onClick={handleCreateBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DFDDD4] bg-white hover:bg-[#F4F3EE] disabled:opacity-50 text-[#1A1918] rounded-xl cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              {backingUp ? "Creating backup..." : "Create SQLite Backup"}
            </button>
          </div>

          {backupMsg && <p className="text-xs text-[#2F6F4E] font-medium">{backupMsg}</p>}

          {backups.length > 0 && (
            <ul className="divide-y divide-[#EFECE6] border border-[#E6E4DD] rounded-xl text-xs overflow-hidden">
              {backups.slice(0, 5).map((b) => (
                <li key={b.filename} className="px-3.5 py-2.5 flex items-center justify-between bg-[#FAF9F5]/40">
                  <span className="font-mono text-[#1A1918]">{b.filename}</span>
                  <span className="text-[#6B6963]">
                    {Math.round(b.size_bytes / 1024)} KB · {new Date(b.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
