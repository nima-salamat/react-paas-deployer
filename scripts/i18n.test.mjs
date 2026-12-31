import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { normalizeLanguage, translateText } from "../src/i18n/messages.js";

test("normalizes supported language tags and rejects unsupported ones", () => {
  assert.equal(normalizeLanguage("fa-IR"), "fa");
  assert.equal(normalizeLanguage("FA"), "fa");
  assert.equal(normalizeLanguage("en-GB"), "en-us");
  assert.equal(normalizeLanguage("de"), null);
});

test("translates Persian UI labels and preserves surrounding whitespace", () => {
  assert.equal(translateText("Home", "fa"), "خانه");
  assert.equal(translateText(" Dashboard ", "fa"), " داشبورد ");
  assert.equal(translateText("Home", "en-us"), "Home");
  assert.equal(translateText("Service identifier", "fa"), "Service identifier");
  assert.equal(translateText("Filter by platform", "fa"), "فیلتر بر اساس پلتفرم");
  assert.equal(translateText("Choose a platform to narrow the available plans.", "fa"), "برای محدود کردن پلن‌های موجود، یک پلتفرم انتخاب کنید.");
  assert.equal(translateText("New service", "fa"), "سرویس جدید");
  assert.equal(translateText("Open usage and billing", "fa"), "مشاهدهٔ مصرف و صورت‌حساب");
  assert.equal(translateText("Installed Apps", "fa"), "اپلیکیشن‌های نصب‌شده");
  assert.equal(translateText("New app", "fa"), "اپلیکیشن جدید");
  assert.equal(translateText("Search plans…", "fa"), "جست‌وجوی پلن…");
  assert.equal(translateText("Search networks…", "fa"), "جستجوی شبکه‌ها…");
  assert.equal(translateText("Search networks on this page…", "fa"), "جستجوی شبکه‌ها در این صفحه…");
  assert.equal(translateText("Search volumes by name, path or service…", "fa"), "جستجوی Volumeها بر اساس نام، مسیر یا سرویس…");
  assert.equal(translateText("Search this page of volumes by name, path or service…", "fa"), "جستجوی Volumeهای این صفحه بر اساس نام، مسیر یا سرویس…");
  assert.equal(translateText("Search agents by name, description or status…", "fa"), "جستجوی ایجنت‌ها بر اساس نام، توضیحات یا وضعیت…");
  assert.equal(translateText("No networks match your search.", "fa"), "شبکه‌ای با این عبارت جستجو پیدا نشد.");
  assert.equal(translateText("No volumes match your search.", "fa"), "Volumeای با این عبارت جستجو پیدا نشد.");
  assert.equal(translateText("No Agents match your search.", "fa"), "ایجنتی با این عبارت جستجو پیدا نشد.");
});

test("React locale preference is connected to the account language API", async () => {
  const provider = await readFile(new URL("../src/i18n/LocaleProvider.jsx", import.meta.url), "utf8");
  const requests = await readFile(new URL("../src/components/customHooks/apiRequest.jsx", import.meta.url), "utf8");
  assert.match(provider, /\/api\/users\/user\/language\//);
  assert.match(provider, /method:\s*"PATCH"/);
  assert.match(requests, /Accept-Language/);
  assert.match(requests, /localizeApiPayload/);
});

test("the application sets RTL document and theme direction for Persian", async () => {
  const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  const root = await readFile(new URL("../src/Root.jsx", import.meta.url), "utf8");
  const css = await readFile(new URL("../src/index.css", import.meta.url), "utf8");
  assert.match(app, /document\.documentElement\.dir = isRTL \? "rtl" : "ltr"/);
  assert.match(app, /direction: isRTL \? "rtl" : "ltr"/);
  assert.match(root, /<LocaleProvider>/);
  assert.match(css, /html\[dir="rtl"\]/);
});

test("Vite localizes visible JSX copy without changing code or form input content", async () => {
  const vite = await readFile(new URL("../vite.config.js", import.meta.url), "utf8");
  assert.match(vite, /localizeJsxTextPlugin/);
  assert.match(vite, /LocalizedText/);
  assert.match(vite, /jsxExpressionContainer\(t\.stringLiteral\(value\)\)/);
  assert.match(vite, /\["code", "pre", "textarea", "script", "style"\]/);
});


test("Emotion uses MUI's RTL Stylis plugin whenever the Persian locale is active", async () => {
  const cache = await readFile(new URL("../src/emotionCache.js", import.meta.url), "utf8");
  const root = await readFile(new URL("../src/Root.jsx", import.meta.url), "utf8");
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.dependencies["@mui/stylis-plugin-rtl"], "7.3.10");
  assert.match(cache, /stylisPlugins: \[prefixer, rtlPlugin\]/);
  assert.match(cache, /key: isRTL \? "pdrtl" : "pd"/);
  assert.match(root, /createEmotionCache\("ltr"\)/);
  assert.match(root, /createEmotionCache\("rtl"\)/);
  assert.match(root, /caches\.rtl : caches\.ltr/);
  assert.match(root, /<LocaleProvider>[\s\S]*<DirectionalCacheProvider>/);
});


