import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/components/PageTitle";

export default function Index() {
  const { t } = useTranslation();

  return <PageTitle title={t("pageTitles.home")} />;
}
