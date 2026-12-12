import { Button, Popover } from 'antd';
import { AppstoreOutlined, BookOutlined, CalendarOutlined, BellOutlined, PlusOutlined, ShoppingOutlined, UserOutlined, TagsOutlined } from '@ant-design/icons';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { apiSlice, useGetNotificationsQuery, useMarkNotificationAsReadMutation } from '~/store/api/apiSlice';
import type { RootState } from '~/store/store';
import { logout } from '~/store/features/auth/authSlice';
import { useState } from 'react';
import { State, useTask } from '~/ui';

const links = [['dishes', '菜品', BookOutlined], ['menus', '菜谱', AppstoreOutlined], ['ingredients', '食材库', TagsOutlined], ['orders', '点单', ShoppingOutlined], ['calendar', '日历', CalendarOutlined]] as const;
export default function Shell() {
  const { user, token } = useSelector((state: RootState) => state.auth); const dispatch = useDispatch(); const nav = useNavigate();
  const notices = useGetNotificationsQuery(undefined, { pollingInterval: 60000 }); const [read] = useMarkNotificationAsReadMutation(); const task = useTask(); const [open, setOpen] = useState(false);
  return <div className="shell"><aside className="sidebar glass"><Link to="/dishes" className="brand"><div className="logo">食</div><div>自家厨房<small>COOK / HOME KITCHEN</small></div></Link><nav aria-label="主要导航">{links.map(([path, label, Icon]) => <NavLink key={path} to={'/' + path}><Icon /><span>{label}</span></NavLink>)}</nav><div className="sidebar-foot">好好吃饭，慢慢记录。</div></aside><div className="workspace">
    <header className="top glass"><Link to="/dishes" className="mobile-brand">自家厨房</Link><span className="top-label">我的厨房</span><div className="actions"><Link to="/dishes/create"><Button type="primary" icon={<PlusOutlined />}>新建菜品</Button></Link>
    <Popover trigger="click" open={open} onOpenChange={setOpen} placement="bottomRight" content={<div className="notices stack"><div className="between"><strong>通知</strong><Button size="small" disabled={!notices.data?.meta.unreadCount} onClick={() => void task.run(async () => { const response = await fetch('/api/v1/notifications/read-all', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }); if (!response.ok) throw new Error('标为已读失败'); await notices.refetch(); })}>全部已读</Button></div>
      <State loading={notices.isLoading} error={notices.error || task.error} empty={!notices.data?.data.length ? '暂时没有通知' : undefined} />{notices.data?.data.map(item => <button className="notice" key={item.id} onClick={() => void task.run(async () => { if (!item.isRead) await read(item.id).unwrap(); const id = item.relatedEntityId || item.payload?.orderId || item.payload?.menuId; if (id) nav('/' + (item.type === 'MENU_SHARED' ? 'menus' : 'orders') + '/' + id); setOpen(false); })}>{!item.isRead && <span className="dot" />}{item.message}</button>)}</div>}><Button aria-label="通知" icon={<BellOutlined />}>{notices.data?.meta.unreadCount || null}</Button></Popover>
    <Popover trigger="click" placement="bottomRight" content={<div className="stack"><Link to="/profile">个人资料</Link><Link to="/settings">使用偏好</Link><Button onClick={() => { dispatch(logout()); dispatch(apiSlice.util.resetApiState()); nav('/login', { replace: true }); }}>退出登录</Button></div>}><Button aria-label="账号" icon={<UserOutlined />}><span className="username">{user?.username}</span></Button></Popover></div></header>
    <main className="content"><Outlet /></main></div></div>;
}
