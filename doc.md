
# 家庭菜谱 App - 完整架构设计方案 (V2.1 - API 增强版)
**架构师前言**: 本方案的核心是提供一份无省略、极其详尽的 API 规范，用于指导前后端开发。文件存储方案为服务器本地存储，暂时不引入外部缓存依赖。后端与前端的 TODO List 保持 V2 版本的内容，以确保任务拆解的连续性。

---
---

## 📄 文档一：API 文档 (API Documentation)

**基础 URL**: `/api/v1`
**认证方式**: 所有受保护路由均需在 HTTP Header 中提供 `Authorization: Bearer <JWT>`。

---

### 1. 认证 (Auth)

#### 1.1 用户注册
- **Endpoint**: `POST /auth/register`
- **描述**: 创建一个新用户账户。
- **权限**: Public
- **请求体 (Body)**:
  ```json
  {
    "username": "new_user",
    "email": "user@example.com",
    "password": "securePassword123"
  }
  ```
- **成功响应 (200 Created)**:
  ```json
  {
    "id": "cuid_user_12345",
    "username": "new_user",
    "email": "user@example.com",
    "createdAt": "2023-10-27T10:00:00.000Z"
  }
  ```
- **错误响应 (400 Bad Request)**: 邮箱已存在或密码格式不符。

#### 1.2 用户登录
- **Endpoint**: `POST /auth/login`
- **描述**: 用户使用邮箱和密码登录，获取用于后续请求的 JWT。
- **权限**: Public
- **请求体 (Body)**:
  ```json
  {
    "email": "user@example.com",
    "password": "securePassword123"
  }
  ```
- **成功响应 (200 OK)**:
  ```json
  {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjdWlkX3VzZXJfMTIzNDUiLCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJpYXQiOjE1MTYyMzkwMjJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c"
  }
  ```
- **错误响应 (401 Unauthorized)**: 凭据无效。

#### 1.3 获取当前用户信息
- **Endpoint**: `GET /auth/me`
- **描述**: 获取当前已认证用户的基础信息。
- **权限**: Authenticated User
- **成功响应 (200 OK)**:
  ```json
  {
    "id": "cuid_user_12345",
    "username": "new_user",
    "email": "user@example.com",
    "createdAt": "2023-10-27T10:00:00.000Z"
  }
  ```

---

### 2. 菜品 (Dishes) & 制作历史 (Histories)

#### 2.1 创建菜品
- **Endpoint**: `POST /dishes`
- **描述**: 创建一个新的菜品，归属于当前用户。
- **权限**: Authenticated User
- **请求体 (Body)**:
  ```json
  {
    "name": "麻婆豆腐",
    "description": "一道经典的川菜，以其麻、辣、鲜、香、烫、嫩、酥的特点而闻名。",
    "ingredients": [
      { "name": "豆腐", "quantity": "1块" },
      { "name": "牛肉末", "quantity": "50g" },
      { "name": "豆瓣酱", "quantity": "2汤匙" }
    ],
    "steps": [
      "豆腐切块，放入沸水中焯烫后捞出沥干。",
      "热锅冷油，下牛肉末炒散至变色。",
      "加入豆瓣酱、豆豉、姜蒜末炒出红油。",
      "加入高汤或水烧沸，放入豆腐块，轻推至均匀。",
      "加入酱油、糖调味，小火慢炖5分钟。",
      "分两次淋入水淀粉勾芡，撒上花椒粉和葱花即可出锅。"
    ],
    "source": {
        "type": "RESTAURANT_REPLICA",
        "restaurantName": "陈麻婆豆腐老店"
    }
  }
  ```
- **成功响应 (201 Created)**:
  ```json
  {
    "id": "cuid_dish_abcde",
    "name": "麻婆豆腐",
    "description": "一道经典的川菜...",
    "ingredients": [ ... ],
    "steps": [ ... ],
    "source": { "type": "RESTAURANT_REPLICA", "restaurantName": "陈麻婆豆腐老店" },
    "ownerId": "cuid_user_12345",
    "createdAt": "2023-10-27T11:00:00.000Z",
    "updatedAt": "2023-10-27T11:00:00.000Z"
  }
  ```

#### 2.2 获取菜品列表
- **Endpoint**: `GET /dishes`
- **描述**: 获取当前用户有权访问的菜品列表，支持分页和搜索。
- **权限**: Authenticated User
- **查询参数 (Query Params)**:
  - `page` (number, optional, default: 1): 页码。
  - `limit` (number, optional, default: 10): 每页数量。
  - `search` (string, optional): 按菜品名称或描述搜索。
- **成功响应 (200 OK)**:
  ```json
  {
    "data": [
      {
        "id": "cuid_dish_abcde",
        "name": "麻婆豆腐",
        "description": "一道经典的川菜...",
        "ownerId": "cuid_user_12345",
        "latestHistory": {
            "coverImageUrl": "/uploads/images/cuid_user_12345/1678886400000-mapo.jpg"
        }
      }
    ],
    "meta": {
      "totalItems": 1,
      "itemCount": 1,
      "itemsPerPage": 10,
      "totalPages": 1,
      "currentPage": 1
    }
  }
  ```

