import api from './api';
import type { ApiMaterial, ApiMaterialVersion } from './materials';

export type MaterialResponse = ApiMaterial;
export type MaterialVersionResponse = ApiMaterialVersion;

export interface UploadMaterialPayload {
  title: string;
  author?: string;
  description?: string;
  subjectId?: string;
  materialTypeId?: string;
  file: File;
}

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
};
