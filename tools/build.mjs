// صفحه‌های HTML را از data/content.json می‌سازد:  node tools/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
// شماره‌ی نسخه از روی محتوا، تا مرورگر فایل کهنه را از حافظه نشان ندهد
const V = f => f + '?v=' + createHash('md5').update(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(root + '/data/content.json', 'utf8')); const { ART } = await import(pathToFileURL(root + '/art.js'));
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jal = (d, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat('fa-IR-u-ca-persian', { ...o, timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z')).replace(' ه‍.ش.', '');
const year = d => jal(d, { year: 'numeric' }).replace(/[^۰-۹]/g, '');
const clip = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)).replace(/[،؛:.\s]+$/, '') + '…';
const MONTH = 'فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|آذر|دی|بهمن|اسفند';
const when = p => { const y = year(p.date), all = p.b.join(' ').match(new RegExp(`(?:(?:شنبه|یک‌?شنبه|دوشنبه|سه‌?شنبه|چهارشنبه|پنج‌?شنبه|جمعه)[،\\s]+)?[۰-۹]{1,2}\\s(?:${MONTH})(?:[‌\\s]?ماه)?(?:\\s[۰-۹]{4})?`, 'g')) || []; return all.find(x => !/[۰-۹]{4}$/.test(x) || x.endsWith(y)) || ''; };
const name = t => t.replace(/^(نمایشگاه|نمایش مستند|نمایش فیلم|مستند|فیلم)\s*(?=«)/, '').replace(/^«([^«»]+)»$/, '$1');
const kind = p => p.c.includes(124) ? 'سینماتک' : p.c.includes(149) ? 'نشست و کارگاه' : p.c.includes(122) ? 'موسیقی' : p.c.includes(148) ? 'کودک' : p.c.includes(150) ? 'هنری' : p.c.includes(151) ? 'فرهنگی' : 'رویداد';
const first = p => p.b.find(x => x.length > 60) || p.b[0] || '';

const NAV = [['works', 'آثار'], ['exhibitions', 'نمایشگاه‌ها'], ['events', 'رویدادها'], ['collections', 'مجموعه‌ها'], ['publications', 'انتشارات'], ['news', 'اخبار'], ['visit', 'بازدید'], ['about', 'درباره ما']];
const NAV2 = [['artists', 'هنرمندان'], ['about#garden', 'باغ مجسمه'], ['about#cinematheque', 'سینماتک'], ['about#library', 'کتابخانه'], ['visit#contact', 'تماس با ما']];
const href = (k, up) => up + k.replace(/^([a-z]+)/, '$1.html');
const CLOSED = 'موزه برای صرفه‌جویی در مصرف انرژی تا پایان جمعه ۴ دی ۱۴۰۵ تعطیل است.';

function shell({ file, title, desc, body, home = false, head = '' }) {
  const up = file.includes('/') ? '../' : '', cur = file.replace('.html', '');
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), `<!doctype html>
<html lang="fa" dir="rtl"${home ? ' class="home"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)} | بازسازی سایت موزه هنرهای معاصر تهران</title>
<meta name="description" content="${esc(clip(desc, 155))}">
<meta name="theme-color" content="#0b0a09">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(clip(desc, 155))}"><meta property="og:image" content="${up}img/atrium.webp">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%230b0b0c'/%3E%3Cpath d='M16 4 27 27H5z' fill='%23ffd9a6'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800;900&display=swap">
<link rel="stylesheet" href="${up}${V('style.css')}">
${head}<script defer src="${up}${V('site.js')}"></script>
</head>
<body>
<a class="skip" href="#main">رفتن به محتوا</a>
<header id="head">
  <a class="mark" href="${up || './'}${home ? '" data-top="' : ''}">موزه هنرهای معاصر تهران</a>
  <nav class="bar" aria-label="بخش‌های سایت">${NAV.map(([k, t]) => `<a href="${href(k, up)}"${cur === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
  <button id="menu-btn" type="button" aria-expanded="false" aria-controls="menu">فهرست</button>
</header>
<nav id="menu" aria-label="فهرست کامل" inert><div>${NAV.map(([k, t]) => `<a href="${href(k, up)}"${cur === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</div><div class="m2">${NAV2.map(([k, t]) => `<a href="${href(k, up)}">${t}</a>`).join('')}</div></nav>
${body}
<footer id="foot">
  <div class="f1">
    <p class="fname">موزه هنرهای<br>معاصر تهران</p>
    <div><h2>نشانی و بازدید</h2><p>همه روزه از ساعت ۱۰ صبح تا ۱۸ عصر<br>آخرین زمان ورود: ساعت ۱۷</p><p>تهران، خیابان کارگر شمالی، جنب پارک لاله</p></div>
    <div><h2>تماس با ما</h2><p><a href="tel:+982188989374"><bdi>۰۲۱۸۸۹۸۹۳۷۴</bdi></a><br><a href="mailto:contact@tmoca.com">contact@tmoca.com</a></p><p><a href="https://tmoca.com" target="_blank" rel="noopener">سایت رسمی موزه</a></p></div>
    <div><h2>بخش‌ها</h2><p>${[...NAV.slice(0, 4), NAV2[0]].map(([k, t]) => `<a href="${href(k, up)}">${t}</a>`).join('<br>')}</p></div>
  </div>
  <p class="fine">بازسازی سایت موزه، کار بلونا؛ سایت رسمی موزه نیست. متن‌ها با ذکر منبع از tmoca.com آمده‌اند. <a href="https://github.com/bazdaramir/tmoca-concept/blob/main/CREDITS.md" target="_blank" rel="noopener">منبع تصویرها</a></p>
</footer>
</body>
</html>
`);
}
// سردر هر صفحه: عنوان روی دیوار گچی، زیر یک نورافکن
const wall = (t, sub = '', cls = '') => `<header class="wall ${cls}"><div class="beam" aria-hidden="true"></div><div class="lit"><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;
const src = (u, t = 'متن از سایت رسمی موزه') => `<a class="src" href="${u}" target="_blank" rel="noopener">${t}</a>`;
const frame = (a, i, up = '') => `<li style="--ar:${a.ar}"><a href="${up}index.html?art=${i}" data-art="${i}"><span class="frame"><img src="${up}art/${a.file}" alt="${esc(a.title)}، ${esc(a.by)}" width="${Math.round(a.ar * 600)}" height="600" loading="lazy"></span><span class="plate"><b>${a.title}</b>${a.by}<br>${a.date}</span></a></li>`;
const hang = (up = '') => `<div class="hang" tabindex="0" role="region" aria-label="دیوار آثار"><ul>${ART.map((a, i) => frame(a, i, up)).join('')}</ul></div>`;
const evRow = (p, up = '') => `<li data-k="${kind(p)}"><a href="${up}p/${p.id}.html"><span class="k">${kind(p)}</span><span class="t">${esc(name(p.t))}</span><span class="d">${when(p) || jal(p.date)}</span></a></li>`;

/* ---------- خانه ---------- */
const now = D.exhibitions[0], ev = D.events.filter(p => p.c.includes(124) || p.c.includes(149) || p.c.includes(151)).slice(0, 7);
shell({ file: 'index.html', home: true, title: 'خانه', desc: 'موزه هنرهای معاصر تهران، یکی از مهم‌ترین مراکز فرهنگی و هنری ایران، با هدف حفظ، نمایش و گسترش هنر مدرن و معاصر.',
  head: `<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js","./gallery.js":"./${V('gallery.js')}","./art.js":"./${V('art.js')}","./sound.js":"./${V('sound.js')}"}}</script>
<script defer src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
<script defer src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"></script>
<script type="module" src="${V('main.js')}"></script>
`,
  body: `<div id="stage" aria-hidden="true"><canvas id="gl"></canvas></div><div id="fade" aria-hidden="true"></div>
<main id="main">
<section id="walk" aria-label="گالری سه‌بعدی">
  <div id="hero"><h1>موزه هنرهای<br>معاصر تهران</h1><p>همه روزه ۱۰ تا ۱۸، خیابان کارگر شمالی</p><p class="go"><a href="visit.html">برنامه‌ی بازدید</a><a href="#site">رد شدن از گالری</a></p></div>
</section>
<div id="site">
  <section class="now">
    <h2><a href="p/${now.id}.html">${esc(name(now.t))}</a></h2>
    <div><p class="lead">${esc(clip(now.b[0], 210))}</p><p>${esc(now.b[2] || '')}</p><p class="alert">${CLOSED} <a href="p/${D.events[0].id}.html">متن اطلاعیه</a></p></div>
  </section>
  <section class="onwall" id="works"><div class="sec"><h2>آثار</h2><a href="works.html">هر ${fa(D.works.length)} اثر فهرست‌شده</a></div>${hang()}</section>
  <section class="paper"><div class="sec"><h2>رویدادها</h2><a href="events.html">همه‌ی رویدادها</a></div><ul class="rows">${ev.map(p => evRow(p)).join('')}</ul></section>
  <section class="photo"><img src="img/atrium.webp" alt="نگاه از پایین به نورگیر و ستون‌های بتنی فضای مرکزی موزه" width="1500" height="1125" loading="lazy"><div><p class="lead">این موزه، با گنجینه‌ای ارزشمند از آثار هنرمندان ایرانی و بین‌المللی، به‌عنوان پلی میان هنر سنتی و معاصر شناخته می‌شود.</p><p><a href="about.html">درباره‌ی موزه</a></p></div></section>
  <section class="paper duo">
    <div><h2>کتابخانه</h2><p>مخزنی غنی شامل بیش از ۲۵ هزار جلد کتاب فارسی و لاتین در زمینه‌های معماری، نقاشی، طراحی، ارتباط تصویری، عکاسی، سینما و مجسمه‌سازی.</p><p><a href="about.html#library">ساعت کار و عضویت</a></p></div>
    <div><h2>انتشارات</h2><ul class="books">${D.publications.slice(0, 4).map(p => `<li><a href="p/${p.id}.html">${esc(p.t)}</a></li>`).join('')}</ul><p><a href="publications.html">همه‌ی انتشارات</a></p></div>
  </section>
</div>
</main>
<div id="progress" aria-hidden="true"><i></i></div>
<p id="load" role="status">در حال آویختن تابلوها <b>۰٪</b></p>
<button id="hud" type="button" data-i="-1" tabindex="-1"><b></b><span></span></button>
<aside id="panel" aria-live="polite" aria-label="برچسب اثر" inert><p id="p-n"></p><h2 id="p-t"></h2><p id="p-m"></p><p id="p-d"></p><p id="p-c"></p><button id="back" type="button">برگشت به مسیر</button></aside>
<div id="ctl">
  <button id="sound" type="button" aria-pressed="false" aria-label="روشن کردن صدا"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="w" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="x" d="m16 9.5 5 5m0-5-5 5"/></svg></button>
  <button id="restart" type="button" aria-label="شروع دوباره از ابتدای گالری"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2.3-5.2M5 4.5v4h4"/></svg></button>
</div>
<div id="fx" aria-hidden="true"></div>` });

/* ---------- آثار و هنرمندان ---------- */
shell({ file: 'works.html', title: 'آثار', desc: 'گنجینه‌ی موزه هنرهای معاصر تهران: جست‌وجو در آثار فهرست‌شده بر پایه‌ی نام اثر و هنرمند.', body: `<main id="main">${wall('آثار', 'گنجینه‌ی موزه، از نگارگری تا هنر مفهومی')}
<section class="onwall tight">${hang()}</section>
<section class="paper"><div class="sec"><h2>جست‌وجو در گنجینه</h2></div>
<label class="find">نام اثر یا هنرمند<input type="search" id="q" autocomplete="off" enterkeyhint="search"></label><p id="count" role="status">${fa(D.works.length)} اثر</p>
<ul class="index" id="index">${D.works.map(w => `<li><a href="${w.u}" target="_blank" rel="noopener"><span>${esc(w.t)}</span><span>${esc(w.a)}</span></a></li>`).join('')}</ul><p>هر نام به صفحه‌ی همان اثر در ${src('https://tmoca.com/gallery/', 'سایت رسمی موزه')} می‌رود.</p></section></main>` });
shell({ file: 'artists.html', title: 'هنرمندان', desc: 'هنرمندان گنجینه‌ی موزه هنرهای معاصر تهران.', body: `<main id="main">${wall('هنرمندان')}<section class="paper"><ul class="names">${[...D.artists].sort((a, b) => a.t.localeCompare(b.t, 'fa')).map(a => `<li><a href="${a.u}" target="_blank" rel="noopener">${esc(a.t)}</a></li>`).join('')}</ul></section></main>` });

/* ---------- نمایشگاه‌ها ---------- */
const past = D.exhibitions.slice(1), years = [...new Set(past.map(p => year(p.date)))];
shell({ file: 'exhibitions.html', title: 'نمایشگاه‌ها', desc: 'نمایشگاه جاری، نمایشگاه دائم و نمایشگاه‌های پیشین موزه هنرهای معاصر تهران.', body: `<main id="main">${wall('نمایشگاه‌ها')}
<section class="now flat"><h2><a href="p/${now.id}.html">${esc(name(now.t))}</a></h2><div><p class="k">نمایشگاه جاری</p><p class="lead">${esc(clip(now.b[0], 210))}</p><p>در اطلاعیه‌ی ۱۳ آذر ۱۴۰۵ موزه از تمدید این نمایشگاه خبر داده است.</p></div></section>
<section class="paper" id="permanent"><div class="sec"><h2>نمایشگاه دائم</h2></div><ul class="perm">${D.permanent.map(p => { const [t, a = ''] = p.t.split(/\s*[-–]\s*(?=[^-–]*$)/); return `<li><a href="p/${p.id}.html"><b>${esc(t)}</b><span>${esc(a)}</span></a></li>`; }).join('')}</ul></section>
<section class="paper" id="past"><div class="sec"><h2>نمایشگاه‌های پیشین</h2></div>${years.map(y => `<div class="yr"><h3>${y}</h3><ul class="rows two">${past.filter(p => year(p.date) === y).map(p => `<li><a href="p/${p.id}.html"><span class="t">${esc(name(p.t))}</span><span class="d">${jal(p.date, { month: 'long' })}</span></a></li>`).join('')}</ul></div>`).join('')}</section></main>` });

/* ---------- رویدادها، اخبار ---------- */
const kinds = [...new Set(D.events.map(kind))];
shell({ file: 'events.html', title: 'رویدادها', desc: 'برنامه‌های سینماتک، نشست‌ها و کارگاه‌ها، رویدادهای هنری، کودک و موسیقی موزه هنرهای معاصر تهران.', body: `<main id="main">${wall('رویدادها')}<section class="paper"><div class="tabs" role="group" aria-label="نوع رویداد"><button type="button" aria-pressed="true" data-f="">همه</button>${kinds.map(k => `<button type="button" aria-pressed="false" data-f="${k}">${k}</button>`).join('')}</div><ul class="rows" id="events">${D.events.map(p => evRow(p)).join('')}</ul></section></main>` });
const my = d => jal(d, { month: 'long' }) + ' ' + year(d), nm = [...new Set(D.news.map(n => my(n.date)))];
shell({ file: 'news.html', title: 'اخبار', desc: 'خبرهای موزه هنرهای معاصر تهران.', body: `<main id="main">${wall('اخبار')}<section class="paper">${nm.map((m, i) => { const L = D.news.filter(n => my(n.date) === m); return `<details class="mon"${i < 2 ? ' open' : ''}><summary>${m}<span>${fa(L.length)} خبر</span></summary><ul class="rows two">${L.map(n => `<li><a href="${n.u}" target="_blank" rel="noopener"><span class="t s">${esc(n.t)}</span><span class="d">${jal(n.date, { day: 'numeric', month: 'long' })}</span></a></li>`).join('')}</ul></details>`; }).join('')}<p>${src('https://tmoca.com/category/news/', 'خبرها در سایت رسمی موزه باز می‌شوند')}</p></section></main>` });

/* ---------- مجموعه‌ها، انتشارات ---------- */
shell({ file: 'collections.html', title: 'مجموعه‌های اهدایی', desc: 'آثار و مجموعه‌هایی که هنرمندان و مجموعه‌داران به موزه هنرهای معاصر تهران اهدا کرده‌اند.', body: `<main id="main">${wall('مجموعه‌های اهدایی')}<section class="paper gifts">${D.donated.map(p => `<article><h2><a href="p/${p.id}.html">${esc(p.t)}</a></h2><p>${esc(clip(first(p), 260))}</p></article>`).join('')}</section></main>` });
shell({ file: 'publications.html', title: 'انتشارات', desc: 'کاتالوگ‌ها و کتاب‌های موزه هنرهای معاصر تهران.', body: `<main id="main">${wall('انتشارات')}<section class="paper"><ul class="shelf">${D.publications.map((p, i) => `<li><a href="p/${p.id}.html"><b>${esc(p.t.replace(/[«»]/g, ''))}</b><span>${esc(clip(first(p), 120))}</span></a></li>`).join('')}</ul></section></main>` });

/* ---------- بازدید ---------- */
shell({ file: 'visit.html', title: 'بازدید', desc: 'ساعت کار، نشانی، بهای بلیت، مقررات و دسترس‌پذیری موزه هنرهای معاصر تهران.', body: `<main id="main">${wall('۱۰ تا ۱۸', 'همه روزه، آخرین زمان ورود ساعت ۱۷', 'num')}
<section class="paper"><p class="alert big">${CLOSED} <a href="p/${D.events[0].id}.html">متن اطلاعیه</a></p>
<p class="lead">بازدید از موزه هنرهای معاصر تهران فرصتی است برای تجربه‌ی نزدیک از آثار برجسته‌ی هنر مدرن و معاصر ایران و جهان در فضایی آرام، فرهنگی و پژوهشی.</p>
<div class="visit"><div><h2>نشانی موزه</h2><p class="addr">تهران، خیابان کارگر شمالی، جنب پارک لاله</p><p><a href="https://www.openstreetmap.org/search?query=Tehran%20Museum%20of%20Contemporary%20Art" target="_blank" rel="noopener">دیدن روی نقشه</a></p><p>موزه فقط در تعطیلات رسمیِ اعلام‌شده تعطیل خواهد بود.</p></div>
<div><h2>ورود و هزینهٔ بازدید</h2><table><tr><th scope="row">بزرگسالان</th><td>۶۰ هزار تومان</td></tr><tr><th scope="row">سالمندان ۶۵ سال به بالا<small>با ارائه کارت منزلت</small></th><td>نیم‌بها</td></tr><tr><th scope="row">دانشجویان و دانش‌آموزان<small>با ارائه کارت دانشجویی یا دانش‌آموزی معتبر</small></th><td>نیم‌بها</td></tr><tr><th scope="row">کودکان زیر ۱۲ سال</th><td>رایگان</td></tr><tr><th scope="row">اعضای کتابخانه، مؤسسه توسعه هنرهای تجسمی و انجمن‌های هنرهای تجسمی</th><td>رایگان</td></tr></table></div></div></section>
<section class="photo"><img src="img/yard.webp" alt="حیاط ورودی موزه با دیوارهای سنگی و نورگیرهای خمیده" width="1500" height="1125" loading="lazy"></section>
<section class="paper"><h2>راهنمای بازدیدکنندگان</h2>
<details open><summary>موارد ممنوع در موزه</summary><ul><li>لمس آثار هنری، قاب‌ها، سکوهای نمایش، ویترین‌ها و برچسب‌های آثار، مگر در مواردی که امکان لمس آن به‌طور مشخص اعلام شده باشد</li><li>پخش غیرمجاز موسیقی یا ویدئو، استفاده از پروژکتورهای شخصی، اجرای برنامه‌های نمایشی بدون مجوز و ایجاد سر و صدای غیرضروری</li><li>انجام تبلیغات تجاری، جمع‌آوری امضا، درخواست کمک‌های خیریه و فروش یا انتقال بلیت و مزایای عضویت</li><li>دویدن، انجام بازی‌های خطرناک، رفتار خشونت‌آمیز یا هر اقدامی که ایمنی بازدیدکنندگان یا آثار هنری را به خطر اندازد</li><li>استعمال دخانیات، از جمله سیگارهای الکترونیکی، در تمامی فضاهای موزه و باغ مجسمه</li></ul></details>
<details><summary>احترام به دیگران و محیط موزه</summary><ul><li>حفظ آرامش و رعایت سکوت نسبی در فضاهای موزه</li><li>قرار دادن تلفن همراه در حالت سکوت یا لرزش</li><li>مراقبت از فضای موزه، تجهیزات و امکانات نمایش</li><li>کودکان ۱۲ ساله و کمتر باید در تمام مدت بازدید همراه یک بزرگسال باشند.</li></ul></details>
<details><summary>دسترس‌پذیری برای افراد دارای معلولیت</summary><ul><li>دسترسی با ویلچر به گالری‌ها، ورودی‌ها و فضاهای موزه</li><li>آسانسور برای دسترسی به طبقات</li><li>سرویس‌های بهداشتی مناسب افراد دارای معلولیت</li><li>امکان دریافت کمک و راهنمایی از کارکنان موزه در طول بازدید</li></ul></details>
<p>${src('https://tmoca.com/visit/')}</p></section>
<section class="paper" id="contact"><h2>تماس با ما</h2><p class="tel"><a href="tel:+982188989374"><bdi>۰۲۱۸۸۹۸۹۳۷۴</bdi></a></p><p><a href="mailto:contact@tmoca.com">contact@tmoca.com</a></p></section></main>` });

/* ---------- درباره ---------- */
shell({ file: 'about.html', title: 'درباره ما', desc: 'درباره‌ی موزه هنرهای معاصر تهران، باغ مجسمه، سینماتک، کتابخانهٔ تخصصی و تم‌کافه.', body: `<main id="main">${wall('درباره ما')}
<section class="paper"><p class="lead wide">موزه هنرهای معاصر تهران، یکی از مهم‌ترین مراکز فرهنگی و هنری ایران است که با هدف حفظ، نمایش و گسترش هنر مدرن و معاصر تأسیس شده است. این موزه، با گنجینه‌ای ارزشمند از آثار هنرمندان ایرانی و بین‌المللی، به‌عنوان پلی میان هنر سنتی و معاصر شناخته می‌شود و در طول سال‌ها نقش پررنگی در ترویج هنر، آموزش و تعامل فرهنگی ایفا کرده است.</p>${src('https://tmoca.com/about-us/')}</section>
<section class="split" id="architecture"><img src="img/skylight.webp" alt="نورگیر خمیده‌ی بتنی موزه از داخل" width="1120" height="1500" loading="lazy"><div><h2>معماری</h2><p>ساختمان را کامران دیبا طراحی کرد و در سال ۱۳۵۶ گشوده شد. راهرویی شیب‌دار گرد فضای مرکزی پایین می‌رود و گالری‌ها را به هم می‌رساند.</p><p>نورگیرهای خمیده‌ی بام یادآور بادگیرهای ایرانی‌اند و روز را روی بتنی می‌ریزند که هنوز رد تخته‌های قالب را بر خود دارد.</p><span class="src">متن از بلونا</span></div></section>
<section class="paper" id="garden"><h2>باغ مجسمه</h2><p class="lead">باغ مجسمه موزه هنرهای معاصر تهران، فضایی به وسعت ۷۲۰۰ متر مربع در بخش شمالی مجموعه است که مجموعه‌ای ارزشمند از تندیس‌های هنرمندان برجسته ایرانی و بین‌المللی را در خود جای داده است.</p>
<ul class="perm">${[['مرد در حال قدم‌زدن', 'آلبرتو جاکومتی، ۱۹۶۰'], ['زن ایستاده', 'آلبرتو جاکومتی، ۱۹۶۰'], ['نقش جدی', 'مکس ارنست، ۱۹۴۴'], ['اسب و سوارکار', 'مارینو مارینی، ۱۹۵۳'], ['ریتم در فضا', 'ماکس بیل، ۱۹۶۴'], ['گلابی خاردار', 'الکساندر کالدر، ۱۹۶۴'], ['پیکرهٔ لمیده', 'هنری مور، ۱۹۶۸'], ['درمانگر', 'رنه مگریت، ۱۹۷۶']].map(([a, b]) => `<li><div><b>${a}</b><span>${b}</span></div></li>`).join('')}</ul>
<p class="txt">باغ مجسمه امروز به‌عنوان یکی از شاخص‌ترین فضاهای روباز هنری ایران، فرصتی منحصربه‌فرد برای مواجهه مستقیم مخاطبان با جریان‌های مهم مجسمه‌سازی قرن بیستم فراهم می‌کند؛ از مجسمه‌های مدرن اروپایی تا آثار هنرمندان پیشروی ایرانی.</p>${src('https://tmoca.com/about-us/sculpture-garden/')}</section>
<section class="split rev" id="cinematheque"><img src="img/light.webp" alt="نور پنجره روی دیوار بتنی یکی از نورگیرها" width="1500" height="1120" loading="lazy"><div><h2>سینماتک</h2><p>هدف از ایجاد سینماتک، نمایش آثار ارزشمند سینمای ایران و جهان، ارتقای نگاه مخاطبان و سنجش کیفی فیلم‌ها است.</p><p>گنجایش سالن ثابت سینماتک ۲۰۰ صندلی است. اعضای سینماتک هر سال ثبت‌نام می‌شوند و یک سال می‌توانند از برنامه‌ها بهره‌مند شوند.</p><p><a href="events.html#سینماتک">برنامه‌های سینماتک</a></p>${src('https://tmoca.com/about-us/cinematheque/')}</div></section>
<section class="paper duo"><div id="library"><h2>کتابخانه</h2><p>یکی از مهم‌ترین مراکز مرجع در حوزهٔ هنرهای تجسمی در کشور، با مخزنی شامل بیش از ۲۵ هزار جلد کتاب فارسی و لاتین. عضویت ویژهٔ دانشجویان، پژوهشگران و هنرمندان حوزهٔ هنرهای تجسمی و معماری است.</p><p>همه‌روزه، به‌جز پنجشنبه، جمعه‌ها و تعطیلات رسمی، از ساعت ۹ تا ۱۳.</p>${src('https://tmoca.com/about-us/library/')}</div>
<div id="cafe"><h2>تم‌کافه</h2><p>فضایی برای استراحت، گفت‌وگو و تأمل پس از تماشای آثار؛ جایی که بازدید از موزه از محدوده تماشای آثار فراتر می‌رود.</p>${src('https://tmoca.com/about-us/cafe/')}</div></section>
<section class="paper" id="partnership"><h2>همکاری و مشارکت</h2><p class="txt">موزهٔ هنرهای معاصر تهران با نهادهای فرهنگی، هنری و دانشگاهی در سطح ملی و بین‌المللی همکاری می‌کند تا زمینه‌های تبادلات هنری، آموزش و پژوهش تخصصی را توسعه دهد. این همکاری‌ها شامل تبادل آثار، برگزاری نمایشگاه‌های مشترک، کارگاه‌ها و برنامه‌های آموزشی و پژوهشی است.</p>${src('https://tmoca.com/about-us/partnership/')}</section></main>` });

/* ---------- صفحه‌ی هر نوشته ---------- */
const sets = [[D.exhibitions, 'exhibitions', 'نمایشگاه‌ها'], [D.permanent, 'exhibitions', 'نمایشگاه‌ها'], [D.donated, 'collections', 'مجموعه‌های اهدایی'], [D.publications, 'publications', 'انتشارات'], [D.events, 'events', 'رویدادها']], done = new Set();
fs.rmSync(root + '/p', { recursive: true, force: true });
for (const [L, k, label] of sets) L.forEach((p, i) => {
  if (done.has(p.id)) return; done.add(p.id); const nx = L[i + 1], w = k === 'events' ? when(p) : '';
  const para = p.b.map(x => /:$/.test(x) && x.length < 50 ? `<h2>${esc(x.replace(/:$/, ''))}</h2>` : `<p>${esc(x)}</p>`).join('\n');
  shell({ file: `p/${p.id}.html`, title: p.t, desc: first(p) || p.t, body: `<main id="main">${wall(esc(name(p.t)), k === 'events' ? [kind(p), w].filter(Boolean).join('، ') : '', p.t.length > 46 ? 'long' : '')}
<article class="paper post"><p class="crumb"><a href="../${k}.html">${label}</a></p>${para || '<p>متن این بخش در سایت رسمی موزه است.</p>'}<p class="meta">انتشار در سایت موزه: ${jal(p.date)}. ${src(p.u, 'دیدن در سایت رسمی')}</p></article>
${nx ? `<a class="next" href="${nx.id}.html"><span>بعدی</span><b>${esc(name(nx.t))}</b></a>` : ''}</main>` });
});
console.log('pages', fs.readdirSync(root).filter(f => /html$/.test(f)).length + fs.readdirSync(root + '/p').length);
