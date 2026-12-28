import "@prom/layout/login.css";

import { Header } from "@prom/layout";
import { LoginForm } from "@prom/auth/login";
import { platformModules } from "../../../app/modules/registry";
import { Link } from "react-router-dom";

export function LoginPage() {
  return (
    <>
      <title>Вход в PROM · ШПИУ</title>
      <Header />
      <main className="login-page">
        <section className="login-shell" aria-labelledby="login-title">
          <div className="login-copy">
            <h1 id="login-title">Вход в PROM</h1>
            <p>Выберите роль для демо или введите университетскую почту.</p>
            {platformModules.length > 1 && (
              <Link className="button button-secondary" to="/">
                Выбрать сервис
              </Link>
            )}
          </div>
          <LoginForm />
        </section>
      </main>
    </>
  );
}
