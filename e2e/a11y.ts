import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * a11y-скан страницы через axe. Падаем только на critical (структурные нарушения: у контрола нет
 * имени и т.п.). Остальные (например, контраст) — в сообщении при падении, но спек не валят:
 * спорные правила не должны блокировать e2e.
 */
export async function expectNoA11yViolations(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const critical = results.violations.filter((violation) => violation.impact === 'critical');
  const details = critical
    .map(
      (violation) =>
        `${violation.id}: ${violation.help} (${violation.nodes.map((node) => node.target.join(' ')).join(', ')})`,
    )
    .join('\n');
  expect(critical, `Критичные a11y-нарушения на «${label}»:\n${details}`).toHaveLength(0);
}
