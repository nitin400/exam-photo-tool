# Put the website on the internet

**Published on 26 December 2026:** https://exam-photo-tool.examsphotosresize.workers.dev

Steps 1 to 3 are done. For a change, you only need step 4.

In the first minute after publishing, a new page can say "This page does not exist".
That happened once with the Hindi home page. Wait a moment and reload. If the buttons on a
page do nothing, press **Ctrl + F5**. So wait two minutes before you test a new version.

These steps need you, because Claude must not create accounts or log in for you.
It costs nothing.

## 1. Get a free Cloudflare account

If you have none, create one at https://dash.cloudflare.com/sign-up and confirm
your email address. The free plan is enough. Do not add a payment card.

## 2. Choose the address

The address is `https://exam-photo-tool.<account name>.workers.dev`.

Everybody can see the account name, so choose something neutral, without your own
name. A new Cloudflare account has none yet. Then the first publish asks for it:

1. "Would you like to register a workers.dev subdomain now?" Type `y`.
2. Type the name, for example `examphoto`. Use only small letters, numbers and `-`.
3. It shows the name again. Type `y` if it is right.

To change it later, open the Cloudflare website, go to **Workers & Pages**, find
**Your subdomain** and press **Change**.

## 3. Log in on this computer

Run this in the project folder. A browser page opens. Read it and press
**Allow**. The command asks only for the rights it needs to publish.

```
npx wrangler login --use-keyring --scopes account:read user:read workers:write workers_scripts:write
```

`--use-keyring` keeps the login in Windows' own password store, not in a text file.

## 4. Publish

```
npm run deploy
```

This checks the code, builds the site, runs the tests and publishes only if all
of them pass. At the end it prints the public address. With a new account name, the
browser can show a security error (SSL) at first. Cloudflare is then still making
the certificate. Wait and try again.

## 5. Check the public website

1. Open the address on your phone and make one file.
2. Reload the page, wait a few seconds and turn on **airplane mode**. Make
   another file. It should still work.
3. Do the other checks in [PHONE-TEST.md](PHONE-TEST.md) with the public address.

The automatic tests also work on the public address. In PowerShell:

```
$env:SITE = "https://exam-photo-tool.examsphotosresize.workers.dev"; npx playwright test --project=website; $env:SITE = $null
```

## 6. Tell Google about the website

This is free, but it needs your own Google account. Claude cannot log in for you.

1. Open https://search.google.com/search-console and log in.
2. Choose **URL prefix** and enter `https://exam-photo-tool.examsphotosresize.workers.dev/`.
3. Google asks for a proof that the site is yours. Choose **HTML tag**, copy the tag and
   give it to Claude. It is not a secret. Claude adds it to every page, and you publish.
   (Done on 27 December 2026. The code is in `src/layouts/Base.astro` and must stay there.)
4. Press **Verify**, after the new version is public. (Done on 27 December 2026.)
5. Open **Sitemaps**, type `sitemap.xml` and press **Submit**. (Done on 27 December 2026.
   Google first showed "Couldn't fetch", without a date under "Last read". Its live test of
   the home page said "available", and the file opens correctly. So wait a few days.)
6. Optional: paste the address of an exam page into the search field at the top and press
   **Request indexing**. Do this for the exams that matter most.

After some days, search Google for `site:exam-photo-tool.examsphotosresize.workers.dev`. It
shows the pages that Google knows.

What to expect: it usually takes days to weeks until the pages appear. Nobody can promise a
high place. Many older websites compete for "SSC photo resize". These things help most:

- Links from other websites, such as student groups, Telegram channels, YouTube
  descriptions and coaching blogs.
- Correct sizes on the day a new notice comes out, when many students search.
- An address of your own, such as a `.in` domain. Buy it early if you want one: a new
  address starts again at Google. Change `site` in `astro.config.mjs` when you move.

Never pay somebody who promises "place 1 on Google".

## Later

| To do this | Run |
|---|---|
| Publish a change | `npm run deploy` |
| Take the website offline | `npx wrangler delete` |
| Log out on this computer | `npx wrangler logout` |

## Before you tell many people

- Do the tests on a real form ([PORTAL-TEST.md](PORTAL-TEST.md)) and on real phones.
- Decide if you want a contact address on the privacy page, so that students can
  report a wrong rule. Use a separate email address, not your personal one.
- Cloudflare calls `workers.dev` addresses fine for hobby projects. If the site
  becomes popular, buy a domain.
