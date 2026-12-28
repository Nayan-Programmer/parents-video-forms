# Winter Vacation Submission Portal

Shree Swaminarayan Gurukul International School, Gurugram

Parents send homework, projects, photos, videos and documents from their phones. Staff view, search, download and manage them from a protected dashboard.

Built with Next.js (App Router), TypeScript, Tailwind CSS and Supabase (database, sign-in and private storage).

---

## 1. Set up Supabase (about 10 minutes)

1. Create a project at [supabase.com](https://supabase.com). Choose the **Mumbai (ap-south-1)** region.
2. Open **SQL Editor > New query**, paste all of [`supabase/setup.sql`](supabase/setup.sql) and press **Run**. This creates the tables, access rules, private `winter-submissions` bucket and starting activities. It is safe to run again.
3. Open **Authentication > Sign In / Providers** and turn **off** "Allow new users to sign up". Only you should create staff logins.
4. Open **Storage > Settings** and check the global file size limit. See [File sizes and storage](#5-file-sizes-and-storage).

### Create the first admin

1. **Authentication > Users > Add user > Create new user.** Enter the staff member's email and a strong password, and tick **Auto Confirm User**.
2. In the SQL Editor, run this with the same email:

   ```sql
   insert into public.admins (user_id, full_name)
   select id, 'Full Name Here' from auth.users where email = 'teacher@example.com';
   ```

   It should report one row. If it reports none, the email doesn't match the user you created.

Repeat both steps for each staff member. A login without a row in `admins` cannot enter. To remove someone's access straight away:

```sql
update public.admins set is_active = false
where user_id = (select id from auth.users where email = 'teacher@example.com');
```

## 2. Run it on your computer

Needs Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local     # then fill it in
npm run dev                    # http://localhost:3000
```

On **Windows PowerShell**, use `npm.cmd` in place of `npm`, and `Copy-Item .env.example .env.local` in place of `cp`. After changing `.env.local`, stop the server with `Ctrl + C` and start it again.

| Variable | Where it comes from |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The publishable key (`sb_publishable_…`) or legacy `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | The secret key (`sb_secret_…`) or legacy `service_role` key. **Keep this private.** |
| `SESSION_SECRET` | Make your own: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `CRON_SECRET` | Make another one the same way |
| `ROSTER_MODE` | `auto` (default) or `strict`, explained in section 4 |
| `NEXT_PUBLIC_MAX_VIDEO_MB` | Largest video allowed. Default `50` |

## 3. Deploy to Vercel

1. Put this folder in a **private** GitHub repository. `.gitignore` already keeps `.env.local` out.
2. In Vercel choose **Add New > Project** and import the repository. The build settings are detected for you.
3. Under **Environment Variables**, add every variable from the table above, then press **Deploy**.
4. Submit one test activity from a phone, then find and delete it in `/admin`.

After changing a variable, redeploy. `NEXT_PUBLIC_` values are fixed when the site is built.

`vercel.json` runs the site from Mumbai and schedules a daily clean-up at about 2 am India time. The clean-up removes uploads that parents abandoned more than a day ago.

## 4. Before you share the link: import the school list

Go to **/admin/students > Import school list** and choose a CSV with the headings **Member ID, Name, Class, Section**. From Excel, use *Save As > CSV UTF-8*. Classes can be written as `6`, `6th`, `VI`, `Class 6` or `6-B`.

| Situation | Who can submit |
| --- | --- |
| List imported | Only listed students, and only when the Member ID, name and class all match |
| `auto`, no list yet | Anyone. The first submission fixes the name and class for that Member ID |
| `strict`, no list yet | Nobody, until the list is imported |

The portal's classes are Nursery to Class 7. To change them, edit `CLASSES` in `src/lib/config.ts`.

## 5. File sizes and storage

| Type | Limit per file |
| --- | --- |
| Photos: JPG, JPEG, PNG, WEBP | 20 MB |
| PDF | 50 MB |
| Word, PowerPoint, Excel, ODT | 25 MB |
| Videos: MP4, MOV, WEBM | `NEXT_PUBLIC_MAX_VIDEO_MB`, default 50 MB |

Up to 15 files per submission. The other limits are in `src/lib/config.ts`.

The Supabase **Free** plan allows at most 50 MB per file and 1 GB in total, which is about twenty 50 MB videos. For a whole school sending videos, use the **Pro** plan. Then raise the limit in **Storage > Settings**, set `NEXT_PUBLIC_MAX_VIDEO_MB` to match (for example `500`) and redeploy.

## 6. How a submission works

1. The server checks the student and the file list, and opens a hidden **draft**.
2. Each file goes straight from the phone to private storage in 6 MB pieces. If the connection drops, it resumes from the last piece that arrived.
3. The server confirms that every file is in storage, is the right size, and really is the type its name says. Only then does one database step turn the draft into a submission and show the slip.

If anything fails, the parent sees "Not submitted yet" and can try again. Drafts never appear in the dashboard.

## 7. Security

- Browsers holding only the public key can read and write nothing, in the database or in storage.
- The service-role key is used only in server code. Files that use it import `server-only`, so the build fails if one is pulled into the browser.
- Admin pages act as the signed-in person, so Row Level Security applies to everything they do.
- Parents' student details are kept in a signed cookie that lasts 12 hours. One family cannot reach another's upload.
- Tracking needs the full 12-character submission ID and hides most of the Member ID.
- Repeated guesses of Member IDs, submission IDs and passwords are blocked for a while.
- Files open through signed links that expire after 2 hours.

**Know this limit:** parents have no password, so someone who knows a child's Member ID, full name and class could submit in that child's name. They could not see or change earlier work.

## 8. Project structure

```
supabase/setup.sql            Tables, functions, access rules, bucket, activities
src/proxy.ts                  Refreshes admin sign-ins, redirects signed-out visitors
src/app/
  page.tsx                    /                 Parent submission page
  submit/success/             /submit/success   Acknowledgement slip
  track/                      /track            Look up a submission ID
  admin/login/                /admin/login
  admin/actions.ts            Everything admins can change
  admin/(dash)/               /admin, /admin/submissions, /admin/students, /admin/activities
  api/student/                Checks student details
  api/submissions/            Open a draft, sign uploads, finalise, cancel
  api/cron/cleanup/           Daily clean-up
src/components/portal/        Parent form, drop area, upload progress
src/components/admin/         Tables, previews, dialogs
src/components/brand.tsx      Header and logo mark
src/lib/config.ts             School name, classes, limits
src/lib/                      Validation, sessions, Supabase clients, upload engine
```

### Use the school's logo

Put it at `public/logo.png` and return `<img src="/logo.png" alt="" className={className} />` from `Mark` in `src/components/brand.tsx`. Replace `src/app/icon.svg` for the browser tab.

## 9. If something goes wrong

| What you see | Likely cause |
| --- | --- |
| "Missing environment variable" in the terminal | `.env.local` doesn't exist or a value is blank |
| "This page didn't load" on the first visit | An environment variable is missing, or `setup.sql` hasn't been run |
| "This account isn't set up as portal staff" | The login exists but has no row in `admins` |
| Every parent sees "These details don't match" | The class or name in the imported list differs. Correct it in **/admin/students** |
| Large videos fail, small files work | The Supabase file size limit is lower than `NEXT_PUBLIC_MAX_VIDEO_MB` |
| "This browser can't show this video format" | Some iPhone MOV files use HEVC. Download it to play it |
