# Codespaces-এ চালানো (ফোন থেকে)

এই পাতা বলে: নতুন Codespace খুলে কী কী হয়, প্রতিবার কীভাবে চালু করবেন, আর কিছু আটকালে কী করবেন। সব কমান্ড repo-র মূল ফোল্ডার থেকে।

## ১. নতুন Codespace বানালে নিজে নিজে যা হয়

`.devcontainer/devcontainer.json` Codespace বানানোর সময় `bash scripts/setup.sh` চালায়। এটি:

- FFmpeg install করে (libx264, AAC, SVG ছবি, caption আঁকার libass সহ);
- Python package (`apps/api/requirements-dev.txt`) ও web package (`npm ci`) নামায়;
- `apps/api/.env` ও `apps/web/.env.local` বানায় (`.env.example` থেকে);
- Codespace-এর নিজস্ব ঠিকানা বসিয়ে দেয়: web app API-কে ডাকে `https://<codespace-নাম>-8000.app.github.dev`-এ, আর API সেই web ঠিকানাকে ঢুকতে দেয় (`CORS_ORIGINS`);
- শেষে System check চালায়।

বাংলা subtitle-এর ফন্ট (Hind Siliguri) repo-তেই আছে (`assets/fonts/`), আলাদা install লাগে না।

Codespace প্রতিবার চালু হলে `python3 scripts/doctor.py --quiet` চলে: সব ঠিক থাকলে কিছু ছাপে না, কিছু ভাঙলে কারণ ও করণীয় ছাপে। হাতেও চালানো যায়:

```bash
python3 scripts/doctor.py          # পুরো রিপোর্ট
python3 scripts/doctor.py --quiet  # শুধু যা ঠিক নেই
```

FFmpeg বা কোনো package হারিয়ে গেলে: `bash scripts/setup.sh` (বারবার চালানো নিরাপদ)।

## ২. প্রতিবার চালু করার ধাপ

দুটি terminal লাগবে।

**Terminal ১: API**

```bash
cd apps/api
uvicorn app.main:app --reload --env-file .env
```

**Terminal ২: web app**

```bash
cd apps/web
npm run dev
```

তারপর Ports ট্যাবে `3000` (Web app)-এর পাশের লিংক খুলুন।

## ৩. Port 8000 "Public" করা (সবচেয়ে সাধারণ আটকানো)

Browser-এ web app (`...-3000...`) API-কে (`...-8000...`) অন্য ঠিকানা হিসেবে ডাকে। Port **Private** থাকলে GitHub সেই ডাকে লগইন চায়, আর পাতা "API offline" বা CORS ত্রুটি দেখায়। সমাধান:

1. VS Code-এর **Ports** ট্যাব খুলুন;
2. `8000` (API) লাইনে চেপে ধরুন বা ডান ক্লিক করুন;
3. **Port Visibility → Public** বাছুন।

এরপর পাতার ওপরের **System check** বারে "Check again" চাপুন। (Public port যে-কেউ ঠিকানা জানলে খুলতে পারে; কাজ শেষে আবার Private করে দিন, বা Codespace বন্ধ করুন।)

**Public port ব্যবহার করলে `API_TOKEN` দিন** (না দিলে ঠিকানা জানা যে-কেউ প্রজেক্ট দেখতে ও মুছতে পারবে):

1. repo-র **Settings → Secrets and variables → Codespaces**-এ `API_TOKEN` নামে একটি লম্বা এলোমেলো মান রাখুন (ইংরেজি অক্ষর ও সংখ্যা)।
2. Codespace বন্ধ করে আবার চালু করুন, তারপর API চালান।
3. web page একবার token চাইবে; browser সেটি মনে রাখে।

token চালু থাকলে `/docs` পাতা browser-এ খোলে না। GitHub runner-এর callback-এ token লাগে না, সেটি নিজের secret দিয়ে সই করা।

## ৪. পাতার ওপরের System check

- **সবুজ/ভরা বিন্দু:** সব ঠিক। বিন্দু ফাঁপা ও লেখা "problem": কোনো দরকারি জিনিস নেই। "Details" চেপে প্রতিটির কারণ ও "What to do" দেখুন।
- **Optional (warning):** ঐচ্ছিক জিনিস, যেমন GitHub-এ render বা আসল voice। এগুলো না থাকলেও গল্প থেকে storyboard বানানো যায়।
- Generate বাটন ধূসর হলে কারণ ওই বাটনের জায়গাতেও লেখা থাকে।

## ৫. Ollama (ছোট model-এর সতর্কতা)

Codespace-এ Ollama নিজে থেকে থাকে না:

