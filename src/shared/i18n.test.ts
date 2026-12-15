import { describe, expect, it } from "@jest/globals";
import i18n from "@/shared/i18n";

describe("i18n", () => {
  it("defaults to English and translates page titles into Thai", async () => {
    expect(i18n.language).toBe("en");
    expect(i18n.t("pageTitles.home")).toBe("Home");
    expect(i18n.t("pageTitles.dashboard")).toBe("Dashboard");
    expect(i18n.t("pageTitles.addTransaction")).toBe("Add transaction");
    expect(i18n.t("pageTitles.budget")).toBe("Budget");
    expect(i18n.t("pageTitles.more")).toBe("More");

    await i18n.changeLanguage("th");

    expect(i18n.t("pageTitles.home")).toBe("หน้าหลัก");
    expect(i18n.t("pageTitles.dashboard")).toBe("ภาพรวม");
    expect(i18n.t("pageTitles.addTransaction")).toBe("เพิ่มรายการ");
    expect(i18n.t("pageTitles.budget")).toBe("งบประมาณ");
    expect(i18n.t("pageTitles.more")).toBe("เพิ่มเติม");

    await i18n.changeLanguage("en");
  });
});
