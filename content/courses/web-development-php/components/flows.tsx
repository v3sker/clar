import { WireStepper } from "./Wire";

/** Tema 1, slide 14: the six steps from address to page. */
export const RequestCycle = () => (
  <WireStepper
    title="De la adresă la pagină"
    steps={[
      { title: "Browserul cere", text: "Scrii adresa, iar browserul trimite o cerere HTTP.", browser: ["localhost/magazin/index.php"], to: "server", message: ["GET /magazin/index.php"] },
      { title: "Serverul identifică", text: "Serverul web găsește fișierul cerut și vede că este un script PHP.", server: ["magazin/index.php"], acts: "server" },
      { title: "PHP execută", text: "Interpretorul PHP execută instrucțiunile din fișier, de sus în jos.", server: ["$pret = 120;", "$total = $pret * 2;"], acts: "server" },
      { title: "PHP produce", text: "Rezultatul execuției este text HTML. Codul PHP nu mai apare în el.", server: ["<p>Total: 240 lei</p>"], acts: "server" },
      { title: "Serverul răspunde", text: "Serverul trimite HTML-ul cu un cod de stare.", server: ["<p>Total: 240 lei</p>"], to: "browser", message: ["200 OK", "<p>Total: 240 lei</p>"], tone: "success" },
      { title: "Browserul afișează", text: "Browserul interpretează HTML-ul și desenează pagina.", browser: ["Total: 240 lei"], acts: "browser" },
    ]}
  />
);

/** Tema 3, slide 46: Post/Redirect/Get. */
export const RedirectFlow = () => (
  <WireStepper
    title="Post/Redirect/Get"
    steps={[
      { title: "POST", text: "Trimiți formularul completat.", browser: ["index.php (formular)"], to: "server", message: ["POST /index.php", "name=Ana"] },
      { title: "Verificare", text: "Serverul verifică și salvează datele, o singură dată.", server: ["Ana: salvată"], acts: "server" },
      { title: "Redirect", text: "În loc de o pagină, serverul trimite o adresă nouă și codul 303.", server: ["Ana: salvată"], to: "browser", message: ["303 See Other", "Location: success.php"], tone: "success" },
      { title: "GET", text: "Browserul deschide singur adresa primită, cu o cerere GET.", browser: ["success.php"], server: ["Ana: salvată"], to: "server", message: ["GET /success.php"] },
      { title: "Reîncărcarea e sigură", text: "Dacă reîncarci pagina, se repetă doar GET-ul. Datele nu se trimit a doua oară.", browser: ["success.php"], server: ["Ana: salvată"], to: "server", message: ["GET /success.php"] },
    ]}
  />
);

/** Tema 4, slides 7–8: how the session id ties requests together. */
export const SessionFlow = () => (
  <WireStepper
    title="Cum te recunoaște serverul"
    steps={[
      { title: "Prima cerere", text: "Browserul nu are niciun identificator.", to: "server", message: ["GET /save.php"] },
      { title: "session_start()", text: "PHP creează o sesiune nouă, cu un identificator aleatoriu, și păstrează datele pe server.", server: ["sesiunea 7f3a…", 'name = "Ana"'], acts: "server" },
      { title: "Răspunsul", text: "Browserul primește doar identificatorul, într-un cookie. Numele nu călătorește.", browser: ["PHPSESSID = 7f3a…"], server: ["sesiunea 7f3a…", 'name = "Ana"'], to: "browser", message: ["Set-Cookie:", "PHPSESSID=7f3a…"], tone: "success" },
      { title: "A doua cerere", text: "Browserul atașează singur cookie-ul la fiecare cerere către același site.", browser: ["PHPSESSID = 7f3a…"], server: ["sesiunea 7f3a…", 'name = "Ana"'], to: "server", message: ["GET /profile.php", "Cookie: PHPSESSID=7f3a…"] },
      { title: "Starea revine", text: "PHP găsește sesiunea după identificator și umple din nou $_SESSION.", browser: ["PHPSESSID = 7f3a…"], server: ["$_SESSION", 'name = "Ana"'], acts: "server" },
    ]}
  />
);

/** Tema 4, slide 45: a forged request, without and with a token. */
export const CsrfFlow = () => (
  <WireStepper
    title="O cerere falsificată"
    steps={[
      { title: "Ana e conectată", text: "Browserul păstrează cookie-ul sesiunii pentru magazin.ro.", browser: ["magazin.ro", "PHPSESSID = 7f3a…"], server: ["sesiunea 7f3a…: Ana", "csrf = 91c0…"] },
      { title: "O altă pagină", text: "Ana deschide o pagină străină, care conține un formular ascuns către magazin.ro.", left: "Browser: pagină străină", browser: ["formular ascuns", "PHPSESSID = 7f3a…"], server: ["sesiunea 7f3a…: Ana", "csrf = 91c0…"], acts: "browser" },
      { title: "Cererea pleacă cu cookie", text: "Browserul poate atașa cookie-ul automat. Fără altă verificare, serverul ar crede că cererea vine de la Ana.", left: "Browser: pagină străină", browser: ["PHPSESSID = 7f3a…"], server: ["sesiunea 7f3a…: Ana", "csrf = 91c0…"], to: "server", message: ["POST /email.php", "Cookie: PHPSESSID=7f3a…", "fără csrf"], tone: "danger" },
      { title: "Tokenul lipsește", text: "Pagina străină nu poate citi tokenul din formularul adevărat, deci serverul refuză.", left: "Browser: pagină străină", server: ["csrf așteptat: 91c0…", "csrf primit: nimic"], to: "browser", message: ["403 Forbidden"], tone: "danger" },
    ]}
  />
);
