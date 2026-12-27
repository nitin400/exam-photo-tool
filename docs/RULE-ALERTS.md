# When an exam changes its rules

Wrong rules are the biggest risk for this website. This command looks for changes:

```
npm run alerts
```

It takes about half a minute and changes nothing on the website. Run it about once
a week, and always when you hear about a new notice.

## What it looks at

| Check | How |
|---|---|
| The 21 official documents behind our rules | Compares each one with its saved fingerprint |
| New notices | Reads the notice pages of SSC, UPSC, IBPS (also for SBI, RBI and NABARD) and SEBI |
| Dates we planned | Reminds us, for example of SEBI on 29 January 2027 |
| Old checks | Reminds us when nobody has checked an exam for 90 days |

## What it cannot see

- **RBI's own website** asks visitors to prove that they are human. Open it yourself.
- **NABARD's website** did not answer this computer. Open it yourself.
- **MPSC** notices. It only sees when the two MPSC documents change.
- Pages behind a login.

It always lists the sites that did not answer.

## When it reports something

1. Open the link and look for the photo and signature rules.
2. Nothing new about photos or signatures? Then go to step 4.
3. Something changed? Tell Claude, with the link. We update the exam's rule file,
   test it and publish.
4. Run `npm run alerts -- --save`. It remembers what you have seen, so the next
   report only shows newer things.

Do not save before you have read everything on the list.
