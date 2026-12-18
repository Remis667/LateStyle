"use client";
import { useTransition } from "react";
import { AlertCircle } from "lucide-react";
import { useSite } from "../shell";
import { Spinner } from "../feedback";
export default function ErrorPage({ retry }: { retry: () => void }) {
  const { t } = useSite();
  const [pending, start] = useTransition();
  return (
    <section className="card empty" role="alert">
      <AlertCircle />
      <h2>{t("Страница не загрузилась", "Unable to load the page")}</h2>
      <button className="btn" disabled={pending} onClick={() => start(retry)}>
        {pending && <Spinner />}
        {t("Повторить", "Retry")}
      </button>
    </section>
  );
}
