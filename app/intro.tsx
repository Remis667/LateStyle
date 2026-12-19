// Decide before the first paint, independently of React hydration.
const startIntro = `(() => {
  const intro = document.currentScript.parentElement;

  try {
    const key = "late:intro:v2";
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {}
  let lang = navigator.language;
  try { lang = localStorage.getItem("lang") || lang; } catch {}
  intro.dataset.language = lang.startsWith("en") ? "en" : "ru";
  const preload = new Image();
  preload.fetchPriority = "high";
  preload.src = "/intro.webp?v=30";
  intro.addEventListener("animationstart", e => {
    if (e.animationName === "lateDepart") intro.dataset.revealing = "";
  });
  const blockScroll = e => e.preventDefault();
  intro.addEventListener("wheel", blockScroll, { passive: false });
  const finish = () => {
    intro.removeEventListener("wheel", blockScroll);
    delete intro.dataset.language;
    delete intro.dataset.revealing;
    document.removeEventListener("keydown", skip);
  };
  function skip(e) {
    if (e.key === "Escape" || e.key === "Tab") finish();
  }
  document.addEventListener("keydown", skip);
  intro.addEventListener("click", finish, { once: true });
  intro.addEventListener("animationend", e => {
    if (e.target === intro) finish();
  });
  setTimeout(finish, 3000);
})();`;

export default function Intro() {
  return (
    <div className="lateIntro" aria-hidden="true" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: startIntro }} />
      <div className="lateSequence">
        <div className="lateMark" />
        <p lang="ru">
          Статистика игроков и семей GTA 5 RP
          <br />
          Карты и тактики ВЗП
        </p>
        <p lang="en">
          GTA 5 RP player and family stats
          <br />
          VZP maps and tactics
        </p>
        <div className="lateTrack">
          <span />
        </div>
      </div>
    </div>
  );
}
