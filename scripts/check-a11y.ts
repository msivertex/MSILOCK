import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = process.cwd();
const errors: string[] = [];
const checksPassed: string[] = [];

function fail(message: string) {
  errors.push(message);
}

function pass(label: string) {
  checksPassed.push(label);
}

function readText(relPath: string): string {
  return readFileSync(resolve(ROOT, relPath), 'utf8');
}

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

// 1. Viewport zoom safety in index.html
function checkViewportZoom() {
  const html = readText('index.html');
  const viewportMatch = html.match(/<meta[^>]+name=["']viewport["'][^>]*>/i);
  if (!viewportMatch) {
    fail('index.html is missing a <meta name="viewport"> tag.');
    return;
  }
  const tag = viewportMatch[0];
  if (/user-scalable\s*=\s*no/i.test(tag) || /maximum-scale\s*=\s*1(\.0)?\b/i.test(tag)) {
    fail(`index.html viewport blocks pinch-to-zoom: ${tag}`);
    return;
  }
  pass('Viewport meta permits 200%+ zoom & pinch-to-zoom');
}

// 2. Global focus-visible, skip-link, and prefers-reduced-motion CSS
function checkGlobalA11yCss() {
  const css = readText('src/index.css');
  if (!/:focus-visible\s*\{/.test(css)) {
    fail('src/index.css is missing a global :focus-visible rule.');
  }
  if (!/\.skip-link\s*\{/.test(css) || !/\.skip-link:focus-visible/.test(css)) {
    fail('src/index.css is missing .skip-link / .skip-link:focus-visible rules.');
  }
  if (!/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/.test(css)) {
    fail('src/index.css is missing @media (prefers-reduced-motion: reduce).');
  }
  if (!/scroll-behavior:\s*auto\s*!important/.test(css)) {
    fail('src/index.css reduced-motion block should disable smooth scroll (scroll-behavior: auto !important).');
  }
  if (errors.length === 0) {
    pass('Global :focus-visible, .skip-link, and prefers-reduced-motion styles present');
  }
}

// 3. Skip link + main landmark target across entry screens
function checkSkipLinksAndLandmarks() {
  const entryScreens = ['src/App.tsx', 'src/components/LockScreen.tsx', 'src/components/SetupScreen.tsx'];
  let ok = true;
  for (const rel of entryScreens) {
    const src = readText(rel);
    if (!src.includes('className="skip-link"') || !src.includes('href="#main-content"')) {
      fail(`${rel} is missing a skip link targeting #main-content.`);
      ok = false;
    }
    if (!/<main[^>]*\bid=["']main-content["']/.test(src)) {
      fail(`${rel} is missing <main id="main-content"> landmark.`);
      ok = false;
    }
  }
  if (ok) {
    pass('Skip link and <main id="main-content"> present in App, LockScreen, and SetupScreen');
  }
}

// 4. Dialog semantics, focus trapping, and roving tabindex on tablists/radiogroups
function checkDialogsAndRovingNav(tsxFiles: string[]) {
  let dialogCount = 0;
  let rovingFileCount = 0;

  for (const full of tsxFiles) {
    const rel = relative(ROOT, full);
    const src = readFileSync(full, 'utf8');

    // Every role="dialog" must include aria-modal="true" and aria-labelledby or aria-label
    const dialogRegex = /<div\b[^>]*role=["']dialog["'][^>]*>/gms;
    let match: RegExpExecArray | null;
    while ((match = dialogRegex.exec(src)) !== null) {
      dialogCount += 1;
      const tag = match[0];
      if (!/aria-modal=["']true["']|aria-modal=\{true\}/.test(tag)) {
        fail(`${rel} has role="dialog" without aria-modal="true".`);
      }
      if (!/aria-labelledby=|aria-label=/.test(tag)) {
        fail(`${rel} has role="dialog" without aria-labelledby or aria-label.`);
      }
    }

    if (src.includes('role="dialog"') && !src.includes('useDialogAccessibility')) {
      fail(`${rel} renders role="dialog" without useDialogAccessibility (focus trap / Escape / focus restore).`);
    }

    if (src.includes('role="tablist"') || src.includes('role="radiogroup"')) {
      rovingFileCount += 1;
      if (!src.includes('handleRovingKeyDown')) {
        fail(`${rel} defines role="tablist" or role="radiogroup" without handleRovingKeyDown arrow-key support.`);
      }
    }
  }

  if (dialogCount === 0) {
    fail('Expected at least one role="dialog" modal across src/.');
  } else {
    pass(`${dialogCount} modal dialogs verified (aria-modal, aria-labelledby, useDialogAccessibility) & ${rovingFileCount} roving tablist/radiogroup files verified`);
  }
}

// 5. WCAG AA placeholder contrast (no light-mode placeholder:text-slate-400 or dark-mode dark:placeholder:text-slate-500)
function checkPlaceholderContrast(tsxFiles: string[]) {
  let hits = 0;
  for (const full of tsxFiles) {
    const rel = relative(ROOT, full);
    const lines = readFileSync(full, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      if (/(^|["'` ])placeholder:text-slate-400\b/.test(line)) {
        fail(`${rel}:${idx + 1} uses low-contrast light-mode placeholder:text-slate-400 (use placeholder:text-slate-500).`);
        hits += 1;
      }
      if (/dark:placeholder:text-slate-500\b/.test(line)) {
        fail(`${rel}:${idx + 1} uses low-contrast dark-mode dark:placeholder:text-slate-500 (use dark:placeholder:text-slate-400).`);
        hits += 1;
      }
    });
  }
  if (hits === 0) {
    pass('Zero low-contrast placeholders across all components (Light & Dark)');
  }
}

// 6. Switch naming, live regions, and no secret announcements
function checkSwitchesAndLiveRegions(tsxFiles: string[]) {
  let switchCount = 0;
  let liveRegionCount = 0;

  for (const full of tsxFiles) {
    const rel = relative(ROOT, full);
    const src = readFileSync(full, 'utf8');

    // Every role="switch" button must have aria-checked and aria-label/aria-labelledby
    const switchRegex = /<button\b[^>]*role=["']switch["'][^>]*>/gms;
    let match: RegExpExecArray | null;
    while ((match = switchRegex.exec(src)) !== null) {
      switchCount += 1;
      const tag = match[0];
      if (!/aria-checked=/.test(tag)) {
        fail(`${rel} has role="switch" without aria-checked.`);
      }
      if (!/aria-label=|aria-labelledby=/.test(tag)) {
        fail(`${rel} has role="switch" without aria-label or aria-labelledby.`);
      }
    }

    const liveMatches = src.match(/aria-live=["'](polite|assertive)["']/g);
    if (liveMatches) {
      liveRegionCount += liveMatches.length;
    }

    // Ensure secret pairing passkey containers never use aria-live
    const passkeyLivePattern = /aria-live=["'](polite|assertive)["'][\s\S]{0,220}?(passkey|masterPassword|recoveryKey)/i;
    if (rel.includes('LocalSyncView') && passkeyLivePattern.test(src)) {
      fail(`${rel} must not attach aria-live to secret passkey display elements.`);
    }
  }

  const appSrc = readText('src/App.tsx');
  if (!appSrc.includes('aria-live="polite"')) {
    fail('src/App.tsx is missing aria-live="polite" status/toast live region.');
  }

  pass(`${switchCount} role="switch" controls named & ${liveRegionCount} polite/alert live regions verified (no secret announcements)`);
}

// 7. Decorative lucide icons inside buttons should have aria-hidden="true"
function checkDecorativeIconsInButtons(tsxFiles: string[]) {
  let missingCount = 0;
  for (const full of tsxFiles) {
    const rel = relative(ROOT, full);
    const src = readFileSync(full, 'utf8');

    // Collect lucide-react imported icon names for this file
    const importMatch = src.match(/import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"]/m);
    if (!importMatch) continue;
    const iconNames = importMatch[1]
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item && !item.startsWith('type '))
      .map((item) => {
        const asParts = item.split(/\s+as\s+/);
        return (asParts[1] ?? asParts[0]).trim();
      })
      .filter((name) => /^[A-Z][A-Za-z0-9]*$/.test(name));

    if (iconNames.length === 0) continue;

    // Inspect each <Icon ... /> tag
    const iconPattern = new RegExp(`<(${iconNames.join('|')})\\b([^>]*?)/>`, 'gms');
    let match: RegExpExecArray | null;
    while ((match = iconPattern.exec(src)) !== null) {
      const iconName = match[1];
      const attrs = match[2];
      if (!/aria-hidden=/.test(attrs) && !/aria-label=/.test(attrs)) {
        const lineNum = src.slice(0, match.index).split('\n').length;
        fail(`${rel}:${lineNum} <${iconName} /> is missing aria-hidden="true" (or aria-label).`);
        missingCount += 1;
      }
    }
  }

  if (missingCount === 0) {
    pass('All lucide-react icons carry explicit aria-hidden="true" (or aria-label)');
  }
}

// 8. Check for icon-only buttons without aria-label/aria-labelledby
function checkIconOnlyButtons(tsxFiles: string[]) {
  let checkedButtons = 0;
  for (const full of tsxFiles) {
    const rel = relative(ROOT, full);
    const src = readFileSync(full, 'utf8');

    const btnRegex = /<button\b([^>]*)>([\s\S]*?)<\/button>/gm;
    let match: RegExpExecArray | null;
    while ((match = btnRegex.exec(src)) !== null) {
      checkedButtons += 1;
      const attrs = match[1];
      const inner = match[2];
      if (/aria-label=|aria-labelledby=/.test(attrs)) {
        continue;
      }
      // Strip self-closing JSX icon tags and whitespace/comments to see if readable text or expressions remain
      const withoutIcons = inner
        .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
        .replace(/<[A-Z][A-Za-z0-9]*\b[^>]*\/>/g, '')
        .replace(/<svg\b[\s\S]*?<\/svg>/g, '')
        .trim();
      if (withoutIcons.length === 0) {
        const lineNum = src.slice(0, match.index).split('\n').length;
        fail(`${rel}:${lineNum} appears to be an icon-only <button> without aria-label or aria-labelledby.`);
      }
    }
  }

  pass(`${checkedButtons} <button> controls checked for accessible names`);
}

// 9. Document language attribute switching in App.tsx
function checkLangAttribute() {
  const appSrc = readText('src/App.tsx');
  if (!appSrc.includes('document.documentElement.lang')) {
    fail('src/App.tsx must synchronize document.documentElement.lang with the active language.');
    return;
  }
  pass('Document <html lang> synchronization verified');
}

const tsxFiles = collectFiles(resolve(ROOT, 'src'), ['.tsx']);

checkViewportZoom();
checkGlobalA11yCss();
checkSkipLinksAndLandmarks();
checkDialogsAndRovingNav(tsxFiles);
checkPlaceholderContrast(tsxFiles);
checkSwitchesAndLiveRegions(tsxFiles);
checkDecorativeIconsInButtons(tsxFiles);
checkIconOnlyButtons(tsxFiles);
checkLangAttribute();

if (errors.length > 0) {
  console.error(`\n[check:a11y] FAILED with ${errors.length} issue(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`[check:a11y] PASS — ${checksPassed.length} accessibility check suites verified across ${tsxFiles.length} TSX files:`);
for (const item of checksPassed) {
  console.log(`  ✓ ${item}`);
}
