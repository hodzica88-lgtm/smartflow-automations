export type LeadStatus = "new" | "contacted" | "successful" | "unsuccessful";
export type NotificationType = "info" | "success" | "warning" | "alert";
export type CompanyAccessStatus = "ok" | "missing-company" | "missing-permission" | "technical";

export class CompanyAccessError extends Error {
  code: CompanyAccessStatus;

  constructor(code: CompanyAccessStatus, message: string) {
    super(message);
    this.name = "CompanyAccessError";
    this.code = code;
  }
}

export const assertCompanyAccess = (rowCompanyId: string | null, expectedCompanyId: string | null) =>
  !!rowCompanyId && !!expectedCompanyId && rowCompanyId === expectedCompanyId;

export const normalizeLeadStatus = (status: string | null | undefined): LeadStatus => {
  switch (status) {
    case "contacted":
      return "contacted";
    case "successful":
      return "successful";
    case "unsuccessful":
      return "unsuccessful";
    case "new":
    default:
      return "new";
  }
};

export const normalizeNotificationType = (type: string | null | undefined): NotificationType => {
  switch (type) {
    case "success":
      return "success";
    case "warning":
      return "warning";
    case "alert":
      return "alert";
    case "info":
    default:
      return "info";
  }
};
