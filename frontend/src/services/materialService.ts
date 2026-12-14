import api from './api';
import type { ApiMaterial, ApiMaterialVersion } from './materials';

export type MaterialResponse = ApiMaterial;
export type MaterialVersionResponse = ApiMaterialVersion;

export interface MaterialDetailResponse extends MaterialResponse {
  versions: MaterialVersionResponse[];
}

export interface MaterialPageResponse {
  content: MaterialResponse[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface UploadMaterialPayload {
  title: string;
  author?: string;
  description?: string;
  subjectId?: string;
  materialTypeId?: string;
  file: File;
}

export interface MaterialFilterParams {
  q?: string;
  subjectId?: string;
  materialTypeId?: string;
  page?: number;
  size?: number;
}

const triggerBrowserDownload = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const materialService = {
  async upload(payload: UploadMaterialPayload): Promise<MaterialResponse> {
    const formData = new FormData();
    formData.append('title', payload.title);
    if (payload.author) formData.append('author', payload.author);
    if (payload.description) formData.append('description', payload.description);
    if (payload.subjectId) formData.append('subjectId', payload.subjectId);
    if (payload.materialTypeId) {
      formData.append('materialTypeId', payload.materialTypeId);
    }
    formData.append('file', payload.file);

    const response = await api.post<MaterialResponse>(
      '/materials/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 30000,
      }
    );
    return response.data;
  },

  async getLibrary(
    params?: MaterialFilterParams,
    signal?: AbortSignal
  ): Promise<MaterialPageResponse> {
    const response = await api.get<MaterialPageResponse>('/materials/library', {
      params: {
        q: params?.q?.trim() || undefined,
        subjectId: params?.subjectId || undefined,
        materialTypeId: params?.materialTypeId || undefined,
        page: params?.page ?? 0,
        size: params?.size ?? 9,
        sort: ['createdAt,desc', 'id,asc'],
      },
      paramsSerializer: { indexes: null },
      signal,
    });
    return response.data;
  },

  async getDetail(id: string): Promise<MaterialDetailResponse> {
    const response = await api.get<MaterialDetailResponse>(`/materials/${id}`);
    return response.data;
  },

  async downloadLatest(id: string, fallbackFilename: string): Promise<void> {
    const response = await api.get<Blob>(`/materials/${id}/download`, {
      responseType: 'blob',
    });
    triggerBrowserDownload(response.data, fallbackFilename);
  },

  async downloadVersion(
    versionId: string,
    fallbackFilename: string
  ): Promise<void> {
    const response = await api.get<Blob>(
      `/materials/versions/${versionId}/download`,
      {
        responseType: 'blob',
      }
    );
    triggerBrowserDownload(response.data, fallbackFilename);
  },
};
