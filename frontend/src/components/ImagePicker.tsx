import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Alert, Button, Progress } from 'antd';
import { CameraOutlined, PictureOutlined } from '@ant-design/icons';
import { useSelector } from 'react-redux';
import type { RootState } from '~/store/store';
import { Cover, errorText } from '~/ui';

const MAX_UPLOAD = 5 * 1024 * 1024;
const supported = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const accept = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif';

async function preparePhoto(file: File) {
  if (!file.size) throw new Error('照片是空文件，请重新选择');
  const heic = /\.(heic|heif)$/i.test(file.name) || /^image\/(heic|heif)(-sequence)?$/i.test(file.type);
  const knownType = supported.has(file.type);
  if (!knownType && !heic && (file.type || !/\.(jpe?g|png|webp|gif)$/i.test(file.name))) throw new Error('请选择 JPEG、PNG、WebP、GIF 或 HEIC/HEIF 照片');
  if (!heic && file.size <= MAX_UPLOAD) return file;
  if (file.type === 'image/gif' || /\.gif$/i.test(file.name)) throw new Error('GIF 超过 5 MiB，请选择较小的动图');
  if (file.size > 50 * 1024 * 1024) throw new Error('原图超过 50 MiB，请选择较小的照片');

  const src = URL.createObjectURL(file);
  const image = new window.Image();
  try {
    image.src = src;
    try { await image.decode(); }
    catch { throw new Error(heic ? '当前浏览器无法读取这张 HEIC/HEIF，请在手机中转为 JPEG 后再上传' : '无法读取这张照片，请重新选择'); }
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('当前浏览器无法压缩照片，请选择 5 MiB 以内的照片');
    for (const extent of [2048, 1440, 1024]) {
      const ratio = Math.min(1, extent / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .85));
      if (result?.size && result.size <= MAX_UPLOAD) return new File([result], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' });
    }
    throw new Error('照片压缩后仍超过 5 MiB，请选择较小的照片');
  } finally { URL.revokeObjectURL(src); }
}

function sendPhoto(request: XMLHttpRequest, file: File, token: string, onProgress: (progress: number) => void) {
  return new Promise<string>((resolve, reject) => {
    request.open('POST', '/api/v1/uploads/image');
    request.setRequestHeader('Authorization', 'Bearer ' + token);
    request.responseType = 'json';
    request.timeout = 60000;
    request.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
    request.onload = () => {
      const result = request.response;
      if (request.status >= 200 && request.status < 300 && typeof result?.url === 'string') resolve(result.url);
      else reject(new Error(result?.message ? errorText({ data: result }) : '照片上传失败，请重试'));
    };
    request.onerror = () => reject(new Error('网络连接中断，请重试'));
    request.ontimeout = () => reject(new Error('上传超时，请重试'));
    request.onabort = () => reject(new Error('上传已取消'));
    const body = new FormData();
    body.append('file', file);
    request.send(body);
  });
}

export function ImagePicker({ value, onChange, onBusy }: { value?: string | null; onChange: (value: string | null) => void; onBusy?: (busy: boolean) => void }) {
  const token = useSelector((state: RootState) => state.auth.token);
  const album = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const [phase, setPhase] = useState<'idle' | 'preparing' | 'uploading' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<File>();
  const busy = phase === 'preparing' || phase === 'uploading';

  useEffect(() => () => active.current?.abort(), []);

  async function upload(file: File) {
    if (active.current || !token) return;
    const job = new AbortController();
    active.current = job;
    setError(''); setRetry(undefined); setProgress(0); setPhase('preparing'); onBusy?.(true);
    try {
      const prepared = await preparePhoto(file);
      if (job.signal.aborted) return;
      setPhase('uploading');
      const request = new XMLHttpRequest();
      job.signal.addEventListener('abort', () => request.abort(), { once: true });
      try {
        const url = await sendPhoto(request, prepared, token, setProgress);
        if (!job.signal.aborted) { onChange(url); setPhase('done'); }
      } catch (failure) {
        if (!job.signal.aborted) setRetry(prepared);
        throw failure;
      }
    } catch (failure) {
      if (!job.signal.aborted) { setError(errorText(failure)); setPhase('idle'); }
    } finally {
      active.current = null;
      if (!job.signal.aborted) onBusy?.(false);
    }
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (file) void upload(file);
  }

  return <fieldset className="photo-picker">
    <legend>照片 <span className="muted">选填</span></legend>
    {value && <Cover preview url={value} name="已上传的照片" />}
    <div className="photo-controls">
      <input ref={album} type="file" accept={accept} aria-label="从相册选择照片" hidden disabled={busy} onChange={choose} />
      <input ref={camera} type="file" accept="image/*" capture="environment" aria-label="用相机拍照" hidden disabled={busy} onChange={choose} />
      <Button icon={<PictureOutlined />} onClick={() => album.current?.click()} disabled={busy}>{value ? '更换照片' : '选择照片'}</Button>
      <Button className="photo-camera" icon={<CameraOutlined />} onClick={() => camera.current?.click()} disabled={busy}>拍照</Button>
      {value && <Button type="text" danger disabled={busy} onClick={() => { onChange(null); setPhase('idle'); setRetry(undefined); setError(''); }}>移除照片</Button>}
    </div>
    <p className="photo-help">支持 JPEG、PNG、WebP、GIF；大图会尝试压缩至 5 MiB 以内。</p>
    <div aria-live="polite" className="photo-status">{phase === 'preparing' ? '正在处理照片…' : phase === 'uploading' ? (progress === 100 ? '正在保存到图片存储…' : '正在上传照片…') : phase === 'done' ? '照片已上传' : ''}</div>
    {phase === 'uploading' && <Progress percent={progress} size="small" showInfo={false} />}
    {error && <Alert type="error" showIcon message={error} action={retry && <Button size="small" onClick={() => void upload(retry)}>重试</Button>} />}
  </fieldset>;
}
