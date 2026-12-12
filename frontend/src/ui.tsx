import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, Alert, Empty, Image, Spin } from 'antd';
import { PictureOutlined } from '@ant-design/icons';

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
export function Hero({ title, text, action, eyebrow, art }: { title: string; text?: string; action?: ReactNode; eyebrow?: string; art?: ReactNode }) {
  return <section className={art ? 'hero glass hero-feature' : 'hero glass'}><div><span className="eyebrow">{eyebrow || 'HOME KITCHEN / 家庭厨房'}</span><h1>{title}</h1>{text && <p>{text}</p>}</div>{action}{art}</section>;
}
export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return <section className="glass panel">{title && <h2>{title}</h2>}{children}</section>;
}
export function Cover({ url, name, preview }: { url?: string | null; name?: string; preview?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const safe = url && (/^\/api\/v1\/uploads\/image\//.test(url) || /^\/uploads\/images\//.test(url));
  return <div className="cover">{safe && url !== failedUrl ? (preview ? <Image width="100%" height="100%" src={url} alt={name || ''} onError={() => setFailedUrl(url)} /> : <img src={url} alt={name || ''} loading="lazy" onError={() => setFailedUrl(url)} />) : <PictureOutlined aria-hidden="true" />}</div>;
}
export function Editor({ children, onSubmit, task, text = '保存', disabled }: { children: ReactNode; text?: string; disabled?: boolean; onSubmit: (data: FormData) => Promise<unknown>; task: ReturnType<typeof useTask> }) {
  return <form className="stack" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); if (disabled || task.busy) return; const data = new FormData(event.currentTarget); void task.run(() => onSubmit(data)); }}>
    {children}{task.error && <Alert type="error" message={task.error} />}<Button type="primary" htmlType="submit" aria-label={text} loading={task.busy} disabled={disabled || task.busy}>{text}</Button>
  </form>;
}
