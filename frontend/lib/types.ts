export type AuthUser = {
  userID: number;
  firstName: string;
  lastName?: string;
  email: string;
};

export type AuthCompany = {
  companyID: number;
  companyName: string;
  currencySymbol: string;
};

export type LoginPayload = {
  email: string;
  password: string;
  rememberMe: boolean;
};

export type LoginResponse = {
  token: string;
  user: AuthUser;
  company: AuthCompany;
};

export type SignupPayload = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  companyName: string;
  address: string;
  city: string;
  zipCode: string;
  industry: string;
  currencySymbol: string;
  logo?: File | null;
};

export type Item = {
  primaryKeyID?: number;
  itemID: number;
  itemName: string;
  description?: string | null;
  salesRate: number;
  discountPct: number;
  createdOn?: string | null;
  updatedOn?: string | null;
};

export type InvoiceListItem = {
  primaryKeyID?: number;
  invoiceID: number;
  invoiceNo: number | string;
  invoiceDate: string;
  customerName: string;
  subTotal: number;
  taxPercentage: number;
  taxAmount: number;
  invoiceAmount: number;
  updatedOn?: string | null;
};

export type InvoiceMetrics = {
  invoiceCount: number;
  totalAmount: number;
};

export type InvoiceTrendPoint = {
  monthStart: string;
  invoiceCount: number;
  amountSum: number;
};

export type TopItemPoint = {
  itemID: number | null;
  itemName: string;
  amountSum: number;
};

export type InvoiceEditorLine = {
  rowNo: number;
  itemID: number | null;
  description: string;
  quantity: number;
  rate: number;
  discountPct: number;
  amount?: number;
};

export type InvoiceModel = {
  primaryKeyID?: number;
  invoiceID: number;
  invoiceNo?: number | null;
  invoiceDate: string;
  customerName: string;
  address?: string | null;
  city?: string | null;
  taxPercentage: number;
  notes?: string | null;
  lines: InvoiceEditorLine[];
  subTotal?: number;
  taxAmount?: number;
  invoiceAmount?: number;
  updatedOn?: string | null;
};

export type MutationResponse<T = unknown> = {
  primaryKeyID: number;
  updatedOn: string | null;
  additionalResponseData: T | null;
  nofRecordsEffected: number;
};
