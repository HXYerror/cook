---
---

# 📋 文档二：后端 TODO List (Backend TODO List)

**技术栈**: Node.js, NestJS, TypeScript, PostgreSQL, Prisma (ORM), JWT, Multer


---
## 基础:数据库设计与创建

我将使用 **Prisma Schema Language (PSL)** 来描述数据库表结构。这种语法非常直观，并且能直接用于您后端项目中的 Prisma ORM，确保了设计与实现的一致性。该设计基于 PostgreSQL 数据库。


**技术栈**: PostgreSQL
**ORM**: Prisma
**描述语言**: Prisma Schema Language (PSL)

---

####  摘要

本文档定义了“家庭菜谱 App”所需的所有数据库表（在 Prisma 中称为模型）、字段和它们之间的关系。设计目标是确保数据完整性、查询效率和未来的可扩展性。

---

#### 枚举类型 (Enums)

首先，我们定义一些将在多个模型中使用的共享枚举类型。

```prisma
// 用于定义菜单协作者的权限级别
enum PermissionLevel {
  VIEW // 仅可查看
  EDIT // 可查看和编辑
}

// 用于定义菜品的来源类型
enum DishSourceType {
  HOME_MADE         // 家庭原创
  RESTAURANT_REPLICA // 餐厅复刻
  FROM_FRIEND       // 来自朋友分享
}
```

---

### 模型/表定义

### 1. `User` - 用户表

存储应用用户的核心信息。

```prisma
model User {
  // --- 字段 ---
  id            String    @id @default(cuid()) // 主键，使用 CUID 保证全局唯一
  email         String    @unique // 邮箱，用于登录和联系，必须唯一
  username      String    // 用户昵称
  passwordHash  String    // 存储哈希后的密码，绝不存储明文
  createdAt     DateTime  @default(now()) // 用户创建时间
  updatedAt     DateTime  @updatedAt // 用户信息最后更新时间

  // --- 关系 ---
  // 一个用户可以创建多个菜品
  dishes          Dish[]              @relation("UserDishes")
  // 一个用户可以创建多个菜单
  ownedMenus      Menu[]              @relation("OwnedMenus")
  // 一个用户可以参与协作多个菜单
  collaborations  MenuCollaborator[]
  // 一个用户可以有多条制作历史
  makingHistories MakingHistory[]
  // 一个用户可以有多条日历安排
  calendarEntries CalendarEntry[]
  // 一个用户可以有多个日历标记
  calendarMarks   CalendarMark[]
}
```

### 2. `Dish` - 菜品表

存储菜谱的详细信息。

```prisma
model Dish {
  // --- 字段 ---
  id          String    @id @default(cuid()) // 主键
  name        String    // 菜品名称
  description String?   // 菜品描述 (可选)
  
  // 使用 JSONB 类型存储结构化但灵活的数据
  ingredients Json      // 配料列表, 示例: [{"name": "豆腐", "quantity": "1块"}]
  steps       Json      // 制作步骤列表, 示例: ["步骤1...", "步骤2..."]
  source      Json      // 菜品来源信息, 示例: {"type": "RESTAURANT_REPLICA", "restaurantName": "陈麻婆豆腐"}

  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  
  // --- 关系 ---
  ownerId     String    // 外键，指向菜品创建者
  owner       User      @relation("UserDishes", fields: [ownerId], references: [id], onDelete: Cascade) // 关联到 User 模型。如果用户被删除，其创建的菜品也一并删除。

  // 一个菜品可以被收录到多个菜单中 (多对多)
  menus       Menu[]
  // 一个菜品可以有多条制作历史
  histories   MakingHistory[]
  // 一个菜品可以出现在多条日历安排中
  calendarEntries CalendarEntry[]
}
```

### 3. `MakingHistory` - 制作历史表

记录用户每一次制作菜品的历史。

