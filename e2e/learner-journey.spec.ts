import { test, expect, Page } from '@playwright/test';

/**
 * Parcours « élève qui ne connaît pas Python » — scénarios S1–S5
 * du PLAN-UX-MENTOR.md §5. Les assertions restent valides que le
 * mentor réponde via Gemini (badge IA) ou via le script local (badge
 * Script local), pour que la suite passe aussi hors-ligne / quota épuisé.
 */

const TUTORIAL_CALL = 'dire_bonjour("Développeur")';
const TUTORIAL_TYPO = 'dire_bonjou("Développeur")';

async function completeOnboarding(page: Page) {
  await page.goto('/');
  const modal = page.getByRole('heading', { name: /Bienvenue dans AIssistant/ });
  if (await modal.isVisible({ timeout: 3000 }).catch(() => false)) {
    await page.getByRole('button', { name: /Proposez-moi des idées/ }).click();
    await page.getByRole('button', { name: /Premiers pas Python/ }).click();
  }
  await expect(page.getByRole('button', { name: /Run Script/ })).toBeVisible();
}

async function setEditorCode(page: Page, code: string) {
  const editor = page.locator('textarea').first();
  await editor.fill(code);
}

async function runScript(page: Page) {
  await page.getByRole('button', { name: /Run Script/ }).first().click();
}

test.describe('S1 — Premier contact', () => {
  test("onboarding → premier Run réussi sans lire de doc", async ({ page }) => {
    await completeOnboarding(page);
    await runScript(page);
    // Pyodide se charge au 1er run ; la sortie réelle doit apparaître.
    await expect(
      page.getByText('Bonjour, Développeur ! Bienvenue dans l\'espace de travail AIssistant.').last()
    ).toBeVisible({ timeout: 60_000 });
  });

  test('l\'interpréteur est un vrai Python (pas un mock)', async ({ page }) => {
    await completeOnboarding(page);
    await setEditorCode(page, 'x = sum(range(101))\nprint(f"somme={x}")\nprint(2**16)');
    await runScript(page);
    await expect(page.getByText('somme=5050')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('65536')).toBeVisible();
  });
});

test.describe('S2 — Demander de l\'aide', () => {
  test('question libre → réponse avec provenance visible', async ({ page }) => {
    await completeOnboarding(page);
    const input = page.getByPlaceholder('Votre question…');
    await input.fill('je comprends pas ce que je dois faire');
    await input.press('Enter');
    // Réponse (IA ou script local) avec badge de provenance.
    await expect(
      page.locator('text=/Script local|IA · Gemini|Gemini/').first()
    ).toBeVisible({ timeout: 30_000 });
  });
});

test.describe('S3 — Corriger une erreur', () => {
  test('NameError → coaching ciblé → correction → succès', async ({ page }) => {
    await completeOnboarding(page);
    const editor = page.locator('textarea').first();
    const original = await editor.inputValue();
    await editor.fill(original.replace(TUTORIAL_CALL, TUTORIAL_TYPO));
    await runScript(page);

    // Popup coach avec la bonne catégorie d'erreur.
    const popup = page.getByRole('alertdialog');
    await expect(popup).toBeVisible({ timeout: 60_000 });
    await expect(popup).toContainText('Nom inconnu');
    await expect(popup).toContainText('dire_bonjou');

    // Le panneau PROBLEMS nomme la vraie exception (pas un FileNotFoundError canné).
    await expect(page.getByText('NameError', { exact: true })).toBeVisible();
    await expect(page.locator('text=dataset.csv')).toHaveCount(0);

    // L'élève corrige → succès.
    await page.getByRole('button', { name: 'Plus tard' }).click();
    await editor.fill(original);
    await runScript(page);
    await expect(
      page.getByText('Bonjour, Développeur ! Bienvenue dans l\'espace de travail AIssistant.').last()
    ).toBeVisible({ timeout: 60_000 });
  });
});

test.describe('S4 — Fenêtre mentor : modes et persistance', () => {
  test('bascule float ↔ dock, persiste après reload, ne recouvre pas l\'éditeur', async ({ page }) => {
    await completeOnboarding(page);

    // État courant puis bascule.
    const stateBefore = JSON.parse(
      await page.evaluate(() => localStorage.getItem('aissistant-mentor-dock') || '{}')
    );
    const toggle = page.getByRole('button', { name: /open_in_full|dock_to_right/ }).first();
    await toggle.click();
    const stateAfter = JSON.parse(
      await page.evaluate(() => localStorage.getItem('aissistant-mentor-dock') || '{}')
    );
    expect(stateAfter.mode).not.toBe(stateBefore.mode);

    // Persistance après reload.
    await page.reload();
    const statePersisted = JSON.parse(
      await page.evaluate(() => localStorage.getItem('aissistant-mentor-dock') || '{}')
    );
    expect(statePersisted.mode).toBe(stateAfter.mode);

    // En mode dock, le layout est poussé : le <main> ne passe pas sous le dock.
    if (statePersisted.mode === 'dock') {
      const { mainRight, dockX } = await page.evaluate(() => {
        const main = document.querySelector('main')!.getBoundingClientRect();
        const dock = [...document.querySelectorAll('div')]
          .find((d) => d.textContent!.startsWith('smart_toyMentor IA') && d.getBoundingClientRect().width < innerWidth)!
          .getBoundingClientRect();
        return { mainRight: main.right, dockX: dock.x };
      });
      expect(mainRight).toBeLessThanOrEqual(dockX + 1);
    }

    // La taille restaurée tient dans la fenêtre (clamp au viewport).
    const fits = await page.evaluate(() => {
      const dock = [...document.querySelectorAll('div')]
        .find((d) => d.textContent!.startsWith('smart_toyMentor IA') && d.getBoundingClientRect().width < innerWidth)!
        .getBoundingClientRect();
      return dock.bottom <= innerHeight && dock.right <= innerWidth;
    });
    expect(fits).toBe(true);
  });
});

test.describe('S5 — Anti-doublon aide ligne / chat principal', () => {
  test('l\'échange ligne ne se recopie pas dans le chat du dock', async ({ page }) => {
    await completeOnboarding(page);

    // Ctrl+clic dans l'éditeur → panneau mentor de ligne.
    await page.locator('textarea').first().click({ modifiers: ['Control'] });
    const lineInput = page.getByPlaceholder('Votre idée pour cette ligne…');
    await expect(lineInput).toBeVisible({ timeout: 10_000 });

    const question = 'question unique anti doublon';
    await lineInput.fill(question);
    await lineInput.press('Enter');
    // La question apparaît dans le panneau ligne…
    await expect(page.getByText(question).first()).toBeVisible({ timeout: 30_000 });

    // …et une seule fois dans toute la page (pas recopiée dans le dock).
    await expect(page.getByText(question)).toHaveCount(1);
  });
});
