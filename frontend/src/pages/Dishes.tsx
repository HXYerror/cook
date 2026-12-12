import { useState } from 'react';
import { App, Button, Modal, Pagination, Tag } from 'antd';
import { ArrowRightOutlined, SearchOutlined } from '@ant-design/icons';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '~/store/store';
import { useAddHistoryMutation, useCreateDishMutation, useDeleteDishMutation, useGetDishByIdQuery, useGetDishesQuery, useUpdateDishMutation, type DishSource, type DishWithHistories } from '~/store/api/apiSlice';
import { Cover, Editor, Hero, Panel, State, errorText, useTask } from '~/ui';
import { ImagePicker } from '~/components/ImagePicker';
import { MethodFields, MethodTabs, SharedMethods, methodsOf } from '~/components/DishMethods';
import type { DishMethod } from '~/store/api/apiSlice';

const sources: Record<DishSource['type'], string> = { SELF_CREATED: '自家原创', FAMILY_RECIPE: '家传菜谱', RESTAURANT_REPLICA: '餐厅复刻', ONLINE_TUTORIAL: '网上学的', HOME_MADE: '家常菜', FROM_FRIEND: '朋友分享' };
function KitchenArt() {
  return <svg className="kitchen-art" viewBox="0 0 310 210" fill="none" aria-hidden="true">
    <path d="M16 42h278M16 168h278M45 18v174M265 18v174" stroke="#2b6155" strokeOpacity=".15" strokeDasharray="3 5" />
    <circle cx="155" cy="105" r="87" fill="#fcffef" fillOpacity=".38" stroke="#fffdf2" strokeWidth="1.5" />
    <circle cx="155" cy="105" r="69" stroke="#366858" strokeOpacity=".32" />
    <circle cx="155" cy="105" r="60" stroke="#fffdf2" strokeOpacity=".88" />
    <path d="M113 136c22-13 44-35 60-69m-37 51c-16 0-28-9-33-22 17-3 32 2 38 16m8-6c2-17-1-31-12-43-11 13-9 29 5 41m6 11c17 3 35-2 45-15-17-8-32-3-43 9m15-20c13-2 24-10 27-22-13-1-24 6-29 17" stroke="#245b51" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="184" cy="127" r="7" fill="#bb6547" /><circle cx="196" cy="118" r="3" fill="#bb6547" /><circle cx="119" cy="76" r="3.5" fill="#bb6547" />
    <path d="M57 107h16m-8-8v16m174-12h14m-7-7v14" stroke="#2b6155" strokeOpacity=".7" strokeLinecap="round" />
  </svg>;
}
export function DishList() {
  const [page, setPage] = useState(1); const [search, setSearch] = useState('');
  const result = useGetDishesQuery({ page, limit: 12, search: search.trim() || undefined });
  return <><Hero title="我的菜品" text="从拿手好菜到临时起意，给每一道菜留一份记录。" eyebrow="01 / 家庭食集" art={<KitchenArt />} />
    <div className="listbar"><label className="glass dish-search"><SearchOutlined aria-hidden="true" /><input type="search" aria-label="搜索菜品" placeholder="搜索菜名或描述" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label><span className="dish-count">{result.data?.meta.totalItems ?? 0} 道菜</span></div>
    <State loading={result.isLoading} error={result.error} empty={!result.data?.data.length ? '没有找到菜品' : undefined} />
    <div className="cards dish-cards">{result.data?.data.map(dish => <Link className="glass recipe" to={'/dishes/' + dish.id} key={dish.id}><Cover url={dish.coverImageUrl || dish.latestHistory?.coverImageUrl} name={dish.name} /><div className="recipe-body"><div className="recipe-kicker"><span>{sources[dish.source?.type] || '家常菜'}</span><ArrowRightOutlined aria-hidden="true" /></div><h2>{dish.name}</h2><p>{dish.description || '查看食材和做法'}</p></div></Link>)}</div>
    {Boolean(result.data?.meta.totalItems) && <Pagination current={page} total={result.data?.meta.totalItems} pageSize={12} showSizeChanger={false} onChange={setPage} />}</>;
}
export function DishEditor() {
  const { id } = useParams(); const result = useGetDishByIdQuery(id || '', { skip: !id });
  if (id && !result.currentData) return <><div><Link className="ant-btn ant-btn-default" to="/dishes">返回菜品列表</Link></div><State loading={result.isFetching} error={result.error} />{result.isError && <div><Button onClick={() => void result.refetch()}>重试加载</Button></div>}</>;
  return <DishEditorBody key={id || 'new'} dish={result.currentData} />;
}
function DishEditorBody({ dish }: { dish?: DishWithHistories }) {
  const task = useTask(); const nav = useNavigate(); const owner = useSelector((state: RootState) => state.auth.user?.id);
  const [create] = useCreateDishMutation(); const [update] = useUpdateDishMutation();
  const { message } = App.useApp();
  const [cover, setCover] = useState(dish?.coverImageUrl); const [uploading, setUploading] = useState(false);
  const [methods, setMethods] = useState<DishMethod[]>(() => (dish ? methodsOf(dish) : [{ name: '默认做法', ingredients: [], steps: [] }]).map(method => ({
    ...method, ingredients: method.ingredients.length ? method.ingredients : [{ name: '', quantity: '' }], steps: method.steps.length ? method.steps : [''],
  })));
  const [active, setActive] = useState(0);
  const { modal } = App.useApp();
  const currentMethod = methods[active];
  const changeMethod = (method: DishMethod) => setMethods(previous => previous.map((entry, index) => index === active ? method : entry));
  if (dish && owner && dish.ownerId !== owner) return <State error={new Error('只有作者可以编辑菜品')} />;
  const cancelPath = dish ? '/dishes/' + dish.id : '/dishes';
  return <><Hero title={dish ? '编辑菜品' : '新建菜品'} text="照片、食材和做法，写下下次还想做的理由。" action={<Link className="ant-btn ant-btn-default" to="/dishes">返回菜品列表</Link>} /><Panel><Editor task={task} disabled={uploading} onSubmit={async form => {
    const text = (name: string) => String(form.get(name) || '').trim();
    const name = text('name');
    const clean = methods.map(method => ({ name: method.name.trim(), ingredients: method.ingredients.map(item => ({ name: item.name.trim(), quantity: item.quantity.trim() })), steps: method.steps.map(step => step.trim()) }));
    const invalid = clean.findIndex(method => !method.name || method.ingredients.some(item => !item.name) || method.steps.some(step => !step));
    if (invalid >= 0) { setActive(invalid); throw new Error('请填写第 ' + (invalid + 1) + ' 套做法的名称、食材和步骤'); }
    if (!name) throw new Error('请填写菜名');
    const source = { ...dish?.source, type: text('type') as DishSource['type'], notes: text('notes'), restaurantName: text('restaurantName'), recipeUrl: text('recipeUrl'), friendName: text('friendName') };
    const [main, ...alternativeMethods] = clean;
    const data = { name, description: text('description'), ingredients: main.ingredients, steps: main.steps, defaultMethodName: main.name, alternativeMethods, source, coverImageUrl: cover };
    const saved = dish ? await update({ id: dish.id, data }).unwrap() : await create(data).unwrap();
    message.success(dish ? '菜品已更新' : '菜品已创建');
    nav('/dishes/' + saved.id);
  }}>
    <label>菜名<input name="name" defaultValue={dish?.name} required maxLength={120} /></label><label>简介<textarea name="description" defaultValue={dish?.description} maxLength={1500} /></label>
    <ImagePicker value={cover} onChange={setCover} onBusy={setUploading} />
    <div className="stack method-editor">
      <div className="between"><h2>做法版本</h2><Button disabled={methods.length >= 20} onClick={() => {
        const names = new Set(methods.map(method => method.name.trim()));
        let number = methods.length + 1; while (names.has('做法 ' + number)) number++;
        setMethods([...methods, { name: '做法 ' + number, ingredients: [{ name: '', quantity: '' }], steps: [''] }]); setActive(methods.length);
      }}>新增做法</Button></div>
      <MethodTabs methods={methods} active={active} onChange={setActive} />
      <label>做法名称<input required maxLength={80} value={currentMethod.name} onChange={event => changeMethod({ ...currentMethod, name: event.target.value })} /></label>
      {active > 0 && <div className="actions"><Button onClick={() => {
        setMethods([currentMethod, ...methods.filter((_, position) => position !== active)]); setActive(0);
      }}>设为默认</Button><Button danger onClick={() => modal.confirm({ title: '移除这套做法？', content: '保存菜品后才会生效。', onOk: () => { setMethods(methods.filter((_, position) => position !== active)); setActive(0); } })}>移除这套做法</Button></div>}
      <MethodFields key={active} method={currentMethod} onChange={changeMethod} />
    </div>
    <label>来源<select name="type" defaultValue={dish?.source?.type || 'SELF_CREATED'}>{Object.entries(sources).map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
    <div className="twocol"><label>餐厅<input name="restaurantName" defaultValue={dish?.source?.restaurantName} /></label><label>参考链接<input name="recipeUrl" type="url" defaultValue={dish?.source?.recipeUrl} /></label></div>
    <label>分享人<input name="friendName" defaultValue={dish?.source?.friendName} /></label>
    <label>来源备注<input name="notes" defaultValue={dish?.source?.notes} /></label>
    <div><Link className="ant-btn ant-btn-default" to={cancelPath}>取消</Link></div>
  </Editor></Panel></>;
}
export function DishDetail() {
  const { id = '' } = useParams(); const result = useGetDishByIdQuery(id); const dish = result.currentData;
  const { state } = useLocation();
  const menuId = typeof state?.menuId === 'string' ? state.menuId : undefined;
  const back = <div><Link className="ant-btn ant-btn-default" to={menuId ? '/menus/' + encodeURIComponent(menuId) : '/dishes'}>{menuId ? '返回菜谱' : '返回菜品列表'}</Link></div>;
  const { modal, message } = App.useApp();
  const [remove] = useDeleteDishMutation(); const [addHistory] = useAddHistoryMutation(); const nav = useNavigate();
  const owner = useSelector((state: RootState) => state.auth.user?.id); const task = useTask();
  const [open, setOpen] = useState(false); const [cover, setCover] = useState<string | null>(null); const [uploading, setUploading] = useState(false);
  if (!dish) return <>{back}<State loading={result.isFetching} error={result.error} />{result.isError && <div><Button onClick={() => void result.refetch()}>重试加载</Button></div>}</>;
  const canEdit = dish.ownerId === owner;
  return <>{back}<Hero title={dish.name} text={dish.description} action={canEdit && <div className="actions"><Link className="ant-btn ant-btn-default" to={'/dishes/' + id + '/edit'}>编辑</Link><Button danger onClick={() => modal.confirm({ title: '删除这道菜？', content: '制作记录也会一并删除。', onOk: async () => {
    try { await remove(id).unwrap(); message.success('菜品已删除'); nav('/dishes'); }
    catch (error) { message.error(errorText(error)); throw error; }
  } })}>删除</Button></div>} />
    <Panel title="菜品信息"><div className="actions"><Tag>来源：{sources[dish.source?.type] || '家常菜'}</Tag><Tag>创建于 {new Date(dish.createdAt).toLocaleDateString('zh-CN')}</Tag></div>
      {dish.source?.restaurantName && <p>餐厅：{dish.source.restaurantName}</p>}{dish.source?.friendName && <p>分享人：{dish.source.friendName}</p>}{dish.source?.notes && <p>来源备注：{dish.source.notes}</p>}
      {/^https?:\/\//i.test(dish.source?.recipeUrl || '') && <a href={dish.source.recipeUrl} target="_blank" rel="noreferrer">查看参考</a>}
    </Panel>
    <Panel title="食材与做法"><SharedMethods key={dish.id} dish={dish} /><Cover preview url={dish.coverImageUrl || dish.histories[0]?.coverImageUrl} name={dish.name} /></Panel>
    <Panel title="制作记录">{canEdit && <Button onClick={() => { setCover(null); setOpen(true); }}>新增记录</Button>}{!dish.histories.length && <p className="muted">还没有制作记录</p>}{dish.histories.map(history => <article className="history" key={history.id}><strong>{new Date(history.createdAt).toLocaleDateString('zh-CN')} · {history.user?.username}</strong>{history.rating && <span> · {history.rating}/5</span>}<p>{history.notes}</p>{history.coverImageUrl && <Cover preview url={history.coverImageUrl} name="制作记录" />}</article>)}</Panel>
    <Modal title="新增制作记录" open={open} footer={null} closable={!uploading && !task.busy} maskClosable={!uploading && !task.busy} keyboard={!uploading && !task.busy} onCancel={() => setOpen(false)} destroyOnHidden><Editor task={task} disabled={uploading} onSubmit={async form => { const rating = Number(form.get('rating')) || undefined; await addHistory({ dishId: id, data: { notes: String(form.get('notes')).trim(), rating, coverImageUrl: cover || undefined } }).unwrap(); setOpen(false); }}><label>笔记<textarea name="notes" maxLength={1000} /></label><label>评分<select name="rating"><option value="">不评分</option>{[1,2,3,4,5].map(rating => <option key={rating}>{rating}</option>)}</select></label><ImagePicker value={cover} onChange={setCover} onBusy={setUploading} /></Editor></Modal></>;
}
