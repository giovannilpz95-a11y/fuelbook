# Zip the app source for uploading from an iPhone (see README). Run: python scripts/pack.py
# .github is left out: GitHub Actions may not change its own workflow files, so you create that once by hand.
import pathlib, zipfile
root = pathlib.Path(__file__).resolve().parent.parent
out = root.parent / 'fuelbook-upload' / 'fuelbook-source.zip'
out.parent.mkdir(exist_ok=True)
keep = ['index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', '.gitignore', 'README.md', 'src', 'public', 'scripts']
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for name in keep:
        p = root / name
        for f in ([p] if p.is_file() else sorted(p.rglob('*'))):
            if f.is_file():
                z.write(f, f.relative_to(root).as_posix())
# plain-text copy of the workflow, easy to open and copy on the phone
(out.parent / 'deploy-workflow.txt').write_text((root / '.github/workflows/deploy.yml').read_text())
print(out, round(out.stat().st_size / 1e6, 2), 'MB')
