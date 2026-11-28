// Differences between the claude.ai page and the installable phone build.
declare const __STANDALONE__: boolean;
export const STANDALONE = __STANDALONE__;
// Android only allows notifications through the service worker.
export const showSystemNotice = (title: string, body: string, tag = '') => {
  const viaWorker = () => navigator.serviceWorker?.ready.then(r => r.showNotification(title, { body, tag, icon: 'sunset-192.png' })).catch(() => {});
  if (STANDALONE && navigator.serviceWorker) { void viaWorker(); return; }
  try { new Notification(title, { body, tag }); } catch { /* the in-app notice is already shown */ }
};
// Ask the phone not to clear saved records when storage runs low.
if (STANDALONE) void navigator.storage?.persist?.().catch(() => {});
export const fileDownloads = !__STANDALONE__ ? null : { save: async ({ filename, data }: { filename: string; data: string | Blob }) => {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
  const link = document.createElement('a'); link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
} };
