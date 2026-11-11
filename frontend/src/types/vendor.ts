export type BusinessType = 'INDIVIDUAL' | 'COOPERATIVE' | 'ENTERPRISE';
export type VendorStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'LOCKED';
// Khớp với VendorResponse
export interface VendorProfile {
  id: number;
  email?: string | null;
  representativeName?: string | null;
  phoneNumber?: string | null;
  businessType?: BusinessType | null;
  name: string;
  province?: string | null;
  district?: string | null;
  ward?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  businessLicenseUrl?: string | null;
  idCardFrontUrl?: string | null;
  idCardBackUrl?: string | null;
  landUseCertUrl?: string | null;
  description?: string | null;
  avatarUrl?: string | null;
  status: VendorStatus;
  rejectionReason?: string | null;
  createdAt?: string | null;
}

// Khớp với VendorRegisterRequest
export interface VendorApplicationPayload {
  representativeName: string;
  phoneNumber: string;
  businessType: BusinessType;
  name: string;
  province: string;
  district: string;
  ward: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  businessLicenseUrl?: string;
  idCardFrontUrl?: string;
  idCardBackUrl?: string;
  landUseCertUrl?: string;
  description?: string;
  avatarUrl?: string;
}

export interface UploadedFile {
  url: string;
  fileName: string;
  size: number;
}
