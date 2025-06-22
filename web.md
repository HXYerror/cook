## 🖥️ 文档：前端 TODO List (Frontend TODO List)

**技术栈**: React (with Vite), TypeScript, React Router, Redux Toolkit (with RTK Query), Ant Design, React Hook Form, FullCalendar, browser-image-compression, Cypress

---

### P0: 项目设置与基础结构

- [ ] **任务 0.1: 初始化 React 项目与环境配置**
  - **子任务**:
    - [ ] `npm create vite@latest my-cookbook-app -- --template react-ts`
    - [ ] 安装并配置 `eslint`, `prettier`, `tailwindcss` (可选, 与 antd 配合)。
    - [ ] 配置 Vite 的路径别名，如 `~/*` 指向 `src/*`。

- [ ] **任务 0.2: 路由与布局**
  - **子任务**:
    - [ ] 安装 `react-router-dom`。
    - [ ] 创建 `src/router.tsx` 文件，定义所有页面路由。
    - [ ] 创建 `src/components/layout/MainLayout.tsx` (包含侧边栏/顶部导航) 和 `src/components/layout/AuthLayout.tsx` (用于登录/注册页)。
    - [ ] 创建 `src/components/auth/PrivateRoute.tsx`，检查 Redux store 中的认证状态，未登录则重定向到 `/login`。

- [ ] **任务 0.3: 状态管理 (Redux Toolkit + RTK Query)**
  - **子任务**:
    - [ ] 安装 `@reduxjs/toolkit` 和 `react-redux`.
    - [ ] 创建 `src/store/store.ts`。
    - [ ] 创建 `src/store/features/auth/authSlice.ts`：管理 `user`, `token`, `status` (`idle`, `loading`, `succeeded`, `failed`)。
    - [ ] 创建 `src/store/api/apiSlice.ts`：使用 `createApi` 设置 `baseQuery` (自动附加认证头)，并定义 `tagTypes` (如 `Dish`, `Menu`, `Calendar`)。

---

### P1: 核心功能页面与组件

- [ ] **任务 1.1: 认证页面 (`/login`, `/register`)**
  - **子任务**:
    - [ ] 创建 `src/pages/Login.tsx` 和 `src/pages/Register.tsx`。
    - [ ] 使用 `react-hook-form` 构建表单，集成 `zod` 或 `yup` 进行 schema 校验。
    - [ ] 表单 `onSubmit` 时，调用后端注册/登录接口（通过 RTK Query mutation 或 thunk）。
    - [ ] 处理 UI 状态：提交时禁用按钮并显示加载指示器，失败时显示 Ant Design 的 `Alert` 错误提示。
    - [ ] 登录成功后，在 `authSlice` 中保存 token 和用户信息，并用 `useNavigate` 跳转。

- [ ] **任务 1.2: 图片上传组件 (`ImageUploader`) - [架构变更]**
  - **子任务**:
    - [ ] 创建 `src/components/shared/ImageUploader.tsx`。
    - [ ] 使用 Ant Design 的 `Upload` 组件作为基础 UI。
    - [ ] 实现 `customRequest` 方法：
        1. 在上传前，使用 `browser-image-compression` 压缩文件。
        2. 创建一个 `FormData` 对象，`formData.append('file', compressedFile)`。
        3. 使用 `axios` 或 `fetch` 将 `FormData` `POST` 到 `/api/v1/uploads/image`。
        4. 上传成功后，调用父组件传入的 `onUploadSuccess(response.data.url)` 回调。
    - [ ] 管理上传状态 (uploading, done, error) 并在 UI 上反映出来。

- [ ] **任务 1.3: 菜品模块 (Dishes)**
  - **子任务**:
    - [ ] 在 `apiSlice` 中定义 `dishesApi`，包含 `getDishes`, `getDishById`, `createDish`, `updateDish`, `deleteDish` 等端点，并提供 `Dish` 标签。
    - [ ] `src/pages/Dishes/DishListPage.tsx`: 使用 `useGetDishesQuery` 获取数据，用 Ant Design 的 `Table` 或 `List` + `Card` 展示。实现分页和搜索输入框。
    - [ ] `src/pages/Dishes/DishFormPage.tsx`:
        - 创建一个可复用的 `DishForm` 组件。
        - 使用 `react-hook-form` 的 `useFieldArray` 管理动态增减的配料和步骤。
        - 集成 `ImageUploader` 组件用于上传制作历史的封面图。
        - 根据 URL 中是否有 `id` 判断是创建模式还是编辑模式。编辑模式下，使用 `useGetDishByIdQuery` 填充表单默认值。
    - **测试**: Cypress E2E 测试：完整走通创建菜品（包含填写表单、上传图片、提交）的流程。

---

### P2: 日历模块 (Calendar)

- [ ] **任务 2.1: 日历视图与交互**
  - **子任务**:
    - [ ] 安装 `@fullcalendar/react`, `@fullcalendar/daygrid`, `@fullcalendar/interaction`。
    - [ ] 在 `apiSlice` 中定义 `calendarApi`，包含 `getCalendarEntries` 和 `addDishToDate` 等端点。
    - [ ] 创建 `src/pages/CalendarPage.tsx`。
    - [ ] `CalendarView` 组件:
        - 初始化 `FullCalendar`，传入插件。
        - 使用 `useGetCalendarEntriesQuery` 获取数据，并将其格式化为 FullCalendar 的 `events` 数组。
        - 实现 `dateClick` 回调：点击日期时，弹出一个 Ant Design `Modal`，其中包含一个菜品选择器。
        - 实现 `eventDrop` 回调：当事件（菜品）被拖拽到新日期时，调用 `updateDishDate` mutation。
    - [ ] `AddDishToCalendarModal.tsx`: 弹窗组件，内部是一个可搜索的菜品列表，选择后确认，调用 `addDishToDate` mutation。

---

### P3: AI 模块占位

- [ ] **任务 3.1: 预留 AI 入口**
  - **子任务**:
    - [ ] 在 `DishFormPage` 或 `CalendarPage` 上添加一个带 "✨ AI 识菜" 文本和图标的按钮。
    - [ ] 创建 `src/components/ai/RecognizeDishModal.tsx`。
    - [ ] 点击按钮时，显示此 Modal。Modal 内部包含一个 `ImageUploader`。
    - [ ] 目前，上传成功后，不调用 AI 接口，而是显示一个 "功能开发中，敬请期待！" 的 `Result` 提示。

---

### P4: 测试与质量保证

- [ ] **任务 4.1: 单元/组件测试**
  - **子任务**:
    - [ ] 安装 `vitest` 和 `@testing-library/react`。
    - [ ] 为无副作用的纯 UI 组件（如 `DishCard`）编写快照测试。
    - [ ] 为 `authSlice` 的 reducers 编写单元测试。

- [ ] **任务 4.2: 端到端 (E2E) 测试**
  - **子任务**:
    - [ ] 安装 `cypress`。
    - [ ] 编写 `cypress/e2e/auth.cy.ts`：测试注册、登录、登出流程。
    - [ ] 编写 `cypress/e2e/dishes.cy.ts`：测试菜品的全套 CRUD 流程，包括表单校验错误的显示。
    - [ ] 编写 `cypress/e2e/calendar.cy.ts`：测试在日历上添加一个菜品，并验证其是否正确显示。