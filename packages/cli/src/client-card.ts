import type { Project } from '@bfsg/core';

/**
 * Project card written to clients/<slug>/README.md by `a11y project create`.
 * Internal working document; it must never contain passwords or tokens.
 */
export function renderClientCard(project: Project): string {
  return `# ${project.client_name ?? project.slug}

> **Never write passwords, tokens, API keys or IBANs in this file.**
> Shopify: collaborator account only (Themes + Online Store). WooCommerce / Shopware: a separate user on staging.

| Field | Value |
| --- | --- |
| Slug | \`${project.slug}\` |
| Shop URL | ${project.url} |
| Platform | ${project.platform ?? 'not detected yet (a11y discover)'} |
| Theme | ${project.theme ?? '—'} |
| Shop language | ${project.language} |
| Created | ${project.created_at.slice(0, 10)} |

## Apps and third-party widgets

- …

## Contact (written communication only)

- Name:
- E-mail:
- Preferred language: DE / EN

## Access (no passwords here)

- [ ] Shopify: collaborator request sent from the Partner Dashboard (Themes + Online Store)
- [ ] WooCommerce / Shopware: separate user on staging created by the client
- [ ] Unpublished theme copy / staging available, backup taken
- Date access granted:
- Date access removed:

## Notes

- …
`;
}
