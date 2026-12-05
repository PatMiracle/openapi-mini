# openapi-mini docs

The documentation site for openapi-mini, built with [Astro](https://astro.build) and
[Starlight](https://starlight.astro.build). It is a separate npm project and is not part of the
published package.

```bash
cd docs
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in docs/dist/
npm run preview  # serve the build
```

Pages are Markdown/MDX files in `src/content/docs/`. The sidebar is defined in `astro.config.mjs`;
add new pages there.

Code samples in the guides should match the library's real behaviour. When you change the generated
shape or the client API, update the matching pages (`reference/generated-shape.md`,
`reference/api.md` and the guides).