test("explicit language preference markers are scoped to the authenticated account", async () => {
  const provider = await readFile(new URL("../src/i18n/LocaleProvider.jsx", import.meta.url), "utf8");
  assert.match(provider, /decodeJwtPayload/);
  assert.match(provider, /EXPLICIT_LANGUAGE_KEY_PREFIX/);
  assert.match(provider, /getAuthenticatedAccountId\(\) === accountId/);
});

test("Persian locale includes secure-chat recovery, language API and admin table messages", async () => {
  const messages = await readFile(new URL("../src/i18n/messages.js", import.meta.url), "utf8");
  assert.match(messages, /"Secure chat recovery":/);
  assert.match(messages, /"Database tables": "جدول‌های دیتابیس"/);
  assert.match(messages, /"Language preference updated.":/);
});


test("Persian locale covers admin console, Services and all Ready Apps screens", async () => {
  const messages = await readFile(new URL("../src/i18n/messages.js", import.meta.url), "utf8");
  const helper = await readFile(new URL("../src/i18n/TranslatedTextTree.jsx", import.meta.url), "utf8");
  const surfaces = [
    "../src/components/admin/AdminDashboard.jsx",
    "../src/components/admin/layout/AdminSidebar.jsx",
    "../src/components/admin/layout/AdminTopBar.jsx",
    "../src/components/admin/panels/OverviewPanel.jsx",
    "../src/components/admin/panels/TicketsPanel.jsx",
    "../src/components/admin/panels/UsersPanel.jsx",
    "../src/components/admin/panels/DepartmentsPanel.jsx",
    "../src/components/admin/panels/ServicesPanel.jsx",
    "../src/components/admin/panels/PlansPanel.jsx",
    "../src/components/admin/panels/LoginSettingsPanel.jsx",
    "../src/components/admin/panels/InvitesPanel.jsx",
    "../src/components/admin/panels/AuthCodesPanel.jsx",
    "../src/components/admin/panels/EmailsPanel.jsx",
    "../src/components/admin/panels/ProfilePanel.jsx",
    "../src/components/admin/panels/docs/DocsPanel.jsx",
    "../src/components/service/Services.jsx",
    "../src/components/service/services/ServicesToolbar.jsx",
    "../src/components/service/services/ServiceItem.jsx",
    "../src/components/service/services/ServiceEditDialog.jsx",
    "../src/components/service/services/ServiceDeleteDialog.jsx",
    "../src/components/service/services/ShareServiceDialog.jsx",
    "../src/components/ready_apps/ReadyApps.jsx",
    "../src/components/ready_apps/ReadyAppDetail.jsx",
    "../src/components/ready_apps/ReadyAppInstallations.jsx",
    "../src/components/ready_apps/ReadyAppInstallation.jsx",
    "../src/components/ready_apps/ReadyAppWizard.jsx",
  ];

  assert.match(helper, /useLocale/);
  assert.match(helper, /TRANSLATABLE_PROPS/);
  for (const relativePath of surfaces) {
    const source = await readFile(new URL(relativePath, import.meta.url), "utf8");
    assert.match(source, /TranslatedTextTree/, relativePath + " must use the active locale");
  }

  for (const [english, persian] of [
    ["App Library", "کتابخانهٔ اپلیکیشن‌ها"],
    ["Installed Apps", "اپلیکیشن‌های نصب‌شده"],
    ["New app", "اپلیکیشن جدید"],
    ["New service", "سرویس جدید"],
    ["Installed apps unavailable", "فهرست اپلیکیشن‌های نصب‌شده در دسترس نیست."],
    ["Couldn't load installed apps.", "بارگذاری اپلیکیشن‌های نصب‌شده ممکن نشد."],
    ["This installation is being cleaned up and will disappear from Installed Apps when all managed resources are safely removed.", "این نصب در حال پاک‌سازی است و پس از حذف امن همهٔ منابع مدیریت‌شده، از فهرست اپلیکیشن‌های نصب‌شده حذف می‌شود."],
    ["Ready Apps", "اپلیکیشن‌های آماده"],
    ["Choose how you want to deploy", "روش استقرار را انتخاب کنید"],
    ["What are you deploying?", "چه چیزی می‌خواهید مستقر کنید؟"],
    ["What would you like to deploy?", "چه چیزی می‌خواهید مستقر کنید؟"],
    ["Choose a deployment path. You will see the relevant catalog or resource plans next.", "مسیر استقرار را انتخاب کنید؛ سپس کاتالوگ یا پلن‌های منابع مرتبط نمایش داده می‌شوند."],
    ["Choose an application plan", "انتخاب پلن اپلیکیشن"],
    ["Browse the application catalog", "مشاهده کاتالوگ اپلیکیشن‌ها"],
    ["Application plans", "پلن‌های اپلیکیشن"],
    ["Ready App-compatible plans", "پلن‌های سازگار با Ready App"],
    ["Plans & deploy", "پلن و استقرار"],
    ["Resource plans", "پلن‌های منابع"],
    ["Ready App catalog", "کاتالوگ اپلیکیشن‌های آماده"],
    ["Choose a resource plan", "انتخاب پلن منابع"],
    ["Start with a blank service", "ساخت سرویس خالی"],
    ["Use a Ready App", "استفاده از اپلیکیشن آماده"],
    ["Users & access", "کاربران و دسترسی‌ها"],
    ["Departments", "دپارتمان‌ها"],
    ["cms", "مدیریت محتوا"],
    ["helpdesk", "پشتیبانی"],
    ["devtools", "ابزارهای توسعه"],
    ["messaging", "پیام‌رسانی"],
  ]) {
    assert.ok(messages.includes(JSON.stringify(english) + ": " + JSON.stringify(persian)), "Missing Persian translation: " + english);
  }
});


