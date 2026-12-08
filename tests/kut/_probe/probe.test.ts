import { test } from '../../../src/fixtures';
test.use({ autoAppLaunch: false });
test('probe', async ({ screen, device, appPackage, languagePage, loginPage }) => {
  await device.launchApp(appPackage);
  await new Promise((r) => setTimeout(r, 4000));
  const dump = async (tag: string) => {
    const out: string[] = [];
    const walk = (n: any, d = 0) => { const b = n.bounds; if (b.y < 200 && b.x < 120) out.push(`${'  '.repeat(d)}${n.type}|${n.text ?? ''}|${n.label ?? ''}| ${b.x},${b.y} ${b.width}x${b.height}`); (n.children ?? []).forEach((c: any) => walk(c, d + 1)); };
    (await screen.viewTree()).forEach((n: any) => walk(n));
    const roots = await screen.viewTree();
    console.log(`--- ${tag} roots:`, roots.map((r: any) => `${r.type} ${r.bounds.width}x${r.bounds.height}`).join(', '));
    console.log(out.join('\n'));
  };
  await dump('current');
  { const roots: any[] = await screen.viewTree(); const w = Math.max(...roots.map((n) => n.bounds.x + n.bounds.width)); const h = Math.max(...roots.map((n) => n.bounds.y + n.bounds.height)); console.log('W,H', w, h); const t = roots.find((n) => n.bounds.x === 31); console.log(JSON.stringify(t)); const b = t.bounds; console.log('small', b.width < w * 0.2 && b.height < h * 0.1, 'topLeft', b.x < w * 0.15 && b.y > h * 0.02 && b.y < h * 0.16, 'type', ['Button','Image','Text'].includes(t.type), 'emptyText', !(t.text ?? '').trim()); console.log('codepoints', [...(t.text ?? '')].map((c: string) => c.codePointAt(0)!.toString(16))); }
  try { await loginPage.tapInAppBack(); console.log('TAPPED OK'); } catch (e) { console.log('ERR', (e as Error).message); }
  await new Promise((r) => setTimeout(r, 2500));
  await dump('after');
});
