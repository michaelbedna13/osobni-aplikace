import widgetScript from "../../../widgets/scriptable/untrois-kalendar.js?raw";

/** Skript widgetu pro Scriptable se soukromou adresou. Doplní se až v telefonu: v repu ani na webu adresa není. */
export function widgetSource(feedUrl: string, appUrl: string): string {
  const feed = `${feedUrl}${feedUrl.includes("?") ? "&" : "?"}f=json`;
  return widgetScript
    .replace('const FEED = "__UNTROIS_FEED__";', `const FEED = ${JSON.stringify(feed)};`)
    .replace('const APP = "__UNTROIS_APP__";', `const APP = ${JSON.stringify(appUrl)};`);
}