test("backend Ready App descriptions have Persian translations without translating user-rendered children", async () => {
  const messages = await readFile(new URL("../src/i18n/messages.js", import.meta.url), "utf8");
  const helper = await readFile(new URL("../src/i18n/TranslatedTextTree.jsx", import.meta.url), "utf8");

  assert.match(messages, /"Open source no-code business automation\."/);
  assert.equal(
    translateText("Open source no-code business automation.", "fa"),
    "راهکار متن‌باز و بدون نیاز به کدنویسی برای خودکارسازی فرایندهای کسب‌وکار.",
  );
  assert.equal(
    translateText("WordPress is open source software you can use to create a beautiful website, blog, or app.", "fa"),
    "WordPress نرم‌افزاری متن‌باز برای ساخت وب‌سایت، وبلاگ یا برنامه‌ای زیباست.",
  );
  assert.equal(translateText("cms", "fa"), "مدیریت محتوا");
  assert.equal(translateText("helpdesk", "fa"), "پشتیبانی");
  assert.equal(translateText("devtools", "fa"), "ابزارهای توسعه");

  assert.match(helper, /TRANSLATABLE_PROPS/);
  assert.match(helper, /Raw rendered child strings may be service names, usernames, ticket subjects/);
  assert.doesNotMatch(helper, /if \(typeof node === "string"\)/);
  assert.match(helper, /nextProps\.children = translated/);
});

