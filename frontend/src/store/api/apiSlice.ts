import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { RootState } from '~/store/store';

// 认证相关类型定义
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  settings?: { weekStart: 'monday' | 'sunday' } | null;
}

// 菜品相关类型定义
export interface Ingredient {
  name: string;
  quantity: string;
}

export interface LibraryIngredient { id: string; name: string }
export interface DishMethod { name: string; ingredients: Ingredient[]; steps: string[] }
interface DishMethods { defaultMethodName?: string; alternativeMethods?: DishMethod[] }

export interface DishSource {
  type: 'RESTAURANT_REPLICA' | 'FAMILY_RECIPE' | 'ONLINE_TUTORIAL' | 'SELF_CREATED' | 'HOME_MADE' | 'FROM_FRIEND';
  restaurantName?: string;
  friendName?: string;
  recipeUrl?: string;
  notes?: string;
}

export interface Dish extends DishMethods {
  id: string;
  name: string;
  description: string;
  ingredients: Ingredient[];
  steps: string[];
  source: DishSource;
  ownerId: string;
  coverImageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  latestHistory?: {
    coverImageUrl?: string;
  };
}

export interface DishHistory {
  id: string;
  dishId: string;
  userId: string;
  coverImageUrl?: string;
  notes?: string;
  rating?: number;
  createdAt: string;
  user: {
    id: string;
    username: string;
  };
}

export interface DishWithHistories extends Dish {
  histories: DishHistory[];
}

export interface CreateDishRequest extends DishMethods {
  coverImageUrl?: string | null;
  name: string;
  description: string;
  ingredients: Ingredient[];
  steps: string[];
  source: DishSource;
}

export interface UpdateDishRequest extends DishMethods {
  coverImageUrl?: string | null;
  name?: string;
  description?: string;
  ingredients?: Ingredient[];
  steps?: string[];
  source?: DishSource;
}

export interface CreateHistoryRequest {
  coverImageUrl?: string;
  notes?: string;
  rating?: number;
}

export interface DishListResponse {
  data: Dish[];
  meta: {
    totalItems: number;
    itemCount: number;
    itemsPerPage: number;
    totalPages: number;
    currentPage: number;
  };
}

export interface DishListParams {
  page?: number;
  limit?: number;
  search?: string;
}

// 菜谱相关类型定义
export interface MenuCollaborator {
  user: {
    id: string;
    username: string;
  };
  permission: 'VIEW' | 'EDIT';
}

export type MenuDish = Pick<Dish, 'id' | 'name' | 'coverImageUrl' | 'ingredients' | 'steps'> & DishMethods & { description: string | null };

export interface Menu {
  id: string;
  name: string;
  description?: string;
  owner: {
    id: string;
    username: string;
  };
  dishes: MenuDish[];
  collaborators: MenuCollaborator[];
  createdAt: string;
  updatedAt: string;
}

