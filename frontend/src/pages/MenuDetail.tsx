import { useState } from 'react';
import { Alert, App, Button, Modal, Pagination, Tag } from 'antd';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '~/store/store';
import * as api from '~/store/api/apiSlice';
import { Cover, Editor, Hero, Panel, State, errorText, useTask } from '~/ui';

export function useDeleteMenu() {
  const { modal, message } = App.useApp();
  const [remove] = api.useDeleteMenuMutation();
  return (menu: { id: string; name: string }, afterDelete?: () => void) => modal.confirm({
    title: '删除菜谱？', content: '确定删除「' + menu.name + '」？菜品本身会保留。', okText: '删除菜谱', okButtonProps: { danger: true },
    onOk: async () => {
      try { await remove(menu.id).unwrap(); message.success('菜谱已删除'); afterDelete?.(); }
      catch (error) { message.error(errorText(error)); throw error; }
    },
  });
}

export default function MenuDetail() {
  const { id = '' } = useParams();
  const result = api.useGetMenuByIdQuery(id);
  const menu = result.currentData;
  return <>
    <div><Link className="ant-btn ant-btn-default" to="/menus">返回菜谱列表</Link></div>
    {menu ? <MenuDetailBody key={id} menu={menu} /> : <>
      <State loading={result.isFetching} error={result.error} />
      {result.isError && <div><Button onClick={() => void result.refetch()}>重试加载</Button></div>}
    </>}
  </>;
}

function MenuDetailBody({ menu }: { menu: api.Menu }) {
  const { user, token } = useSelector((state: RootState) => state.auth);
  const navigate = useNavigate();
  const { modal, message } = App.useApp();
  const deleteMenu = useDeleteMenu();
  const [adding, setAdding] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [manage, manageResult] = api.useManageMenuDishesMutation();
  const [share] = api.useShareMenuMutation();
  const shareTask = useTask();
  const linkTask = useTask();
  const [publicLink, setPublicLink] = useState('');
  const id = menu.id;
  const owner = menu.owner.id === user?.id;
  const canEdit = owner || menu.collaborators.some(collaborator => collaborator.user.id === user?.id && collaborator.permission === 'EDIT');

  return <>
    <Hero title={menu.name} text={menu.description} action={<div className="actions">
      {canEdit && <Link className="ant-btn ant-btn-default" to={'/menus/' + id + '/edit'}>编辑</Link>}
      {owner && <><Button onClick={() => { setPublicLink(''); setSharing(true); }}>分享</Button><Button danger onClick={() => deleteMenu(menu, () => navigate('/menus'))}>删除</Button></>}
    </div>} />
    <Panel title="菜谱信息"><div className="actions">
      <Tag>创建者：{menu.owner.username}</Tag><Tag>{menu.dishes.length} 道菜品</Tag><Tag>{menu.collaborators.length} 位协作者</Tag>
    </div></Panel>
    <Panel title="菜品清单">
      {!menu.dishes.length && <State empty="清单还是空的" />}
      {canEdit && <Button type="primary" disabled={manageResult.isLoading} onClick={() => setAdding(true)}>{menu.dishes.length ? '添加菜品' : '添加第一道菜品'}</Button>}
      <div className="menu-dishes">
        {menu.dishes.map(dish => <article className="glass recipe" key={dish.id}>
          {dish.coverImageUrl && <Cover url={dish.coverImageUrl} name={dish.name} />}
          <div className="recipe-body stack"><h3>{dish.name}</h3><p>{dish.description || '暂无简介'}</p>
            <div className="actions">{dish.alternativeMethods?.length ? <Tag>{dish.alternativeMethods.length + 1} 套做法</Tag> : <><Tag>{dish.ingredients.length} 种食材</Tag><Tag>{dish.steps.length} 个步骤</Tag></>}</div>
            <div className="actions"><Link className="ant-btn ant-btn-default" to={'/dishes/' + dish.id} state={{ menuId: id }}>查看详情</Link>
              {canEdit && <Button danger disabled={manageResult.isLoading} onClick={() => modal.confirm({
                title: '移除菜品？', content: '从菜谱移除「' + dish.name + '」，不会删除这道菜。', okText: '确认移除', okButtonProps: { danger: true },
                onOk: async () => {
                  try { await manage({ id, data: { remove: [dish.id] } }).unwrap(); message.success('菜品已移除'); }
                  catch (error) { message.error(errorText(error)); throw error; }
                },
              })}>移除</Button>}
            </div>
          </div>
        </article>)}
      </div>
    </Panel>
    <Panel title="协作者">{menu.collaborators.length ? menu.collaborators.map(collaborator =>
      <div className="between line" key={collaborator.user.id}><span>{collaborator.user.username}</span><Tag>{collaborator.permission === 'EDIT' ? '可编辑' : '仅查看'}</Tag></div>
    ) : <p className="muted">暂无协作者</p>}</Panel>
    {canEdit && adding && <AddDishes menu={menu} onClose={() => setAdding(false)} onAdd={async selected => {
      await manage({ id, data: { add: selected } }).unwrap();
      message.success('已添加 ' + selected.length + ' 道菜品');
    }} />}
    {owner && <Modal title="分享菜谱" open={sharing} footer={null} onCancel={() => setSharing(false)} destroyOnHidden>
      <Editor task={shareTask} text="保存分享权限" onSubmit={async form => {
        const email = String(form.get('email')).trim();
        const permission = form.get('permission') === 'EDIT' ? 'EDIT' : 'VIEW';
        await share({ id, data: { email, permission } }).unwrap();
        message.success('分享权限已保存');
        setSharing(false);
      }}><label>对方的账号邮箱<input name="email" type="email" required /></label><label>访问权限<select name="permission"><option value="VIEW">仅查看</option><option value="EDIT">可编辑</option></select></label></Editor>
      <div className="line stack"><p className="muted">公开链接有效期 7 天，知道链接的人可查看菜谱。</p>
        <Button loading={linkTask.busy} onClick={() => void linkTask.run(async () => {
          const response = await fetch('/api/v1/menus/' + id + '/send', { method: 'POST', headers: { Authorization: 'Bearer ' + token } });
          const data = await response.json();
          if (!response.ok) throw new Error(errorText({ data }));
          const url = new URL(data.shareableLink, window.location.origin).href;
          setPublicLink(url);
          try { await navigator.clipboard.writeText(url); message.success('链接已复制'); }
          catch { message.info('请手动复制下方链接'); }
        })}>复制公开链接</Button><State error={linkTask.error} />
        {publicLink && <label>公开链接<input readOnly value={publicLink} onFocus={event => event.currentTarget.select()} /></label>}
      </div>
    </Modal>}
  </>;
}

