// untrois · Kalendář – widget na plochu (Scriptable).
// Zkopírovala ho appka (Kalendář → Widget na plochu) i s tvou soukromou adresou: nikomu ho neposílej.
// Vzhled si stahuje z appky sám (soubor untrois-kalendar-vzhled vedle), takže se při úpravách nekopíruje znovu.

const FEED = "__UNTROIS_FEED__";
const APP = "__UNTROIS_APP__";
const NAME = "untrois-kalendar-vzhled";

const fm = module.filename.includes("Mobile Documents") ? FileManager.iCloud() : FileManager.local();
const path = `${module.filename.split("/").slice(0, -1).join("/")}/${NAME}.js`;

try {
  const req = new Request(`${APP}widgets/untrois-kalendar.js`);
  req.timeoutInterval = 8;
  const code = await req.loadString();
  if (req.response.statusCode === 200 && code.includes("module.exports")) fm.writeString(path, code);
} catch (e) {
  // bez signálu: poslední stažený vzhled
}

let widget;
if (fm.fileExists(path)) {
  if (fm.isFileStoredIniCloud(path) && !fm.isFileDownloaded(path)) await fm.downloadFileFromiCloud(path);
  widget = await importModule(NAME)(FEED, APP);
} else {
  widget = new ListWidget();
  widget.backgroundColor = new Color("#1C1B19");
  const t = widget.addText("Widget se stáhne, až budeš na internetu.");
  t.textColor = new Color("#F3EADB");
}
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentLarge();
Script.complete();
