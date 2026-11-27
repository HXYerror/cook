import { useState } from 'react';
import { Button, Modal, Pagination } from 'antd';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '~/store/store';
import { useAddHistoryMutation, useCreateDishMutation, useDeleteDishMutation, useGetDishByIdQuery, useGetDishesQuery, useUpdateDishMutation, type DishSource, type DishWithHistories } from '~/store/api/apiSlice';
import { Cover, Editor, Hero, ImagePicker, Panel, State, useTask } from '~/ui';

const sources: Record<DishSource['type'], string> = { SELF_CREATED: '自家原创', FAMILY_RECIPE: '家传菜谱', RESTAURANT_REPLICA: '餐厅复刻', ONLINE_TUTORIAL: '网上学的', HOME_MADE: '家常菜', FROM_FRIEND: '朋友分享' };
export function DishList() {
  const [page, setPage] = useState(1); const [search, setSearch] = useState('');
  const result = useGetDishesQuery({ page, limit: 12, search: search.trim() || undefined });
  return <><Hero title="我的菜品" text="从拿手好菜到临时起意，给每一道菜留一份记录。" eyebrow="01 / RECIPE BOX" />
    <div className="listbar"><input type="search" aria-label="搜索菜品" placeholder="搜索菜名或描述" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /><span className="muted">{result.data?.meta.totalItems ?? 0} 道菜</span></div>
    <State loading={result.isLoading} error={result.error} empty={!result.data?.data.length ? '没有找到菜品' : undefined} />
    <div className="cards">{result.data?.data.map(dish => <Link className="glass recipe" to={'/dishes/' + dish.id} key={dish.id}><Cover url={dish.coverImageUrl || dish.latestHistory?.coverImageUrl} name={dish.name} /><div className="recipe-body"><div className="eyebrow">{sources[dish.source?.type] || '家常菜'}</div><h2>{dish.name}</h2><p>{dish.description || '查看食材和做法'}</p></div></Link>)}</div>
    {Boolean(result.data?.meta.totalItems) && <Pagination current={page} total={result.data?.meta.totalItems} pageSize={12} showSizeChanger={false} onChange={setPage} />}</>;
}
export function DishEditor() {
  const { id } = useParams(); const result = useGetDishByIdQuery(id || '', { skip: !id });
  if (id && !result.data) return <State loading={result.isLoading} error={result.error} />;
  return <DishEditorBody key={id || 'new'} dish={result.data} />;
}
function DishEditorBody({ dish }: { dish?: DishWithHistories }) {
  const task = useTask(); const nav = useNavigate(); const owner = useSelector((state: RootState) => state.auth.user?.id);
  const [create] = useCreateDishMutation(); const [update] = useUpdateDishMutation();
  const [cover, setCover] = useState(dish?.coverImageUrl); const [uploading, setUploading] = useState(false);
  if (dish && owner && dish.ownerId !== owner) return <State error={new Error('只有作者可以编辑菜品')} />;
  return <><Hero title={dish ? '编辑菜品' : '新建菜品'} text="照片、食材和做法，写下下次还想做的理由。" /><Panel><Editor task={task} disabled={uploading} onSubmit={async form => {
    const text = (name: string) => String(form.get(name) || '').trim();
    const lines = (name: string) => text(name).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const name = text('name'); const steps = lines('steps'); const ingredients = lines('ingredients').map(line => { const [ingredient, ...quantity] = line.split(/[：:]/); return { name: ingredient.trim(), quantity: quantity.join(':').trim() }; });
    if (!name || !steps.length || !ingredients.length || ingredients.some(item => !item.name)) throw new Error('请填写菜名、食材和做法');
    const source = { type: text('type') as DishSource['type'], notes: text('notes'), restaurantName: text('restaurantName'), recipeUrl: text('recipeUrl') };
    const data = { name, description: text('description'), ingredients, steps, source, coverImageUrl: cover };
    const saved = dish ? await update({ id: dish.id, data }).unwrap() : await create(data).unwrap(); nav('/dishes/' + saved.id);
  }}>
    <label>菜名<input name="name" defaultValue={dish?.name} required maxLength={120} /></label><label>简介<textarea name="description" defaultValue={dish?.description} maxLength={1500} /></label>
    <ImagePicker value={cover} onChange={setCover} onBusy={setUploading} />
    <label>食材（每行一项，例：豆腐：一块）<textarea name="ingredients" rows={5} required defaultValue={dish?.ingredients.map(item => item.name + '：' + item.quantity).join('\n')} /></label>
    <label>做法（每行一个步骤）<textarea name="steps" rows={5} required defaultValue={dish?.steps.join('\n')} /></label>
    <label>来源<select name="type" defaultValue={dish?.source?.type || 'SELF_CREATED'}>{Object.entries(sources).map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
    <div className="twocol"><label>餐厅<input name="restaurantName" defaultValue={dish?.source?.restaurantName} /></label><label>参考链接<input name="recipeUrl" type="url" defaultValue={dish?.source?.recipeUrl} /></label></div>
    <label>来源备注<input name="notes" defaultValue={dish?.source?.notes} /></label>
  </Editor></Panel></>;
}
export function DishDetail() {
  const { id = '' } = useParams(); const result = useGetDishByIdQuery(id); const dish = result.data;
  const [remove] = useDeleteDishMutation(); const [addHistory] = useAddHistoryMutation(); const nav = useNavigate();
  const owner = useSelector((state: RootState) => state.auth.user?.id); const task = useTask();
  const [open, setOpen] = useState(false); const [cover, setCover] = useState<string | null>(null); const [uploading, setUploading] = useState(false);
  if (!dish) return <State loading={result.isLoading} error={result.error} />;
  const canEdit = dish.ownerId === owner;
  return <><Hero title={dish.name} text={dish.description} action={canEdit && <div className="actions"><Link to={'/dishes/' + id + '/edit'}><Button>编辑</Button></Link><Button danger onClick={() => Modal.confirm({ title: '删除这道菜？', content: '制作记录也会一并删除。', onOk: async () => { await remove(id).unwrap(); nav('/dishes'); } })}>删除</Button></div>} />
    <div className="twocol"><Panel title="食材"><ul>{dish.ingredients.map((item, index) => <li key={index}>{item.name} {item.quantity}</li>)}</ul><Cover url={dish.coverImageUrl || dish.histories[0]?.coverImageUrl} name={dish.name} /></Panel><Panel title="做法"><ol>{dish.steps.map((step, index) => <li key={index}>{step}</li>)}</ol><p className="muted">来源：{sources[dish.source?.type] || '家常菜'} {dish.source?.restaurantName} {dish.source?.notes}</p>{/^https?:\/\//i.test(dish.source?.recipeUrl || '') && <a href={dish.source.recipeUrl} target="_blank" rel="noreferrer">查看参考</a>}</Panel></div>
    <Panel title="制作记录">{canEdit && <Button onClick={() => { setCover(null); setOpen(true); }}>新增记录</Button>}{!dish.histories.length && <p className="muted">还没有制作记录</p>}{dish.histories.map(history => <article className="history" key={history.id}><strong>{new Date(history.createdAt).toLocaleDateString('zh-CN')} · {history.user?.username}</strong>{history.rating && <span> · {history.rating}/5</span>}<p>{history.notes}</p>{history.coverImageUrl && <Cover url={history.coverImageUrl} name="制作记录" />}</article>)}</Panel>
    <Modal title="新增制作记录" open={open} footer={null} onCancel={() => setOpen(false)} destroyOnHidden><Editor task={task} disabled={uploading} onSubmit={async form => { const rating = Number(form.get('rating')) || undefined; await addHistory({ dishId: id, data: { notes: String(form.get('notes')).trim(), rating, coverImageUrl: cover || undefined } }).unwrap(); setOpen(false); }}><label>笔记<textarea name="notes" maxLength={1000} /></label><label>评分<select name="rating"><option value="">不评分</option>{[1,2,3,4,5].map(rating => <option key={rating}>{rating}</option>)}</select></label><ImagePicker value={cover} onChange={setCover} onBusy={setUploading} /></Editor></Modal></>;
}
