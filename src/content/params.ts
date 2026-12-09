/** generateStaticParams helpers shared by the [locale]/[course]/… routes. */
import { getContentIndex } from "./loader";

export function courseParams() {
  return getContentIndex().courses.flatMap((c) => c.meta.locales.map((locale) => ({ locale, course: c.slug })));
}

export function itemParams() {
  const index = getContentIndex();
  const live = index.courses.flatMap((c) =>
    c.meta.locales.flatMap((locale) => c.modules.flatMap((m) => m.items.map((i) => ({ locale, course: c.slug, module: m.slug, item: i.slug })))),
  );
  // Old URLs of renamed items get a redirect page (§3.1).
  const redirects = index.redirects.flatMap((r) => {
    const [course, module, item] = r.from.split("/");
    const target = index.courses.find((c) => c.slug === r.to.split("/")[0]);
    return (target?.meta.locales ?? ["ro"]).map((locale) => ({ locale, course, module, item }));
  });
  return [...live, ...redirects];
}
