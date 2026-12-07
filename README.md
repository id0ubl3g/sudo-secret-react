# Sudo Secret React

<!-- markdownlint-disable MD033 -->

<div align="center">
  <img src=".github/sudo-secret-logo.png" alt="Sudo Secret Logo" width="130">
  <h1><b>Sudo Secret React</b></h1>
  <p>React frontend for a company password vault, with Google Workspace sign-in, passwords revealed one at a time and a full activity panel for administrators.</p>
  <p>
    <img src="https://img.shields.io/github/last-commit/id0ubl3g/sudo-secret-react?style=flat&logo=git&logoColor=white&color=0080ff" alt="Last Commit">
    <img src="https://img.shields.io/github/languages/top/id0ubl3g/sudo-secret-react?style=flat&color=0080ff" alt="Top Language">
    <img src="https://img.shields.io/github/languages/count/id0ubl3g/sudo-secret-react?style=flat&color=0080ff" alt="Languages Count">
  </p>
</div>

<p align="center">
  <img src=".github/credentials.png" alt="Credentials list with the sidebar, the filter button, the search, the Nova credencial button and every credential with its company, service, email, hidden password, when the password changed and by whom, and the copy, edit, activity and delete actions" width="100%">
</p>

<!-- markdownlint-enable MD033 -->

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Control Panel](#control-panel)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Manual Installation (Ubuntu/Debian)](#manual-installation-ubuntudebian)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [Example Use Case](#example-use-case)
  - [From Sign-In to Copying a Password](#from-sign-in-to-copying-a-password)
  - [Following Who Used a Password](#following-who-used-a-password)
- [How the Frontend Talks to the API](#how-the-frontend-talks-to-the-api)
- [How Revealing a Password Works](#how-revealing-a-password-works)
- [How Roles Shape the Interface](#how-roles-shape-the-interface)
- [License](#license)

## Overview

Sudo Secret React is the web client of the [Sudo Secret Flask API](https://github.com/id0ubl3g/sudo-secret-flask-api), built with React, TypeScript and Vite, with no UI library. People from the company's Google Workspace sign in with Google, and a new person waits for an administrator to approve the access. Once in, the team sees every credential of the organization in one list, searches and filters it by service and company, and reveals a password in a focused popup that hides it again after 20 seconds with an encryption animation. The **Envs** section keeps the `.env` files of each project and environment in the same vault, shown in a terminal where `sudo cat .env` decrypts the values on screen for 20 seconds. Every view, copy and change goes to the API's audit log, and administrators follow it in the **Painel de controle**: who is in, who saw or copied which password, when and from which device, over up to 6 months.

The screenshots in this README use made-up companies, people and data.

## Features

- Sign-in with Google through Google Identity Services. A person from an allowed domain who signs in for the first time asks for access and sees **Acesso solicitado**, then **Aguardando aprovação** on the next tries, until an administrator approves it
- Credentials list with every credential of the organization at once: company, service, email, the hidden password, when the password last changed and who changed it, and the actions the role allows (copy, edit, activity, delete)
- Search by company, service or email, plus a filter button next to it that opens a wide popover with **Agrupar por** (**Nenhum**, **Serviço** or **Empresa**) and checkboxes for each service and company in two columns, each with its count. The button shows how many filters are on and **Limpar tudo** turns them off. Nothing is kept between visits: the list always opens with every credential
- Grouped views fold each service or company into its own section, which can be collapsed, and drop the column that became the section title
- Password reveal in a spotlight: one password at a time, centered over a blurred page, with a ring that counts down 20 seconds, **Copiar** and **Fechar**. When the time ends, or on **Fechar**, the X, Esc or a click outside, the password scrambles into random characters before it hides
- Copying a password puts it in the clipboard and clears it 30 seconds later
- **Nova credencial** and **Editar credencial** forms where **Empresa** and **Serviço** open a dropdown of the names already in use, with how many credentials each one has, filtered as you type without accents or case. Typing a name in another case is saved with the spelling that already exists, so `microsoft 365` joins **Microsoft 365**
- Activity of each credential in a timeline: who created it and changed which field, with the old and new email, company or service, and every previous password, which administrators can reveal or copy in the same spotlight
- **Envs**: the `.env` files of each project and environment, listed by project (`~/nimbus-api`) with how many variables each has. The selected file opens in an Ubuntu-style terminal that runs `cat .env` and shows only the variable names with masked values. Pressing `sudo cat .env` (or Enter) types `sudo`, decrypts the values in place with the same scramble animation as the passwords and hides them again after 20 seconds, on **Ocultar** or on Esc
- Envs can be copied (the clipboard is cleared after 30 seconds) or downloaded as `<project>-<environment>.env`, and each read is logged as a view, copy or download
- **Novo .env** and editing open a nano-style editor with `^S` to save and `^X` to cancel, **Carregar arquivo** to import a local `.env`, a live count of variables and lines, and the project and environment picked from the names already in use. Errors show in a fixed line under the editor, so nothing moves
- Activity of each `.env` with the variables added (`+`), changed (`~`) and removed (`−`) in each version, never their values, and every previous version opened in the same terminal
- Sidebar that collapses into a rail of icons (kept between visits), and the logo or the name **Sudo Secret** that always brings back the credentials
- Profile menu with the account, the organization, the role and, for administrators, **Painel de controle** with a dot when someone is waiting for access
- Access token kept only in memory and refreshed through an `HttpOnly` cookie, so a reload keeps the session without the token ever touching `localStorage`
- A heartbeat every minute that tells the API the person is online

<!-- markdownlint-disable MD033 -->

<p align="center">
  <img src=".github/reveal.png" alt="Password spotlight over the blurred list, with Aurora Engenharia · Hostinger, the email, the password in large monospace type, the countdown ring at 18 seconds, Copiar and Fechar" width="100%">
</p>

<p align="center">
  <img src=".github/filters.png" alt="Filter popover grouped by Serviço, with Atera, Hostinger and Microsoft 365 checked in the service column, the company column next to it and the list behind it grouped into sections" width="100%">
</p>

<p align="center">
  <img src=".github/credential-form.png" alt="Nova credencial form with Aurora Engenharia picked as the company and the Serviço field open, listing the services already in use with their counts" width="100%">
</p>

<p align="center">
  <img src=".github/credential-activity.png" alt="Activity timeline of a credential, with a password change, an email change from the old address to the new one, an earlier password change and the creation, each previous password hidden with reveal and copy buttons" width="100%">
</p>

<p align="center">
  <img src=".github/envs.png" alt="Envs with the files grouped by project on the left and Nimbus API production open in an Ubuntu-style terminal running cat .env, every variable name shown with masked values and the sudo cat .env suggestion at the prompt" width="100%">
</p>

<p align="center">
  <img src=".github/env-reveal.png" alt="The same terminal after sudo cat .env, with the comments, keys and values of the file decrypted, the countdown ring at 19 seconds and Ocultar in the title bar" width="100%">
</p>

<p align="center">
  <img src=".github/env-form.png" alt="Editing Nimbus API production in a nano-style editor with the project and environment fields, Carregar arquivo, the variable and line count and the ^S Salvar and ^X Cancelar shortcuts" width="100%">
</p>

<p align="center">
  <img src=".github/env-activity.png" alt="Activity of a .env with two updates and the creation, each listing the variables added, changed and removed, and each previous version opened with sudo cat .env" width="100%">
</p>

<!-- markdownlint-enable MD033 -->

## Control Panel

Administrators open the **Painel de controle** from the profile menu. It is a large popup with its own sidebar and two sections:

- **Usuários**, with a badge counting the access requests. Requests come first, with when the person asked, how many times they tried again, the role and the access to grant and **Aprovar** or **Recusar**. Below them every user of the organization with their role, a tag when their access is limited (**Só credenciais** or **Só envs**) and whether they are online or when they were last seen. The ⋮ button on each row opens a menu to change the **Perfil** (**Leitor**, **Editor**, **Admin**) and the **Acesso** (**Credenciais e envs**, **Só credenciais**, **Só envs**), **Encerrar sessões** to sign them out everywhere and **Desativar** or **Reativar**. An administrator cannot change, disable or sign out their own account, and administrators always reach both areas
- **Atividade**, the audit log turned into control over people and passwords, for **Hoje**, **7 dias**, **30 dias**, **6 meses** or a range picked in **Datas** (up to 180 days), always in Brasília time:
  - A list of users on the left, searchable, with **Todos os usuários** on top, and for each person their logins, password accesses, failed sign-ins and last action
  - **Todos os usuários** shows the totals of views, copies, changes, deletions and active users, then three columns: **Últimos registros**, the whole log of the period in a list that loads more as it scrolls, grouped by day, filtered by kind of event and exported as CSV; **Acessos por dia** and **Horário**, stacked bar charts of views and copies; and **Quem mais acessa** and **Senhas mais acessadas**, the top 5 of each, where a person opens their own view
  - A person shows their profile, when the account was created and the last login, the totals of logins, failed sign-ins, views, copies, changes and deletions, their **Linha do tempo** with the same filter and CSV export, the hours of their logins and of their password accesses, the devices and IPs they used and every password they opened, with how many times and when
- Every event reads as a sentence (**Lucas Ferreira copiou a senha de Nimbus Labs · AWS Console**) with the browser, the system and the IP under it. Chart tooltips follow the pointer and never get cut by the panel, and the panel fits a laptop screen without scrolling the page

<!-- markdownlint-disable MD033 -->

<p align="center">
  <img src=".github/activity.png" alt="Atividade for all users over 30 days: the users list on the left, the totals strip, Últimos registros with today's events, the Acessos por dia and Horário charts and the Quem mais acessa and Senhas mais acessadas rankings" width="100%">
</p>

<p align="center">
  <img src=".github/activity-user.png" alt="Atividade of one user: profile, logins, failed sign-ins, views, copies, changes and deletions, the timeline grouped by day, the login and password access hours, devices and IPs, and the passwords the user opened" width="100%">
</p>

<p align="center">
  <img src=".github/users.png" alt="Usuários with an access request to approve with a role and an access, the users table with roles, Só envs and Só credenciais tags and online status, and the ⋮ menu of an editor open with Perfil, Acesso, Encerrar sessões and Desativar" width="100%">
</p>

<!-- markdownlint-enable MD033 -->

## Project Structure

```plaintext
└── sudo-secret-react/
  ├── .github/
  │   ├── activity-user.png
  │   ├── activity.png
  │   ├── credential-activity.png
  │   ├── credential-form.png
  │   ├── credentials.png
  │   ├── env-activity.png
  │   ├── env-form.png
  │   ├── env-reveal.png
  │   ├── envs.png
  │   ├── filters.png
  │   ├── login.png
  │   ├── reveal.png
  │   ├── sudo-secret-logo.png
  │   └── users.png
  ├── public/
  │   ├── apple-touch-icon.png
  │   ├── favicon-32.png
  │   ├── favicon-64.png
  │   ├── logo-192.png
  │   └── logo.png
  ├── src/
  │   ├── components/
  │   │   ├── ActivityOverview.tsx
  │   │   ├── ActivityPanel.tsx
  │   │   ├── Avatar.tsx
  │   │   ├── Combobox.tsx
  │   │   ├── ControlPanel.tsx
  │   │   ├── CredentialFilters.tsx
  │   │   ├── CredentialsPanel.tsx
  │   │   ├── EnvsPanel.tsx
  │   │   ├── EnvTerminal.tsx
  │   │   ├── Footer.tsx
  │   │   ├── icons.tsx
  │   │   ├── Modal.tsx
  │   │   ├── ProfileMenu.tsx
  │   │   ├── SecretSpotlight.tsx
  │   │   ├── StackedBars.tsx
  │   │   ├── UserMenu.tsx
  │   │   └── UsersPanel.tsx
  │   ├── lib/
  │   │   ├── api.ts
  │   │   ├── audit.tsx
  │   │   ├── auth.tsx
  │   │   ├── env.ts
  │   │   ├── feedback.tsx
  │   │   ├── format.ts
  │   │   └── google.ts
  │   ├── pages/
  │   │   ├── DashboardPage.tsx
  │   │   └── LoginPage.tsx
  │   ├── App.tsx
  │   ├── main.tsx
  │   ├── styles.css
  │   └── types.ts
  ├── .env.example
  ├── .gitignore
  ├── index.html
  ├── LICENSE
  ├── package-lock.json
  ├── package.json
  ├── README.md
  ├── tsconfig.app.json
  ├── tsconfig.json
  ├── tsconfig.node.json
  └── vite.config.ts
```

## Prerequisites

To run Sudo Secret React, use Ubuntu 22.04, 24.04 or 26.04 (or a similar Debian-based system) with Node.js 20.19+ or 22.12+ and npm. The [Sudo Secret Flask API](https://github.com/id0ubl3g/sudo-secret-flask-api) must be running, by default on `http://localhost:5000`, and a Google OAuth client of type Web application is needed for sign-in, the same one the API uses.

## Manual Installation (Ubuntu/Debian)

Update system & install base dependencies

```sh
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl
```

Install Node.js 22 from NodeSource:

```sh
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

For other systems, follow the official guide: [https://nodejs.org/en/download](https://nodejs.org/en/download)

## Environment Configuration

Configure environment variables

```sh
cp .env.example .env
```

Configure the variables in `.env`:

| Variable | Description |
| -------- | ----------- |
| `VITE_GOOGLE_CLIENT_ID` | Client ID of the Google OAuth client, the same value as `GOOGLE_CLIENT_ID` in the API |

The dev server forwards `/api` and `/health` to `http://localhost:5000`. To use another address, start it with `VITE_API_PROXY_TARGET`, for example `VITE_API_PROXY_TARGET=http://127.0.0.1:5050 npm run dev`.

Add `http://localhost:5173` (and the public domain on a server) to the authorized JavaScript origins of the Google OAuth client, in Google Cloud Console > APIs & Services > Credentials.

Sensitive credentials should not be committed to the repository.

## Running the Application

```sh
git clone https://github.com/id0ubl3g/sudo-secret-react
cd sudo-secret-react
npm install
npm run dev
```

The `npm run dev` command starts the Vite development server on `http://localhost:5173`, proxying the API on the same origin so the session cookies work.

| Command | Description |
| ------- | ----------- |
| `npm run dev` | Start the development server with the API proxy |
| `npm run build` | Type-check and build the production bundle into `dist/` |
| `npm run typecheck` | Type-check the code with TypeScript |
| `npm run preview` | Serve the production bundle locally |

On a server, clone this repository into `frontend/` inside the API and run the API's `make deploy`: it builds the app into `frontend/dist` and Caddy serves it with HTTPS on the same domain as the API.

## Example Use Case

### From Sign-In to Copying a Password

1. Start the API and the frontend, then open `http://localhost:5173`.
2. Press **Fazer login** and pick your company Google account. The first time, the screen shows that the access was requested; once an administrator approves it, sign in again.
3. The list opens with every credential. Type in the search, or open the filter button and pick **Agrupar por** **Serviço** to see each service in its own section.
4. Press the eye on a credential. The password opens in the spotlight with the 20 second ring; press **Copiar** to put it in the clipboard, which is cleared 30 seconds later.
5. Press **Fechar** or Esc, or wait for the ring to end: the password scrambles and hides.
6. With the `editor` role, press **Nova credencial**, pick the company and the service from the names already in use and fill in the email and the password.

<!-- markdownlint-disable MD033 -->

<p align="center">
  <img src=".github/login.png" alt="Sign-in page with the Sudo Secret banner on the left, listing encrypted passwords, access approved by an administrator and the history of every change, and the Google sign-in button on the right" width="100%">
</p>

<!-- markdownlint-enable MD033 -->

### Keeping a Project's .env

1. Open **Envs** in the sidebar and press **Novo .env**.
2. Type the project and the environment, or pick them from the ones already in use, then paste the file or press **Carregar arquivo**. Press `^S` or **Salvar**: the content is encrypted before it reaches the database.
3. The file shows in the list under its project. Its terminal runs `cat .env` with every value masked.
4. Press `sudo cat .env` or Enter to decrypt it for 20 seconds, or use the buttons above the terminal to copy or download it.
5. When a variable changes, press the pencil, edit it in the editor and save. As an administrator, the clock button shows which variables changed in each version and opens any previous one.

### Following Who Used a Password

1. As an administrator, open the profile menu at the bottom of the sidebar and choose **Painel de controle**.
2. In **Usuários**, approve the pending requests with the right role.
3. Open **Atividade** and pick the period. **Senhas mais acessadas** shows which passwords are used the most and **Quem mais acessa** who uses them.
4. Click a person to see their timeline, the hours they sign in and open passwords, the devices and IPs they used and every password they opened.
5. Filter **Linha do tempo** by **Cópias** or **Exclusões** and press **Exportar CSV** to keep the log of the period.

## How the Frontend Talks to the API

1. Every request goes to `/api/...` on the same origin: the Vite proxy in development and Caddy in production.
2. Google Identity Services returns an ID token, which is sent to `POST /api/auth/google`. The API answers with a short-lived access token in the body and a refresh token in an `HttpOnly` cookie, together with a `csrf_refresh_token` cookie.
3. The access token lives only in memory and goes in the `Authorization: Bearer` header. On a reload, or when the API answers `401`, the frontend calls `POST /api/auth/refresh` once with the `X-CSRF-TOKEN` header taken from the cookie and repeats the request; if that fails, the person is signed out.
4. The profile returned with the session carries the role and the permissions, which decide what the interface shows. The API checks them again on every request.
5. The CSV export is downloaded with the same token and saved with the name the API sends.

## How Revealing a Password Works

1. The list never holds passwords. The eye calls `POST /api/credentials/<id>/reveal` and the copy button calls `.../copy`, so each one is logged as a view or a copy.
2. The spotlight keeps only one password on screen. Opening another closes the first.
3. After 20 seconds, or when it is closed, the characters are replaced by random ones for about a second and settle into dots before the popup closes and the password leaves memory. **Copiar** and **Fechar** are locked during the animation.
4. A copied password is cleared from the clipboard after 30 seconds.
5. Previous passwords in a credential's activity use the same spotlight and are logged as `view_previous` and `copy_previous`.
6. Envs work the same way: the list only carries the variable names, `sudo cat .env` calls `POST /api/envs/<id>/reveal`, and the values scramble back into dots after 20 seconds. Copy and download call `.../copy` and `.../download`, and previous versions are logged as `env.view_previous` and `env.copy_previous`.

## How Roles Shape the Interface

| Role | What the interface shows |
| ---- | ------------------------ |
| `viewer` | The credentials list, search and filters, the reveal and copy of passwords, and the **Envs** terminal with reveal, copy and download |
| `editor` | Everything above and **Nova credencial**, **Novo .env** and editing both |
| `admin` | Everything above and delete, the activity of each credential and `.env` with their previous versions, and the **Painel de controle** with **Usuários** and **Atividade** |

Each user's access hides the area they cannot reach: with **Só credenciais** the sidebar has no **Envs**, and with **Só envs** it opens straight on **Envs**.

## License

This project is licensed under the terms of the [Apache License 2.0](http://www.apache.org/licenses/LICENSE-2.0). See the [LICENSE](./LICENSE) file for details.
