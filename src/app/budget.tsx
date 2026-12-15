import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/components/PageTitle";

export default function Budget() {
  const { t } = useTranslation();

  return <PageTitle title={t("pageTitles.budget")} />;
}
