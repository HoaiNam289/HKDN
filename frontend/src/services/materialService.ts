import api from './api';

export type MaterialStatus = 'ACTIVE' | 'ARCHIVED';
export type MaterialReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface MaterialVersionResponse {
  id: string;
  materialId: string;
  versionNumber: number;
  originalFilename: string;
  contentType: string;
  fileSize: number;
  contentHash: string;
  signatureId: string | null;
  uploadedById: string | null;
  uploadedByName: string | null;
  createdAt: string;
}

export interface MaterialResponse {
  id: string;
  title: string;
  author: string | null;
  description: string | null;
  subject: string | null;
  subjectId: string | null;
  subjectName: string | null;
  materialTypeId: string | null;
  materialTypeName: string | null;
  ownerId: string | null;
  ownerName: string | null;
  status: MaterialStatus;
  reviewStatus: MaterialReviewStatus;
  reviewedByName: string | null;
  reviewedAt: string | null;
  rejectReason: string | null;
  currentVersion: number;
  latestVersion: MaterialVersionResponse | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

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
