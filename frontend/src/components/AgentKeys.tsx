import { Alert, Button, Popconfirm } from 'antd';
import { useEffect, useState } from 'react';
import { Editor, Panel, State, errorText, useTask } from '~/ui';

type AgentKey = { id: string; name: string; prefix: string; scope: 'READ_ONLY' | 'READ_WRITE'; expiresAt: string };

async function request<T>(token: string, method = 'GET', path = '', body?: object): Promise<T> {
  const response = await fetch('/api/v1/auth/agent-keys' + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json();
  if (!response.ok) throw new Error(errorText({ data: result }));
  return result;
}

export function AgentKeys({ token }: { token: string }) {
  const task = useTask();
  const revokeTask = useTask();
  const [keys, setKeys] = useState<AgentKey[]>();
  const [loadError, setLoadError] = useState<unknown>();
  const [secret, setSecret] = useState('');
  useEffect(() => {
    let active = true;
    void request<AgentKey[]>(token).then(
      result => { if (active) setKeys(result); },
      failure => { if (active) setLoadError(failure); },
    );
    return () => { active = false; };
  }, [token]);

  return <Panel title="Agent API Key">
    <p className="muted">让 Agent 代你访问菜谱等数据。用请求头 <code>X-API-Key</code> 调用本站的 <code>/api/v1</code> 接口。</p>
    <State loading={!keys && !loadError} error={loadError} empty={keys?.length === 0 ? '还没有创建密钥' : undefined} />
    {keys?.map(key => <div className="agent-key-row" key={key.id}>
      <div><strong>{key.name}</strong><p className="muted"><code>{key.prefix}…</code> · {key.scope === 'READ_ONLY' ? '只读' : '读写'} · {new Date(key.expiresAt).toLocaleDateString()} 到期</p></div>
      <Popconfirm title="撤销后，使用这把密钥的 Agent 会立即失去访问权限。" okText="确认撤销" cancelText="取消" onConfirm={() => revokeTask.run(async () => {
        await request(token, 'DELETE', '/' + key.id);
        setKeys(previous => previous?.filter(item => item.id !== key.id));
      })}><Button danger disabled={revokeTask.busy}>撤销 {key.name}</Button></Popconfirm>
    </div>)}
    {revokeTask.error && <Alert type="error" message={revokeTask.error} />}
    <Editor task={task} text="创建密钥" disabled={!keys || !!secret} onSubmit={async data => {
      const { key, ...metadata } = await request<AgentKey & { key: string }>(token, 'POST', '', {
        name: String(data.get('name')), scope: data.get('scope'), expiresInDays: Number(data.get('expiresInDays')),
      });
      setSecret(key);
      setKeys(previous => [metadata, ...(previous || [])]);
    }}>
      <label>密钥名称<input name="name" placeholder="例如：每周菜单助手" maxLength={80} required /></label>
      <label>密钥权限<select name="scope" defaultValue="READ_ONLY"><option value="READ_ONLY">只读</option><option value="READ_WRITE">读写（不能删除资源或管理共享）</option></select></label>
      <label>有效期<select name="expiresInDays" defaultValue="90"><option value="30">30 天</option><option value="90">90 天</option><option value="365">365 天</option></select></label>
    </Editor>
    {secret && <div className="agent-key-secret stack">
      <Alert type="warning" showIcon message="密钥原文只展示这一次，请复制到 Agent 的密钥配置。" />
      <label>新密钥原文<input readOnly value={secret} onFocus={event => event.currentTarget.select()} autoComplete="off" spellCheck={false} /></label>
      <Button onClick={() => setSecret('')}>已保存，关闭</Button>
    </div>}
  </Panel>;
}
