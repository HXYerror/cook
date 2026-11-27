import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Alert, Button, Spin } from 'antd';
import { apiSlice, useGetMeQuery } from '~/store/api/apiSlice';
import { logout, setUser } from '~/store/features/auth/authSlice';
import type { RootState } from '~/store/store';

export default function PrivateRoute() {
  const { token } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const location = useLocation();
  const result = useGetMeQuery(undefined, { skip: !token, refetchOnMountOrArgChange: true });
  const unauthorized = result.error && 'status' in result.error && result.error.status === 401;
  useEffect(() => {
    if (unauthorized) { dispatch(logout()); dispatch(apiSlice.util.resetApiState()); }
    else if (result.data) dispatch(setUser(result.data));
  }, [dispatch, unauthorized, result.data]);
  if (!token || unauthorized) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!result.data && result.isError) return <div className="center"><Alert type="error" message="无法连接服务器" action={<Button onClick={result.refetch}>重试</Button>} /></div>;
  if (!result.data) return <div className="center"><Spin size="large" /></div>;
  return <Outlet />;
}
