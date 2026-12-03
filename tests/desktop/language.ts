import type { ElectronApplication } from "@playwright/test";

export async function firstWindowInChinese(application: ElectronApplication) {
  const page = await application.firstWindow();
  await page.getByRole("combobox", { name: /^(Language|语言)$/ }).selectOption("zh");
  return page;
}
