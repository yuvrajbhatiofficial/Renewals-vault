# Renewals Vault

One place for everything that runs out: vehicle insurance, pollution check, passport, driving licence, domains, hosting, subscriptions, home services. The app shows what is due first and warns you before each date.

- Upcoming screen sorted by date: expired, due soon, next 3 months, later
- A warning window per item (7 days by default, 6 months for a passport, whatever you like)
- Add to Calendar: your phone's own Calendar alerts you before the date and on the day, even when this app is closed
- Renew in two taps: the next expiry date is worked out from the repeat (every month, 6 months, year, 10 years or any number of months)
- Renewal history with what you paid, and undo for mistakes
- Yearly cost of everything that repeats
- Categories: Vehicle, ID and documents, Insurance, Subscriptions, Domains and hosting, Home, Health, Other, plus your own
- Search, and a "Stop tracking" option for things you no longer have
- Import from a spreadsheet (CSV), export to CSV, full backup and restore
- Works offline, installs to the home screen, light and dark mode
- No sign-up, no server, no tracking. Your data never leaves your device

## What's in the folder

| File | What it is |
|---|---|
| `app/index.html` | The app page and its styles |
| `app/app.js` | The screens |
| `app/core.js` | Dates, repeats, calendar files, CSV, backups |
| `app/sw.js` | Lets the app work offline |
| `app/manifest.webmanifest` | App name and icon for the home screen |
| `app/icons/` | App icons |
| `samples/example-renewals.csv` | 16 example renewals to import and try |
| `samples/blank-template.csv` | Empty sheet with the right columns |

Plain HTML, CSS and JavaScript. No build step and no libraries to install.

## Put it online (free)

Upload the files inside `app/` to any static web host: GitHub Pages, Netlify, Cloudflare Pages or Vercel. The site must use https for offline mode (all of these do).

To try it on your computer first, run a local server in the `app` folder, for example `python3 -m http.server`, and open http://localhost:8000.

## Install on a phone

- **iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open the link in Chrome, tap the menu, then **Install app** or **Add to Home screen**.

On iPhone, the home screen app keeps its own data, separate from Safari. Add your items in the home screen app.

## How reminders work

The app has no server, so it doesn't send push notifications (older iPhones can't receive them from web apps anyway). It does two things instead:

1. Every time you open it, Upcoming shows what has expired and what is due, with a red or orange banner at the top.
2. **Add to Calendar** creates calendar events with alerts. Your phone's Calendar then reminds you on time, with this app closed. Alerts come at 9 AM (change it in Settings) on the warning day and on the expiry day.

On iPhone, tap **Open in Calendar** and then **Add**. If Calendar doesn't open, tap **Share calendar file**, pick **Save to Files**, open the file in Files and tap **Add All**. On Android and computers the button downloads a file that opens in Google Calendar or Outlook.

After you renew something, add the new date to Calendar again. The old event can be deleted from Calendar.

Only the name, category, repeat and where to renew go into the calendar. Reference numbers and notes stay in the app.

## CSV import

The first row must be column names. Needed: `name` and `expiry`. Also read: `category`, `repeat`, `remind_days`, `cost`, `where_to_renew`, `website`, `reference`, `notes`. Common other names work too (for example `expiry date`, `valid till`, `price`, `provider`).

- Dates: 2027-03-14, 14/03/2027, 03/14/2027, 14 Mar 2027 or Mar 14, 2027. If dates like 03/04/2027 could mean two things, the app asks which.
- Repeat: `none`, `monthly`, `quarterly`, `6 months`, `yearly`, `2 years`, `every 18 months`.
- Category: one of the built-in names, or any new name, which becomes your own category.
- Rows already in the app (same name and date) are skipped. Rows with no name or no date are listed so you can fix them.

Works with commas, semicolons or tabs, so files from Excel, Google Sheets and Numbers all import.

## Make it yours

- **App name:** change `Renewals Vault` in `app/index.html` (the `<title>` and `brandName`), `app/manifest.webmanifest` and `APP_NAME` in `app/app.js`. The home screen name is `apple-mobile-web-app-title` in `index.html` and `short_name` in the manifest.
- **Icon:** replace the PNG files in `app/icons/` with your own, same sizes.
- **Colours:** the CSS variables at the top of `index.html`. Category colours are in `RV.CATS` in `core.js`.
- **Quick picks** in the add form: `RV.PRESETS` in `core.js`.
- **After any change:** edit `VERSION` at the top of `sw.js` (for example `renewals-vault-1.0.1`) so installed copies pick up the new files.

## Good to know

- Data is saved in the browser on that device. Deleting the app or clearing Safari's website data deletes it too. Export a backup from Settings now and then.
- Each device has its own data. To move to a new phone, export a backup on the old one and restore it on the new one.
- The Reference field is for short notes like "policy ending 4821". Don't store full ID numbers, card numbers or passwords. The app warns if something looks like one.
- Costs are shown in one currency and are never converted.

## License

See `LICENSE.txt`.
