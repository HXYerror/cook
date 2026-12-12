import { useState } from 'react';
import { App, Button, Modal } from 'antd';
import { Editor, Hero, Panel, State, errorText, useTask } from '~/ui';
import { useAddIngredientMutation, useDeleteIngredientMutation, useGetIngredientsQuery, useRenameIngredientMutation, type LibraryIngredient } from '~/store/api/apiSlice';

export function IngredientLibrary() {
  const result = useGetIngredientsQuery();
  const [add] = useAddIngredientMutation();
  const [rename] = useRenameIngredientMutation();
  const [remove] = useDeleteIngredientMutation();
  const [editing, setEditing] = useState<LibraryIngredient | null>(null);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const { message, modal } = App.useApp();
  const task = useTask(); const renameTask = useTask();
  const searchKey = search.trim().normalize('NFKC').toLowerCase();
  const visible = result.data?.filter(item => item.name.normalize('NFKC').toLowerCase().includes(searchKey));
  return <>
    <Hero title="食材库" text="把常用食材记下来。写菜谱时可以直接选，用量按每套做法单独填写。" />
    <Panel title="添加食材"><Editor task={task} text="加入食材库" onSubmit={async form => {
      await add(String(form.get('name') || '').trim()).unwrap();
      setName(''); setSearch(''); message.success('食材已加入');
    }}><label>食材名称<input name="name" value={name} onChange={event => setName(event.target.value)} required disabled={task.busy} maxLength={120} placeholder="例如：番茄" /></label></Editor></Panel>
    <Panel title="我的食材">
      <label className="stack">搜索食材<input value={search} type="search" onChange={event => setSearch(event.target.value)} /></label>
      <State loading={result.isLoading} error={result.error} empty={visible?.length === 0 ? (searchKey ? '没有匹配的食材' : '还没有记录食材') : undefined} />
      {result.isError && <Button onClick={() => void result.refetch()}>重试加载</Button>}
      {visible?.map(item => <article className="between line" key={item.id}><strong>{item.name}</strong><div className="actions">
        <Button onClick={() => setEditing(item)}>改名</Button><Button danger onClick={() => modal.confirm({ title: '删除这个食材？', content: '只从食材库移除，已保存的菜谱不会改变。', onOk: async () => {
          try { await remove(item.id).unwrap(); message.success('食材已移除'); }
          catch (error) { message.error(errorText(error)); throw error; }
        } })}>删除</Button>
      </div></article>)}
    </Panel>
    <Modal title="重命名食材" open={Boolean(editing)} footer={null} destroyOnHidden onCancel={() => { if (!renameTask.busy) setEditing(null); }}>
      {editing && <Editor task={renameTask} onSubmit={async form => { await rename({ id: editing.id, name: String(form.get('name') || '').trim() }).unwrap(); setEditing(null); message.success('食材已更新'); }}>
        <label>新名称<input name="name" required defaultValue={editing.name} maxLength={120} /></label>
      </Editor>}
    </Modal>
  </>;
}