#### 2.3 获取菜品详情
- **Endpoint**: `GET /dishes/:id`
- **描述**: 获取单个菜品的详细信息，包括其所有制作历史。
- **权限**: Authenticated User (必须是所有者或在共享菜单中可访问)
- **成功响应 (200 OK)**:
  ```json
  {
    "id": "cuid_dish_abcde",
    "name": "麻婆豆腐",
    "description": "一道经典的川菜...",
    "ingredients": [ ... ],
    "steps": [ ... ],
    "source": { ... },
    "ownerId": "cuid_user_12345",
    "createdAt": "2023-10-27T11:00:00.000Z",
    "histories": [
      {
        "id": "cuid_history_1",
        "createdAt": "2023-10-26T18:00:00Z",
        "coverImageUrl": "/uploads/images/cuid_user_12345/1678886400000-mapo.jpg",
        "notes": "这次豆瓣酱放多了，有点咸。",
        "rating": 4,
        "user": {
          "id": "cuid_user_12345",
          "username": "new_user"
        }
      }
    ]
  }
  ```

#### 2.4 更新菜品
- **Endpoint**: `PUT /dishes/:id`
- **描述**: 更新菜品信息。只有所有者可以操作。
- **权限**: Owner
- **请求体 (Body)**: (菜品的任意字段)
  ```json
  {
    "description": "更新了描述，增加了更多小贴士。",
    "ingredients": [
      { "name": "嫩豆腐", "quantity": "1块" }
    ]
  }
  ```
- **成功响应 (200 OK)**: 返回更新后的完整菜品对象。

#### 2.5 删除菜品
- **Endpoint**: `DELETE /dishes/:id`
- **描述**: 删除一个菜品。只有所有者可以操作。
- **权限**: Owner
- **成功响应 (204 No Content)**

#### 2.6 添加制作历史
- **Endpoint**: `POST /dishes/:id/histories`
- **描述**: 为一个菜品添加一次新的制作历史记录。
- **权限**: Authenticated User (能访问该菜品即可记录)
- **请求体 (Body)**:
  ```json
  {
    "coverImageUrl": "/uploads/images/cuid_user_12345/1678886400000-perfect.jpg",
    "notes": "完美复刻！味道和饭店一模一样！",
    "rating": 5
  }
  ```
- **成功响应 (201 Created)**:
  ```json
  {
    "id": "cuid_history_2",
    "dishId": "cuid_dish_abcde",
    "userId": "cuid_user_12345",
    "coverImageUrl": "/uploads/images/cuid_user_12345/1678886400000-perfect.jpg",
    "notes": "完美复刻！味道和饭店一模一样！",
    "rating": 5,
    "createdAt": "2023-10-27T12:00:00.000Z"
  }
  ```

---

### 3. 菜单 (Menus)

#### 3.1 创建菜单
- **Endpoint**: `POST /menus`
- **权限**: Authenticated User
- **请求体 (Body)**:
  ```json
  {
    "name": "周末家庭大餐",
    "description": "为周六晚上准备的惊喜菜单。"
  }
  ```
- **成功响应 (201 Created)**:
  ```json
  {
    "id": "cuid_menu_xyz",
    "name": "周末家庭大餐",
    "description": "为周六晚上准备的惊喜菜单。",
    "ownerId": "cuid_user_12345",
    "createdAt": "2023-10-27T13:00:00.000Z"
  }
  ```

#### 3.2 获取我的菜单列表
- **Endpoint**: `GET /menus`
- **描述**: 获取我创建或协作的所有菜单列表。
- **权限**: Authenticated User
- **成功响应 (200 OK)**:
  ```json
  [
    {
      "id": "cuid_menu_xyz",
      "name": "周末家庭大餐",
      "dishCount": 0,
      "collaboratorCount": 0,
      "isOwner": true
    }
  ]
  ```

#### 3.3 获取菜单详情
- **Endpoint**: `GET /menus/:id`
- **权限**: Owner or Collaborator
- **成功响应 (200 OK)**:
  ```json
  {
    "id": "cuid_menu_xyz",
    "name": "周末家庭大餐",
    "description": "...",
    "owner": {
      "id": "cuid_user_12345",
      "username": "new_user"
    },
    "dishes": [
        { "id": "cuid_dish_abcde", "name": "麻婆豆腐" }
    ],
    "collaborators": [
        { 
          "user": { "id": "cuid_user_67890", "username": "friend" },
          "permission": "EDIT"
        }
    ]
  }
  ```
  
#### 3.4 向菜单中添加/移除菜品
- **Endpoint**: `POST /menus/:id/dishes`
- **权限**: Owner or Collaborator (with 'EDIT' permission)
- **请求体 (Body)**:
  ```json
  {
    "add": ["cuid_dish_pqr"],
    "remove": ["cuid_dish_mno"]
  }
  ```
