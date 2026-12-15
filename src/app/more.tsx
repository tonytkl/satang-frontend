import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/components/PageTitle";

export default function More() {
  const { t } = useTranslation();

  return <PageTitle title={t("pageTitles.more")} />;
}
