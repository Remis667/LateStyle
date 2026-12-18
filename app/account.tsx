import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, AlertCircle, ShieldCheck } from "lucide-react";
import { useSite } from "./shell";
import { Confirm, Skeleton, Spinner, useNotify, useGuard } from "./feedback";

export function Account() {
  const { email, setEmail, t, ready, failed, retry } = useSite();
  const [discordStatus, setDiscordStatus] = useState("");
  useEffect(() => {
    setDiscordStatus(
      new URLSearchParams(window.location.search).get("discord") ?? "",
    );
  }, []);
  const discordMessage = {
    setup: t(
      "Вход через Discord ещё не настроен на сервере.",
      "Discord sign-in is not configured on the server yet.",
    ),
    cancelled: t(
      "Вход через Discord отменён.",
      "Discord sign-in was cancelled.",
    ),
    failed: t(
      "Не удалось войти через Discord. Попробуйте снова.",
      "Discord sign-in failed. Try again.",
    ),
  }[discordStatus];
  const [register, toggle] = useState(false);
  const [visible, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [confirm, setConfirm] = useState(false);
  const [address, change] = useState("");
  const [password, edit] = useState("");
  const [touched, touch] = useState({ email: false, password: false });
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const notify = useNotify();
  useGuard(
    busy || (!email && register && !!(password || address)),
    busy
      ? t(
          "Запрос обрабатывается. Покинуть страницу?",
          "Request pending. Leave the page?",
        )
      : t(
          "Данные регистрации будут потеряны. Выйти?",
          "Discard registration details?",
        ),
  );
  const mailError = !address
    ? t("Введите email", "Enter your email")
    : !/^\S+@[^\s@]+\.[^\s@]+$/.test(address) ||
        address.indexOf("@") !== address.lastIndexOf("@")
      ? t(
          "Введите адрес в формате name@example.com",
          "Use the format name@example.com",
        )
      : conflict
        ? t(
            "Этот адрес уже зарегистрирован. Войдите в аккаунт.",
            "Email already registered. Sign in instead.",
          )
        : "";
  const passwordError = !password
    ? t("Введите пароль", "Enter your password")
    : password.length < 10
      ? t("Нужно ещё символов — ", "More characters needed — ") +
        (10 - password.length)
      : "";
  const passwordTitle = visible
    ? t("Скрыть пароль", "Hide password")
    : t("Показать пароль", "Show password");
  const repeat = () =>
    notify(
      t(
        "Запрос уже отправлен. Дождитесь ответа.",
        "Request already sent. Please wait.",
      ),
      "info",
    );
  async function send() {
    if (locked.current) return repeat();
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify(
          email
            ? { action: "logout" }
            : {
                action: register ? "register" : "login",
                email: address,
                password,
              },
        ),
      });
      if (!result.ok) {
        const reason =
          result.status === 429
            ? t(
                "Слишком много попыток. Повторите через 15 минут.",
                "Too many attempts. Try again in 15 minutes.",
              )
            : result.status === 409
              ? t("Адрес уже зарегистрирован", "Email already registered")
              : result.status === 401
                ? t("Неверный email или пароль", "Incorrect email or password")
                : t(
                    "Запрос не выполнен. Попробуйте снова.",
                    "Request failed. Please try again.",
                  );
        if (result.status === 409) setConflict(true);
        else setError(reason);
        notify(reason, "error");
        return;
      }
      const data = await result.json();
      setEmail(data.email || "");
      notify(
        email
          ? t("Вы вышли из аккаунта", "Signed out")
          : register
            ? t("Аккаунт создан", "Account created")
            : t("Вы вошли в аккаунт", "Signed in"),
      );
      toggle(false);
      change("");
      edit("");
      show(false);
      touch({ email: false, password: false });
    } catch {
      const reason = t(
        "Ответ не получен. Проверьте соединение и обновите страницу.",
        "No response. Check the connection and refresh.",
      );
      setError(reason);
      notify(reason, "error");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  if (!ready)
    return (
      <section className="card padded form">
        <Skeleton title={t("Проверяем сеанс", "Checking session")} rows={3} />
      </section>
    );
  if (failed)
    return (
      <section className="card form padded empty" role="alert">
        <AlertCircle />
        <h2>{t("Не удалось проверить сеанс", "Session check failed")}</h2>
        <button className="btn" onClick={retry}>
          {t("Повторить", "Retry")}
        </button>
      </section>
    );
  return (
    <form
      className="card padded form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (locked.current) return repeat();
        if (email) {
          setConfirm(true);
          return;
        }
        touch({ email: true, password: true });
        if (mailError || passwordError) {
          e.currentTarget
            .querySelector<HTMLInputElement>(mailError ? "#mail" : "#password")
            ?.focus();
          return;
        }
        void send();
      }}
    >
      <h1>
        {email
          ? t("Личный кабинет", "Account")
          : register
            ? t("Регистрация", "Register")
            : t("Вход", "Sign in")}
      </h1>
      {discordMessage && !email && <p role="alert">{discordMessage}</p>}
      {email ? (
        <>
          <b>{email}</b>
          <p>
            <ShieldCheck size={16} />{" "}
            {email.startsWith("Discord · ")
              ? t("Вход через Discord", "Signed in with Discord")
              : t("Локальный аккаунт", "Local account")}
          </p>
        </>
      ) : (
        <>
          <p>
            {t(
              "Локальный DEMO-аккаунт. Используйте тестовые данные.",
              "Local DEMO account. Use test credentials.",
            )}
          </p>
          <div>
            <label htmlFor="mail">Email</label>
            <input
              id="mail"
              name="email"
              type="email"
              required
              maxLength={254}
              readOnly={busy}
              autoComplete="email"
              aria-invalid={touched.email && !!mailError}
              aria-describedby="mail-error"
              value={address}
              onChange={(e) => {
                change(e.target.value.trim());
                setConflict(false);
                setError("");
              }}
              onBlur={() => touch((v) => ({ ...v, email: true }))}
            />
            <span className="fieldError" id="mail-error" aria-live="polite">
              {touched.email && mailError}
            </span>
          </div>
          <div>
            <label htmlFor="password">{t("Пароль", "Password")}</label>
            <div className="password">
              <input
                id="password"
                name="password"
                type={visible ? "text" : "password"}
                required
                minLength={10}
                maxLength={128}
                readOnly={busy}
                autoComplete={register ? "new-password" : "current-password"}
                aria-invalid={touched.password && !!passwordError}
                aria-describedby="password-error"
                value={password}
                onChange={(e) => {
                  edit(e.target.value);
                  setError("");
                }}
                onBlur={() => touch((v) => ({ ...v, password: true }))}
              />
              <button
                className="plain"
                type="button"
                title={passwordTitle}
                aria-label={passwordTitle}
                aria-pressed={visible}
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            <span
              id="password-error"
              aria-live="polite"
              className={
                touched.password && passwordError ? "fieldError" : "hint"
              }
            >
              {(touched.password && passwordError) ||
                t("От 10 до 128 символов", "10 to 128 characters")}
            </span>
            {register && (
              <progress
                aria-label={t(
                  "Минимальная длина пароля",
                  "Minimum password length",
                )}
                value={Math.min(password.length, 10)}
                max={10}
              />
            )}
          </div>
        </>
      )}
      {error && (
        <div className="fieldError" role="alert">
          {error}
        </div>
      )}
      <button
        className="btn"
        type="submit"
        aria-disabled={busy}
        aria-busy={busy}
      >
        {busy ? (
          <>
            <Spinner />
            {t("Отправка…", "Sending…")}
          </>
        ) : email ? (
          t("Выйти", "Sign out")
        ) : register ? (
          t("Создать аккаунт", "Create account")
        ) : (
          t("Войти", "Sign in")
        )}
      </button>
      {!email && (
        <button
          type="button"
          className="more"
          disabled={busy}
          onClick={() => {
            toggle(!register);
            setError("");
            setConflict(false);
            show(false);
            touch({ email: false, password: false });
          }}
        >
          {register
            ? t("Уже есть аккаунт", "Sign in instead")
            : t("Зарегистрироваться", "Register")}
        </button>
      )}
      {confirm && (
        <Confirm
          title={t("Выйти из аккаунта?", "Sign out?")}
          message={t(
            "Текущий сеанс на этом устройстве завершится.",
            "This session will end on this device.",
          )}
          accept={t("Выйти", "Sign out")}
          cancel={t("Остаться", "Stay")}
          onClose={(yes) => {
            setConfirm(false);
            if (yes) void send();
          }}
        />
      )}
    </form>
  );
}
