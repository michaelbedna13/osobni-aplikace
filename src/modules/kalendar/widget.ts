import loader from "../../../widgets/scriptable/loader.js?raw";

/** Zavaděč widgetu pro Scriptable se soukromou adresou. Doplní se až v telefonu: v repu ani na webu adresa není.
 *  Vzhled (widgets/scriptable/untrois-kalendar.js) si zavaděč stahuje z appky, build ho vystavuje na widgets/. */
export function widgetSource(feedUrl: string, appUrl: string): string {
  const feed = `${feedUrl}${feedUrl.includes("?") ? "&" : "?"}f=json`;
  return loader
    .replace('const FEED = "__UNTROIS_FEED__";', `const FEED = ${JSON.stringify(feed)};`)
    .replace('const APP = "__UNTROIS_APP__";', `const APP = ${JSON.stringify(appUrl)};`);
}
