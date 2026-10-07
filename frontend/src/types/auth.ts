export type AuthTab = 'login' | 'register';

export interface LoginFormData {
  identifier: string; // Phone or Email
  password: string;
  rememberMe: boolean;
}

export interface RegisterFormData {
  fullName: string;
  identifier: string;
  password: string;
  referralCode?: string;
  agreeTerms: boolean;
}