```prisma
model MakingHistory {
  // --- 字段 ---
  id            String    @id @default(cuid()) // 主键
  notes         String?   // 制作笔记 (可选)
  rating        Int?      // 评分 (1-5, 可选)
  coverImageUrl String    // 封面图的服务器相对路径, e.g., "/uploads/images/user-id/..."
  createdAt     DateTime  @default(now()) // 制作时间

  // --- 关系 ---
  dishId        String    // 外键，指向对应的菜品
  dish          Dish      @relation(fields: [dishId], references: [id], onDelete: Cascade) // 如果菜品被删除，其制作历史也一并删除

  userId        String    // 外键，指向制作该菜品的用户
  user          User      @relation(fields: [userId], references: [id], onDelete: Cascade) // 如果用户被删除，其制作历史也一并删除
}
```

### 4. `Menu` - 菜单表

用于组织和集合多个菜品。

```prisma
model Menu {
  // --- 字段 ---
  id          String    @id @default(cuid()) // 主键
  name        String    // 菜单名称
  description String?   // 菜单描述 (可选)
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  // --- 关系 ---
  ownerId     String    // 外键，指向菜单创建者
  owner       User      @relation("OwnedMenus", fields: [ownerId], references: [id], onDelete: Cascade) // 如果用户被删除，其创建的菜单也一并删除

  // 一个菜单包含多个菜品 (多对多)
  // Prisma 会自动创建名为 `_DishToMenu` 的关系表
  dishes      Dish[]
  
  // 一个菜单可以有多个协作者
  collaborators MenuCollaborator[]
}
```

### 5. `MenuCollaborator` - 菜单协作者表

这是一个显式的关系表，用于处理菜单的多人协作，因为它需要一个额外的 `permission` 字段。

```prisma
model MenuCollaborator {
  // --- 字段 ---
  permission    PermissionLevel // 协作者的权限 (VIEW 或 EDIT)
  assignedAt    DateTime        @default(now()) // 分配协作权限的时间

  // --- 关系与主键 ---
  menuId        String    // 外键，指向菜单
  menu          Menu      @relation(fields: [menuId], references: [id], onDelete: Cascade) // 如果菜单被删除，协作关系也解除

  userId        String    // 外键，指向协作者用户
  user          User      @relation(fields: [userId], references: [id], onDelete: Cascade) // 如果协作者被删除，协作关系也解除
  
  @@id([menuId, userId]) // 使用 menuId 和 userId 作为复合主键，确保一个用户在一个菜单中只有一条协作记录
}
```

### 6. `CalendarEntry` - 日历条目表

将菜品与特定日期关联起来，用于规划每日菜单。

```prisma
model CalendarEntry {
  // --- 字段 ---
  id        String    @id @default(cuid()) // 主键
  date      DateTime  @db.Date // 规划的日期 (仅关心年月日)
  createdAt DateTime  @default(now())

  // --- 关系 ---
  userId    String    // 外键，指向该日历条目的所属用户
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  dishId    String    // 外键，指向当天要做的菜品
  dish      Dish      @relation(fields: [dishId], references: [id], onDelete: Cascade)

  // --- 索引 ---
  // 为用户ID和日期的组合创建索引，以加速日历视图的查询
  @@index([userId, date])
}
```

### 7. `CalendarMark` - 日历标记表

存储用户在日历上添加的个性化标记（如表情符号）。

```prisma
model CalendarMark {
  // --- 字段 ---
  id        String    @id @default(cuid()) // 主键
  date      DateTime  @db.Date // 标记的日期
  emoji     String    // 标记用的 Emoji, e.g., "👍" or "🎉"
  
  // --- 关系 ---
  userId    String    // 外键，指向该标记的所属用户
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  // --- 约束与索引 ---
  // 确保一个用户在一天只能有一个标记
  @@unique([userId, date])
}
```


---

---

## M0: 项目基础与核心架构

- [ ] **任务 0.1: 初始化 NestJS 项目与配置**
  - **子任务**:
    - [ ] `nest new family-cookbook-api`
    - [ ] 配置 ESLint, Prettier, Husky, and commit linting.
    - [ ] 设置路径别名 (`@/modules`, `@/shared` etc.).
    - [ ] 使用 `@nestjs/config` 配置 `.env` 文件 (`DATABASE_URL`, `JWT_SECRET`).

