import api from './api';
import type {
  ApiMaterial,
  ApiMaterialVersion,
  MaterialReviewStatus,
  MaterialStatus,
} from './materials';

export type { MaterialReviewStatus, MaterialStatus };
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

export interface UpdateMaterialPayload {
  title: string;
  author?: string;
  description?: string;
  subjectId?: string;
  materialTypeId?: string;
}

export interface MaterialFilterParams {
  q?: string;
  subjectId?: string;
  materialTypeId?: string;
  reviewStatus?: MaterialReviewStatus | '';
  status?: MaterialStatus | '';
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

  async listAll(
    params?: MaterialFilterParams
  ): Promise<MaterialPageResponse> {
    const response = await api.get<MaterialPageResponse>('/materials', {
      params: {
        q: params?.q?.trim() || undefined,
        subjectId: params?.subjectId || undefined,
        materialTypeId: params?.materialTypeId || undefined,
        reviewStatus: params?.reviewStatus || undefined,
        status: params?.status || undefined,
        page: params?.page ?? 0,
        size: params?.size ?? 10,
      },
    });
    return response.data;
  },

  async listMine(
    params?: MaterialFilterParams
  ): Promise<MaterialPageResponse> {
    const response = await api.get<MaterialPageResponse>('/materials/my', {
      params: {
        q: params?.q?.trim() || undefined,
        subjectId: params?.subjectId || undefined,
        materialTypeId: params?.materialTypeId || undefined,
        reviewStatus: params?.reviewStatus || undefined,
        page: params?.page ?? 0,
        size: params?.size ?? 10,
      },
    });
    return response.data;
  },

  async approve(id: string): Promise<MaterialResponse> {
    const response = await api.post<MaterialResponse>(
      `/materials/${id}/approve`
    );
    return response.data;
  },

  async reject(id: string, reason: string): Promise<MaterialResponse> {
    const response = await api.post<MaterialResponse>(
      `/materials/${id}/reject`,
      { reason }
    );
    return response.data;
  },

  async archive(id: string): Promise<void> {
    await api.post(`/materials/${id}/archive`);
  },

  async update(
    id: string,
    payload: UpdateMaterialPayload
  ): Promise<MaterialResponse> {
    const response = await api.patch<MaterialResponse>(
      `/materials/${id}`,
      payload
    );
    return response.data;
  },

  async uploadVersion(
    id: string,
    file: File
  ): Promise<MaterialVersionResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post<MaterialVersionResponse>(
      `/materials/${id}/versions`,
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

  async retryBlockchain(versionId: string): Promise<MaterialVersionResponse> {
    const response = await api.post<MaterialVersionResponse>(
      `/materials/versions/${versionId}/retry-blockchain`
    );
    return response.data;
  },

  async getDetail(id: string): Promise<MaterialDetailResponse> {
    const response = await api.get<MaterialDetailResponse>(`/materials/${id}`);
    return response.data;
  },

  async fetchLatestFile(id: string, filename: string): Promise<File> {
    const response = await api.get<Blob>(`/materials/${id}/download`, {
      responseType: 'blob',
    });
    return new File([response.data], filename, { type: 'application/pdf' });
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
