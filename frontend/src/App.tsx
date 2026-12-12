import { ConfigProvider, App as AntApp } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import PrivateRoute from '~/components/auth/PrivateRoute';
import Shell from '~/pages/Shell';
import { Account, Preferences } from '~/pages/Account';
import { DishDetail, DishEditor, DishList } from '~/pages/Dishes';
import { CollectionEditor, CollectionList, OrderDetail, PublicMenu } from '~/pages/Collections';
import MenuDetail from '~/pages/MenuDetail';
import { IngredientLibrary } from '~/pages/IngredientLibrary';
import Calendar from '~/pages/Calendar';

export default function App() {
  return <ConfigProvider locale={zhCN} theme={{ token: { colorPrimary: '#245b51', colorText: '#183d35', borderRadius: 14, fontFamily: 'inherit' } }}><AntApp><BrowserRouter><Routes>
    <Route path="/login" element={<Account key="login" />} /><Route path="/register" element={<Account key="registration" registration />} /><Route path="/public-menu/:token" element={<PublicMenu />} />
    <Route element={<PrivateRoute />}><Route element={<Shell />}><Route index element={<Navigate to="/dishes" replace />} />
      <Route path="dishes" element={<DishList />} /><Route path="dishes/create" element={<DishEditor />} /><Route path="dishes/:id" element={<DishDetail />} /><Route path="dishes/:id/edit" element={<DishEditor />} />
      <Route path="ingredients" element={<IngredientLibrary />} />
      {(['menus', 'orders'] as const).map(kind => <Route key={kind} path={kind}><Route index element={<CollectionList key={kind} kind={kind} />} /><Route path="create" element={<CollectionEditor kind={kind} />} /><Route path=":id" element={kind === 'menus' ? <MenuDetail /> : <OrderDetail />} /><Route path=":id/edit" element={<CollectionEditor kind={kind} />} /></Route>)}
      <Route path="calendar" element={<Calendar />} /><Route path="profile" element={<Preferences />} /><Route path="settings" element={<Preferences settings />} />
    </Route></Route><Route path="*" element={<main className="center"><h1>找不到页面</h1><Link to="/">返回首页</Link></main>} />
  </Routes></BrowserRouter></AntApp></ConfigProvider>;
}