- [ ] **任务 0.2: 数据库与 Prisma ORM 集成**
  - **子任务**:
    - [ ] 安装 `@prisma/client` 和 `prisma` CLI.
    - [ ] `npx prisma init --datasource-provider postgresql`.
    - [ ] 在 `schema.prisma` 中定义 `User`, `Dish`, `MakingHistory`, `Menu`, `CalendarEntry` 等核心模型及其关系。
    - [ ] 创建 `PrismaService` 并设为全局模块。

- [ ] **任务 0.3: 认证与授权模块 (`AuthModule`)**
  - **子任务**:
    - [ ] 创建 `auth` 模块 (`nest g mo auth`).
    - [ ] 实现 `AuthService`：包含 `register` (密码哈希), `validateUser`, `login` (签发 JWT) 方法。
    - [ ] 实现 `AuthController`：暴露 `POST /register`, `POST /login` 接口。
    - [ ] 实现 `JwtStrategy` (继承 `PassportStrategy`) 用于验证 Token。
    - [ ] 创建 `JwtAuthGuard`，应用到需要保护的路由上。
    - **测试要点**: 单元测试密码哈希与验证逻辑；集成测试注册、登录流程和路由保护。

- [ ] **任务 0.4: 文件上传与静态服务 - [架构变更]**
  - **子任务**:
    - [ ] 安装 `multer` 和 `@types/multer`.
    - [ ] 在 `main.ts` 或 `AppModule` 中，配置 `ServeStaticModule`，将 `/uploads` URL 路径映射到服务器上的 `storage` 物理目录。
    - [ ] 创建 `UploadsModule`.
    - [ ] 创建 `UploadsController`，包含 `POST /uploads/image` 路由。
    - [ ] 使用 `@UseInterceptors(FileInterceptor('file', ...))` 拦截器处理文件上传。
    - [ ] 在 `FileInterceptor` 的选项中，配置 `storage` (使用 `multer.diskStorage` 定义文件名和存储路径，文件名应包含时间戳以防冲突)，并配置 `limits` (如 `fileSize`) 和 `fileFilter` (检查 `mimetype` 是否为 `image/*`)。
    - **测试要点**: 测试上传成功后文件是否存在于服务器指定目录；测试上传超大文件或非图片文件时是否返回 400 错误。

---




## M1: 菜品 (Dish) & 制作历史 (History) 模块

- [ ] **任务 1.1: `DishModule` CRUD 功能**
  - **子任务**:
    - [ ] 创建 `dishes` 模块、控制器、服务。
    - [ ] 创建 DTOs: `CreateDishDto.ts`, `UpdateDishDto.ts`，使用 `class-validator` 添加校验规则。
    - [ ] `DishService`: 实现 `create`, `findAll`, `findOne`, `update`, `remove` 方法。**关键**: 所有修改和删除操作必须校验 `ownerId` 是否与当前登录用户 ID 匹配。
    - [ ] `DishController`: 实现对应的 RESTful API 端点，并使用 `JwtAuthGuard` 保护。
    - **测试要点**: 重点测试权限：用户 A 不能修改或删除用户 B 的菜品。测试分页和搜索逻辑。

- [ ] **任务 1.2: `MakingHistory` 功能集成**
  - **子任务**:
    - [ ] 在 `dishes` 模块内，为制作历史创建 DTO (`CreateHistoryDto.ts`)。
    - [ ] 在 `DishService` 中添加 `addHistory(dishId, userId, createHistoryDto)` 方法。
    - [ ] 在 `DishController` 中添加 `POST /:id/histories` 路由。
    - **DB 设计**: `MakingHistory` 模型必须与 `Dish` 和 `User` 关联。
    - **测试要点**: 测试能否成功为菜品添加历史，并验证 `dishId` 和 `userId` 是否正确关联。

