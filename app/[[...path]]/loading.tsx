"use client";
import { Skeleton } from "../feedback";
import { useSite } from "../shell";
export default function Loading() {
  const { t } = useSite();
  return (
    <section className="card padded">
      <Skeleton title={t("Загрузка страницы", "Loading page")} rows={7} />
    </section>
  );
}