- **成功响应 (200 OK)**:
  ```json
  {
    "message": "Menu updated successfully.",
    "menuId": "cuid_menu_xyz",
    "updatedDishCount": 1
  }
  ```

#### 3.5 共享菜单
- **Endpoint**: `POST /menus/:id/share`
- **描述**: 邀请其他用户协作编辑或查看菜单。
- **权限**: Owner
- **请求体 (Body)**:
  ```json
  {
    "email": "friend@example.com",
    "permission": "EDIT"
  }
  ```
- **成功响应 (201 Created)**: 返回新的协作者关系对象。
  ```json
  {
      "user": { "id": "cuid_user_67890", "username": "friend" },
      "permission": "EDIT"
  }
  ```

#### 3.6 发送菜单给朋友（点菜）
- **Endpoint**: `POST /menus/:id/send`
- **描述**: 生成一个唯一的、可公开分享的链接。
- **权限**: Owner or Collaborator
- **请求体 (Body)**: (可选)
  ```json
  {
    "message": "这周末就靠你啦！"
  }
  ```
- **成功响应 (200 OK)**:
  ```json
  {
    "shareableLink": "https://app.example.com/public-menu/share-token-1a2b3c" 
  }
  ```

---

### 4. 日历 (Calendar)

#### 4.1 获取日历视图数据
- **Endpoint**: `GET /calendar`
- **描述**: 获取指定日期范围内的菜单规划。
- **权限**: Authenticated User
- **查询参数 (Query Params)**: `?startDate=2023-11-01&endDate=2023-11-30`
- **成功响应 (200 OK)**: (key 为日期的对象)
  ```json
  {
    "2023-11-20": {
      "dishes": [ { "id": "cuid_dish_abcde", "name": "麻婆豆腐", "entryId": "cuid_entry_1" } ],
      "marks": [ { "id": "cuid_mark_1", "userId": "cuid_user_12345", "emoji": "👍" } ]
    },
    "2023-11-22": {
      "dishes": [ { "id": "cuid_dish_xyz", "name": "宫保鸡丁", "entryId": "cuid_entry_2" } ],
      "marks": []
    }
  }
  ```

#### 4.2 在指定日期添加/移除菜品
- **Endpoint**: `POST /calendar/entries`
- **权限**: Authenticated User
- **请求体 (Body)**:
  ```json
  {
    "date": "2023-11-21",
    "dishId": "cuid_dish_pqr",
    "action": "ADD"
  }
  ```
  或者
  ```json
  {
    "entryId": "cuid_entry_1",
    "action": "REMOVE"
  }
  ```
- **成功响应 (200 OK)**: 返回更新后的当天数据。
  ```json
  {
    "date": "2023-11-21",
    "dishes": [ { "id": "cuid_dish_pqr", "name": "红烧肉", "entryId": "cuid_entry_3" } ],
    "marks": []
  }
  ```

#### 4.3 添加/更新个性标记
- **Endpoint**: `POST /calendar/marks`
- **权限**: Authenticated User
- **请求体 (Body)**:
  ```json
  {
    "date": "2023-11-20",
    "emoji": "🎉"
  }
  ```
- **成功响应 (200 OK)**: 返回创建/更新后的标记对象。
  ```json
  {
    "id": "cuid_mark_2",
    "date": "2023-11-20",
    "userId": "cuid_user_12345",
    "emoji": "🎉"
  }
  ```

---

### 5. 文件上传 (Uploads)

#### 5.1 上传图片
- **Endpoint**: `POST /uploads/image`
- **描述**: 上传单个图片文件。服务器将保存文件并返回可访问的相对 URL。
- **权限**: Authenticated User
- **请求类型**: `multipart/form-data`
- **表单字段 (Form Field)**:
  - `file`: (File) 要上传的图片文件。
- **成功响应 (201 Created)**:
  ```json
  {
    "message": "File uploaded successfully",
    "url": "/uploads/images/cuid_user_12345/1678886400000-cover.jpg"
  }
  ```

---

### 6. AI 服务 (Future)

#### 6.1 识别图片中的菜品
- **Endpoint**: `POST /ai/recognize-dish`
- **描述**: (占位接口) 上传一张图片，返回可能的菜品识别结果。
- **权限**: Authenticated User
- **请求体 (Body)**:
  ```json
  {
    "imageUrl": "/uploads/images/cuid_user_12345/some-dish-to-recognize.jpg"
  }
  ```
- **成功响应 (200 OK) (Mocked)**:
  ```json
  {
    "suggestions": [
      { 
        "name": "麻婆豆腐", 
        "confidence": 0.92, 
        "matchedDish": { "id": "cuid_dish_abcde", "name": "麻婆豆腐" }
      },
      { 
        "name": "水煮肉片", 
        "confidence": 0.75, 
        "matchedDish": null 
      }
    ],
    "nutrition": {
        "calories": "350kcal",
        "protein": "20g",
        "fat": "25g",
        "carbs": "10g"
    }
  }
  ```




