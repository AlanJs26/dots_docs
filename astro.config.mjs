// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
	site: 'https://alanjs26.github.io',
	base: '/dots_docs',
	integrations: [
		starlight({
			title: 'archdots',
			description: 'Declarative dotfiles, multi-manager packages, custom PKGBUILDs, and system health scripts.',
			logo: {
				src: './src/assets/logo.svg',
				alt: 'archdots',
			},
			social: { github: 'https://github.com/AlanJs26/dots' },
			customCss: ['./src/styles/custom.css'],
			head: [
				{
					tag: 'link',
					attrs: { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
				},
				{
					tag: 'link',
					attrs: {
						rel: 'preconnect',
						href: 'https://fonts.gstatic.com',
						crossorigin: true,
					},
				},
				{
					tag: 'link',
					attrs: {
						rel: 'stylesheet',
						href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&display=swap',
					},
				},
			],
			sidebar: [
				{
					label: 'Getting Started',
					items: [
						{ label: 'Introduction', slug: 'getting-started/introduction' },
						{ label: 'Installation', slug: 'getting-started/installation' },
						{ label: 'Quick Start', slug: 'getting-started/quickstart' },
					],
				},
				{
					label: 'Core Concepts',
					items: [
						{ label: 'Directory Structure', slug: 'concepts/directory-structure' },
						{ label: 'Package & Health States', slug: 'concepts/states' },
						{ label: 'Platforms & Inheritance', slug: 'concepts/platforms' },
						{ label: 'Dependency Graph', slug: 'concepts/dependency-graph' },
					],
				},
				{
					label: 'Guides',
					items: [
						{ label: 'Managing Dotfiles', slug: 'guides/dotfiles' },
						{ label: 'Managing Packages', slug: 'guides/packages' },
						{ label: 'Custom Packages', slug: 'guides/custom-packages' },
						{ label: 'Health Scripts', slug: 'guides/health-scripts' },
						{ label: 'External Repositories', slug: 'guides/external-repos' },
						{ label: 'Custom CLI Commands', slug: 'guides/custom-commands' },
						{ label: 'System Tray & Notifications', slug: 'guides/system-tray' },
					],
				},
				{
					label: 'Reference',
					items: [
						{ label: 'Configuration', slug: 'reference/configuration' },
						{ label: 'PKGBUILD & external.yaml Spec', slug: 'reference/pkgbuild-spec' },
						{ label: 'Custom Command Header', slug: 'reference/custom-command-header' },
						{
							label: 'CLI Reference',
							items: [
								{ label: 'Core, Init & Sync', slug: 'reference/cli/core' },
								{ label: 'dots file', slug: 'reference/cli/file' },
								{ label: 'dots pkg', slug: 'reference/cli/pkg' },
								{ label: 'dots health', slug: 'reference/cli/health' },
								{ label: 'dots external', slug: 'reference/cli/external' },
								{ label: 'dots settings', slug: 'reference/cli/settings' },
								{ label: 'dots tray', slug: 'reference/cli/tray' },
							],
						},
					],
				},
				{
					label: 'Contributing',
					items: [{ label: 'Development & Testing', slug: 'contributing/development' }],
				},
			],
		}),
	],
});