---

## M2: 菜单 (Menu) 模块

- [ ] **任务 2.1: `MenuModule` CRUD 与菜品关联**
  - **子任务**:
    - [ ] 创建 `menus` 模块、控制器、服务及 DTOs (`CreateMenuDto`, `UpdateMenuDto`)。
    - [ ] 实现菜单的 CRUD，同样需要所有权校验。
    - [ ] **DB 设计**: 在 `schema.prisma` 中为 `Menu` 和 `Dish` 设置多对多关系。
    - [ ] `MenuService`: 实现 `addDishesToMenu(menuId, dishIds)` 和 `removeDishesFromMenu(menuId, dishIds)`。使用 Prisma 的 `connect` 和 `disconnect` API。
    - `MenuController`: 实现 `POST /:id/dishes` 路由。
    - **测试要点**: 测试添加/移除菜品后，菜单详情接口返回的菜品列表是否正确。

- [ ] **任务 2.2: 菜单共享与权限 (`MenuCollaborator`)**
  - **子任务**:
    - [ ] **DB 设计**: 创建 `MenuCollaborator` 模型 (`menuId`, `userId`, `permission: Enum('VIEW', 'EDIT')`)。
    - [ ] 创建 `ShareMenuDto.ts`。
    - [ ] `MenuService`: 实现 `share(menuId, shareDto, ownerId)`。逻辑：查找目标用户 -> 检查是否为所有者 -> 检查是否已是协作者 -> 创建 `MenuCollaborator` 记录。
    - [ ] 创建一个自定义 `PermissionGuard` 或在服务层实现权限检查逻辑。例如，更新菜单时，服务需要检查用户是所有者 `OR` 是一个有 `EDIT` 权限的协作者。
    - **测试要点**: 用户 A 分享菜单给用户 B (VIEW 权限)，用 B 的 token 尝试编辑，应返回 403 Forbidden。

---

## M3: 日历 (Calendar) 模块

- [ ] **任务 3.1: `CalendarModule` 核心功能**
  - **子任务**:
    - [ ] 创建 `calendar` 模块、控制器、服务及 DTOs。
    - [ ] `CalendarService`:
        - `getEntriesForUser(userId, startDate, endDate)`: 查询指定用户在日期范围内的 `CalendarEntry` 记录。
        - `addDishToDate(userId, dishId, date)`。
        - `removeDishFromDate(userId, entryId)`。
    - **DB 设计**: `CalendarEntry` 模型需与 `User` 和 `Dish` 关联。
    - **测试要点**: 测试在某天添加菜品后，查询日历接口能返回正确数据。

- [ ] **任务 3.2: 共享与标记功能**
  - **子任务**:
    - [ ] `CalendarService`: 扩展 `getEntriesForUser`，使其能接受一个 `sharedUserId` 参数，如果提供了该参数，则查询目标用户的日历数据（需要先建立共享关系模型 `CalendarShare`）。
    - [ ] 实现 `Mark` 相关的增删改查逻辑和接口。
    - **DB 设计**: `CalendarMark` 模型 (`userId`, `date`, `emoji`)。

---

## M4: 生产力与运维

- [ ] **任务 4.1: API 文档 (Swagger)**
  - **子任务**: 安装 `@nestjs/swagger`，在 DTOs 和控制器上添加 `@ApiProperty()` 和 `@ApiOperation()` 等装饰器，自动生成交互式 API 文档。
- [ ] **任务 4.2: 数据库索引**
  - **子任务**: 在 `schema.prisma` 中，为常用查询字段添加索引。例如：`User` 的 `email` 字段 (`@@unique([email])`)，`CalendarEntry` 的 `userId` 和 `date` 字段 (`@@index([userId, date])`)。
- [ ] **任务 4.3: CI/CD 流程占位**
  - **子任务**: 创建 `.github/workflows/ci.yml` 框架，配置 Node.js 环境、安装依赖、运行 lint 和测试。

---
---