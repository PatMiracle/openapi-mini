// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
	// Served by GitHub Pages at https://patmiracle.github.io/openapi-mini/
	site: 'https://patmiracle.github.io',
	base: '/openapi-mini',
	integrations: [
		starlight({
			title: 'openapi-mini',
			description:
				'Generate TypeScript types from an OpenAPI spec and call your API through a typed Axios client and TanStack Query hooks.',
			social: [
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/PatMiracle/openapi-mini' },
			],
			editLink: {
				baseUrl: 'https://github.com/PatMiracle/openapi-mini/edit/main/docs/',
			},
			sidebar: [
				{
					label: 'Start here',
					items: [
						{ label: 'Why openapi-mini?', slug: 'start/why' },
						{ label: 'Getting started', slug: 'start/getting-started' },
					],
				},
				{
					label: 'Guides',
					items: [
						{ label: 'Building an API with a spec', slug: 'guides/spec-first-workflow' },
						{ label: 'Generating types', slug: 'guides/generating-types' },
						{ label: 'The Axios client', slug: 'guides/axios-client' },
						{ label: 'TanStack Query hooks', slug: 'guides/tanstack-query' },
					],
				},
				{
					label: 'Reference',
					items: [
						{ label: 'The generated shape', slug: 'reference/generated-shape' },
						{ label: 'Schema → TypeScript', slug: 'reference/schema-mapping' },
						{ label: 'API', slug: 'reference/api' },
						{ label: 'CLI', slug: 'reference/cli' },
						{ label: 'Limitations', slug: 'reference/limitations' },
					],
				},
			],
		}),
	],
});
