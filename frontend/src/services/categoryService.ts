import api from './api';

export type CategoryResource = 'subjects' | 'material-types';

export interface CategoryItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryPayload {
  code: string;
  name: string;
  description?: string;
  active?: boolean;
}

export interface PageResponse<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export const categoryService = {
  async list(
    resource: CategoryResource,
    params?: { q?: string; page?: number; size?: number; sort?: string }
  ): Promise<PageResponse<CategoryItem>> {
    const response = await api.get<PageResponse<CategoryItem>>(`/${resource}`, {
      params: {
        q: params?.q?.trim() || undefined,
        page: params?.page ?? 0,
        size: params?.size ?? 10,
        sort: params?.sort ?? 'createdAt,desc',
      },
    });
    return response.data;
  },

  async listActive(resource: CategoryResource): Promise<CategoryItem[]> {
    const response = await api.get<CategoryItem[]>(`/${resource}/active`);
    return response.data;
  },

  async create(
    resource: CategoryResource,
    payload: CategoryPayload
  ): Promise<CategoryItem> {
    const response = await api.post<CategoryItem>(`/${resource}`, payload);
    return response.data;
  },

  async update(
    resource: CategoryResource,
    id: string,
    payload: CategoryPayload
  ): Promise<CategoryItem> {
    const response = await api.put<CategoryItem>(`/${resource}/${id}`, payload);
    return response.data;
  },

  async deactivate(resource: CategoryResource, id: string): Promise<void> {
    await api.delete(`/${resource}/${id}`);
  },
};