```bash
INSTALL_OLLAMA=1 bash scripts/setup.sh   # একবার
ollama serve                              # একটি terminal-এ চালু রাখুন
ollama pull qwen2.5:7b                    # আরেক terminal-এ
```

`apps/api/.env`-এ `OLLAMA_MODEL` যা, সেটিই API ব্যবহার করে। **3B model (`qwen2.5:3b`) শুধু ছোট ইংরেজি ট্যাগের জন্য**: বাংলা গল্পে শব্দ ভাঙে ও বাক্য পুনরাবৃত্তি করে। পাতার model সূচকে ও System check-এ এটি লেখা থাকে। 7B বা তার বেশি model চেষ্টা করার মতো, তবে গল্পের মান Phase 10 পর্যন্ত মাপা হয়নি। 2-core Codespace-এ বড় model ধীর: এখন analyze পেছনে চলে, তাই পাতা আটকায় না (অগ্রগতি দেখা যায়, **Stop** চাপা যায়)।

## ৬. পাতা বন্ধ করলে বা reload করলে

Analyze শুরু হওয়ার পর পাতা reload করলে চলমান কাজ নিজে থেকে ফিরে আসে (অগ্রগতি দেখায়)। API নিজে restart হলে চলমান কাজ "failed: API restarted" হয়ে যায়: আবার চালান।

## ৭. Remotion spike (Phase 9.8)

GitHub-এর **Actions** ট্যাবে **Remotion spike** বেছে **Run workflow** চাপুন। এটি ১০ সেকেন্ডের পরীক্ষা-ভিডিও ও ৬০ সেকেন্ডের গতি-পরীক্ষা আঁকে, মাপে, আর ভিডিও ও still ছবি artifact হিসেবে রাখে। কীভাবে পড়বেন: `Progress.md`-এর Phase 9 অংশ।

## ৮. TTS bake-off (Phase 9.9)

`docs/voice-bakeoff.md` দেখুন।

## ৯. পাতা থেকে Codespace বন্ধ করা

Codespace চালু থাকলে আপনার বিনামূল্যের ঘণ্টা খরচ হয়, আর নিজে বন্ধ হয় অনেকক্ষণ কিছু না করলে। Codespace-এর ভেতরে চালালে পাতার ওপরে একটি পাতলা বার দেখায়, তাতে **Stop Codespace** বাটন থাকে (Codespace-এর বাইরে বারটি দেখায়ই না)।

**একবার সাজানো:**

1. https://github.com/settings/personal-access-tokens-এ একটি fine-grained token বানান; account permission-এ **Codespaces lifecycle admin** (read and write) দিন।
2. repo-র **Settings → Secrets and variables → Codespaces**-এ `CODESPACE_STOP_TOKEN` নামে সেটি রাখুন। `apps/api/.env`-এও রাখা যায় (git সেটি নেয় না), তবে secret বেশি নিরাপদ। repo-তে বা commit হয় এমন ফাইলে কখনো নয়।
   একই token-এ যদি Actions ও Contents (read and write)-ও থাকে, তাহলে `GITHUB_RENDER_TOKEN`-এ সেটি দিয়ে `CODESPACE_STOP_TOKEN` খালি রাখলেও চলে: খালি থাকলে ওই token-ই ব্যবহার হয়।
3. Codespace নতুন করে খুলুন বা API restart করুন। token না থাকলে বার বলে কোন setting বাকি।

**বাটন চাপলে:**

- বন্ধ করলে চলমান কাজ হারাতে পারে: এই কম্পিউটারে চলা render, শুরু হওয়ার অপেক্ষায় থাকা batch item, আর চলমান story analysis। এগুলো থাকলে পাতা তালিকা দেখিয়ে জিজ্ঞেস করে; আপনি চাইলে তবু বন্ধ করা যায়।
- GitHub Actions-এ চলতে থাকা render এই কম্পিউটারের ওপর নির্ভর করে না, তাই সেটি বাধা নয়।
- অন্য কোনো ওয়েবসাইট থেকে এই অনুরোধ পাঠানো যায় না: শুধু `CORS_ORIGINS`-এ থাকা ঠিকানার পাতা পারে।
- token কোনো উত্তরে, log-এ বা ত্রুটির বার্তায় আসে না।

আবার কাজ করতে github.com/codespaces থেকে Codespace চালু করুন। (GitHub-এর সঙ্গে এই ডাক আসল GitHub-এ চালিয়ে দেখা হয়নি; test-এ GitHub-এর নথি দেখে বানানো একটি নকল সার্ভার ব্যবহার হয়েছে।)
