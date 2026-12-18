import "@fontsource-variable/inter";
import "@fontsource-variable/oswald";
import Shell from "./shell";
import "./style.css";
import "./interaction.css";
import "./arena.css";
import "./ash.css";
export const metadata = {
  title: "late — GTA 5 RP",
  description: "Статистика игроков, семей и ВЗП GTA 5 RP · DEMO",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