export interface MenuListItem {
  id: string;
  name: string;
  description?: string;
  dishCount: number;
  collaboratorCount: number;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMenuRequest {
  name: string;
  description?: string;
}

export interface UpdateMenuRequest {
  name?: string;
  description?: string;
}

export interface MenuDishesRequest {
  add?: string[];
  remove?: string[];
}

export interface ShareMenuRequest {
  email: string;
  permission: 'VIEW' | 'EDIT';
}

export interface MenuListResponse {
  data: MenuListItem[];
  meta: {
    totalItems: number;
    itemCount: number;
    itemsPerPage: number;
    totalPages: number;
    currentPage: number;
  };
}

// 日历相关类型定义
export interface CalendarEntry {
  id: string;
  date: string;
  dishId: string;
  userId: string;
  createdAt: string;
}

export interface CalendarMark {
  id: string;
  date: string;
  userId: string;
  emoji: string;
}

export interface CalendarDayData {
  dishes: Array<{
    id: string;
    name: string;
    entryId: string;
  }>;
  orders: Array<{
    id: string;
    name: string;
    entryId: string;
  }>;
  marks: CalendarMark[];
}

export interface AddToCalendarRequest {
  date: string;
  dishId?: string;
  orderId?: string;
  action: 'ADD';
}

export interface RemoveFromCalendarRequest {
  entryId: string;
  action: 'REMOVE';
}

// 订单相关类型定义
export interface OrderItem {
  id: string;
  name: string;
  description: string;
  dishCount: number;
  isOwner: boolean;
  creatorId: string;
  createdAt: string;
  updatedAt: string;
  creator: {
    id: string;
    username: string;
  };
}

export interface Order {
  collaborators?: MenuCollaborator[];
  id: string;
  name: string;
  description: string;
  creator: {
    id: string;
    username: string;
  };
  dishes: Array<{
    id: string;
    name: string;
    description?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderRequest {
  name: string;
  description?: string;
}

export interface UpdateOrderRequest {
  name?: string;
  description?: string;
}

export interface ManageOrderDishesRequest {
  add?: string[];
  remove?: string[];
}

export interface ShareOrderRequest {
  targetUserEmail: string;
  permission: 'VIEW' | 'EDIT';
}

export interface OrderListResponse {
  data: OrderItem[];
  meta: {
    totalItems: number;
    itemCount: number;
    itemsPerPage: number;
    totalPages: number;
    currentPage: number;
  };
}

// 通知相关类型定义
export interface Notification {
  id: string;
  type: 'ORDER_SHARED' | 'ORDER_SHARE' | 'MENU_SHARED' | 'SYSTEM_MESSAGE';
  relatedEntityId?: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  payload?: {
    orderId?: string;
    menuId?: string;
    [key: string]: any;
  };
}

export interface NotificationListResponse {
  data: Notification[];
  meta: {
    totalItems: number;
    unreadCount: number;
  };
}

export interface CalendarData {
  [date: string]: CalendarDayData;
}

export interface CalendarParams {
  owner?: string;
  startDate: string;
  endDate: string;
}

export interface AddCalendarEntryRequest {
  date: string;
  dishId?: string;
  orderId?: string;
  action: 'ADD';
}

export interface RemoveCalendarEntryRequest {
  entryId: string;
  action: 'REMOVE';
}

export type CalendarEntryRequest = AddCalendarEntryRequest | RemoveCalendarEntryRequest;

export interface CalendarEntryResponse {
  date: string;
  dishes: Array<{
    id: string;
    name: string;
    entryId: string;
  }>;
  marks: CalendarMark[];
}

export interface AddMarkRequest {
  date: string;
  emoji: string;
}

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api/v1',
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.token;
      if (token) {
        headers.set('authorization', `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: ['Dish', 'IngredientLibrary', 'Menu', 'Calendar', 'Order', 'Notification', 'User'],
  endpoints: () => ({}),
});

// 认证 API
export const authApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<AuthResponse, LoginRequest>({
      query: (credentials) => ({
        url: '/auth/login',
        method: 'POST',
        body: credentials,
      }),
      invalidatesTags: ['User'],
    }),
    register: builder.mutation<User, RegisterRequest>({
      query: (userInfo) => ({
        url: '/auth/register',
        method: 'POST',
        body: userInfo,
      }),
    }),
    getMe: builder.query<User, void>({
      query: () => '/auth/me',
      providesTags: ['User'],
    }),
  }),
});

export const dishesApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getIngredients: builder.query<LibraryIngredient[], void>({
      query: () => '/ingredients',
      providesTags: ['IngredientLibrary'],
    }),
    addIngredient: builder.mutation<LibraryIngredient, string>({
      query: name => ({ url: '/ingredients', method: 'POST', body: { name } }),
      invalidatesTags: ['IngredientLibrary'],
    }),
    renameIngredient: builder.mutation<LibraryIngredient, LibraryIngredient>({
      query: ({ id, name }) => ({ url: '/ingredients/' + encodeURIComponent(id), method: 'PATCH', body: { name } }),
      invalidatesTags: ['IngredientLibrary'],
    }),
    deleteIngredient: builder.mutation<void, string>({
      query: id => ({ url: '/ingredients/' + encodeURIComponent(id), method: 'DELETE' }),
      invalidatesTags: ['IngredientLibrary'],
    }),
    getDishes: builder.query<DishListResponse, DishListParams>({
      query: (params) => ({ url: '/dishes', params }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Dish' as const, id })),
              { type: 'Dish', id: 'LIST' },
            ]
          : [{ type: 'Dish', id: 'LIST' }],
    }),
    getDishById: builder.query<DishWithHistories, string>({
      query: (id) => `/dishes/${id}`,
      providesTags: (_, __, id) => [{ type: 'Dish', id }],
    }),
    createDish: builder.mutation<Dish, CreateDishRequest>({
      query: (newDish) => ({
        url: '/dishes',
        method: 'POST',
        body: newDish,
      }),
      invalidatesTags: [{ type: 'Dish', id: 'LIST' }],
    }),
    updateDish: builder.mutation<Dish, { id: string; data: UpdateDishRequest }>({
      query: ({ id, data }) => ({
        url: `/dishes/${id}/update`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_, __, { id }) => [{ type: 'Dish', id }, { type: 'Dish', id: 'LIST' }],
    }),
    deleteDish: builder.mutation<void, string>({
      query: (id) => ({
        url: `/dishes/${id}/delete`,
        method: 'POST',
      }),
      invalidatesTags: (_, __, id) => [{ type: 'Dish', id }, { type: 'Dish', id: 'LIST' }],
    }),
    addHistory: builder.mutation<DishHistory, { dishId: string; data: CreateHistoryRequest }>({
        query: ({ dishId, data }) => ({
            url: `/dishes/${dishId}/histories`,
            method: 'POST',
            body: data,
        }),
        invalidatesTags: (_, __, { dishId }) => [{ type: 'Dish', id: dishId }],
    }),
  }),
});

export const calendarApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        calendarShares: builder.query<{ received: Pick<User, 'id' | 'username'>[]; given: Pick<User, 'id' | 'username'>[] }, void>({ query: () => '/calendar/shares' }),
        getCalendar: builder.query<CalendarData, CalendarParams>({
            query: ({ owner, ...params }) => ({ url: owner ? '/calendar/shared/' + encodeURIComponent(owner) : '/calendar', params }),
            providesTags: ['Calendar'],
        }),
        manageCalendarEntry: builder.mutation<CalendarEntryResponse, CalendarEntryRequest>({
            query: (body) => ({
                url: '/calendar/entries',
                method: 'POST',
                body,
            }),
            invalidatesTags: ['Calendar'],
        }),
        manageCalendarMark: builder.mutation<CalendarMark, AddMarkRequest>({
            query: (body) => ({
                url: '/calendar/marks',
                method: 'POST',
                body,
            }),
            invalidatesTags: ['Calendar'],
        }),
        deleteCalendarMark: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `/calendar/marks/${id}/delete`,
                method: 'POST',
            }),
            invalidatesTags: ['Calendar'],
        }),
    }),
});

export const menusApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getMenus: builder.query<MenuListResponse, { page?: number; limit?: number }>({
      query: (params) => ({
        url: '/menus',
        params,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Menu' as const, id })),
              { type: 'Menu', id: 'LIST' },
            ]
          : [{ type: 'Menu', id: 'LIST' }],
    }),
    publicMenu: builder.query<{ name: string; description?: string; dishes: MenuDish[] }, string>({ query: token => '/public-menu/' + encodeURIComponent(token) }),
    getMenuById: builder.query<Menu, string>({
      query: (id) => `/menus/${id}`,
      providesTags: (_, __, id) => [{ type: 'Menu', id }],
    }),
    createMenu: builder.mutation<Menu, CreateMenuRequest>({
      query: (newMenu) => ({
        url: '/menus',
        method: 'POST',
        body: newMenu,
      }),
      invalidatesTags: [{ type: 'Menu', id: 'LIST' }],
    }),
    updateMenu: builder.mutation<Menu, { id: string; data: UpdateMenuRequest }>({
      query: ({ id, data }) => ({
        url: `/menus/${id}/update`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_, __, { id }) => [
        { type: 'Menu', id },
        { type: 'Menu', id: 'LIST' },
      ],
    }),
    deleteMenu: builder.mutation<void, string>({
      query: (id) => ({
        url: `/menus/${id}/delete`,
        method: 'POST',
      }),
      invalidatesTags: [{ type: 'Menu', id: 'LIST' }],
    }),
    manageMenuDishes: builder.mutation<{ message: string; menuId: string; updatedDishCount: number }, { id: string; data: MenuDishesRequest }>({
      query: ({ id, data }) => ({
        url: `/menus/${id}/dishes`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_, __, { id }) => [
        { type: 'Menu', id },
        { type: 'Menu', id: 'LIST' },
      ],
    }),
    shareMenu: builder.mutation<MenuCollaborator, { id: string; data: ShareMenuRequest }>({
      query: ({ id, data }) => ({
        url: `/menus/${id}/share`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_, __, { id }) => [{ type: 'Menu', id }],
    }),
  }),
});

// 订单相关API端点
export const ordersApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getOrders: builder.query<OrderListResponse, { page?: number; limit?: number }>({
      query: (params) => ({
        url: '/orders',
        params,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Order' as const, id })),
              { type: 'Order', id: 'LIST' },
            ]
          : [{ type: 'Order', id: 'LIST' }],
    }),
    getOrderById: builder.query<Order, string>({
      query: (id) => `/orders/${id}`,
      providesTags: (_, __, id) => [{ type: 'Order', id }],
    }),
    createOrder: builder.mutation<Order, CreateOrderRequest>({
      query: (newOrder) => ({
        url: '/orders',
        method: 'POST',
        body: newOrder,
      }),
      invalidatesTags: [{ type: 'Order', id: 'LIST' }],
    }),
    updateOrder: builder.mutation<Order, { id: string; data: UpdateOrderRequest }>({
      query: ({ id, data }) => ({
        url: `/orders/${id}/update`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_, __, { id }) => [
        { type: 'Order', id },
        { type: 'Order', id: 'LIST' },
      ],
    }),
    deleteOrder: builder.mutation<void, string>({
      query: (id) => ({
        url: `/orders/${id}/delete`,
        method: 'POST',
      }),
      invalidatesTags: [{ type: 'Order', id: 'LIST' }],
    }),
    manageOrderDishes: builder.mutation<{ message: string; orderId: string }, { id: string; data: ManageOrderDishesRequest }>({
      query: ({ id, data }) => ({
        url: `/orders/${id}/dishes`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_, __, { id }) => [
        { type: 'Order', id },
        { type: 'Order', id: 'LIST' },
      ],
    }),
    shareOrder: builder.mutation<{ message: string }, { id: string; data: ShareOrderRequest }>({
      query: ({ id, data }) => ({
        url: `/orders/${id}/share`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_, __, { id }) => [
        { type: 'Order', id },
        { type: 'Notification', id: 'LIST' },
      ],
    }),
  }),
});

// 通知相关API端点
export const notificationsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getNotifications: builder.query<NotificationListResponse, void>({
      query: () => '/notifications',
      providesTags: [{ type: 'Notification', id: 'LIST' }],
    }),
    markNotificationAsRead: builder.mutation<{ message: string }, string>({
      query: (id) => ({
        url: `/notifications/${id}/read`,
        method: 'POST',
      }),
      invalidatesTags: [{ type: 'Notification', id: 'LIST' }],
    }),
  }),
});

// 导出订单相关hooks
export const {
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useCreateOrderMutation,
  useUpdateOrderMutation,
  useDeleteOrderMutation,
  useManageOrderDishesMutation,
  useShareOrderMutation,
} = ordersApi;

// 导出通知相关hooks
export const {
  useGetNotificationsQuery,
  useMarkNotificationAsReadMutation,
} = notificationsApi;

export const { useCalendarSharesQuery } = calendarApi;
export const { usePublicMenuQuery } = menusApi;
export const { useLoginMutation, useRegisterMutation, useGetMeQuery } = authApi;
export const {
    useGetDishesQuery,
    useGetIngredientsQuery,
    useAddIngredientMutation,
    useRenameIngredientMutation,
    useDeleteIngredientMutation,
    useGetDishByIdQuery,
    useCreateDishMutation,
    useUpdateDishMutation,
    useDeleteDishMutation,
    useAddHistoryMutation,
} = dishesApi;
export const {
    useGetCalendarQuery,
    useManageCalendarEntryMutation,
    useManageCalendarMarkMutation,
    useDeleteCalendarMarkMutation,
} = calendarApi;
export const {
    useGetMenusQuery,
    useGetMenuByIdQuery,
    useCreateMenuMutation,
    useUpdateMenuMutation,
    useDeleteMenuMutation,
    useManageMenuDishesMutation,
    useShareMenuMutation,
} = menusApi;
