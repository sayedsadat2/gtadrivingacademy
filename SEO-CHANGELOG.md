# SEO changelog, 7 December 2026

Based on the SEOReport.ai audit of gtadrivingacademy.ca (score 68/100) and a review of this repository.

## Audit findings: report vs. the actual code

| Report finding | Verdict | Action |
|---|---|---|
| "An error occurred" second H1 | Cause found: the homepage YouTube embed used the placeholder `VIDEO_ID`, so YouTube's error page was read as a second H1 | Real video `1gI1Pt75OFU` embedded (youtube-nocookie) on the homepage and videos page |
| Missing Twitter Card tags | Confirmed | Twitter Card + complete Open Graph tags (incl. og:image) on all pages |
| LCP 4.36 s on mobile | Plausible, not measured here. Hero was already preloaded with high priority; likely extra cost was render-blocking CSS from CDNs | Font Awesome and Google Fonts now load without blocking render. **Re-test in PageSpeed Insights after deploy** |
| Six hero images in the HTML | Overstated: only the first loads immediately, the rest load after the page loads | No change needed. Descriptive alt text added to the five colour variants |
| 7 of 10 images missing alt | Those were the empty-alt decorative hero slides (correct practice, but flagged by the tool) | Descriptive alt added |
| Thin content (643 words) | Partly overstated | Added FAQ (7 questions), areas section and links to all 9 blog posts on the homepage |
| No city pages | Confirmed | 6 new pages: Scarborough, North York, Etobicoke, Mississauga, Brampton, Markham |
| No analytics | Confirmed | `js/analytics.js` added on every page. **Inactive until you paste a GA4 ID** (see file header). Tracks book, phone, email, WhatsApp clicks and thank-you page leads |
| Schema present | True but thin | DrivingSchool schema with street address, opening hours, areas served, YouTube link; FAQPage schema; BreadcrumbList on city pages |

## Problems the report did not find

- `netlify.toml` returned the homepage (HTTP 200) for every missing URL (soft 404). Removed; added a real `404.html`.
- Added a www to non-www 301 redirect rule (Netlify) and HSTS header.
- Homepage canonical now ends with `/` to match the sitemap.
- Removed obsolete meta keywords.
- Homepage claimed "12 years in business"; the About page and chatbot say since 2019 (7 years). Homepage changed to 7. **Please confirm.**
- Removed the unsupported "Ontario's most trusted driving school" claim.
- "Pass Rate" / "First-Time Pass Rate" wording made consistent.
- Ministry badge reworded to "Applying for MTO Approval" so it cannot be read as approval; links to the notice in the footer.
- Street address (100 McLevin Avenue, Unit 4, Scarborough) added to footer of every page, contact page and schema.
- Privacy policy updated to mention analytics and third-party fonts/video.
- Sitemap rebuilt (23 URLs, new dates, city pages added).

## Needs your confirmation or action

1. Spelling "McLevin" and the postal code (not added to schema or footer).
2. Proof for: 2,500+ students (chatbot says 3,200+ lessons), 96% pass rate, 5-star Google rating.
3. Contact page FAQ says Fahim Yarzai teaches in English and Mandarin. Check this.
4. Paste your GA4 Measurement ID into `js/analytics.js`.
5. Claim your Google Business Profile with the same address.
6. If hosted on GitHub Pages (a `CNAME` file exists) and not Netlify, the redirect rules in `netlify.toml` do nothing; `404.html` still works.
