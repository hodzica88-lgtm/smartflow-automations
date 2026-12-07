export type LanguageOption = "de" | "en";

export type LeadStatus = "new" | "contacted" | "successful" | "unsuccessful";

export type NotificationType = "info" | "success" | "warning" | "alert";

export type TeamMember = {
  id: string;
  name: string;
  role: string;
  status: string;
};

export type LeadRecord = {
  id: string;
  name: string;
  status: LeadStatus;
  type?: string;
  createdAt: string;
};

export type AppNotification = {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  createdAt: string;
  isRead?: boolean;
};
