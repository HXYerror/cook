import { useState } from 'react';
import { Button } from 'antd';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { apiSlice, useLoginMutation, useRegisterMutation } from '~/store/api/apiSlice';
import { setCredentials, setUser } from '~/store/features/auth/authSlice';
import type { RootState } from '~/store/store';
import { Editor, Hero, Panel, errorText, useTask } from '~/ui';
import { AgentKeys } from '~/components/AgentKeys';

export function Account({ registration = false }: { registration?: boolean }) {
  const task = useTask(); const nav = useNavigate(); const loc = useLocation(); const dispatch = useDispatch();
  const [register] = useRegisterMutation(); const [login] = useLoginMutation();
  return <main className="auth"><section className="auth-story glass"><span className="eyebrow">COOK / 家庭厨房</span><h1>把好吃的，<br />留在家里。</h1><p>记录做过的菜，把家人想吃的安排进日历。</p><div className="auth-art" aria-hidden="true"><div /><div /><div /></div></section><Panel title={registration ? '创建账号' : '欢迎回来'}>
    <Editor task={task} text={registration ? '注册并登录' : '登录'} onSubmit={async data => {
      const email = String(data.get('email')).trim(); const password = String(data.get('password'));
      if (registration) await register({ email, password, username: String(data.get('username')).trim() }).unwrap();
      const result = await login({ email, password }).unwrap(); dispatch(apiSlice.util.resetApiState()); dispatch(setCredentials({ user: result.user, token: result.accessToken }));
      const from = loc.state?.from; nav(typeof from === 'string' && /^\/(?!\/)/.test(from) ? from : '/dishes', { replace: true });
    }}>
      {registration && <label>昵称<input name="username" autoComplete="nickname" required maxLength={50} /></label>}
      <label>邮箱<input name="email" type="email" required autoComplete="email" /></label>
      <label>密码<input name="password" type="password" required minLength={8} autoComplete={registration ? 'new-password' : 'current-password'} /></label>
    </Editor><p className="muted">{registration ? '已有账号？' : '还没有账号？'} <Link to={registration ? '/login' : '/register'}>{registration ? '返回登录' : '立即注册'}</Link></p>
  </Panel></main>;
}

export function Preferences({ settings = false }: { settings?: boolean }) {
  const task = useTask(); const dispatch = useDispatch(); const [saved, setSaved] = useState(false);
  const { user, token } = useSelector((state: RootState) => state.auth);
  if (!user) return null;
  return <><Hero title={settings ? '使用偏好' : '个人资料'} text={settings ? '调整厨房日历的显示方式。' : '管理你的昵称与登录邮箱。'} /><Panel><Editor key={settings ? 'settings' : 'profile'} task={task} onSubmit={async data => {
    setSaved(false); const body = settings ? { weekStart: data.get('weekStart') } : { username: String(data.get('username')).trim() };
    const response = await fetch('/api/v1/auth/' + (settings ? 'settings' : 'profile'), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
    const result = await response.json(); if (!response.ok) throw new Error(errorText({ data: result }));
    dispatch(setUser(result)); dispatch(apiSlice.util.invalidateTags(['User'])); setSaved(true);
  }}>
    {settings ? <label>一周从哪天开始<select name="weekStart" defaultValue={user.settings?.weekStart || 'monday'}><option value="monday">周一</option><option value="sunday">周日</option></select></label> : <><label>昵称<input name="username" required maxLength={50} defaultValue={user.username} /></label><label>登录邮箱<input value={user.email} readOnly /></label></>}
  </Editor>{saved && <p role="status">已保存</p>}<Link to={settings ? '/profile' : '/settings'}><Button type="link">{settings ? '个人资料' : '使用偏好'}</Button></Link></Panel>{!settings && token && <AgentKeys key={token} token={token} />}</>;
}
