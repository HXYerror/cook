import { useState } from 'react';
import { Button, Modal, Pagination } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '~/store/store';
import * as api from '~/store/api/apiSlice';
import { dayKey, Editor, errorText, Hero, Panel, State, useTask } from '~/ui';

export default function Calendar() {
  const [month, setMonth] = useState(() => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), 1); });
  const [selected, setSelected] = useState(() => dayKey(new Date()));
  const [mode, setMode] = useState<'dish' | 'order' | 'mark' | 'move' | 'share' | null>(null);
  const [shared, setShared] = useState('');
  const [entryId, setEntryId] = useState(''); const [page, setPage] = useState(1);
  const { user, token } = useSelector((state: RootState) => state.auth); const task = useTask(); const edit = useTask();
  const sunday = user?.settings?.weekStart === 'sunday';
  const year = month.getFullYear(), monthIndex = month.getMonth();
  const start = new Date(year, monthIndex, 1 - ((month.getDay() + (sunday ? 0 : 6)) % 7));
  const dates = Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
  const calendar = api.useGetCalendarQuery({ startDate: dayKey(dates[0]), endDate: dayKey(dates[41]), owner: shared });
  const shares = api.useCalendarSharesQuery();
  async function share(action: string, body?: { email: string }) {
    const response = await fetch('/api/v1/calendar/shares' + action, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) });
    if (!response.ok) throw new Error(errorText({ data: await response.json() }));
    await shares.refetch();
  }
  const day = calendar.currentData?.[selected];
  const dishes = api.useGetDishesQuery({ page, limit: 20 }, { skip: mode !== 'dish' });
  const orders = api.useGetOrdersQuery({ page, limit: 20 }, { skip: mode !== 'order' });
  const [entry] = api.useManageCalendarEntryMutation(), [mark] = api.useManageCalendarMarkMutation(), [unmark] = api.useDeleteCalendarMarkMutation();
  const jump = (increment: number) => { const date = new Date(year, monthIndex + increment, 1); setMonth(date); setSelected(dayKey(date)); };
  async function move(id: string, date: string) {
    const response = await fetch('/api/v1/calendar/' + encodeURIComponent(id) + '/update', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ date }) });
    if (!response.ok) throw new Error(errorText({ data: await response.json() }));
    setMonth(new Date(Number(date.slice(0,4)), Number(date.slice(5,7)) - 1, 1)); setSelected(date); await calendar.refetch();
  }
  const addList = mode === 'dish' ? dishes : orders;
  return <><Hero title="厨房日历" text="用菜品和点单安排家里的每一餐。" eyebrow="04 / MEAL PLAN" action={<Button onClick={() => setMode('share')}>共享日历</Button>} />
  <label>查看日历<select aria-label="查看日历" value={shared} onChange={event => setShared(event.target.value)}><option value="">我的日历</option>{shares.data?.received.map(person => <option key={person.id} value={person.id}>{person.username}（只读）</option>)}</select></label>
  <div className="calendar-layout"><Panel><div className="between"><Button aria-label="上个月" icon={<LeftOutlined />} onClick={() => jump(-1)} /><h2>{year} 年 {monthIndex + 1} 月</h2><Button aria-label="下个月" icon={<RightOutlined />} onClick={() => jump(1)} /></div>
  <State loading={calendar.isLoading} error={calendar.error || task.error} /><div className="calendar-grid">{(sunday ? '日一二三四五六' : '一二三四五六日').split('').map(name => <span className="weekday" key={name}>{name}</span>)}{dates.map(date => { const key = dayKey(date); const data = calendar.currentData?.[key]; const count = (data?.dishes.length || 0) + (data?.orders.length || 0); return <button key={key} type="button" className={['day', key === selected && 'selected', date.getMonth() !== monthIndex && 'outside'].filter(Boolean).join(' ')} aria-label={key} aria-pressed={key === selected} onClick={() => setSelected(key)} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData('application/x-cook-entry'); if (id && !shared) void task.run(() => move(id, key)); }}><strong>{date.getDate()}</strong><span>{data?.marks[0]?.emoji}{count > 0 && <span className="day-count">{count}</span>}</span></button>; })}</div></Panel>
  <Panel title={selected}>{!shared && <div className="actions"><Button onClick={() => {setPage(1); setMode('dish');}}>加菜品</Button><Button onClick={() => {setPage(1); setMode('order');}}>加点单</Button><Button onClick={() => setMode('mark')}>标记</Button></div>}
    {!day?.dishes.length && !day?.orders.length && <p className="muted">这天还没有安排。</p>}
    {[...(day?.dishes || []).map(item => ({ ...item, type: 'dishes' })), ...(day?.orders || []).map(item => ({ ...item, type: 'orders' }))].map(item => <article className="line" key={item.entryId} draggable={!shared} onDragStart={event => event.dataTransfer.setData('application/x-cook-entry', item.entryId)}>{shared ? <span>{item.name}</span> : <Link to={'/' + item.type + '/' + item.id}>{item.name}</Link>}{!shared && <div className="actions"><Button size="small" onClick={() => { setEntryId(item.entryId); setMode('move'); }}>改期</Button><Button size="small" onClick={() => void task.run(() => entry({ action: 'REMOVE', entryId: item.entryId }).unwrap())}>移除</Button></div>}</article>)}
    {day?.marks.map(item => <div className="between line" key={item.id}><span>{item.emoji}</span>{!shared && <Button size="small" onClick={() => void task.run(() => unmark(item.id).unwrap())}>去掉标记</Button>}</div>)}</Panel></div>
  <Modal title="共享我的日历" open={mode === 'share'} footer={null} onCancel={() => setMode(null)} destroyOnHidden><Editor task={edit} text="授予查看权限" onSubmit={async form => { await share('', { email: String(form.get('email')).trim() }); }}><label>对方邮箱<input type="email" name="email" required /></label></Editor>{shares.data?.given.map(person => <div className="between line" key={person.id}>{person.username}<Button onClick={() => void edit.run(() => share('/' + person.id + '/revoke'))}>取消共享</Button></div>)}</Modal>
  <Modal title={mode === 'move' ? '改期' : mode === 'mark' ? '添加标记' : '加入日历'} open={Boolean(mode && mode !== 'share')} onCancel={() => setMode(null)} footer={null} destroyOnHidden><Editor key={mode} task={edit} onSubmit={async form => {
    if (mode === 'move') await move(entryId, String(form.get('date')));
    else if (mode === 'mark') await mark({ date: selected, emoji: String(form.get('emoji')).trim() }).unwrap();
    else { const id = String(form.get('item') || ''); if (!id) throw new Error('请选择项目'); await entry({ date: selected, action: 'ADD', ...(mode === 'dish' ? { dishId: id } : { orderId: id }) }).unwrap(); }
    setMode(null);
  }}>{mode === 'move' ? <label>新日期<input type="date" name="date" defaultValue={selected} required /></label> : mode === 'mark' ? <label>标记<input name="emoji" placeholder="例如：🎂" required maxLength={16} defaultValue={day?.marks[0]?.emoji} /></label> : <><State loading={addList.isLoading} error={addList.error} /><label>选择{mode === 'dish' ? '菜品' : '点单'}<select key={page} name="item" required><option value="">请选择</option>{addList.data?.data.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><Pagination current={page} pageSize={20} hideOnSinglePage total={addList.data?.meta.totalItems || 0} onChange={setPage} /></>}</Editor></Modal></>;
}
