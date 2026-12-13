// The page the in-app file viewer shows (app/file/[course]/[lesson].tsx) for a PDF, Word or
// Excel lesson. Lesson files are kept on Cloudinary with no file extension and are sent as
// "download", so nothing on the phone would show them as they are. Instead this page fetches
// the file itself, tells what it is from its first bytes, and draws it with an open reader:
// PDF.js for PDFs, docx-preview for Word, SheetJS for Excel. The file stays inside the app;
// only the reader code comes from a CDN.
//
// It reports back to the app with postMessage: { state: 'ready' } once something is on
// screen, or { state: 'error', unsupported, ext } if the file can't be shown (ext: 'pptx', 'doc' or null).

const LIBS = {
  pdf: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
  pdfWorker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
  zip: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
  docx: 'https://cdn.jsdelivr.net/npm/docx-preview@0.3.6/dist/docx-preview.min.js',
  sheet: 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
};

/** Where the page pretends to live, so its fetch of the file is an ordinary https request. */
export const VIEWER_BASE_URL = 'https://www.womenskillshub.com/';

export function lessonFileHtml(fileUrl: string, colors: { primary: string; muted: string; border: string; background: string }) {
  // JSON inside a <script>: escape "<" so the address can't close the tag.
  const config = JSON.stringify({ url: fileUrl, libs: LIBS }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes">
<style>
  html, body { margin: 0; padding: 0; background: ${colors.background}; font-family: -apple-system, Roboto, sans-serif; color: #1C1C22; }
  #pages { padding: 12px; display: flex; flex-direction: column; gap: 12px; }
  .page { background: #fff; border-radius: 6px; box-shadow: 0 1px 3px rgba(28,28,34,0.12); overflow: hidden; width: 100%; }
  .page canvas { display: block; width: 100%; height: auto; }
  #doc { padding: 12px; }
  #doc .docx-wrapper { background: transparent !important; padding: 0 !important; }
  #doc section.docx { width: auto !important; min-height: 0 !important; padding: 20px !important; margin: 0 0 12px !important; box-shadow: 0 1px 3px rgba(28,28,34,0.12) !important; border-radius: 6px; }
  #doc img { max-width: 100%; height: auto; }
  #tabs { display: flex; gap: 6px; padding: 12px 12px 0; overflow-x: auto; }
  #tabs button { border: 1px solid ${colors.border}; background: #fff; border-radius: 99px; padding: 6px 12px; font-size: 14px; white-space: nowrap; color: #1C1C22; }
  #tabs button.on { border-color: ${colors.primary}; color: ${colors.primary}; font-weight: 600; }
  #sheet { margin: 12px; overflow-x: auto; background: #fff; border-radius: 6px; box-shadow: 0 1px 3px rgba(28,28,34,0.12); }
  #sheet table { border-collapse: collapse; font-size: 14px; }
  #sheet td, #sheet th { border: 1px solid ${colors.border}; padding: 6px 8px; white-space: nowrap; }
</style>
</head>
<body>
<div id="root"></div>
<script>
(function () {
  var CFG = ${config};
  var root = document.getElementById('root');
  function post(m) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  function load(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = function () { reject(new Error('lib')); };
      document.head.appendChild(s);
    });
  }
  function Unsupported(ext) { this.unsupported = true; this.ext = ext; }

  async function showPdf(buf) {
    await load(CFG.libs.pdf);
    pdfjsLib.GlobalWorkerOptions.workerSrc = CFG.libs.pdfWorker;
    var doc = await pdfjsLib.getDocument({ data: buf }).promise;
    var box = document.createElement('div'); box.id = 'pages'; root.appendChild(box);
    var first = (await doc.getPage(1)).getViewport({ scale: 1 });
    var holders = [];
    for (var i = 1; i <= doc.numPages; i++) {
      var d = document.createElement('div'); d.className = 'page'; d.dataset.page = String(i);
      d.style.aspectRatio = first.width + ' / ' + first.height;
      box.appendChild(d); holders.push(d);
    }
    // Pages are drawn as they come near the screen, so a long PDF opens straight away.
    var drawn = {};
    async function draw(holder) {
      var n = Number(holder.dataset.page);
      if (drawn[n]) return; drawn[n] = true;
      var page = await doc.getPage(n);
      var base = page.getViewport({ scale: 1 });
      // Sharp at the page width and still clear when zoomed in a little.
      var scale = (holder.clientWidth / base.width) * Math.min(3, (window.devicePixelRatio || 2) * 1.5);
      var vp = page.getViewport({ scale: scale });
      var canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
      holder.style.aspectRatio = base.width + ' / ' + base.height;
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
      holder.appendChild(canvas);
    }
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) draw(e.target); });
    }, { rootMargin: '800px 0px' });
    holders.forEach(function (h) { seen.observe(h); });
    await draw(holders[0]);
    post({ state: 'ready' });
  }

  async function showDocx(buf) {
    await load(CFG.libs.docx);
    var box = document.createElement('div'); box.id = 'doc'; root.appendChild(box);
    await docx.renderAsync(buf, box, null, { inWrapper: true, ignoreWidth: true, ignoreHeight: true, breakPages: false, experimental: true });
    post({ state: 'ready' });
  }

  async function showSheet(buf) {
    await load(CFG.libs.sheet);
    var wb;
    try { wb = XLSX.read(buf, { type: 'array' }); } catch (e) { throw new Unsupported('doc'); }
    var tabs = document.createElement('div'); tabs.id = 'tabs';
    var box = document.createElement('div'); box.id = 'sheet';
    function open(name) {
      box.innerHTML = XLSX.utils.sheet_to_html(wb.Sheets[name], { header: '', footer: '' });
      Array.prototype.forEach.call(tabs.children, function (b) { b.className = b.textContent === name ? 'on' : ''; });
    }
    if (wb.SheetNames.length > 1) {
      wb.SheetNames.forEach(function (name) {
        var b = document.createElement('button'); b.textContent = name; b.onclick = function () { open(name); };
        tabs.appendChild(b);
      });
      root.appendChild(tabs);
    }
    root.appendChild(box);
    open(wb.SheetNames[0]);
    post({ state: 'ready' });
  }

  async function main() {
    var res = await fetch(CFG.url);
    if (!res.ok) throw new Error('fetch');
    var buf = await res.arrayBuffer();
    var b = new Uint8Array(buf.slice(0, 4));
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return showPdf(buf); // %PDF
    if (b[0] === 0x50 && b[1] === 0x4B) { // a zip: Word, Excel or PowerPoint
      await load(CFG.libs.zip);
      var zip = await JSZip.loadAsync(buf);
      if (zip.file('word/document.xml')) return showDocx(buf);
      if (zip.file('xl/workbook.xml')) return showSheet(buf);
      throw new Unsupported(zip.file('ppt/presentation.xml') ? 'pptx' : undefined);
    }
    if (b[0] === 0xD0 && b[1] === 0xCF) return showSheet(buf); // older .xls (an older .doc can't be shown)
    throw new Unsupported();
  }

  main().catch(function (e) { post({ state: 'error', unsupported: !!(e && e.unsupported), ext: (e && e.ext) || null }); });
})();
</script>
</body>
</html>`;
}
