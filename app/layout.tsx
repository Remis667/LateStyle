import "@fontsource-variable/inter";
import "@fontsource-variable/oswald";
import Intro from "./intro";
import Shell from "./shell";
import "./style.css";
import "./interaction.css";
import "./arena.css";
import "./ash.css";
import "./intro.css";
export const metadata = {
  title: "late — GTA 5 RP",
  description: "Статистика игроков, семей и ВЗП GTA 5 RP · DEMO",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <Intro />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
