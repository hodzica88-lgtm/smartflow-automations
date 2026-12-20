import { expect, type Page } from "@playwright/test";

export const declineAnalyticsConsent = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  const declineButton = page.getByRole("button", { name: /^(Ablehnen|Decline)$/ });
  const consentAlreadyChosen = await page.evaluate(() =>
    document.cookie
      .split(";")
      .some((cookie) => cookie.trim().startsWith("varnito_analytics_consent=")),
  );
  if (consentAlreadyChosen) {
    await expect(declineButton).toHaveCount(0, { timeout: 10_000 });
    return;
  }

  await expect(declineButton).toBeVisible();
  await declineButton.click();
  await expect(declineButton).toHaveCount(0, { timeout: 10_000 });
};
