import { useId, useMemo, useRef, useState } from 'react';
import { DownOutlined } from '@ant-design/icons';
import { AutoComplete, Button } from 'antd';
import { useGetIngredientsQuery, type DishMethod, type Ingredient, type LibraryIngredient } from '~/store/api/apiSlice';

type MethodData = { defaultMethodName?: string; alternativeMethods?: DishMethod[]; ingredients: Ingredient[]; steps: string[] };
export const methodsOf = (dish: MethodData) => [{ name: dish.defaultMethodName || '默认做法', ingredients: dish.ingredients, steps: dish.steps }, ...(dish.alternativeMethods || [])];

export function MethodTabs({ methods, active, onChange }: { methods: DishMethod[]; active: number; onChange: (index: number) => void }) {
  return <div className="actions method-tabs" role="group" aria-label="选择做法">{methods.map((method, index) => <Button key={index} aria-pressed={active === index} type={active === index ? 'primary' : 'default'} onClick={() => onChange(index)}>{method.name || '未命名做法'}{index === 0 && '（默认）'}</Button>)}</div>;
}

export function MethodContents({ method }: { method: DishMethod }) {
  return <div className="twocol">
    <section className="stack method-content"><h3>食材</h3>{method.ingredients.length ? <ul>{method.ingredients.map((item, index) => <li key={index}>{item.name} {item.quantity}</li>)}</ul> : <p className="muted">暂无食材</p>}</section>
    <section className="stack method-content"><h3>做法</h3>{method.steps.length ? <ol>{method.steps.map((step, index) => <li key={index}>{step}</li>)}</ol> : <p className="muted">暂无步骤</p>}</section>
  </div>;
}

export function SharedMethods({ dish }: { dish: MethodData }) {
  const methods = methodsOf(dish);
  const [selected, setSelected] = useState(0);
  const active = selected < methods.length ? selected : 0;
  return <>{methods.length > 1 && <MethodTabs methods={methods} active={active} onChange={setSelected} />}<MethodContents method={methods[active]} /></>;
}

const ingredientSearchKey = (name: string) => name.normalize('NFKC').trim().replace(/s+/gu, ' ').toLowerCase();

type IngredientLibraryResult = { data?: LibraryIngredient[]; isFetching: boolean; isError: boolean; refetch: () => unknown };

function IngredientNameField({ label, value, onChange, library }: { label: string; value: string; onChange: (name: string) => void; library: IngredientLibraryResult }) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const key = ingredientSearchKey(search);
  const options = useMemo(() => library.data?.filter(item => ingredientSearchKey(item.name).includes(key))
    .map(item => ({ value: item.name, label: item.name })) ?? [], [library.data, key]);
  const changeOpen = (next: boolean) => {
    if (!next) setSearch('');
    setOpen(next);
  };
  const empty = library.isFetching ? '正在加载食材库…' : library.isError ? '食材库暂时无法加载，可以直接填写' : key ? '没有匹配的食材，可以直接填写' : '食材库是空的，可以直接填写';
  return <div className="ingredient-name-field">
    <label htmlFor={id}>{label}</label>
    <div className="ingredient-name-control">
      <AutoComplete<string> id={id} value={value} open={open} onOpenChange={changeOpen} filterOption={false}
        onChange={name => { const next = name.slice(0, 120); setSearch(next); onChange(next); }}
        options={options} notFoundContent={empty} virtual={false} listHeight={240}
        classNames={{ popup: { root: 'ingredient-suggestions' } }}>
        <input ref={inputRef} required type="text" placeholder="输入或选择食材" onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.keyCode === 229 || event.key === 'Tab') event.stopPropagation();
          else if (event.key === 'Enter' && open) event.preventDefault();
        }} />
      </AutoComplete>
      <button type="button" className="ingredient-name-caret" tabIndex={-1} aria-label={label + '下拉'} aria-expanded={open}
        onMouseDown={event => event.preventDefault()} onClick={() => {
          if (!open && library.isError && !library.isFetching) void library.refetch();
          setSearch('');
          inputRef.current?.focus();
          changeOpen(!open);
        }}><DownOutlined /></button>
    </div>
  </div>;
}

export function MethodFields({ method, onChange }: { method: DishMethod; onChange: (method: DishMethod) => void }) {
  const prefix = useId();
  const library = useGetIngredientsQuery();
  const ingredientKeys = useRef(method.ingredients.map((_, index) => index));
  const stepKeys = useRef(method.steps.map((_, index) => index));
  const nextIngredient = useRef(ingredientKeys.current.length);
  const nextStep = useRef(stepKeys.current.length);
  const editIngredient = (index: number, patch: Partial<Ingredient>) => onChange({ ...method, ingredients: method.ingredients.map((item, position) => position === index ? { ...item, ...patch } : item) });
  return <>
    <fieldset className="recipe-fields stack"><legend>食材</legend>
      {method.ingredients.map((item, index) => <div className="ingredient-row line" key={ingredientKeys.current[index]}>
        <IngredientNameField label={'食材 ' + (index + 1) + ' 名称'} value={item.name} onChange={name => editIngredient(index, { name })} library={library} />
        <label>用量 {index + 1}<input maxLength={120} value={item.quantity} onChange={event => editIngredient(index, { quantity: event.target.value })} /></label>
        <div className="actions"><Button aria-label={'移除食材 ' + (index + 1)} disabled={method.ingredients.length === 1} onClick={() => {
          ingredientKeys.current.splice(index, 1);
          onChange({ ...method, ingredients: method.ingredients.filter((_, position) => position !== index) });
        }}>移除</Button></div>
      </div>)}
      <div><Button disabled={method.ingredients.length >= 100} onClick={() => {
        ingredientKeys.current.push(nextIngredient.current++);
        onChange({ ...method, ingredients: [...method.ingredients, { name: '', quantity: '' }] });
      }}>添加食材</Button></div>
    </fieldset>
    <fieldset className="recipe-fields stack"><legend>做法</legend>
      {method.steps.map((step, index) => <div className="stack line" key={stepKeys.current[index]}>
        <div><label htmlFor={prefix + stepKeys.current[index]}>步骤 {index + 1}</label><textarea id={prefix + stepKeys.current[index]} rows={2} required maxLength={4000} value={step} onChange={event => onChange({ ...method, steps: method.steps.map((value, position) => position === index ? event.target.value : value) })} /></div>
        <div><Button aria-label={'移除步骤 ' + (index + 1)} disabled={method.steps.length === 1} onClick={() => {
          stepKeys.current.splice(index, 1);
          onChange({ ...method, steps: method.steps.filter((_, position) => position !== index) });
        }}>移除</Button></div>
      </div>)}
      <div><Button disabled={method.steps.length >= 100} onClick={() => {
        stepKeys.current.push(nextStep.current++);
        onChange({ ...method, steps: [...method.steps, ''] });
      }}>添加步骤</Button></div>
    </fieldset>
  </>;
}
