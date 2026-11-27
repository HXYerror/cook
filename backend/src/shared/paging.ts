export function pagination(pageInput?: string, limitInput?: string) {
  const page = Math.max(1, Math.min(100000, Math.floor(Number(pageInput) || 1)));
  const limit = Math.max(1, Math.min(100, Math.floor(Number(limitInput) || 20)));
  return { page, limit, skip: (page - 1) * limit };
}
export function paged<T>(data: T[], totalItems: number, page: number, limit: number) {
  return { data, meta: { totalItems, itemCount: data.length, itemsPerPage: limit, totalPages: Math.ceil(totalItems / limit), currentPage: page } };
}
