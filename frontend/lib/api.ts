import {
  InvoiceEditorLine,
  InvoiceListItem,
  InvoiceMetrics,
  InvoiceModel,
  InvoiceTrendPoint,
  Item,
  LoginPayload,
  LoginResponse,
  MutationResponse,
  SignupPayload,
  TopItemPoint,
} from "@/lib/types";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api").replace(/\/+$/, "");

export const TOKEN_KEY = "invoice_app_token";
export const REMEMBER_KEY = "invoice_app_remember";
export const USER_KEY = "invoice_app_user";
export const COMPANY_KEY = "invoice_app_company";

class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const getToken = () => {
  if (typeof window === "undefined") {
    return null;
  }
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
};

function parseBody(raw: string, contentType: string | null) {
  if (!raw.trim()) {
    return null;
  }

  if (contentType?.includes("application/json")) {
    return JSON.parse(raw);
  }

  const looksLikeJson = /^[\[{"]/.test(raw.trim()) || raw.trim() === "true" || raw.trim() === "false";
  if (looksLikeJson) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }

  return raw;
}

function getErrorMessage(data: unknown, fallback: string) {
  if (typeof data === "string" && data.trim()) {
    return data;
  }

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.error === "string" && record.error) {
      return record.error;
    }
    if (typeof record.message === "string" && record.message) {
      return record.message;
    }
    if (typeof record.title === "string" && record.title) {
      return record.title;
    }

    const errors = record.errors;
    if (errors && typeof errors === "object") {
      const messages = Object.values(errors as Record<string, unknown>).flatMap((value) =>
        Array.isArray(value) ? value.map(String) : [String(value)],
      );
      if (messages.length) {
        return messages.join(" ");
      }
    }
  }

  return fallback;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers = new Headers(init?.headers);

  if (!headers.has("Content-Type") && !(init?.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  const raw = await response.text();
  const data = parseBody(raw, response.headers.get("Content-Type"));

  if (!response.ok) {
    throw new ApiError(response.status, getErrorMessage(data, response.statusText || "Something went wrong"));
  }

  if (response.status === 204 || data === null) {
    return {} as T;
  }

  return data as T;
}

function toInvoiceLines(lines: InvoiceEditorLine[]) {
  return lines.map(({ rowNo, itemID, description, quantity, rate, discountPct }) => ({
    rowNo,
    itemID,
    description,
    quantity,
    rate,
    discountPct,
  }));
}

export const api = {
  login: (payload: LoginPayload) =>
    apiRequest<LoginResponse>("/Auth/Login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  signup: (payload: SignupPayload) => {
    const formData = new FormData();
    formData.append("FirstName", payload.firstName.trim());
    formData.append("LastName", payload.lastName.trim());
    formData.append("Email", payload.email.trim());
    formData.append("Password", payload.password);
    formData.append("CompanyName", payload.companyName.trim());
    formData.append("Address", payload.address.trim());
    formData.append("City", payload.city.trim());
    formData.append("ZipCode", payload.zipCode.trim());
    formData.append("Industry", payload.industry.trim());
    formData.append("CurrencySymbol", payload.currencySymbol.trim());
    if (payload.logo instanceof File) {
      formData.append("logo", payload.logo);
    }

    return apiRequest<LoginResponse>("/Auth/Signup", {
      method: "POST",
      body: formData,
    });
  },
  getCompanyLogoUrl: (companyID: number) => apiRequest<string>(`/Auth/GetCompanyLogoUrl/${companyID}`),
  getItems: () => apiRequest<Item[]>("/Item/GetList"),
  getItemPictureUrl: (itemID: number) => apiRequest<string>(`/Item/Picture/${itemID}`),
  getItemPictureThumbnailUrl: (itemID: number) => apiRequest<string>(`/Item/PictureThumbnail/${itemID}`),
  updateItemPicture: (itemID: number, file: File) => {
    const formData = new FormData();
    formData.append("ItemID", String(itemID));
    formData.append("File", file);
    return apiRequest<void>("/Item/UpdateItemPicture", {
      method: "POST",
      body: formData,
    });
  },
  checkDuplicateItemName: async (itemName: string, excludeID?: number) => {
    const search = new URLSearchParams({ ItemName: itemName });
    if (excludeID && excludeID > 0) {
      search.set("ExcludeID", String(excludeID));
    }
    return apiRequest<boolean>(`/Item/CheckDuplicateItemName?${search.toString()}`);
  },
  saveItem: (item: Partial<Item>) => {
    const payload = {
      itemName: item.itemName?.trim() ?? "",
      description: item.description?.trim() ?? "",
      salesRate: Number(item.salesRate ?? 0),
      discountPct: Number(item.discountPct ?? 0),
      ...(item.itemID ? { itemID: item.itemID, updatedOn: item.updatedOn ?? null } : {}),
    };

    return apiRequest<MutationResponse>(item.itemID ? "/Item" : "/Item", {
      method: item.itemID ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteItem: (itemID: number) =>
    apiRequest<void>(`/Item/${itemID}`, {
      method: "DELETE",
    }),
  getInvoiceList: (fromDate?: string, toDate?: string, invoiceID?: number) => {
    const search = new URLSearchParams();
    if (invoiceID) search.set("InvoiceID", String(invoiceID));
    if (fromDate) search.set("fromDate", fromDate);
    if (toDate) search.set("toDate", toDate);
    const query = search.toString();
    return apiRequest<InvoiceListItem[]>(`/Invoice/GetList${query ? `?${query}` : ""}`);
  },
  getInvoice: (invoiceID: number) => apiRequest<InvoiceModel>(`/Invoice/${invoiceID}`),
  getInvoiceMetrics: async (fromDate?: string, toDate?: string) => {
    const search = new URLSearchParams();
    if (fromDate) search.set("fromDate", fromDate);
    if (toDate) search.set("toDate", toDate);
    const query = search.toString();
    const response = await apiRequest<InvoiceMetrics[]>(`/Invoice/GetMetrices${query ? `?${query}` : ""}`);
    return response[0] ?? { invoiceCount: 0, totalAmount: 0 };
  },
  getInvoiceTrend12m: (asOf?: string) =>
    apiRequest<InvoiceTrendPoint[]>(`/Invoice/GetTrend12m${asOf ? `?asOf=${encodeURIComponent(asOf)}` : ""}`),
  getInvoiceTopItems: (fromDate?: string, toDate?: string, topN = 5) => {
    const search = new URLSearchParams({ topN: String(topN) });
    if (fromDate) search.set("fromDate", fromDate);
    if (toDate) search.set("toDate", toDate);
    return apiRequest<TopItemPoint[]>(`/Invoice/TopItems?${search.toString()}`);
  },
  deleteInvoice: (invoiceID: number) =>
    apiRequest<void>(`/Invoice/${invoiceID}`, {
      method: "DELETE",
    }),
  saveInvoice: (payload: InvoiceModel) => {
    const body = {
      ...(payload.invoiceID > 0 ? { invoiceID: payload.invoiceID, updatedOn: payload.updatedOn ?? null } : {}),
      ...(payload.invoiceNo !== null && payload.invoiceNo !== undefined ? { invoiceNo: payload.invoiceNo } : {}),
      invoiceDate: payload.invoiceDate,
      customerName: payload.customerName.trim(),
      address: payload.address?.trim() || null,
      city: payload.city?.trim() || null,
      taxPercentage: Number(payload.taxPercentage ?? 0),
      notes: payload.notes?.trim() || "",
      lines: toInvoiceLines(payload.lines),
    };

    return apiRequest<MutationResponse<{ SubTotal: number; TaxAmount: number; InvoiceAmount: number }>>(
      payload.invoiceID > 0 ? "/Invoice" : "/Invoice/",
      {
        method: payload.invoiceID > 0 ? "PUT" : "POST",
        body: JSON.stringify(body),
      },
    );
  },
};

export { ApiError };
