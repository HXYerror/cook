import { useState } from 'react';
import { App, Button, Modal, Pagination } from 'antd';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '~/store/store';
import * as api from '~/store/api/apiSlice';
import { Cover, Editor, Hero, Panel, State, useTask } from '~/ui';
import { useDeleteMenu } from './MenuDetail';

type Kind = 'menus' | 'orders';
const label = (kind: Kind) => kind === 'menus' ? '菜谱' : '点单';
export function CollectionList({ kind }: { kind: Kind }) {
  const [page, setPage] = useState(1);
  const deleteMenu = useDeleteMenu();
  const menus = api.useGetMenusQuery({ page, limit: 12 }, { skip: kind !== 'menus' });
  const orders = api.useGetOrdersQuery({ page, limit: 12 }, { skip: kind !== 'orders' });
  const result = kind === 'menus' ? menus : orders;
  return <><Hero title={'我的' + label(kind)} text={kind === 'menus' ? '把常搭配的菜收在一起，也可以邀请家人协作。' : '把想吃的菜凑成一单，安排到厨房日历。'} action={<Link to={'/' + kind + '/create'}><Button type="primary">新建{label(kind)}</Button></Link>} />
    <State loading={result.isLoading} error={result.error} empty={!result.data?.data.length ? '还没有' + label(kind) : undefined} />
    <div className="cards">{result.data?.data.map(item => {
      const path = '/' + kind + '/' + item.id;
      const summary = <><span className="eyebrow">{item.isOwner ? '我的' : '与我共享'} · {item.dishCount} 道菜</span><h2>{item.name}</h2><p>{item.description || '查看清单'}</p></>;
      if (kind !== 'menus' || !item.isOwner) return <Link className="glass tile" key={item.id} to={path}>{summary}</Link>;
      return <article className="glass tile stack" key={item.id}><Link to={path}>{summary}</Link><div className="actions">
        <Link className="ant-btn ant-btn-default ant-btn-sm" to={path + '/edit'}>编辑</Link>
        <Button size="small" danger onClick={() => deleteMenu(item, () => { if (page > 1 && result.data?.data.length === 1) setPage(page - 1); })}>删除</Button>
      </div></article>;
    })}</div>
    {Boolean(result.data?.meta.totalItems) && <Pagination current={page} total={result.data?.meta.totalItems} pageSize={12} showSizeChanger={false} onChange={setPage} />}</>;
}
function useCollection(kind: Kind, id: string) {
  const menus = api.useGetMenuByIdQuery(id, { skip: kind !== 'menus' || !id });
  const orders = api.useGetOrderByIdQuery(id, { skip: kind !== 'orders' || !id });
  return kind === 'menus' ? menus : orders;
}
export function CollectionEditor({ kind }: { kind: Kind }) {
  const { id = '' } = useParams(); const result = useCollection(kind, id); const item = result.data;
  const nav = useNavigate(); const task = useTask(); const user = useSelector((state: RootState) => state.auth.user);
  const { message } = App.useApp();
  const [createMenu] = api.useCreateMenuMutation(), [updateMenu] = api.useUpdateMenuMutation(), [createOrder] = api.useCreateOrderMutation(), [updateOrder] = api.useUpdateOrderMutation();
  if (id && !item) return <State loading={result.isLoading} error={result.error} />;
  if (item && ('owner' in item ? item.owner : item.creator).id !== user?.id && !item.collaborators?.some(collab => collab.user.id === user?.id && collab.permission === 'EDIT')) return <State error={new Error('没有编辑权限')} />;
  const cancelPath = id ? '/menus/' + id : '/menus';
  return <><Hero title={(id ? '编辑' : '新建') + label(kind)} action={kind === 'menus' && <Link className="ant-btn ant-btn-default" to="/menus">返回菜谱列表</Link>} /><Panel><Editor key={id || kind} task={task} text={kind === 'menus' ? (id ? '更新菜谱' : '创建菜谱') : undefined} onSubmit={async form => {
    const data = { name: String(form.get('name')).trim(), description: String(form.get('description')).trim() };
    if (!data.name) throw new Error('名称不能为空');
    const saved = kind === 'menus' ? (id ? await updateMenu({ id, data }).unwrap() : await createMenu(data).unwrap()) : (id ? await updateOrder({ id, data }).unwrap() : await createOrder(data).unwrap());
    if (kind === 'menus') message.success(id ? '菜谱已更新' : '菜谱已创建，可以添加菜品了');
    nav('/' + kind + '/' + saved.id);
  }}><label>{kind === 'menus' ? '菜谱名称' : '名称'}<input name="name" required maxLength={100} defaultValue={item?.name} /></label><label>{kind === 'menus' ? '菜谱描述' : '说明'}<textarea name="description" defaultValue={item?.description} maxLength={1000} /></label>{kind === 'menus' && <div><Link className="ant-btn ant-btn-default" to={cancelPath}>取消</Link></div>}</Editor></Panel></>;
}
export function OrderDetail() {
  const kind = 'orders';
  const { id = '' } = useParams(); const result = api.useGetOrderByIdQuery(id); const item = result.data;
  const { user } = useSelector((state: RootState) => state.auth); const nav = useNavigate();
  const task = useTask(); const dishTask = useTask(); const [add, setAdd] = useState(false); const [share, setShare] = useState(false); const [dishPage, setDishPage] = useState(1);
  const candidates = api.useGetDishesQuery({ page: dishPage, limit: 30 }, { skip: !add });
  const [deleteOrder] = api.useDeleteOrderMutation(), [manageOrder] = api.useManageOrderDishesMutation(), [shareOrder] = api.useShareOrderMutation();
  if (!item) return <State loading={result.isLoading} error={result.error} />;
  const ownerId = item.creator.id;
  const owner = ownerId === user?.id; const edit = owner || item.collaborators?.some(collab => collab.user.id === user?.id && collab.permission === 'EDIT');
  const path = '/' + kind + '/' + id;
  const manage = async (data: api.MenuDishesRequest) => manageOrder({ id, data }).unwrap();
  return <><Hero title={item.name} text={item.description} action={<div className="actions">{edit && <Link to={path + '/edit'}><Button>编辑</Button></Link>}{owner && <><Button onClick={() => setShare(true)}>分享</Button><Button danger onClick={() => Modal.confirm({ title: '删除这个' + label(kind) + '？', onOk: async () => { await deleteOrder(id).unwrap(); nav('/' + kind); } })}>删除</Button></>}</div>} />
    <Panel title="菜品清单">{edit && <Button onClick={() => { setDishPage(1); setAdd(true); }}>加入菜品</Button>}{dishTask.error && <State error={dishTask.error} />}{!item.dishes.length && <p className="muted">清单还是空的</p>}{item.dishes.map(dish => <div className="between line" key={dish.id}><Link to={'/dishes/' + dish.id}>{dish.name}</Link>{edit && <Button size="small" onClick={() => void dishTask.run(() => manage({ remove: [dish.id] }))}>移除</Button>}</div>)}</Panel>
    <Panel title="协作者">{item.collaborators?.length ? item.collaborators.map(collab => <p key={collab.user.id}>{collab.user.username} · {collab.permission === 'EDIT' ? '可编辑' : '仅查看'}</p>) : <p className="muted">暂无协作者</p>}</Panel>
    <Modal title="加入我的菜品" open={add} footer={null} onCancel={() => setAdd(false)} destroyOnHidden><State loading={candidates.isLoading} error={candidates.error} /><Editor task={dishTask} onSubmit={async form => { const add = form.getAll('dish').map(String); if (!add.length) throw new Error('请选择菜品'); await manage({ add }); setAdd(false); }}>
      {candidates.data?.data.filter(dish => !item.dishes.some(existing => existing.id === dish.id)).map(dish => <label className="checkbox" key={dish.id}><input type="checkbox" name="dish" value={dish.id} />{dish.name}</label>)}
      <Pagination current={dishPage} total={candidates.data?.meta.totalItems || 0} pageSize={30} hideOnSinglePage showSizeChanger={false} onChange={setDishPage} />
    </Editor></Modal>
    <Modal title={'分享' + label(kind)} open={share} footer={null} onCancel={() => setShare(false)} destroyOnHidden>
      <Editor task={task} text="保存分享权限" onSubmit={async form => { const email = String(form.get('email')).trim(); const permission = form.get('permission') === 'EDIT' ? 'EDIT' : 'VIEW'; await shareOrder({ id, data: { targetUserEmail: email, permission } }).unwrap(); setShare(false); }}><label>对方的账号邮箱<input name="email" type="email" required /></label><label>访问权限<select name="permission"><option value="VIEW">仅查看</option><option value="EDIT">可编辑</option></select></label></Editor>
    </Modal></>;
}
export function PublicMenu() {
  const { token = '' } = useParams(); const { data, isLoading, error } = api.usePublicMenuQuery(token);
  return <main className="public-view">{data ? <><Hero title={data.name} text={data.description} eyebrow="COOK / 分享的菜谱" />{data.dishes.map(dish => <Panel key={dish.id} title={dish.name}>{dish.coverImageUrl && <Cover url={dish.coverImageUrl} name={dish.name} />}<p>{dish.description}</p><SharedMethods dish={dish} /></Panel>)}</> : <State loading={isLoading} error={error} />}</main>;
}
import { SharedMethods } from '~/components/DishMethods';
