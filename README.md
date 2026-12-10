# Fuelbook

Personal calorie and nutrition tracker (Cronometer-style) plus a Fast Food Meal Maker. It's an installable PWA with no accounts and no ads. All data stays on the phone in IndexedDB.

## Put it on your iPhone (one-time setup, all from Safari)

You need a free GitHub account. GitHub Pages on a free account needs a **public** repo. The app's code is visible to anyone, but your diary, foods and API key never leave your phone.

1. **Get the zip onto your phone.** On the PC, run `python scripts/pack.py`. It writes `Desktop/fuelbook-upload/fuelbook-source.zip`, which OneDrive syncs. On the iPhone, open the OneDrive app → Desktop → fuelbook-upload → the zip → Share → **Save to Files**.
2. **Create the repo.** In Safari go to github.com → sign in → **+** → **New repository**.
   - Name: `fuelbook`.
   - Visibility: **Public**.
   - Tick **Add a README file**.
   - Tap **Create repository**.
3. **Upload the zip.** In the repo tap **Add file → Upload files → choose your files**, pick `fuelbook-source.zip` from Files, then **Commit changes**.
4. **Turn on Pages.** Repo **Settings → Pages**. Under *Build and deployment → Source*, choose **GitHub Actions**.
5. **Add the deploy workflow.** This also starts the first build.
   1. In the OneDrive app, open `Desktop/fuelbook-upload/deploy-workflow.txt` and copy all its text.
   2. In the repo tap **Add file → Create new file**.
   3. For the file name, type `.github/workflows/deploy.yml`. Each `/` turns into a folder as you type.
   4. Paste the text and tap **Commit changes**.
6. **Wait for the build.** Open the **Actions** tab and wait for the green check, about 2 minutes. The action unpacks the zip into normal files, runs the tests, builds and deploys.
7. **Open the app.** It's at `https://<your-username>.github.io/fuelbook/` (also shown under Settings → Pages).
8. **Install it.** In Safari tap **Share → Add to Home Screen**, and from then on open Fuelbook from the Home Screen icon.
9. **Optional: branded foods and barcodes.** Get a free key at https://fdc.nal.usda.gov/api-key-signup. Then in the app go to **More → Data**, paste the key and tap **Save**.

### Updating later

Run `python scripts/pack.py` again. Upload the new `fuelbook-source.zip` the same way as in step 3, and the action unpacks, builds and deploys it. Your data on the phone is untouched.

## Back up

The app reminds you weekly. **More → Data → Export Backup** opens the share sheet; choose **Save to Files** (iCloud Drive). **Import Backup** replaces all data on the device with the file.

## Development (PC)

```
npm install
npm run dev      # http://localhost:5173
npm test         # Cronometer test case, recipe parser, fast food data checks
npm run build
```

- `src/calc.ts` holds BMR, expenditure, weight-goal energy, macros, DRI targets and the nutrition score. `src/calc.test.ts` checks the owner's real Cronometer numbers.
- **USDA data.** `public/data/usda.json` is built by `node scripts/build-usda.mjs <sr_legacy.json> <foundation.json>` from the FoodData Central JSON downloads (https://fdc.nal.usda.gov/download-datasets).
- **Fast food data.** `public/data/fastfood/<chain>.json` follows `src/fftypes.ts`. Every value names its source, and `src/ffdata.test.ts` validates every file.
- **Prices** are hand-collected estimates (see each file's `sources`). There is no reliable public price feed, so there is no monthly price-refresh Action. Your own prices from the bulk-edit screen override the estimates on your device.

## Matching Cronometer

- **Height** is stored as whole centimetres (6'0" = 182 cm), as Cronometer does. That gives its 2857 kcal BMR.
- **Weight goal** uses 7,700 kcal per kg (≈3,493 kcal/lb). That gives Cronometer's 3287.4 kcal target. A flat 3,500 kcal/lb would give 3285.3.