function AddDishes({ menu, onClose, onAdd }: { menu: api.Menu; onClose: () => void; onAdd: (ids: string[]) => Promise<void> }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const task = useTask();
  const pageSize = 12;
  const result = api.useGetDishesQuery({ page, limit: pageSize, search: search.trim() || undefined });
  const existing = new Set(menu.dishes.map(dish => dish.id));
  const available = result.currentData?.data.filter(dish => !existing.has(dish.id)) ?? [];
  const selection = selected.filter(id => !existing.has(id));
  return <Modal title="添加菜品" open onCancel={onClose} closable={!task.busy} maskClosable={!task.busy} keyboard={!task.busy}
    cancelButtonProps={{ disabled: task.busy }} okText="添加所选菜品" confirmLoading={task.busy} okButtonProps={{ disabled: !selection.length }}
    onOk={() => task.run(async () => { await onAdd(selection); onClose(); })}>
    <div className="stack">
      <label>搜索我的菜品<input type="search" value={search} disabled={task.busy} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
      <p className="muted" aria-live="polite">已选 {selection.length} 道菜品</p>
      <State loading={result.isFetching && !result.currentData} error={result.error} empty={!available.length ? '当前页没有可添加的菜品' : undefined} />
      {result.isError && <Button onClick={() => void result.refetch()}>重试加载</Button>}
      {available.map(dish => <label className="checkbox" key={dish.id}>
        <input type="checkbox" checked={selection.includes(dish.id)} disabled={task.busy} onChange={event => {
          const checked = event.target.checked;
          setSelected(previous => checked ? [...previous, dish.id] : previous.filter(id => id !== dish.id));
        }} />{dish.name}
      </label>)}
      <Pagination size="small" current={page} total={result.data?.meta.totalItems || 0} pageSize={pageSize} hideOnSinglePage showSizeChanger={false} disabled={task.busy} onChange={setPage} />
      {task.error && <Alert showIcon type="error" message={task.error} />}
    </div>
  </Modal>;
}
