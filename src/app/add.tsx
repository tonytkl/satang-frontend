import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/components/PageTitle";

export default function AddTransaction() {
  const { t } = useTranslation();

  return <PageTitle title={t("pageTitles.addTransaction")} />;
}
