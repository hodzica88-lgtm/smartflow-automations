export type LeadStatus = "new" | "contacted" | "successful" | "unsuccessful";
export type NotificationType = "info" | "success" | "warning" | "alert";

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
