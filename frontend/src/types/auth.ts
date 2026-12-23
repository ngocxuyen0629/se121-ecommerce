export type AuthTab = 'login' | 'register';

export interface LoginFormData {
  identifier: string; // Email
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