test("Persian locale includes documentation, service creation, editing and detailed service messages", () => {
  for (const [english, persian] of [
    ["Developer knowledge base", "پایگاه دانش توسعه‌دهندگان"],
    ["Search docs…", "جستجو در مستندات…"],
    ["Documentation page not found", "صفحهٔ مستندات پیدا نشد"],
    ["Service name is required.", "واردکردن نام سرویس الزامی است."],
    ["Please select or create a network.", "یک شبکه انتخاب یا ایجاد کنید."],
    ["Volume name is required.", "نام Volume الزامی است."],
    ["No deploy history available. Start a deploy to see live events.", "هنوز سابقه‌ای از دیپلوی‌ها وجود ندارد. برای دیدن رویدادهای زنده، یک دیپلوی شروع کنید."],
    ["The backend reports that volume changes are unavailable until the service is idle.", "طبق اعلام بک‌اند، تا وقتی سرویس مشغول است، امکان تغییر Volumeها وجود ندارد."],
  ]) {
    assert.equal(translateText(english, "fa"), persian);
  }
  assert.equal(translateText("An operator-authored paragraph that is not in the catalogue.", "fa"), "An operator-authored paragraph that is not in the catalogue.");
});


test("Persian sign-in, sign-up and account recovery flows use the active locale", async () => {
  const auth = await readFile(new URL("../src/components/signin_or_signup/signin_or_signup.jsx", import.meta.url), "utf8");
  assert.match(auth, /useLocale/);
  assert.match(auth, /const \{ language, t \} = useLocale\(\)/);
  assert.match(auth, /Accept-Language/);
  assert.match(auth, /label=\{t\("Email"\)\}/);
  assert.match(auth, /stepTitle = \{[\s\S]*t\("Welcome"\)/);

  for (const source of [
    "Welcome", "Verification", "Sign in or sign up with a verification code.",
    "Enter the verification code we sent you.", "Recover Username",
    "Enter your email or phone to recover your username.", "Forgot Password",
    "Reset Password", "Username Found", "New Password", "Confirm Password",
    "Verification Code", "Send Verification Code",
    "New accounts require an invite link. If you already have an account, just enter your credentials below and continue — login works without an invite.",
    "Email is required", "Phone is required", "Verification code is required",
    "Password is required", "Password must be at least {count} characters",
    "Please confirm your password", "Passwords do not match.", "Invalid or expired invite link",
  ]) {
    assert.notEqual(translateText(source, "fa"), source, "Missing Persian auth translation: " + source);
  }
});

test("Login labels and structured authentication errors are translated", async () => {
  const auth = await readFile(new URL("../src/components/signin_or_signup/signin_or_signup.jsx", import.meta.url), "utf8");
  assert.match(auth, /const formatAuthError = \(err, fallback = "Failed"\)/);
  assert.match(auth, /Object\.values\(value\)\.map\(translateErrorValue\)/);
  assert.match(auth, /formatAuthError\(err, "Login failed"\)/);
  assert.equal(translateText("Login", "fa"), "ورود");
});


test("Persian interface uses familiar and consistent developer terminology", () => {
  const examples = [
    ["Theme", "تم"],
    ["Change theme", "تغییر تم"],
    ["Dark theme", "تم تیره"],
    ["Agents", "ایجنت‌ها"],
    ["Create agent", "ساخت ایجنت"],
    ["Deploy", "دیپلوی"],
    ["Deployments", "دیپلوی‌ها"],
    ["Installed Apps", "اپلیکیشن‌های نصب‌شده"],
    ["Refresh", "رفرش"],
    ["Volume", "Volume"],
    ["Volumes", "Volumeها"],
    ["Database", "دیتابیس"],
    ["Database tables", "جدول‌های دیتابیس"],
    ["Logs", "لاگ‌ها"],
    ["Download", "دانلود"],
    ["Upload", "آپلود"],
    ["Password", "رمز عبور"],
    ["Minimum {count} characters", "حداقل {count} کاراکتر"],
    ["Control plane", "پنل مدیریت"],
    ["Workflow", "ورک‌فلو"],
    ["Danger zone", "بخش عملیات حساس"],
    ["Build", "بیلد"],
    ["Interactive", "تعاملی"],
    ["Storage type", "نوع استوریج"],
    ["No networks yet. Create one with the New button.", "هنوز شبکه‌ای نساخته‌اید. برای ساخت یکی روی دکمهٔ «جدید» بزنید."],
    ["Volume created successfully.", "Volume با موفقیت ساخته شد."],
    ["Failed to load platforms.", "دریافت فهرست پلتفرم‌ها انجام نشد."],
    ["No pending join requests.", "در حال حاضر درخواست عضویتِ در انتظاری ندارید."],
    ["Nothing deployed yet", "هنوز هیچ اپلیکیشنی دیپلوی نکرده‌اید."],
    ["Installed apps unavailable", "فهرست اپلیکیشن‌های نصب‌شده در دسترس نیست."],
    ["Credentials", "اطلاعات دسترسی"],
    ["Service logs", "لاگ‌های سرویس"],
    ["Logging", "لاگ‌گیری"],
    ["Application runtime", "Runtime اپلیکیشن"],
    ["Slug", "Slug"],
  ];

  for (const [english, persian] of examples) {
    assert.equal(translateText(english, "fa"), persian, "Unexpected terminology for: " + english);
  }

  assert.equal(translateText("Theme", "fa"), "تم");
  assert.equal(translateText("Theme", "en-us"), "Theme");
  assert.equal(translateText("Volume", "en-us"), "Volume");
});

test("Persian admin dashboard covers its navigation, filters, dialogs and dynamic feedback", async () => {
  const examples = [
    ["Search admin pages", "جستجو در بخش‌های ادمین"],
    ["Jump to page", "رفتن به بخش موردنظر"],
    ["Search pages and tools…", "جستجوی بخش‌ها و ابزارها…"],
    ["No matching admin pages", "بخشی با این مشخصات پیدا نشد."],
    ["Account type", "نوع حساب"],
    ["Account status", "وضعیت حساب"],
    ["User updated", "اطلاعات کاربر ذخیره شد."],
    ["Department created", "دپارتمان ساخته شد."],
    ["Name and platform are required", "نام و پلتفرم را وارد کنید."],
    ["Plan created", "پلن ساخته شد."],
    ["Login settings saved", "تنظیمات ورود ذخیره شد."],
    ["Identifiers", "شناسه‌های ورود"],
    ["Authentication factors", "روش‌های احراز هویت"],
    ["OTP settings", "تنظیمات رمز یک‌بارمصرف"],
    ["Write a staff reply…", "پاسخ خود را برای کاربر بنویسید…"],
    ["This user has no active authentication sessions.", "این کاربر در حال حاضر نشست فعالی ندارد."],
    ["Last active", "آخرین فعالیت"],
    ["Revoke all sessions", "لغو همهٔ نشست‌ها"],
    ["Realtime connected", "اتصال لحظه‌ای برقرار است"],
    ["Recent tickets", "تیکت‌های اخیر"],
    ["Service created", "سرویس ساخته شد."],
    ["Row deleted:", "ردیف حذف شد:"],
    ["Select or create a document first, then insert media.", "ابتدا یک سند را انتخاب یا ایجاد کنید، سپس رسانه را به آن اضافه کنید."],
    ["Operational snapshot and live activity", "نمای کلی وضعیت سیستم و فعالیت‌های لحظه‌ای"],
    ["Support queue and customer conversations", "صف پشتیبانی و گفت‌وگوهای کاربران"],
    ["Support routing and team structure", "ارجاع درخواست‌های پشتیبانی و ساختار تیم"],
    ["Accounts, access rules and active sessions", "حساب‌ها، مجوزهای دسترسی و نشست‌های فعال"],
    ["Runtime status and service administration", "وضعیت Runtime و مدیریت سرویس‌ها"],
    ["Resource limits, pricing and plan policies", "محدودیت منابع، قیمت‌گذاری و سیاست پلن‌ها"],
    ["Managed database records and relationships", "رکوردها و ارتباطات مدیریت‌شدهٔ دیتابیس"],
    ["Authentication and account security settings", "تنظیمات احراز هویت و امنیت حساب"],
    ["Signup invitation links", "لینک‌های دعوت برای ثبت‌نام"],
    ["One-time authentication codes", "کدهای یک‌بارمصرف احراز هویت"],
    ["Email templates and delivery records", "قالب‌های ایمیل و گزارش ارسال"],
    ["Your admin identity and security", "اطلاعات حساب مدیریتی و امنیت آن"],
    ["Documentation content and publishing", "محتوای مستندات و انتشار آن"],
  ];

  for (const [english, persian] of examples) {
    assert.equal(translateText(english, "fa"), persian, "Missing or incorrect Persian admin copy: " + english);
  }

  const responsiveTable = await readFile(new URL("../src/components/admin/components/ResponsiveTable.jsx", import.meta.url), "utf8");
  const usersPanel = await readFile(new URL("../src/components/admin/panels/UsersPanel.jsx", import.meta.url), "utf8");
  const overviewPanel = await readFile(new URL("../src/components/admin/panels/OverviewPanel.jsx", import.meta.url), "utf8");
  const sessionsDialog = await readFile(new URL("../src/components/admin/components/AdminUserSessionsDialog.jsx", import.meta.url), "utf8");
  const toastContext = await readFile(new URL("../src/components/admin/components/ToastContext.jsx", import.meta.url), "utf8");
  const ticketComposer = await readFile(new URL("../src/components/admin/components/AdminTicketComposer.jsx", import.meta.url), "utf8");

  assert.ok(responsiveTable.includes("translateLabel(col.label)"));
  assert.ok(responsiveTable.includes("TranslatedTextTree>{col.render(row)}</TranslatedTextTree>"));
  const authCodesPanel = await readFile(new URL("../src/components/admin/panels/AuthCodesPanel.jsx", import.meta.url), "utf8");
  assert.ok(authCodesPanel.includes('label={t(code.purpose || "—")}'));
  assert.ok(usersPanel.includes("t(group.group)"));
  assert.ok(overviewPanel.includes("accessible.map((item) => t(item))"));
  assert.ok(overviewPanel.includes("Ticket created"));
  assert.ok(sessionsDialog.includes("deviceSummary(session, t).ua"));
  assert.ok(sessionsDialog.includes('toLocaleString(language === "fa" ? "fa-IR" : undefined)'));
  assert.ok(toastContext.includes("message: t(msgOrObj)"));
  assert.ok(ticketComposer.includes("placeholder={t(placeholder)}"));
});

test("Persian translations keep repeated keys consistent across screens", async () => {
  const messages = await readFile(new URL("../src/i18n/messages.js", import.meta.url), "utf8");
  const valuesByKey = new Map();

  const propertyPattern = /^\s*"((?:\\.|[^"])*)"\s*:\s*"((?:\\.|[^"])*)"\s*,?\s*$/;
  for (const line of messages.split(/\r?\n/)) {
    const match = line.match(propertyPattern);
    if (!match) continue;
    const key = JSON.parse('"'+match[1]+'"');
    const value = JSON.parse('"'+match[2]+'"');
    if (!valuesByKey.has(key)) valuesByKey.set(key, new Set());
    valuesByKey.get(key).add(value);
  }

  const conflicts = [...valuesByKey.entries()]
    .filter(([, values]) => values.size > 1)
    .map(([key]) => key);
  assert.deepEqual(conflicts, [], "Repeated Persian keys must not have conflicting translations");
});
