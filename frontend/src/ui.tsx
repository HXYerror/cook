import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, Alert, Empty, Spin, message } from 'antd';
import { PictureOutlined } from '@ant-design/icons';
import { useSelector } from 'react-redux';
import type { RootState } from '~/store/store';

export const dayKey = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
export function errorText(error: unknown) {
  const data = (error as { data?: { message?: string | string[] }; message?: string })?.data?.message;
  return Array.isArray(data) ? data.join('；') : data || (error instanceof Error ? error.message : '操作未完成，请稍后重试');
}
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(task: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await task(); } catch (failure) { setError(errorText(failure)); } finally { setBusy(false); }
  }
  return { busy, error, run };
}
export function State({ loading, error, empty }: { loading?: boolean; error?: unknown; empty?: string }) {
  if (loading) return <div className="center"><Spin /></div>;
  if (error) return <Alert type="error" showIcon message={errorText(error)} />;
  return empty ? <div className="glass center"><Empty description={empty} /></div> : null;
}
export function Hero({ title, text, action, eyebrow }: { title: string; text?: string; action?: ReactNode; eyebrow?: string }) {
  return <section className="hero glass"><div><span className="eyebrow">{eyebrow || 'HOME KITCHEN / 家庭厨房'}</span><h1>{title}</h1>{text && <p>{text}</p>}</div>{action}</section>;
}
export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return <section className="glass panel">{title && <h2>{title}</h2>}{children}</section>;
}
export function Cover({ url, name }: { url?: string | null; name?: string }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const safe = url && (/^\/api\/v1\/uploads\/image\//.test(url) || /^\/uploads\/images\//.test(url));
  return <div className="cover">{safe && url !== failedUrl ? <img src={url} alt={name || ''} loading="lazy" onError={() => setFailedUrl(url)} /> : <PictureOutlined aria-hidden="true" />}</div>;
}
export function ImagePicker({ value, onChange, onBusy }: { value?: string | null; onChange: (value: string | null) => void; onBusy?: (busy: boolean) => void }) {
  const token = useSelector((state: RootState) => state.auth.token);
  const task = useTask();
  return <div className="stack"><label>照片（JPEG / PNG / WebP / GIF，最大 5 MiB）<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={task.busy} onChange={(event) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    onBusy?.(true);
    void task.run(async () => {
      try {
        if (file.size > 5 * 1024 * 1024) throw new Error('图片超过 5 MiB');
        const body = new FormData(); body.append('file', file);
        const response = await fetch('/api/v1/uploads/image', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body });
        if (!response.ok) throw new Error(errorText({ data: await response.json().catch(() => undefined) }));
        onChange((await response.json()).url);
      } finally { onBusy?.(false); }
    });
  }} /></label>{task.busy && <Spin />}{task.error && <Alert type="error" message={task.error} />}{value && <><Cover url={value} /><Button onClick={() => onChange(null)}>移除照片</Button></>}</div>;
}
export function Editor({ children, onSubmit, task, text = '保存', disabled }: { children: ReactNode; text?: string; disabled?: boolean; onSubmit: (data: FormData) => Promise<unknown>; task: ReturnType<typeof useTask> }) {
  return <form className="stack" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const data = new FormData(event.currentTarget); void task.run(() => onSubmit(data)); }}>
    {children}{task.error && <Alert type="error" message={task.error} />}<Button type="primary" htmlType="submit" loading={task.busy} disabled={disabled}>{text}</Button>
  </form>;
}
export async function copyLink(url: string) {
  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); message.success('链接已复制'); }
  else window.prompt('复制这个链接', url);
}
