# Dola Yatra Memory Archive

A Vite + React + React Router website generated from the Blogger Atom export supplied for this project.

## Included
- 23 published Blogger posts imported into `src/data/posts.json`
- Original image and video URLs retained as references (no media files are re-uploaded)
- Year routes for 2018–2025
- Odia year archive routes
- All-years photo and video galleries
- Gopal Anthem player using the supplied Cloudinary URL
- Responsive traditional + modern 3D-inspired visual design
- Vercel SPA rewrite configuration

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Deploy to Vercel
Import this project/repository into Vercel. Framework: Vite. Build command: `npm run build`. Output directory: `dist`. `vercel.json` provides SPA route rewrites.

## Content notes
- `src/data/posts.json` preserves each post's imported HTML and extracted media references.
- Existing image/video URLs are unchanged. If a source host removes or restricts an asset, the site cannot recover it from the URL alone.
- The Blogger export contains 23 published posts. This build includes all of them, including special and Odia entries.
- The supplied `theme-classic.html` is only a template reference marker (`templateref:rounders`), not an additional post export.
- Keep the Blogger account and export backup until all pages and media have been tested on the deployed site.

## Import counts
- 23 published posts
- 87 unique image URL references
- 38 unique video URL references
- Full URL audit: `src/data/media-manifest.json`
